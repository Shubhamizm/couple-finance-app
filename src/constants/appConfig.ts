import React from 'react';
import {
  Home,
  Activity,
  RotateCcw,
  PiggyBank,
  Wallet,
  FolderHeart,
  Compass,
  Tag,
  CreditCard
} from 'lucide-react';

export const UI_TERMINOLOGY = {
  bucket: 'Space',
  bucketPlural: 'Spaces',
  bucketLower: 'space',
  bucketPluralLower: 'spaces'
};

export const CURATED_COLORS = [
  '#10b981', '#3b82f6', '#f59e0b', '#8b5cf6', '#ef4444', '#06b6d4', 
  '#ec4899', '#14b8a6', '#f43f5e', '#a855f7', '#6366f1', '#eab308', 
  '#6b7280', '#15803d', '#1d4ed8', '#b45309', '#6d28d9', '#b91c1c', 
  '#0e7490', '#be185d'
];

export const DASHBOARD_WIDGETS_CONFIG = [
  { id: 'netBalances', label: 'Couple Pulse', desc: 'All-time settlement balance between partners and quick settle actions' },
  { id: 'monthlyCashflow', label: 'Monthly Cashflow', desc: 'Your shared bill share, personal spend, and monthly savings summary' },
  { id: 'circularRingBudget', label: 'Unified Budget & Warnings', desc: 'Remaining budget circle ring, usage rate, and category warnings' },
  { id: 'spendingSplit', label: 'Shared Spending Split Gauge', desc: 'Visual bar showing the ratio of total shared expenses paid by each partner' },
  { id: 'topBuckets', label: `Top ${UI_TERMINOLOGY.bucketPlural} List`, desc: `List of top active spending ${UI_TERMINOLOGY.bucketPluralLower} sorted by amount spent` },
  { id: 'recentSharedExpenses', label: 'Recent Activity Feed', desc: 'Feed of the latest three shared transactions' },
  { id: 'donutBreakdown', label: 'Category Spending Breakdown', desc: 'Interactive donut chart for incoming and outgoing cashflow' },
  { id: 'labelsBreakdown', label: 'Spending by Labels', desc: 'Breakdown of your spending by custom tags/labels' },
  { id: 'savingsGoals', label: 'Savings Goals Milestones', desc: 'Progress bars for shared savings targets' },
  { id: 'upcomingRecurringBills', label: 'Upcoming Recurring Obligations', desc: 'Obligations calendar for the current month' },
  { id: 'monthlyHighlights', label: 'Monthly Relationship Highlights', desc: 'Fun monthly relationship stats: dinner dates, trips, and coffee runs' }
];

export const tabMetadata: Record<string, { label: string; icon: React.ComponentType<any> }> = {
  dashboard: { label: 'Home', icon: Home },
  ledger: { label: 'Summary', icon: Activity },
  subscriptions: { label: 'Recurring', icon: RotateCcw },
  savings: { label: 'Goals', icon: PiggyBank },
  budgets: { label: 'Budgets', icon: Wallet },
  buckets: { label: UI_TERMINOLOGY.bucketPlural, icon: FolderHeart },
  timeline: { label: 'Timeline', icon: Compass },
  categories: { label: 'Categories', icon: Tag },
  accounts: { label: 'Accounts', icon: CreditCard }
};

export const AVAILABLE_CURRENCIES = [
  { code: 'INR', symbol: '₹', label: 'INR (₹)' },
  { code: 'USD', symbol: '$', label: 'USD ($)' },
  { code: 'EUR', symbol: '€', label: 'EUR (€)' },
  { code: 'GBP', symbol: '£', label: 'GBP (£)' },
  { code: 'JPY', symbol: '¥', label: 'JPY (¥)' },
  { code: 'CAD', symbol: 'C$', label: 'CAD (C$)' },
  { code: 'AUD', symbol: 'A$', label: 'AUD (A$)' },
  { code: 'AED', symbol: 'د.إ', label: 'AED (د.إ)' },
  { code: 'SGD', symbol: 'S$', label: 'SGD (S$)' },
  { code: 'THB', symbol: '฿', label: 'THB (฿)' },
  { code: 'VND', symbol: '₫', label: 'VND (₫)' },
  { code: 'IDR', symbol: 'Rp', label: 'IDR (Rp)' },
  { code: 'MYR', symbol: 'RM', label: 'MYR (RM)' },
  { code: 'CHF', symbol: 'CHF', label: 'CHF (CHF)' },
  { code: 'TRY', symbol: '₺', label: 'TRY (₺)' },
  { code: 'HKD', symbol: 'HK$', label: 'HKD (HK$)' },
  { code: 'NZD', symbol: 'NZ$', label: 'NZD (NZ$)' },
  { code: 'MVR', symbol: 'Rf', label: 'MVR (Rf)' },
  { code: 'LKR', symbol: 'LKR', label: 'LKR (LKR)' },
  { code: 'NPR', symbol: 'NPR', label: 'NPR (NPR)' },
  { code: 'KRW', symbol: '₩', label: 'KRW (₩)' },
  { code: 'ZAR', symbol: 'R', label: 'ZAR (R)' },
  { code: 'MUR', symbol: 'MUR', label: 'MUR (MUR)' },
  { code: 'SEK', symbol: 'kr', label: 'SEK (kr)' },
  { code: 'NOK', symbol: 'kr', label: 'NOK (kr)' },
  { code: 'DKK', symbol: 'kr', label: 'DKK (kr)' },
  { code: 'BRL', symbol: 'R$', label: 'BRL (R$)' },
  { code: 'MXN', symbol: '$', label: 'MXN ($)' }
];

export const getCurrencySymbol = (codeOrSymbol: string): string => {
  const match = AVAILABLE_CURRENCIES.find(c => c.code === codeOrSymbol || c.symbol === codeOrSymbol);
  return match ? match.symbol : codeOrSymbol;
};

