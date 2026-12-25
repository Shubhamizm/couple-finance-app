export interface Category {
  id: string;
  name: string;
  icon: string;       // Emoji character or Lucide icon key
  color: string;      // Hex color (e.g., '#10b981')
  isArchived: boolean;
  parentId?: string;  // Optional parent Category.id (max 2 levels)
}

export interface Contribution {
  id: string;
  amount: number;
  date: string;
  contributor: 'A' | 'B';
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string;
  description: string;
  contributions: Contribution[];
  type?: 'shared' | 'personal';
}

export type OwnershipType = 'mine' | 'ours' | 'partner';
export type VisibilityType = 'private' | 'shared' | 'gift';
export type SplitMethod = 'equal' | 'percentage' | 'exact' | 'income' | 'none';

export interface SplitDetails {
  A: number; // percentage or exact amount based on splitMethod
  B: number;
}

export interface Expense {
  id: string;
  amount: number;
  title: string;
  category: string; // references Category.id
  date: string;
  notes?: string;
  receipt?: string; // base64 data URL or mock path
  paidBy: 'A' | 'B';
  ownership: OwnershipType;
  visibility: VisibilityType;
  splitMethod: SplitMethod;
  splitDetails: SplitDetails;
  isSettlement?: boolean; // flag to distinguish settlement logs
  isRecurring?: boolean; // flag to identify if paid as part of recurring/subscription
  recurringType?: 'Subscription' | 'Recurring'; // distinguishes sub from recurring bill
  bucketId: string; // references Bucket.id
  tags?: string[];
  accountId?: string; // references Account.id
  originalAmount?: number;
  originalCurrency?: string;
  exchangeRate?: number;
  createdAt?: string;
  idempotencyKey?: string;
  recurringExpenseId?: string;
  icon?: string; // Optional manual icon / OTT brand override for this transaction
}

export interface Budget {
  category: string; // references Category.id
  limit: number;
  endMonth?: string; // YYYY-MM representing the last month this budget was active
  type: 'shared' | 'personal';
}

export interface Milestone {
  id: string;
  title: string;
  date: string;
  type: 'financial' | 'life';
  description: string;
  icon: string; // icon name from lucide
}

export type MoneyManagementMode =
  | 'fully-shared'
  | 'shared-only'
  | 'income-based'
  | 'fixed-contribution';

export interface Household {
  mode: MoneyManagementMode;
  incomeA: number;
  incomeB: number;
  fixedA: number; // fixed monthly contribution for A
  fixedB: number; // fixed monthly contribution for B
  nameA: string;
  nameB: string;
  currency: string; // configurable currency symbol, e.g. '₹', '$', '€', '£'
  primaryCurrencyCode?: string;
  exchangeRates?: Record<string, number>;
}

export interface Settlement {
  id: string;
  date: string;
  amount: number;
  paidBy: 'A' | 'B';
  receivedBy: 'A' | 'B';
}

export interface Bucket {
  id: string;
  name: string;
  description?: string;
  defaultOwnership: OwnershipType;
  defaultSplitMethod: SplitMethod;
  defaultSplitDetails?: SplitDetails;
  color: string; // Hex color for label matching
  icon: string; // Emoji character, e.g. "✈️"
  status: 'active' | 'closed'; // Status of the bucket (open/past)
  type?: 'shared' | 'personal';
  createdBy?: 'A' | 'B';
  currency?: string;
}

export interface RecurringExpense {
  id: string;
  title: string;
  amount: number;
  category: string; // references Category.id
  frequency: 'daily' | 'weekly' | 'biweekly' | 'monthly' | 'quarterly' | 'yearly';
  dueDateDay: number; // 1-31
  dueDate?: string; // YYYY-MM-DD anchor/next due date (preserves month & year for yearly/quarterly plans)
  paidBy: 'A' | 'B';
  ownership: OwnershipType;
  splitMethod: SplitMethod;
  splitDetails: SplitDetails;
  bucketId: string; // references Bucket.id
  isActive: boolean;
  type: 'Recurring' | 'Subscription';
  pausedAt?: string; // YYYY-MM-DD when paused
  skippedMonths?: string[];
  status?: 'active' | 'paused';
  tags?: string[];
  accountId?: string;
  icon?: string; // Optional manual icon / OTT brand override for this recurring item
}

export interface ActivityLogEntry {
  id: string;
  userId: 'A' | 'B';
  action: 'create' | 'update' | 'delete' | 'settings_change';
  entityType: 'expense' | 'recurring' | 'budget' | 'goal' | 'bucket' | 'household' | 'milestone';
  entityId: string;
  description: string;
  amount?: number;
  timestamp: string; // ISO String
}

export interface AppNotification {
  id: string;
  recipientId: 'A' | 'B';
  senderId: 'A' | 'B';
  title: string;
  message: string;
  type: 'expense' | 'budget_alert' | 'savings' | 'recurring' | 'system' | 'general';
  status: 'unread' | 'read';
  timestamp: string;
  meta?: {
    expenseId?: string;
    goalId?: string;
    url?: string;
  };
}

export type RewardType = 'cashback' | 'points' | 'miles';

export interface CardRewardRule {
  id: string;
  categoryIds?: string[];      // Matches category ID or names (e.g. Dining, Groceries)
  keywords?: string[];         // Matches expense title/notes (e.g. 'swiggy', 'amazon', 'blinkit')
  ratePercent: number;         // e.g. 10 for 10%
  monthlyCap?: number;         // Max reward INR value per calendar month for this rule
  overrideBase?: boolean;      // True when a matched lower-rate rule overrides baseRatePercent (e.g. UPI/utility tiers)
  description: string;         // e.g. "10% on Swiggy / Instamart"
}

export interface CardRewardConfig {
  presetId?: string;           // 'swiggy_hdfc' | 'tata_neu_infinity' | 'amazon_pay_icici' | 'axis_ace' | 'hsbc_live_plus' | 'onecard' | 'au_ixigo' | 'bob_eterna' | 'hdfc_ultimo' | 'sbi_cashback' | 'scapia' | 'custom'
  rewardType: RewardType;      // 'cashback' | 'points' | 'miles'
  unitName: string;            // 'Cashback', 'NeuCoins', 'Points', 'Miles', 'Scapia Coins'
  pointValueInInr: number;     // e.g. 1.0 for ₹1, 0.25 for 25 paise, 0.1 for 10 paise
  baseRatePercent: number;     // Fallback rate (e.g. 1% or 1.5%)
  excludedCategoryIds?: string[]; // Categories earning 0 rewards (e.g. cat-rent, cat-invest)
  excludedKeywords?: string[];    // Merchant/category keywords earning 0 rewards (e.g. fuel, rent, wallet)
  rules: CardRewardRule[];
}

export type CardNetwork = 'VISA' | 'Mastercard' | 'RuPay' | 'Amex' | 'Diners';

export interface Account {
  id: string;
  name: string;
  type: 'credit' | 'debit' | 'cash' | 'upi' | 'other';
  owner: 'A' | 'B' | 'joint';
  limit?: number; // spending limit
  last4?: string; // optional last 4 digits of card or bank account
  cardNetwork?: CardNetwork; // optional explicit card network override
  color: string; // for UI matching
  icon: string; // Emoji character, e.g. "💳"
  status: 'active' | 'archived';
  defaultForPayer?: 'A' | 'B' | null; // Indicates if it is the default card for A or B
  rewardConfig?: CardRewardConfig;
  statementPdfPassword?: string;
}

export interface CardStatement {
  id: string;
  accountId: string;
  statementMonth: string; // YYYY-MM
  statementDate?: string;
  dueDate?: string;
  totalDue: number;
  minDue: number;
  paidAmount: number;
  paidAt?: string;
  status: 'unpaid' | 'partial' | 'paid';
  pdfPath?: string;
  rewardsCredited?: number;
  rewardsUnit?: string;
}

export type { NotificationPreferences } from './utils/notificationPreferences';
