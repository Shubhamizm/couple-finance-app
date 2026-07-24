// Deterministic SMS Transaction Parser with AI Fallback
// Targets standard Indian bank transaction SMS formats (HDFC, ICICI, AU Bank, HSBC, Axis, etc.)
// and falls back to Google Gemini API for unknown/unmatched formats.

// Helper to convert any string to sentence case (first letter capitalized, rest lowercased)
function toSentenceCase(str) {
  if (!str) return '';
  const trimmed = str.trim();
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase();
}

function parseSMSDeterministic(messageText) {
  // Normalize double whitespaces and newlines
  const text = messageText.replace(/\s+/g, ' ').trim();

  // 1. HDFC UPI SMS Parser
  // Example: "Sent Rs.15000.00 From HDFC Bank A/C *9608 To NAMAN GUPTA On 04/07/26 Ref..."
  const hdfcUpiPattern = /Sent Rs\.([\d.]+) From HDFC Bank A\/C \*(\d+) To (.+?) On ([\d/]+)/i;
  const hdfcUpiMatch = text.match(hdfcUpiPattern);
  if (hdfcUpiMatch) {
    return {
      success: true,
      bank: 'HDFC',
      type: 'UPI',
      amount: parseFloat(hdfcUpiMatch[1]),
      account: hdfcUpiMatch[2],
      merchant: toSentenceCase(hdfcUpiMatch[3]),
      date: hdfcUpiMatch[4],
      paymentMethod: `HDFC UPI *${hdfcUpiMatch[2]}`
    };
  }

  // 2. HDFC Card spent SMS Parser
  // Example: "Spent Rs.470 On HDFC Bank Card 8060 At Bundl Technologies Pri On..."
  const hdfcCardPattern = /Spent Rs\.([\d.]+) On HDFC Bank Card (\d+) At (.+?) On ([\d\-:]+)/i;
  const hdfcCardMatch = text.match(hdfcCardPattern);
  if (hdfcCardMatch) {
    return {
      success: true,
      bank: 'HDFC',
      type: 'Card',
      amount: parseFloat(hdfcCardMatch[1]),
      account: hdfcCardMatch[2],
      merchant: toSentenceCase(hdfcCardMatch[3]),
      date: hdfcCardMatch[4],
      paymentMethod: `HDFC Card *${hdfcCardMatch[2]}`
    };
  }

  // 3. ICICI Card spent SMS Parser
  // Example: "INR 322.00 spent using ICICI Bank Card XX3003 on 28-Jun-26 on AMAZON..."
  const iciciCardPattern = /INR ([\d.,]+) spent using ICICI Bank Card XX(\d+) on ([\d\-\w]+) on (.+?)\. (?:Avl Limit|If not you)/i;
  const iciciCardMatch = text.match(iciciCardPattern);
  if (iciciCardMatch) {
    return {
      success: true,
      bank: 'ICICI',
      type: 'Card',
      amount: parseFloat(iciciCardMatch[1].replace(/,/g, '')),
      account: iciciCardMatch[2],
      merchant: toSentenceCase(iciciCardMatch[4]),
      date: iciciCardMatch[3],
      paymentMethod: `ICICI Card *${iciciCardMatch[2]}`
    };
  }

  // 4. AU Bank Card spent SMS Parser
  // Example: "INR 229.00 spent at CAS*SWIGGY on AU Bank Credit Card x6035..."
  const auCardPattern = /INR ([\d.,]+) spent at (.+?) on AU Bank Credit Card x(\d+) ([\d\-\s:]+(?:AM|PM)?)/i;
  const auCardMatch = text.match(auCardPattern);
  if (auCardMatch) {
    return {
      success: true,
      bank: 'AU Bank',
      type: 'Card',
      amount: parseFloat(auCardMatch[1].replace(/,/g, '')),
      account: auCardMatch[3],
      merchant: toSentenceCase(auCardMatch[2]),
      date: auCardMatch[4].trim(),
      paymentMethod: `AU Bank Card *${auCardMatch[3]}`
    };
  }

  // 5. HSBC Card spent SMS Parser
  // Example: "HSBC creditcard xxxxx6428 used at zepto marketplace private for INR 152.00 on 27/06/26.Limit..."
  const hsbcCardPattern = /HSBC creditcard xxxxx(\d+) used at (.+?) for INR ([\d.,]+) on ([\d/]+)/i;
  const hsbcCardMatch = text.match(hsbcCardPattern);
  if (hsbcCardMatch) {
    return {
      success: true,
      bank: 'HSBC',
      type: 'Card',
      amount: parseFloat(hsbcCardMatch[3].replace(/,/g, '')),
      account: hsbcCardMatch[1],
      merchant: toSentenceCase(hsbcCardMatch[2]),
      date: hsbcCardMatch[4],
      paymentMethod: `HSBC Card *${hsbcCardMatch[1]}`
    };
  }

  // 6. Axis Bank Card spent SMS Parser
  // Example: "Spent INR 538 Axis Bank Card no. XX6969 28-05-26 02:01:47 IST FNP RETAIL Avl Limit..."
  const axisCardPattern = /Spent INR ([\d.,]+) Axis Bank Card no\. XX(\d+) ([\d\-\s:]+? IST) (.+?) Avl Limit/i;
  const axisCardMatch = text.match(axisCardPattern);
  if (axisCardMatch) {
    return {
      success: true,
      bank: 'Axis',
      type: 'Card',
      amount: parseFloat(axisCardMatch[1].replace(/,/g, '')),
      account: axisCardMatch[2],
      merchant: toSentenceCase(axisCardMatch[4]),
      date: axisCardMatch[3].trim(),
      paymentMethod: `Axis Card *${axisCardMatch[2]}`
    };
  }

  return { success: false, error: 'Template did not match any registered bank formats' };
}

// Master parsing function that attempts regex and falls back to Gemini API
async function parseSMS(messageText, geminiKey) {
  // Step 1: Attempt Regex Match
  const regexResult = parseSMSDeterministic(messageText);
  if (regexResult.success) {
    return { ...regexResult, source: 'regex' };
  }

  // Step 2: Fall back to Gemini API
  if (!geminiKey) {
    console.log(`[Parser] Regex failed. (No GEMINI_API_KEY provided; simulating AI Fallback)`);
    const mockRes = mockGeminiFallback(messageText);
    if (mockRes.success && mockRes.merchant) {
      mockRes.merchant = toSentenceCase(mockRes.merchant);
    }
    return mockRes;
  }

  console.log(`[Parser] Regex failed. Calling Gemini API fallback...`);
  
  const prompt = `You are a financial SMS transaction parser. Extract transaction details from this SMS text:
"${messageText}"

Return a JSON object matching this schema:
{
  "success": true,
  "bank": "string (e.g. HDFC, ICICI, SBI)",
  "type": "string ('UPI' or 'Card')",
  "amount": number,
  "account": "string (last 4 digits of account/card)",
  "merchant": "string (cleaned merchant/recipient name in sentence case, e.g. 'Starbucks coffee' or 'Amazon')",
  "date": "string (extracted date)",
  "paymentMethod": "string (e.g. HDFC UPI *9608)"
}
If the message is not a transaction alert or cannot be parsed, return:
{
  "success": false
}`;

  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${geminiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json'
        }
      })
    });

    if (!res.ok) {
      const errText = await res.text();
      return { success: false, error: `Gemini API error: ${res.statusText} (${errText})` };
    }

    const data = await res.json();
    const responseText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!responseText) {
      return { success: false, error: 'Empty response from Gemini API' };
    }

    const parsedJson = JSON.parse(responseText.trim());
    if (parsedJson.success && parsedJson.merchant) {
      parsedJson.merchant = toSentenceCase(parsedJson.merchant);
    }
    return { ...parsedJson, source: 'gemini' };
  } catch (err) {
    return { success: false, error: `Exception during Gemini API call: ${err.message}` };
  }
}

// Simulated fallback for local testing when no live key is present
function mockGeminiFallback(text) {
  if (text.includes("SBI Card")) {
    return {
      success: true,
      bank: "SBI",
      type: "Card",
      amount: 2100,
      account: "SBI Card",
      merchant: "STARBUCKS COFFEE",
      date: "04-Jul-2026",
      paymentMethod: "SBI Card",
      source: "gemini (mocked)"
    };
  }
  
  if (text.includes("Dominos")) {
    return {
      success: false,
      reason: "Promotional/non-transaction alert",
      source: "gemini (mocked)"
    };
  }

  return {
    success: false,
    error: "Could not parse",
    source: "gemini (mocked)"
  };
}

// ================= TEST RUNNER =================
const testCases = [
  {
    name: "HDFC Bank UPI Transaction (Regex Match)",
    sms: "Sent Rs.15000.00 From HDFC Bank A/C *9608 To NAMAN GUPTA On 04/07/26 Ref 209973158480 Not You? Call 18002586161/SMS BLOCK UPI to 7308080808"
  },
  {
    name: "ICICI Card Spend (Regex Match)",
    sms: "INR 322.00 spent using ICICI Bank Card XX3003 on 28-Jun-26 on AMAZON PAY IN E. Avl Limit: INR 2,03,283.80. If not you, call 1800 2662/SMS BLOCK 3003 to 9215676766"
  },
  {
    name: "HSBC Credit Card Spend (Regex Match)",
    sms: "HSBC creditcard xxxxx6428 used at zepto marketplace private for INR 152.00 on 27/06/26.Limit Rs 529546.84 Due Rs 7453.16.Report fraud on +914061268002"
  },
  {
    name: "Axis Bank Card Spend (Regex Match)",
    sms: `Spent INR 538
Axis Bank Card no. XX6969
28-05-26 02:01:47 IST
FNP RETAIL
Avl Limit: INR 115999.93
Not you? SMS BLOCK 6969 to 919951860002`
  },
  {
    name: "SBI Card Spend (Fallback Match)",
    sms: "SBI Card: Spent Rs.2100.00 at STARBUCKS COFFEE on 04-Jul-2026. Avl Lmt: Rs.88,000.00"
  },
  {
    name: "Promotional SMS (Filtered/Ignored)",
    sms: "Get 50% off on your next purchase at Dominos! Use code DOMINOS50. Valid till tomorrow."
  }
];

async function runTests() {
  const geminiKey = process.env.GEMINI_API_KEY || '';
  
  console.log("=== RUNNING LOCAL SMS PARSER TESTS WITH AI FALLBACK ===\n");
  if (geminiKey) {
    console.log("Using live Gemini API Key for fallback testing.\n");
  } else {
    console.log("No GEMINI_API_KEY environment variable found; using local mock fallback.\n");
  }

  for (let i = 0; i < testCases.length; i++) {
    const tc = testCases[i];
    console.log(`Test Case ${i + 1}: ${tc.name}`);
    console.log(`Raw SMS:\n"${tc.sms}"`);
    
    const result = await parseSMS(tc.sms, geminiKey);
    
    if (result.success) {
      console.log("Result: \x1b[32mSUCCESS\x1b[0m (Source: " + result.source + ")");
      console.log(JSON.stringify(result, null, 2));
    } else {
      console.log(`Result: \x1b[31mFAILED\x1b[0m (Source: ` + (result.source || 'n/a') + `)`);
      if (result.error) console.log(`Error: ${result.error}`);
      if (result.reason) console.log(`Reason: ${result.reason}`);
    }
    console.log("\n--------------------------------------------------\n");
  }
}

runTests();
