-- Webhook Setup Trigger for Supabase Edge Function
--
-- This script creates a Postgres trigger to call the 'send-push' Edge Function.
--
-- ALTERNATIVE (RECOMMENDED): You can set this up directly in the Supabase Dashboard:
-- 1. Go to Database -> Webhooks -> click "Enable Webhooks" (if not active).
-- 2. Click "Create Webhook".
-- 3. Name: send_push_webhook
-- 4. Table: notifications, Event: INSERT
-- 5. Action: Supabase Edge Function
-- 6. Method: POST, Function: send-push
-- 7. Click Save.

-- Enable pg_net extension
create extension if not exists pg_net with schema extensions;

-- Create trigger function
create or replace function public.on_new_notification_trigger()
returns trigger as $$
declare
  project_ref text := 'trlyxgfdhioavfuljdpp';
  service_role_key text := 'YOUR_SUPABASE_SERVICE_ROLE_KEY'; -- Replace with your actual service role key
begin
  perform
    net.http_post(
      url := 'https://' || project_ref || '.supabase.co/functions/v1/send-push',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || service_role_key
      ),
      body := jsonb_build_object(
        'record', row_to_json(new)
      )::text,
      timeout_milliseconds := 5000
    );
  return new;
end;
$$ language plpgsql security definer;

-- Create the trigger on notifications table
drop trigger if exists on_notification_insert on public.notifications;
create trigger on_notification_insert
  after insert on public.notifications
  for each row
  execute function public.on_new_notification_trigger();
