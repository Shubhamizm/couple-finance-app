-- Migration to add account_id to recurring_expenses table
ALTER TABLE public.recurring_expenses 
ADD COLUMN IF NOT EXISTS account_id text;
