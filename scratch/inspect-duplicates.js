import fs from 'fs';
import { createClient } from '@supabase/supabase-js';

// Read .env manually to avoid extra dependencies
const envContent = fs.readFileSync('.env', 'utf8');
const envVars = {};
envContent.split('\n').forEach(line => {
  const parts = line.split('=');
  if (parts.length >= 2) {
    envVars[parts[0].trim()] = parts.slice(1).join('=').trim();
  }
});

const supabaseUrl = envVars.VITE_SUPABASE_URL || 'https://trlyxgfdhioavfuljdpp.supabase.co';
const supabaseAnonKey = envVars.VITE_SUPABASE_ANON_KEY || 'sb_publishable_5MFltSET1x2z81Cg9dTEzQ_IYlJOa2h';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function run() {
  console.log("Fetching transactions...");
  
  const { data, error } = await supabase
    .from('transactions')
    .select('*')
    .limit(10);
    
  if (error) {
    console.error("Error fetching transactions:", error);
    return;
  }
  
  console.log(`Successfully fetched ${data.length} transactions:`);
  data.forEach((t, i) => {
    console.log(`[${i}] ID: ${t.id}`);
    console.log(`    Title: "${t.title}"`);
    console.log(`    Amount: ${t.amount} (Type: ${typeof t.amount})`);
    console.log(`    Date: ${t.date}`);
    console.log(`    Paid By: ${t.paid_by}`);
    console.log(`    Split Method: ${t.split_method}`);
    console.log(`    Created At: ${t.created_at}`);
  });
}

run();
