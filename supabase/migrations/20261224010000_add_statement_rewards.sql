-- Track actual cashback / reward points credited on monthly credit card statements
ALTER TABLE public.card_statements
  ADD COLUMN IF NOT EXISTS rewards_credited numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS rewards_unit text;
