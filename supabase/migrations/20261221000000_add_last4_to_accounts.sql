-- Add optional last_4 digits column on accounts for bank/email/statement matching
ALTER TABLE public.accounts
  ADD COLUMN IF NOT EXISTS last_4 text;

CREATE INDEX IF NOT EXISTS idx_accounts_household_last4
  ON public.accounts (household_id, last_4)
  WHERE last_4 IS NOT NULL;
