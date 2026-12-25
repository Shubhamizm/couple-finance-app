-- Add user-level notification preferences (toggles + configurable reminder lead days)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS notification_preferences jsonb NOT NULL DEFAULT '{
    "expense": true,
    "recurring": true,
    "statement_due": true,
    "budget_alert": true,
    "savings": true,
    "system": true,
    "recurring_days_before": [5, 3, 1],
    "statement_days_before": [5, 3, 1, 0]
  }'::jsonb;

-- Track last reminder sent per recurring bill cycle to prevent duplicate alerts
ALTER TABLE public.recurring_expenses
  ADD COLUMN IF NOT EXISTS last_reminded_cycle text,
  ADD COLUMN IF NOT EXISTS last_reminded_days integer;
