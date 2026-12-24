import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const REMINDER_DAYS = [5, 2, 0];

function diffDaysUtc(targetYmd: string, todayYmd: string): number {
  const target = Date.parse(`${targetYmd}T00:00:00Z`);
  const today = Date.parse(`${todayYmd}T00:00:00Z`);
  if (!Number.isFinite(target) || !Number.isFinite(today)) return 999;
  return Math.round((target - today) / (1000 * 60 * 60 * 24));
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
    const todayYmd = new Date().toISOString().slice(0, 10);

    const { data: statements, error } = await supabase
      .from('card_statements')
      .select('id, household_id, account_id, statement_month, due_date, total_due, paid_amount, last_reminded_days')
      .in('status', ['unpaid', 'partial'])
      .not('due_date', 'is', null);

    if (error) throw error;

    let sentCount = 0;
    for (const stmt of statements || []) {
      const dueYmd = String(stmt.due_date).slice(0, 10);
      const daysLeft = diffDaysUtc(dueYmd, todayYmd);
      const matchedBucket = REMINDER_DAYS.find((d) => d === daysLeft);
      if (matchedBucket === undefined) continue;
      if (stmt.last_reminded_days !== null && stmt.last_reminded_days <= matchedBucket) continue;

      const { data: acc } = await supabase
        .from('accounts')
        .select('name, owner')
        .eq('id', stmt.account_id)
        .single();

      const remaining = Math.max(0, (Number(stmt.total_due) || 0) - (Number(stmt.paid_amount) || 0));
      if (remaining <= 0) continue;

      const recipientRole = acc?.owner === 'B' ? 'B' : 'A';
      const cardName = acc?.name || 'Credit Card';
      const duePhrase =
        daysLeft === 0
          ? 'is due today'
          : `is due in ${daysLeft} day${daysLeft === 1 ? '' : 's'} (${dueYmd})`;

      await supabase.from('notifications').insert({
        household_id: stmt.household_id,
        recipient_id: recipientRole,
        sender_id: 'system',
        title: `Bill Due: ${cardName}`,
        message: `₹${Math.round(remaining).toLocaleString('en-IN')} ${duePhrase}.`,
        type: 'system',
        meta: {
          accountId: stmt.account_id,
          statementId: stmt.id,
          statementMonth: stmt.statement_month,
        },
        status: 'unread',
      });

      await supabase
        .from('card_statements')
        .update({ last_reminded_days: matchedBucket, updated_at: new Date().toISOString() })
        .eq('id', stmt.id);

      sentCount++;
    }

    return new Response(JSON.stringify({ ok: true, checked: (statements || []).length, remindersSent: sentCount }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Internal error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
