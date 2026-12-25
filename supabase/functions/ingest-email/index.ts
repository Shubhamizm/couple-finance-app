// Thin Resend Inbound Webhook adapter.
// Only provider-specific responsibilities live here:
//   1. Verify Svix HMAC-SHA256 webhook signature
//   2. Fetch full email body via Resend Receiving API (webhooks carry metadata only)
//   3. Map Resend payload -> NormalizedInboundEmail and call processNormalizedEmail()
//
// Swapping later to CloudMailin, Cloudflare Email Workers, or Gmail Pub/Sub requires
// only adding a sibling adapter that produces NormalizedInboundEmail and calls processNormalizedEmail().

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import type { InboundAttachment, NormalizedInboundEmail } from '../_shared/types.ts';
import { processNormalizedEmail } from '../_shared/emailIngestPipeline.ts';
import { lastPdfExtractError } from '../_shared/pdfExtractor.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, svix-id, svix-timestamp, svix-signature',
};

function decodeBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function encodeBase64(bytes: ArrayBuffer): string {
  const view = new Uint8Array(bytes);
  let binary = '';
  for (let i = 0; i < view.length; i++) {
    binary += String.fromCharCode(view[i]);
  }
  return btoa(binary);
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function verifyResendSvixSignature(
  req: Request,
  rawBody: string,
  webhookSecret: string
): Promise<boolean> {
  const svixId = req.headers.get('svix-id');
  const svixTimestamp = req.headers.get('svix-timestamp');
  const svixSignature = req.headers.get('svix-signature');

  if (!svixId || !svixTimestamp || !svixSignature) {
    return false;
  }

  const tsSeconds = Number(svixTimestamp);
  const nowSeconds = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(tsSeconds) || Math.abs(nowSeconds - tsSeconds) > 300) {
    console.warn('Resend webhook rejected: timestamp outside 5-minute replay window');
    return false;
  }

  const cleanSecret = webhookSecret.startsWith('whsec_')
    ? webhookSecret.slice('whsec_'.length)
    : webhookSecret;
  const secretBytes = decodeBase64(cleanSecret);

  const key = await crypto.subtle.importKey(
    'raw',
    secretBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const signedPayload = new TextEncoder().encode(`${svixId}.${svixTimestamp}.${rawBody}`);
  const mac = await crypto.subtle.sign('HMAC', key, signedPayload);
  const expectedSig = encodeBase64(mac);

  const candidates = svixSignature.split(' ').map((part) => part.trim()).filter(Boolean);
  for (const candidate of candidates) {
    const [version, sigValue] = candidate.split(',');
    if (version === 'v1' && sigValue && timingSafeEqual(sigValue, expectedSig)) {
      return true;
    }
  }

  return false;
}

interface ResendReceivedEmailPayload {
  id?: string;
  email_id?: string;
  from?: string;
  to?: string[] | string;
  subject?: string;
  text?: string | null;
  html?: string | null;
  created_at?: string;
  message_id?: string;
  headers?: Record<string, string>;
  attachments?: Array<{
    id?: string;
    filename?: string;
    content_type?: string;
    download_url?: string;
  }>;
}

async function fetchResendAttachments(
  emailId: string,
  resendApiKey: string
): Promise<InboundAttachment[]> {
  try {
    const res = await fetch(
      `https://api.resend.com/emails/receiving/${encodeURIComponent(emailId)}/attachments`,
      {
        method: 'GET',
        headers: { Authorization: `Bearer ${resendApiKey}` },
      }
    );
    if (!res.ok) return [];
    const payload = await res.json();
    const list = Array.isArray(payload?.data) ? payload.data : Array.isArray(payload) ? payload : [];
    return list
      .filter((item: { filename?: string; content_type?: string }) => {
        const fn = (item.filename || '').toLowerCase();
        const ct = (item.content_type || '').toLowerCase();
        return fn.endsWith('.pdf') || ct.includes('pdf');
      })
      .map((item: { filename?: string; content_type?: string; download_url?: string }) => ({
        filename: String(item.filename || 'statement.pdf'),
        contentType: String(item.content_type || 'application/pdf'),
        downloadUrl: item.download_url ? String(item.download_url) : undefined,
      }));
  } catch {
    return [];
  }
}

async function fetchResendReceivedEmail(
  emailId: string,
  resendApiKey: string
): Promise<ResendReceivedEmailPayload | null> {
  const res = await fetch(`https://api.resend.com/emails/receiving/${encodeURIComponent(emailId)}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${resendApiKey}`,
    },
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error(`Resend receiving API error (${res.status}):`, errText);
    return null;
  }

  return (await res.json()) as ResendReceivedEmailPayload;
}

function adaptResendToNormalizedEmail(
  eventData: ResendReceivedEmailPayload,
  fullEmail: ResendReceivedEmailPayload | null,
  attachments: InboundAttachment[]
): NormalizedInboundEmail {
  const source = fullEmail || eventData;
  const rawTo = source.to ?? eventData.to ?? [];
  const toList = Array.isArray(rawTo) ? rawTo : [rawTo];

  const headerMessageId =
    source.message_id ||
    source.headers?.['message-id'] ||
    source.headers?.['Message-ID'] ||
    null;

  return {
    provider: 'resend',
    externalMessageId: String(eventData.email_id || source.id || crypto.randomUUID()),
    rfcMessageId: headerMessageId ? String(headerMessageId).trim() : null,
    from: String(source.from || eventData.from || ''),
    to: toList.map(String),
    subject: String(source.subject || eventData.subject || ''),
    textBody: String(source.text || eventData.text || ''),
    htmlBody: source.html || eventData.html || undefined,
    receivedAt: source.created_at || eventData.created_at || new Date().toISOString(),
    attachments: attachments.length > 0 ? attachments : undefined,
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const resendApiKey = Deno.env.get('RESEND_API_KEY') || '';
    const resendWebhookSecret = Deno.env.get('RESEND_WEBHOOK_SECRET') || '';
    const geminiApiKey = Deno.env.get('GEMINI_API_KEY') || '';
    const geminiModel = Deno.env.get('GEMINI_MODEL') || '';

    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
    }
    if (!resendWebhookSecret) {
      throw new Error('Missing RESEND_WEBHOOK_SECRET');
    }

    const rawBody = await req.text();
    const authHeader = req.headers.get('authorization') || req.headers.get('Authorization') || '';
    const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice('Bearer '.length).trim() : '';
    const replayKeyHeader = req.headers.get('x-replay-key')?.trim() || '';
    let isServiceRoleReplay =
      (bearerToken && timingSafeEqual(bearerToken, supabaseServiceKey)) ||
      (replayKeyHeader && timingSafeEqual(replayKeyHeader, supabaseServiceKey));

    if (!isServiceRoleReplay && bearerToken && !req.headers.get('svix-signature')) {
      const adminCheck = await fetch(`${supabaseUrl}/auth/v1/admin/users?per_page=1`, {
        headers: { apikey: bearerToken, Authorization: `Bearer ${bearerToken}` },
      });
      isServiceRoleReplay = adminCheck.ok;
    }

    if (isServiceRoleReplay) {
      const replayPayload = JSON.parse(rawBody) as {
        replayResendEmailId?: string;
        force?: boolean;
      };
      if (!replayPayload.replayResendEmailId) {
        return new Response(JSON.stringify({ error: 'Missing replayResendEmailId' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      if (!resendApiKey) {
        throw new Error('Missing RESEND_API_KEY to fetch received email');
      }
      const emailId = replayPayload.replayResendEmailId;
      const fullEmail = await fetchResendReceivedEmail(emailId, resendApiKey);
      if (!fullEmail) {
        return new Response(
          JSON.stringify({ error: 'Failed to retrieve email from Resend Receiving API' }),
          { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      const attachments = await fetchResendAttachments(emailId, resendApiKey);
      const normalized = adaptResendToNormalizedEmail({ email_id: emailId }, fullEmail, attachments);
      const supabase = createClient(supabaseUrl, supabaseServiceKey);
      if (replayPayload.force) {
        await supabase
          .from('ingest_events')
          .delete()
          .eq('provider', 'resend')
          .eq('external_message_id', emailId);
      }
      const result = await processNormalizedEmail(supabase, normalized, {
        geminiApiKey: geminiApiKey || undefined,
        geminiModel: geminiModel || undefined,
      });
      return new Response(JSON.stringify({ ok: true, replay: true, result, lastPdfExtractError }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const isValidSignature = await verifyResendSvixSignature(req, rawBody, resendWebhookSecret);
    if (!isValidSignature) {
      return new Response(JSON.stringify({ error: 'Invalid webhook signature' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const event = JSON.parse(rawBody) as {
      type?: string;
      data?: ResendReceivedEmailPayload;
    };

    if (event.type !== 'email.received' || !event.data) {
      return new Response(
        JSON.stringify({ ok: true, ignored: true, type: event.type || 'unknown' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const emailId = event.data.email_id || event.data.id;
    let fullEmail: ResendReceivedEmailPayload | null = null;

    // Resend webhooks omit text/html bodies; fetch via Receiving API when text/html aren't inline
    if (emailId && !event.data.text && !event.data.html) {
      if (!resendApiKey) {
        throw new Error('Missing RESEND_API_KEY to fetch received email body');
      }
      fullEmail = await fetchResendReceivedEmail(emailId, resendApiKey);
      if (!fullEmail) {
        return new Response(
          JSON.stringify({ error: 'Failed to retrieve email body from Resend Receiving API' }),
          { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    const attachments =
      emailId && resendApiKey ? await fetchResendAttachments(emailId, resendApiKey) : [];

    const normalized = adaptResendToNormalizedEmail(event.data, fullEmail, attachments);
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    const result = await processNormalizedEmail(supabase, normalized, {
      geminiApiKey: geminiApiKey || undefined,
      geminiModel: geminiModel || undefined,
    });

    return new Response(JSON.stringify({ ok: true, result }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('ingest-email error:', err);
    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : 'Internal server error',
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
