-- Migration to fix percentage split details stored as amounts instead of percentages
UPDATE transactions
SET split_details = jsonb_build_object(
  'A', ROUND((COALESCE((split_details->>'A')::numeric, 0) / amount) * 100, 2),
  'B', ROUND((COALESCE((split_details->>'B')::numeric, 0) / amount) * 100, 2)
)
WHERE split_method = 'percentage'
  AND amount > 0
  AND split_details IS NOT NULL
  AND ABS((COALESCE((split_details->>'A')::numeric, 0) + COALESCE((split_details->>'B')::numeric, 0)) - amount) < 1.0;
