export type InboundProvider = 'resend' | 'cloudmailin' | 'cloudflare' | 'gmail_pubsub' | string;

export interface InboundAttachment {
  filename: string;
  contentType: string;
  downloadUrl?: string;
  bytesBase64?: string;
}

export interface NormalizedInboundEmail {
  provider: InboundProvider;
  externalMessageId: string;
  rfcMessageId?: string | null;
  from: string;
  to: string[];
  subject: string;
  textBody: string;
  htmlBody?: string;
  receivedAt?: string;
  attachments?: InboundAttachment[];
}

export interface ParsedStatementSummary {
  cardLast4: string;
  bankHint?: string;
  statementMonth: string; // YYYY-MM
  statementDate?: string; // YYYY-MM-DD
  dueDate?: string; // YYYY-MM-DD
  totalDue: number;
  minDue: number;
  creditLimit?: number;
  rewardsCredited?: number;
  rewardsUnit?: string;
  confidence: ParseConfidence;
}

export type ParsedTxnType = 'debit' | 'refund' | 'cc_bill_payment';
export type ParseConfidence = 'high' | 'medium' | 'low';

export interface ParsedTransactionResult {
  amount: number;
  currency: string;
  cardLast4: string;
  merchantRaw: string;
  date: string; // YYYY-MM-DD
  txnRef?: string;
  txnType: ParsedTxnType;
  categoryHint: string;
  confidence: ParseConfidence;
}

export interface InboundMailboxRow {
  id: string;
  household_id: string;
  user_id: string;
  member_role: 'A' | 'B';
  provider: string;
  inbox_address: string;
  mode: 'auto_log' | 'review_alert';
  default_visibility: 'shared' | 'private';
  enabled: boolean;
}

export interface MerchantRuleRow {
  id: string;
  household_id: string;
  pattern: string;
  normalized_merchant: string;
  category_name: string;
  default_tags: string[];
  default_ownership: 'ours' | 'mine' | 'partner' | null;
  default_bucket_id: string | null;
  hit_count: number;
}

export interface HouseholdAccountRow {
  id: string;
  name: string;
  type: string;
  owner: 'A' | 'B' | 'joint';
  status: string;
  last_4?: string | null;
  default_for_payer?: 'A' | 'B' | null;
  statement_pdf_password?: string | null;
  limit_amount?: number | null;
}

export interface HouseholdCategoryRow {
  id: string;
  name: string;
  is_archived: boolean;
}

export interface HouseholdBucketRow {
  id: string;
  name: string;
  status: string;
  currency?: string | null;
}

export interface HistoricalTransactionRow {
  title: string;
  category: string;
  tags?: string[] | null;
  ownership?: string | null;
  bucket_id?: string | null;
}

export interface AutoTagResult {
  merchantClean: string;
  categoryId: string;
  categoryName: string;
  tags: string[];
  ownership?: 'ours' | 'mine' | 'partner';
  bucketId?: string;
  matchedRuleId?: string;
  matchedBy:
    | 'merchant_rule'
    | 'builtin_rule'
    | 'history_match'
    | 'ai_enriched'
    | 'category_hint'
    | 'fallback';
}

export interface IngestPipelineResult {
  status: 'auto_logged' | 'pending_review' | 'skipped' | 'duplicate' | 'verification' | 'failed';
  parseMethod?: 'regex' | 'gemini' | 'none';
  transactionId?: string;
  notificationId?: string;
  reason?: string;
  extracted?: ParsedTransactionResult | null;
  autoTag?: AutoTagResult | null;
}
