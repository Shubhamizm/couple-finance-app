import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';

// Read .env file manually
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

async function checkDb() {
  console.log("Checking Supabase connection...");
  
  // Let's get active households
  const { data: households, error: hhErr } = await supabase.from('households').select('*');
  if (hhErr) {
    console.error("Error fetching households:", hhErr);
    return;
  }
  console.log("Households:", households);

  // Let's get profiles
  const { data: profiles, error: profErr } = await supabase.from('profiles').select('*');
  if (profErr) {
    console.error("Error fetching profiles:", profErr);
    return;
  }
  console.log("Profiles:", profiles);

  // Let's get transactions
  const { data: transactions, error: txErr } = await supabase.from('transactions').select('*');
  if (txErr) {
    console.error("Error fetching transactions:", txErr);
    return;
  }
  console.log("Transactions count:", transactions?.length);
  if (transactions && transactions.length > 0) {
    console.log("Sample Transaction:", transactions[0]);
  }

  // Let's get notifications
  const { data: notifications, error: notifErr } = await supabase.from('notifications').select('*');
  if (notifErr) {
    console.error("Error fetching notifications:", notifErr);
    return;
  }
  console.log("Notifications count:", notifications?.length);
  if (notifications && notifications.length > 0) {
    console.log("Sample Notification:", notifications[0]);
  }

  // Let's get buckets
  const { data: buckets, error: bckErr } = await supabase.from('buckets').select('*');
  if (bckErr) {
    console.error("Error fetching buckets:", bckErr);
    return;
  }
  console.log("Buckets count:", buckets?.length);
  if (buckets && buckets.length > 0) {
    console.log("Sample Bucket:", buckets[0]);
    console.log("All buckets info:", buckets);
  }
}

checkDb().catch(console.error);
