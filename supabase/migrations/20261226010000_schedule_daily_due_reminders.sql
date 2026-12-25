-- Daily due-date reminder runner executed by pg_cron at 09:00 IST (03:30 UTC).
-- Inserts into public.notifications, which fires the existing send_push_webhook trigger automatically.
CREATE OR REPLACE FUNCTION public.run_daily_due_reminders()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_today date := (timezone('Asia/Kolkata', now()))::date;
  v_stmt_sent integer := 0;
  v_rec_sent integer := 0;
  v_stmt record;
  v_rec record;
  v_recipient_role text;
  v_prefs jsonb;
  v_days_left integer;
  v_days_arr integer[];
  v_matched integer;
  v_remaining numeric;
  v_due_phrase text;
  v_cycle_key text;
  v_due_date date;
  v_year integer;
  v_month integer;
  v_day integer;
  v_last_day integer;
  v_anchor_month integer;
  v_anchor_day integer;
  v_offset integer;
  v_total_months integer;
  v_interval integer;
  v_steps integer;
  v_already_paid boolean;
  v_last_reminded integer;
BEGIN
  -- 1. Credit Card Statement Due Reminders (owner only)
  FOR v_stmt IN
    SELECT
      cs.id,
      cs.household_id,
      cs.account_id,
      cs.statement_month,
      cs.due_date,
      cs.total_due,
      cs.paid_amount,
      cs.last_reminded_days,
      a.name AS account_name,
      a.owner AS account_owner
    FROM public.card_statements cs
    JOIN public.accounts a ON a.id = cs.account_id
    WHERE cs.status IN ('unpaid', 'partial')
      AND cs.due_date IS NOT NULL
  LOOP
    v_remaining := GREATEST(0, COALESCE(v_stmt.total_due, 0) - COALESCE(v_stmt.paid_amount, 0));
    IF v_remaining <= 0 THEN
      CONTINUE;
    END IF;

    v_recipient_role := CASE WHEN v_stmt.account_owner = 'B' THEN 'B' ELSE 'A' END;

    SELECT p.notification_preferences
      INTO v_prefs
    FROM (
      SELECT
        notification_preferences,
        ROW_NUMBER() OVER (ORDER BY id ASC) AS rn
      FROM public.profiles
      WHERE household_id = v_stmt.household_id
    ) p
    WHERE p.rn = CASE WHEN v_recipient_role = 'B' THEN 2 ELSE 1 END;

    IF COALESCE((v_prefs->>'statement_due')::boolean, true) = false THEN
      CONTINUE;
    END IF;

    SELECT COALESCE(array_agg(x::integer), ARRAY[5, 3, 1, 0])
      INTO v_days_arr
    FROM jsonb_array_elements_text(
      CASE
        WHEN jsonb_typeof(v_prefs->'statement_days_before') = 'array' THEN v_prefs->'statement_days_before'
        ELSE '[5,3,1,0]'::jsonb
      END
    ) AS x;

    v_days_left := (v_stmt.due_date - v_today);
    IF NOT (v_days_left = ANY(v_days_arr)) THEN
      CONTINUE;
    END IF;

    v_matched := v_days_left;
    IF v_stmt.last_reminded_days IS NOT NULL AND v_stmt.last_reminded_days <= v_matched THEN
      CONTINUE;
    END IF;

    v_due_phrase := CASE
      WHEN v_days_left = 0 THEN 'is due today'
      WHEN v_days_left = 1 THEN 'is due in 1 day (' || v_stmt.due_date::text || ')'
      ELSE 'is due in ' || v_days_left || ' days (' || v_stmt.due_date::text || ')'
    END;

    INSERT INTO public.notifications (
      household_id, recipient_id, sender_id, title, message, type, meta, status
    ) VALUES (
      v_stmt.household_id,
      v_recipient_role,
      'system',
      'Bill Due: ' || COALESCE(v_stmt.account_name, 'Credit Card'),
      '₹' || to_char(round(v_remaining), 'FM99,99,99,999') || ' ' || v_due_phrase || '.',
      'statement_due',
      jsonb_build_object(
        'accountId', v_stmt.account_id,
        'statementId', v_stmt.id,
        'statementMonth', v_stmt.statement_month,
        'daysBefore', v_matched
      ),
      'unread'
    );

    UPDATE public.card_statements
       SET last_reminded_days = v_matched,
           updated_at = now()
     WHERE id = v_stmt.id;

    v_stmt_sent := v_stmt_sent + 1;
  END LOOP;

  -- 2. Recurring Bill Reminders (paid_by only)
  FOR v_rec IN
    SELECT *
    FROM public.recurring_expenses
    WHERE is_active = true
      AND COALESCE(status, 'active') <> 'paused'
  LOOP
    v_recipient_role := CASE WHEN v_rec.paid_by = 'B' THEN 'B' ELSE 'A' END;

    SELECT p.notification_preferences
      INTO v_prefs
    FROM (
      SELECT
        notification_preferences,
        ROW_NUMBER() OVER (ORDER BY id ASC) AS rn
      FROM public.profiles
      WHERE household_id = v_rec.household_id
    ) p
    WHERE p.rn = CASE WHEN v_recipient_role = 'B' THEN 2 ELSE 1 END;

    IF COALESCE((v_prefs->>'recurring')::boolean, true) = false THEN
      CONTINUE;
    END IF;

    SELECT COALESCE(array_agg(x::integer), ARRAY[5, 3, 1])
      INTO v_days_arr
    FROM jsonb_array_elements_text(
      CASE
        WHEN jsonb_typeof(v_prefs->'recurring_days_before') = 'array' THEN v_prefs->'recurring_days_before'
        ELSE '[5,3,1]'::jsonb
      END
    ) AS x;

    v_due_date := NULL;
    v_cycle_key := NULL;
    v_year := EXTRACT(YEAR FROM v_today)::integer;
    v_month := EXTRACT(MONTH FROM v_today)::integer;
    v_day := GREATEST(1, COALESCE(v_rec.due_date_day, 1));

    IF v_rec.frequency = 'daily' THEN
      v_due_date := v_today;
      v_cycle_key := v_today::text;
    ELSIF v_rec.frequency IN ('weekly', 'biweekly') AND v_rec.due_date IS NOT NULL AND v_rec.due_date ~ '^\d{4}-\d{2}-\d{2}' THEN
      v_interval := CASE WHEN v_rec.frequency = 'biweekly' THEN 14 ELSE 7 END;
      v_steps := CASE
        WHEN (v_today - (substring(v_rec.due_date, 1, 10))::date) <= 0 THEN 0
        ELSE ceil((v_today - (substring(v_rec.due_date, 1, 10))::date)::numeric / v_interval)::integer
      END;
      v_due_date := (substring(v_rec.due_date, 1, 10))::date + (v_steps * v_interval);
      v_cycle_key := v_due_date::text;
    ELSIF v_rec.frequency = 'yearly' THEN
      v_anchor_month := CASE WHEN v_rec.due_date ~ '^\d{4}-\d{2}-\d{2}' THEN substring(v_rec.due_date, 6, 2)::integer ELSE v_month END;
      v_anchor_day := CASE WHEN v_rec.due_date ~ '^\d{4}-\d{2}-\d{2}' THEN substring(v_rec.due_date, 9, 2)::integer ELSE v_day END;
      FOR v_offset IN 0..1 LOOP
        v_last_day := EXTRACT(DAY FROM (make_date(v_year + v_offset, v_anchor_month, 1) + interval '1 month - 1 day'))::integer;
        v_due_date := make_date(v_year + v_offset, v_anchor_month, LEAST(v_anchor_day, v_last_day));
        v_cycle_key := to_char(v_due_date, 'YYYY-MM');
        IF v_due_date >= v_today AND NOT (COALESCE(v_rec.skipped_months, ARRAY[]::text[]) @> ARRAY[v_cycle_key]) THEN
          EXIT;
        END IF;
        v_due_date := NULL;
      END LOOP;
    ELSIF v_rec.frequency = 'quarterly' THEN
      v_anchor_month := CASE WHEN v_rec.due_date ~ '^\d{4}-\d{2}-\d{2}' THEN substring(v_rec.due_date, 6, 2)::integer ELSE v_month END;
      v_anchor_day := CASE WHEN v_rec.due_date ~ '^\d{4}-\d{2}-\d{2}' THEN substring(v_rec.due_date, 9, 2)::integer ELSE v_day END;
      FOR v_offset IN 0..8 LOOP
        v_total_months := v_year * 12 + (v_month - 1) + v_offset;
        IF mod((mod(v_total_months, 12) - (v_anchor_month - 1) + 12), 3) <> 0 THEN
          CONTINUE;
        END IF;
        v_last_day := EXTRACT(DAY FROM (make_date(v_total_months / 12, mod(v_total_months, 12) + 1, 1) + interval '1 month - 1 day'))::integer;
        v_due_date := make_date(v_total_months / 12, mod(v_total_months, 12) + 1, LEAST(v_anchor_day, v_last_day));
        v_cycle_key := to_char(v_due_date, 'YYYY-MM');
        IF v_due_date >= v_today AND NOT (COALESCE(v_rec.skipped_months, ARRAY[]::text[]) @> ARRAY[v_cycle_key]) THEN
          EXIT;
        END IF;
        v_due_date := NULL;
      END LOOP;
    ELSE
      -- Monthly
      FOR v_offset IN 0..3 LOOP
        v_total_months := v_year * 12 + (v_month - 1) + v_offset;
        v_last_day := EXTRACT(DAY FROM (make_date(v_total_months / 12, mod(v_total_months, 12) + 1, 1) + interval '1 month - 1 day'))::integer;
        v_due_date := make_date(v_total_months / 12, mod(v_total_months, 12) + 1, LEAST(v_day, v_last_day));
        v_cycle_key := to_char(v_due_date, 'YYYY-MM');
        IF v_due_date >= v_today AND NOT (COALESCE(v_rec.skipped_months, ARRAY[]::text[]) @> ARRAY[v_cycle_key]) THEN
          EXIT;
        END IF;
        v_due_date := NULL;
      END LOOP;
    END IF;

    IF v_due_date IS NULL OR v_cycle_key IS NULL THEN
      CONTINUE;
    END IF;

    v_days_left := (v_due_date - v_today);
    IF NOT (v_days_left = ANY(v_days_arr)) THEN
      CONTINUE;
    END IF;

    v_last_reminded := CASE WHEN v_rec.last_reminded_cycle = v_cycle_key THEN v_rec.last_reminded_days ELSE NULL END;
    IF v_last_reminded IS NOT NULL AND v_last_reminded <= v_days_left THEN
      CONTINUE;
    END IF;

    -- Skip if already logged for this monthly cycle
    IF length(v_cycle_key) = 7 THEN
      SELECT EXISTS (
        SELECT 1
        FROM public.transactions t
        WHERE t.household_id = v_rec.household_id
          AND t.recurring_expense_id = v_rec.id
          AND to_char(t.date::date, 'YYYY-MM') = v_cycle_key
      ) INTO v_already_paid;
      IF v_already_paid THEN
        CONTINUE;
      END IF;
    END IF;

    v_due_phrase := CASE
      WHEN v_days_left = 0 THEN 'is due today'
      WHEN v_days_left = 1 THEN 'is due in 1 day (' || v_due_date::text || ')'
      ELSE 'is due in ' || v_days_left || ' days (' || v_due_date::text || ')'
    END;

    INSERT INTO public.notifications (
      household_id, recipient_id, sender_id, title, message, type, meta, status
    ) VALUES (
      v_rec.household_id,
      v_recipient_role,
      'system',
      'Upcoming Bill: ' || v_rec.title,
      '₹' || to_char(round(COALESCE(v_rec.amount, 0)), 'FM99,99,99,999') || ' ' || v_due_phrase || '.',
      'recurring',
      jsonb_build_object(
        'recurringId', v_rec.id,
        'cycle', v_cycle_key,
        'daysBefore', v_days_left,
        'url', '/?tab=subscriptions'
      ),
      'unread'
    );

    UPDATE public.recurring_expenses
       SET last_reminded_cycle = v_cycle_key,
           last_reminded_days = v_days_left
     WHERE id = v_rec.id;

    v_rec_sent := v_rec_sent + 1;
  END LOOP;

  RETURN jsonb_build_object(
    'today_ist', v_today,
    'statement_reminders_sent', v_stmt_sent,
    'recurring_reminders_sent', v_rec_sent
  );
END;
$$;

-- Replace any existing job cleanly and schedule daily at 09:00 IST (03:30 UTC)
SELECT cron.unschedule('daily-due-reminders')
WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'daily-due-reminders');

SELECT cron.schedule(
  'daily-due-reminders',
  '30 3 * * *',
  $$SELECT public.run_daily_due_reminders();$$
);
