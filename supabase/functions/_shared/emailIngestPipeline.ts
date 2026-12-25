import type {
  AutoTagResult,
  HistoricalTransactionRow,
  HouseholdAccountRow,
  HouseholdBucketRow,
  HouseholdCategoryRow,
  InboundMailboxRow,
  IngestPipelineResult,
  MerchantRuleRow,
  NormalizedInboundEmail,
  ParsedTransactionResult,
} from './types.ts';
import {
  buildCleanEmailBody,
  classifyEmailIntent,
  extractEmailAddress,
  extractGmailVerificationDetails,
  isGmailForwardingConfirmation,
} from './emailNormalizer.ts';
import {
  cleanMerchantName,
  enrichMerchantAndCategoryWithGemini,
  parseEmailTransaction,
} from './transactionParser.ts';
import {
  applyAutoTagging,
  matchAccountByLast4,
  matchFromTransactionHistory,
  matchSpaceByCurrencyOrName,
  resolveCategoryRow,
} from './autoTagger.ts';
import {
  isStatementEmail,
  parseStatementWithGemini,
  parseStatementWithRegex,
} from './statementParser.ts';
import { extractPdfText } from './pdfExtractor.ts';

function formatCurrencySymbol(currencyCode: string): string {
  switch (currencyCode.toUpperCase()) {
    case 'INR':
      return '₹';
    case 'USD':
      return '$';
    case 'EUR':
      return '€';
    case 'GBP':
      return '£';
    default:
      return `${currencyCode} `;
  }
}

function buildPrefillUrl(fields: {
  amount: number;
  title: string;
  category: string;
  date: string;
  accountId?: string;
  tags?: string[];
  paidBy?: 'A' | 'B';
  ownership?: 'ours' | 'mine' | 'partner';
  bucketId?: string;
  rawMerchant?: string;
  notes?: string;
  idempotencyKey?: string;
  originalAmount?: number;
  originalCurrency?: string;
  exchangeRate?: number;
}): string {
  const params = new URLSearchParams();
  params.set('prefill', 'true');
  params.set('amount', String(fields.amount));
  params.set('title', fields.title);
  params.set('category', fields.category);
  params.set('date', fields.date);
  if (fields.accountId) params.set('accountId', fields.accountId);
  if (fields.tags && fields.tags.length > 0) params.set('tags', fields.tags.join(','));
  if (fields.paidBy) params.set('paidBy', fields.paidBy);
  if (fields.ownership) params.set('ownership', fields.ownership);
  if (fields.bucketId) params.set('bucketId', fields.bucketId);
  if (fields.rawMerchant) params.set('rawMerchant', fields.rawMerchant);
  if (fields.notes) params.set('notes', fields.notes);
  if (fields.idempotencyKey) params.set('idempotencyKey', fields.idempotencyKey);
  if (fields.originalAmount !== undefined) params.set('originalAmount', String(fields.originalAmount));
  if (fields.originalCurrency) params.set('originalCurrency', fields.originalCurrency);
  if (fields.exchangeRate !== undefined) params.set('exchangeRate', String(fields.exchangeRate));
  return `/?${params.toString()}`;
}

async function resolveTargetMailbox(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  recipients: string[]
): Promise<{ mailbox: InboundMailboxRow | null; matchedAddress: string }> {
  const normalizedRecipients = Array.from(
    new Set(recipients.map(extractEmailAddress).filter(Boolean))
  );
  if (normalizedRecipients.length === 0) {
    return { mailbox: null, matchedAddress: '' };
  }

  // Exact lowercase match first, plus ilike fallback for case variations
  const { data: exactRows } = await supabase
    .from('inbound_mailboxes')
    .select('*')
    .eq('enabled', true)
    .in('inbox_address', normalizedRecipients);

  if (exactRows && exactRows.length > 0) {
    return {
      mailbox: exactRows[0] as InboundMailboxRow,
      matchedAddress: exactRows[0].inbox_address,
    };
  }

  const orFilter = normalizedRecipients
    .map((addr) => `inbox_address.ilike.${addr}`)
    .join(',');
  const { data: ilikeRows } = await supabase
    .from('inbound_mailboxes')
    .select('*')
    .eq('enabled', true)
    .or(orFilter)
    .limit(1);

  if (ilikeRows && ilikeRows.length > 0) {
    return {
      mailbox: ilikeRows[0] as InboundMailboxRow,
      matchedAddress: ilikeRows[0].inbox_address,
    };
  }

  return { mailbox: null, matchedAddress: normalizedRecipients[0] };
}

async function recordIngestEvent(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  row: {
    household_id: string;
    member_role: 'A' | 'B';
    provider: string;
    external_message_id: string;
    rfc_message_id?: string | null;
    recipient_address?: string;
    sender?: string;
    subject?: string;
    raw_preview?: string;
    parsed_json?: unknown;
    parse_method?: string;
    status: IngestPipelineResult['status'];
    error_message?: string;
    transaction_id?: string | null;
  }
) {
  const { error } = await supabase.from('ingest_events').insert(row);
  if (error) {
    console.warn('Failed to insert ingest_events row:', error.message);
  }
}

export async function processNormalizedEmail(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  email: NormalizedInboundEmail,
  options?: { geminiApiKey?: string; geminiModel?: string }
): Promise<IngestPipelineResult> {
  // 1. Check provider-level duplicate before doing any heavy work
  const { data: existingProviderEvent } = await supabase
    .from('ingest_events')
    .select('id, status, transaction_id')
    .eq('provider', email.provider)
    .eq('external_message_id', email.externalMessageId)
    .maybeSingle();

  if (existingProviderEvent) {
    return {
      status: 'duplicate',
      transactionId: existingProviderEvent.transaction_id || undefined,
      reason: 'Already processed external_message_id',
    };
  }

  // 2. Resolve household/member mailbox from recipient address(es)
  const { mailbox, matchedAddress } = await resolveTargetMailbox(supabase, email.to);
  if (!mailbox) {
    return {
      status: 'failed',
      reason: `No active inbound_mailbox matched recipient: ${matchedAddress || '(none)'}`,
    };
  }

  const cleanText = buildCleanEmailBody(email);
  const rawPreview = cleanText.slice(0, 400);

  // 3. Check RFC Message-ID duplicate across providers/re-forwards
  if (email.rfcMessageId) {
    const { data: existingRfc } = await supabase
      .from('ingest_events')
      .select('id, transaction_id')
      .eq('household_id', mailbox.household_id)
      .eq('rfc_message_id', email.rfcMessageId)
      .limit(1)
      .maybeSingle();

    if (existingRfc) {
      await recordIngestEvent(supabase, {
        household_id: mailbox.household_id,
        member_role: mailbox.member_role,
        provider: email.provider,
        external_message_id: email.externalMessageId,
        rfc_message_id: email.rfcMessageId,
        recipient_address: matchedAddress,
        sender: email.from,
        subject: email.subject,
        raw_preview: rawPreview,
        parse_method: 'none',
        status: 'duplicate',
        error_message: 'Duplicate rfc_message_id',
        transaction_id: existingRfc.transaction_id || null,
      });
      return {
        status: 'duplicate',
        transactionId: existingRfc.transaction_id || undefined,
        reason: 'Duplicate rfc_message_id',
      };
    }
  }

  // 4. Special-case Gmail forwarding verification emails so user can confirm right inside the app
  if (isGmailForwardingConfirmation(email)) {
    const verification = extractGmailVerificationDetails(cleanText);
    const codeText = verification.code ? `Code: ${verification.code}. ` : '';
    const notifTitle = 'Gmail Forwarding Verification';
    const notifMessage = `${codeText}Confirm email forwarding to activate automatic bank alert parsing.`;

    const { data: notif, error: notifErr } = await supabase
      .from('notifications')
      .insert({
        household_id: mailbox.household_id,
        recipient_id: mailbox.member_role,
        sender_id: 'system',
        title: notifTitle,
        message: notifMessage,
        type: 'system',
        meta: {
          url: verification.url || undefined,
          verificationCode: verification.code || undefined,
          isExternalVerification: true,
        },
        status: 'unread',
      })
      .select('id')
      .single();

    if (notifErr) {
      console.error('Failed to insert verification notification:', notifErr.message);
    }

    await recordIngestEvent(supabase, {
      household_id: mailbox.household_id,
      member_role: mailbox.member_role,
      provider: email.provider,
      external_message_id: email.externalMessageId,
      rfc_message_id: email.rfcMessageId,
      recipient_address: matchedAddress,
      sender: email.from,
      subject: email.subject,
      raw_preview: rawPreview,
      parsed_json: verification,
      parse_method: 'none',
      status: 'verification',
    });

    return {
      status: 'verification',
      parseMethod: 'none',
      notificationId: notif?.id,
      reason: 'Gmail forwarding confirmation surfaced as notification',
    };
  }

  // 5. Check for Credit Card Monthly Statement emails (summary + PDF vault) BEFORE noise/transaction filters
  if (isStatementEmail(email.subject, cleanText, email.attachments)) {
    let stmtSummary = parseStatementWithRegex(email.from, email.subject, cleanText, email.receivedAt);
    let stmtParseMethod: 'regex' | 'gemini' | 'none' = stmtSummary ? 'regex' : 'none';

    if ((!stmtSummary || (stmtSummary.totalDue <= 0 && !stmtSummary.dueDate)) && options?.geminiApiKey) {
      const gemStmt = await parseStatementWithGemini(email.from, email.subject, cleanText, {
        apiKey: options.geminiApiKey,
        model: options.geminiModel,
        fallbackIso: email.receivedAt,
      });
      if (gemStmt) {
        stmtSummary = {
          ...gemStmt,
          statementMonth: stmtSummary?.statementMonth || gemStmt.statementMonth,
          bankHint: gemStmt.bankHint || stmtSummary?.bankHint,
        };
        stmtParseMethod = 'gemini';
      }
    }

    if (stmtSummary) {
      const { data: accRows } = await supabase
        .from('accounts')
        .select('id, name, type, owner, status, last_4, default_for_payer, statement_pdf_password, limit_amount')
        .eq('household_id', mailbox.household_id);

      const accountsList = (accRows || []) as HouseholdAccountRow[];
      const creditCards = accountsList.filter(
        (a) => a.status !== 'archived' && a.type === 'credit'
      );

      let matchedCard = stmtSummary.cardLast4
        ? matchAccountByLast4(accountsList, stmtSummary.cardLast4, mailbox.member_role)
        : null;

      // Match by explicit card name in subject/body using word boundaries (e.g. "Swiggy HDFC", "HDFC Ultimo")
      if (!matchedCard) {
        const hay = `${email.subject}\n${cleanText}`.toLowerCase();
        const hasWord = (text: string, word: string) =>
          new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(text);

        matchedCard =
          creditCards.find((a) => hasWord(hay, a.name.toLowerCase())) ||
          creditCards.find((a) => {
            const tokens = a.name.toLowerCase().split(/\s+/).filter((t) => t.length >= 3);
            return tokens.length > 0 && tokens.every((t) => hasWord(hay, t));
          }) ||
          creditCards.find((a) => {
            // Partial match when card has a distinctive non-bank token like "ultimo", "swiggy", "scapia", "ixigo", "eterna"
            const bankWords = new Set(['hdfc', 'icici', 'axis', 'sbi', 'bob', 'bank', 'card', 'credit', 'live', 'plus', 'one']);
            const distinctive = a.name
              .toLowerCase()
              .split(/\s+/)
              .filter((t) => t.length >= 4 && !bankWords.has(t));
            return distinctive.length > 0 && distinctive.some((t) => hasWord(hay, t));
          }) ||
          null;
      }

      if (!matchedCard && stmtSummary.bankHint) {
        matchedCard =
          creditCards.find(
            (a) =>
              a.owner === mailbox.member_role &&
              a.name.toLowerCase().includes(stmtSummary!.bankHint!)
          ) ||
          creditCards.find((a) => a.name.toLowerCase().includes(stmtSummary!.bankHint!)) ||
          null;
      }

      let pdfPath: string | null = null;
      let pdfBytes: Uint8Array | null = null;
      const pdfAttachments = (email.attachments || []).filter(
        (a) =>
          a.contentType?.toLowerCase().includes('pdf') ||
          a.filename?.toLowerCase().endsWith('.pdf')
      );
      const isBoilerplatePdf = (name?: string) =>
        /(key[\s_-]*fact|\bkfs\b|most[\s_-]*important[\s_-]*terms|\bmitc\b|terms[\s_-]*(and|&)[\s_-]*conditions|schedule[\s_-]*of[\s_-]*charges)/i.test(
          name || ''
        );
      const nonBoilerplatePdfs = pdfAttachments.filter((a) => !isBoilerplatePdf(a.filename));
      const pdfPool = nonBoilerplatePdfs.length > 0 ? nonBoilerplatePdfs : pdfAttachments;
      const pdfAttachment =
        pdfPool.find((a) => /statement|estatement|bill/i.test(a.filename || '')) ||
        pdfPool[0];

      if (pdfAttachment && matchedCard) {
        try {
          if (pdfAttachment.downloadUrl) {
            const dl = await fetch(pdfAttachment.downloadUrl);
            if (dl.ok) {
              pdfBytes = new Uint8Array(await dl.arrayBuffer());
            }
          }
          if (pdfBytes && pdfBytes.byteLength > 0) {
            const targetPath = `${mailbox.household_id}/${matchedCard.id}/${stmtSummary.statementMonth}.pdf`;
            const { error: uploadErr } = await supabase.storage
              .from('statements')
              .upload(targetPath, pdfBytes, {
                contentType: 'application/pdf',
                upsert: true,
              });
            if (!uploadErr) {
              pdfPath = targetPath;
            }
          }
        } catch (err) {
          console.warn('Statement PDF upload failed:', err);
        }
      }

      // Extract due date, due amount, and credit limit from the PDF (using saved password if needed)
      if (pdfBytes && pdfBytes.byteLength > 0) {
        const pdfText = await extractPdfText(
          pdfBytes,
          matchedCard?.statement_pdf_password || undefined
        );
        if (pdfText) {
          const pdfRegex = parseStatementWithRegex(
            email.from,
            email.subject,
            `${cleanText}\n${pdfText}`,
            email.receivedAt
          );
          if (pdfRegex) {
            stmtSummary = {
              ...stmtSummary,
              statementDate: stmtSummary.statementDate || pdfRegex.statementDate,
              dueDate: stmtSummary.dueDate || pdfRegex.dueDate,
              totalDue: pdfRegex.totalDue > 0 ? pdfRegex.totalDue : stmtSummary.totalDue,
              minDue: pdfRegex.minDue > 0 ? pdfRegex.minDue : stmtSummary.minDue,
              creditLimit: stmtSummary.creditLimit || pdfRegex.creditLimit,
              rewardsCredited: stmtSummary.rewardsCredited || pdfRegex.rewardsCredited,
              rewardsUnit: stmtSummary.rewardsUnit || pdfRegex.rewardsUnit,
            };
          }
          if (
            (!stmtSummary.dueDate || stmtSummary.totalDue <= 0 || !stmtSummary.creditLimit || !stmtSummary.rewardsCredited) &&
            options?.geminiApiKey
          ) {
            const gemPdf = await parseStatementWithGemini(
              email.from,
              email.subject,
              `Email:\n${cleanText.slice(0, 1500)}\n\nStatement PDF:\n${pdfText.slice(0, 4500)}`,
              {
                apiKey: options.geminiApiKey,
                model: options.geminiModel,
                fallbackIso: email.receivedAt,
              }
            );
            if (gemPdf) {
              stmtSummary = {
                ...stmtSummary,
                statementDate: stmtSummary.statementDate || gemPdf.statementDate,
                dueDate: stmtSummary.dueDate || gemPdf.dueDate,
                totalDue: stmtSummary.totalDue > 0 ? stmtSummary.totalDue : gemPdf.totalDue,
                minDue: stmtSummary.minDue > 0 ? stmtSummary.minDue : gemPdf.minDue,
                creditLimit: stmtSummary.creditLimit || gemPdf.creditLimit,
                rewardsCredited: stmtSummary.rewardsCredited || gemPdf.rewardsCredited,
                rewardsUnit: stmtSummary.rewardsUnit || gemPdf.rewardsUnit,
              };
              stmtParseMethod = 'gemini';
            }
          }
        }
      }

      const ingestEventRow = await recordIngestEvent(supabase, {
        household_id: mailbox.household_id,
        member_role: mailbox.member_role,
        provider: email.provider,
        external_message_id: email.externalMessageId,
        rfc_message_id: email.rfcMessageId,
        recipient_address: matchedAddress,
        sender: email.from,
        subject: email.subject,
        raw_preview: rawPreview,
        parsed_json: {
          statement: stmtSummary,
          matchedAccountId: matchedCard?.id || null,
          pdfPath,
        },
        parse_method: stmtParseMethod,
        status: 'auto_logged',
      });

      if (matchedCard) {
        if (
          stmtSummary.creditLimit &&
          stmtSummary.creditLimit > 0 &&
          matchedCard.limit_amount !== stmtSummary.creditLimit
        ) {
          await supabase
            .from('accounts')
            .update({ limit_amount: stmtSummary.creditLimit })
            .eq('id', matchedCard.id);
        }

        await supabase.from('card_statements').upsert(
          {
            household_id: mailbox.household_id,
            account_id: matchedCard.id,
            statement_month: stmtSummary.statementMonth,
            statement_date: stmtSummary.statementDate || null,
            due_date: stmtSummary.dueDate || null,
            total_due: stmtSummary.totalDue,
            min_due: stmtSummary.minDue,
            ...(stmtSummary.rewardsCredited ? { rewards_credited: stmtSummary.rewardsCredited } : {}),
            ...(stmtSummary.rewardsUnit ? { rewards_unit: stmtSummary.rewardsUnit } : {}),
            status: stmtSummary.totalDue <= 0 ? 'paid' : 'unpaid',
            ...(pdfPath ? { pdf_path: pdfPath } : {}),
            ...(ingestEventRow?.id ? { source_ingest_event_id: ingestEventRow.id } : {}),
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'account_id,statement_month' }
        );

        const formattedDueDate = stmtSummary.dueDate
          ? new Date(`${stmtSummary.dueDate}T00:00:00Z`).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              timeZone: 'UTC',
            })
          : '';
        const last4Suffix = matchedCard.last_4 ? ` (•••• ${matchedCard.last_4})` : '';
        const formattedDueAmt = stmtSummary.totalDue.toLocaleString('en-IN', {
          maximumFractionDigits: 2,
        });
        const notifBody =
          stmtSummary.totalDue > 0
            ? `₹${formattedDueAmt} is due for your ${matchedCard.name}${last4Suffix}${formattedDueDate ? `, to be paid by ${formattedDueDate}` : ''}.`
            : `Statement arrived for your ${matchedCard.name}${last4Suffix}${formattedDueDate ? `, to be paid by ${formattedDueDate}` : ''}.`;
        await supabase.from('notifications').insert({
          household_id: mailbox.household_id,
          recipient_id: mailbox.member_role,
          sender_id: 'system',
          title: 'Your credit card statement is here!',
          message: notifBody,
          type: 'system',
          meta: {
            accountId: matchedCard.id,
            statementMonth: stmtSummary.statementMonth,
          },
          status: 'unread',
        });
      }

      return {
        status: 'auto_logged',
        parseMethod: stmtParseMethod,
        reason: matchedCard
          ? `Statement saved for ${matchedCard.name} (${stmtSummary.statementMonth})`
          : 'Statement parsed (unmatched card)',
      };
    }
  }

  // 5b. Filter OTPs, promos, and declined alerts early
  const noiseClass = classifyEmailIntent(email.subject, cleanText);
  if (noiseClass !== 'transaction') {
    await recordIngestEvent(supabase, {
      household_id: mailbox.household_id,
      member_role: mailbox.member_role,
      provider: email.provider,
      external_message_id: email.externalMessageId,
      rfc_message_id: email.rfcMessageId,
      recipient_address: matchedAddress,
      sender: email.from,
      subject: email.subject,
      raw_preview: rawPreview,
      parse_method: 'none',
      status: 'skipped',
      error_message: `Skipped non-transaction email (${noiseClass})`,
    });

    return {
      status: 'skipped',
      parseMethod: 'none',
      reason: `Skipped (${noiseClass})`,
    };
  }

  // 6. Parse transaction (Regex first, Gemini fallback if ambiguous/missed)
  const { result: parsed, parseMethod } = await parseEmailTransaction(
    email.subject,
    cleanText,
    {
      geminiApiKey: options?.geminiApiKey,
      geminiModel: options?.geminiModel,
      fallbackIso: email.receivedAt,
    }
  );

  if (!parsed) {
    await recordIngestEvent(supabase, {
      household_id: mailbox.household_id,
      member_role: mailbox.member_role,
      provider: email.provider,
      external_message_id: email.externalMessageId,
      rfc_message_id: email.rfcMessageId,
      recipient_address: matchedAddress,
      sender: email.from,
      subject: email.subject,
      raw_preview: rawPreview,
      parse_method: parseMethod,
      status: 'skipped',
      error_message: 'No completed transaction matched email contents',
    });

    return {
      status: 'skipped',
      parseMethod,
      reason: 'No transaction matched',
    };
  }

  // 7. Fetch household accounts, categories, merchant rules, currency config, buckets, and recent transactions in parallel
  const [accountsRes, categoriesRes, rulesRes, householdRes, bucketsRes, txnsRes] = await Promise.all([
    supabase
      .from('accounts')
      .select('id, name, type, owner, status, last_4, default_for_payer')
      .eq('household_id', mailbox.household_id),
    supabase
      .from('categories')
      .select('id, name, is_archived')
      .eq('household_id', mailbox.household_id),
    supabase
      .from('merchant_rules')
      .select('*')
      .eq('household_id', mailbox.household_id),
    supabase
      .from('households')
      .select('id, primary_currency_code, exchange_rates, split_mode, income_a, income_b')
      .eq('id', mailbox.household_id)
      .single(),
    supabase
      .from('buckets')
      .select('id, name, status, currency')
      .eq('household_id', mailbox.household_id),
    supabase
      .from('transactions')
      .select('title, category, tags, ownership, bucket_id')
      .eq('household_id', mailbox.household_id)
      .order('date', { ascending: false })
      .limit(300),
  ]);

  if (householdRes.error) {
    console.warn('Failed to fetch household config:', householdRes.error.message);
  }

  const accounts = (accountsRes.data || []) as HouseholdAccountRow[];
  const categories = (categoriesRes.data || []) as HouseholdCategoryRow[];
  const rules = (rulesRes.data || []) as MerchantRuleRow[];
  const buckets = (bucketsRes.data || []) as HouseholdBucketRow[];
  const recentTransactions = (txnsRes.data || []) as HistoricalTransactionRow[];
  const householdConfig = householdRes.data as {
    id: string;
    primary_currency_code?: string;
    exchange_rates?: Record<string, number>;
    split_mode?: string;
    income_a?: number | string | null;
    income_b?: number | string | null;
  } | null;

  const primaryCurrency = (householdConfig?.primary_currency_code || 'INR').toUpperCase();
  const matchedAccount = matchAccountByLast4(accounts, parsed.cardLast4, mailbox.member_role);
  const merchantClean = cleanMerchantName(parsed.merchantRaw);

  // Tag resolution chain:
  // 1) merchant_rule -> builtin_rule -> category_hint/fallback
  let autoTag: AutoTagResult = applyAutoTagging(
    merchantClean,
    parsed.merchantRaw,
    parsed.categoryHint,
    rules,
    categories
  );

  // 2) Historical transaction matching when still unresolved
  if (autoTag.matchedBy === 'category_hint' || autoTag.matchedBy === 'fallback') {
    const historyMatch = matchFromTransactionHistory(
      merchantClean,
      parsed.merchantRaw,
      recentTransactions,
      categories,
      mailbox.household_id
    );
    if (historyMatch) {
      autoTag = historyMatch;
    }
  }

  // 3) Gemini enrichment for unfamiliar/cryptic merchants when still unresolved
  if (
    (autoTag.matchedBy === 'category_hint' || autoTag.matchedBy === 'fallback') &&
    options?.geminiApiKey
  ) {
    const activeCategoryNames = categories
      .filter((c) => !c.is_archived)
      .map((c) => c.name);
    const activeBuckets = buckets
      .filter((b) => b.status !== 'archived' && b.status !== 'closed')
      .map((b) => ({ name: b.name, currency: b.currency }));

    const enriched = await enrichMerchantAndCategoryWithGemini({
      merchantRaw: parsed.merchantRaw,
      merchantClean,
      amount: parsed.amount,
      currency: parsed.currency,
      subject: email.subject,
      categories: activeCategoryNames,
      buckets: activeBuckets,
      geminiApiKey: options.geminiApiKey,
      geminiModel: options.geminiModel,
    });

    if (enriched) {
      const resolvedCat = enriched.categoryName
        ? resolveCategoryRow(categories, enriched.categoryName)
        : null;
      const suggestedBucket = matchSpaceByCurrencyOrName(
        buckets,
        parsed.currency,
        primaryCurrency,
        enriched.bucketName
      );
      const enrichedTags = (enriched.tags || [])
        .map((t) => t.toLowerCase().replace(/^#/, '').trim())
        .filter(Boolean);

      autoTag = {
        merchantClean: enriched.normalizedMerchant || autoTag.merchantClean,
        categoryId: resolvedCat?.id || autoTag.categoryId,
        categoryName: resolvedCat?.name || autoTag.categoryName,
        tags: enrichedTags.length > 0 ? Array.from(new Set(enrichedTags)) : autoTag.tags,
        ownership: autoTag.ownership,
        bucketId: suggestedBucket?.id || autoTag.bucketId,
        matchedBy: 'ai_enriched',
      };
    }
  }

  const resolvedBucketId =
    autoTag.bucketId ||
    matchSpaceByCurrencyOrName(buckets, parsed.currency, primaryCurrency)?.id ||
    'b-1';

  // 8. Currency conversion & split calculation
  const isForeign = parsed.currency.toUpperCase() !== primaryCurrency;
  const configuredRate = isForeign
    ? Number(householdConfig?.exchange_rates?.[parsed.currency.toUpperCase()] || 0)
    : 1;
  const hasUsableRate = isForeign && configuredRate > 0;
  const primaryAmount = hasUsableRate
    ? Math.round((parsed.amount / configuredRate) * 100) / 100
    : parsed.amount;

  const resolvedOwnership: 'ours' | 'mine' | 'partner' = autoTag.ownership || 'ours';
  let splitMethod: 'equal' | 'income' | 'exact' = 'equal';
  let splitDetails = { A: 50, B: 50 };

  const incomeA = Number(householdConfig?.income_a || 0);
  const incomeB = Number(householdConfig?.income_b || 0);

  if (resolvedOwnership === 'mine') {
    splitMethod = 'exact';
    splitDetails = mailbox.member_role === 'A'
      ? { A: primaryAmount, B: 0 }
      : { A: 0, B: primaryAmount };
  } else if (resolvedOwnership === 'partner') {
    splitMethod = 'exact';
    splitDetails = mailbox.member_role === 'A'
      ? { A: 0, B: primaryAmount }
      : { A: primaryAmount, B: 0 };
  } else if (
    householdConfig?.split_mode === 'income-based' &&
    incomeA > 0 &&
    incomeB > 0
  ) {
    const totalInc = incomeA + incomeB;
    const pctA = Math.round((incomeA / totalInc) * 100);
    splitMethod = 'income';
    splitDetails = { A: pctA, B: 100 - pctA };
  }

  const rawIdempotencySource = email.rfcMessageId || `${email.provider}:${email.externalMessageId}`;
  const idempotencyKey = `email-${rawIdempotencySource.replace(/[^a-zA-Z0-9._:-]/g, '').slice(0, 120)}`;
  const currencySymbol = formatCurrencySymbol(parsed.currency);
  const cardLabel = matchedAccount?.name || (parsed.cardLast4 ? `Card ••${parsed.cardLast4}` : 'Email Alert');

  // 9. Auto-log high-confidence regular debits when mailbox.mode === 'auto_log'
  const shouldAutoLog =
    mailbox.mode === 'auto_log' &&
    parsed.txnType === 'debit' &&
    parsed.confidence === 'high' &&
    Boolean(autoTag.categoryId);

  if (shouldAutoLog) {
    // transactions.bucket_id stores household_id for default space ('b-1')
    const dbBucketId =
      resolvedBucketId === 'b-1' ? mailbox.household_id : resolvedBucketId;

    const { data: insertedTxn, error: txnErr } = await supabase
      .from('transactions')
      .insert({
        household_id: mailbox.household_id,
        amount: primaryAmount,
        title: autoTag.merchantClean,
        category: autoTag.categoryId,
        date: parsed.date,
        notes: parsed.txnRef
          ? `Auto-logged via email (${cardLabel}, Ref: ${parsed.txnRef})`
          : `Auto-logged via email (${cardLabel})`,
        paid_by: mailbox.member_role,
        ownership: resolvedOwnership,
        visibility: mailbox.default_visibility,
        split_method: splitMethod,
        split_details: splitDetails,
        bucket_id: dbBucketId,
        account_id: matchedAccount?.id || null,
        tags: autoTag.tags,
        is_settlement: false,
        is_recurring: false,
        created_by: mailbox.user_id,
        idempotency_key: idempotencyKey,
        ...(isForeign
          ? {
              original_amount: parsed.amount,
              original_currency: parsed.currency,
              exchange_rate: hasUsableRate ? configuredRate : 1,
            }
          : {}),
      })
      .select('id')
      .single();

    if (txnErr) {
      // Handle unique_transaction_idempotency_key cleanly
      if (txnErr.code === '23505') {
        await recordIngestEvent(supabase, {
          household_id: mailbox.household_id,
          member_role: mailbox.member_role,
          provider: email.provider,
          external_message_id: email.externalMessageId,
          rfc_message_id: email.rfcMessageId,
          recipient_address: matchedAddress,
          sender: email.from,
          subject: email.subject,
          raw_preview: rawPreview,
          parsed_json: { parsed, autoTag },
          parse_method: parseMethod,
          status: 'duplicate',
          error_message: 'Duplicate transaction idempotency_key',
        });
        return { status: 'duplicate', parseMethod, reason: 'Duplicate transaction idempotency_key' };
      }

      console.error('Auto-log transaction insert failed, falling back to review alert:', txnErr.message);
    } else if (insertedTxn?.id) {
      if (autoTag.matchedRuleId) {
        const matchedRule = rules.find((r) => r.id === autoTag.matchedRuleId);
        await supabase
          .from('merchant_rules')
          .update({
            hit_count: (matchedRule?.hit_count || 1) + 1,
            updated_at: new Date().toISOString(),
          })
          .eq('id', autoTag.matchedRuleId);
      }

      const formattedSpendAmt = parsed.amount.toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
      const accountWithLast4 = matchedAccount
        ? `${matchedAccount.name}${matchedAccount.last_4 ? ` (•••• ${matchedAccount.last_4})` : ''}`
        : parsed.cardLast4
          ? `card (•••• ${parsed.cardLast4})`
          : cardLabel;
      const isRefund = parsed.txnType === 'refund';
      const spendTitle = isRefund
        ? `${currencySymbol}${formattedSpendAmt} refunded from ${autoTag.merchantClean}`
        : `${currencySymbol}${formattedSpendAmt} spent at ${autoTag.merchantClean}`;
      const spendMessage = isRefund
        ? `Refunded to your ${accountWithLast4}.`
        : matchedAccount?.type === 'credit'
          ? `Charged to your ${accountWithLast4}.`
          : `Debited from your ${accountWithLast4}.`;

      const { data: notif, error: notifErr } = await supabase
        .from('notifications')
        .insert({
          household_id: mailbox.household_id,
          recipient_id: mailbox.member_role,
          sender_id: 'system',
          title: spendTitle,
          message: spendMessage,
          type: 'expense',
          meta: {
            expenseId: insertedTxn.id,
            url: `/?editId=${insertedTxn.id}`,
          },
          status: 'unread',
        })
        .select('id')
        .single();

      if (notifErr) {
        console.error('Failed to insert auto-log notification:', notifErr.message);
      }

      await recordIngestEvent(supabase, {
        household_id: mailbox.household_id,
        member_role: mailbox.member_role,
        provider: email.provider,
        external_message_id: email.externalMessageId,
        rfc_message_id: email.rfcMessageId,
        recipient_address: matchedAddress,
        sender: email.from,
        subject: email.subject,
        raw_preview: rawPreview,
        parsed_json: { parsed, autoTag, matchedAccountId: matchedAccount?.id || null },
        parse_method: parseMethod,
        status: 'auto_logged',
        transaction_id: insertedTxn.id,
      });

      return {
        status: 'auto_logged',
        parseMethod,
        transactionId: insertedTxn.id,
        notificationId: notif?.id,
        extracted: parsed,
        autoTag,
      };
    }
  }

  if (parsed.txnType === 'cc_bill_payment' && matchedAccount) {
    const { data: openStmts } = await supabase
      .from('card_statements')
      .select('id, total_due, paid_amount')
      .eq('account_id', matchedAccount.id)
      .in('status', ['unpaid', 'partial'])
      .order('statement_month', { ascending: false })
      .limit(1);

    const openStmt = openStmts?.[0];
    if (openStmt) {
      const nextPaid = (Number(openStmt.paid_amount) || 0) + parsed.amount;
      const totalDue = Number(openStmt.total_due) || 0;
      const nextStatus = totalDue > 0 && nextPaid + 1 < totalDue ? 'partial' : 'paid';
      await supabase
        .from('card_statements')
        .update({
          paid_amount: nextPaid,
          paid_at: new Date().toISOString(),
          status: nextStatus,
          updated_at: new Date().toISOString(),
        })
        .eq('id', openStmt.id);
    }
  }

  // 10. Review-alert mode (or refund / CC bill payment / medium-low confidence / auto-log insert fallback)
  const noteParts: string[] = [];
  if (parsed.txnType === 'refund') noteParts.push('Refund detected via email');
  if (parsed.txnType === 'cc_bill_payment') noteParts.push('Credit card bill payment via email');
  if (parsed.txnRef) noteParts.push(`Ref: ${parsed.txnRef}`);

  const prefillBucketId = resolvedBucketId;
  const prefillFields = {
    amount: primaryAmount,
    title: autoTag.merchantClean,
    category: autoTag.categoryId || autoTag.categoryName,
    date: parsed.date,
    accountId: matchedAccount?.id,
    tags: autoTag.tags,
    paidBy: mailbox.member_role,
    ownership: resolvedOwnership,
    bucketId: prefillBucketId,
    rawMerchant: parsed.merchantRaw,
    notes: noteParts.length > 0 ? noteParts.join(' • ') : undefined,
    idempotencyKey,
    ...(isForeign
      ? {
          originalAmount: parsed.amount,
          originalCurrency: parsed.currency,
          exchangeRate: hasUsableRate ? configuredRate : 1,
        }
      : {}),
  };

  const alertHeadlinePrefix =
    parsed.txnType === 'refund'
      ? 'Refund Alert'
      : parsed.txnType === 'cc_bill_payment'
      ? 'Card Bill Payment'
      : 'Spend Alert';

  const { data: reviewNotif, error: notifErr } = await supabase
    .from('notifications')
    .insert({
      household_id: mailbox.household_id,
      recipient_id: mailbox.member_role,
      sender_id: 'system',
      title: `${alertHeadlinePrefix}: ${autoTag.merchantClean}`,
      message: `${currencySymbol}${parsed.amount} on ${cardLabel} (${autoTag.categoryName}). Tap to review & log.`,
      type: 'transaction-alert',
      meta: {
        prefill: true,
        ...prefillFields,
        url: buildPrefillUrl(prefillFields),
      },
      status: 'unread',
    })
    .select('id')
    .single();

  if (notifErr) {
    console.error('Failed to insert review notification:', notifErr.message);
  }

  await recordIngestEvent(supabase, {
    household_id: mailbox.household_id,
    member_role: mailbox.member_role,
    provider: email.provider,
    external_message_id: email.externalMessageId,
    rfc_message_id: email.rfcMessageId,
    recipient_address: matchedAddress,
    sender: email.from,
    subject: email.subject,
    raw_preview: rawPreview,
    parsed_json: { parsed, autoTag, matchedAccountId: matchedAccount?.id || null },
    parse_method: parseMethod,
    status: 'pending_review',
  });

  return {
    status: 'pending_review',
    parseMethod,
    notificationId: reviewNotif?.id,
    extracted: parsed,
    autoTag,
  };
}

export type { ParsedTransactionResult };
