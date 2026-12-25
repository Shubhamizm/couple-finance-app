import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import * as Lucide from 'lucide-react';
import { UI_TERMINOLOGY } from '../constants/appConfig';
import { supabase } from '../utils/supabaseClient';
import { generateUUID } from '../utils/uuid';
import { CARD_REWARD_PRESETS } from '../utils/cardRewardPresets';
import { isPersonalRecurring, isRecurringDueInMonth, isRecurringVisibleToUser } from '../utils/dateHelpers';
import { getRootCategoryId, isCategoryOrDescendant } from '../utils/categoryHelpers';
import { 
  getPushSubscription, 
  subscribeToPush, 
  unsubscribeFromPush, 
  updatePushPreferences 
} from '../utils/pushNotifications';
import {
  BANK_ICON_KEYS,
  BANK_ICON_OPTIONS,
  BankLogoSvg,
  getBankIconForName,
  resolveAccountIcon,
} from '../components/BankLogos';
import type { 
  Expense, 
  Budget, 
  SavingsGoal, 
  Milestone, 
  Household,
  Bucket,
  RecurringExpense,
  Category,
  ActivityLogEntry,
  AppNotification,
  Account,
  CardStatement,
  NotificationPreferences
} from '../types';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  normalizeNotificationPreferences,
} from '../utils/notificationPreferences';

const isValidUUID = (str?: string): boolean => {
  if (!str) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-5][0-9a-f]{3}-[089ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(str);
};

const ITEM_ICON_STORAGE_KEY = 'us_finance_item_icons';
const RECURRING_DATES_STORAGE_KEY = 'us_finance_recurring_dates';
const ACCOUNT_LAST4_STORAGE_KEY = 'us_finance_account_last4';
const ACCOUNT_NETWORK_STORAGE_KEY = 'us_finance_account_network';

const readLocalStringMap = (storageKey: string): Record<string, string> => {
  try {
    const raw = localStorage.getItem(storageKey);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

const writeLocalStringEntry = (storageKey: string, id: string, value?: string) => {
  try {
    const current = readLocalStringMap(storageKey);
    if (value) {
      current[id] = value;
    } else {
      delete current[id];
    }
    localStorage.setItem(storageKey, JSON.stringify(current));
  } catch {
    // Ignore storage quota errors
  }
};

export interface ModalOptions {
  type: 'alert' | 'confirm';
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  isDangerous?: boolean;
}

export interface ModalConfig {
  isOpen: boolean;
  options: ModalOptions | null;
  resolve: ((val: any) => void) | null;
}

export interface DatePickerConfig {
  isOpen: boolean;
  currentValue: string;
  onSelect: ((date: string) => void) | null;
  title?: string;
  subtitle?: string;
}

interface AppContextType {
  // Authentication & Household
  session: any;
  profile: any;
  signUp: (email: string, password: string, displayName: string) => Promise<{ data: any; error: any }>;
  signIn: (email: string, password: string) => Promise<{ error: any }>;
  signInWithGoogle: () => Promise<{ error: any }>;
  signOut: () => Promise<void>;
  importLocalData: () => Promise<void>;
  connectPartnerWithCode: (code: string) => Promise<boolean>;
  startSoloMode: () => Promise<boolean>;
  loading: boolean;
  currentUser: 'A' | 'B';
  setCurrentUser: (user: 'A' | 'B') => void;
  household: Household;
  updateHousehold: (updated: Partial<Household>) => void;
  fetchAndApplyExchangeRates: (baseCode: string) => Promise<boolean>;
  updateExchangeRate: (targetCode: string, rate: number) => void;
  partnerInvited: boolean;
  setPartnerInvited: (invited: boolean) => void;
  inviteCode: string;
  householdMembers: any[];

  // Activity History (Audit Log)
  activityLogs: ActivityLogEntry[];
  logActivity: (
    action: 'create' | 'update' | 'delete' | 'settings_change',
    entityType: 'expense' | 'recurring' | 'budget' | 'goal' | 'bucket' | 'household' | 'milestone',
    entityId: string,
    description: string,
    amount?: number
  ) => void;

  // Expenses & Ledger
  expenses: Expense[];
  addExpense: (expense: Omit<Expense, 'id'>) => void;
  editExpense: (id: string, updated: Omit<Expense, 'id'>) => void;
  bulkEditExpenses: (updates: { id: string; changes: Partial<Omit<Expense, 'id'>> }[], summaryDesc?: string) => Promise<void>;
  deleteExpense: (id: string) => void;
  bulkDeleteExpenses: (ids: string[]) => Promise<void>;
  categories: Category[];
  addCategory: (category: { name: string; icon: string; color: string; parentId?: string }) => void;
  editCategory: (id: string, updated: Partial<Category>) => void;
  toggleArchiveCategory: (id: string) => void;
  
  // Buckets
  buckets: Bucket[];
  addBucket: (bucket: Omit<Bucket, 'id'>) => void;
  editBucket: (id: string, updated: Omit<Bucket, 'id'>) => void;
  deleteBucket: (id: string) => void;
  toggleBucketStatus: (id: string) => void;

  // Accounts
  accounts: Account[];
  addAccount: (account: Omit<Account, 'id'>) => void;
  editAccount: (id: string, updated: Partial<Account>) => void;
  archiveAccount: (id: string) => void;

  // Card Statements
  cardStatements: CardStatement[];
  markStatementPaid: (statementId: string) => Promise<void>;
  updateCardStatementDetails: (
    statementId: string,
    patch: Partial<Pick<CardStatement, 'statementDate' | 'dueDate' | 'totalDue' | 'minDue' | 'status' | 'rewardsCredited' | 'rewardsUnit'>>
  ) => Promise<void>;
  getStatementPdfBytes: (pdfPath: string) => Promise<ArrayBuffer | null>;
  
  // Budgets
  budgets: Budget[];
  updateBudget: (category: string, limit: number, type: 'shared' | 'personal') => void;
  deleteBudget: (category: string, currentMonth: string, type: 'shared' | 'personal') => void;

  // Savings Goals
  savingsGoals: SavingsGoal[];
  addSavingsGoal: (goal: Omit<SavingsGoal, 'id' | 'contributions'>) => void;
  contributeToGoal: (goalId: string, amount: number, contributor: 'A' | 'B') => void;
  deleteSavingsGoal: (goalId: string) => void;

  // Milestones (Timeline)
  milestones: Milestone[];
  addMilestone: (milestone: Omit<Milestone, 'id'>) => void;
  deleteMilestone: (id: string) => void;

  // Computed Ledger Balances
  getBalances: (
    bucketId?: string,
    month?: string,
    category?: string,
    startDate?: string,
    endDate?: string
  ) => {
    totalOwed: number; // Positive if A is owed, negative if A owes
    partnerOwed: number; // How much B is owed
    shares: { A: number; B: number };
    paid: { A: number; B: number };
    totalSharedExpenses: number;
    totalPersonalExpenses: number;
    settlements: { A: number; B: number };
  };

  // Recurring Expenses
  recurringExpenses: RecurringExpense[];
  addRecurringExpense: (expense: Omit<RecurringExpense, 'id' | 'isActive'>) => void;
  deleteRecurringExpense: (id: string) => void;
  editRecurringExpense: (id: string, updated: Partial<Omit<RecurringExpense, 'id'>>) => void;
  logRecurringExpense: (recurringId: string, customDate?: string) => void;
  skipRecurringExpenseForMonth: (id: string, month: string) => void;
  unskipRecurringExpenseForMonth: (id: string, month: string) => void;

  // Notifications
  notifications: AppNotification[];
  addNotification: (
    title: string,
    message: string,
    type: AppNotification['type'],
    meta?: AppNotification['meta'],
    targetRecipient?: 'A' | 'B'
  ) => void;
  markNotificationAsRead: (id: string) => void;
  markAllNotificationsAsRead: () => void;
  clearAllNotifications: () => void;
  deleteNotification: (id: string) => void;

  // Helper functions
  resetData: () => Promise<void>;
  uploadReceipt: (file: File) => Promise<string>;
  deduplicateCloudData: () => Promise<number>;

  // Localization & Formatting Settings
  dateFormat: string;
  setDateFormat: (val: string) => void;
  firstWeekday: string;
  setFirstWeekday: (val: string) => void;
  numberFormatStyle: string;
  setNumberFormatStyle: (val: string) => void;
  decimalPrecision: number;
  setDecimalPrecision: (val: number) => void;
  percentagePrecision: number;
  setPercentagePrecision: (val: number) => void;
  autoPayRecurring: boolean;
  setAutoPayRecurring: (val: boolean) => void;
  recurringPaidDateType: 'current' | 'due';
  setRecurringPaidDateType: (val: 'current' | 'due') => void;
  useCollapsibleLayout: boolean;
  setUseCollapsibleLayout: (val: boolean) => void;
  showFormNotes: boolean;
  setShowFormNotes: (val: boolean) => void;
  showFormTags: boolean;
  setShowFormTags: (val: boolean) => void;
  showFormReceipts: boolean;
  setShowFormReceipts: (val: boolean) => void;
  showFormSplits: boolean;
  setShowFormSplits: (val: boolean) => void;
  showFormDatePayer: boolean;
  setShowFormDatePayer: (val: boolean) => void;
  formatMoney: (amount: number, overridePrecision?: number, customSymbol?: string) => string;
  formatDate: (dateStr: string) => string;
  isLocalMode: boolean;
  setIsLocalMode: (val: boolean) => void;
  isDemoMode: boolean;
  loadDemoData: () => void;
  clearAllLocalData: () => void;
  
  // Custom dialogs & date picker
  modalConfig: ModalConfig;
  showAlert: (title: string, message: string) => Promise<void>;
  showConfirm: (
    title: string,
    message: string,
    confirmText?: string,
    cancelText?: string,
    isDangerous?: boolean
  ) => Promise<boolean>;
  resolveModal: (value: any) => void;
  datePickerConfig: DatePickerConfig;
  showDatePicker: (initialValue: string, title?: string, subtitle?: string) => Promise<string>;
  closeDatePicker: (selectedDate?: string) => void;

  // Contextual Page & Preference Settings
  focusGoalId: string | null;
  setFocusGoalId: (val: string | null) => void;
  autoSplitContributions: boolean;
  setAutoSplitContributions: (val: boolean) => void;
  billingCycleStartDay: number;
  setBillingCycleStartDay: (val: number) => void;
  budgetWarningThreshold: number;
  setBudgetWarningThreshold: (val: number) => void;
  accountsWarningThreshold: number;
  setAccountsWarningThreshold: (val: number) => void;
  accountsAutoSelect: boolean;
  setAccountsAutoSelect: (val: boolean) => void;
  budgetRolloverEnabled: boolean;
  setBudgetRolloverEnabled: (val: boolean) => void;
  milestoneAnimationsEnabled: boolean;
  setMilestoneAnimationsEnabled: (val: boolean) => void;
  collaborativeGatingEnabled: boolean;
  setCollaborativeGatingEnabled: (val: boolean) => void;
  spaceArchiveRules: Record<string, number>;
  setSpaceArchiveRule: (spaceId: string, days: number) => void;
  jointGatingConfig: any;
  setJointGatingConfig: (val: any) => void;
  isPushSubscribed: boolean;
  loadingPush: boolean;
  notificationPreferences: NotificationPreferences;
  subscribeToPushNotifications: () => Promise<void>;
  unsubscribeFromPushNotifications: () => Promise<void>;
  updateNotificationPreference: <K extends keyof NotificationPreferences>(
    key: K,
    value: NotificationPreferences[K]
  ) => Promise<void>;
  refreshHouseholdData: () => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const INITIAL_CATEGORIES: Category[] = [
  { id: 'cat-rent', name: 'Rent', icon: '🏠', color: '#10b981', isArchived: false },
  { id: 'cat-groceries', name: 'Groceries', icon: '🛒', color: '#3b82f6', isArchived: false },
  { id: 'cat-dining', name: 'Dining Out', icon: '🍔', color: '#f59e0b', isArchived: false },
  { id: 'cat-travel', name: 'Travel', icon: '✈️', color: '#8b5cf6', isArchived: false },
  { id: 'cat-utilities', name: 'Utilities', icon: '⚡', color: '#ef4444', isArchived: false },
  { id: 'cat-transport', name: 'Transport', icon: '🚗', color: '#06b6d4', isArchived: false },
  { id: 'cat-shopping', name: 'Shopping', icon: '🛍️', color: '#ec4899', isArchived: false },
  { id: 'cat-health', name: 'Health', icon: '🏥', color: '#14b8a6', isArchived: false },
  { id: 'cat-ent', name: 'Entertain', icon: '🎉', color: '#f43f5e', isArchived: false },
  { id: 'cat-pet', name: 'Pet Care', icon: '🐾', color: '#a855f7', isArchived: false },
  { id: 'cat-invest', name: 'Invest', icon: '📈', color: '#6366f1', isArchived: false },
  { id: 'cat-gifts', name: 'Gifts', icon: '🎁', color: '#eab308', isArchived: false },
  { id: 'cat-misc', name: 'Misc', icon: '🏷️', color: '#6b7280', isArchived: false }
];

export const getDefaultExchangeRates = (baseCode: string): Record<string, number> => {
  const fallbackRates: Record<string, Record<string, number>> = {
    INR: {
      INR: 1, USD: 0.012, EUR: 0.011, GBP: 0.0094, JPY: 1.88, CAD: 0.016, AUD: 0.018, AED: 0.044, SGD: 0.016,
      THB: 0.44, VND: 304, IDR: 197, MYR: 0.056, CHF: 0.011, TRY: 0.39, HKD: 0.094, NZD: 0.020, MVR: 0.18,
      LKR: 3.65, NPR: 1.6, KRW: 16.6, ZAR: 0.22, MUR: 0.56, Sweden: 0.13, SEK: 0.13, NOK: 0.13, DKK: 0.084, BRL: 0.065, MXN: 0.22
    },
    USD: {
      USD: 1, INR: 83.45, EUR: 0.92, GBP: 0.79, JPY: 157.0, CAD: 1.37, AUD: 1.50, AED: 3.67, SGD: 1.35,
      THB: 36.7, VND: 25400, IDR: 16400, MYR: 4.71, CHF: 0.89, TRY: 32.8, HKD: 7.81, NZD: 1.63, MVR: 15.4,
      LKR: 305.0, NPR: 133.5, KRW: 1380.0, ZAR: 18.0, MUR: 46.5, SEK: 10.5, NOK: 10.6, DKK: 6.95, BRL: 5.43, MXN: 18.4
    }
  };
  let rates = fallbackRates[baseCode];
  if (!rates) {
    const inrRates = fallbackRates['INR'];
    const baseRateToINR = inrRates[baseCode] || 1;
    rates = {};
    Object.keys(inrRates).forEach(k => {
      rates[k] = inrRates[k] / baseRateToINR;
    });
  }
  return rates;
};

const INITIAL_HOUSEHOLD: Household = {
  mode: 'income-based',
  incomeA: 100000,
  incomeB: 50000,
  fixedA: 30000,
  fixedB: 20000,
  nameA: 'Partner A',
  nameB: 'Partner B',
  currency: '₹',
  primaryCurrencyCode: 'INR',
  exchangeRates: getDefaultExchangeRates('INR')
};

const INITIAL_BUDGETS: Budget[] = [
  { category: 'cat-rent', limit: 40000, type: 'shared' },
  { category: 'cat-groceries', limit: 12000, type: 'shared' },
  { category: 'cat-dining', limit: 8000, type: 'shared' },
  { category: 'cat-travel', limit: 20000, type: 'shared' },
  { category: 'cat-utilities', limit: 6000, type: 'shared' },
  { category: 'cat-ent', limit: 5000, type: 'shared' }
];

const INITIAL_BUCKETS: Bucket[] = [
  {
    id: 'b-1',
    name: 'General',
    description: 'Daily living',
    defaultOwnership: 'ours',
    defaultSplitMethod: 'equal',
    color: '#10b981',
    icon: '🏠',
    status: 'active'
  },
  {
    id: 'b-2',
    name: 'Goa Trip',
    description: 'Joint savings',
    defaultOwnership: 'ours',
    defaultSplitMethod: 'equal',
    color: '#8b5cf6',
    icon: '✈️',
    status: 'active'
  },
  {
    id: 'b-3',
    name: 'Home',
    description: 'Home project',
    defaultOwnership: 'ours',
    defaultSplitMethod: 'income',
    color: '#f59e0b',
    icon: '🔨',
    status: 'active'
  }
];

const INITIAL_GOALS: SavingsGoal[] = [
  {
    id: 'g-1',
    name: 'Goa Trip',
    targetAmount: 35000,
    currentAmount: 18000,
    targetDate: '2026-10-15',
    description: 'Celebrating Goa!',
    contributions: [
      { id: 'c-1', amount: 10000, date: '2026-05-10', contributor: 'A' },
      { id: 'c-2', amount: 8000, date: '2026-05-12', contributor: 'B' }
    ]
  },
  {
    id: 'g-2',
    name: 'Home down',
    targetAmount: 500000,
    currentAmount: 85000,
    targetDate: '2028-06-01',
    description: 'Apartment savings.',
    contributions: [
      { id: 'c-3', amount: 50000, date: '2026-04-01', contributor: 'A' },
      { id: 'c-4', amount: 35000, date: '2026-04-01', contributor: 'B' }
    ]
  }
];

export const INITIAL_ACCOUNTS: Account[] = [
  {
    id: 'acc-swiggy-hdfc',
    name: 'Swiggy HDFC Credit Card',
    type: 'credit',
    owner: 'joint',
    color: '#fc8019',
    icon: '🍔',
    status: 'active',
    defaultForPayer: null,
    rewardConfig: CARD_REWARD_PRESETS.swiggy_hdfc.config
  },
  {
    id: 'acc-tata-neu-infinity',
    name: 'Tata Neu Infinity HDFC',
    type: 'credit',
    owner: 'joint',
    color: '#6366f1',
    icon: '⚡',
    status: 'active',
    defaultForPayer: null,
    rewardConfig: CARD_REWARD_PRESETS.tata_neu_infinity.config
  },
  {
    id: 'acc-amazon-pay-icici',
    name: 'Amazon Pay ICICI Card',
    type: 'credit',
    owner: 'joint',
    color: '#ff9900',
    icon: '📦',
    status: 'active',
    defaultForPayer: null,
    rewardConfig: CARD_REWARD_PRESETS.amazon_pay_icici.config
  },
  {
    id: 'acc-axis-ace',
    name: 'Axis Bank ACE Card',
    type: 'credit',
    owner: 'joint',
    color: '#991b1b',
    icon: '♠️',
    status: 'active',
    defaultForPayer: null,
    rewardConfig: CARD_REWARD_PRESETS.axis_ace.config
  },
  {
    id: 'acc-hsbc-live-plus',
    name: 'HSBC Live+ Credit Card',
    type: 'credit',
    owner: 'joint',
    color: '#db0011',
    icon: '🍽️',
    status: 'active',
    defaultForPayer: null,
    rewardConfig: CARD_REWARD_PRESETS.hsbc_live_plus.config
  },
  {
    id: 'acc-onecard',
    name: 'OneCard Credit Card',
    type: 'credit',
    owner: 'joint',
    color: '#0f172a',
    icon: '💳',
    status: 'active',
    defaultForPayer: null,
    rewardConfig: CARD_REWARD_PRESETS.onecard.config
  },
  {
    id: 'acc-joint-upi',
    name: 'HDFC (UPI / NetBanking)',
    type: 'upi',
    owner: 'joint',
    color: '#06b6d4',
    icon: '📱',
    status: 'active',
    defaultForPayer: null
  },
  {
    id: 'acc-cash-wallet',
    name: 'Cash Wallet',
    type: 'cash',
    owner: 'joint',
    color: '#059669',
    icon: '💵',
    status: 'active',
    defaultForPayer: null
  }
];

const INITIAL_EXPENSES: Expense[] = [
  {
    id: 'e-1',
    amount: 30000,
    title: 'Rent',
    category: 'cat-rent',
    date: '2026-06-01',
    paidBy: 'A',
    ownership: 'ours',
    visibility: 'shared',
    splitMethod: 'income',
    splitDetails: { A: 67, B: 33 },
    bucketId: 'b-1',
    tags: ['rent', 'household']
  },
  {
    id: 'e-2',
    amount: 5400,
    title: 'Groceries',
    category: 'cat-groceries',
    date: '2026-06-03',
    paidBy: 'B',
    ownership: 'ours',
    visibility: 'shared',
    splitMethod: 'equal',
    splitDetails: { A: 50, B: 50 },
    bucketId: 'b-1',
    tags: ['groceries', 'food']
  },
  {
    id: 'e-3',
    amount: 2800,
    title: 'Dinner',
    category: 'cat-dining',
    date: '2026-06-04',
    paidBy: 'A',
    ownership: 'ours',
    visibility: 'shared',
    splitMethod: 'equal',
    splitDetails: { A: 50, B: 50 },
    bucketId: 'b-2',
    tags: ['anniversary', 'date', 'food']
  },
  {
    id: 'e-4',
    amount: 1500,
    title: 'Flowers',
    category: 'cat-gifts',
    date: '2026-06-04',
    paidBy: 'A',
    ownership: 'partner',
    visibility: 'gift',
    splitMethod: 'exact',
    splitDetails: { A: 1500, B: 0 },
    notes: 'Bought bouquet. Keep hidden!',
    bucketId: 'b-1',
    tags: ['anniversary', 'gift']
  },
  {
    id: 'e-5',
    amount: 1200,
    title: 'PS Plus',
    category: 'cat-ent',
    date: '2026-06-05',
    paidBy: 'A',
    ownership: 'mine',
    visibility: 'private',
    splitMethod: 'exact',
    splitDetails: { A: 1200, B: 0 },
    bucketId: 'b-1',
    tags: ['subscription', 'gaming']
  },
  {
    id: 'e-6',
    amount: 1800,
    title: 'Electric',
    category: 'cat-utilities',
    date: '2026-06-06',
    paidBy: 'B',
    ownership: 'ours',
    visibility: 'shared',
    splitMethod: 'income',
    splitDetails: { A: 67, B: 33 },
    bucketId: 'b-1'
  },
  {
    id: 'e-7',
    amount: 850,
    title: 'Skincare',
    category: 'cat-shopping',
    date: '2026-06-06',
    paidBy: 'B',
    ownership: 'mine',
    visibility: 'private',
    splitMethod: 'exact',
    splitDetails: { A: 0, B: 850 },
    bucketId: 'b-1'
  }
];

const INITIAL_MILESTONES: Milestone[] = [
  { id: 'm-1', title: 'Dinner Date', date: '2024-06-15', type: 'life', description: 'Met at a cozy place. Magic was in the air!', icon: 'Heart' },
  { id: 'm-2', title: 'Move In', date: '2026-03-20', type: 'life', description: 'Signed our rental agreement together.', icon: 'Home' },
  { id: 'm-3', title: 'First Rent', date: '2026-06-01', type: 'financial', description: 'Paid our first shared household rent.', icon: 'TrendingUp' },
  { id: 'm-4', title: 'Goa Savings', date: '2026-05-10', type: 'financial', description: 'Created Goa Trip fund target.', icon: 'Compass' }
];

const INITIAL_RECURRING: RecurringExpense[] = [
  { id: 're-1', title: 'Rent', amount: 30000, category: 'cat-rent', frequency: 'monthly', dueDateDay: 1, paidBy: 'A', ownership: 'ours', splitMethod: 'income', splitDetails: { A: 67, B: 33 }, bucketId: 'b-1', isActive: true, type: 'Recurring' },
  { id: 're-2', title: 'Netflix', amount: 649, category: 'cat-ent', frequency: 'monthly', dueDateDay: 15, paidBy: 'A', ownership: 'ours', splitMethod: 'equal', splitDetails: { A: 50, B: 50 }, bucketId: 'b-1', isActive: true, type: 'Subscription' },
  { id: 're-3', title: 'WiFi', amount: 999, category: 'cat-utilities', frequency: 'monthly', dueDateDay: 10, paidBy: 'B', ownership: 'ours', splitMethod: 'equal', splitDetails: { A: 50, B: 50 }, bucketId: 'b-1', isActive: true, type: 'Recurring' }
];

const INITIAL_LOGS: ActivityLogEntry[] = [
  { id: 'log-1', userId: 'A', action: 'create', entityType: 'expense', entityId: 'e-5', description: 'Logged: PS Plus', amount: 1200, timestamp: '2026-06-05T18:45:00.000Z' },
  { id: 'log-2', userId: 'A', action: 'create', entityType: 'expense', entityId: 'e-4', description: 'Logged: Flowers', amount: 1500, timestamp: '2026-06-04T15:20:00.000Z' },
  { id: 'log-3', userId: 'A', action: 'create', entityType: 'expense', entityId: 'e-3', description: 'Logged: Dinner', amount: 2800, timestamp: '2026-06-04T21:10:00.000Z' },
  { id: 'log-4', userId: 'B', action: 'create', entityType: 'expense', entityId: 'e-2', description: 'Logged: Groceries', amount: 5400, timestamp: '2026-06-03T10:15:00.000Z' },
  { id: 'log-5', userId: 'A', action: 'create', entityType: 'expense', entityId: 'e-1', description: 'Logged: Rent', amount: 30000, timestamp: '2026-06-01T09:00:00.000Z' }
];

const INITIAL_NOTIFICATIONS: AppNotification[] = [
  { id: 'n-1', recipientId: 'A', senderId: 'B', title: 'New Expense Logged 🛒', message: 'Partner B logged ₹5,400 for Groceries.', type: 'expense', status: 'unread', timestamp: new Date(Date.now() - 7200000).toISOString(), meta: { expenseId: 'e-2' } },
  { id: 'n-2', recipientId: 'A', senderId: 'B', title: 'Goal Contribution 💰', message: 'Partner B contributed ₹8,000 to Goa Trip.', type: 'savings', status: 'read', timestamp: new Date(Date.now() - 86400000).toISOString(), meta: { goalId: 'g-1' } },
  { id: 'n-3', recipientId: 'B', senderId: 'A', title: 'New Expense Logged 🛒', message: 'Partner A logged ₹30,000 for Rent.', type: 'expense', status: 'unread', timestamp: new Date(Date.now() - 18000000).toISOString(), meta: { expenseId: 'e-1' } }
];

const OLD_TO_NEW_CATEGORY_MAP: Record<string, string> = {
  'Rent & Housing': 'cat-rent', 'Groceries': 'cat-groceries', 'Dining Out': 'cat-dining', 'Travel': 'cat-travel',
  'Utilities': 'cat-utilities', 'Transportation': 'cat-transport', 'Shopping': 'cat-shopping', 'Healthcare': 'cat-health',
  'Entertainment': 'cat-ent', 'Pet Care': 'cat-pet', 'Investments': 'cat-invest', 'Gifts': 'cat-gifts', 'Miscellaneous': 'cat-misc'
};

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Supabase Auth and Loader States
  const [session, setSession] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [householdMembers, setHouseholdMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const autoPaidRef = useRef<Set<string>>(new Set());
  const ratesFetchedRef = useRef<boolean>(false);

  // Custom global Modal & DatePicker states
  const [modalConfig, setModalConfig] = useState<ModalConfig>({
    isOpen: false,
    options: null,
    resolve: null
  });

  const [datePickerConfig, setDatePickerConfig] = useState<DatePickerConfig>({
    isOpen: false,
    currentValue: '',
    onSelect: null
  });

  const showAlert = (title: string, message: string) => {
    return new Promise<void>((resolve) => {
      setModalConfig({
        isOpen: true,
        options: { type: 'alert', title, message },
        resolve
      });
    });
  };

  const showConfirm = (
    title: string,
    message: string,
    confirmText?: string,
    cancelText?: string,
    isDangerous?: boolean
  ) => {
    return new Promise<boolean>((resolve) => {
      setModalConfig({
        isOpen: true,
        options: {
          type: 'confirm',
          title,
          message,
          confirmText,
          cancelText,
          isDangerous
        },
        resolve
      });
    });
  };

  const resolveModal = (value: any) => {
    if (modalConfig.resolve) {
      modalConfig.resolve(value);
    }
    setModalConfig({
      isOpen: false,
      options: null,
      resolve: null
    });
  };

  const showDatePicker = (initialValue: string, title?: string, subtitle?: string) => {
    return new Promise<string>((resolve) => {
      setDatePickerConfig({
        isOpen: true,
        currentValue: initialValue || new Date().toISOString().split('T')[0],
        onSelect: resolve,
        title,
        subtitle
      });
    });
  };

  const closeDatePicker = (selectedDate?: string) => {
    if (datePickerConfig.onSelect) {
      datePickerConfig.onSelect(selectedDate || datePickerConfig.currentValue);
    }
    setDatePickerConfig({
      isOpen: false,
      currentValue: '',
      onSelect: null
    });
  };

  // Fallback Local States
  const [currentUser, setCurrentUser] = useState<'A' | 'B'>(() => {
    const saved = localStorage.getItem('us_finance_user');
    return (saved as 'A' | 'B') || 'A';
  });

  const [household, setHousehold] = useState<Household>(() => {
    const saved = localStorage.getItem('us_finance_household');
    const parsed = saved ? JSON.parse(saved) : INITIAL_HOUSEHOLD;
    if (parsed) {
      if (!parsed.primaryCurrencyCode) parsed.primaryCurrencyCode = 'INR';
      if (!parsed.exchangeRates || Object.keys(parsed.exchangeRates).length === 0) {
        parsed.exchangeRates = getDefaultExchangeRates(parsed.primaryCurrencyCode || 'INR');
      }
    }
    return parsed;
  });

  const householdRef = useRef<Household>(household);
  useEffect(() => {
    householdRef.current = household;
  }, [household]);

  const [partnerInvited, setPartnerInvited] = useState<boolean>(() => {
    const saved = localStorage.getItem('us_finance_partner_invited');
    return saved ? JSON.parse(saved) : false;
  });

  const [isLocalMode, setIsLocalModeState] = useState<boolean>(() => {
    return localStorage.getItem('us_finance_local_mode') === 'true';
  });

  const setIsLocalMode = (val: boolean) => {
    setIsLocalModeState(val);
    localStorage.setItem('us_finance_local_mode', String(val));
  };

  const [isDemoMode, setIsDemoMode] = useState<boolean>(() => {
    return localStorage.getItem('us_finance_is_demo_mode') === 'true';
  });

  const [expenses, setExpenses] = useState<Expense[]>(() => {
    const saved = localStorage.getItem('us_finance_expenses');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.map((e: any) => {
            const cat = OLD_TO_NEW_CATEGORY_MAP[e.category] || e.category;
            let details = e.splitDetails;
            // Clean up any corrupted percentage split details stored as amounts instead of percentages
            if (e.splitMethod === 'percentage' && details && e.amount > 0) {
              const sum = (details.A || 0) + (details.B || 0);
              if (Math.abs(sum - e.amount) < 1.0) {
                details = {
                  A: Math.round(((details.A || 0) / e.amount) * 10000) / 100,
                  B: Math.round(((details.B || 0) / e.amount) * 10000) / 100
                };
              }
            }
            return {
              ...e,
              category: cat,
              splitDetails: details
            };
          });
        }
      } catch (err) {
        console.error("Error parsing expenses", err);
      }
    }
    return INITIAL_EXPENSES;
  });

  const [buckets, setBuckets] = useState<Bucket[]>(() => {
    const saved = localStorage.getItem('us_finance_buckets');
    return saved ? JSON.parse(saved) : INITIAL_BUCKETS;
  });

  const [categories, setCategories] = useState<Category[]>(() => {
    const saved = localStorage.getItem('us_finance_categories');
    return saved ? JSON.parse(saved) : INITIAL_CATEGORIES;
  });

  const [budgets, setBudgets] = useState<Budget[]>(() => {
    const saved = localStorage.getItem('us_finance_budgets');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const migrated = parsed.map((b: any) => ({ ...b, category: OLD_TO_NEW_CATEGORY_MAP[b.category] || b.category }));
          const seen = new Set<string>();
          return migrated.filter((b: any) => {
            if (seen.has(b.category)) return false;
            seen.add(b.category);
            return true;
          });
        }
      } catch (err) {
        console.error("Error parsing budgets", err);
      }
    }
    return INITIAL_BUDGETS;
  });

  const [savingsGoals, setSavingsGoals] = useState<SavingsGoal[]>(() => {
    const saved = localStorage.getItem('us_finance_goals');
    return saved ? JSON.parse(saved) : INITIAL_GOALS;
  });

  const [milestones, setMilestones] = useState<Milestone[]>(() => {
    const saved = localStorage.getItem('us_finance_milestones');
    return saved ? JSON.parse(saved) : INITIAL_MILESTONES;
  });

  const [recurringExpenses, setRecurringExpenses] = useState<RecurringExpense[]>(() => {
    const saved = localStorage.getItem('us_finance_recurring_expenses');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.map((re: any) => ({ ...re, category: OLD_TO_NEW_CATEGORY_MAP[re.category] || re.category }));
        }
      } catch (err) {
        console.error("Error parsing recurringExpenses", err);
      }
    }
    return INITIAL_RECURRING;
  });

  const [activityLogs, setActivityLogs] = useState<ActivityLogEntry[]>(() => {
    const saved = localStorage.getItem('us_finance_activity_logs');
    return saved ? JSON.parse(saved) : INITIAL_LOGS;
  });

  const [notifications, setNotifications] = useState<AppNotification[]>(() => {
    const saved = localStorage.getItem('us_finance_notifications');
    return saved ? JSON.parse(saved) : INITIAL_NOTIFICATIONS;
  });

  const [accounts, setAccounts] = useState<Account[]>(() => {
    const saved = localStorage.getItem('us_finance_accounts');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (err) {
        console.error("Error parsing accounts", err);
      }
    }
    return [];
  });

  const [cardStatements, setCardStatements] = useState<CardStatement[]>([]);

  const inviteCode = profile?.invite_code || 'US-000000';

  // Localization States
  const [dateFormat, setDateFormatState] = useState<string>(() => localStorage.getItem('us_finance_date_format') || 'MM/DD/YYYY');
  const [firstWeekday, setFirstWeekdayState] = useState<string>(() => localStorage.getItem('us_finance_first_weekday') || 'Default');
  const [numberFormatStyle, setNumberFormatStyleState] = useState<string>(() => localStorage.getItem('us_finance_number_format_style') || 'Prefix');
  const [decimalPrecision, setDecimalPrecisionState] = useState<number>(() => parseInt(localStorage.getItem('us_finance_decimal_precision') || '2', 10));
  const [percentagePrecision, setPercentagePrecisionState] = useState<number>(() => parseInt(localStorage.getItem('us_finance_percentage_precision') || '0', 10));

  const setDateFormat = (val: string) => { setDateFormatState(val); localStorage.setItem('us_finance_date_format', val); };
  const setFirstWeekday = (val: string) => { setFirstWeekdayState(val); localStorage.setItem('us_finance_first_weekday', val); };
  const setNumberFormatStyle = (val: string) => { setNumberFormatStyleState(val); localStorage.setItem('us_finance_number_format_style', val); };
  const setDecimalPrecision = (val: number) => { setDecimalPrecisionState(val); localStorage.setItem('us_finance_decimal_precision', val.toString()); };
  const setPercentagePrecision = (val: number) => { setPercentagePrecisionState(val); localStorage.setItem('us_finance_percentage_precision', val.toString()); };

  const [autoPayRecurring, setAutoPayRecurringState] = useState<boolean>(() => localStorage.getItem('us_finance_auto_pay_recurring') === 'true');
  const [recurringPaidDateType, setRecurringPaidDateTypeState] = useState<'current' | 'due'>(() => (localStorage.getItem('us_finance_recurring_paid_date_type') as 'current' | 'due') || 'current');

  const setAutoPayRecurring = (val: boolean) => { setAutoPayRecurringState(val); localStorage.setItem('us_finance_auto_pay_recurring', String(val)); };
  const setRecurringPaidDateType = (val: 'current' | 'due') => { setRecurringPaidDateTypeState(val); localStorage.setItem('us_finance_recurring_paid_date_type', val); };

  const [useCollapsibleLayout, setUseCollapsibleLayoutState] = useState<boolean>(() => localStorage.getItem('us_finance_use_collapsible_layout') !== 'false');
  const [showFormNotes, setShowFormNotesState] = useState<boolean>(() => localStorage.getItem('us_finance_show_form_notes') !== 'false');
  const [showFormTags, setShowFormTagsState] = useState<boolean>(() => localStorage.getItem('us_finance_show_form_tags') !== 'false');
  const [showFormReceipts, setShowFormReceiptsState] = useState<boolean>(() => localStorage.getItem('us_finance_show_form_receipts') !== 'false');
  const [showFormSplits, setShowFormSplitsState] = useState<boolean>(() => localStorage.getItem('us_finance_show_form_splits') !== 'false');
  const [showFormDatePayer, setShowFormDatePayerState] = useState<boolean>(() => localStorage.getItem('us_finance_show_form_date_payer') !== 'false');

  const setUseCollapsibleLayout = (val: boolean) => { setUseCollapsibleLayoutState(val); localStorage.setItem('us_finance_use_collapsible_layout', String(val)); };
  const setShowFormNotes = (val: boolean) => { setShowFormNotesState(val); localStorage.setItem('us_finance_show_form_notes', String(val)); };
  const setShowFormTags = (val: boolean) => { setShowFormTagsState(val); localStorage.setItem('us_finance_show_form_tags', String(val)); };
  const setShowFormReceipts = (val: boolean) => { setShowFormReceiptsState(val); localStorage.setItem('us_finance_show_form_receipts', String(val)); };
  const setShowFormSplits = (val: boolean) => { setShowFormSplitsState(val); localStorage.setItem('us_finance_show_form_splits', String(val)); };
  const setShowFormDatePayer = (val: boolean) => { setShowFormDatePayerState(val); localStorage.setItem('us_finance_show_form_date_payer', String(val)); };

  // Contextual Page & Preference Settings
  const [focusGoalId, setFocusGoalIdState] = useState<string | null>(() => localStorage.getItem('us_finance_focus_goal_id') || null);
  const [autoSplitContributions, setAutoSplitContributionsState] = useState<boolean>(() => localStorage.getItem('us_finance_auto_split_contributions') !== 'false');
  const [billingCycleStartDay, setBillingCycleStartDayState] = useState<number>(() => parseInt(localStorage.getItem('us_finance_billing_cycle_start_day') || '1', 10));
  const [budgetWarningThreshold, setBudgetWarningThresholdState] = useState<number>(() => parseInt(localStorage.getItem('us_finance_budget_warning_threshold') || '80', 10));
  const [accountsWarningThreshold, setAccountsWarningThresholdState] = useState<number>(() => parseInt(localStorage.getItem('us_finance_accounts_warning_threshold') || '80', 10));
  const [accountsAutoSelect, setAccountsAutoSelectState] = useState<boolean>(() => localStorage.getItem('us_finance_accounts_auto_select') !== 'false');
  const [budgetRolloverEnabled, setBudgetRolloverEnabledState] = useState<boolean>(() => localStorage.getItem('us_finance_budget_rollover_enabled') === 'true');
  const [milestoneAnimationsEnabled, setMilestoneAnimationsEnabledState] = useState<boolean>(() => localStorage.getItem('us_finance_milestone_animations_enabled') !== 'false');
  const [collaborativeGatingEnabled, setCollaborativeGatingEnabledState] = useState<boolean>(() => localStorage.getItem('us_finance_collaborative_gating_enabled') === 'true');
  const [spaceArchiveRules, setSpaceArchiveRulesState] = useState<Record<string, number>>(() => {
    const saved = localStorage.getItem('us_finance_space_archive_rules');
    return saved ? JSON.parse(saved) : {};
  });
  const [isPushSubscribed, setIsPushSubscribed] = useState<boolean>(false);
  const [loadingPush, setLoadingPush] = useState<boolean>(false);
  const [notificationPreferences, setNotificationPreferences] = useState<NotificationPreferences>(() => {
    const saved = localStorage.getItem('us_finance_notification_preferences');
    if (saved) {
      try {
        return normalizeNotificationPreferences(JSON.parse(saved));
      } catch {
        return DEFAULT_NOTIFICATION_PREFERENCES;
      }
    }
    return DEFAULT_NOTIFICATION_PREFERENCES;
  });

  const setFocusGoalId = (val: string | null) => {
    setFocusGoalIdState(val);
    if (val) localStorage.setItem('us_finance_focus_goal_id', val);
    else localStorage.removeItem('us_finance_focus_goal_id');
  };
  const setAutoSplitContributions = (val: boolean) => {
    setAutoSplitContributionsState(val);
    localStorage.setItem('us_finance_auto_split_contributions', String(val));
  };
  const setBillingCycleStartDay = (val: number) => {
    setBillingCycleStartDayState(val);
    localStorage.setItem('us_finance_billing_cycle_start_day', val.toString());
  };
  const setBudgetWarningThreshold = (val: number) => {
    setBudgetWarningThresholdState(val);
    localStorage.setItem('us_finance_budget_warning_threshold', val.toString());
  };
  const setAccountsWarningThreshold = (val: number) => {
    setAccountsWarningThresholdState(val);
    localStorage.setItem('us_finance_accounts_warning_threshold', val.toString());
  };
  const setAccountsAutoSelect = (val: boolean) => {
    setAccountsAutoSelectState(val);
    localStorage.setItem('us_finance_accounts_auto_select', String(val));
  };
  const setBudgetRolloverEnabled = (val: boolean) => {
    setBudgetRolloverEnabledState(val);
    localStorage.setItem('us_finance_budget_rollover_enabled', String(val));
  };
  const setMilestoneAnimationsEnabled = (val: boolean) => {
    setMilestoneAnimationsEnabledState(val);
    localStorage.setItem('us_finance_milestone_animations_enabled', String(val));
  };
  const setCollaborativeGatingEnabled = (val: boolean) => {
    setCollaborativeGatingEnabledState(val);
    localStorage.setItem('us_finance_collaborative_gating_enabled', String(val));
  };
  const setSpaceArchiveRule = (spaceId: string, days: number) => {
    const updated = { ...spaceArchiveRules, [spaceId]: days };
    setSpaceArchiveRulesState(updated);
    localStorage.setItem('us_finance_space_archive_rules', JSON.stringify(updated));
  };
  // Synchronize profile & Service Worker notification preferences on mount
  useEffect(() => {
    const syncPrefs = async () => {
      const sub = await getPushSubscription();
      setIsPushSubscribed(!!sub);
      if (!session?.user?.id) return;
      try {
        // 1. Prefer user-level profiles.notification_preferences (syncs across devices & crons)
        const { data: profData } = await supabase
          .from('profiles')
          .select('notification_preferences')
          .eq('id', session.user.id)
          .single();
        if (profData?.notification_preferences) {
          const normalized = normalizeNotificationPreferences(profData.notification_preferences);
          setNotificationPreferences(normalized);
          localStorage.setItem('us_finance_notification_preferences', JSON.stringify(normalized));
          return;
        }
        // 2. Fall back to device subscription preferences
        if (sub) {
          const { data } = await supabase
            .from('push_subscriptions')
            .select('preferences')
            .eq('endpoint', sub.endpoint)
            .single();
          if (data?.preferences) {
            const normalized = normalizeNotificationPreferences(data.preferences);
            setNotificationPreferences(normalized);
            localStorage.setItem('us_finance_notification_preferences', JSON.stringify(normalized));
          }
        }
      } catch (err) {
        console.error('Error synchronizing notification preferences on mount:', err);
      }
    };
    void syncPrefs();
  }, [session?.user?.id]);

  const subscribeToPushNotifications = async () => {
    if (!session?.user?.id) return;
    setLoadingPush(true);
    try {
      const publicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY || '';
      if (!publicKey) {
        throw new Error('VITE_VAPID_PUBLIC_KEY is not defined in the environment.');
      }
      await subscribeToPush(session.user.id, publicKey, notificationPreferences);
      setIsPushSubscribed(true);
    } catch (err) {
      console.error('Error subscribing to push notifications:', err);
      throw err;
    } finally {
      setLoadingPush(false);
    }
  };

  const unsubscribeFromPushNotifications = async () => {
    setLoadingPush(true);
    try {
      await unsubscribeFromPush();
      setIsPushSubscribed(false);
    } catch (err) {
      console.error('Error unsubscribing from push notifications:', err);
      throw err;
    } finally {
      setLoadingPush(false);
    }
  };

  const updateNotificationPreference = async <K extends keyof NotificationPreferences>(
    key: K,
    value: NotificationPreferences[K]
  ) => {
    const newPrefs: NotificationPreferences = { ...notificationPreferences, [key]: value };
    setNotificationPreferences(newPrefs);
    localStorage.setItem('us_finance_notification_preferences', JSON.stringify(newPrefs));
    if (session?.user?.id) {
      try {
        await supabase
          .from('profiles')
          .update({ notification_preferences: newPrefs })
          .eq('id', session.user.id);
      } catch (err) {
        console.error('Failed to sync notification preferences to profile:', err);
      }
    }
    if (isPushSubscribed) {
      try {
        await updatePushPreferences(newPrefs);
      } catch (err) {
        console.error('Failed to sync preferences to push subscription:', err);
      }
    }
  };

  const [jointGatingConfig, setJointGatingConfig] = useState<any>(null);

  // ==========================================
  // SUPABASE AUTH METHODS
  // ==========================================

  const signUp = async (email: string, password: string, displayName: string) => {
    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { display_name: displayName }
      }
    });
    if (error || !data.session) {
      setLoading(false);
    }
    return { data, error };
  };

  const signIn = async (email: string, password: string) => {
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setLoading(false);
    }
    return { error };
  };

  const signInWithGoogle = async () => {
    setLoading(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin }
    });
    if (error) {
      setLoading(false);
    }
    return { error };
  };

  const signOut = async () => {
    setLoading(true);
    await supabase.auth.signOut();
    clearAllLocalData();
    setSession(null);
    setProfile(null);
    setLoading(false);
  };

  // Strictly for brand-new households created by RPCs — NEVER called from fetchHouseholdData.
  const seedNewHouseholdDefaults = async (hId: string) => {
    try {
      const [catCheck, bckCheck, accCheck] = await Promise.all([
        supabase.from('categories').select('id', { count: 'exact', head: true }).eq('household_id', hId),
        supabase.from('buckets').select('id', { count: 'exact', head: true }).eq('household_id', hId),
        supabase.from('accounts').select('id', { count: 'exact', head: true }).eq('household_id', hId),
      ]);

      if (!catCheck.error && catCheck.count === 0) {
        const seedCategories = INITIAL_CATEGORIES.map(c => ({
          household_id: hId,
          name: c.name,
          icon: c.icon,
          color: c.color,
          is_archived: c.isArchived
        }));
        await supabase.from('categories').insert(seedCategories);
      }

      if (!bckCheck.error && bckCheck.count === 0) {
        await supabase.from('buckets').insert({
          id: hId,
          household_id: hId,
          name: 'General Space',
          description: 'Main space for shared expenses',
          color: '#d49527',
          icon: '🍯',
          type: 'shared',
          default_ownership: 'ours',
          default_split_method: 'equal',
          status: 'active'
        });
      }

      if (!accCheck.error && accCheck.count === 0) {
        const seedPayload = INITIAL_ACCOUNTS.map(a => ({
          household_id: hId,
          name: a.name,
          type: a.type,
          owner: a.owner,
          color: a.color,
          icon: a.icon,
          status: a.status,
          default_for_payer: a.defaultForPayer,
          reward_config: a.rewardConfig
        }));
        const { error: seedErr } = await supabase.from('accounts').insert(seedPayload);
        if (seedErr) {
          // Retry without reward_config if column does not exist yet on remote table
          const plainSeed = seedPayload.map(({ reward_config, ...rest }) => rest);
          await supabase.from('accounts').insert(plainSeed);
        }
      }
    } catch (err) {
      console.error('Error seeding defaults for new household:', err);
    }
  };

  const connectPartnerWithCode = async (code: string) => {
    setLoading(true);
    try {
      const { data, error } = await supabase.rpc('link_partners', { entered_invite_code: code });
      if (error) {
        alert(error.message);
        setLoading(false);
        return false;
      }
      if (data?.household_id) {
        await seedNewHouseholdDefaults(data.household_id);
      }
      await reloadProfile();
      setLoading(false);
      return true;
    } catch (err: any) {
      alert(err.message || 'Error linking profiles');
      setLoading(false);
      return false;
    }
  };

  const startSoloMode = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.rpc('create_solo_household');
      if (error) {
        alert(error.message);
        setLoading(false);
        return false;
      }
      if (data?.household_id) {
        await seedNewHouseholdDefaults(data.household_id);
      }
      await reloadProfile();
      setLoading(false);
      return true;
    } catch (err: any) {
      alert(err.message || 'Error setting up solo mode');
      setLoading(false);
      return false;
    }
  };

  const reloadProfile = async () => {
    console.log("[AppContext] reloadProfile triggered, session user:", session?.user?.id, session?.user?.email);
    if (!session?.user?.id) return;
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', session.user.id)
      .single();
    console.log("[AppContext] profile query result:", data, "error:", error);
    if (data) {
      setProfile(data);
      if (data.household_id) {
        setPartnerInvited(data.status === 'linked');
        const { data: members, error: mErr } = await supabase
          .from('profiles')
          .select('*')
          .eq('household_id', data.household_id);
        console.log("[AppContext] members query result:", members, "error:", mErr);
        if (members && members.length > 0) {
          const sorted = [...members].sort((x, y) => x.id.localeCompare(y.id));
          const activeIdx = sorted.findIndex(m => m.id === session.user.id);
          setCurrentUser(activeIdx === 0 ? 'A' : 'B');
          setHouseholdMembers(sorted);
        }
        await fetchHouseholdData(data.household_id, members || undefined);
      } else {
        console.warn("[AppContext] profile has no household_id:", data);
      }
    } else if (error) {
      console.error("[AppContext] Failed to load profile:", error);
    }
  };

  async function fetchHouseholdData(hId: string, membersList?: any[]) {
    try {
      // Fetch all core datasets concurrently to reduce network RTT from 2+ seconds to a single roundtrip
      const [
        hhRes,
        membersRes,
        catsRes,
        bcksRes,
        expsRes,
        bdgsRes,
        gsRes,
        recsRes,
        mlsRes,
        logsRes,
        notifsRes,
        accsRes,
        stmtsRes
      ] = await Promise.all([
        supabase.from('households').select('*').eq('id', hId).single(),
        membersList ? Promise.resolve({ data: membersList }) : supabase.from('profiles').select('*').eq('household_id', hId),
        supabase.from('categories').select('*').eq('household_id', hId),
        supabase.from('buckets').select('*').eq('household_id', hId),
        supabase.from('transactions').select('*').eq('household_id', hId).order('date', { ascending: false }).order('created_at', { ascending: false }),
        supabase.from('budgets').select('*').eq('household_id', hId),
        supabase.from('savings_goals').select('*').eq('household_id', hId),
        supabase.from('recurring_expenses').select('*').eq('household_id', hId),
        supabase.from('milestones').select('*').eq('household_id', hId),
        supabase.from('activity_logs').select('*').eq('household_id', hId).order('timestamp', { ascending: false }).limit(100),
        supabase.from('notifications').select('*').eq('household_id', hId).order('timestamp', { ascending: false }).limit(50),
        supabase.from('accounts').select('*').eq('household_id', hId),
        supabase.from('card_statements').select('*').eq('household_id', hId).order('statement_month', { ascending: false })
      ]);

      if (hhRes.error) {
        console.error("Error fetching household data:", hhRes.error);
      }
      const hh = hhRes.data;
      if (hh) {
        let derivedNameA = hh.name_a;
        let derivedNameB = hh.name_b;

        const members = membersRes.data || [];
        if (members && members.length > 0) {
          const sorted = [...members].sort((x, y) => x.id.localeCompare(y.id));
          setHouseholdMembers(sorted);
          if (sorted[0]?.display_name) {
            derivedNameA = sorted[0].display_name;
          }
          if (sorted[1]?.display_name) {
            derivedNameB = sorted[1].display_name;
          }
        }

        const primaryCurrency = hh.primary_currency_code || 'INR';
        const loadedRates = hh.exchange_rates || {};
        const exchangeRates = (!loadedRates || Object.keys(loadedRates).length === 0)
          ? getDefaultExchangeRates(primaryCurrency)
          : loadedRates;

        console.log("[AppContext] setHousehold with cloud data:", {
          nameA: derivedNameA || hh.name_a,
          nameB: derivedNameB || hh.name_b,
          incomeA: hh.income_a,
          incomeB: hh.income_b
        });

        const cloudHousehold: Household = {
          mode: (hh.split_mode || 'income-based') as any,
          incomeA: parseFloat(hh.income_a) || 0,
          incomeB: parseFloat(hh.income_b) || 0,
          fixedA: parseFloat(hh.fixed_a) || 0,
          fixedB: parseFloat(hh.fixed_b) || 0,
          nameA: derivedNameA || hh.name_a || 'Partner A',
          nameB: derivedNameB || hh.name_b || 'Partner B',
          currency: hh.currency || '₹',
          primaryCurrencyCode: primaryCurrency,
          exchangeRates: exchangeRates
        };

        householdRef.current = cloudHousehold;
        setHousehold(cloudHousehold);

        // Silently refresh exchange rates from API on startup (once per session)
        if (!ratesFetchedRef.current) {
          ratesFetchedRef.current = true;
          fetchAndApplyExchangeRates(primaryCurrency).catch(err => {
            console.error("Failed to auto-refresh exchange rates on startup:", err);
          });
        } else if (!hh.exchange_rates || Object.keys(hh.exchange_rates).length === 0) {
          // silently seed database with defaults
          supabase.from('households').update({ exchange_rates: exchangeRates }).eq('id', hId).then(({ error }) => {
            if (error) console.error("Error silently seeding default exchange rates:", error);
          });
        }
      }

      // 2. Categories (strictly read-only — never auto-seed during fetch/sync)
      if (!catsRes.error && Array.isArray(catsRes.data) && catsRes.data.length > 0) {
        setCategories(catsRes.data.map(c => ({
          id: c.id,
          name: c.name,
          icon: c.icon,
          color: c.color,
          isArchived: c.is_archived,
          parentId: c.parent_id || undefined,
        })));
      }

      // 3. Buckets (strictly read-only — never auto-seed during fetch/sync)
      if (!bcksRes.error && Array.isArray(bcksRes.data) && bcksRes.data.length > 0) {
        let userRole: 'A' | 'B' = 'A';
        const members = membersRes.data || [];
        if (members && members.length > 0) {
          const sorted = [...members].sort((x, y) => x.id.localeCompare(y.id));
          const activeIdx = sorted.findIndex(m => m.id === session?.user?.id);
          if (activeIdx !== -1) {
            userRole = activeIdx === 0 ? 'A' : 'B';
          }
        }

        const mappedBuckets = bcksRes.data.map(b => ({
          id: b.id === hId ? 'b-1' : b.id,
          name: b.name,
          description: b.description || '',
          color: b.color,
          icon: b.icon,
          type: b.type as any,
          defaultOwnership: b.default_ownership as any,
          defaultSplitMethod: b.default_split_method as any,
          defaultSplitDetails: b.default_split_details,
          status: b.status as any,
          createdBy: b.created_by as any,
          currency: b.currency
        }));

        const visibleBuckets = mappedBuckets.filter(b => {
          if (b.type === 'personal' && b.createdBy && b.createdBy !== userRole) {
            return false;
          }
          return true;
        });

        setBuckets(visibleBuckets);
      }

      // 3.5. Accounts (strictly read-only — never auto-seed or fall back to INITIAL_ACCOUNTS during fetch/sync)
      if (!accsRes.error && Array.isArray(accsRes.data) && accsRes.data.length > 0) {
        const savedLocalAccounts: Account[] = (() => {
          try {
            const raw = localStorage.getItem('us_finance_accounts');
            return raw ? JSON.parse(raw) : [];
          } catch {
            return [];
          }
        })();
        const accountLast4Map = readLocalStringMap(ACCOUNT_LAST4_STORAGE_KEY);
        const accountNetworkMap = readLocalStringMap(ACCOUNT_NETWORK_STORAGE_KEY);

        const finalAccs: Account[] = accsRes.data.map((a: any) => {
          let rewardConfig = a.reward_config;
          if (typeof rewardConfig === 'string') {
            try {
              rewardConfig = JSON.parse(rewardConfig);
            } catch (err) {
              console.error("Error parsing reward_config JSON:", err);
            }
          }
          if (!rewardConfig) {
            const localAcc = savedLocalAccounts.find(la => la.id === a.id);
            if (localAcc?.rewardConfig) rewardConfig = localAcc.rewardConfig;
          }
          if (!rewardConfig && a.rewardConfig) {
            rewardConfig = a.rewardConfig;
          }

          const savedLocalLast4 = accountLast4Map[a.id] || savedLocalAccounts.find(la => la.id === a.id)?.last4;
          const savedLocalNetwork = accountNetworkMap[a.id] || savedLocalAccounts.find(la => la.id === a.id)?.cardNetwork;

          return {
            id: a.id,
            name: a.name,
            type: a.type as any,
            owner: a.owner as any,
            limit: a.limit_amount ? parseFloat(a.limit_amount) : (a.limit || undefined),
            last4: a.last_4 || a.last4 || savedLocalLast4 || undefined,
            cardNetwork: (a.card_network || savedLocalNetwork || undefined) as any,
            color: a.color,
            icon: a.icon,
            status: a.status as any,
            defaultForPayer: (a.default_for_payer !== undefined ? a.default_for_payer : a.defaultForPayer) as any,
            rewardConfig: rewardConfig || undefined,
            statementPdfPassword: a.statement_pdf_password || undefined,
          };
        });

        setAccounts(finalAccs);
      }

      if (stmtsRes?.data) {
        setCardStatements(
          stmtsRes.data.map((s: any) => ({
            id: s.id,
            accountId: s.account_id,
            statementMonth: s.statement_month,
            statementDate: s.statement_date || undefined,
            dueDate: s.due_date || undefined,
            totalDue: parseFloat(s.total_due) || 0,
            minDue: parseFloat(s.min_due) || 0,
            paidAmount: parseFloat(s.paid_amount) || 0,
            paidAt: s.paid_at || undefined,
            status: (s.status || 'unpaid') as 'unpaid' | 'partial' | 'paid',
            pdfPath: s.pdf_path || undefined,
            rewardsCredited: s.rewards_credited ? parseFloat(s.rewards_credited) : 0,
            rewardsUnit: s.rewards_unit || undefined,
          }))
        );
      }

      const itemIconsMap = readLocalStringMap(ITEM_ICON_STORAGE_KEY);
      const recurringDatesMap = readLocalStringMap(RECURRING_DATES_STORAGE_KEY);

      const exps = expsRes.data;
      if (exps) {
        setExpenses(exps.map(e => {
          let splitDetails = e.split_details;
          if (typeof splitDetails === 'string') {
            try {
              splitDetails = JSON.parse(splitDetails);
            } catch (err) {
              console.error("Error parsing split_details JSON:", err);
            }
          }
          if (!splitDetails || typeof splitDetails !== 'object') {
            splitDetails = { A: 50, B: 50 };
          }
          const rawPaidBy = String(e.paid_by || 'A').toUpperCase();
          const paidBy = (rawPaidBy === 'B' || rawPaidBy === '2') ? 'B' : 'A';
          const rawDate = e.date ? String(e.date).substring(0, 10) : new Date().toISOString().split('T')[0];

          return {
            id: e.id,
            amount: parseFloat(e.amount) || 0,
            title: e.title || '',
            category: e.category || '',
            date: rawDate,
            paidBy,
            ownership: (e.ownership || 'ours') as any,
            visibility: (e.visibility || 'shared') as any,
            splitMethod: (e.split_method || 'equal') as any,
            splitDetails,
            bucketId: e.bucket_id === hId ? 'b-1' : (e.bucket_id || 'b-1'),
            notes: e.notes || undefined,
            receipt: e.receipt || undefined,
            isSettlement: e.is_settlement || e.category === 'cat-settlement' || (e.title && e.title.toLowerCase().includes('settlement')) || false,
            isRecurring: e.is_recurring || false,
            recurringType: e.recurring_type || undefined,
            tags: e.tags || [],
            accountId: e.account_id || undefined,
            createdAt: e.created_at,
            idempotencyKey: e.idempotency_key || undefined,
            recurringExpenseId: e.recurring_expense_id || undefined,
            originalAmount: e.original_amount ? parseFloat(e.original_amount) : undefined,
            originalCurrency: e.original_currency || undefined,
            exchangeRate: e.exchange_rate ? parseFloat(e.exchange_rate) : undefined,
            icon: e.icon || itemIconsMap[e.id] || undefined
          };
        }));
      }

      // 5. Budgets
      const bdgs = bdgsRes.data;
      if (bdgs) {
        setBudgets(bdgs.map(b => ({
          category: b.category_id,
          limit: parseFloat(b.limit_amount),
          endMonth: b.end_month || undefined,
          type: b.type as any
        })));
      }

      // 6. Savings Goals & Contributions
      const gs = gsRes.data;
      if (gs) {
        const gIds = gs.map(g => g.id);
        let contrsList: any[] = [];
        if (gIds.length > 0) {
          const { data: cs } = await supabase.from('savings_contributions').select('*').in('goal_id', gIds);
          if (cs) contrsList = cs;
        }
        setSavingsGoals(gs.map(g => ({
          id: g.id,
          name: g.name,
          targetAmount: parseFloat(g.target_amount),
          currentAmount: parseFloat(g.current_amount),
          targetDate: g.target_date,
          description: g.description || '',
          type: g.type as any,
          contributions: contrsList
            .filter(c => c.goal_id === g.id)
            .map(c => ({
              id: c.id,
              amount: parseFloat(c.amount),
              date: c.date,
              contributor: c.contributor as any
            }))
        })));
      }

      // 7. Recurring Expenses
      const recs = recsRes.data;
      if (recs) {
        setRecurringExpenses(recs.map(re => ({
          id: re.id,
          title: re.title,
          amount: parseFloat(re.amount),
          category: re.category_id || '',
          frequency: re.frequency as any,
          dueDateDay: re.due_date_day,
          dueDate: re.due_date || recurringDatesMap[re.id] || undefined,
          paidBy: re.paid_by as any,
          ownership: re.ownership as any,
          splitMethod: re.split_method as any,
          splitDetails: re.split_details,
          bucketId: re.bucket_id === hId ? 'b-1' : (re.bucket_id || 'b-1'),
          isActive: re.is_active,
          type: re.type as any,
          pausedAt: re.paused_at || undefined,
          skippedMonths: re.skipped_months || [],
          status: re.status as any,
          tags: re.tags || [],
          accountId: re.account_id || undefined,
          icon: re.icon || itemIconsMap[re.id] || undefined
        })));
      }

      // 8. Milestones
      const mls = mlsRes.data;
      if (mls) {
        setMilestones(mls.map(m => ({
          id: m.id,
          title: m.title,
          date: m.date,
          type: m.type as any,
          description: m.description || '',
          icon: m.icon
        })));
      }

      // 9. Activity Logs
      const logs = logsRes.data;
      if (logs) {
        setActivityLogs(logs.map(l => ({
          id: l.id,
          userId: l.user_id as any,
          action: l.action as any,
          entityType: l.entity_type as any,
          entityId: l.entity_id,
          description: l.description,
          amount: l.amount ? parseFloat(l.amount) : undefined,
          timestamp: l.timestamp
        })));
      }

      // 10. Notifications
      const notifs = notifsRes.data;
      if (notifs) {
        setNotifications(notifs.map(n => {
          let meta = n.meta;
          if (typeof meta === 'string') {
            try {
              meta = JSON.parse(meta);
            } catch (err) {
              console.error("Error parsing notification meta JSON:", err);
            }
          }

          return {
            id: n.id,
            recipientId: n.recipient_id as any,
            senderId: n.sender_id as any,
            title: n.title || 'Notification',
            message: n.message || '',
            type: n.type as any,
            status: n.status as any,
            timestamp: n.timestamp,
            meta
          };
        }));
      }
    } catch (err) {
      console.error("fetchHouseholdData error:", err);
    }
  };

  const importLocalData = async () => {
    if (!profile?.household_id || !session?.user?.id) return;
    setLoading(true);
    await importLocalDataFn(profile.household_id, session.user.id);
    await fetchHouseholdData(profile.household_id);
    setLoading(false);
  };

  const importLocalDataFn = async (hId: string, uId: string) => {
    const savedExpenses = localStorage.getItem('us_finance_expenses');
    const savedBuckets = localStorage.getItem('us_finance_buckets');
    const savedCategories = localStorage.getItem('us_finance_categories');
    const savedBudgets = localStorage.getItem('us_finance_budgets');
    const savedGoals = localStorage.getItem('us_finance_goals');
    const savedRecurring = localStorage.getItem('us_finance_recurring_expenses');
    const savedMilestones = localStorage.getItem('us_finance_milestones');
    const savedAccounts = localStorage.getItem('us_finance_accounts');

    try {
      const catIdMap: Record<string, string> = {};
      const bucketIdMap: Record<string, string> = {};
      const goalIdMap: Record<string, string> = {};
      const accountIdMap: Record<string, string> = {};

      // 1. Categories
      let cats = INITIAL_CATEGORIES;
      if (savedCategories) cats = JSON.parse(savedCategories);
      
      const mappedCats = cats.map(c => {
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(c.id);
        const newId = isUuid ? c.id : generateUUID();
        catIdMap[c.id] = newId;
        return {
          id: newId,
          household_id: hId,
          name: c.name,
          icon: c.icon,
          color: c.color,
          is_archived: c.isArchived
        };
      });

      const { error: catErr } = await supabase.from('categories').insert(mappedCats);
      if (catErr) {
        console.error("Migration categories insert failed:", catErr);
        throw catErr;
      }

      // 2. Buckets (Spaces)
      // Map 'b-1' (default space) to household UUID hId in the database
      bucketIdMap['b-1'] = hId;

      let bcks = INITIAL_BUCKETS;
      if (savedBuckets) bcks = JSON.parse(savedBuckets);

      const mappedBuckets = bcks.map(b => {
        let newId = b.id;
        if (b.id === 'b-1') {
          newId = hId;
        } else {
          const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(b.id);
          newId = isUuid ? b.id : generateUUID();
        }
        bucketIdMap[b.id] = newId;
        return {
          id: newId,
          household_id: hId,
          name: b.name,
          description: b.description || '',
          color: b.color,
          icon: b.icon,
          type: b.type || 'shared',
          default_ownership: b.defaultOwnership || 'ours',
          default_split_method: b.defaultSplitMethod || 'equal',
          default_split_details: b.defaultSplitDetails || null,
          status: b.status || 'active',
          currency: b.currency
        };
      });

      // Filter out 'b-1' if it already exists in the database to prevent duplicate primary key error
      // Note: when table seeds a fresh household, fetchHouseholdData inserts a General Space with id: hId.
      // So if mappedBuckets includes a bucket with id: hId, we can insert or upsert it.
      // In Supabase we can use upsert to insert and update if it conflicts.
      const { error: bckErr } = await supabase.from('buckets').upsert(mappedBuckets);
      if (bckErr) {
        console.error("Migration buckets upsert failed:", bckErr);
        throw bckErr;
      }

      // 2.5. Accounts
      let accs: Account[] = [];
      if (savedAccounts) accs = JSON.parse(savedAccounts);

      const mappedAccs = accs.map(a => {
        const newId = generateUUID();
        accountIdMap[a.id] = newId;
        return {
          id: newId,
          household_id: hId,
          name: a.name,
          type: a.type,
          owner: a.owner,
          limit_amount: a.limit || null,
          color: a.color,
          icon: a.icon,
          status: a.status || 'active',
          default_for_payer: a.defaultForPayer || null
        };
      });

      const { error: accErr } = await supabase.from('accounts').insert(mappedAccs);
      if (accErr) {
        console.error("Migration accounts insert failed:", accErr);
        throw accErr;
      }

      // 3. Transactions
      if (savedExpenses) {
        const exps = JSON.parse(savedExpenses);
        if (exps.length > 0) {
          const mappedExps = exps.map((e: any) => {
            const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(e.id);
            const newId = isUuid ? e.id : generateUUID();
            
            const newCat = catIdMap[e.category] || e.category;
            const newBucket = bucketIdMap[e.bucketId] || (e.bucketId === 'b-1' ? hId : e.bucketId);
            const newAcc = e.accountId ? (accountIdMap[e.accountId] || e.accountId) : null;

            return {
              id: newId,
              household_id: hId,
              amount: e.amount,
              title: e.title,
              category: newCat,
              bucket_id: newBucket || null,
              date: e.date,
              notes: e.notes || null,
              receipt: e.receipt || null,
              paid_by: e.paidBy,
              ownership: e.ownership || 'ours',
              visibility: e.visibility || 'shared',
              split_method: e.splitMethod || 'equal',
              split_details: e.splitDetails || { A: e.amount * 0.5, B: e.amount * 0.5 },
              is_settlement: e.isSettlement || false,
              tags: e.tags || [],
              created_by: uId,
              account_id: newAcc,
              recurring_expense_id: (e.recurringExpenseId && isValidUUID(e.recurringExpenseId)) ? e.recurringExpenseId : null
            };
          });

          const { error: txErr } = await supabase.from('transactions').insert(mappedExps);
          if (txErr) {
            console.error("Migration transactions insert failed:", txErr);
            throw txErr;
          }
        }
      }

      // 4. Budgets
      let bdgs = INITIAL_BUDGETS;
      if (savedBudgets) bdgs = JSON.parse(savedBudgets);
      
      const mappedBudgets = bdgs.map(b => ({
        household_id: hId,
        category_id: catIdMap[b.category] || b.category,
        limit_amount: b.limit,
        end_month: b.endMonth || null,
        type: b.type || 'shared'
      }));

      const { error: bdgErr } = await supabase.from('budgets').insert(mappedBudgets);
      if (bdgErr) {
        console.error("Migration budgets insert failed:", bdgErr);
        throw bdgErr;
      }

      // 5. Savings Goals
      if (savedGoals) {
        const goals = JSON.parse(savedGoals);
        for (const g of goals) {
          const isGoalUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(g.id);
          const newGoalId = isGoalUuid ? g.id : generateUUID();
          goalIdMap[g.id] = newGoalId;

          const { error: goalErr } = await supabase.from('savings_goals').insert({
            id: newGoalId,
            household_id: hId,
            name: g.name,
            target_amount: g.targetAmount,
            current_amount: g.currentAmount,
            target_date: g.targetDate,
            description: g.description || '',
            type: g.type || 'shared'
          });
          if (goalErr) {
            console.error("Migration savings goal insert failed:", goalErr);
            throw goalErr;
          }

          if (g.contributions && g.contributions.length > 0) {
            const mappedContribs = g.contributions.map((c: any) => {
              const isContribUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(c.id);
              const newContribId = isContribUuid ? c.id : generateUUID();
              return {
                id: newContribId,
                goal_id: newGoalId,
                amount: c.amount,
                date: c.date,
                contributor: c.contributor
              };
            });

            const { error: contribErr } = await supabase.from('savings_contributions').insert(mappedContribs);
            if (contribErr) {
              console.error("Migration savings contributions insert failed:", contribErr);
              throw contribErr;
            }
          }
        }
      }

      // 6. Recurring Expenses
      let recs = INITIAL_RECURRING;
      if (savedRecurring) recs = JSON.parse(savedRecurring);

      const mappedRecs = recs.map(re => {
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(re.id);
        const newId = isUuid ? re.id : generateUUID();

        const newCat = catIdMap[re.category] || re.category;
        const newBucket = bucketIdMap[re.bucketId] || (re.bucketId === 'b-1' ? hId : re.bucketId);

        return {
          id: newId,
          household_id: hId,
          title: re.title,
          amount: re.amount,
          category_id: newCat || null,
          frequency: re.frequency,
          due_date_day: re.dueDateDay,
          paid_by: re.paidBy,
          ownership: re.ownership || 'ours',
          split_method: re.splitMethod || 'equal',
          split_details: re.splitDetails || null,
          bucket_id: newBucket || null,
          is_active: re.isActive !== undefined ? re.isActive : true,
          type: re.type || 'Recurring',
          paused_at: re.pausedAt || null,
          skipped_months: re.skippedMonths || [],
          status: re.status || 'active',
          tags: re.tags || []
        };
      });

      const { error: recErr } = await supabase.from('recurring_expenses').insert(mappedRecs);
      if (recErr) {
        console.error("Migration recurring expenses insert failed:", recErr);
        throw recErr;
      }

      // 7. Milestones
      let mls = INITIAL_MILESTONES;
      if (savedMilestones) mls = JSON.parse(savedMilestones);

      const mappedMilestones = mls.map(m => {
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(m.id);
        const newId = isUuid ? m.id : generateUUID();
        return {
          id: newId,
          household_id: hId,
          title: m.title,
          date: m.date,
          type: m.type,
          description: m.description || '',
          icon: m.icon
        };
      });

      const { error: milErr } = await supabase.from('milestones').insert(mappedMilestones);
      if (milErr) {
        console.error("Migration milestones insert failed:", milErr);
        throw milErr;
      }

    } catch (error: any) {
      console.error("Migration error inside importLocalDataFn:", error);
      alert("Local data migration encountered an error: " + (error.message || error));
    }
  };

  // ==========================================
  // SYNC AUTH AND SOCKET SUBSCRIPTIONS
  // ==========================================

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (!session) setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (!session) {
        setProfile(null);
        setLoading(false);
        ratesFetchedRef.current = false;
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const loadedUserIdRef = useRef<string | null>(null);
  const latestContextCallbacksRef = useRef<{
    hasProfile: boolean;
    reloadProfile: () => Promise<void>;
    fetchHouseholdData: (hId: string, membersList?: any[]) => Promise<void>;
    addExpense: (expense: Omit<Expense, 'id'>) => Promise<void>;
    addNotification: (
      title: string,
      message: string,
      type: AppNotification['type'],
      meta?: AppNotification['meta'],
      targetRecipient?: 'A' | 'B'
    ) => Promise<void>;
    logActivity: (
      action: ActivityLogEntry['action'],
      entityType: ActivityLogEntry['entityType'],
      entityId: string,
      description: string,
      amount?: number
    ) => Promise<void>;
    formatMoney: (amount: number, overridePrecision?: number, customSymbol?: string) => string;
  } | null>(null);

  useEffect(() => {
    if (session?.user?.id) {
      const isNewUser = loadedUserIdRef.current !== session.user.id;
      loadedUserIdRef.current = session.user.id;
      setIsLocalMode(false);
      setIsDemoMode(false);
      localStorage.removeItem('us_finance_is_demo_mode');
      localStorage.removeItem('us_finance_local_mode');

      const hasProfile = latestContextCallbacksRef.current?.hasProfile ?? false;
      const runReload = () => latestContextCallbacksRef.current?.reloadProfile() ?? Promise.resolve();
      if (isNewUser || !hasProfile) {
        setLoading(true);
        runReload().then(() => setLoading(false));
      } else {
        // Background silent refresh without triggering full-screen loading UI on app switch
        runReload();
      }
    } else {
      loadedUserIdRef.current = null;
      setProfile(null);
    }
  }, [session?.user?.id]);

  useEffect(() => {
    const hId = profile?.household_id;
    if (!hId) {
      autoPaidRef.current.clear();
      return;
    }
    autoPaidRef.current.clear(); // Clear cache when household changes

    const refreshHousehold = () => latestContextCallbacksRef.current?.fetchHouseholdData(hId);
    const refreshProfile = () => latestContextCallbacksRef.current?.reloadProfile();

    const channel = supabase
      .channel(`household-${hId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'households', filter: `id=eq.${hId}` }, refreshHousehold)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles', filter: `household_id=eq.${hId}` }, refreshProfile)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'categories', filter: `household_id=eq.${hId}` }, refreshHousehold)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'buckets', filter: `household_id=eq.${hId}` }, refreshHousehold)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'transactions', filter: `household_id=eq.${hId}` }, refreshHousehold)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'budgets', filter: `household_id=eq.${hId}` }, refreshHousehold)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'savings_goals', filter: `household_id=eq.${hId}` }, refreshHousehold)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'savings_contributions' }, refreshHousehold)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'recurring_expenses', filter: `household_id=eq.${hId}` }, refreshHousehold)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'milestones', filter: `household_id=eq.${hId}` }, refreshHousehold)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'activity_logs', filter: `household_id=eq.${hId}` }, refreshHousehold)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `household_id=eq.${hId}` }, refreshHousehold)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'accounts', filter: `household_id=eq.${hId}` }, refreshHousehold)
      .subscribe();

    let lastSyncAt = Date.now();
    const syncOnWake = () => {
      const now = Date.now();
      if (now - lastSyncAt < 1200) return;
      lastSyncAt = now;
      void refreshHousehold();
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncOnWake();
      }
    };

    const handleSwMessage = (event: MessageEvent) => {
      if (event.data?.type === 'honeyly-push-received' || event.data?.type === 'honeyly-redirect') {
        syncOnWake();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', syncOnWake);
    window.addEventListener('online', syncOnWake);
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleSwMessage);
    }

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', syncOnWake);
      window.removeEventListener('online', syncOnWake);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleSwMessage);
      }
      supabase.removeChannel(channel);
    };
  }, [profile?.household_id]);

  // ==========================================
  // PERSISTENCE EFFECT (FOR LOCAL STORAGE FALLBACK CACHE)
  // ==========================================

  useEffect(() => {
    localStorage.setItem('us_finance_user', currentUser);
  }, [currentUser]);

  useEffect(() => {
    localStorage.setItem('us_finance_household', JSON.stringify(household));
  }, [household]);

  useEffect(() => {
    localStorage.setItem('us_finance_partner_invited', JSON.stringify(partnerInvited));
  }, [partnerInvited]);

  useEffect(() => {
    localStorage.setItem('us_finance_expenses', JSON.stringify(expenses));
  }, [expenses]);

  useEffect(() => {
    localStorage.setItem('us_finance_buckets', JSON.stringify(buckets));
  }, [buckets]);

  useEffect(() => {
    localStorage.setItem('us_finance_accounts', JSON.stringify(accounts));
  }, [accounts]);

  useEffect(() => {
    localStorage.setItem('us_finance_categories', JSON.stringify(categories));
  }, [categories]);

  useEffect(() => {
    localStorage.setItem('us_finance_budgets', JSON.stringify(budgets));
  }, [budgets]);

  useEffect(() => {
    localStorage.setItem('us_finance_goals', JSON.stringify(savingsGoals));
  }, [savingsGoals]);

  useEffect(() => {
    localStorage.setItem('us_finance_milestones', JSON.stringify(milestones));
  }, [milestones]);

  useEffect(() => {
    localStorage.setItem('us_finance_recurring_expenses', JSON.stringify(recurringExpenses));
  }, [recurringExpenses]);

  useEffect(() => {
    localStorage.setItem('us_finance_activity_logs', JSON.stringify(activityLogs));
  }, [activityLogs]);

  useEffect(() => {
    localStorage.setItem('us_finance_notifications', JSON.stringify(notifications));
  }, [notifications]);

  // ==========================================
  // AUTO-PAY RECURRING
  // ==========================================

  useEffect(() => {
    if (!autoPayRecurring) return;
    if (loading) return;

    const now = new Date();
    const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const currentDay = now.getDate();
    const newExpensesToAdd: Expense[] = [];

    recurringExpenses.forEach((re, index) => {
      if (!re.isActive) return;
      if (!isRecurringVisibleToUser(re, currentUser)) return;
      if (autoPaidRef.current.has(re.id)) return; // Already processed in this session
      if (!isRecurringDueInMonth(re, currentMonthStr, expenses, now)) return;

      if (currentDay >= re.dueDateDay) {
        const isPaid = expenses.some(e => 
          (e.recurringExpenseId === re.id || (
            !e.recurringExpenseId && 
            (e.title.toLowerCase().includes(re.title.toLowerCase()) || re.title.toLowerCase().includes(e.title.toLowerCase()))
          )) && e.date.startsWith(currentMonthStr)
        ) || newExpensesToAdd.some(e =>
          (e.recurringExpenseId === re.id || (
            !e.recurringExpenseId &&
            (e.title.toLowerCase().includes(re.title.toLowerCase()) || re.title.toLowerCase().includes(e.title.toLowerCase()))
          )) && e.date.startsWith(currentMonthStr)
        );

        const isSkipped = re.skippedMonths?.includes(currentMonthStr);

        if (!isPaid && !isSkipped) {
          autoPaidRef.current.add(re.id); // Block duplicates immediately
          const isPersonal = isPersonalRecurring(re);
          let paidDate = '';
          if (recurringPaidDateType === 'due') {
            paidDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(re.dueDateDay).padStart(2, '0')}`;
          } else {
            paidDate = now.toISOString().split('T')[0];
          }

          newExpensesToAdd.push({
            id: 're-auto-' + Date.now() + '-' + index,
            amount: re.amount,
            title: re.title,
            category: re.category,
            date: paidDate,
            paidBy: re.paidBy,
            ownership: re.ownership,
            visibility: isPersonal ? 'private' : 'shared',
            splitMethod: re.splitMethod,
            splitDetails: re.splitDetails,
            bucketId: re.bucketId || 'b-1',
            tags: re.tags || [],
            isRecurring: true,
            recurringType: re.type || 'Recurring',
            idempotencyKey: `re-auto-${re.id}-${currentMonthStr}`,
            recurringExpenseId: re.id,
            icon: re.icon
          });
        }
      }
    });

    if (newExpensesToAdd.length > 0) {
      newExpensesToAdd.forEach(async (expense) => {
        const callbacks = latestContextCallbacksRef.current;
        if (!callbacks) return;
        await callbacks.addExpense(expense);
        const catName = categories.find(c => c.id === expense.category)?.name || 'expenses';

        if (expense.visibility === 'shared') {
          callbacks.logActivity('create', 'expense', expense.id, `Automatically paid recurring: ${expense.title}`, expense.amount);
          const senderName = currentUser === 'A' ? household.nameA : household.nameB;
          callbacks.addNotification(
            'Recurring Paid Automatically 🐝',
            `${senderName} automatically paid recurring item: ${expense.title} (${catName}) for ${callbacks.formatMoney(expense.amount)}.`,
            'expense',
            { expenseId: expense.id }
          );
        }
      });
    }
  }, [autoPayRecurring, recurringExpenses, expenses, recurringPaidDateType, currentUser, household, categories, loading]);

  // ==========================================
  // MUTATION METHOD IMPLEMENTATIONS (DB SCALED)
  // ==========================================

  const safeSupabaseCall = async <T,>(
    fn: () => PromiseLike<{ data: T | null; error: any }>,
    retries = 2,
    delayMs = 1000
  ): Promise<{ data: T | null; error: any }> => {
    let lastError: any = null;
    for (let i = 0; i <= retries; i++) {
      try {
        const res = await fn();
        if (!res.error) return res;
        lastError = res.error;
        // If it's a database constraint or client error (4xx), don't retry
        if (res.error.status && res.error.status >= 400 && res.error.status < 500) {
          return res;
        }
      } catch (err: any) {
        lastError = err;
      }
      if (i < retries) {
        await new Promise(resolve => setTimeout(resolve, delayMs * Math.pow(2, i)));
      }
    }
    return { data: null, error: lastError || { message: 'Unknown network error' } };
  };

  const logActivity = async (
    action: 'create' | 'update' | 'delete' | 'settings_change',
    entityType: 'expense' | 'recurring' | 'budget' | 'goal' | 'bucket' | 'household' | 'milestone',
    entityId: string,
    description: string,
    amount?: number
  ) => {
    if (profile?.household_id) {
      await supabase.from('activity_logs').insert({
        household_id: profile.household_id,
        user_id: currentUser,
        action,
        entity_type: entityType,
        entity_id: entityId,
        description,
        amount
      });
    } else {
      const newEntry: ActivityLogEntry = {
        id: 'log-' + Date.now() + '-' + Math.random().toString(36).substr(2, 5),
        userId: currentUser,
        action,
        entityType,
        entityId,
        description,
        amount,
        timestamp: new Date().toISOString()
      };
      setActivityLogs(prev => [newEntry, ...prev].slice(0, 500));
    }
  };

  const addNotification = async (
    title: string,
    message: string,
    type: AppNotification['type'],
    meta?: AppNotification['meta'],
    targetRecipient?: 'A' | 'B'
  ) => {
    const recipient = targetRecipient || (currentUser === 'A' ? 'B' : 'A');
    const sender = targetRecipient ? (targetRecipient === 'A' ? 'B' : 'A') : currentUser;

    if (profile?.household_id) {
      await supabase.from('notifications').insert({
        household_id: profile.household_id,
        recipient_id: recipient,
        sender_id: sender,
        title,
        message,
        type,
        meta
      });
    } else {
      const newNotif: AppNotification = {
        id: 'n-' + Date.now() + '-' + Math.random().toString(36).substr(2, 5),
        recipientId: recipient,
        senderId: sender,
        title,
        message,
        type,
        status: 'unread',
        timestamp: new Date().toISOString(),
        meta
      };
      setNotifications(prev => [newNotif, ...prev].slice(0, 200));
    }
  };

  const checkBudgetAlerts = (updatedExpenses: Expense[], categoryId: string, date: string, expenseId?: string) => {
    const currentMonth = date.substring(0, 7);
    const rootCatId = getRootCategoryId(categoryId, categories);
    const targetBudgetCatId =
      budgets.some(b => b.category === categoryId && b.type === 'shared' && (!b.endMonth || currentMonth <= b.endMonth))
        ? categoryId
        : rootCatId;
    const categoryBudget = budgets.find(b => b.category === targetBudgetCatId && b.type === 'shared' && (!b.endMonth || currentMonth <= b.endMonth));
    if (categoryBudget) {
      const spent = updatedExpenses
        .filter(e => isCategoryOrDescendant(e.category, targetBudgetCatId, categories) && e.date.startsWith(currentMonth) && e.visibility === 'shared')
        .reduce((sum, e) => sum + e.amount, 0);
      const limit = categoryBudget.limit;
      const percentage = (spent / limit) * 100;
      if (percentage >= 80) {
        const catName = categories.find(c => c.id === targetBudgetCatId)?.name || 'Category';
        addNotification(
          `Budget Alert: ${catName} ⚠️`,
          `Monthly spent has reached ${Math.round(percentage)}% of the limit (${formatMoney(spent)} / ${formatMoney(limit)}).`,
          'budget_alert',
          expenseId ? { expenseId } : undefined,
          'A'
        );
        addNotification(
          `Budget Alert: ${catName} ⚠️`,
          `Monthly spent has reached ${Math.round(percentage)}% of the limit (${formatMoney(spent)} / ${formatMoney(limit)}).`,
          'budget_alert',
          expenseId ? { expenseId } : undefined,
          'B'
        );
      }
    }
  };

  async function updateHousehold(updated: Partial<Household>) {
    const oldHousehold = householdRef.current || household;
    const next = { ...oldHousehold, ...updated };
    if ((next.incomeA === 0 || next.incomeB === 0) && next.mode === 'income-based') {
      next.mode = 'fully-shared';
    }
    householdRef.current = next;

    if (profile?.household_id) {
      const payload: any = {};
      if (updated.mode) payload.split_mode = updated.mode;
      if (updated.incomeA !== undefined) payload.income_a = updated.incomeA;
      if (updated.incomeB !== undefined) payload.income_b = updated.incomeB;
      if (updated.fixedA !== undefined) payload.fixed_a = updated.fixedA;
      if (updated.fixedB !== undefined) payload.fixed_b = updated.fixedB;
      if (updated.nameA) payload.name_a = updated.nameA;
      if (updated.nameB) payload.name_b = updated.nameB;
      if (updated.currency) payload.currency = updated.currency;
      if (updated.primaryCurrencyCode) payload.primary_currency_code = updated.primaryCurrencyCode;
      if (updated.exchangeRates) payload.exchange_rates = updated.exchangeRates;

      const { error: hhErr } = await supabase.from('households').update(payload).eq('id', profile.household_id);
      if (hhErr) {
        console.error("Error updating household settings:", hhErr);
        alert("Failed to update household settings: " + hhErr.message);
        return;
      }

      // Sync name changes to profiles table display_name
      if (updated.nameA || updated.nameB) {
        const { data: members, error: mErr } = await supabase
          .from('profiles')
          .select('*')
          .eq('household_id', profile.household_id);
        if (mErr) {
          console.error("Error fetching profiles to sync names:", mErr);
        } else if (members && members.length > 0) {
          const sorted = [...members].sort((x, y) => x.id.localeCompare(y.id));
          if (updated.nameA && sorted[0]) {
            const { error: nameAErr } = await supabase.from('profiles').update({ display_name: updated.nameA }).eq('id', sorted[0].id);
            if (nameAErr) console.error("Error updating profile name A:", nameAErr);
          }
          if (updated.nameB && sorted[1]) {
            const { error: nameBErr } = await supabase.from('profiles').update({ display_name: updated.nameB }).eq('id', sorted[1].id);
            if (nameBErr) console.error("Error updating profile name B:", nameBErr);
          }
        }
      }
    }
    setHousehold(next);

    const isChanged = 
      (updated.mode !== undefined && updated.mode !== oldHousehold.mode) ||
      (updated.currency !== undefined && updated.currency !== oldHousehold.currency) ||
      (updated.incomeA !== undefined && updated.incomeA !== oldHousehold.incomeA) ||
      (updated.incomeB !== undefined && updated.incomeB !== oldHousehold.incomeB) ||
      (updated.nameA !== undefined && updated.nameA !== oldHousehold.nameA) ||
      (updated.nameB !== undefined && updated.nameB !== oldHousehold.nameB) ||
      (updated.fixedA !== undefined && updated.fixedA !== oldHousehold.fixedA) ||
      (updated.fixedB !== undefined && updated.fixedB !== oldHousehold.fixedB);

    if (isChanged) {
      const changes: string[] = [];
      if (updated.mode && updated.mode !== oldHousehold.mode) changes.push(`sharing mode: ${oldHousehold.mode} ➔ ${updated.mode}`);
      if (updated.currency && updated.currency !== oldHousehold.currency) changes.push(`currency: "${oldHousehold.currency}" ➔ "${updated.currency}"`);
      if (updated.nameA && updated.nameA !== oldHousehold.nameA) changes.push(`Partner A name: "${oldHousehold.nameA}" ➔ "${updated.nameA}"`);
      if (updated.nameB && updated.nameB !== oldHousehold.nameB) changes.push(`Partner B name: "${oldHousehold.nameB}" ➔ "${updated.nameB}"`);
      if (updated.incomeA !== undefined && parseFloat(updated.incomeA as any) !== oldHousehold.incomeA) {
        changes.push(`Partner A income: ${oldHousehold.currency}${oldHousehold.incomeA.toLocaleString()} ➔ ${next.currency || oldHousehold.currency}${parseFloat(updated.incomeA as any).toLocaleString()}`);
      }
      if (updated.incomeB !== undefined && parseFloat(updated.incomeB as any) !== oldHousehold.incomeB) {
        changes.push(`Partner B income: ${oldHousehold.currency}${oldHousehold.incomeB.toLocaleString()} ➔ ${next.currency || oldHousehold.currency}${parseFloat(updated.incomeB as any).toLocaleString()}`);
      }

      let desc = 'Updated household settings';
      if (changes.length > 0) desc += ` (${changes.join(', ')})`;
      logActivity('settings_change', 'household', 'household-config', desc);
    }
  };

  const updateExchangeRate = async (targetCode: string, rate: number) => {
    const currentRates = householdRef.current?.exchangeRates || household.exchangeRates || {};
    const nextRates = { ...currentRates, [targetCode]: rate };
    await updateHousehold({ exchangeRates: nextRates });
  };

  const sortExpenses = (list: Expense[]): Expense[] => {
    return [...list].sort((a, b) => {
      const dateCompare = b.date.localeCompare(a.date);
      if (dateCompare !== 0) return dateCompare;
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });
  };

  const addExpense = async (expense: Omit<Expense, 'id'>) => {
    const newId = generateUUID();
    writeLocalStringEntry(ITEM_ICON_STORAGE_KEY, newId, expense.icon);
    const newExpense: Expense = {
      ...expense,
      id: newId,
      createdAt: new Date().toISOString()
    };
    const prevExpenses = expenses;

    if (profile?.household_id) {
      const nextExpenses = sortExpenses([newExpense, ...expenses]);
      setExpenses(nextExpenses);
      checkBudgetAlerts(nextExpenses, expense.category, expense.date, newId);

      (async () => {
        const { error } = await safeSupabaseCall(() =>
          supabase.from('transactions').insert({
            id: newId,
            household_id: profile.household_id,
            amount: expense.amount,
            title: expense.title,
            category: expense.category,
            bucket_id: expense.bucketId === 'b-1' ? profile.household_id : expense.bucketId,
            date: expense.date,
            notes: expense.notes,
            receipt: expense.receipt,
            paid_by: expense.paidBy,
            ownership: expense.ownership,
            visibility: expense.visibility,
            split_method: expense.splitMethod,
            split_details: expense.splitDetails,
            is_settlement: expense.isSettlement || false,
            is_recurring: expense.isRecurring || false,
            recurring_type: expense.recurringType || null,
            tags: expense.tags,
            created_by: session.user.id,
            account_id: expense.accountId,
            idempotency_key: expense.idempotencyKey || null,
            recurring_expense_id: (expense.recurringExpenseId && isValidUUID(expense.recurringExpenseId)) ? expense.recurringExpenseId : null,
            original_amount: expense.originalAmount || null,
            original_currency: expense.originalCurrency || null,
            exchange_rate: expense.exchangeRate || null,
            icon: expense.icon || null
          })
        );

        if (error) {
          if (error.code === '23505') {
            console.warn("Ignored duplicate transaction insert (Idempotency Key match).");
            await fetchHouseholdData(profile.household_id);
            return;
          }
          console.error("Error inserting transaction:", error);
          let msg = error.message;
          if (msg.includes("Load Failed") || msg.includes("Failed to fetch") || msg.toLowerCase().includes("load failed")) {
            msg += "\n\nTip: This error can occur due to cellular network glitches or browser ad-blockers/content blockers blocking requests to the 'transactions' endpoint. Try checking your connection or disabling blockers for Honeyly.";
          }
          alert("Failed to save transaction to cloud. Reverting changes. Error: " + msg);
          setExpenses(prevExpenses);
          return;
        }

        await fetchHouseholdData(profile.household_id);

        logActivity('create', 'expense', newId, `Logged expense: ${expense.title}`, expense.amount);

        const catName = categories.find(c => c.id === expense.category)?.name || 'expenses';

        if (expense.visibility === 'shared') {
          const senderName = currentUser === 'A' ? household.nameA : household.nameB;
          addNotification(
            `New Shared Expense 🛒`,
            `${senderName} logged ₹${expense.amount.toLocaleString()} for "${expense.title}" under ${catName}.`,
            'expense',
            { expenseId: newId }
          );
        }
      })();
    } else {
      const nextExpenses = sortExpenses([newExpense, ...expenses]);
      setExpenses(nextExpenses);
      checkBudgetAlerts(nextExpenses, expense.category, expense.date, newId);
      logActivity('create', 'expense', newId, `Logged expense: ${expense.title}`, expense.amount);

      const catName = categories.find(c => c.id === expense.category)?.name || 'expenses';

      if (expense.visibility === 'shared') {
        const senderName = currentUser === 'A' ? household.nameA : household.nameB;
        addNotification(
          `New Shared Expense 🛒`,
          `${senderName} logged ₹${expense.amount.toLocaleString()} for "${expense.title}" under ${catName}.`,
          'expense',
          { expenseId: newId }
        );
      }
    }
  };

  const editExpense = async (id: string, updated: Omit<Expense, 'id'>) => {
    writeLocalStringEntry(ITEM_ICON_STORAGE_KEY, id, updated.icon);
    const oldExpense = expenses.find(e => e.id === id);
    const prevExpenses = expenses;
    const updatedExpense: Expense = {
      ...updated,
      id,
      createdAt: oldExpense?.createdAt,
      isSettlement: updated.isSettlement !== undefined ? updated.isSettlement : (oldExpense?.isSettlement || false),
      isRecurring: updated.isRecurring !== undefined ? updated.isRecurring : oldExpense?.isRecurring,
      recurringType: updated.recurringType !== undefined ? updated.recurringType : oldExpense?.recurringType,
      recurringExpenseId: updated.recurringExpenseId !== undefined ? updated.recurringExpenseId : oldExpense?.recurringExpenseId
    };

    if (profile?.household_id) {
      const nextExpenses = sortExpenses(expenses.map(exp => exp.id === id ? updatedExpense : exp));
      setExpenses(nextExpenses);

      (async () => {
        const { error } = await safeSupabaseCall(() =>
          supabase.from('transactions').update({
            amount: updated.amount,
            title: updated.title,
            category: updated.category,
            bucket_id: updated.bucketId === 'b-1' ? profile.household_id : updated.bucketId,
            date: updated.date,
            notes: updated.notes || null,
            receipt: updated.receipt || null,
            paid_by: updated.paidBy,
            ownership: updated.ownership,
            visibility: updated.visibility,
            split_method: updated.splitMethod,
            split_details: updated.splitDetails,
            is_settlement: updatedExpense.isSettlement || false,
            is_recurring: updatedExpense.isRecurring || false,
            recurring_type: updatedExpense.recurringType || null,
            tags: updated.tags,
            account_id: updated.accountId,
            recurring_expense_id: (updatedExpense.recurringExpenseId && isValidUUID(updatedExpense.recurringExpenseId)) ? updatedExpense.recurringExpenseId : null,
            original_amount: updatedExpense.originalAmount || null,
            original_currency: updatedExpense.originalCurrency || null,
            exchange_rate: updatedExpense.exchangeRate || null,
            icon: updated.icon || null
          }).eq('id', id)
        );

        if (error) {
          console.error("Error updating transaction:", error);
          let msg = error.message;
          if (msg.includes("Load Failed") || msg.includes("Failed to fetch") || msg.toLowerCase().includes("load failed")) {
            msg += "\n\nTip: This error can occur due to cellular network glitches or browser ad-blockers/content blockers blocking requests to the 'transactions' endpoint. Try checking your connection or disabling blockers for Honeyly.";
          }
          alert("Failed to update transaction. Reverting changes. Error: " + msg);
          setExpenses(prevExpenses);
          return;
        }

        await fetchHouseholdData(profile.household_id);

        if (oldExpense) {
          const changes: string[] = [];
          if (oldExpense.title !== updated.title) changes.push(`title: "${oldExpense.title}" ➔ "${updated.title}"`);
          if (oldExpense.amount !== updated.amount) changes.push(`amount: ${household.currency}${oldExpense.amount.toLocaleString()} ➔ ${household.currency}${updated.amount.toLocaleString()}`);
          if (oldExpense.category !== updated.category) {
            const oldCatName = categories.find(c => c.id === oldExpense.category)?.name || oldExpense.category;
            const newCatName = categories.find(c => c.id === updated.category)?.name || updated.category;
            changes.push(`category: "${oldCatName}" ➔ "${newCatName}"`);
          }
          if (oldExpense.paidBy !== updated.paidBy) {
            const oldPayerName = oldExpense.paidBy === 'A' ? household.nameA : household.nameB;
            const newPayerName = updated.paidBy === 'A' ? household.nameA : household.nameB;
            changes.push(`paid by: ${oldPayerName} ➔ ${newPayerName}`);
          }
          if (oldExpense.bucketId !== updated.bucketId) {
            const oldBucket = buckets.find(b => b.id === oldExpense.bucketId)?.name || oldExpense.bucketId;
            const newBucket = buckets.find(b => b.id === updated.bucketId)?.name || updated.bucketId;
            changes.push(`${UI_TERMINOLOGY.bucketLower}: "${oldBucket}" ➔ "${newBucket}"`);
          }
          if (oldExpense.ownership !== updated.ownership) changes.push(`ownership: ${oldExpense.ownership} ➔ ${updated.ownership}`);
          if (oldExpense.visibility !== updated.visibility) changes.push(`visibility: ${oldExpense.visibility} ➔ ${updated.visibility}`);
          if (oldExpense.splitMethod !== updated.splitMethod) changes.push(`split method: ${oldExpense.splitMethod} ➔ ${updated.splitMethod}`);

          let desc = `Updated expense: ${updated.title}`;
          if (changes.length > 0) desc += ` (${changes.join(', ')})`;
          logActivity('update', 'expense', id, desc, updated.amount);

          if (updated.visibility === 'shared') {
            const senderName = currentUser === 'A' ? household.nameA : household.nameB;
            addNotification(
              `Expense Updated 📝`,
              `${senderName} updated details for "${updated.title}".`,
              'expense',
              { expenseId: id }
            );
          }
        }
      })();
    } else {
      const nextExpenses = sortExpenses(expenses.map(exp => exp.id === id ? updatedExpense : exp));
      setExpenses(nextExpenses);

      if (oldExpense) {
        const changes: string[] = [];
        if (oldExpense.title !== updated.title) changes.push(`title: "${oldExpense.title}" ➔ "${updated.title}"`);
        if (oldExpense.amount !== updated.amount) changes.push(`amount: ${household.currency}${oldExpense.amount.toLocaleString()} ➔ ${household.currency}${updated.amount.toLocaleString()}`);
        if (oldExpense.category !== updated.category) {
          const oldCatName = categories.find(c => c.id === oldExpense.category)?.name || oldExpense.category;
          const newCatName = categories.find(c => c.id === updated.category)?.name || updated.category;
          changes.push(`category: "${oldCatName}" ➔ "${newCatName}"`);
        }
        if (oldExpense.paidBy !== updated.paidBy) {
          const oldPayerName = oldExpense.paidBy === 'A' ? household.nameA : household.nameB;
          const newPayerName = updated.paidBy === 'A' ? household.nameA : household.nameB;
          changes.push(`paid by: ${oldPayerName} ➔ ${newPayerName}`);
        }
        if (oldExpense.bucketId !== updated.bucketId) {
          const oldBucket = buckets.find(b => b.id === oldExpense.bucketId)?.name || oldExpense.bucketId;
          const newBucket = buckets.find(b => b.id === updated.bucketId)?.name || updated.bucketId;
          changes.push(`${UI_TERMINOLOGY.bucketLower}: "${oldBucket}" ➔ "${newBucket}"`);
        }
        if (oldExpense.ownership !== updated.ownership) changes.push(`ownership: ${oldExpense.ownership} ➔ ${updated.ownership}`);
        if (oldExpense.visibility !== updated.visibility) changes.push(`visibility: ${oldExpense.visibility} ➔ ${updated.visibility}`);
        if (oldExpense.splitMethod !== updated.splitMethod) changes.push(`split method: ${oldExpense.splitMethod} ➔ ${updated.splitMethod}`);

        let desc = `Updated expense: ${updated.title}`;
        if (changes.length > 0) desc += ` (${changes.join(', ')})`;
        logActivity('update', 'expense', id, desc, updated.amount);

        if (updated.visibility === 'shared') {
          const senderName = currentUser === 'A' ? household.nameA : household.nameB;
          addNotification(
            `Expense Updated 📝`,
            `${senderName} updated details for "${updated.title}".`,
            'expense',
            { expenseId: id }
          );
        }
      }
    }
  };

  const deleteExpense = async (id: string) => {
    const oldExpense = expenses.find(e => e.id === id);
    const prevExpenses = expenses;

    if (profile?.household_id) {
      const nextExpenses = expenses.filter(e => e.id !== id);
      setExpenses(nextExpenses);

      (async () => {
        const { error } = await safeSupabaseCall(() =>
          supabase.from('transactions').delete().eq('id', id)
        );
        if (error) {
          console.error("Error deleting transaction:", error);
          let msg = error.message;
          if (msg.includes("Load Failed") || msg.includes("Failed to fetch") || msg.toLowerCase().includes("load failed")) {
            msg += "\n\nTip: This error can occur due to cellular network glitches or browser ad-blockers/content blockers blocking requests to the 'transactions' endpoint. Try checking your connection or disabling blockers for Honeyly.";
          }
          alert("Failed to delete transaction. Reverting changes. Error: " + msg);
          setExpenses(prevExpenses);
          return;
        }

        await fetchHouseholdData(profile.household_id);

        if (oldExpense) {
          logActivity('delete', 'expense', id, `Deleted expense: ${oldExpense.title}`, oldExpense.amount);
          if (oldExpense.visibility === 'shared') {
            const senderName = currentUser === 'A' ? household.nameA : household.nameB;
            addNotification(
              `Expense Deleted 🗑️`,
              `${senderName} deleted the shared expense "${oldExpense.title}".`,
              'expense'
            );
          }
        }
      })();
    } else {
      setExpenses(prev => prev.filter(e => e.id !== id));
      if (oldExpense) {
        logActivity('delete', 'expense', id, `Deleted expense: ${oldExpense.title}`, oldExpense.amount);
        if (oldExpense.visibility === 'shared') {
          const senderName = currentUser === 'A' ? household.nameA : household.nameB;
          addNotification(
            `Expense Deleted 🗑️`,
            `${senderName} deleted the shared expense "${oldExpense.title}".`,
            'expense'
          );
        }
      }
    }
  };

  const bulkEditExpenses = async (
    updates: { id: string; changes: Partial<Omit<Expense, 'id'>> }[],
    summaryDesc?: string
  ) => {
    if (updates.length === 0) return;
    const updateMap = new Map(updates.map(u => [u.id, u.changes]));

    setExpenses(prev =>
      sortExpenses(
        prev.map(exp => {
          const patch = updateMap.get(exp.id);
          return patch ? { ...exp, ...patch } : exp;
        })
      )
    );

    if (profile?.household_id) {
      const hId = profile.household_id;
      try {
        const results = await Promise.all(
          updates.map(({ id, changes }) => {
            const payload: Record<string, any> = {};
            if (changes.category !== undefined) payload.category = changes.category;
            if (changes.bucketId !== undefined) payload.bucket_id = changes.bucketId === 'b-1' ? hId : changes.bucketId;
            if (changes.ownership !== undefined) payload.ownership = changes.ownership;
            if (changes.visibility !== undefined) payload.visibility = changes.visibility;
            if (changes.splitMethod !== undefined) payload.split_method = changes.splitMethod;
            if (changes.splitDetails !== undefined) payload.split_details = changes.splitDetails;
            if (changes.paidBy !== undefined) payload.paid_by = changes.paidBy;
            if (changes.tags !== undefined) payload.tags = changes.tags;
            if (changes.accountId !== undefined) payload.account_id = changes.accountId || null;
            return safeSupabaseCall(() =>
              supabase.from('transactions').update(payload).eq('id', id)
            );
          })
        );
        const firstErr = results.find(r => r.error)?.error;
        if (firstErr) {
          console.error('Error bulk updating transactions:', firstErr);
          alert('Some transactions failed to update. Refreshing from server. Error: ' + firstErr.message);
        }
        await fetchHouseholdData(hId);
      } catch (err: any) {
        console.error('Bulk update error:', err);
        await fetchHouseholdData(hId);
      }
    }

    logActivity(
      'update',
      'expense',
      updates[0].id,
      summaryDesc || `Bulk updated ${updates.length} transaction${updates.length === 1 ? '' : 's'}`
    );
  };

  const bulkDeleteExpenses = async (ids: string[]) => {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    const removed = expenses.filter(e => idSet.has(e.id));

    setExpenses(prev => prev.filter(e => !idSet.has(e.id)));

    if (profile?.household_id) {
      const hId = profile.household_id;
      const { error } = await safeSupabaseCall(() =>
        supabase.from('transactions').delete().in('id', ids)
      );
      if (error) {
        console.error('Error bulk deleting transactions:', error);
        alert('Failed to delete selected transactions. Refreshing from server. Error: ' + error.message);
      }
      await fetchHouseholdData(hId);
    }

    if (removed.length > 0) {
      const totalAmt = removed.reduce((sum, e) => sum + e.amount, 0);
      logActivity(
        'delete',
        'expense',
        removed[0].id,
        `Bulk deleted ${removed.length} transaction${removed.length === 1 ? '' : 's'}`,
        totalAmt
      );
    }
  };

  const addCategory = async (category: { name: string; icon: string; color: string; parentId?: string }) => {
    const newId = generateUUID();
    if (profile?.household_id) {
      await supabase.from('categories').insert({
        id: newId,
        household_id: profile.household_id,
        name: category.name,
        icon: category.icon,
        color: category.color,
        is_archived: false,
        ...(category.parentId ? { parent_id: category.parentId } : {}),
      });
      await fetchHouseholdData(profile.household_id);
    } else {
      setCategories(prev => [...prev, { ...category, id: newId, isArchived: false }]);
    }
    logActivity('create', 'budget', newId, `Added category: ${category.name}`);
  };

  const editCategory = async (id: string, updated: Partial<Category>) => {
    if (profile?.household_id) {
      const payload: Record<string, unknown> = {};
      if (updated.name) payload.name = updated.name;
      if (updated.icon) payload.icon = updated.icon;
      if (updated.color) payload.color = updated.color;
      if ('parentId' in updated) payload.parent_id = updated.parentId || null;
      await supabase.from('categories').update(payload).eq('id', id);
      await fetchHouseholdData(profile.household_id);
    } else {
      setCategories(prev => prev.map(c => c.id === id ? { ...c, ...updated } : c));
    }
    logActivity('update', 'budget', id, `Updated category configurations`);
  };

  const toggleArchiveCategory = async (id: string) => {
    const cat = categories.find(c => c.id === id);
    if (!cat) return;
    const nextArchived = !cat.isArchived;

    if (profile?.household_id) {
      await supabase.from('categories').update({ is_archived: nextArchived }).eq('id', id);
      await fetchHouseholdData(profile.household_id);
    } else {
      setCategories(prev => prev.map(c => c.id === id ? { ...c, isArchived: nextArchived } : c));
    }
    logActivity(nextArchived ? 'delete' : 'create', 'budget', id, `${nextArchived ? 'Archived' : 'Restored'} category: ${cat.name}`);
  };

  const addBucket = async (bucket: Omit<Bucket, 'id'>) => {
    const newId = generateUUID();
    if (profile?.household_id) {
      await supabase.from('buckets').insert({
        id: newId,
        household_id: profile.household_id,
        name: bucket.name,
        description: bucket.description,
        color: bucket.color,
        icon: bucket.icon,
        type: bucket.type || 'shared',
        default_ownership: bucket.defaultOwnership,
        default_split_method: bucket.defaultSplitMethod,
        default_split_details: bucket.defaultSplitDetails,
        status: bucket.status,
        currency: bucket.currency,
        created_by: bucket.createdBy
      });
      await fetchHouseholdData(profile.household_id);
    } else {
      setBuckets(prev => [...prev, { ...bucket, id: newId }]);
    }
    logActivity('create', 'bucket', newId, `Created ${UI_TERMINOLOGY.bucketLower}: ${bucket.name}`);
  };

  const editBucket = async (id: string, updated: Omit<Bucket, 'id'>) => {
    const oldBucket = buckets.find(b => b.id === id);
    const dbId = id === 'b-1' ? profile.household_id : id;
    if (profile?.household_id) {
      await supabase.from('buckets').update({
        name: updated.name,
        description: updated.description,
        color: updated.color,
        icon: updated.icon,
        type: updated.type || 'shared',
        default_ownership: updated.defaultOwnership,
        default_split_method: updated.defaultSplitMethod,
        default_split_details: updated.defaultSplitDetails,
        status: updated.status,
        currency: updated.currency
      }).eq('id', dbId);
      await fetchHouseholdData(profile.household_id);
    } else {
      setBuckets(prev => prev.map(b => b.id === id ? { ...updated, id } : b));
    }

    if (oldBucket) {
      const changes: string[] = [];
      if (oldBucket.name !== updated.name) changes.push(`name: "${oldBucket.name}" ➔ "${updated.name}"`);
      if (oldBucket.description !== updated.description) changes.push('description updated');
      if (oldBucket.icon !== updated.icon) changes.push(`icon: ${oldBucket.icon} ➔ ${updated.icon}`);
      if (oldBucket.color !== updated.color) changes.push('color updated');
      if (oldBucket.status !== updated.status) changes.push(`status: ${oldBucket.status} ➔ ${updated.status}`);
      if (oldBucket.defaultOwnership !== updated.defaultOwnership) changes.push(`ownership: ${oldBucket.defaultOwnership} ➔ ${updated.defaultOwnership}`);
      if (oldBucket.defaultSplitMethod !== updated.defaultSplitMethod) changes.push(`split method: ${oldBucket.defaultSplitMethod} ➔ ${updated.defaultSplitMethod}`);

      let desc = `Updated ${UI_TERMINOLOGY.bucketLower}: ${updated.name}`;
      if (changes.length > 0) desc += ` (${changes.join(', ')})`;
      logActivity('update', 'bucket', id, desc);
    }
  };

  const deleteBucket = async (id: string, bypassGating = false) => {
    const oldBucket = buckets.find(b => b.id === id);
    if (!bypassGating && collaborativeGatingEnabled && oldBucket && oldBucket.type !== 'personal') {
      return new Promise<void>((resolve) => {
        setJointGatingConfig({
          type: 'delete',
          targetId: id,
          targetName: oldBucket.name,
          onApprove: async () => {
            setJointGatingConfig(null);
            await deleteBucket(id, true);
            resolve();
          },
          onCancel: () => {
            setJointGatingConfig(null);
            resolve();
          }
        });
      });
    }

    const dbId = id === 'b-1' ? profile.household_id : id;
    if (profile?.household_id) {
      await supabase.from('buckets').delete().eq('id', dbId);
      await fetchHouseholdData(profile.household_id);
    } else {
      setBuckets(prev => prev.filter(b => b.id !== id));
    }
    if (oldBucket) logActivity('delete', 'bucket', id, `Deleted ${UI_TERMINOLOGY.bucketLower}: ${oldBucket.name}`);
  };

  const toggleBucketStatus = async (id: string, bypassGating = false) => {
    const b = buckets.find(x => x.id === id);
    if (!b) return;
    const nextStatus = b.status === 'active' ? 'closed' : 'active';

    if (!bypassGating && collaborativeGatingEnabled && nextStatus === 'closed' && b.type !== 'personal') {
      return new Promise<void>((resolve) => {
        setJointGatingConfig({
          type: 'archive',
          targetId: id,
          targetName: b.name,
          onApprove: async () => {
            setJointGatingConfig(null);
            await toggleBucketStatus(id, true);
            resolve();
          },
          onCancel: () => {
            setJointGatingConfig(null);
            resolve();
          }
        });
      });
    }

    const dbId = id === 'b-1' ? profile.household_id : id;
    if (profile?.household_id) {
      await supabase.from('buckets').update({ status: nextStatus }).eq('id', dbId);
      await fetchHouseholdData(profile.household_id);
    } else {
      setBuckets(prev => prev.map(x => x.id === id ? { ...x, status: nextStatus } : x));
    }
    logActivity('update', 'bucket', id, `${nextStatus === 'active' ? 'Reopened' : 'Closed'} ${UI_TERMINOLOGY.bucketLower}: ${b.name}`);
  };

  const addAccount = async (account: Omit<Account, 'id'>) => {
    const newId = generateUUID();
    const newAccount = { ...account, id: newId };
    writeLocalStringEntry(ACCOUNT_LAST4_STORAGE_KEY, newId, account.last4);
    writeLocalStringEntry(ACCOUNT_NETWORK_STORAGE_KEY, newId, account.cardNetwork);
    
    if (profile?.household_id) {
      if (account.defaultForPayer) {
        await supabase
          .from('accounts')
          .update({ default_for_payer: null })
          .eq('household_id', profile.household_id)
          .eq('default_for_payer', account.defaultForPayer);
      }

      const payload: any = {
        id: newId,
        household_id: profile.household_id,
        name: account.name,
        type: account.type,
        owner: account.owner,
        limit_amount: account.limit,
        color: account.color,
        icon: account.icon,
        status: account.status,
        default_for_payer: account.defaultForPayer
      };
      if (account.rewardConfig !== undefined) {
        payload.reward_config = account.rewardConfig;
      }
      if (account.last4) {
        payload.last_4 = account.last4;
      }
      if (account.statementPdfPassword) {
        payload.statement_pdf_password = account.statementPdfPassword;
      }

      let { error } = await supabase.from('accounts').insert(payload);
      for (let attempt = 0; attempt < 2 && error; attempt++) {
        let stripped = false;
        if (error.message?.includes('reward_config') && 'reward_config' in payload) {
          delete payload.reward_config;
          stripped = true;
        }
        if (error.message?.includes('last_4') && 'last_4' in payload) {
          delete payload.last_4;
          stripped = true;
        }
        if (!stripped) break;
        const retry = await supabase.from('accounts').insert(payload);
        error = retry.error;
      }

      if (error) {
        console.error("Error adding account:", error);
        alert("Failed to save account to cloud: " + error.message);
        return;
      }
      setAccounts(prev => [...prev, newAccount]);
      await fetchHouseholdData(profile.household_id);
    } else {
      let updatedAccounts = [...accounts];
      if (account.defaultForPayer) {
        updatedAccounts = updatedAccounts.map(a => {
          if (a.defaultForPayer === account.defaultForPayer) {
            return { ...a, defaultForPayer: null };
          }
          return a;
        });
      }
      setAccounts([...updatedAccounts, newAccount]);
    }
    logActivity('create', 'household', newId, `Created payment account: ${account.name}`);
  };

  const editAccount = async (id: string, updated: Partial<Account>) => {
    if ('last4' in updated) {
      writeLocalStringEntry(ACCOUNT_LAST4_STORAGE_KEY, id, updated.last4 || undefined);
    }
    if ('cardNetwork' in updated) {
      writeLocalStringEntry(ACCOUNT_NETWORK_STORAGE_KEY, id, updated.cardNetwork || undefined);
    }
    if (profile?.household_id) {
      if (updated.defaultForPayer) {
        await supabase
          .from('accounts')
          .update({ default_for_payer: null })
          .eq('household_id', profile.household_id)
          .eq('default_for_payer', updated.defaultForPayer);
      }

      const payload: any = {};
      if (updated.name !== undefined) payload.name = updated.name;
      if (updated.type !== undefined) payload.type = updated.type;
      if (updated.owner !== undefined) payload.owner = updated.owner;
      if ('limit' in updated) payload.limit_amount = (updated.limit === undefined || updated.limit === null) ? null : updated.limit;
      if ('last4' in updated) payload.last_4 = updated.last4 || null;
      if (updated.color !== undefined) payload.color = updated.color;
      if (updated.icon !== undefined) payload.icon = updated.icon;
      if (updated.status !== undefined) payload.status = updated.status;
      if (updated.defaultForPayer !== undefined) payload.default_for_payer = updated.defaultForPayer;
      if (updated.rewardConfig !== undefined) payload.reward_config = updated.rewardConfig;
      if ('statementPdfPassword' in updated) payload.statement_pdf_password = updated.statementPdfPassword || null;

      let { error } = await supabase
        .from('accounts')
        .update(payload)
        .eq('id', id);

      for (let attempt = 0; attempt < 2 && error; attempt++) {
        let stripped = false;
        if (error.message?.includes('reward_config') && 'reward_config' in payload) {
          delete payload.reward_config;
          stripped = true;
        }
        if (error.message?.includes('last_4') && 'last_4' in payload) {
          delete payload.last_4;
          stripped = true;
        }
        if (!stripped) break;
        const retry = await supabase.from('accounts').update(payload).eq('id', id);
        error = retry.error;
      }

      if (error) {
        console.error("Error editing account:", error);
        alert("Failed to edit account on cloud: " + error.message);
        return;
      }
      setAccounts(prev => prev.map(a => a.id === id ? { ...a, ...updated } : a));
      await fetchHouseholdData(profile.household_id);
    } else {
      let updatedAccounts = [...accounts];
      if (updated.defaultForPayer) {
        updatedAccounts = updatedAccounts.map(a => {
          if (a.defaultForPayer === updated.defaultForPayer && a.id !== id) {
            return { ...a, defaultForPayer: null };
          }
          return a;
        });
      }
      setAccounts(updatedAccounts.map(a => a.id === id ? { ...a, ...updated } : a));
    }
    logActivity('update', 'household', id, `Updated payment account: ${updated.name || accounts.find(x => x.id === id)?.name}`);
  };

  const markStatementPaid = async (statementId: string) => {
    const stmt = cardStatements.find(s => s.id === statementId);
    if (!stmt) return;
    const paidAt = new Date().toISOString();
    setCardStatements(prev =>
      prev.map(s =>
        s.id === statementId
          ? { ...s, status: 'paid', paidAmount: s.totalDue, paidAt }
          : s
      )
    );
    if (profile?.household_id) {
      await supabase
        .from('card_statements')
        .update({
          status: 'paid',
          paid_amount: stmt.totalDue,
          paid_at: paidAt,
          updated_at: paidAt,
        })
        .eq('id', statementId);
    }
    const accName = accounts.find(a => a.id === stmt.accountId)?.name || 'Credit Card';
    logActivity('update', 'household', stmt.accountId, `Marked ${accName} (${stmt.statementMonth}) statement as paid`);
  };

  const updateCardStatementDetails = async (
    statementId: string,
    patch: Partial<Pick<CardStatement, 'statementDate' | 'dueDate' | 'totalDue' | 'minDue' | 'status' | 'rewardsCredited' | 'rewardsUnit'>>
  ) => {
    setCardStatements(prev =>
      prev.map(s => (s.id === statementId ? { ...s, ...patch } : s))
    );
    if (profile?.household_id) {
      const dbPatch: Record<string, any> = { updated_at: new Date().toISOString() };
      if (patch.statementDate !== undefined) dbPatch.statement_date = patch.statementDate || null;
      if (patch.dueDate !== undefined) dbPatch.due_date = patch.dueDate || null;
      if (patch.totalDue !== undefined) dbPatch.total_due = patch.totalDue;
      if (patch.minDue !== undefined) dbPatch.min_due = patch.minDue;
      if (patch.status !== undefined) dbPatch.status = patch.status;
      if (patch.rewardsCredited !== undefined) dbPatch.rewards_credited = patch.rewardsCredited;
      if (patch.rewardsUnit !== undefined) dbPatch.rewards_unit = patch.rewardsUnit || null;
      await supabase.from('card_statements').update(dbPatch).eq('id', statementId);
    }
  };

  const getStatementPdfBytes = async (pdfPath: string): Promise<ArrayBuffer | null> => {
    if (!pdfPath) return null;
    try {
      const { data, error } = await supabase.storage.from('statements').download(pdfPath);
      if (error || !data) {
        console.warn('Statement PDF download failed:', error?.message);
        return null;
      }
      return await data.arrayBuffer();
    } catch (err) {
      console.warn('Statement PDF download exception:', err);
      return null;
    }
  };

  const archiveAccount = async (id: string) => {
    const acc = accounts.find(a => a.id === id);
    if (!acc) return;
    const nextStatus = acc.status === 'active' ? 'archived' : 'active';
    
    if (profile?.household_id) {
      const { error } = await supabase
        .from('accounts')
        .update({ status: nextStatus })
        .eq('id', id);

      if (error) {
        console.error("Error archiving account:", error);
        alert("Failed to archive account on cloud: " + error.message);
        return;
      }
      await fetchHouseholdData(profile.household_id);
    } else {
      setAccounts(prev => prev.map(a => a.id === id ? { ...a, status: nextStatus } : a));
    }
    logActivity('update', 'household', id, `${nextStatus === 'archived' ? 'Archived' : 'Restored'} payment account: ${acc.name}`);
  };

  const updateBudget = async (category: string, limit: number, type: 'shared' | 'personal' = 'shared') => {
    const catName = categories.find(c => c.id === category)?.name || category;
    if (profile?.household_id) {
      const exists = budgets.some(b => b.category === category && b.type === type);
      if (exists) {
        await supabase.from('budgets').update({ limit_amount: limit, end_month: null }).eq('household_id', profile.household_id).eq('category_id', category).eq('type', type);
      } else {
        await supabase.from('budgets').insert({
          household_id: profile.household_id,
          category_id: category,
          limit_amount: limit,
          type: type
        });
      }
      await fetchHouseholdData(profile.household_id);
    } else {
      setBudgets(prev => {
        const exists = prev.some(b => b.category === category && b.type === type);
        if (exists) {
          return prev.map(b => (b.category === category && b.type === type) ? { ...b, limit, endMonth: undefined } : b);
        } else {
          return [...prev, { category, limit, type }];
        }
      });
    }
    logActivity('update', 'budget', category, `Updated ${type} budget for ${catName}`, limit);
  };

  const deleteBudget = async (category: string, currentMonth: string, type: 'shared' | 'personal' = 'shared') => {
    const catName = categories.find(c => c.id === category)?.name || category;
    const [year, month] = currentMonth.split('-').map(Number);
    let prevYear = year;
    let prevMonth = month - 1;
    if (prevMonth === 0) {
      prevMonth = 12;
      prevYear = year - 1;
    }
    const prevMonthStr = `${prevYear}-${prevMonth.toString().padStart(2, '0')}`;

    if (profile?.household_id) {
      await supabase.from('budgets').update({ end_month: prevMonthStr }).eq('household_id', profile.household_id).eq('category_id', category).eq('type', type);
      await fetchHouseholdData(profile.household_id);
    } else {
      setBudgets(prev => prev.map(b => (b.category === category && b.type === type) ? { ...b, endMonth: prevMonthStr } : b));
    }
    logActivity('delete', 'budget', category, `Deleted ${type} budget for ${catName}`);
  };

  const addSavingsGoal = async (goal: Omit<SavingsGoal, 'id' | 'contributions'>) => {
    const newId = generateUUID();
    if (profile?.household_id) {
      const { error } = await supabase.from('savings_goals').insert({
        id: newId,
        household_id: profile.household_id,
        name: goal.name,
        target_amount: goal.targetAmount,
        current_amount: goal.currentAmount,
        target_date: goal.targetDate,
        description: goal.description,
        type: goal.type || 'shared'
      });
      if (error) {
        console.error("Error inserting savings goal:", error);
        alert("Failed to add savings goal: " + error.message);
        return;
      }
      await fetchHouseholdData(profile.household_id);
    } else {
      setSavingsGoals(prev => [...prev, { ...goal, id: newId, contributions: [] }]);
    }

    logActivity('create', 'goal', newId, `Created savings goal: ${goal.name}`, goal.targetAmount);

    addMilestone({
      title: `New Savings Goal: ${goal.name}`,
      date: new Date().toISOString().split('T')[0],
      type: 'financial',
      description: `Began saving for "${goal.name}" with a target of ₹${goal.targetAmount.toLocaleString()}.`,
      icon: 'Compass'
    });
  };

  const contributeToGoal = async (goalId: string, amount: number, contributor: 'A' | 'B') => {
    const goal = savingsGoals.find(g => g.id === goalId);
    if (!goal) return;

    if (profile?.household_id) {
      const newContribId = generateUUID();
      const { error: contribErr } = await supabase.from('savings_contributions').insert({
        id: newContribId,
        goal_id: goalId,
        amount: amount,
        contributor: contributor
      });
      if (contribErr) {
        console.error("Error inserting savings contribution:", contribErr);
        alert("Failed to save contribution: " + contribErr.message);
        return;
      }

      const newTotal = goal.currentAmount + amount;
      const { error: updateErr } = await supabase.from('savings_goals').update({ current_amount: newTotal }).eq('id', goalId);
      if (updateErr) {
        console.error("Error updating savings goal total:", updateErr);
        alert("Failed to update goal total: " + updateErr.message);
        return;
      }

      await fetchHouseholdData(profile.household_id);

      const contributorName = contributor === 'A' ? household.nameA : household.nameB;
      logActivity('update', 'goal', goalId, `${contributorName} contributed ${formatMoney(amount, 0)} to goal: ${goal.name}`, amount);

      addNotification(
        `Goal Contribution 💰`,
        `${contributorName} contributed ${formatMoney(amount, 0)} to "${goal.name}".`,
        'savings',
        { goalId }
      );

      if (newTotal >= goal.targetAmount && goal.currentAmount < goal.targetAmount) {
        addMilestone({
          title: `Goal Achieved! 🎉`,
          date: new Date().toISOString().split('T')[0],
          type: 'life',
          description: `Reached 100% of the target for "${goal.name}" (${formatMoney(goal.targetAmount, 0)})!`,
          icon: 'Award'
        });

        addNotification(`Goal Achieved! 🎉`, `Congratulations! Reached 100% of the target for "${goal.name}" (${formatMoney(goal.targetAmount, 0)})!`, 'system', { goalId }, 'A');
        addNotification(`Goal Achieved! 🎉`, `Congratulations! Reached 100% of the target for "${goal.name}" (${formatMoney(goal.targetAmount, 0)})!`, 'system', { goalId }, 'B');
      }
    } else {
      setSavingsGoals(prev => prev.map(g => {
        if (g.id === goalId) {
          const newContrib = { id: 'c-' + Date.now(), amount, date: new Date().toISOString().split('T')[0], contributor };
          const updatedContributions = [...g.contributions, newContrib];
          const newTotal = g.currentAmount + amount;

          if (newTotal >= g.targetAmount && g.currentAmount < g.targetAmount) {
            setTimeout(() => {
              addMilestone({ title: `Goal Achieved! 🎉`, date: new Date().toISOString().split('T')[0], type: 'life', description: `Reached 100% of the target for "${g.name}" (₹${g.targetAmount.toLocaleString()})!`, icon: 'Award' });
              addNotification(`Goal Achieved! 🎉`, `Congratulations! Reached 100% of the target for "${g.name}" (₹${g.targetAmount.toLocaleString()})!`, 'system', { goalId }, 'A');
              addNotification(`Goal Achieved! 🎉`, `Congratulations! Reached 100% of the target for "${g.name}" (₹${g.targetAmount.toLocaleString()})!`, 'system', { goalId }, 'B');
            }, 100);
          }

          return { ...g, currentAmount: newTotal, contributions: updatedContributions };
        }
        return g;
      }));
    }
  };

  const deleteSavingsGoal = async (goalId: string) => {
    const goal = savingsGoals.find(g => g.id === goalId);
    if (!goal) return;

    if (profile?.household_id) {
      const { error: contribErr } = await supabase.from('savings_contributions').delete().eq('goal_id', goalId);
      if (contribErr) {
        console.error("Error deleting contributions:", contribErr);
        alert("Failed to delete contributions: " + contribErr.message);
        return;
      }

      const { error: goalErr } = await supabase.from('savings_goals').delete().eq('id', goalId);
      if (goalErr) {
        console.error("Error deleting savings goal:", goalErr);
        alert("Failed to delete savings goal: " + goalErr.message);
        return;
      }
      await fetchHouseholdData(profile.household_id);
    } else {
      setSavingsGoals(prev => prev.filter(g => g.id !== goalId));
    }

    logActivity('delete', 'goal', goalId, `Deleted savings goal: ${goal.name}`, goal.targetAmount);
  };

  const addMilestone = async (milestone: Omit<Milestone, 'id'>) => {
    const newId = generateUUID();
    if (profile?.household_id) {
      const { error } = await supabase.from('milestones').insert({
        id: newId,
        household_id: profile.household_id,
        title: milestone.title,
        date: milestone.date,
        type: milestone.type,
        description: milestone.description,
        icon: milestone.icon
      });
      if (error) {
        console.error("Error inserting milestone:", error);
        alert("Failed to add milestone: " + error.message);
        return;
      }
      await fetchHouseholdData(profile.household_id);
    } else {
      setMilestones(prev => [...prev, { ...milestone, id: newId }]);
    }
    logActivity('create', 'milestone', newId, `Added journey milestone: ${milestone.title}`);
  };

  const deleteMilestone = async (id: string) => {
    const oldM = milestones.find(m => m.id === id);
    if (profile?.household_id) {
      const { error } = await supabase.from('milestones').delete().eq('id', id);
      if (error) {
        console.error("Error deleting milestone:", error);
        alert("Failed to delete milestone: " + error.message);
        return;
      }
      await fetchHouseholdData(profile.household_id);
    } else {
      setMilestones(prev => prev.filter(m => m.id !== id));
    }
    if (oldM) logActivity('delete', 'milestone', id, `Deleted milestone: ${oldM.title}`);
  };

  const addRecurringExpense = async (expense: Omit<RecurringExpense, 'id' | 'isActive'>) => {
    const newId = generateUUID();
    writeLocalStringEntry(ITEM_ICON_STORAGE_KEY, newId, expense.icon);
    writeLocalStringEntry(RECURRING_DATES_STORAGE_KEY, newId, expense.dueDate);
    if (profile?.household_id) {
      const { error } = await safeSupabaseCall(() =>
        supabase.from('recurring_expenses').insert({
          id: newId,
          household_id: profile.household_id,
          title: expense.title,
          amount: expense.amount,
          category_id: expense.category,
          frequency: expense.frequency,
          due_date_day: expense.dueDateDay,
          due_date: expense.dueDate || null,
          paid_by: expense.paidBy,
          ownership: expense.ownership,
          split_method: expense.splitMethod,
          split_details: expense.splitDetails,
          bucket_id: expense.bucketId === 'b-1' ? profile.household_id : expense.bucketId,
          is_active: true,
          type: expense.type,
          skipped_months: [],
          status: 'active',
          account_id: expense.accountId || null,
          icon: expense.icon || null
        })
      );
      if (error) {
        console.error("Error inserting recurring expense:", error);
        let msg = error.message;
        if (msg.includes("Load Failed") || msg.includes("Failed to fetch") || msg.toLowerCase().includes("load failed")) {
          msg += "\n\nTip: This error can occur due to cellular network glitches or browser ad-blockers/content blockers (like Safari Content Blockers or AdGuard) blocking requests to the 'recurring_expenses' table. Try disabling blockers for Honeyly or checking your connection.";
        }
        alert("Failed to add recurring plan: " + msg);
        return;
      }
      await fetchHouseholdData(profile.household_id);
    } else {
      setRecurringExpenses(prev => [...prev, { ...expense, id: newId, isActive: true, skippedMonths: [] }]);
    }
    if (!isPersonalRecurring(expense)) {
      logActivity('create', 'recurring', newId, `Created recurring plan: ${expense.title}`, expense.amount);
    }
  };

  const deleteRecurringExpense = async (id: string) => {
    const oldRE = recurringExpenses.find(r => r.id === id);
    if (profile?.household_id) {
      const { error } = await safeSupabaseCall(() =>
        supabase.from('recurring_expenses').delete().eq('id', id)
      );
      if (error) {
        console.error("Error deleting recurring expense:", error);
        alert("Failed to delete recurring plan: " + error.message);
        return;
      }
      await fetchHouseholdData(profile.household_id);
    } else {
      setRecurringExpenses(prev => prev.filter(re => re.id !== id));
    }
    if (oldRE && !isPersonalRecurring(oldRE)) {
      logActivity('delete', 'recurring', id, `Deleted recurring plan: ${oldRE.title}`, oldRE.amount);
    }
  };

  const editRecurringExpense = async (id: string, updated: Partial<Omit<RecurringExpense, 'id'>>) => {
    if ('icon' in updated) {
      writeLocalStringEntry(ITEM_ICON_STORAGE_KEY, id, updated.icon);
    }
    if ('dueDate' in updated) {
      writeLocalStringEntry(RECURRING_DATES_STORAGE_KEY, id, updated.dueDate);
    }
    const oldRE = recurringExpenses.find(r => r.id === id);
    if (profile?.household_id) {
      const payload: any = {};
      if (updated.title) payload.title = updated.title;
      if (updated.amount !== undefined) payload.amount = updated.amount;
      if (updated.category) payload.category_id = updated.category;
      if (updated.frequency) payload.frequency = updated.frequency;
      if (updated.dueDateDay !== undefined) payload.due_date_day = updated.dueDateDay;
      if ('dueDate' in updated) payload.due_date = updated.dueDate || null;
      if ('icon' in updated) payload.icon = updated.icon || null;
      if (updated.paidBy) payload.paid_by = updated.paidBy;
      if (updated.ownership) payload.ownership = updated.ownership;
      if (updated.splitMethod) payload.split_method = updated.splitMethod;
      if (updated.splitDetails) payload.split_details = updated.splitDetails;
      if (updated.bucketId) payload.bucket_id = updated.bucketId === 'b-1' ? profile.household_id : updated.bucketId;
      if (updated.isActive !== undefined) payload.is_active = updated.isActive;
      if (updated.status) payload.status = updated.status;
      if (updated.pausedAt) payload.paused_at = updated.pausedAt;
      if (updated.type) payload.type = updated.type;
      if (updated.accountId !== undefined) payload.account_id = updated.accountId || null;

      const { error } = await safeSupabaseCall(() =>
        supabase.from('recurring_expenses').update(payload).eq('id', id)
      );
      if (error) {
        console.error("Error updating recurring expense:", error);
        alert("Failed to update recurring plan: " + error.message);
        return;
      }
      await fetchHouseholdData(profile.household_id);
    } else {
      setRecurringExpenses(prev => prev.map(re => re.id === id ? { ...re, ...updated } : re));
    }

    if (oldRE && !isPersonalRecurring({ ownership: updated.ownership || oldRE.ownership })) {
      const changes: string[] = [];
      if (updated.title && updated.title !== oldRE.title) changes.push(`title: "${oldRE.title}" ➔ "${updated.title}"`);
      if (updated.amount && updated.amount !== oldRE.amount) changes.push(`amount: ${household.currency}${oldRE.amount.toLocaleString()} ➔ ${household.currency}${updated.amount.toLocaleString()}`);
      if (updated.frequency && updated.frequency !== oldRE.frequency) changes.push(`frequency: ${oldRE.frequency} ➔ ${updated.frequency}`);
      if (updated.dueDateDay !== undefined && updated.dueDateDay !== oldRE.dueDateDay) changes.push(`due date day: ${oldRE.dueDateDay} ➔ ${updated.dueDateDay}`);
      if (updated.paidBy && updated.paidBy !== oldRE.paidBy) {
        const oldPayerName = oldRE.paidBy === 'A' ? household.nameA : household.nameB;
        const newPayerName = updated.paidBy === 'A' ? household.nameA : household.nameB;
        changes.push(`paid by: ${oldPayerName} ➔ ${newPayerName}`);
      }
      if (updated.status && updated.status !== oldRE.status) changes.push(`status: ${oldRE.status} ➔ ${updated.status}`);
      if (updated.isActive !== undefined && updated.isActive !== oldRE.isActive) changes.push(`active: ${oldRE.isActive ? 'yes' : 'no'} ➔ ${updated.isActive ? 'yes' : 'no'}`);
      if (updated.type && updated.type !== oldRE.type) changes.push(`type: "${oldRE.type}" ➔ "${updated.type}"`);

      let desc = `Updated recurring plan: ${updated.title || oldRE.title}`;
      if (changes.length > 0) desc += ` (${changes.join(', ')})`;
      logActivity('update', 'recurring', id, desc, updated.amount || oldRE.amount);
    }
  };

  const skipRecurringExpenseForMonth = async (id: string, month: string) => {
    const re = recurringExpenses.find(r => r.id === id);
    if (!re) return;
    const skipped = re.skippedMonths || [];
    if (!skipped.includes(month)) {
      const nextSkipped = [...skipped, month];
      if (profile?.household_id) {
        const { error } = await safeSupabaseCall(() =>
          supabase.from('recurring_expenses').update({ skipped_months: nextSkipped }).eq('id', id)
        );
        if (error) {
          console.error("Error skipping recurring expense:", error);
          alert("Failed to skip recurring expense: " + error.message);
          return;
        }
        await fetchHouseholdData(profile.household_id);
      } else {
        setRecurringExpenses(prev => prev.map(x => x.id === id ? { ...x, skippedMonths: nextSkipped } : x));
      }
    }
  };

  const unskipRecurringExpenseForMonth = async (id: string, month: string) => {
    const re = recurringExpenses.find(r => r.id === id);
    if (!re) return;
    const skipped = re.skippedMonths || [];
    if (skipped.includes(month)) {
      const nextSkipped = skipped.filter(m => m !== month);
      if (profile?.household_id) {
        const { error } = await safeSupabaseCall(() =>
          supabase.from('recurring_expenses').update({ skipped_months: nextSkipped }).eq('id', id)
        );
        if (error) {
          console.error("Error unskipping recurring expense:", error);
          alert("Failed to unskip recurring expense: " + error.message);
          return;
        }
        await fetchHouseholdData(profile.household_id);
      } else {
        setRecurringExpenses(prev => prev.map(x => x.id === id ? { ...x, skippedMonths: nextSkipped } : x));
      }
    }
  };

  const logRecurringExpense = (recurringId: string, customDate?: string) => {
    const re = recurringExpenses.find(item => item.id === recurringId);
    if (!re) return;
    addExpense({
      amount: re.amount,
      title: re.title,
      category: re.category,
      date: customDate || new Date().toISOString().split('T')[0],
      paidBy: re.paidBy,
      ownership: re.ownership,
      visibility: isPersonalRecurring(re) ? 'private' : 'shared',
      splitMethod: re.splitMethod,
      splitDetails: re.splitDetails,
      bucketId: re.bucketId || 'b-1',
      accountId: re.accountId,
      tags: re.tags,
      isRecurring: true,
      recurringType: re.type || 'Recurring',
      icon: re.icon
    });
  };

  const markNotificationAsRead = async (id: string) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, status: 'read' } : n));
    if (profile?.household_id) {
      const { error } = await supabase.from('notifications').update({ status: 'read' }).eq('id', id);
      if (error) console.error('Error marking notification as read:', error);
    }
  };

  const markAllNotificationsAsRead = async () => {
    setNotifications(prev => prev.map(n => n.recipientId === currentUser ? { ...n, status: 'read' } : n));
    if (profile?.household_id) {
      const { error } = await supabase
        .from('notifications')
        .update({ status: 'read' })
        .eq('household_id', profile.household_id)
        .eq('recipient_id', currentUser);
      if (error) {
        console.error("Error marking notifications as read:", error);
      }
    }
  };

  const clearAllNotifications = async () => {
    setNotifications(prev => prev.filter(n => n.recipientId !== currentUser));
    if (profile?.household_id) {
      const { error } = await supabase
        .from('notifications')
        .delete()
        .eq('household_id', profile.household_id)
        .eq('recipient_id', currentUser);
      if (error) {
        console.error("Error deleting notifications:", error);
      }
    }
  };

  const deleteNotification = async (id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
    if (profile?.household_id) {
      const { error } = await safeSupabaseCall(() =>
        supabase.from('notifications').delete().eq('id', id)
      );
      if (error) {
        console.error("Error deleting notification:", error);
      }
    }
  };

  const resetData = async () => {
    if (!isLocalMode && profile?.household_id) {
      const hId = profile.household_id;

      // 1. Delete savings_contributions first (by querying savings_goals.id first)
      const { data: goals, error: fetchGoalsErr } = await supabase
        .from('savings_goals')
        .select('id')
        .eq('household_id', hId);
      
      if (fetchGoalsErr) {
        console.error("Error fetching savings goals for reset:", fetchGoalsErr);
      }

      if (goals && goals.length > 0) {
        const goalIds = goals.map(g => g.id);
        const { error: contribErr } = await supabase
          .from('savings_contributions')
          .delete()
          .in('goal_id', goalIds);
        if (contribErr) {
          console.error("Error deleting savings contributions for reset:", contribErr);
        }
      }

      // 2. Delete all other household-specific data
      const tablesToDelete = [
        'transactions',
        'budgets',
        'savings_goals',
        'recurring_expenses',
        'milestones',
        'activity_logs',
        'notifications',
        'accounts',
        'buckets',
        'categories'
      ];

      for (const table of tablesToDelete) {
        const { error } = await supabase
          .from(table)
          .delete()
          .eq('household_id', hId);
        if (error) {
          console.error(`Error deleting from table ${table} for reset:`, error);
        }
      }

      // 3. Reset the household config settings
      const isSolo = profile?.status === 'solo';
      const { error: hhErr } = await supabase
        .from('households')
        .update({
          split_mode: 'fully-shared',
          income_a: 0,
          income_b: 0,
          fixed_a: 0,
          fixed_b: 0,
          name_a: isSolo ? (profile?.display_name || 'You') : 'Partner A',
          name_b: 'Partner B',
          currency: isSolo ? '₹' : '$',
          primary_currency_code: isSolo ? 'INR' : 'USD',
          exchange_rates: INITIAL_HOUSEHOLD.exchangeRates
        })
        .eq('id', hId);

      if (hhErr) {
        console.error("Error resetting household settings in DB:", hhErr);
      }

      // 4. Update the display names in profiles table
      const { data: members, error: mErr } = await supabase
        .from('profiles')
        .select('*')
        .eq('household_id', hId);
      
      if (mErr) {
        console.error("Error fetching profiles for name reset:", mErr);
      } else if (members && members.length > 0) {
        const sorted = [...members].sort((x, y) => x.id.localeCompare(y.id));
        if (sorted[0]) {
          const { error: nameAErr } = await supabase.from('profiles').update({ display_name: 'Partner A' }).eq('id', sorted[0].id);
          if (nameAErr) console.error("Error resetting profile name A in DB:", nameAErr);
        }
        if (sorted[1]) {
          const { error: nameBErr } = await supabase.from('profiles').update({ display_name: 'Partner B' }).eq('id', sorted[1].id);
          if (nameBErr) console.error("Error resetting profile name B in DB:", nameBErr);
        }
      }

      // 5. Re-seed default categories, spaces, and accounts, and load/refresh household data
      await fetchHouseholdData(hId, members || undefined);
    } else {
      clearAllLocalData();
    }
  };

  const uploadReceipt = async (file: File): Promise<string> => {
    if (!profile?.household_id) throw new Error("No active household session");
    const hId = profile.household_id;
    const fileExt = file.name.split('.').pop() || 'jpg';
    const fileName = `${hId}/${generateUUID()}.${fileExt}`;

    // Upload to 'receipts' bucket in Supabase Storage
    const { error } = await supabase.storage
      .from('receipts')
      .upload(fileName, file, {
        cacheControl: '3600',
        upsert: true
      });

    if (error) {
      const errMsg = error.message ? error.message.toLowerCase() : '';
      const isBucketNotFound = errMsg.includes('bucket_not_found') || 
                               errMsg.includes('does not exist') || 
                               errMsg.includes('bucket not found') || 
                               (error as any).statusCode === '404' || 
                               (error as any).status === 404;
      if (isBucketNotFound) {
        // Try creating public 'receipts' bucket dynamically
        const { error: bucketErr } = await supabase.storage.createBucket('receipts', {
          public: true
        });
        if (bucketErr) {
          throw new Error(`Failed to create receipts bucket: ${bucketErr.message}`);
        }
        // Retry file upload
        const { error: retryErr } = await supabase.storage
          .from('receipts')
          .upload(fileName, file, {
            cacheControl: '3600',
            upsert: true
          });
        if (retryErr) throw retryErr;
      } else {
        throw error;
      }
    }

    const { data: urlData } = supabase.storage.from('receipts').getPublicUrl(fileName);
    if (!urlData || !urlData.publicUrl) {
      throw new Error("Failed to get public URL of the uploaded receipt");
    }
    return urlData.publicUrl;
  };

  const deduplicateCloudData = async (): Promise<number> => {
    if (!profile?.household_id) return 0;
    const hId = profile.household_id;

    // 1. Fetch ALL transactions from database directly
    const { data: dbTransactions, error: txError } = await supabase
      .from('transactions')
      .select('*')
      .eq('household_id', hId);
      
    if (txError) throw txError;
    if (!dbTransactions) return 0;

    // Group transactions by key: amount_title_date_paidBy (lenient & type-safe)
    const txGroups: { [key: string]: any[] } = {};
    dbTransactions.forEach(t => {
      const amtNormalized = parseFloat(t.amount);
      const titleNormalized = String(t.title || '').trim().toLowerCase();
      const dateNormalized = String(t.date || '').split('T')[0];
      const paidByNormalized = String(t.paid_by || '').trim().toLowerCase();
      
      const key = `${amtNormalized}_${titleNormalized}_${dateNormalized}_${paidByNormalized}`;
      
      if (!txGroups[key]) {
        txGroups[key] = [];
      }
      txGroups[key].push(t);
    });

    console.log("[Deduplication] Fetched raw transactions:", dbTransactions.length);
    console.log("[Deduplication] Transaction group keys:", Object.keys(txGroups));

    const txIdsToDelete: string[] = [];
    Object.keys(txGroups).forEach(key => {
      const group = txGroups[key];
      if (group.length > 1) {
        // Sort by created_at ascending, keep the first one (index 0)
        group.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
        for (let i = 1; i < group.length; i++) {
          txIdsToDelete.push(group[i].id);
        }
      }
    });

    // 2. Fetch ALL milestones
    const { data: dbMilestones, error: msError } = await supabase
      .from('milestones')
      .select('*')
      .eq('household_id', hId);
      
    const msIdsToDelete: string[] = [];
    if (!msError && dbMilestones) {
      const msGroups: { [key: string]: any[] } = {};
      dbMilestones.forEach(m => {
        const titleNormalized = String(m.title || '').trim().toLowerCase();
        const dateNormalized = String(m.date || '').split('T')[0];
        const typeNormalized = String(m.type || '').trim().toLowerCase();
        const key = `${titleNormalized}_${dateNormalized}_${typeNormalized}`;
        if (!msGroups[key]) {
          msGroups[key] = [];
        }
        msGroups[key].push(m);
      });
      Object.keys(msGroups).forEach(key => {
        const group = msGroups[key];
        if (group.length > 1) {
          group.sort((a, b) => a.id.localeCompare(b.id));
          for (let i = 1; i < group.length; i++) {
            msIdsToDelete.push(group[i].id);
          }
        }
      });
    }

    // 3. Fetch ALL notifications
    const { data: dbNotifs, error: notifError } = await supabase
      .from('notifications')
      .select('*')
      .eq('household_id', hId);

    const notifIdsToDelete: string[] = [];
    if (!notifError && dbNotifs) {
      const notifGroups: { [key: string]: any[] } = {};
      dbNotifs.forEach(n => {
        const titleNormalized = String(n.title || '').trim().toLowerCase();
        const msgNormalized = String(n.message || '').trim().toLowerCase();
        const key = `${titleNormalized}_${msgNormalized}`;
        if (!notifGroups[key]) {
          notifGroups[key] = [];
        }
        notifGroups[key].push(n);
      });
      Object.keys(notifGroups).forEach(key => {
        const group = notifGroups[key];
        if (group.length > 1) {
          group.sort((a, b) => a.id.localeCompare(b.id));
          for (let i = 1; i < group.length; i++) {
            notifIdsToDelete.push(group[i].id);
          }
        }
      });
    }

    let deletedCount = 0;

    if (txIdsToDelete.length > 0) {
      const { error: delTxError } = await supabase
        .from('transactions')
        .delete()
        .in('id', txIdsToDelete);
      if (delTxError) console.error("Error deleting duplicate transactions:", delTxError);
      else deletedCount += txIdsToDelete.length;
    }

    if (msIdsToDelete.length > 0) {
      const { error: delMsError } = await supabase
        .from('milestones')
        .delete()
        .in('id', msIdsToDelete);
      if (delMsError) console.error("Error deleting duplicate milestones:", delMsError);
      else deletedCount += msIdsToDelete.length;
    }

    if (notifIdsToDelete.length > 0) {
      const { error: delNotifError } = await supabase
        .from('notifications')
        .delete()
        .in('id', notifIdsToDelete);
      if (delNotifError) console.error("Error deleting duplicate notifications:", delNotifError);
      else deletedCount += notifIdsToDelete.length;
    }

    await fetchHouseholdData(hId);
    return deletedCount;
  };

  const loadDemoData = () => {
    localStorage.setItem('us_finance_expenses', JSON.stringify(INITIAL_EXPENSES));
    localStorage.setItem('us_finance_buckets', JSON.stringify(INITIAL_BUCKETS));
    localStorage.setItem('us_finance_budgets', JSON.stringify(INITIAL_BUDGETS));
    localStorage.setItem('us_finance_goals', JSON.stringify(INITIAL_GOALS));
    localStorage.setItem('us_finance_milestones', JSON.stringify(INITIAL_MILESTONES));
    localStorage.setItem('us_finance_categories', JSON.stringify(INITIAL_CATEGORIES));
    localStorage.setItem('us_finance_recurring_expenses', JSON.stringify(INITIAL_RECURRING));
    localStorage.setItem('us_finance_activity_logs', JSON.stringify(INITIAL_LOGS));
    localStorage.setItem('us_finance_notifications', JSON.stringify(INITIAL_NOTIFICATIONS));
    localStorage.setItem('us_finance_accounts', JSON.stringify(INITIAL_ACCOUNTS));
    localStorage.setItem('us_finance_is_demo_mode', 'true');

    const demoHousehold = {
      ...INITIAL_HOUSEHOLD,
      nameA: 'Partner A',
      nameB: 'Partner B',
      incomeA: 75000,
      incomeB: 50000,
      mode: 'fully-shared' as const
    };
    localStorage.setItem('us_finance_household', JSON.stringify(demoHousehold));
    localStorage.setItem('us_finance_partner_invited', 'true');

    setExpenses(INITIAL_EXPENSES);
    setBuckets(INITIAL_BUCKETS);
    setBudgets(INITIAL_BUDGETS);
    setSavingsGoals(INITIAL_GOALS);
    setMilestones(INITIAL_MILESTONES);
    setCategories(INITIAL_CATEGORIES);
    setRecurringExpenses(INITIAL_RECURRING);
    setActivityLogs(INITIAL_LOGS);
    setNotifications(INITIAL_NOTIFICATIONS);
    setAccounts(INITIAL_ACCOUNTS);
    householdRef.current = demoHousehold;
    setHousehold(demoHousehold);
    setPartnerInvited(true);
    setIsDemoMode(true);
  };

  const clearAllLocalData = () => {
    localStorage.removeItem('us_finance_expenses');
    localStorage.removeItem('us_finance_buckets');
    localStorage.removeItem('us_finance_budgets');
    localStorage.removeItem('us_finance_goals');
    localStorage.removeItem('us_finance_milestones');
    localStorage.removeItem('us_finance_categories');
    localStorage.removeItem('us_finance_recurring_expenses');
    localStorage.removeItem('us_finance_activity_logs');
    localStorage.removeItem('us_finance_notifications');
    localStorage.removeItem('us_finance_accounts');
    localStorage.removeItem('us_finance_household');
    localStorage.removeItem('us_finance_partner_invited');
    localStorage.removeItem('us_finance_is_demo_mode');

    setExpenses([]);
    setBuckets([]);
    setBudgets([]);
    setSavingsGoals([]);
    setMilestones([]);
    setAccounts([]);
    setCategories(INITIAL_CATEGORIES);
    setRecurringExpenses([]);
    setActivityLogs([]);
    setNotifications([]);
    householdRef.current = INITIAL_HOUSEHOLD;
    setHousehold(INITIAL_HOUSEHOLD);
    setPartnerInvited(false);
    setIsDemoMode(false);
  };

  // ==========================================
  // LEDGER SETTLEMENT ENGINE
  // ==========================================

  const getBalances = (
    bucketId?: string,
    month?: string,
    category?: string,
    startDate?: string,
    endDate?: string
  ) => {
    let paidA = 0;
    let paidB = 0;
    let shareA = 0;
    let shareB = 0;
    let settlementsA = 0;
    let settlementsB = 0;
    let totalSharedExpenses = 0;
    let totalPersonalExpenses = 0;

    const totalIncome = household.incomeA + household.incomeB;
    const shareRatioA = totalIncome > 0 ? household.incomeA / totalIncome : 0.5;
    const shareRatioB = totalIncome > 0 ? household.incomeB / totalIncome : 0.5;

    expenses.forEach((expense) => {
      if (bucketId && (expense.bucketId !== bucketId || expense.isSettlement)) return;
      if (month && (!expense.date || !expense.date.startsWith(month))) return;
      if (category && category !== 'All' && expense.category !== category) return;
      if (startDate && expense.date < startDate) return;
      if (endDate && expense.date > endDate) return;

      const amount = expense.amount;

      if (expense.visibility === 'private' || expense.visibility === 'gift') {
        if (expense.paidBy === currentUser) totalPersonalExpenses += amount;
        return;
      }

      if (!expense.isSettlement) totalSharedExpenses += amount;

      if (expense.isSettlement) {
        if (expense.paidBy === 'A') settlementsA += amount;
        else settlementsB += amount;
        return;
      }

      const paidBy = expense.paidBy;

      if (paidBy === 'A') paidA += amount;
      else paidB += amount;

      if (expense.splitMethod === 'equal') {
        shareA += amount * 0.5;
        shareB += amount * 0.5;
      } else if (expense.splitMethod === 'income') {
        const extA = expense.splitDetails?.A;
        const extB = expense.splitDetails?.B;
        const totalDetails = (extA !== undefined && extB !== undefined) ? (extA + extB) : 0;
        if (totalDetails > 0) {
          shareA += amount * (extA / totalDetails);
          shareB += amount * (extB / totalDetails);
        } else {
          const totalIncome = household.incomeA + household.incomeB;
          const ratioA = totalIncome > 0 ? household.incomeA / totalIncome : 0.5;
          const ratioB = totalIncome > 0 ? household.incomeB / totalIncome : 0.5;
          shareA += amount * ratioA;
          shareB += amount * ratioB;
        }
      } else if (expense.splitMethod === 'percentage') {
        const pctA = (expense.splitDetails?.A ?? 50) / 100;
        const pctB = (expense.splitDetails?.B ?? 50) / 100;
        shareA += amount * pctA;
        shareB += amount * pctB;
      } else if (expense.splitMethod === 'exact') {
        const extA = expense.splitDetails?.A ?? 0;
        const extB = expense.splitDetails?.B ?? 0;
        const totalExact = extA + extB;
        if (totalExact === amount || totalExact === 0) {
          shareA += extA;
          shareB += extB;
        } else {
          shareA += amount * (extA / totalExact);
          shareB += amount * (extB / totalExact);
        }
      } else if (expense.splitMethod === 'none') {
        if (expense.paidBy === 'A') {
          shareA += amount;
        } else {
          shareB += amount;
        }
      } else {
        if (household.mode === 'fully-shared') {
          shareA += amount * 0.5;
          shareB += amount * 0.5;
        } else if (household.mode === 'income-based') {
          shareA += amount * shareRatioA;
          shareB += amount * shareRatioB;
        } else {
          shareA += amount * 0.5;
          shareB += amount * 0.5;
        }
      }
    });

    const netOwedA = paidA - shareA + settlementsA - settlementsB;
    const netOwedB = paidB - shareB + settlementsB - settlementsA;

    let totalOwed = 0;
    if (currentUser === 'A') totalOwed = netOwedA;
    else totalOwed = netOwedB;

    return {
      totalOwed,
      partnerOwed: currentUser === 'A' ? netOwedB : netOwedA,
      shares: { A: shareA, B: shareB },
      paid: { A: paidA, B: paidB },
      totalSharedExpenses,
      totalPersonalExpenses,
      settlements: { A: settlementsA, B: settlementsB }
    };
  };

  async function fetchAndApplyExchangeRates(baseCode: string): Promise<boolean> {
    try {
      const response = await fetch(`https://open.er-api.com/v6/latest/${baseCode}`);
      if (!response.ok) throw new Error('API request failed');
      const data = await response.json();
      if (data.result === 'success' && data.rates) {
        const currentRates = householdRef.current?.exchangeRates || household.exchangeRates || {};
        await updateHousehold({
          exchangeRates: { ...currentRates, ...data.rates }
        });
        return true;
      }
      return false;
    } catch (e) {
      console.error('Failed to fetch exchange rates, using static fallback:', e);
      const rates = getDefaultExchangeRates(baseCode);
      const currentRates = householdRef.current?.exchangeRates || household.exchangeRates || {};
      await updateHousehold({
        exchangeRates: { ...currentRates, ...rates }
      });
      return false;
    }
  };

  const formatMoney = (amount: number, overridePrecision?: number, customSymbol?: string) => {
    const precision = overridePrecision !== undefined ? overridePrecision : decimalPrecision;
    const formattedNum = amount.toLocaleString(undefined, { 
      minimumFractionDigits: precision, 
      maximumFractionDigits: precision 
    });
    const symbol = customSymbol !== undefined ? customSymbol : (household.currency || '₹');
    if (numberFormatStyle === 'Suffix') return `${formattedNum} ${symbol}`;
    return `${symbol}${formattedNum}`;
  };

  latestContextCallbacksRef.current = {
    hasProfile: !!profile,
    reloadProfile,
    fetchHouseholdData,
    addExpense,
    addNotification,
    logActivity,
    formatMoney,
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '';
    try {
      const parts = dateStr.split('-');
      if (parts.length !== 3) return dateStr;
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);
      const date = new Date(year, month, day);
      if (dateFormat === 'DD/MM/YYYY') {
        return `${String(day).padStart(2, '0')}/${String(month + 1).padStart(2, '0')}/${year}`;
      } else if (dateFormat === 'YYYY-MM-DD') {
        return dateStr;
      } else if (dateFormat === 'MMMM DD, YYYY') {
        return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
      } else if (dateFormat === 'DD MMMM, YYYY') {
        const mName = date.toLocaleDateString('en-US', { month: 'long' });
        return `${day} ${mName}, ${year}`;
      }
      return `${String(month + 1).padStart(2, '0')}/${String(day).padStart(2, '0')}/${year}`;
    } catch (e) {
      return dateStr;
    }
  };

  const refreshHouseholdData = async () => {
    const hId = profile?.household_id;
    if (!hId) return;
    await fetchHouseholdData(hId);
  };

  return (
    <AppContext.Provider value={{
      session,
      profile,
      householdMembers,
      signUp,
      signIn,
      signInWithGoogle,
      signOut,
      importLocalData,
      connectPartnerWithCode,
      startSoloMode,
      loading,
      currentUser,
      setCurrentUser,
      household,
      updateHousehold,
      fetchAndApplyExchangeRates,
      updateExchangeRate,
      partnerInvited,
      setPartnerInvited,
      inviteCode,
      activityLogs,
      logActivity,
      expenses,
      addExpense,
      editExpense,
      bulkEditExpenses,
      deleteExpense,
      bulkDeleteExpenses,
      categories,
      addCategory,
      editCategory,
      toggleArchiveCategory,
      buckets,
      addBucket,
      editBucket,
      deleteBucket,
      toggleBucketStatus,
      budgets,
      updateBudget,
      deleteBudget,
      savingsGoals,
      addSavingsGoal,
      contributeToGoal,
      deleteSavingsGoal,
      milestones,
      addMilestone,
      deleteMilestone,
      recurringExpenses,
      addRecurringExpense,
      deleteRecurringExpense,
      editRecurringExpense,
      logRecurringExpense,
      skipRecurringExpenseForMonth,
      unskipRecurringExpenseForMonth,
      getBalances,
      resetData,
      uploadReceipt,
      deduplicateCloudData,
      notifications,
      addNotification,
      markNotificationAsRead,
      markAllNotificationsAsRead,
      clearAllNotifications,
      deleteNotification,
      accounts,
      addAccount,
      editAccount,
      archiveAccount,
      cardStatements,
      markStatementPaid,
      updateCardStatementDetails,
      getStatementPdfBytes,
      dateFormat,
      setDateFormat,
      useCollapsibleLayout,
      setUseCollapsibleLayout,
      showFormNotes,
      setShowFormNotes,
      showFormTags,
      setShowFormTags,
      showFormReceipts,
      setShowFormReceipts,
      showFormSplits,
      setShowFormSplits,
      showFormDatePayer,
      setShowFormDatePayer,
      firstWeekday,
      setFirstWeekday,
      numberFormatStyle,
      setNumberFormatStyle,
      decimalPrecision,
      setDecimalPrecision,
      percentagePrecision,
      setPercentagePrecision,
      autoPayRecurring,
      setAutoPayRecurring,
      recurringPaidDateType,
      setRecurringPaidDateType,
      formatMoney,
      formatDate,
      isLocalMode,
      setIsLocalMode,
      isDemoMode,
      loadDemoData,
      clearAllLocalData,
      modalConfig,
      showAlert,
      showConfirm,
      resolveModal,
      datePickerConfig,
      showDatePicker,
      closeDatePicker,
      focusGoalId,
      setFocusGoalId,
      autoSplitContributions,
      setAutoSplitContributions,
      billingCycleStartDay,
      setBillingCycleStartDay,
      budgetWarningThreshold,
      setBudgetWarningThreshold,
      accountsWarningThreshold,
      setAccountsWarningThreshold,
      accountsAutoSelect,
      setAccountsAutoSelect,
      budgetRolloverEnabled,
      setBudgetRolloverEnabled,
      milestoneAnimationsEnabled,
      setMilestoneAnimationsEnabled,
      collaborativeGatingEnabled,
      setCollaborativeGatingEnabled,
      spaceArchiveRules,
      setSpaceArchiveRule,
      jointGatingConfig,
      setJointGatingConfig,
      isPushSubscribed,
      loadingPush,
      notificationPreferences,
      subscribeToPushNotifications,
      unsubscribeFromPushNotifications,
      updateNotificationPreference,
      refreshHouseholdData
    }}>
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within an AppProvider');
  return context;
};

const EMOJI_TO_LUCIDE: Record<string, string> = {
  // Smileys, Gestures & People
  '😀': 'Smile', '😃': 'Smile', '😄': 'SmilePlus', '😁': 'Laugh', '😆': 'Laugh', '😅': 'Smile',
  '😂': 'Laugh', '🤣': 'Laugh', '😊': 'Smile', '😇': 'Smile', '🙂': 'Smile', '🙃': 'Smile',
  '😉': 'Smile', '😌': 'Smile', '😍': 'Heart', '🥰': 'Heart', '😘': 'Heart', '😗': 'Smile',
  '😙': 'Smile', '😚': 'Smile', '😋': 'Smile', '😛': 'Smile', '😝': 'Laugh', '😜': 'Laugh',
  '🤪': 'Laugh', '🤨': 'Meh', '🧐': 'Glasses', '🤓': 'Glasses', '😎': 'Glasses', '🥸': 'Glasses',
  '🥳': 'PartyPopper', '🎉': 'PartyPopper', '😏': 'Meh', '😒': 'Meh', '😞': 'Frown', '😔': 'Frown', '😟': 'Frown',
  '😕': 'Meh', '🙁': 'Frown', '☹️': 'Frown', '😣': 'Frown', '😖': 'Frown', '😫': 'Frown',
  '😩': 'Frown', '🥺': 'Frown', '😢': 'Frown', '😭': 'Frown', '😤': 'Angry', '😠': 'Angry',
  '😡': 'Angry', '🤬': 'Angry', '🤯': 'Sparkles', '😳': 'Smile', '🥵': 'Flame', '🥶': 'Snowflake',
  '😱': 'Ghost', '😈': 'Skull', '👿': 'Skull', '💩': 'Sparkle', '👻': 'Ghost', '👽': 'Bot',
  '👾': 'Gamepad2', '🤖': 'Bot', '😸': 'Cat', '😻': 'Cat', '🙏': 'HeartHandshake',
  '❤️': 'Heart', '❤': 'Heart', '🧡': 'Heart', '💛': 'Heart', '💚': 'Heart', '💙': 'Heart',
  '💜': 'Heart', '🖤': 'Heart', '🤍': 'Heart', '🤎': 'Heart', '💖': 'Heart', '🌟': 'Star',
  '✨': 'Sparkles', '🔥': 'Flame', '💥': 'Sparkles', '💯': 'Award', '👍': 'ThumbsUp',
  '👎': 'ThumbsDown', '👏': 'HeartHandshake', '🙌': 'HeartHandshake', '🤝': 'Handshake',
  '🧑‍🍳': 'ChefHat', '👨‍🍳': 'ChefHat', '👩‍🍳': 'ChefHat',
  '🧑‍💻': 'Laptop', '👨‍💻': 'Laptop', '👩‍💻': 'Laptop',
  '🧑‍✈️': 'Plane', '👨‍✈️': 'Plane', '👩‍✈️': 'Plane',
  '🧑‍⚕️': 'Stethoscope', '👨‍⚕️': 'Stethoscope', '👩‍⚕️': 'Stethoscope',
  '🧑‍🏫': 'GraduationCap', '👨‍🏫': 'GraduationCap', '👩‍🏫': 'GraduationCap',
  '🧑‍🎨': 'Palette', '👨‍🎨': 'Palette', '👩‍🎨': 'Palette',
  '🧑‍🎤': 'Mic', '👨‍🎤': 'Mic', '👩‍🎤': 'Mic',
  '👮': 'Shield', '🕵️': 'Search', '👷': 'Construction', '🧑‍🌾': 'Sprout', '🧑‍🚒': 'FireExtinguisher',
  '🧑‍🚀': 'Rocket', '🧑‍⚖️': 'Scale', '🧑': 'User', '👨': 'User', '👩': 'User',
  '👦': 'User', '👧': 'User', '👥': 'Users', '👫': 'Users', '💑': 'Users', '👨‍👩‍👧‍👦': 'Users',

  // Home, Utilities & Furnishings
  '🏠': 'Home', '🏡': 'Home', '🏢': 'Building2', '🏦': 'Landmark', '🏨': 'Hotel', '🏩': 'Hotel',
  '🏛️': 'Landmark', '🏛': 'Landmark', '🏪': 'Store', '🏬': 'Store', '🏭': 'Factory',
  '🏣': 'Mail', '🏤': 'Mail', '💒': 'Heart', '⛪': 'Church', '🕌': 'Landmark',
  '🛕': 'Landmark', '🕍': 'Landmark', '⛩️': 'Landmark', '🗼': 'Milestone', '🗽': 'Landmark',
  '🔑': 'Key', '🗝️': 'KeyRound', '🗝': 'KeyRound', '🚪': 'DoorClosed', '🪟': 'DoorOpen', '🪞': 'Sparkles',
  '🛏️': 'BedDouble', '🛏': 'BedDouble', '🛌': 'BedSingle', '🛋️': 'Sofa', '🛋': 'Sofa', '🪑': 'Armchair',
  '💡': 'Lightbulb', '🔦': 'Flashlight', '🕯️': 'FlameKindling', '🕯': 'FlameKindling',
  '🛁': 'Bath', '🚿': 'ShowerHead', '🚽': 'Bath', '🧹': 'Sparkles', '🧼': 'SprayCan',
  '🧺': 'WashingMachine', '🪣': 'PaintRoller', '🧻': 'Scroll', '🧯': 'FireExtinguisher',
  '🧴': 'SprayCan', '🪒': 'Scissors', '🪥': 'Sparkles',
  '🔌': 'Plug', '🔋': 'BatteryCharging', '⚡': 'Zap', '⚡️': 'Zap', '💧': 'Droplets', '🚰': 'Droplets', '🫧': 'Waves',
  '🔧': 'Wrench', '🔨': 'Hammer', '🛠️': 'Wrench', '🛠': 'Wrench', '🧰': 'Wrench', '🪛': 'Wrench',
  '⚙️': 'Settings', '🧲': 'Magnet', '🪜': 'Construction', '🪄': 'Wand2', '🔮': 'Sparkle', '🧸': 'Heart',
  '🗑️': 'Trash2', '🗑': 'Trash2', '🪡': 'PenTool', '🧵': 'Paperclip',

  // Groceries, Food & Drinks
  '🛒': 'ShoppingCart', '🍏': 'Apple', '🍎': 'Apple', '🍊': 'Citrus', '🍋': 'Citrus',
  '🍌': 'Banana', '🍉': 'Citrus', '🍇': 'Grape', '🍓': 'Cherry', '🫐': 'Cherry', '🍒': 'Cherry',
  '🍑': 'Citrus', '🥭': 'Citrus', '🍍': 'Citrus', '🥥': 'Citrus', '🥝': 'Citrus',
  '🍅': 'Apple', '🍆': 'Carrot', '🥑': 'Salad', '🥦': 'Sprout', '🥬': 'ShoppingBasket', '🥒': 'Carrot',
  '🌶️': 'Flame', '🫑': 'Carrot', '🌽': 'Wheat', '🥕': 'Carrot', '🫒': 'Leaf', '🧄': 'Sprout',
  '🧅': 'Sprout', '🥔': 'Wheat', '🍠': 'Wheat',
  '🥐': 'Croissant', '🥯': 'Donut', '🍞': 'Wheat', '🥖': 'Wheat', '🥨': 'Donut', '🧀': 'CakeSlice',
  '🥚': 'Egg', '🍳': 'EggFried', '🥩': 'Beef', '🍗': 'Drumstick', '🍖': 'Beef', '🌭': 'Sandwich',
  '🍔': 'Utensils', '🍟': 'Utensils', '🍕': 'Pizza', '🥪': 'Sandwich', '🥗': 'Salad', '🍿': 'Popcorn',
  '🍱': 'CookingPot', '🥟': 'CookingPot', '🍽️': 'UtensilsCrossed', '🍽': 'UtensilsCrossed',
  '🍛': 'Soup', '🍜': 'Soup', '🍝': 'Soup', '🍣': 'Fish', '🥡': 'Package',
  '🍦': 'IceCreamCone', '🍧': 'IceCreamBowl', '🍨': 'IceCreamBowl', '🍩': 'Donut',
  '🍪': 'Cookie', '🎂': 'CakeSlice', '🍰': 'CakeSlice', '🧁': 'CakeSlice',
  '🍫': 'Candy', '🍬': 'Candy', '🍭': 'Candy', '🍮': 'IceCreamBowl', '🍯': 'Droplets',
  '🥛': 'Milk', '☕': 'Coffee', '🫖': 'Coffee', '🍵': 'Coffee', '🧃': 'CupSoda',
  '🥤': 'CupSoda', '🧋': 'CupSoda', '🧊': 'Snowflake',
  '🍾': 'Wine', '🍷': 'Wine', '🍸': 'Martini', '🍹': 'Martini', '🥂': 'Wine', '🥃': 'GlassWater',
  '🍺': 'Beer', '🍻': 'Beer',

  // Transport, Travel & Outdoors
  '🚗': 'Car', '🚕': 'CarFront', '🚙': 'Car', '🚐': 'Car', '🛻': 'Car', '🏎️': 'Car', '🏎': 'Car',
  '🚓': 'Siren', '🚑': 'Ambulance', '🚒': 'FireExtinguisher', '🚚': 'Car', '🚛': 'Car',
  '🚜': 'Tractor', '🛺': 'CarFront', '🚌': 'Bus', '🚎': 'Bus',
  '🚇': 'TramFront', '🚂': 'TrainFront', '🚆': 'TrainFront',
  '🚲': 'Bike', '🛵': 'Bike', '🏍️': 'Bike', '🏍': 'Bike', '🛴': 'Bike', '🛹': 'Footprints',
  '✈️': 'Plane', '✈': 'Plane', '🛫': 'PlaneTakeoff', '🛬': 'PlaneLanding', '🚁': 'Plane',
  '🚢': 'Ship', '🛳️': 'Ship', '🛳': 'Ship', '⛵': 'Sailboat', '🚤': 'Ship', '🛶': 'Sailboat', '⚓': 'Anchor',
  '⛽': 'Fuel', '🚧': 'TrafficCone', '🚨': 'Siren', '🚥': 'TrafficCone', '🚦': 'TrafficCone',
  '🧳': 'Luggage', '🗺️': 'Map', '🗺': 'Map', '🧭': 'Compass',
  '🏖️': 'Umbrella', '🏖': 'Umbrella', '🏝️': 'TreePalm', '🏝': 'TreePalm',
  '🏜️': 'Sun', '🏕️': 'Tent', '🏕': 'Tent', '🏞️': 'TentTree', '🏟️': 'Trophy',
  '🏔️': 'Mountain', '🏔': 'Mountain', '⛰️': 'Mountain', '⛰': 'Mountain', '🌋': 'Mountain',
  '🎢': 'FerrisWheel', '🎡': 'FerrisWheel', '🎪': 'Tent', '🎫': 'Ticket', '🎟️': 'Ticket', '🎟': 'Ticket',

  // Sports, Fitness, Gaming & Arts
  '⚽': 'Volleyball', '🏀': 'Volleyball', '🏈': 'Volleyball', '⚾': 'Volleyball', '🥎': 'Volleyball',
  '🎾': 'Volleyball', '🏐': 'Volleyball', '🏉': 'Volleyball', '🥏': 'Disc3', '🎱': 'Target',
  '🪀': 'Disc3', '🏓': 'Target', '🏸': 'Feather', '🏒': 'Target', '🏏': 'Target', '🥅': 'Target',
  '⛳': 'Target', '🪁': 'Wind', '🏹': 'Target', '🎣': 'Fish', '🥊': 'Award', '🥋': 'Award',
  '🛼': 'Footprints', '⛷️': 'Mountain', '🏋️': 'Dumbbell', '🏋': 'Dumbbell',
  '🏋️‍♀️': 'Dumbbell', '🏋️‍♂️': 'Dumbbell', '🤼': 'Activity', '🤸': 'Activity', '⛹️': 'Activity',
  '🧗': 'Mountain', '🏇': 'Activity', '🏌️': 'Target', '🏄': 'Waves', '🏊': 'Waves',
  '🚴': 'Bike', '🚴‍♀️': 'Bike', '🚴‍♂️': 'Bike', '🏃': 'Footprints', '🏃‍♀️': 'Footprints', '🏃‍♂️': 'Footprints',
  '🧘': 'Sparkles', '🧘‍♀️': 'Sparkles', '🧘‍♂️': 'Sparkles', '💆': 'Sparkles', '💆‍♀️': 'Sparkles', '💆‍♂️': 'Sparkles',
  '🧖': 'Waves', '🧖‍♀️': 'Waves', '🧖‍♂️': 'Waves',
  '🏆': 'Trophy', '🥇': 'Medal', '🥈': 'Medal', '🥉': 'Medal', '🏅': 'Award',
  '🎨': 'Palette', '🖌️': 'Brush', '🎹': 'Music', '🥁': 'Drum', '🎷': 'Music', '🎺': 'Music',
  '🎸': 'Guitar', '🎻': 'Music', '🪗': 'Music', '🎤': 'Mic', '🎧': 'Headphones', '🎼': 'Music',
  '🎭': 'Drama', '🎬': 'Clapperboard', '🎥': 'Film', '📽️': 'Film', '📽': 'Film',
  '🎞️': 'Film', '🎞': 'Film', '▶️': 'Play', '▶': 'Play', '📺': 'Tv', '📻': 'Radio', '🔊': 'Volume2',
  '🎮': 'Gamepad2', '🕹️': 'Joystick', '🕹': 'Joystick', '🎰': 'Dice5', '🎲': 'Dice3',
  '🧩': 'Puzzle', '🎯': 'Target', '🎳': 'Target', '🎵': 'Music', '🎶': 'Music',

  // Tech, Office, Education & Objects
  '⌚': 'Watch', '📱': 'Smartphone', '📞': 'Smartphone', '💻': 'Laptop', '🖥️': 'Monitor', '🖥': 'Monitor',
  '🖨️': 'Printer', '🖨': 'Printer', '💿': 'Disc3', '📀': 'Disc3', '📷': 'Camera', '🎙️': 'Mic',
  '⏱️': 'Timer', '⏰': 'Clock', '🔔': 'Bell', '✉️': 'Mail', '✉': 'Mail', '📮': 'Mail', '📬': 'Mail',
  '📦': 'Package', '🏷️': 'Tag', '🏷': 'Tag', '📡': 'Wifi', '📶': 'Wifi', '🛜': 'Wifi', '🌐': 'Globe',
  '🔭': 'Telescope', '🔬': 'FlaskConical', '🧠': 'Brain', '🎒': 'Backpack',
  '📚': 'Library', '📖': 'BookOpen', '📓': 'NotebookPen', '📔': 'Book', '📕': 'Book',
  '📗': 'Book', '📘': 'Book', '📙': 'Book', '🎓': 'GraduationCap', '🏫': 'School',
  '✏️': 'Pencil', '✏': 'Pencil', '✒️': 'PenTool', '🖊️': 'PenTool', '🖊': 'PenTool',
  '🖋️': 'PenTool', '🖍️': 'Highlighter', '📝': 'NotebookPen', '🗒️': 'ClipboardList',
  '📐': 'Ruler', '📏': 'Ruler', '📎': 'Paperclip', '🖇️': 'Paperclip', '🔍': 'Search',

  // Shopping, Lifestyle & Fashion
  '🛍️': 'ShoppingBag', '🛍': 'ShoppingBag', '👜': 'ShoppingBag', '👗': 'Shirt', '👟': 'Footprints',
  '💄': 'Sparkles', '💍': 'Gem', '💎': 'Gem', '🕶️': 'Glasses', '🕶': 'Glasses',
  '💇': 'Scissors', '💈': 'Scissors', '✂️': 'Scissors', '✂': 'Scissors', '☂️': 'Umbrella', '☂': 'Umbrella', '🎁': 'Gift', '🎀': 'Ribbon', '🎈': 'PartyPopper',

  // Health & Wellness
  '🏥': 'Hospital', '💊': 'Pill', '💉': 'Syringe', '🩹': 'Bandage', '🩺': 'Stethoscope',

  // Finance & Money
  '💰': 'Wallet', '💵': 'Banknote', '💶': 'Banknote', '💷': 'Banknote', '💴': 'Banknote',
  '💸': 'HandCoins', '🪙': 'Coins', '💲': 'CircleDollarSign', '🤑': 'BadgeDollarSign',
  '💳': 'CreditCard', '🏧': 'CreditCard', '🧾': 'ReceiptText', '🐷': 'PiggyBank',
  '👛': 'Wallet', '👝': 'Wallet', '⚖️': 'Scale', '💼': 'Briefcase', '🧮': 'Calculator',
  '📈': 'TrendingUp', '📉': 'TrendingDown', '💹': 'ChartCandlestick', '📊': 'BarChart3',
  '📂': 'Folder', '📁': 'Folder', '🗄️': 'Folder', '🗄': 'Folder', '📅': 'Calendar', '🗓️': 'Calendar', '🗓': 'Calendar',

  // Pets, Nature & Weather
  '🐾': 'PawPrint', '🐶': 'Dog', '🐕': 'Dog', '🐱': 'Cat', '🐈': 'Cat',
  '🐰': 'Rabbit', '🦊': 'Squirrel', '🐻': 'PawPrint', '🐼': 'PawPrint', '🐨': 'PawPrint',
  '🐯': 'Cat', '🦁': 'Cat', '🐮': 'PawPrint', '👶': 'Baby', '🍼': 'Baby',
  '🌱': 'Sprout', '🌿': 'Leaf', '☘️': 'Clover', '🍀': 'Clover', '🍁': 'Leaf', '🍂': 'Leaf', '🍃': 'Leaf',
  '🌲': 'Trees', '🌳': 'Trees', '🌴': 'TreePalm', '🌵': 'Sprout', '🌾': 'Wheat', '🍄': 'Sprout',
  '🪴': 'Flower2', '💐': 'Flower2', '🌷': 'Flower2', '🌹': 'Flower2', '🥀': 'Flower', '🌺': 'Flower2', '🌸': 'Flower2', '🌼': 'Flower', '🌻': 'Flower',
  '🐚': 'Sparkle', '🪨': 'Mountain', '🌞': 'Sun', '🌝': 'Moon', '🌙': 'Moon', '🪐': 'Globe',
  '💫': 'Sparkles', '⭐': 'Star', '⭐️': 'Star', '☄️': 'Sparkles', '🌈': 'Rainbow',
  '☀️': 'Sun', '☀': 'Sun', '🌤️': 'CloudSun', '⛅️': 'CloudSun', '🌥️': 'Cloud', '☁️': 'Cloud',
  '🌦️': 'CloudRain', '🌧️': 'CloudRain', '⛈️': 'CloudLightning', '🌩️': 'CloudLightning',
  '🌨️': 'Snowflake', '❄️': 'Snowflake', '☃️': 'Snowflake', '🌪️': 'Tornado', '🌫️': 'Wind', '🌬️': 'Wind', '🌊': 'Waves',

  // Safety & Misc
  '🐛': 'Bug', '🪲': 'Bug', '🛡️': 'Shield', '🛡': 'Shield', '❓': 'HelpCircle', '#': 'Hash'
};

export function getMappedLucideIconName(icon: string): string {
  const normalized = icon?.trim() || '🏷️';
  return EMOJI_TO_LUCIDE[normalized] || EMOJI_TO_LUCIDE[normalized.replace(/\uFE0F/g, '')] || normalized;
}

export const BRAND_ICON_KEYS = new Set([
  'netflix', 'prime', 'hotstar', 'youtube', 'spotify', 'disney',
  'sonyliv', 'zee5', 'jiocinema', 'appletv', 'applemusic', 'crunchyroll', 'hbo',
  ...BANK_ICON_KEYS,
]);

export { BANK_ICON_OPTIONS, BANK_ICON_KEYS, getBankIconForName, resolveAccountIcon };

/** True when icon key renders a custom full-bleed brand SVG badge. */
export function isBrandIconKey(icon?: string): boolean {
  return !!icon && BRAND_ICON_KEYS.has(icon);
}

/** Match popular OTT / streaming subscription names cleanly to custom brand SVG icon keys. */
export function getBrandIconForTitle(title?: string): string | null {
  const t = (title || '').trim().toLowerCase();
  if (!t) return null;
  if (t.includes('netflix')) return 'netflix';
  if (t.includes('jiohotstar') || t.includes('hotstar')) return 'hotstar';
  if (t.includes('jiocinema') || t.includes('jio cinema')) return 'jiocinema';
  if (t.includes('prime video') || t.includes('amazon prime') || /\bprime\b/.test(t)) return 'prime';
  if (t.includes('youtube') || t.includes('yt music') || t.includes('yt premium')) return 'youtube';
  if (t.includes('spotify')) return 'spotify';
  if (t.includes('apple tv')) return 'appletv';
  if (t.includes('apple music')) return 'applemusic';
  if (t.includes('sonyliv') || t.includes('sony liv')) return 'sonyliv';
  if (t.includes('zee5') || t.includes('zee 5')) return 'zee5';
  if (t.includes('disney')) return 'disney';
  if (t.includes('crunchyroll')) return 'crunchyroll';
  if (t.includes('hbo') || /\bhbo max\b/.test(t)) return 'hbo';
  return null;
}

/**
 * Resolve the icon to display for a transaction or recurring commitment:
 * 1) Explicit manual icon override (`item.icon`),
 * 2) Auto-detected brand logo from `item.title`,
 * 3) Fallback category icon.
 */
export function resolveItemIcon(item?: { icon?: string; title?: string } | null, fallbackIcon?: string): string {
  if (item?.icon) return item.icon;
  return getBrandIconForTitle(item?.title) || fallbackIcon || '❓';
}

export const CategoryIcon: React.FC<{ icon: string; size?: number; color?: string; className?: string; style?: React.CSSProperties; strokeWidth?: number }> = ({
  icon, size = 16, color, className, style, strokeWidth = 1.7
}) => {
  if (BANK_ICON_KEYS.has(icon)) {
    return <BankLogoSvg icon={icon} size={size} className={className} style={style} />;
  }
  if (icon === 'netflix') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} style={{ display: 'inline-block', verticalAlign: 'middle', borderRadius: '4px', ...style }}>
        <rect width="24" height="24" rx="5" fill="#000000" />
        <path d="M7 5.5h2.5v13H7z" fill="#B20710" />
        <path d="M14.5 5.5h2.5v13h-2.5z" fill="#B20710" />
        <path d="M7 5.5l10 13h-2.5L7 5.5z" fill="#E50914" />
      </svg>
    );
  }
  if (icon === 'prime') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} style={{ display: 'inline-block', verticalAlign: 'middle', borderRadius: '4px', ...style }}>
        <rect width="24" height="24" rx="5" fill="#0f172a" />
        <text x="12" y="10" fontSize="6.5" fontWeight="900" fontFamily="system-ui, -apple-system, sans-serif" fill="#ffffff" textAnchor="middle">prime</text>
        <path d="M5.5 13.5c3 2.5 8 2.5 11 0" stroke="#00A8E1" strokeWidth="1.5" strokeLinecap="round" fill="none" />
        <path d="M15.5 12.5l2 1.5-1-2.5z" fill="#00A8E1" />
      </svg>
    );
  }
  if (icon === 'hotstar') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} style={{ display: 'inline-block', verticalAlign: 'middle', borderRadius: '4px', ...style }}>
        <defs>
          <linearGradient id="hotstarGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#0C1B4D" />
            <stop offset="55%" stopColor="#12389C" />
            <stop offset="100%" stopColor="#E11D74" />
          </linearGradient>
        </defs>
        <rect width="24" height="24" rx="5" fill="url(#hotstarGrad)" />
        <path d="M12 4.8l1.65 4.4 4.65.18-3.65 2.86 1.28 4.46L12 14.12l-3.93 2.58 1.28-4.46L5.7 9.38l4.65-.18z" fill="#FFFFFF" />
        <path d="M4.8 18.2c4.2-1.8 10.1-1.8 14.4 0" stroke="#38BDF8" strokeWidth="1.3" strokeLinecap="round" fill="none" />
      </svg>
    );
  }
  if (icon === 'youtube') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} style={{ display: 'inline-block', verticalAlign: 'middle', borderRadius: '4px', ...style }}>
        <rect width="24" height="24" rx="5" fill="#FF0000" />
        <path d="M9.6 7.8v8.4L16.6 12z" fill="#FFFFFF" />
      </svg>
    );
  }
  if (icon === 'spotify') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} style={{ display: 'inline-block', verticalAlign: 'middle', borderRadius: '4px', ...style }}>
        <rect width="24" height="24" rx="5" fill="#1DB954" />
        <path d="M6.4 9.5c3.8-1.1 7.9-.9 11.4.6" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        <path d="M7.5 12.7c3-.8 6.4-.6 9.1.5" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" fill="none" />
        <path d="M8.6 15.8c2.2-.5 4.7-.4 6.8.4" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" fill="none" />
      </svg>
    );
  }
  if (icon === 'disney') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} style={{ display: 'inline-block', verticalAlign: 'middle', borderRadius: '4px', ...style }}>
        <rect width="24" height="24" rx="5" fill="#071C4B" />
        <path d="M5 12.5c3.8-4.2 10.6-4.2 14 .4" stroke="#38BDF8" strokeWidth="1.6" strokeLinecap="round" fill="none" />
        <text x="12" y="16.5" fontSize="6.6" fontWeight="900" fontFamily="system-ui, -apple-system, sans-serif" fill="#FFFFFF" textAnchor="middle">D+</text>
      </svg>
    );
  }
  if (icon === 'sonyliv') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} style={{ display: 'inline-block', verticalAlign: 'middle', borderRadius: '4px', ...style }}>
        <rect width="24" height="24" rx="5" fill="#141422" />
        <rect x="4.5" y="6.5" width="3" height="11" rx="1.5" fill="#FACC15" />
        <rect x="9" y="5" width="3" height="14" rx="1.5" fill="#EC4899" />
        <rect x="13.5" y="7" width="3" height="10" rx="1.5" fill="#3B82F6" />
        <rect x="18" y="9" width="2" height="6" rx="1" fill="#22C55E" />
      </svg>
    );
  }
  if (icon === 'zee5') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} style={{ display: 'inline-block', verticalAlign: 'middle', borderRadius: '4px', ...style }}>
        <rect width="24" height="24" rx="5" fill="#7E22CE" />
        <text x="12" y="15.2" fontSize="9.2" fontWeight="900" fontFamily="system-ui, -apple-system, sans-serif" fill="#FFFFFF" textAnchor="middle">Z5</text>
      </svg>
    );
  }
  if (icon === 'jiocinema') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} style={{ display: 'inline-block', verticalAlign: 'middle', borderRadius: '4px', ...style }}>
        <rect width="24" height="24" rx="5" fill="#D9008D" />
        <circle cx="12" cy="12" r="5.6" stroke="#FFFFFF" strokeWidth="1.6" fill="none" />
        <path d="M10.5 9.6v4.8l4.1-2.4z" fill="#FFFFFF" />
      </svg>
    );
  }
  if (icon === 'appletv') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} style={{ display: 'inline-block', verticalAlign: 'middle', borderRadius: '4px', ...style }}>
        <rect width="24" height="24" rx="5" fill="#111827" />
        <text x="12" y="14.6" fontSize="7.6" fontWeight="800" fontFamily="system-ui, -apple-system, sans-serif" fill="#FFFFFF" textAnchor="middle">tv+</text>
      </svg>
    );
  }
  if (icon === 'applemusic') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} style={{ display: 'inline-block', verticalAlign: 'middle', borderRadius: '4px', ...style }}>
        <rect width="24" height="24" rx="5" fill="#FA243C" />
        <path d="M10 15.5V8.4l6.5-1.4v7.1" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <circle cx="8.4" cy="15.8" r="1.8" fill="#FFFFFF" />
        <circle cx="14.9" cy="14.4" r="1.8" fill="#FFFFFF" />
      </svg>
    );
  }
  if (icon === 'crunchyroll') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} style={{ display: 'inline-block', verticalAlign: 'middle', borderRadius: '4px', ...style }}>
        <rect width="24" height="24" rx="5" fill="#F47521" />
        <path d="M14.5 6.8a5.6 5.6 0 1 0 3 9.7 4.4 4.4 0 1 1-3-9.7z" fill="#FFFFFF" />
      </svg>
    );
  }
  if (icon === 'hbo') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} style={{ display: 'inline-block', verticalAlign: 'middle', borderRadius: '4px', ...style }}>
        <rect width="24" height="24" rx="5" fill="#002BE7" />
        <text x="12" y="14.5" fontSize="6.8" fontWeight="900" fontFamily="system-ui, -apple-system, sans-serif" fill="#FFFFFF" textAnchor="middle">max</text>
      </svg>
    );
  }
  const mappedName = getMappedLucideIconName(icon);
  const LucideIcon = (Lucide as unknown as Record<string, React.ComponentType<{ size?: number; strokeWidth?: number; className?: string; style?: React.CSSProperties }>>)[mappedName];
  if (LucideIcon) {
    return <LucideIcon size={size} strokeWidth={strokeWidth} className={className} style={{ color: color || 'var(--text-primary)', ...style }} />;
  }
  const FallbackTag = Lucide.Tag;
  return <FallbackTag size={size} strokeWidth={strokeWidth} className={className} style={{ color: color || 'var(--text-primary)', ...style }} />;
};

const TAG_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#f43f5e', '#a855f7', '#06b6d4', '#14b8a6', '#6366f1'];
export const getTagColor = (tag: string) => {
  let hash = 0;
  for (let i = 0; i < tag.length; i++) hash = tag.charCodeAt(i) + ((hash << 5) - hash);
  return TAG_COLORS[Math.abs(hash) % TAG_COLORS.length];
};
