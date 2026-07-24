-- Migration to add created_by column to buckets table
-- This allows distinguishing which partner created a personal space, so it can be filtered out for the other partner.
ALTER TABLE public.buckets ADD COLUMN IF NOT EXISTS created_by TEXT;
