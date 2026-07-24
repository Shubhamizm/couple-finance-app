-- Add idempotency_key column to transactions table
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(255);

-- Add a UNIQUE constraint on idempotency_key to prevent duplicate inserts
ALTER TABLE transactions ADD CONSTRAINT unique_transaction_idempotency_key UNIQUE (idempotency_key);
