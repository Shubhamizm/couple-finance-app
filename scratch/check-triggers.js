import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

const envPath = '/Users/shubham/.gemini/antigravity/scratch/couples-finance-app/.env';
const envContent = fs.readFileSync(envPath, 'utf-8');
const envVars = {};
envContent.split('\n').forEach(line => {
  const parts = line.split('=');
  if (parts.length >= 2) {
    const key = parts[0].trim();
    const value = parts.slice(1).join('=').trim();
    envVars[key] = value;
  }
});

const supabaseUrl = envVars['VITE_SUPABASE_URL'];
const supabaseAnonKey = envVars['VITE_SUPABASE_ANON_KEY'];
const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function checkTriggers() {
  console.log("Checking for triggers on households/profiles/accounts tables...");
  // Let's run RPC or query if possible
  // Wait, does Postgrest let us query pg_catalog?
  // Usually, Postgrest does not expose pg_catalog unless it's explicitly enabled in the API schema.
  // But let's try querying pg_catalog tables via Postgrest just in case.
  try {
    const { data, error } = await supabase.from('pg_trigger').select('*');
    if (error) {
      console.log("pg_trigger query failed (expected for security):", error.message);
    } else {
      console.log("Triggers:", data);
    }
  } catch (e) {
    console.log("pg_trigger error:", e);
  }

  // Let's try executing a custom RPC or query.
  // Wait, let's see if there is any other way to test if there's a trigger.
  // Let's check what households table has.
  const { data: hh, error: hhErr } = await supabase.from('households').select('*').limit(1);
  console.log("Households sample:", hh, hhErr);
}

checkTriggers().catch(console.error);
