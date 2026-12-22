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
  let clean = (merchant || '').trim();

  // If a VPA includes a readable name in parentheses like "*********lm8p@pty (Taaza Thindi 2)", prefer the name
  const vpaParen = clean.match(/^[*A-Za-z0-9._-]+@[A-Za-z0-9._-]+\s*\(([^)]+)\)\s*$/);
  if (vpaParen?.[1]?.trim()) {
    clean = vpaParen[1].trim();
  }

  // Handle VPA handles like "*********************.rzp@rxairtel" cleanly
  const maskedVpa = clean.match(/^\*+\.?([A-Za-z0-9._-]+)@([A-Za-z0-9._-]+)\*?$/);
  if (maskedVpa) {
    const [, userPart, domainPart] = maskedVpa;
    const domainLower = domainPart.toLowerCase();
    if (domainLower.includes('airtel')) clean = 'Airtel';
    else if (domainLower.includes('jio')) clean = 'Jio';
    else if (userPart && !/^(rzp|payu|bharatpe|cf)$/i.test(userPart)) clean = userPart;
    else clean = `${userPart}@${domainPart}`;
  }

  clean = clean
    .replace(/^(VPA\s+|UPI\/[A-Z0-9]+\/|UPI-|POS\s+|ECOM\s+|AT\s+)/i, '')
    .replace(
      /^(?:www\.[A-Za-z0-9.-]+\*(?:[A-Za-z0-9._-]+\s+)?|(?:PAYTM|BHARATPE|PINE|OMISE|2C2P|PHP|RZP|RAZ|PAYU|PYU|BPP|IND|CF|GPAY|PHPE)\*\s*)/i,
      ''
    )
    // Strip standalone domain extensions (.co.in / .com / .in) without breaking normal words
    .replace(/\b(?:www\.)?([A-Za-z0-9-]{2,})\.(?:co\.in|com|in)\b/gi, '$1')
    // Strip trailing unclosed or closed location/country parens like "(mbangkok Th" or "(th)"
    .replace(/\((?:m?bangkok|bkk|krabi|phuket|chiang\s*mai|pattaya|singapore|sg|india|in|thailand|th)\b[^)]*\)?$/i, '')
    .replace(/\b(PVT|PRIVATE|LTD|LIMITED|INC|LLP|INDIA|ONLINE|PAYMENTS?|SERVICES?)\b\.?/gi, '')
    .replace(/[|*#]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Strip trailing location/country noise repeatedly (e.g. "Khaothong Hill Krabi Th", "agoda sukcheewa")
  const trailingNoiseRe =
    /\s+(?:sukcheewa|krabi|m?bangkok|bkk|phuket|chiang\s*mai|pattaya|thailand|bangalore|bengaluru|mumbai|delhi|new\s+delhi|gurugram|gurgaon|hyderabad|chennai|pune|kolkata|noida|th|in|sg)\s*$/i;
  while (trailingNoiseRe.test(clean)) {
    const next = clean.replace(trailingNoiseRe, '').trim();
    if (!next || next === clean) break;
    clean = next;
  }

  clean = clean.replace(/\s+/g, ' ').trim();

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
  if (/\b(zepto|blinkit|grofers|instamart|bigbasket|bbnow|jiomart|dmart|amazon\s+now|grocer(?:y|ies)|supermarket|fresh)\b/.test(hay)) return 'Groceries';
  if (/\b(swiggy|zomato|restaurant|cafe|coffee|starbucks|third wave|blue tokai|mcdonald|kfc|domino|pizza|dining|eats)\b/.test(hay)) return 'Dining Out';
  if (/\b(uber|ola|rapido|bolt|grab|gojek|indrive|metro|petrol|fuel|hpcl|bpcl|iocl|fastag|toll|cab)\b/.test(hay)) return 'Transport';
  if (/\b(indigo|air india|vistara|akasa|spicejet|makemytrip|goibibo|cleartrip|ixigo|agoda|booking\.com|klook|airbnb|irctc|flight|airline|hotel|travel)\b/.test(hay)) return 'Travel';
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
  const m = text.match(/\b(?:upi\s+transaction\s+reference\s*(?:number|no\.?)|transaction\s+id|txn\s+id|reference\s*(?:number|id|no\.?)?|utr|rrn|ref\s*(?:no\.?)?)\s*[:#.\-]*\s*([A-Z0-9]{6,24})\b/i);
  return m?.[1];
}

function extractDateCandidate(text: string): string | undefined {
  const m = text.match(
    /\b(?:on|date\s*:)\s*(\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{1,2}[\s,-]+[A-Za-z]{3,9}[\s,-]+\d{2,4}|[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4})\b/i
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
    // 0a. Axis Bank structured alert:
    // "Transaction Amount: INR 2000 Merchant Name: LKST1494 Axis Bank Credit Card No. XX6969 Date & Time: 02-12-2026"
    {
      re: /Transaction Amount:\s*([A-Z]{3}|Rs\.?|₹|\$|€|£)\s*([0-9,]+\.?\d*)\s+Merchant Name:\s*([A-Za-z0-9@._&'*\/()-\s]{2,55}?)\s+(?:Axis Bank\s+)?(?:Credit|Debit)\s+Card\s+No\.?\s*(?:x|\*)*(\d{4})\s+Date\s*&?\s*Time:\s*(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}-\d{2}-\d{2})/i,
      currencyIdx: 1,
      amountIdx: 2,
      merchantIdx: 3,
      cardIdx: 4,
      dateIdx: 5,
      confidence: 'high',
    },

    // 0b. Scapia / Federal Bank structured alert:
    // "Your payment on 10-12-2026 at 12:15 PM using your Scapia Federal Visa Credit Card ending in 0292 ... Amount ₹408.73 Merchant Www.2c2p.com*2c2p Bolt (mbangkok Th Not you?"
    {
      re: /payment\s+on\s+(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}).*?card\s+(?:ending(?:\s+in|\s+with)?|no\.?)\s*(?:x|\*)*(\d{4}).*?\bAmount\s+([A-Z]{3}|Rs\.?|₹|\$|€|£)\s*([0-9,]+\.?\d*)\s+Merchant\s+(.+?)(?=\s+Not you|\s+If you|\s*[,\n]|$)/i,
      dateIdx: 1,
      cardIdx: 2,
      currencyIdx: 3,
      amountIdx: 4,
      merchantIdx: 5,
      confidence: 'high',
    },

    // 0c. ICICI Bank Info-style alert:
    // "Your ICICI Bank Credit Card XX3003 has been used for a transaction of INR 1,025.00 on Dec 20, 2026 at 12:16:07. Info: AMAZON PAY WALLET LOAD."
    {
      re: /Card\s*(?:ending(?:\s+with|\s+in)?|no\.?|xx+|\*+)?\s*(?:x|\*)*(\d{4})[^.\n]{0,50}?(?:transaction|purchase|spend)\s+of\s+([A-Z]{3}|Rs\.?|₹|\$|€|£)\s*([0-9,]+\.?\d*)\s+on\s+([A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})(?:\s+at\s+\d{1,2}:\d{2}(?::\d{2})?)?\.\s*Info:\s*([^.\n;]+)/i,
      cardIdx: 1,
      currencyIdx: 2,
      amountIdx: 3,
      dateIdx: 4,
      merchantIdx: 5,
      confidence: 'high',
    },

    // 1. HDFC / BOBCARD / Axis / HSBC / AU / IndusInd / Scapia:
    // "Thank you for using your BOBCARD **4880 for a transaction of INR 7,266.10 at agoda.com sukcheewa on 23-11-2026."
    {
      re: /(?:credit|debit)?\s*(?:card|bobcard|onecard)\s*(?:ending(?:\s+with|\s+in)?|no\.?|xx+|\*+)?\s*(?:x|\*)*(\d{4})[^.\n]{0,45}?\bfor\s+(?:a\s+transaction\s+of\s+)?([A-Z]{3}|Rs\.?|₹|\$|€|£)?\s*([0-9,]+\.?\d*)\s+at\s+([A-Za-z0-9@._&'*\/\-\s]{2,55}?)(?=\s+on\s+|\s+ref|\s*[,\n;]|\.\s|\.$|$)(?:\s+on\s+(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{1,2}[\s,-]+[A-Za-z]{3,9}[\s,-]+\d{2,4}|[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4}))?/i,
      cardIdx: 1,
      currencyIdx: 2,
      amountIdx: 3,
      merchantIdx: 4,
      dateIdx: 5,
      confidence: 'high',
    },

    // 2. Amount first (AU Bank, HDFC, Axis, OneCard):
    // "THB 980.00 were spent on your AU Credit Card xx6035 at OMISE*GOWABI.COM on 06-12-2026 at 10:21:24 pm."
    // "INR 1,250.00 spent on HDFC Bank Credit Card xx1234 at ZEPTO on 20-12-2026"
    {
      re: /([A-Z]{3}|Rs\.?|₹|\$|€|£)\s*([0-9,]+\.?\d*)\s+(?:has\s+been\s+|have\s+been\s+|was\s+|were\s+|is\s+)?(?:spent|debited|charged|used|paid)\s+(?:on|from|using)\s+(?:your\s+)?(?:[A-Za-z\s]{0,35}?(?:card|onecard|bobcard|acct|a\/c|account).*?(?:ending(?:\s+with|\s+in)?|xx+|\*+)\s*[:\-]?\s*(?:x|\*)*(\d{4}))\s+(?:at|to|towards)\s+([A-Za-z0-9@._&'*\/\-\s]{2,55}?)(?=\s+on\s+|\s+via|\s+if\s+not|\s*[,\n;]|\.\s|\.$|$)(?:\s+on\s+(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{1,2}[\s,-]+[A-Za-z]{3,9}[\s,-]+\d{2,4}|[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4}))?/i,
      currencyIdx: 1,
      amountIdx: 2,
      cardIdx: 3,
      merchantIdx: 4,
      dateIdx: 5,
      confidence: 'high',
    },

    // 3a. Card BEFORE "transaction of <currency> <amt> at <merchant> on <date>" (HSBC India):
    {
      re: /(?:card|onecard|bobcard)\s*(?:ending(?:\s+with|\s+in)?|no\.?|xx+|\*+)\s*[:\-]?\s*(?:x|\*)*(\d{4})[^.\n]{0,60}?(?:transaction|purchase|spend)\s+of\s+([A-Z]{3}|Rs\.?|₹|\$|€|£)\s*([0-9,]+\.?\d*)(?:\s+on\s+([A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4}))?\s+\bat\s+([A-Za-z0-9@._&'*\/\-\s]{2,55}?)(?=\s+on\s+|\s+for\s+|\s+if\s+not|\s*[,\n;]|\.\s|\.$|$)(?:\s+on\s+(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{1,2}[\s,-]+[A-Za-z]{3,9}[\s,-]+\d{2,4}|[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4}))?/i,
      cardIdx: 1,
      currencyIdx: 2,
      amountIdx: 3,
      dateIdx: 4,
      merchantIdx: 5,
      dateIdx2: 6,
      confidence: 'high',
    },

    // 3b. Transaction BEFORE card
    {
      re: /(?:transaction|purchase|spend)\s+of\s+([A-Z]{3}|Rs\.?|₹|\$|€|£)\s*([0-9,]+\.?\d*)\s+(?:has\s+been\s+made\s+|was\s+made\s+|done\s+)?(?:on\s+([A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})\s+)?(?:at|on|via)?\s*(?:your\s+)?(?:[A-Za-z\s]{0,35}?(?:card|onecard|bobcard)[^.\n]{0,30}?(?:ending(?:\s+with|\s+in)?|xx+|\*+)\s*[:\-]?\s*(?:x|\*)*(\d{4}))\s+\bat\s+([A-Za-z0-9@._&'*\/\-\s]{2,55}?)(?=\s+on\s+|\s+for\s+|\s+if\s+not|\s*[,\n;]|\.\s|\.$|$)/i,
      currencyIdx: 1,
      amountIdx: 2,
      dateIdx: 3,
      cardIdx: 4,
      merchantIdx: 5,
      confidence: 'high',
    },

    // 4. HDFC RuPay Credit Card UPI / HDFC Bank Account UPI Debit:
    // "Rs.2307.00 has been debited from your RuPay Credit Card (ending 3721) Paid to *********************.rzp@rxairtel Date: 03-12-26"
    // "Rs.71.00 is debited from your account ending 9608 towards VPA *********lm8p@pty (Taaza Thindi 2) on 20-12-26."
    {
      re: /(INR|Rs\.?|₹)\s*([0-9,]+\.?\d*)\s+(?:has\s+been\s+|is\s+)?debited\s+(?:from|with)[^.\n]{0,45}?(?:card|a\/c|acct|account)\s*\(?(?:no\.?|ending(?:\s+in|\s+with)?|xx+|\*+)?\s*(?:x|\*)*(\d{3,4})\)?[^.\n]{0,40}?(?:paid\s+to\s+|(?:to|towards)\s+(?:vpa\s+)?|info\s*:\s*)([A-Za-z0-9@._&'*\/()-\s]{2,55}?)(?=\s+date\s*:|\s+on\s+|\s+upi|\s+ref|\s*[,\n;]|\.\s|\.$|$)/i,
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

export async function enrichMerchantAndCategoryWithGemini(params: {
  merchantRaw: string;
  merchantClean: string;
  amount: number;
  currency: string;
  subject: string;
  categories: string[];
  buckets: { name: string; currency?: string | null }[];
  geminiApiKey: string;
  geminiModel?: string;
}): Promise<{
  normalizedMerchant?: string;
  categoryName?: string;
  tags?: string[];
  bucketName?: string;
} | null> {
  if (!params.geminiApiKey) return null;

  const model = params.geminiModel || 'gemini-2.5-flash';
  const activeCategories = params.categories.map((c) => c.trim()).filter(Boolean);
  const bucketList = params.buckets
    .filter((b) => b.name.trim())
    .map((b) => (b.currency ? `${b.name} (${b.currency})` : b.name));

  const prompt = `You are a smart financial transaction normalizer and categorizer for a household expense app.
Given an unfamiliar or raw bank alert merchant string, normalize the merchant name, choose the best matching household category, suggest concise tags, and optionally suggest a space/bucket.

Transaction context:
- Raw merchant: ${JSON.stringify(params.merchantRaw)}
- Cleaned merchant: ${JSON.stringify(params.merchantClean)}
- Amount: ${params.amount} ${params.currency}
- Email subject: ${JSON.stringify(params.subject)}

Active household categories (MUST choose ONLY from this exact list, or null if unsure):
${JSON.stringify(activeCategories)}

Active household spaces/buckets (choose ONLY from these exact names if clearly applicable, e.g. matching foreign currency or trip, otherwise null):
${JSON.stringify(bucketList)}

Rules:
1. "normalizedMerchant": Clean, human-readable brand/place name (e.g. "OMISE*GOWABI.COM" -> "Gowabi", "Khaothong Hill Krabi Th" -> "Khaothong Hill"). CRITICAL: If the merchant is a cryptic terminal/reference ID like "LKST1494" or "POS12345" that you do not recognize with high confidence, keep ${JSON.stringify(params.merchantClean)} and NEVER invent or hallucinate a fake merchant name.
2. "categoryName": MUST exactly match one of the strings in Active household categories above, or null. Never invent a category name not in the list.
3. "tags": 1 to 2 short lowercase single-word or snake_case tags (no leading #), e.g. ["wellness"] or ["cafe"].
4. "bucketName": Exact name (without the currency suffix) from Active household spaces/buckets if clearly matched (e.g. THB spend -> "Thailand"), else null.

Return strictly valid JSON:
{
  "normalizedMerchant": string | null,
  "categoryName": string | null,
  "tags": string[],
  "bucketName": string | null
}`;

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(params.geminiApiKey)}`;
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
      console.warn(`Gemini enrichment request failed with HTTP ${res.status}`);
      return null;
    }

    const data = await res.json();
    const rawJson = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawJson || typeof rawJson !== 'string') return null;

    const parsed = JSON.parse(rawJson.replace(/```json|```/g, '').trim());

    const normalizedMerchant =
      typeof parsed.normalizedMerchant === 'string' && parsed.normalizedMerchant.trim()
        ? parsed.normalizedMerchant.trim().slice(0, 60)
        : undefined;

    let categoryName: string | undefined;
    if (typeof parsed.categoryName === 'string' && parsed.categoryName.trim()) {
      const target = parsed.categoryName.trim().toLowerCase();
      categoryName = activeCategories.find((c) => c.toLowerCase() === target);
    }

    let bucketName: string | undefined;
    if (typeof parsed.bucketName === 'string' && parsed.bucketName.trim()) {
      const target = parsed.bucketName.trim().toLowerCase();
      bucketName = params.buckets.find((b) => b.name.trim().toLowerCase() === target)?.name;
    }

    const tags: string[] | undefined = Array.isArray(parsed.tags)
      ? Array.from(
          new Set(
            (parsed.tags as unknown[])
              .map((t: unknown): string => String(t || '').toLowerCase().replace(/^#/, '').trim())
              .filter(Boolean)
          )
        ).slice(0, 3)
      : undefined;

    if (!normalizedMerchant && !categoryName && (!tags || tags.length === 0) && !bucketName) {
      return null;
    }

    return {
      normalizedMerchant,
      categoryName,
      tags,
      bucketName,
    };
  } catch (err) {
    console.warn('Gemini enrichment error:', err);
    return null;
  }
}
