import { normalizeDateString } from './emailNormalizer.ts';
import type { InboundAttachment, ParsedStatementSummary } from './types.ts';

function parseAmount(raw: string): number {
  const cleaned = raw.replace(/,/g, '').trim();
  const val = parseFloat(cleaned);
  return Number.isFinite(val) ? val : 0;
}

export function isStatementEmail(
  subject: string,
  text: string,
  attachments?: InboundAttachment[]
): boolean {
  const sub = (subject || '').toLowerCase();
  const body = (text || '').toLowerCase();
  const combined = `${sub}\n${body}`;

  // Exclude single-swipe transaction alerts
  if (
    /\b(has been used for a transaction|was spent on your|debited from your|purchase of rs|upi txn)\b/i.test(
      combined
    ) &&
    !/\b(total amount due|minimum amount due|e-statement|monthly statement)\b/i.test(combined)
  ) {
    return false;
  }

  const hasPdfAttachment = (attachments || []).some(
    (a) =>
      a.contentType?.toLowerCase().includes('pdf') ||
      a.filename?.toLowerCase().endsWith('.pdf')
  );

  const hasStatementPhrase =
    /\b(credit card statement|e-statement|monthly statement|statement of account|total amount due|minimum amount due|total due|payment due date)\b/i.test(
      combined
    );

  if (hasStatementPhrase) return true;
  if (hasPdfAttachment && /\b(statement|card|due|billing)\b/i.test(combined)) return true;

  return false;
}

function extractCardLast4(combined: string): string {
  const patterns = [
    /(?:card\s*(?:no\.?|number|ending(?:\s+with|\s+in)?)|xx+|x{2,}|\*{2,})[\s:-]*(\d{4})\b/i,
    /\b\d{4}[\sx*]{4,12}(\d{4})\b/i,
  ];
  for (const p of patterns) {
    const m = combined.match(p);
    if (m?.[1]) return m[1];
  }
  return '';
}

function extractLabeledAmount(combined: string, labels: string[]): number {
  for (const label of labels) {
    const re = new RegExp(
      `(?:${label})[^\\d\\n]{0,30}(?:INR|Rs\\.?|₹)?\\s*([0-9,]+(?:\\.\\d{1,2})?)`,
      'i'
    );
    const m = combined.match(re);
    if (m?.[1]) {
      const val = parseAmount(m[1]);
      if (val >= 0) return val;
    }
  }
  return 0;
}

function extractLabeledDate(combined: string, labels: string[], fallbackIso?: string): string | undefined {
  for (const label of labels) {
    const re = new RegExp(
      `(?:${label})[^\\dA-Za-z\\n]{0,25}(\\d{1,2}[/-]\\d{1,2}[/-]\\d{2,4}|\\d{1,2}\\s+[A-Za-z]{3,9},?\\s+\\d{2,4}|[A-Za-z]{3,9}\\s+\\d{1,2},?\\s+\\d{4}|\\d{4}-\\d{2}-\\d{2})`,
      'i'
    );
    const m = combined.match(re);
    if (m?.[1]) {
      return normalizeDateString(m[1], fallbackIso);
    }
  }
  return undefined;
}

function inferBankHint(from: string, combined: string): string | undefined {
  const hay = `${from}\n${combined}`.toLowerCase();
  if (hay.includes('hdfc')) return 'hdfc';
  if (hay.includes('icici')) return 'icici';
  if (hay.includes('hsbc')) return 'hsbc';
  if (hay.includes('sbi')) return 'sbi';
  if (hay.includes('axis')) return 'axis';
  if (hay.includes('aubank') || hay.includes('au small') || hay.includes('ixigo')) return 'au';
  if (hay.includes('bobcard') || hay.includes('bank of baroda') || hay.includes('eterna')) return 'bob';
  if (hay.includes('scapia') || hay.includes('federal')) return 'scapia';
  if (hay.includes('onecard') || hay.includes('getonecard')) return 'onecard';
  return undefined;
}

export function parseStatementWithRegex(
  from: string,
  subject: string,
  text: string,
  fallbackIso?: string
): ParsedStatementSummary | null {
  const combined = `${subject}\n${text}`;
  const cardLast4 = extractCardLast4(combined);
  const bankHint = inferBankHint(from, combined);

  const totalDue = extractLabeledAmount(combined, [
    'total amount due',
    'total payment due',
    'total due',
    'amount payable',
    'new balance',
    'current balance',
  ]);
  const minDue = extractLabeledAmount(combined, [
    'minimum amount due',
    'minimum payment due',
    'min\\.? amount due',
    'min\\.? due',
  ]);
  const creditLimit = extractLabeledAmount(combined, [
    'total credit limit',
    'credit limit',
    'card limit',
    'sanctioned limit',
  ]);
  const cashbackCredited = extractLabeledAmount(combined, [
    'cashback\\s+credit(?:ed)?',
    'total\\s+cashback(?:\\s+earned)?',
    'cashback\\s+earned',
    'cashback\\s+for\\s+this\\s+statement',
  ]);
  const pointsEarned =
    cashbackCredited > 0
      ? 0
      : extractLabeledAmount(combined, [
          'neucoins\\s+earned',
          'cashpoints\\s+earned',
          'reward\\s+points\\s+earned',
          'points\\s+earned(?:\\s+in\\s+this\\s+statement)?',
          'opening\\s+balance\\s+[0-9,]+\\s+earned',
        ]);
  const rewardsCredited = cashbackCredited > 0 ? cashbackCredited : pointsEarned;
  const rewardsUnit =
    cashbackCredited > 0
      ? 'Cashback'
      : pointsEarned > 0
        ? /\bneucoin/i.test(combined)
          ? 'NeuCoins'
          : /\bcashpoint/i.test(combined)
            ? 'CashPoints'
            : 'Points'
        : undefined;

  const dueDate = extractLabeledDate(
    combined,
    ['payment due date', 'due date', 'due by', 'pay by'],
    fallbackIso
  );
  const statementDate = extractLabeledDate(
    combined,
    ['statement date', 'bill date', 'statement generated on', 'statement period ending'],
    fallbackIso
  );

  const refDate = statementDate || normalizeDateString(undefined, fallbackIso);
  let statementMonth = refDate.slice(0, 7);

  // Also check subject for "December-2026" or "Dec 2026"
  const subMonthMatch = subject.match(
    /\b(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)[\s-]+(20\d{2})\b/i
  );
  if (subMonthMatch) {
    const parsedSubDate = normalizeDateString(`01 ${subMonthMatch[1]} ${subMonthMatch[2]}`, fallbackIso);
    statementMonth = parsedSubDate.slice(0, 7);
  }

  return {
    cardLast4,
    bankHint,
    statementMonth,
    statementDate,
    dueDate,
    totalDue,
    minDue,
    creditLimit: creditLimit > 0 ? creditLimit : undefined,
    rewardsCredited: rewardsCredited > 0 ? rewardsCredited : undefined,
    rewardsUnit,
    confidence: totalDue > 0 && dueDate && cardLast4 ? 'high' : totalDue > 0 || dueDate ? 'medium' : 'low',
  };
}

export async function extractPdfText(
  pdfBytes: Uint8Array,
  password?: string
): Promise<string> {
  try {
    const pdfjsLib: any = await import('npm:pdfjs-dist@4.10.38/legacy/build/pdf.mjs');
    const loadingTask = pdfjsLib.getDocument({
      data: pdfBytes.slice(0),
      password: password || undefined,
      verbosity: 0,
      useSystemFonts: true,
      disableFontFace: true,
      isEvalSupported: false,
    });
    const pdf = await loadingTask.promise;
    const pagesToRead = Math.min(pdf.numPages || 1, 3);
    const chunks: string[] = [];
    for (let i = 1; i <= pagesToRead; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const pageText = (content.items || [])
        .map((item: any) => (typeof item?.str === 'string' ? item.str : ''))
        .filter(Boolean)
        .join(' ');
      if (pageText) chunks.push(pageText);
    }
    return chunks.join('\n');
  } catch (err) {
    console.warn('Statement PDF text extraction skipped:', (err as Error)?.message || err);
    return '';
  }
}

export async function parseStatementWithGemini(
  from: string,
  subject: string,
  text: string,
  options: { apiKey: string; model?: string; fallbackIso?: string }
): Promise<ParsedStatementSummary | null> {
  const { apiKey, model = 'gemini-2.0-flash', fallbackIso } = options;
  if (!apiKey) return null;

  const prompt = `Extract credit card monthly statement summary from this email/PDF.
Notes:
- Some banks (e.g. HSBC) format summary headers in one row and values in another row, and list cashback as a transaction like "CASHBACK CREDIT 1,263.00 CR" (set rewardsCredited: 1263, rewardsUnit: "Cashback").
- Some banks show a reward points table ("Opening balance X Earned Y ..."); extract earned points into rewardsCredited and set rewardsUnit ("Points", "NeuCoins", "CashPoints", or "Cashback").
Return ONLY JSON:
{
  "isStatement": true | false,
  "cardLast4": string (4 digits or ""),
  "bankHint": string (e.g. "hdfc", "icici", "hsbc", "sbi", "axis", "au", "scapia", "bob", "onecard", or ""),
  "statementDate": "YYYY-MM-DD" or "",
  "dueDate": "YYYY-MM-DD" or "",
  "totalDue": number,
  "minDue": number,
  "creditLimit": number,
  "rewardsCredited": number,
  "rewardsUnit": string (e.g. "Cashback", "Points", "NeuCoins", "CashPoints", or "")
}
From: ${from}
Subject: ${subject}
Body:
${text.slice(0, 4500)}`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0,
            responseMimeType: 'application/json',
          },
        }),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return null;

    const parsed = JSON.parse(rawText);
    if (!parsed?.isStatement) return null;

    const statementDate = parsed.statementDate
      ? normalizeDateString(parsed.statementDate, fallbackIso)
      : undefined;
    const dueDate = parsed.dueDate
      ? normalizeDateString(parsed.dueDate, fallbackIso)
      : undefined;
    const statementMonth = (statementDate || normalizeDateString(undefined, fallbackIso)).slice(0, 7);

    return {
      cardLast4: String(parsed.cardLast4 || '').replace(/\D/g, '').slice(-4),
      bankHint: parsed.bankHint ? String(parsed.bankHint).toLowerCase() : inferBankHint(from, subject),
      statementMonth,
      statementDate,
      dueDate,
      totalDue: Number(parsed.totalDue) || 0,
      minDue: Number(parsed.minDue) || 0,
      creditLimit: Number(parsed.creditLimit) > 0 ? Number(parsed.creditLimit) : undefined,
      rewardsCredited: Number(parsed.rewardsCredited) > 0 ? Number(parsed.rewardsCredited) : undefined,
      rewardsUnit: parsed.rewardsUnit ? String(parsed.rewardsUnit).trim() : undefined,
      confidence: parsed.totalDue > 0 && dueDate ? 'high' : 'medium',
    };
  } catch {
    return null;
  }
}
