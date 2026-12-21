-- Enable Supabase Realtime replication for live notifications, transactions, accounts, and household state
DO $$
DECLARE
  tbl text;
  tables text[] := ARRAY[
    'households',
    'profiles',
    'categories',
    'buckets',
    'transactions',
    'budgets',
    'savings_goals',
    'savings_contributions',
    'recurring_expenses',
    'milestones',
    'activity_logs',
    'notifications',
    'accounts',
    'merchant_rules',
    'inbound_mailboxes',
    'ingest_events'
  ];
BEGIN
  FOREACH tbl IN ARRAY tables LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = tbl
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
    END IF;
  END LOOP;
END $$;
