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

async function checkAccounts() {
  console.log("Fetching all accounts from database...");
  const { data: accounts, error } = await supabase.from('accounts').select('*');
  if (error) {
    console.error("Error fetching accounts:", error);
    return;
  }
  console.log("Total accounts in database:", accounts?.length);
  console.log("Accounts list:");
  console.log(JSON.stringify(accounts, null, 2));
}

checkAccounts().catch(console.error);
