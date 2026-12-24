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
      `(?:${label})[^\\d\\n]{0,30}(?:INR|Rs\\.?|₹|C\\b)?\\s*([0-9,]+(?:\\.\\d{1,2})?)`,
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
      `(?:${label})[^\\dA-Za-z\\n]{0,25}(\\d{1,2}[/-]\\d{1,2}[/-]\\d{2,4}|\\d{1,2}[\\s,-]+[A-Za-z]{3,9}[\\s,-]+\\d{2,4}|[A-Za-z]{3,9}\\s+\\d{1,2},?\\s+\\d{4}|\\d{4}-\\d{2}-\\d{2})`,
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
  if (hay.includes('onecard') || hay.includes('getonecard') || hay.includes('one credit card')) return 'onecard';
  if (hay.includes('bobcard') || hay.includes('bank of baroda') || hay.includes('eterna')) return 'bob';
  if (hay.includes('scapia') || hay.includes('federal')) return 'scapia';
  if (hay.includes('indusind') || hay.includes('indusland')) return 'indusind';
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

  let totalDue = extractLabeledAmount(combined, [
    'total amount due',
    'total payment due',
    'total due',
    'amount payable',
    'new balance',
    'current balance',
  ]);
  let minDue = extractLabeledAmount(combined, [
    'minimum amount due',
    'minimum payment due',
    'minimum due',
    'min\\.? amount due',
    'min\\.? due',
  ]);
  let creditLimit = extractLabeledAmount(combined, [
    'sanctioned credit limit',
    'total credit limit',
    'total limit',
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
  let rewardsCredited = cashbackCredited > 0 ? cashbackCredited : pointsEarned;
  let rewardsUnit =
    cashbackCredited > 0
      ? 'Cashback'
      : pointsEarned > 0
        ? /\bneucoin/i.test(combined)
          ? 'NeuCoins'
          : /\bcashpoint/i.test(combined)
            ? 'CashPoints'
            : 'Points'
        : undefined;

  let dueDate = extractLabeledDate(
    combined,
    ['payment due date', 'due date', 'due by', 'pay by'],
    fallbackIso
  );
  let statementDate = extractLabeledDate(
    combined,
    ['statement date', 'bill date', 'statement generated on', 'statement period ending'],
    fallbackIso
  );

  // Bank-specific extractors tuned to real statement PDF layouts
  if (bankHint === 'hdfc') {
    const hdfcSummary = combined.match(
      /TOTAL AMOUNT DUE\s+(?:C|₹|Rs\.?)?\s*([0-9,]+(?:\.\d{1,2})?)\s+MINIMUM DUE\s+(?:C|₹|Rs\.?)?\s*([0-9,]+(?:\.\d{1,2})?)/i
    );
    if (hdfcSummary) {
      totalDue = parseAmount(hdfcSummary[1]);
      minDue = parseAmount(hdfcSummary[2]);
    }
    const tataNeu = combined.match(
      /Opening NeuCoins with Bank\s+NeuCoins Earned\s*\(Base\+Bonus\)\s+NeuCoins Transferred to Tata Neu\s+Adjusted\/Lapsed\s+[0-9,]+\s+([0-9,]+)/i
    );
    const tataNeuSummary = combined.match(
      /Bonus NeuCoins Summary[\s\S]{0,180}?Total\s+([0-9,]+)/i
    );
    const hdfcPts = combined.match(
      /Opening Balance\s+Earned\s+Disbursed\s+Adjusted\/Lapsed\s+\d+\s+([0-9,]+)/i
    );
    const hdfcProgTotal = combined.match(/Rewards Program Points Summary[\s\S]{0,120}?Total\s+([0-9,]+)\s*pts/i);
    if (tataNeu?.[1] || tataNeuSummary?.[1]) {
      rewardsCredited = parseAmount(tataNeu?.[1] || tataNeuSummary?.[1] || '0');
      rewardsUnit = 'NeuCoins';
    } else if (hdfcPts?.[1] || hdfcProgTotal?.[1]) {
      rewardsCredited = parseAmount(hdfcPts?.[1] || hdfcProgTotal?.[1] || '0');
      rewardsUnit = /\bneucoin/i.test(combined) ? 'NeuCoins' : 'CashPoints';
    } else if (/swiggy\s+cashback/i.test(combined)) {
      const cbLines = [...combined.matchAll(/Swiggy\s+CashBack\s*\+\s*(?:C|₹|Rs\.?)?\s*([0-9,]+(?:\.\d{1,2})?)/gi)];
      if (cbLines.length > 0) {
        const sumCb = cbLines.reduce((acc, m) => acc + parseAmount(m[1]), 0);
        if (sumCb > 0) {
          rewardsCredited = Math.round(sumCb * 100) / 100;
          rewardsUnit = 'Cashback';
        }
      }
    }
  } else if (bankHint === 'bob') {
    // BOB Eterna: "Pay Now 200.00 ₹ 7,268.10DR" and "01/01/2027 Pay Now"
    const bobPayNow = combined.match(
      /(\d{1,2}[/-]\d{1,2}[/-]\d{2,4})\s+Pay Now\s+([0-9,]+(?:\.\d{1,2})?)\s+₹\s*([0-9,]+(?:\.\d{1,2})?)(?:DR|CR)?/i
    );
    if (bobPayNow) {
      dueDate = normalizeDateString(bobPayNow[1], fallbackIso);
      minDue = parseAmount(bobPayNow[2]);
      totalDue = parseAmount(bobPayNow[3]);
    }
    const bobRew = combined.match(
      /Opening Balance[\s\S]{0,40}?Earned[\s\S]{0,40}?Redeemed\/Expired[\s\S]{0,40}?Balance\s+\d+\s+([0-9,]+)/i
    );
    if (bobRew?.[1]) {
      rewardsCredited = parseAmount(bobRew[1]);
      rewardsUnit = 'Points';
    }
  } else if (bankHint === 'au') {
    const auRew = combined.match(
      /Opening balance\s+[0-9,]+\s+Earned\s+([0-9,]+)\s+Bonus Points\s+([0-9,]+)/i
    );
    if (auRew) {
      const earned = parseAmount(auRew[1]) + parseAmount(auRew[2]);
      if (earned > 0) {
        rewardsCredited = earned;
        rewardsUnit = 'Points';
      }
    }
  } else if (bankHint === 'scapia') {
    const scapiaRew = combined.match(/Rewards earned on transactions\s+([0-9,]+)/i);
    if (scapiaRew?.[1]) {
      rewardsCredited = parseAmount(scapiaRew[1]);
      rewardsUnit = 'Scapia Coins';
    }
  } else if (bankHint === 'hsbc') {
    const hsbcBlock = combined.match(
      /(\d{1,2}\s+[A-Z]{3}\s+\d{4})\s+([0-9,]+\.\d{2})\s+\d{1,2}\s+[A-Z]{3}\s+\d{4}\s+To\s+(\d{1,2}\s+[A-Z]{3}\s+\d{4})\s+([0-9,]+\.\d{2})\s+([0-9,]+\.\d{2})/i
    );
    if (hsbcBlock) {
      dueDate = normalizeDateString(hsbcBlock[1], fallbackIso);
      minDue = parseAmount(hsbcBlock[2]);
      statementDate = normalizeDateString(hsbcBlock[3], fallbackIso);
      totalDue = parseAmount(hsbcBlock[4]);
      creditLimit = parseAmount(hsbcBlock[5]);
    } else if (!dueDate) {
      const hsbcDue = combined.match(/ACCOUNT SUMMARY[\s\S]{0,350}?(\d{1,2}\s+[A-Z]{3}\s+\d{4})/i);
      if (hsbcDue?.[1]) {
        dueDate = normalizeDateString(hsbcDue[1], fallbackIso);
      }
    }
    if (creditLimit <= 0) {
      const hsbcAvail = combined.match(/Available Credit Limit\s+([0-9,]+(?:\.\d{1,2})?)/i);
      if (hsbcAvail?.[1] && totalDue > 0) {
        creditLimit = Math.round(parseAmount(hsbcAvail[1]) + totalDue);
      }
    }
  } else if (bankHint === 'icici') {
    const iciciAmz = combined.match(
      /Earnings\s+transfer{1,2}ed\s+to\s+Amazon\s+Pay\s+balance\*?\s+([0-9,]+(?:\.\d{1,2})?)/i
    );
    if (iciciAmz?.[1]) {
      rewardsCredited = parseAmount(iciciAmz[1]);
      rewardsUnit = 'Cashback';
    }
    const iciciDuePair = combined.match(
      /EARNINGS[\s\S]{0,200}?`\s*([0-9,]+\.\d{2})\s+`\s*([0-9,]+\.\d{2})/i
    );
    if (iciciDuePair) {
      const a = parseAmount(iciciDuePair[1]);
      const b = parseAmount(iciciDuePair[2]);
      if (a > 0 && b > 0) {
        minDue = Math.min(a, b);
        totalDue = Math.max(a, b);
      }
    }
  } else if (bankHint === 'onecard') {
    const oneCardBlock = combined.match(
      /Total\s+amount\s+due[\s\S]{0,40}?Minimum\s+amount\s+due[\s\S]{0,40}?Payment\s+due\s+date[\s\S]{0,60}?(?:₹|Rs\.?|INR)?\s*([0-9,]+(?:\.\d{1,2})?)\s+(?:₹|Rs\.?|INR)?\s*([0-9,]+(?:\.\d{1,2})?)\s+(\d{1,2}\s+[A-Za-z]{3,9},?\s+\d{4}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})/i
    );
    if (oneCardBlock) {
      totalDue = parseAmount(oneCardBlock[1]);
      minDue = parseAmount(oneCardBlock[2]);
      dueDate = normalizeDateString(oneCardBlock[3], fallbackIso);
    }
  } else if (bankHint === 'axis') {
    const axisSummary = combined.match(
      /PAYMENT\s+SUMMARY[\s\S]{0,160}?\d{1,2}\/\d{1,2}\/\d{4}\s*-\s*\d{1,2}\/\d{1,2}\/\d{4}\s+(\d{1,2}\/\d{1,2}\/\d{4})\s+(\d{1,2}\/\d{1,2}\/\d{4})\s+([0-9,]+\.\d{2})\s*(?:Dr|Cr)?\s+([0-9,]+\.\d{2})\s*(?:Dr|Cr)?/i
    );
    if (axisSummary) {
      dueDate = normalizeDateString(axisSummary[1], fallbackIso);
      statementDate = normalizeDateString(axisSummary[2], fallbackIso);
      totalDue = parseAmount(axisSummary[3]);
      minDue = parseAmount(axisSummary[4]);
    }
    const axisLimit = combined.match(
      /\d{4,6}\*{4,8}\d{4}\s+([0-9,]+\.\d{2})\s+([0-9,]+\.\d{2})\s+([0-9,]+\.\d{2})/
    );
    if (axisLimit?.[1]) {
      creditLimit = parseAmount(axisLimit[1]);
    }
    const axisCashback = combined.match(
      /CASHBACK\s+DETAILS\s+Cashback\s+Earned\s+Cashback\s+Credited\s+([0-9,]+(?:\.\d{1,2})?)\s+([0-9,]+(?:\.\d{1,2})?)/i
    );
    if (axisCashback) {
      const earned = parseAmount(axisCashback[1]);
      const credited = parseAmount(axisCashback[2]);
      if (credited > 0 || earned > 0) {
        rewardsCredited = credited > 0 ? credited : earned;
        rewardsUnit = 'Cashback';
      }
    }
  }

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
    const pdfWorkerUrl = 'npm:pdfjs-dist@4.10.38/legacy/build/pdf.worker.mjs';
    const pdfModuleUrl = 'npm:pdfjs-dist@4.10.38/legacy/build/pdf.mjs';
    if (!(globalThis as Record<string, unknown>).pdfjsWorker) {
      (globalThis as Record<string, unknown>).pdfjsWorker = await import(/* @vite-ignore */ pdfWorkerUrl);
    }
    const pdfjsLib: any = await import(/* @vite-ignore */ pdfModuleUrl);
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
