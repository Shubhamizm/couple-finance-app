import type { NormalizedInboundEmail } from './types.ts';

const MONTHS: Record<string, number> = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

export function extractEmailAddress(raw: string): string {
  const match = raw.match(/<([^>]+)>/);
  const addr = match ? match[1] : raw;
  return addr.trim().toLowerCase();
}

export function stripHtmlToText(html?: string): string {
  if (!html) return '';
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<head[\s\S]*?<\/head>/gi, ' ')
    .replace(/<\/(p|div|tr|li|h[1-6]|br\s*\/?)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<td[^>]*>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#8377;|&#x20b9;/gi, '₹')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

export function buildCleanEmailBody(email: NormalizedInboundEmail): string {
  const htmlStripped = stripHtmlToText(email.htmlBody);
  const preferText = isGmailForwardingConfirmation(email) || !htmlStripped;
  const rawPrimary = preferText
    ? (email.textBody || '')
        .replace(/<https?:\/\/[^>\s]{45,}>/gi, ' ')
        .replace(/(\s|^)\*(?=\S)([^*\n]{1,80}?)\*(?=\s|[.,;:!?\n]|$)/g, '$1$2')
    : htmlStripped;
  const combined = `${email.subject || ''}\n${rawPrimary || ''}`.replace(/\r/g, '\n').replace(/[ \t]+/g, ' ').trim();
  return combined.slice(0, 6000);
}

export function normalizeDateString(rawDate?: string | null, fallbackIso?: string): string {
  const todayIso = (fallbackIso ? new Date(fallbackIso) : new Date()).toISOString().split('T')[0];
  if (!rawDate) return todayIso;

  const trimmed = rawDate.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;

  // DD/MM/YYYY or DD-MM-YYYY or DD/MM/YY
  const dmy = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    let year = Number(dmy[3]);
    if (year < 100) year += 2000;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  // DD-Mon-YY or DD Mon YYYY (e.g. 28-Jun-26, 20 Dec 2026)
  const dMonY = trimmed.match(/^(\d{1,2})[\s,-]+([A-Za-z]+)[\s,-]+(\d{2,4})$/);
  if (dMonY) {
    const day = Number(dMonY[1]);
    const month = MONTHS[dMonY[2].toLowerCase()];
    let year = Number(dMonY[3]);
    if (year < 100) year += 2000;
    if (month && day >= 1 && day <= 31) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  // Mon DD, YYYY (e.g. Dec 20, 2026)
  const monDY = trimmed.match(/^([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})$/);
  if (monDY) {
    const month = MONTHS[monDY[1].toLowerCase()];
    const day = Number(monDY[2]);
    const year = Number(monDY[3]);
    if (month && day >= 1 && day <= 31) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().split('T')[0];
  }
  return todayIso;
}

export function isGmailForwardingConfirmation(email: NormalizedInboundEmail): boolean {
  const fromAddr = extractEmailAddress(email.from || '');
  const subject = (email.subject || '').toLowerCase();
  return (
    fromAddr.includes('forwarding-noreply@google.com') ||
    subject.includes('gmail forwarding confirmation')
  );
}

export function extractGmailVerificationDetails(text: string): { code?: string; url?: string } {
  const codeMatch = text.match(/confirmation\s+code\s*[:\-]?\s*(\d{6,12})/i) || text.match(/\b(\d{9})\b/);
  const urlMatch = text.match(/https:\/\/mail\.google\.com\/mail\/[^\s<>"]+/i);
  return {
    code: codeMatch?.[1],
    url: urlMatch?.[0],
  };
}

export type EmailNoiseClassification = 'otp_or_promo' | 'declined' | 'transaction';

export function classifyEmailIntent(subject: string, text: string): EmailNoiseClassification {
  const combined = `${subject}\n${text}`.toLowerCase();

  if (
    /\b(declined|failed|unsuccessful|could not be processed|rejected)\b/i.test(combined) &&
    !/\b(refund|reversed)\b/i.test(combined)
  ) {
    return 'declined';
  }

  const hasOtp = /\b(otp|one time password|verification code|do not share)\b/i.test(combined);
  const hasSpendVerb = /\b(spent|debited|paid|charged|txn|transaction of|withdrawn|purchase)\b/i.test(combined);

  if (hasOtp && !hasSpendVerb) {
    return 'otp_or_promo';
  }

  if (
    /\b(pre-?approved|credit limit increase|apply now|cashback offer|flat \d+% off|reward points expiring|emi offer|unsubscribe)\b/i.test(combined) &&
    !hasSpendVerb
  ) {
    return 'otp_or_promo';
  }

  return 'transaction';
}
