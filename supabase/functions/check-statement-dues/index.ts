import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import {
  diffDaysUtc,
  getTodayIst,
  matchReminderBucket,
  normalizePrefs,
  resolveHouseholdMemberByRole,
} from '../_shared/reminderHelpers.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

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

    const { data: statements, error } = await supabase
      .from('card_statements')
      .select('id, household_id, account_id, statement_month, due_date, total_due, paid_amount, last_reminded_days')
      .in('status', ['unpaid', 'partial'])
      .not('due_date', 'is', null);

    if (error) throw error;

    // Cache household members & accounts to avoid redundant roundtrips
    const membersCache = new Map<string, Array<{ id: string; notification_preferences: unknown }>>();
    const accountCache = new Map<string, { name: string; owner: string | null }>();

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

    const getAccount = async (accId: string) => {
      if (accountCache.has(accId)) return accountCache.get(accId)!;
      const { data } = await supabase
        .from('accounts')
        .select('name, owner')
        .eq('id', accId)
        .single();
      const val = { name: data?.name || 'Credit Card', owner: data?.owner || 'A' };
      accountCache.set(accId, val);
      return val;
    };

    let sentCount = 0;
    let skippedByPrefs = 0;

    for (const stmt of statements || []) {
      const remaining = Math.max(0, (Number(stmt.total_due) || 0) - (Number(stmt.paid_amount) || 0));
      if (remaining <= 0) continue;

      const acc = await getAccount(stmt.account_id);
      const recipientRole: 'A' | 'B' = acc.owner === 'B' ? 'B' : 'A';
      const members = await getMembers(stmt.household_id);
      const recipientProfile = resolveHouseholdMemberByRole(members, recipientRole);
      const prefs = normalizePrefs(recipientProfile?.notification_preferences);

      if (!prefs.statement_due) {
        skippedByPrefs++;
        continue;
      }

      const dueYmd = String(stmt.due_date).slice(0, 10);
      const daysLeft = diffDaysUtc(dueYmd, todayYmd);
      const matchedBucket = matchReminderBucket(
        daysLeft,
        prefs.statement_days_before,
        stmt.last_reminded_days
      );
      if (matchedBucket === null) continue;

      const duePhrase =
        daysLeft === 0
          ? 'is due today'
          : `is due in ${daysLeft} day${daysLeft === 1 ? '' : 's'} (${dueYmd})`;

      await supabase.from('notifications').insert({
        household_id: stmt.household_id,
        recipient_id: recipientRole,
        sender_id: 'system',
        title: `Bill Due: ${acc.name}`,
        message: `₹${Math.round(remaining).toLocaleString('en-IN')} ${duePhrase}.`,
        type: 'statement_due',
        meta: {
          accountId: stmt.account_id,
          statementId: stmt.id,
          statementMonth: stmt.statement_month,
          daysBefore: matchedBucket,
        },
        status: 'unread',
      });

      await supabase
        .from('card_statements')
        .update({ last_reminded_days: matchedBucket, updated_at: new Date().toISOString() })
        .eq('id', stmt.id);

      sentCount++;
    }

    return new Response(
      JSON.stringify({
        ok: true,
        todayIst: todayYmd,
        checked: (statements || []).length,
        remindersSent: sentCount,
        skippedByPrefs,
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
