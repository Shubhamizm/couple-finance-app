-- Provider-agnostic inbound email ingestion, auto-tagging rules, and audit tables
-- Supports Resend Inbound, CloudMailin, Cloudflare Email Workers, or Gmail Pub/Sub via one normalized schema.

CREATE TABLE IF NOT EXISTS public.inbound_mailboxes (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  household_id uuid REFERENCES public.households(id) ON DELETE CASCADE NOT NULL,
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  member_role text NOT NULL CHECK (member_role IN ('A', 'B')),
  provider text NOT NULL DEFAULT 'resend',
  inbox_address text NOT NULL,
  mode text NOT NULL DEFAULT 'review_alert' CHECK (mode IN ('auto_log', 'review_alert')),
  default_visibility text NOT NULL DEFAULT 'shared' CHECK (default_visibility IN ('shared', 'private')),
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at timestamptz DEFAULT timezone('utc'::text, now()) NOT NULL,
  CONSTRAINT unique_inbound_mailbox_address UNIQUE (inbox_address)
);

CREATE INDEX IF NOT EXISTS idx_inbound_mailboxes_household
  ON public.inbound_mailboxes (household_id);

CREATE INDEX IF NOT EXISTS idx_inbound_mailboxes_address_lower
  ON public.inbound_mailboxes (lower(inbox_address));

ALTER TABLE public.inbound_mailboxes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Household members can view inbound mailboxes"
  ON public.inbound_mailboxes
  FOR SELECT
  USING (
    household_id IN (
      SELECT household_id FROM public.profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users can manage their own inbound mailbox"
  ON public.inbound_mailboxes
  FOR ALL
  USING (
    auth.uid() = user_id
    AND household_id IN (
      SELECT household_id FROM public.profiles WHERE id = auth.uid()
    )
  )
  WITH CHECK (
    auth.uid() = user_id
    AND household_id IN (
      SELECT household_id FROM public.profiles WHERE id = auth.uid()
    )
  );

CREATE TABLE IF NOT EXISTS public.merchant_rules (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  household_id uuid REFERENCES public.households(id) ON DELETE CASCADE NOT NULL,
  pattern text NOT NULL,
  normalized_merchant text NOT NULL,
  category_name text NOT NULL,
  default_tags text[] DEFAULT '{}'::text[] NOT NULL,
  default_ownership text CHECK (default_ownership IN ('ours', 'mine', 'partner')),
  default_bucket_id text,
  hit_count integer DEFAULT 1 NOT NULL,
  created_at timestamptz DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at timestamptz DEFAULT timezone('utc'::text, now()) NOT NULL,
  CONSTRAINT unique_merchant_rule_pattern UNIQUE (household_id, pattern)
);

CREATE INDEX IF NOT EXISTS idx_merchant_rules_household
  ON public.merchant_rules (household_id);

ALTER TABLE public.merchant_rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Household members can manage merchant rules"
  ON public.merchant_rules
  FOR ALL
  USING (
    household_id IN (
      SELECT household_id FROM public.profiles WHERE id = auth.uid()
    )
  )
  WITH CHECK (
    household_id IN (
      SELECT household_id FROM public.profiles WHERE id = auth.uid()
    )
  );

CREATE TABLE IF NOT EXISTS public.ingest_events (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  household_id uuid REFERENCES public.households(id) ON DELETE CASCADE NOT NULL,
  member_role text NOT NULL CHECK (member_role IN ('A', 'B')),
  provider text NOT NULL DEFAULT 'resend',
  external_message_id text NOT NULL,
  rfc_message_id text,
  recipient_address text,
  sender text,
  subject text,
  raw_preview text,
  parsed_json jsonb,
  parse_method text,
  status text NOT NULL CHECK (status IN ('auto_logged', 'pending_review', 'skipped', 'duplicate', 'verification', 'failed')),
  error_message text,
  transaction_id uuid REFERENCES public.transactions(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT timezone('utc'::text, now()) NOT NULL,
  CONSTRAINT unique_ingest_external_message UNIQUE (provider, external_message_id)
);

CREATE INDEX IF NOT EXISTS idx_ingest_events_household_created
  ON public.ingest_events (household_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ingest_events_rfc_message_id
  ON public.ingest_events (household_id, rfc_message_id)
  WHERE rfc_message_id IS NOT NULL;

ALTER TABLE public.ingest_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Household members can view ingest events"
  ON public.ingest_events
  FOR SELECT
  USING (
    household_id IN (
      SELECT household_id FROM public.profiles WHERE id = auth.uid()
    )
  );
