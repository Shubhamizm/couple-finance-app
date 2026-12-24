-- Credit Card Statements & Due Date Tracking
CREATE TABLE IF NOT EXISTS public.card_statements (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  household_id uuid REFERENCES public.households(id) ON DELETE CASCADE NOT NULL,
  account_id uuid REFERENCES public.accounts(id) ON DELETE CASCADE NOT NULL,
  statement_month text NOT NULL, -- YYYY-MM
  statement_date date,
  due_date date,
  total_due numeric(12, 2) NOT NULL DEFAULT 0,
  min_due numeric(12, 2) NOT NULL DEFAULT 0,
  paid_amount numeric(12, 2) NOT NULL DEFAULT 0,
  paid_at timestamptz,
  status text NOT NULL DEFAULT 'unpaid' CHECK (status IN ('unpaid', 'partial', 'paid')),
  pdf_path text,
  source_ingest_event_id uuid REFERENCES public.ingest_events(id) ON DELETE SET NULL,
  last_reminded_days integer,
  created_at timestamptz DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at timestamptz DEFAULT timezone('utc'::text, now()) NOT NULL,
  CONSTRAINT unique_card_statement_month UNIQUE (account_id, statement_month)
);

CREATE INDEX IF NOT EXISTS idx_card_statements_household_due
  ON public.card_statements (household_id, due_date DESC);

ALTER TABLE public.card_statements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Household members can view card statements"
  ON public.card_statements
  FOR SELECT
  USING (
    household_id IN (
      SELECT household_id FROM public.profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Household members can manage card statements"
  ON public.card_statements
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

-- Optional per-card PDF unlock password (stored per household account for seamless in-app viewing)
ALTER TABLE public.accounts
  ADD COLUMN IF NOT EXISTS statement_pdf_password text;

-- Private storage bucket for encrypted credit card PDF statements
INSERT INTO storage.buckets (id, name, public)
VALUES ('statements', 'statements', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Household members can read own statements"
  ON storage.objects
  FOR SELECT
  USING (
    bucket_id = 'statements'
    AND (storage.foldername(name))[1] IN (
      SELECT household_id::text FROM public.profiles WHERE id = auth.uid()
    )
  );
