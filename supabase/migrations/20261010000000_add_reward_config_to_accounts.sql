-- Migration to add reward_config to accounts table
ALTER TABLE public.accounts 
ADD COLUMN IF NOT EXISTS reward_config jsonb;
