import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.23.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Deterministic Regex Engine matches for major Indian bank SMS patterns
function parseViaRegex(message: string): any | null {
  // Normalize whitespaces
  const text = message.replace(/\s+/g, ' ').trim();

  // 1. HDFC UPI
  // Format: Sent Rs.15000.00 From HDFC Bank A/C *9608 To NAMAN GUPTA On 04/07/26
  const hdfcUpiPattern = /Sent Rs\.([\d.]+) From HDFC Bank A\/C \*(\d+) To (.+?) On ([\d/]+)/i;
  const matchUpi = text.match(hdfcUpiPattern);
  if (matchUpi) {
    return {
      amount: parseFloat(matchUpi[1]),
      card: matchUpi[2],
      merchant: matchUpi[3].trim(),
      date: matchUpi[4],
      category: deduceCategory(matchUpi[3])
    };
  }

  // 2. HDFC Credit/Debit Card
  // Format: Spent Rs.1011 On HDFC Bank Card 8060 At WWW SWIGGY IN On 2026-06-26
  const hdfcCardPattern = /Spent Rs\.([\d.]+) On HDFC Bank Card (\d+) At (.+?) On ([\d\-:]+)/i;
  const matchCard = text.match(hdfcCardPattern);
  if (matchCard) {
    return {
      amount: parseFloat(matchCard[1]),
      card: matchCard[2],
      merchant: matchCard[3].trim(),
      date: matchCard[4],
      category: deduceCategory(matchCard[3])
    };
  }

  // 3. ICICI Credit Card
  // Format: INR 322.00 spent using ICICI Bank Card XX3003 on 28-Jun-26 on AMAZON PAY
  const iciciPattern = /INR\s+([\d.]+)\s+spent\s+using\s+ICICI\s+Bank\s+Card\s+XX(\d+)\s+on\s+([\d\-a-zA-Z]+)\s+on\s+(.+?)(?=\.|$|Avl)/i;
  const matchIcici = text.match(iciciPattern);
  if (matchIcici) {
    return {
      amount: parseFloat(matchIcici[1]),
      card: matchIcici[2],
      merchant: matchIcici[4].trim(),
      date: matchIcici[3],
      category: deduceCategory(matchIcici[4])
    };
  }

  // 4. AU Bank Card
  // Format: INR 229.00 spent at CAS*SWIGGY on AU Bank Credit Card x6035 21-06-2026
  const auPattern = /INR\s+([\d.]+)\s+spent\s+at\s+(.+?)\s+on\s+AU\s+Bank\s+Credit\s+Card\s+x(\d+)\s+([\d\-]+)/i;
  const matchAu = text.match(auPattern);
  if (matchAu) {
    return {
      amount: parseFloat(matchAu[1]),
      card: matchAu[3],
      merchant: matchAu[2].trim(),
      date: matchAu[4],
      category: deduceCategory(matchAu[2])
    };
  }

  // 5. HDFC Card / UPI Txn (new multiline format)
  // Format: Txn Rs.2000.00 On HDFC Bank Card 3721 At paytmqr281005050101ikqtof by UPI 110190311992 On 10-07
  const hdfcTxnPattern = /Txn Rs\.([\d.]+) On HDFC Bank Card (\d+) At (.+?) by UPI ([\d]+) On ([\d\-]+)/i;
  const matchTxn = text.match(hdfcTxnPattern);
  if (matchTxn) {
    return {
      amount: parseFloat(matchTxn[1]),
      card: matchTxn[2],
      merchant: matchTxn[3].trim(),
      date: matchTxn[5],
      category: deduceCategory(matchTxn[3])
    };
  }

  return null;
}

// Simple fallback category deduction based on merchant keyword lookup
function deduceCategory(merchant: string): string {
  const m = merchant.toLowerCase();
  if (m.includes("swiggy") || m.includes("zomato") || m.includes("dining") || m.includes("restaurant") || m.includes("food") || m.includes("starbucks") || m.includes("mcdonalds") || m.includes("kfc")) {
    return "Dining Out";
  }
  if (m.includes("grocer") || m.includes("jiomart") || m.includes("blinkit") || m.includes("bigbasket") || m.includes("supermarket") || m.includes("instamart") || m.includes("zepto")) {
    return "Groceries";
  }
  if (m.includes("amazon") || m.includes("flipkart") || m.includes("myntra") || m.includes("shopp") || m.includes("decathlon") || m.includes("nike")) {
    return "Shopping";
  }
  if (m.includes("uber") || m.includes("ola") || m.includes("irctc") || m.includes("metro") || m.includes("rapido") || m.includes("cab") || m.includes("auto")) {
    return "Transport";
  }
  if (m.includes("makemytrip") || m.includes("easemytrip") || m.includes("hotel") || m.includes("flight") || m.includes("airbnb") || m.includes("travel")) {
    return "Travel";
  }
  if (m.includes("netflix") || m.includes("prime video") || m.includes("spotify") || m.includes("ticketshow") || m.includes("bookmyshow") || m.includes("cinema") || m.includes("theatre")) {
    return "Entertain";
  }
  if (m.includes("rent") || m.includes("landlord")) {
    return "Rent";
  }
  if (m.includes("electric") || m.includes("water") || m.includes("broadband") || m.includes("utility") || m.includes("mobile") || m.includes("recharge")) {
    return "Utilities";
  }
  return "Misc";
}

// Clean raw merchant codes/IDs into human-friendly merchant names
function cleanMerchantName(merchant: string): string {
  let m = merchant.trim();
  
  if (/paytmqr/i.test(m)) {
    return "Paytm QR";
  }
  if (/phonepeqr|peqr/i.test(m)) {
    return "PhonePe QR";
  }
  if (/qr\d+|qrc/i.test(m) || /qr\b/i.test(m)) {
    return "UPI QR Payment";
  }
  
  // Remove CAS* or WWW prefix
  m = m.replace(/^(WWW\s+|CAS\*\s*|PAYTM\s+)/gi, '');
  
  // Remove trailing country suffix/limited words
  m = m.replace(/\b(IN|CO|LTD|PVT|LIMITED|CORP)\b/gi, '');
  
  return m.trim() || "Unknown Merchant";
}

serve(async (req) => {
  // Handle CORS
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const geminiKey = Deno.env.get("GEMINI_API_KEY");

    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error("Missing Supabase URL or Service Role Key in environment variables.");
    }

    // 1. Parse body first, checking Content-Type and handling bad control character fallbacks
    const url = new URL(req.url);
    let userId = url.searchParams.get("userId") || url.searchParams.get("user_id");
    let message = "";

    const contentType = req.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      try {
        // Clone the request in case json() fails, allowing us to read as text next
        const clonedReq = req.clone();
        const body = await clonedReq.json();
        message = body.message || "";
        if (!userId) {
          userId = body.userId || body.user_id;
        }
      } catch (_jsonErr) {
        console.warn("JSON parsing failed, falling back to reading request body as raw text.");
        message = await req.text();
      }
    } else {
      message = await req.text();
    }

    if (!message || typeof message !== 'string' || message.trim() === '') {
      return new Response(
        JSON.stringify({ success: false, error: "Missing or empty 'message' string in request body." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 2. Authenticate Request
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ success: false, error: "Missing authorization token" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const cleanedToken = authHeader.replace(/^Bearer\s+/i, '');
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // If the token is not the local service key or anon key, verify as user JWT
    if (cleanedToken !== supabaseServiceKey && cleanedToken !== supabaseAnonKey) {
      const userClient = createClient(supabaseUrl, supabaseAnonKey || supabaseServiceKey, {
        global: { headers: { Authorization: authHeader } }
      });
      const { data: { user }, error: authError } = await userClient.auth.getUser();
      if (authError || !user) {
        return new Response(
          JSON.stringify({ success: false, error: "Invalid auth token" }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      userId = user.id;
    }

    if (!userId) {
      return new Response(
        JSON.stringify({ success: false, error: "Missing 'userId' in request body for anonymous connection." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 3. Resolve User's profile, household, and active player indicator (A or B)
    const { data: profile, error: pErr } = await supabase
      .from("profiles")
      .select("household_id, display_name")
      .eq("id", userId)
      .single();

    if (pErr || !profile || !profile.household_id) {
      return new Response(
        JSON.stringify({ success: false, error: "Profile or active household connection not found." }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data: members, error: mErr } = await supabase
      .from("profiles")
      .select("id")
      .eq("household_id", profile.household_id);

    if (mErr || !members || members.length === 0) {
      throw new Error("Failed to fetch household members.");
    }

    const sortedMembers = [...members].sort((x, y) => x.id.localeCompare(y.id));
    const currentUserRole = sortedMembers[0]?.id === userId ? 'A' : 'B';

    console.log(`Parsing SMS alert for user ${userId} (${currentUserRole}) in household ${profile.household_id}: "${message}"`);

    // 4. Run Tier 1: Deterministic Regex Matchers
    let result = parseViaRegex(message);
    let parseMethod = 'regex';

    // 5. Run Tier 2: LLM Fallback (Gemini API) if regex fails
    if (!result) {
      if (geminiKey) {
        console.log("Regex engine matched 0 templates. Falling back to Gemini LLM structured parsing...");
        try {
          const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${geminiKey}`;
          const geminiPayload = {
            contents: [{
              parts: [{
                text: `Extract financial transaction details from the following raw SMS text: "${message}"`
              }]
            }],
            systemInstruction: {
              parts: [{
                text: "You are a transaction extraction assistant. Analyze Indian and international bank SMS transactional alerts to retrieve the transaction amount (must be positive), merchant/recipient name, card/account suffix, date, and choose the most matching category from the list: Rent, Groceries, Dining Out, Travel, Utilities, Transport, Shopping, Health, Entertain, Pet Care, Invest, Gifts, Misc."
              }]
            },
            generationConfig: {
              responseMimeType: "application/json",
              responseSchema: {
                type: "OBJECT",
                properties: {
                  amount: { type: "NUMBER" },
                  merchant: { type: "STRING" },
                  card: { type: "STRING" },
                  date: { type: "STRING" },
                  category: {
                    type: "STRING",
                    enum: [
                      "Rent", "Groceries", "Dining Out", "Travel", "Utilities",
                      "Transport", "Shopping", "Health", "Entertain", "Pet Care",
                      "Invest", "Gifts", "Misc"
                    ]
                  }
                },
                required: ["amount", "merchant"]
              }
            }
          };

          const geminiRes = await fetch(geminiUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(geminiPayload)
          });

          if (geminiRes.ok) {
            const resData = await geminiRes.json();
            const textContent = resData.candidates?.[0]?.content?.parts?.[0]?.text;
            if (textContent) {
              const aiParsed = JSON.parse(textContent);
              if (aiParsed && typeof aiParsed.amount === 'number' && aiParsed.amount > 0) {
                result = {
                  amount: aiParsed.amount,
                  card: aiParsed.card || '',
                  merchant: aiParsed.merchant || 'Unknown Merchant',
                  date: aiParsed.date || new Date().toISOString().split('T')[0],
                  category: aiParsed.category || 'Misc'
                };
                parseMethod = 'gemini';
                console.log("Gemini parsed successfully:", result);
              }
            }
          } else {
            console.error("Gemini API call failed with status:", geminiRes.status);
          }
        } catch (geminiErr) {
          console.error("Error executing Gemini fallback parsing:", geminiErr);
        }
      } else {
        console.log("Regex engine matched 0 templates, and GEMINI_API_KEY is not configured. Falling back to generic unparsed alert.");
      }
    }

    // 6. Build the notification payload
    let title = "";
    let alertMsg = "";
    let prefillQueryString = "";

    const notifDateStr = (result && result.date) ? result.date : new Date().toISOString().split('T')[0];

    if (result) {
      const cleanMerchant = cleanMerchantName(result.merchant);

      title = `Spent ₹${Math.round(result.amount)} at ${cleanMerchant}`;
      alertMsg = `Card / Account: ${result.card || 'N/A'}. Tap to log this transaction in your budget.`;
      prefillQueryString = `prefill=true&amount=${result.amount}&title=${encodeURIComponent(cleanMerchant)}&category=${result.category}&date=${notifDateStr}`;
    } else {
      title = "New Transaction SMS Alert";
      alertMsg = `Received a transactional SMS. Tap to prefill and log it manually.`;
      prefillQueryString = `prefill=true&date=${notifDateStr}`;
    }

    const clickUrl = `/expense/new?${prefillQueryString}`;

    // 7. Insert the row into the notifications table to trigger push dispatcher
    const { data: notifData, error: notifErr } = await supabase
      .from("notifications")
      .insert({
        household_id: profile.household_id,
        recipient_id: currentUserRole,
        sender_id: 'system',
        title,
        message: alertMsg,
        type: 'transaction-alert',
        meta: {
          url: clickUrl,
          parseMethod,
          rawMessage: message
        }
      })
      .select()
      .single();

    if (notifErr) {
      throw notifErr;
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: "SMS parsed and notification created.",
        parseMethod,
        data: {
          title,
          message: alertMsg,
          clickUrl,
          extracted: result
        }
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (err: any) {
    console.error("SMS Parsing Error:", err);
    return new Response(
      JSON.stringify({ success: false, error: err.message || "An internal error occurred." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
