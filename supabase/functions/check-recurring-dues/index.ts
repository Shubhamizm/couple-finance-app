import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import {
  clampDay,
  diffDaysUtc,
  formatYmd,
  getTodayIst,
  matchReminderBucket,
  normalizePrefs,
  resolveHouseholdMemberByRole,
} from '../_shared/reminderHelpers.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface RecurringRow {
  id: string;
  household_id: string;
  title: string;
  amount: number;
  frequency: string;
  due_date_day: number;
  due_date: string | null;
  paid_by: string | null;
  is_active: boolean | null;
  status: string | null;
  skipped_months: string[] | null;
  last_reminded_cycle: string | null;
  last_reminded_days: number | null;
}

function getNextRecurringDueDateYmd(re: RecurringRow, todayYmd: string): { cycleKey: string; dueYmd: string } | null {
  const [ty, tm, td] = todayYmd.split('-').map(Number);
  const skipped = new Set(re.skipped_months || []);
  const freq = re.frequency || 'monthly';
  const day = Number(re.due_date_day) || 1;

  // Yearly bills anchored on due_date month if available
  if (freq === 'yearly') {
    const anchorParts = re.due_date ? re.due_date.slice(0, 10).split('-').map(Number) : [ty, tm, day];
    const anchorMonth = anchorParts[1] || tm;
    const anchorDay = anchorParts[2] || day;
    for (let offsetYear = 0; offsetYear <= 1; offsetYear++) {
      const y = ty + offsetYear;
      const d = clampDay(y, anchorMonth, anchorDay);
      const dueYmd = formatYmd(y, anchorMonth, d);
      const cycleKey = `${y}-${String(anchorMonth).padStart(2, '0')}`;
      if (skipped.has(cycleKey)) continue;
      if (diffDaysUtc(dueYmd, todayYmd) >= 0) return { cycleKey, dueYmd };
    }
    return null;
  }

  // Quarterly bills anchored on due_date month if available
  if (freq === 'quarterly') {
    const anchorParts = re.due_date ? re.due_date.slice(0, 10).split('-').map(Number) : [ty, tm, day];
    const anchorMonth0 = (anchorParts[1] || tm) - 1;
    const anchorDay = anchorParts[2] || day;
    for (let step = 0; step < 8; step++) {
      const total = ty * 12 + (tm - 1) + step;
      const y = Math.floor(total / 12);
      const m0 = total % 12;
      if (((m0 - anchorMonth0) % 3 + 3) % 3 !== 0) continue;
      const m1 = m0 + 1;
      const d = clampDay(y, m1, anchorDay);
      const dueYmd = formatYmd(y, m1, d);
      const cycleKey = `${y}-${String(m1).padStart(2, '0')}`;
      if (skipped.has(cycleKey)) continue;
      if (diffDaysUtc(dueYmd, todayYmd) >= 0) return { cycleKey, dueYmd };
    }
    return null;
  }

  // Weekly / Biweekly anchored on due_date if present
  if ((freq === 'weekly' || freq === 'biweekly') && re.due_date) {
    const interval = freq === 'biweekly' ? 14 : 7;
    const anchorMs = Date.parse(`${re.due_date.slice(0, 10)}T00:00:00Z`);
    const todayMs = Date.parse(`${todayYmd}T00:00:00Z`);
    if (Number.isFinite(anchorMs) && Number.isFinite(todayMs)) {
      const diff = Math.round((todayMs - anchorMs) / (1000 * 60 * 60 * 24));
      const steps = diff <= 0 ? 0 : Math.ceil(diff / interval);
      const nextDate = new Date(anchorMs + steps * interval * 86400000);
      const dueYmd = nextDate.toISOString().slice(0, 10);
      return { cycleKey: dueYmd, dueYmd };
    }
  }

  // Monthly (and fallback for daily)
  if (freq === 'daily') {
    return { cycleKey: todayYmd, dueYmd: todayYmd };
  }

  for (let offset = 0; offset <= 3; offset++) {
    const total = ty * 12 + (tm - 1) + offset;
    const y = Math.floor(total / 12);
    const m1 = (total % 12) + 1;
    const clamped = clampDay(y, m1, day);
    const dueYmd = formatYmd(y, m1, clamped);
    const cycleKey = `${y}-${String(m1).padStart(2, '0')}`;
    if (skipped.has(cycleKey)) continue;
    if (diffDaysUtc(dueYmd, todayYmd) >= 0 || (offset === 0 && td === clamped)) {
      return { cycleKey, dueYmd };
    }
  }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error('Missing Supabase env vars');
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    const todayYmd = getTodayIst();

    const { data: recurrings, error } = await supabase
      .from('recurring_expenses')
      .select('id, household_id, title, amount, frequency, due_date_day, due_date, paid_by, is_active, status, skipped_months, last_reminded_cycle, last_reminded_days')
      .eq('is_active', true);

    if (error) throw error;

    const membersCache = new Map<string, Array<{ id: string; notification_preferences: unknown }>>();
    const getMembers = async (hId: string) => {
      if (membersCache.has(hId)) return membersCache.get(hId)!;
      const { data } = await supabase
        .from('profiles')
        .select('id, notification_preferences')
        .eq('household_id', hId);
      const list = data || [];
      membersCache.set(hId, list);
      return list;
    };

    let sentCount = 0;
    let skippedByPrefs = 0;
    let skippedPaid = 0;

    for (const re of (recurrings || []) as RecurringRow[]) {
      if (re.status === 'paused') continue;

      const recipientRole: 'A' | 'B' = re.paid_by === 'B' ? 'B' : 'A';
      const members = await getMembers(re.household_id);
      const recipientProfile = resolveHouseholdMemberByRole(members, recipientRole);
      const prefs = normalizePrefs(recipientProfile?.notification_preferences);

      if (!prefs.recurring) {
        skippedByPrefs++;
        continue;
      }

      const next = getNextRecurringDueDateYmd(re, todayYmd);
      if (!next) continue;

      const daysLeft = diffDaysUtc(next.dueYmd, todayYmd);
      const lastDays = re.last_reminded_cycle === next.cycleKey ? re.last_reminded_days : null;
      const matchedBucket = matchReminderBucket(daysLeft, prefs.recurring_days_before, lastDays);
      if (matchedBucket === null) continue;

      // Skip if already logged for this cycle month/day
      const monthPrefix = next.cycleKey.length === 7 ? next.cycleKey : next.dueYmd.slice(0, 7);
      const [my, mm] = monthPrefix.split('-').map(Number);
      const lastDayStr = String(clampDay(my, mm, 31)).padStart(2, '0');
      const { data: paidTx } = await supabase
        .from('transactions')
        .select('id')
        .eq('household_id', re.household_id)
        .eq('recurring_expense_id', re.id)
        .gte('date', `${monthPrefix}-01`)
        .lte('date', `${monthPrefix}-${lastDayStr}`)
        .limit(1);

      if (paidTx && paidTx.length > 0 && next.cycleKey.length === 7) {
        skippedPaid++;
        continue;
      }

      const duePhrase =
        daysLeft === 0
          ? 'is due today'
          : `is due in ${daysLeft} day${daysLeft === 1 ? '' : 's'} (${next.dueYmd})`;

      await supabase.from('notifications').insert({
        household_id: re.household_id,
        recipient_id: recipientRole,
        sender_id: 'system',
        title: `Upcoming Bill: ${re.title}`,
        message: `₹${Math.round(Number(re.amount) || 0).toLocaleString('en-IN')} ${duePhrase}.`,
        type: 'recurring',
        meta: {
          recurringId: re.id,
          cycle: next.cycleKey,
          daysBefore: matchedBucket,
          url: '/?tab=subscriptions',
        },
        status: 'unread',
      });

      await supabase
        .from('recurring_expenses')
        .update({
          last_reminded_cycle: next.cycleKey,
          last_reminded_days: matchedBucket,
        })
        .eq('id', re.id);

      sentCount++;
    }

    return new Response(
      JSON.stringify({
        ok: true,
        todayIst: todayYmd,
        checked: (recurrings || []).length,
        remindersSent: sentCount,
        skippedByPrefs,
        skippedPaid,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Internal error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
