import type { ParseConfidence, ParsedTransactionResult, ParsedTxnType } from './types.ts';
import { normalizeDateString } from './emailNormalizer.ts';

function parseAmount(raw?: string | null): number {
  if (!raw) return 0;
  const n = Number(raw.replace(/,/g, '').trim());
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0;
}

function normalizeCurrency(raw?: string | null): string {
  const c = (raw || 'INR').trim().toUpperCase();
  if (c === 'RS' || c === 'RS.' || c === '₹') return 'INR';
  if (c === '$' || c === 'US$') return 'USD';
  if (c === '€') return 'EUR';
  if (c === '£') return 'GBP';
  return c.length === 3 ? c : 'INR';
}

export function cleanMerchantName(merchant: string): string {
  let clean = (merchant || '')
    .replace(/^(VPA\s+|UPI\/[A-Z0-9]+\/|UPI-|POS\s+|ECOM\s+|AT\s+)/i, '')
    .replace(/^(?:PHP|RZP|RAZ|PAYU|PYU|BPP|IND|CF|GPAY|PHPE)\*\s*/i, '')
    .replace(/\b(PVT|PRIVATE|LTD|LIMITED|INC|LLP|INDIA|ONLINE|PAYMENTS?|SERVICES?)\b\.?/gi, '')
    .replace(/\s+(BANGALORE|BENGALURU|MUMBAI|DELHI|NEW DELHI|GURUGRAM|GURGAON|HYDERABAD|CHENNAI|PUNE|KOLKATA|NOIDA|IN)\s*$/i, '')
    .replace(/[|*#]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!clean || clean.length < 2) return 'Card Expense';

  if (clean === clean.toUpperCase() || clean === clean.toLowerCase()) {
    clean = clean
      .toLowerCase()
      .replace(/\b([a-z])/g, (m) => m.toUpperCase());
  }
  return clean.slice(0, 60);
}

function deduceCategoryHint(merchantRaw: string, subject: string, body: string): string {
  const hay = `${merchantRaw} ${subject} ${body}`.toLowerCase();
  if (/\b(zepto|blinkit|grofers|instamart|bigbasket|bbnow|jiomart|dmart|grocery|supermarket|fresh)\b/.test(hay)) return 'Groceries';
  if (/\b(swiggy|zomato|restaurant|cafe|coffee|starbucks|third wave|blue tokai|mcdonald|kfc|domino|pizza|dining|eats)\b/.test(hay)) return 'Dining Out';
  if (/\b(uber|ola|rapido|metro|irctc|indigo|air india|vistara|akasa|spicejet|makemytrip|goibibo|cleartrip|ixigo|flight|airline|petrol|fuel|hpcl|bpcl|iocl|fastag|toll|cab)\b/.test(hay)) {
    return /\b(indigo|air india|vistara|akasa|spicejet|makemytrip|goibibo|cleartrip|ixigo|flight|airline|irctc|hotel|airbnb|travel)\b/.test(hay)
      ? 'Travel'
      : 'Transport';
  }
  if (/\b(amazon|amzn|flipkart|myntra|nykaa|ajio|meesho|firstcry|decathlon|apple|croma|reliance digital)\b/.test(hay)) return 'Shopping';
  if (/\b(netflix|spotify|youtube|hotstar|prime video|bookmyshow|pvr|inox|cinema)\b/.test(hay)) return 'Entertain';
  if (/\b(apollo|pharmeasy|1mg|netmeds|practo|hospital|clinic|pharmacy|medplus)\b/.test(hay)) return 'Health';
  if (/\b(airtel|jio|vi|vodafone|bescom|tata power|adani electricity|electricity|broadband|fibernet|recharge|water bill|gas bill)\b/.test(hay)) return 'Utilities';
  if (/\b(rent|nobroker|cred rent|maintenance|society)\b/.test(hay)) return 'Rent';
  return 'Misc';
}

function classifyTxnType(subject: string, text: string): ParsedTxnType {
  const combined = `${subject}\n${text}`.toLowerCase();

  // Bill payment toward a credit card itself
  if (
    /\b(credit card bill|card payment received|payment of .* towards your .*card|thank you for your payment|cred\s*pay|bbps.*credit card)\b/i.test(combined) &&
    !/\b(spent|debited at|purchase at|used at)\b/i.test(combined)
  ) {
    return 'cc_bill_payment';
  }

  // Refund / reversal
  if (
    /\b(refund|reversed|reversal|credited back|cashback credited|has been credited to your card)\b/i.test(combined) &&
    !/\b(debited|spent)\b/i.test(combined)
  ) {
    return 'refund';
  }

  return 'debit';
}

function extractLast4(text: string): string {
  const patterns = [
    /(?:credit|debit)?\s*card\s*(?:ending(?:\s+with|\s+in)?|no\.?|number|xx+|\*+)\s*[:\-]?\s*(?:x|\*)*(\d{4})\b/i,
    /(?:a\/c|acct|account)\s*(?:ending(?:\s+with|\s+in)?|no\.?|xx+|\*+)\s*[:\-]?\s*(?:x|\*)*(\d{4})\b/i,
    /\b(?:xx+|x{2,}|\*{2,})(\d{4})\b/i,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m?.[1]) return m[1];
  }
  return '';
}

function extractTxnRef(text: string): string | undefined {
  const m = text.match(/\b(?:utr|rrn|ref(?:\s*no\.?|\.?)|reference(?:\s*id|\s*no\.?)?|txn\s*id|transaction\s*id)\s*[:#\-]?\s*([A-Z0-9]{6,24})\b/i);
  return m?.[1];
}

function extractDateCandidate(text: string): string | undefined {
  const m = text.match(
    /\bon\s+(\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{1,2}[\s,-]+[A-Za-z]{3,9}[\s,-]+\d{2,4}|[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4})\b/i
  );
  return m?.[1];
}

function extractMerchantFallback(text: string): string {
  const patterns = [
    /\b(?:at|to)\s+([A-Za-z0-9@._&'*\/-][A-Za-z0-9@._&'*\/\-\s]{1,50}?)(?=\s+(?:on\s+\d|for\s+(?:rs|inr|₹)|via|using|if\s+not|ref|utr|avbl|avail|available|bal)|\s*[.,;\n]|$)/i,
    /\binfo\s*:\s*([^.\n;]+)/i,
    /\bmerchant\s*(?:name)?\s*[:\-]\s*([^.\n;]+)/i,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    const val = m?.[1]?.trim();
    if (val && !/^any\s*time$/i.test(val)) {
      return val;
    }
  }
  return 'Merchant';
}

export function parseTransactionRegex(
  subject: string,
  cleanText: string,
  fallbackIso?: string
): ParsedTransactionResult | null {
  const fullText = `${subject}\n${cleanText}`.replace(/\s+/g, ' ').trim();
  const txnType = classifyTxnType(subject, cleanText);

  interface TemplateMatch {
    re: RegExp;
    currencyIdx?: number;
    amountIdx: number;
    cardIdx?: number;
    merchantIdx?: number;
    dateIdx?: number;
    dateIdx2?: number;
    confidence: ParseConfidence;
  }

  const templates: TemplateMatch[] = [
    // 1. HDFC / ICICI / Axis / HSBC / AU / IndusInd / Scapia / BOBCARD:
    // "Thank you for using your HDFC Bank Credit Card ending 1234 for Rs 450.00 at SWIGGY on 20-12-2026"
    // "using your Scapia Federal Bank Credit Card ending 1234 for INR 1,500 at INDIGO on 20 Dec 2026"
    {
      re: /(?:credit|debit)?\s*card\s+(?:ending(?:\s+with|\s+in)?|no\.?|xx+|\*+)\s*(?:x|\*)*(\d{4})[^.\n]{0,40}?\bfor\s+(INR|Rs\.?|₹|USD|EUR|GBP|\$)?\s*([0-9,]+\.?\d*)\s+at\s+([A-Za-z0-9@._&'*\/\-\s]{2,55}?)(?=\s+on\s+|\s+ref|\s*[.,;\n]|$)(?:\s+on\s+(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{1,2}[\s,-]+[A-Za-z]{3,9}[\s,-]+\d{2,4}|[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4}))?/i,
      cardIdx: 1,
      currencyIdx: 2,
      amountIdx: 3,
      merchantIdx: 4,
      dateIdx: 5,
      confidence: 'high',
    },

    // 2. Amount first: "INR 1,250.00 spent on HDFC Bank Credit Card xx1234 at ZEPTO on 20-12-2026"
    // "Rs. 499.00 was spent on your Axis Bank Credit Card ending 1234 at BLINKIT on 20 Dec 2026"
    // "You just spent ₹499.00 on your OneCard ending 1234 at UBER on 20 Dec 2026"
    {
      re: /(INR|Rs\.?|₹|USD|EUR|GBP|\$)\s*([0-9,]+\.?\d*)\s+(?:has\s+been\s+|was\s+|is\s+)?(?:spent|debited|charged|used|paid)\s+(?:on|from|using)\s+(?:your\s+)?(?:[A-Za-z\s]{0,35}?(?:card|onecard|bobcard|acct|a\/c|account).*?(?:ending(?:\s+with|\s+in)?|xx+|\*+)\s*[:\-]?\s*(?:x|\*)*(\d{4}))\s+(?:at|to|towards)\s+([A-Za-z0-9@._&'*\/\-\s]{2,55}?)(?=\s+on\s+|\s+via|\s+if\s+not|\s*[.,;\n]|$)(?:\s+on\s+(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{1,2}[\s,-]+[A-Za-z]{3,9}[\s,-]+\d{2,4}|[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4}))?/i,
      currencyIdx: 1,
      amountIdx: 2,
      cardIdx: 3,
      merchantIdx: 4,
      dateIdx: 5,
      confidence: 'high',
    },

    // 3a. Card BEFORE "transaction of <currency> <amt> at <merchant> on <date>" (HSBC India / ICICI):
    // "your HSBC Credit Card xx6428 was used for a transaction of INR 617.00 at PHP*ZEPTO on 17/12/26"
    // "Your ICICI Bank Credit Card XX1234 has been used for a transaction of INR 1,450.00 on Dec 20, 2026 at AMAZON"
    {
      re: /(?:card|onecard|bobcard)\s*(?:ending(?:\s+with|\s+in)?|no\.?|xx+|\*+)\s*[:\-]?\s*(?:x|\*)*(\d{4})[^.\n]{0,60}?(?:transaction|purchase|spend)\s+of\s+(INR|Rs\.?|₹|USD|EUR|GBP|\$)\s*([0-9,]+\.?\d*)(?:\s+on\s+([A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4}))?\s+\bat\s+([A-Za-z0-9@._&'*\/\-\s]{2,55}?)(?=\s+on\s+|\s+for\s+|\s+if\s+not|\s*[.,;\n]|$)(?:\s+on\s+(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{1,2}[\s,-]+[A-Za-z]{3,9}[\s,-]+\d{2,4}|[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4}))?/i,
      cardIdx: 1,
      currencyIdx: 2,
      amountIdx: 3,
      dateIdx: 4,
      merchantIdx: 5,
      dateIdx2: 6,
      confidence: 'high',
    },

    // 3b. Transaction BEFORE card ("A transaction of INR 850.00 was made on your HSBC Credit Card ending in 1234 at SWIGGY")
    {
      re: /(?:transaction|purchase|spend)\s+of\s+(INR|Rs\.?|₹|USD|EUR|GBP|\$)\s*([0-9,]+\.?\d*)\s+(?:has\s+been\s+made\s+|was\s+made\s+|done\s+)?(?:on\s+([A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})\s+)?(?:at|on|via)?\s*(?:your\s+)?(?:[A-Za-z\s]{0,35}?(?:card|onecard|bobcard)[^.\n]{0,30}?(?:ending(?:\s+with|\s+in)?|xx+|\*+)\s*[:\-]?\s*(?:x|\*)*(\d{4}))\s+\bat\s+([A-Za-z0-9@._&'*\/\-\s]{2,55}?)(?=\s+on\s+|\s+for\s+|\s+if\s+not|\s*[.,;\n]|$)/i,
      currencyIdx: 1,
      amountIdx: 2,
      dateIdx: 3,
      cardIdx: 4,
      merchantIdx: 5,
      confidence: 'high',
    },

    // 4. UPI / Bank Account Debit:
    // "Rs.500.00 has been debited from account **1234 to VPA swiggy@axis on 20-12-26"
    // "Your A/c XX1234 is debited with INR 500.00 on 20-12-2026 ... Info: UPI/Zomato"
    {
      re: /(INR|Rs\.?|₹)\s*([0-9,]+\.?\d*)\s+(?:has\s+been\s+|is\s+)?debited\s+(?:from|with)[^.\n]{0,40}?(?:a\/c|acct|account)\s*(?:no\.?|ending(?:\s+in)?|xx+|\*+)?\s*(?:x|\*)*(\d{3,4})[^.\n]{0,40}?(?:to\s+(?:vpa\s+)?([A-Za-z0-9@._&'*\/\-\s]{2,55}?)(?=\s+on\s+|\s+ref|\s*[.,;\n]|$)|info\s*:\s*([^.\n;]+))/i,
      currencyIdx: 1,
      amountIdx: 2,
      cardIdx: 3,
      merchantIdx: 4,
      confidence: 'high',
    },

    // 5. Generic card + amount + spend verb fallback
    {
      re: /(?:spent|debited|charged|paid|transaction\s+of|purchase\s+of)\s+(?:for\s+|with\s+)?(INR|Rs\.?|₹|USD|EUR|GBP|\$)\s*([0-9,]+\.?\d*)/i,
      currencyIdx: 1,
      amountIdx: 2,
      confidence: 'medium',
    },
    {
      re: /(INR|Rs\.?|₹|USD|EUR|GBP|\$)\s*([0-9,]+\.?\d*)\s+(?:has\s+been\s+|was\s+|is\s+)?(?:spent|debited|charged|paid)/i,
      currencyIdx: 1,
      amountIdx: 2,
      confidence: 'medium',
    },
  ];

  for (const tpl of templates) {
    const match = fullText.match(tpl.re);
    if (!match) continue;

    const amount = parseAmount(match[tpl.amountIdx]);
    if (!amount) continue;

    const currency = normalizeCurrency(tpl.currencyIdx ? match[tpl.currencyIdx] : 'INR');
    const cardLast4 = ((tpl.cardIdx ? match[tpl.cardIdx] : '') || extractLast4(fullText)).slice(-4);
    const merchantRawCandidate =
      (tpl.merchantIdx ? match[tpl.merchantIdx] : '') || extractMerchantFallback(fullText);
    const merchantRaw = merchantRawCandidate.trim() || 'Merchant';
    const rawDate =
      (tpl.dateIdx ? match[tpl.dateIdx] : undefined) ||
      (tpl.dateIdx2 ? match[tpl.dateIdx2] : undefined) ||
      extractDateCandidate(match[0]) ||
      extractDateCandidate(fullText);
    const date = normalizeDateString(rawDate, fallbackIso);

    // Avoid over-trusting generic fallback when no merchant or card was found
    let confidence = tpl.confidence;
    if (confidence === 'high' && merchantRaw === 'Merchant' && !cardLast4) {
      confidence = 'medium';
    }

    return {
      amount,
      currency,
      cardLast4,
      merchantRaw,
      date,
      txnRef: extractTxnRef(fullText),
      txnType,
      categoryHint: deduceCategoryHint(merchantRaw, subject, cleanText),
      confidence,
    };
  }

  return null;
}

export async function parseTransactionWithGemini(
  subject: string,
  cleanText: string,
  geminiApiKey: string,
  fallbackIso?: string,
  geminiModel?: string
): Promise<ParsedTransactionResult | null> {
  if (!geminiApiKey) return null;

  const model = geminiModel || 'gemini-2.5-flash';
  const prompt = `You are a financial email parser for Indian bank/credit card alerts.
Extract transaction details from this forwarded bank alert email.
If this is NOT an actual completed transaction/refund/card-payment (for example OTP, marketing promo, declined transaction, statement password, or newsletter), return {"isTransaction": false}.

Subject: ${subject}
Body:
${cleanText.slice(0, 3500)}

Return strictly valid JSON matching this schema:
{
  "isTransaction": true | false,
  "amount": number,
  "currency": "INR" | "USD" | "EUR" | "GBP" | string,
  "cardLast4": string (4 digits or ""),
  "merchantRaw": string,
  "date": "YYYY-MM-DD" (or "" if absent),
  "txnRef": string,
  "txnType": "debit" | "refund" | "cc_bill_payment",
  "categoryHint": "Groceries" | "Dining Out" | "Travel" | "Transport" | "Shopping" | "Entertain" | "Health" | "Utilities" | "Rent" | "Misc",
  "confidence": "high" | "medium" | "low"
}`;

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiApiKey)}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!res.ok) {
    console.warn(`Gemini parse request failed with HTTP ${res.status}`);
    return null;
  }

  const data = await res.json();
  const rawJson = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawJson || typeof rawJson !== 'string') return null;

  try {
    const parsed = JSON.parse(rawJson.replace(/```json|```/g, '').trim());
    if (parsed.isTransaction === false) return null;

    const amount = Number(parsed.amount);
    if (!Number.isFinite(amount) || amount <= 0) return null;

    const txnType: ParsedTxnType =
      parsed.txnType === 'refund' || parsed.txnType === 'cc_bill_payment'
        ? parsed.txnType
        : 'debit';
    const confidence: ParseConfidence =
      parsed.confidence === 'high' || parsed.confidence === 'medium' || parsed.confidence === 'low'
        ? parsed.confidence
        : 'medium';

    return {
      amount: Math.round(amount * 100) / 100,
      currency: normalizeCurrency(parsed.currency),
      cardLast4: String(parsed.cardLast4 || '').replace(/\D/g, '').slice(-4),
      merchantRaw: String(parsed.merchantRaw || 'Merchant').trim() || 'Merchant',
      date: normalizeDateString(parsed.date, fallbackIso),
      txnRef: parsed.txnRef ? String(parsed.txnRef).trim() : undefined,
      txnType,
      categoryHint: String(parsed.categoryHint || deduceCategoryHint(String(parsed.merchantRaw || ''), subject, cleanText)),
      confidence,
    };
  } catch (err) {
    console.warn('Gemini JSON parse error:', err);
    return null;
  }
}

export async function parseEmailTransaction(
  subject: string,
  cleanText: string,
  options?: { geminiApiKey?: string; geminiModel?: string; fallbackIso?: string }
): Promise<{ result: ParsedTransactionResult | null; parseMethod: 'regex' | 'gemini' | 'none' }> {
  const regexResult = parseTransactionRegex(subject, cleanText, options?.fallbackIso);

  // If regex matched with high confidence and gave us a real merchant or card digits, avoid LLM latency/cost
  if (
    regexResult &&
    regexResult.confidence === 'high' &&
    regexResult.merchantRaw !== 'Merchant'
  ) {
    return { result: regexResult, parseMethod: 'regex' };
  }

  if (options?.geminiApiKey) {
    const geminiResult = await parseTransactionWithGemini(
      subject,
      cleanText,
      options.geminiApiKey,
      options.fallbackIso,
      options.geminiModel
    );
    if (geminiResult) {
      return { result: geminiResult, parseMethod: 'gemini' };
    }
  }

  if (regexResult) {
    return { result: regexResult, parseMethod: 'regex' };
  }

  return { result: null, parseMethod: 'none' };
}
