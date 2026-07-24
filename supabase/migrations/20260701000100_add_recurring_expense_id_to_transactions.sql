-- Migration to add link between transactions and recurring_expenses
ALTER TABLE public.transactions 
ADD COLUMN IF NOT EXISTS recurring_expense_id uuid REFERENCES public.recurring_expenses(id) ON DELETE SET NULL;
