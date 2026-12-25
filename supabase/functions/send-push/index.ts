import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.23.0";
import webpush from "npm:web-push@3.6.7";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const vapidPublicKey = Deno.env.get("VAPID_PUBLIC_KEY");
    const vapidPrivateKey = Deno.env.get("VAPID_PRIVATE_KEY");

    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error("Missing Supabase URL or Service Role Key in environment variables.");
    }
    if (!vapidPublicKey || !vapidPrivateKey) {
      throw new Error("Missing VAPID Public/Private keys in environment variables.");
    }

    // 1. Authenticate Request: exact SUPABASE_SERVICE_ROLE_KEY match or gateway-verified service_role JWT
    const authHeader = req.headers.get("Authorization") || "";
    const bearerToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";

    let isAuthorizedServiceRole = Boolean(bearerToken && bearerToken === supabaseServiceKey);
    if (!isAuthorizedServiceRole && bearerToken.split(".").length === 3) {
      try {
        const b64Payload = bearerToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
        const padded = b64Payload.padEnd(Math.ceil(b64Payload.length / 4) * 4, "=");
        const jwtClaims = JSON.parse(atob(padded));
        if (jwtClaims?.role === "service_role") {
          isAuthorizedServiceRole = true;
        }
      } catch {
        // Invalid JWT payload; keep unauthorized
      }
    }

    if (!isAuthorizedServiceRole) {
      console.error("Unauthorized request: missing service_role credentials.");
      return new Response(
        JSON.stringify({ success: false, error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Set VAPID Details
    webpush.setVapidDetails(
      'mailto:honeyly-alerts@example.com',
      vapidPublicKey,
      vapidPrivateKey
    );

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Parse the database webhook payload
    const body = await req.json();
    const record = body.record || body; // Fallback if direct payload

    if (!record || !record.recipient_id || !record.household_id) {
      return new Response(
        JSON.stringify({ success: false, error: "Invalid payload: missing recipient_id or household_id" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { recipient_id, household_id, title, message, type } = record;
    const notificationType = type || 'system';

    console.log(`Processing notification for user ${recipient_id} (household ${household_id}) of type: ${notificationType}`);

    // Resolve 'A' or 'B' to the actual profile UUID and preferences in the household
    const { data: members, error: mErr } = await supabase
      .from("profiles")
      .select("id, notification_preferences")
      .eq("household_id", household_id);

    if (mErr) {
      throw mErr;
    }

    if (!members || members.length === 0) {
      throw new Error(`No profiles found for household: ${household_id}`);
    }

    // Sort members alphabetically: sorted[0] is 'A', sorted[1] is 'B'
    const sortedMembers = [...members].sort((x, y) => x.id.localeCompare(y.id));
    const recipientIndex = recipient_id === 'A' ? 0 : 1;
    const targetMember = sortedMembers[recipientIndex];
    const targetUserUuid = targetMember?.id;
    const profilePrefs = (targetMember?.notification_preferences || {}) as Record<string, any>;

    if (!targetUserUuid) {
      console.log(`Recipient '${recipient_id}' not found in household ${household_id} (partner may not have joined yet). Skipping push.`);
      return new Response(
        JSON.stringify({ success: true, message: `Recipient '${recipient_id}' not found in household. Partner may not have joined yet.` }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Resolved recipient ${recipient_id} to profile UUID: ${targetUserUuid}`);

    // Query active push subscriptions for the recipient
    const { data: subscriptions, error: subError } = await supabase
      .from("push_subscriptions")
      .select("endpoint, p256dh, auth, preferences")
      .eq("user_id", targetUserUuid);

    if (subError) {
      throw subError;
    }

    if (!subscriptions || subscriptions.length === 0) {
      console.log(`No active push subscriptions found for user: ${recipient_id} (${targetUserUuid})`);
      return new Response(
        JSON.stringify({ success: true, message: "No subscriptions registered for user." }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let sentCount = 0;
    let skippedCount = 0;

    const pushPromises = subscriptions.map(async (sub) => {
      // 1. Check user notification preferences (profiles.notification_preferences takes precedence over device prefs)
      const devicePrefs = (sub.preferences || {}) as Record<string, any>;
      const mergedPrefs: Record<string, any> = { ...devicePrefs, ...profilePrefs };
      const prefKey = notificationType === 'goal' ? 'savings' : notificationType;
      const isTypeEnabled = mergedPrefs[prefKey] !== false; // Default to true if not specified

      if (!isTypeEnabled) {
        console.log(`Push skipped for endpoint due to user preferences filtering out: ${notificationType}`);
        skippedCount++;
        return;
      }

      // 2. Build the push subscription configuration
      const pushSubscription = {
        endpoint: sub.endpoint,
        keys: {
          p256dh: sub.p256dh,
          auth: sub.auth
        }
      };

      // 3. Encrypt and dispatch the push notification
      const rawMetaUrl = record.meta?.isExternalVerification
        ? '/?openNotifications=true'
        : (
            record.meta?.url ||
            record.meta?.click_action ||
            (record.meta?.expenseId
              ? `/?editId=${record.meta.expenseId}`
              : record.meta?.accountId
                ? `/?accountId=${record.meta.accountId}`
                : record.meta?.recurringId
                  ? '/?tab=subscriptions'
                  : '')
          );
      const normalizedPushUrl = typeof rawMetaUrl === 'string' && rawMetaUrl.startsWith('/expense/new?')
        ? `/?${rawMetaUrl.slice('/expense/new?'.length)}`
        : rawMetaUrl;

      const payload = JSON.stringify({
        title: title || "Honeyly Update",
        body: message || "",
        tag: `honeyly-${notificationType}`,
        type: notificationType,
        url: normalizedPushUrl
      });

      try {
        await webpush.sendNotification(pushSubscription, payload);
        sentCount++;
      } catch (err: any) {
        console.error(`Failed to send push to endpoint: ${sub.endpoint}`, err);

        // Clean up expired or invalid subscriptions (HTTP 410 Gone / 404 Not Found)
        if (err.statusCode === 410 || err.statusCode === 404) {
          console.log(`Deleting expired push subscription: ${sub.endpoint}`);
          await supabase
            .from("push_subscriptions")
            .delete()
            .eq("endpoint", sub.endpoint);
        }
      }
    });

    await Promise.all(pushPromises);

    return new Response(
      JSON.stringify({ success: true, sent: sentCount, skipped: skippedCount }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (err: any) {
    console.error("Error dispatching push notifications:", err);
    return new Response(
      JSON.stringify({ success: false, error: err.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
