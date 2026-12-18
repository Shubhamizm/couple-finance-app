-- Migration to sync per-item custom icons and full recurring anchor due dates across devices
ALTER TABLE public.transactions
ADD COLUMN IF NOT EXISTS icon TEXT;

ALTER TABLE public.recurring_expenses
ADD COLUMN IF NOT EXISTS icon TEXT,
ADD COLUMN IF NOT EXISTS due_date TEXT;
