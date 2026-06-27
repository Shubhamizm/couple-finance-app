-- Ensure primary_currency_code and exchange_rates columns exist in households table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_schema = 'public' 
      AND table_name = 'households' 
      AND column_name = 'primary_currency_code'
  ) THEN
    ALTER TABLE public.households ADD COLUMN primary_currency_code text DEFAULT 'INR';
  END IF;

  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_schema = 'public' 
      AND table_name = 'households' 
      AND column_name = 'exchange_rates'
  ) THEN
    ALTER TABLE public.households ADD COLUMN exchange_rates jsonb DEFAULT '{}'::jsonb;
  END IF;
END;
$$;

-- Migration to support solo cloud mode by adding the create_solo_household RPC function
CREATE OR REPLACE FUNCTION public.create_solo_household()
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  new_household_id uuid;
  user_email text;
  user_name text;
  result json;
BEGIN
  -- Check if user already has a household to avoid overwriting or creating orphans
  IF EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND household_id IS NOT NULL) THEN
    RAISE EXCEPTION 'User already belongs to a household';
  END IF;

  -- Get user email and name if possible
  user_email := auth.email();
  user_name := COALESCE(
    (SELECT display_name FROM public.profiles WHERE id = auth.uid()),
    split_part(user_email, '@', 1)
  );

  -- Create household with default single-user settings (INR / ₹)
  INSERT INTO public.households (
    name_a,
    currency,
    primary_currency_code,
    split_mode
  ) VALUES (
    user_name,
    '₹',
    'INR',
    'fully-shared'
  )
  RETURNING id INTO new_household_id;

  -- Update user profile to link to the new household and mark status as 'solo'
  UPDATE public.profiles
  SET 
    household_id = new_household_id,
    status = 'solo'
  WHERE id = auth.uid();

  result := json_build_object(
    'success', true,
    'household_id', new_household_id
  );

  RETURN result;
END;
$$;
