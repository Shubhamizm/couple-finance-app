-- Migration to add multi-currency details to transactions
ALTER TABLE public.transactions 
ADD COLUMN IF NOT EXISTS original_amount numeric,
ADD COLUMN IF NOT EXISTS original_currency text,
ADD COLUMN IF NOT EXISTS exchange_rate numeric;
