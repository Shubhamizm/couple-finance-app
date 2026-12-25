import type { Category, Expense, Household, SavingsGoal } from '../types';
import { getRootCategoryId } from './categoryHelpers';
import { getExpenseUserShareDetails } from './expenseSplitHelpers';

export type CashFlowScope = 'together' | 'personal';
export type CashFlowType = 'outgoing' | 'incoming' | 'invested';
export type CashFlowFilterMode = 'range' | 'month' | 'year';
export type CashFlowPreset =
  | 'this_week'
  | 'last_week'
  | 'this_month'
  | 'last_month'
  | 'this_quarter'
  | 'last_quarter'
  | 'this_year'
  | 'last_year'
  | 'this_fy'
  | 'last_fy'
  | 'all_time';

export interface CashFlowPeriodFilter {
  mode: CashFlowFilterMode;
  year: number;
  month: string; // YYYY-MM
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  preset?: CashFlowPreset;
}

export interface CashFlowContributionItem {
  id: string;
  goalId: string;
  goalName: string;
  amount: number;
  date: string;
  contributor: 'A' | 'B';
  goalType: 'shared' | 'personal';
}

export interface CashFlowBucket {
  id: string;
  label: string;
  subtitle?: string;
  icon: string;
  color: string;
  amount: number;
  percentage: number;
  count: number;
}

export interface CashFlowSeriesPoint {
  key: string; // YYYY-MM or YYYY
  label: string; // Dec
  subLabel?: string; // '26
  incoming: number;
  invested: number;
  outgoing: number;
}

const pad2 = (n: number) => String(n).padStart(2, '0');

export const toIsoDate = (d: Date) =>
  `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

export const createDefaultCashFlowPeriod = (
  referenceMonth?: string,
  mode: CashFlowFilterMode = 'year'
): CashFlowPeriodFilter => {
  const now = new Date();
  const year = referenceMonth
    ? parseInt(referenceMonth.split('-')[0], 10) || now.getFullYear()
    : now.getFullYear();
  const month = referenceMonth || `${year}-${pad2(now.getMonth() + 1)}`;
  if (mode === 'month') {
    const mNum = parseInt(month.split('-')[1], 10) || (now.getMonth() + 1);
    const lastDay = new Date(year, mNum, 0).getDate();
    return {
      mode: 'month',
      year,
      month,
      startDate: `${year}-${pad2(mNum)}-01`,
      endDate: `${year}-${pad2(mNum)}-${pad2(lastDay)}`,
    };
  }
  return {
    mode: 'year',
    year,
    month,
    startDate: `${year}-01-01`,
    endDate: `${year}-12-31`,
  };
};

export const getPresetRange = (preset: CashFlowPreset, today = new Date()): { startDate: string; endDate: string; year: number; month: string } => {
  const y = today.getFullYear();
  const m = today.getMonth();
  const day = today.getDay(); // 0=Sun

  if (preset === 'this_week') {
    const diffToMon = (day + 6) % 7;
    const start = new Date(y, m, today.getDate() - diffToMon);
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
    return {
      startDate: toIsoDate(start),
      endDate: toIsoDate(end),
      year: y,
      month: `${y}-${pad2(m + 1)}`,
    };
  }

  if (preset === 'last_week') {
    const diffToMon = (day + 6) % 7;
    const start = new Date(y, m, today.getDate() - diffToMon - 7);
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
    return {
      startDate: toIsoDate(start),
      endDate: toIsoDate(end),
      year: start.getFullYear(),
      month: `${start.getFullYear()}-${pad2(start.getMonth() + 1)}`,
    };
  }

  if (preset === 'last_month') {
    const start = new Date(y, m - 1, 1);
    const end = new Date(y, m, 0);
    return {
      startDate: toIsoDate(start),
      endDate: toIsoDate(end),
      year: start.getFullYear(),
      month: `${start.getFullYear()}-${pad2(start.getMonth() + 1)}`,
    };
  }

  if (preset === 'this_quarter') {
    const qStartMonth = Math.floor(m / 3) * 3;
    const start = new Date(y, qStartMonth, 1);
    const end = new Date(y, qStartMonth + 3, 0);
    return {
      startDate: toIsoDate(start),
      endDate: toIsoDate(end),
      year: y,
      month: `${y}-${pad2(m + 1)}`,
    };
  }

  if (preset === 'last_quarter') {
    const qStartMonth = Math.floor(m / 3) * 3 - 3;
    const start = new Date(y, qStartMonth, 1);
    const end = new Date(y, qStartMonth + 3, 0);
    return {
      startDate: toIsoDate(start),
      endDate: toIsoDate(end),
      year: start.getFullYear(),
      month: `${start.getFullYear()}-${pad2(start.getMonth() + 1)}`,
    };
  }

  if (preset === 'this_year') {
    return {
      startDate: `${y}-01-01`,
      endDate: `${y}-12-31`,
      year: y,
      month: `${y}-${pad2(m + 1)}`,
    };
  }

  if (preset === 'last_year') {
    const prevY = y - 1;
    return {
      startDate: `${prevY}-01-01`,
      endDate: `${prevY}-12-31`,
      year: prevY,
      month: `${prevY}-12`,
    };
  }

  if (preset === 'this_fy') {
    // Indian Financial Year: April 1 to March 31
    const fyStartYear = m >= 3 ? y : y - 1;
    return {
      startDate: `${fyStartYear}-04-01`,
      endDate: `${fyStartYear + 1}-03-31`,
      year: fyStartYear,
      month: `${y}-${pad2(m + 1)}`,
    };
  }

  if (preset === 'last_fy') {
    const fyStartYear = (m >= 3 ? y : y - 1) - 1;
    return {
      startDate: `${fyStartYear}-04-01`,
      endDate: `${fyStartYear + 1}-03-31`,
      year: fyStartYear,
      month: `${fyStartYear + 1}-03`,
    };
  }

  if (preset === 'all_time') {
    return {
      startDate: '2000-01-01',
      endDate: toIsoDate(today),
      year: y,
      month: `${y}-${pad2(m + 1)}`,
    };
  }

  // this_month
  const start = new Date(y, m, 1);
  const end = new Date(y, m + 1, 0);
  return {
    startDate: toIsoDate(start),
    endDate: toIsoDate(end),
    year: y,
    month: `${y}-${pad2(m + 1)}`,
  };
};

export const getPeriodBounds = (period: CashFlowPeriodFilter): { startDate: string; endDate: string } => {
  if (period.mode === 'year') {
    return {
      startDate: `${period.year}-01-01`,
      endDate: `${period.year}-12-31`,
    };
  }
  if (period.mode === 'month') {
    const [yStr, mStr] = period.month.split('-');
    const y = parseInt(yStr, 10) || period.year;
    const m = parseInt(mStr, 10) || 1;
    const lastDay = new Date(y, m, 0).getDate();
    return {
      startDate: `${y}-${pad2(m)}-01`,
      endDate: `${y}-${pad2(m)}-${pad2(lastDay)}`,
    };
  }
  return {
    startDate: period.startDate <= period.endDate ? period.startDate : period.endDate,
    endDate: period.startDate <= period.endDate ? period.endDate : period.startDate,
  };
};

export const formatPeriodLabel = (period: CashFlowPeriodFilter): string => {
  if (period.mode === 'year') return String(period.year);
  if (period.mode === 'month') {
    const [yStr, mStr] = period.month.split('-');
    const d = new Date(parseInt(yStr, 10), (parseInt(mStr, 10) || 1) - 1, 1);
    return d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
  }
  if (period.preset === 'this_week') return 'This week';
  if (period.preset === 'last_week') return 'Last week';
  if (period.preset === 'this_month') return 'This month';
  if (period.preset === 'last_month') return 'Last month';
  if (period.preset === 'this_quarter') return 'This quarter';
  if (period.preset === 'last_quarter') return 'Last quarter';
  if (period.preset === 'this_year') return String(period.year);
  if (period.preset === 'last_year') return String(period.year);
  if (period.preset === 'this_fy') return `FY ${String(period.year).slice(-2)}-${String(period.year + 1).slice(-2)}`;
  if (period.preset === 'last_fy') return `FY ${String(period.year).slice(-2)}-${String(period.year + 1).slice(-2)}`;
  if (period.preset === 'all_time') return 'All time';
  const s = new Date(`${period.startDate}T00:00:00`);
  const e = new Date(`${period.endDate}T00:00:00`);
  const fmt = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  return `${fmt(s)} – ${fmt(e)}`;
};

export const getMonthSpanForPeriod = (
  period: CashFlowPeriodFilter,
  today = new Date(),
  earliestDate?: string
): number => {
  if (period.mode === 'month') return 1;
  if (period.mode === 'year') {
    if (period.year === today.getFullYear()) return today.getMonth() + 1;
    if (period.year > today.getFullYear()) return 0;
    return 12;
  }
  const { startDate, endDate } = getPeriodBounds(period);
  let effectiveStart = startDate;
  if (period.preset === 'all_time' && earliestDate) {
    effectiveStart = earliestDate.slice(0, 10);
  }
  const s = new Date(`${effectiveStart}T00:00:00`);
  const rawEnd = new Date(`${endDate}T00:00:00`);
  const clampToToday =
    period.preset === 'this_year' ||
    period.preset === 'this_fy' ||
    period.preset === 'this_quarter' ||
    period.preset === 'all_time';
  const e = clampToToday && rawEnd > today ? today : rawEnd;
  if (e < s) return 0;
  const diffDays = Math.max(1, Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1);
  if (diffDays <= 10) return diffDays / 30;
  const months = (e.getFullYear() - s.getFullYear()) * 12 + (e.getMonth() - s.getMonth()) + 1;
  return Math.max(1, months);
};

export const isExpenseInScope = (
  expense: Expense,
  scope: CashFlowScope,
  currentUser: 'A' | 'B'
): boolean => {
  if (scope === 'together') {
    return expense.visibility !== 'private' && expense.ownership === 'ours';
  }
  // Personal: user's own expenses or gift expenses paid by user, plus shared expenses where user is involved
  if (expense.ownership === 'mine' && expense.paidBy === currentUser) return true;
  if (expense.ownership === 'partner' && expense.paidBy === currentUser) return true;
  if (expense.ownership === 'ours') return true;
  return false;
};

export const getExpenseEffectiveAmount = (
  expense: Expense,
  scope: CashFlowScope,
  currentUser: 'A' | 'B',
  household?: Pick<Household, 'incomeA' | 'incomeB' | 'mode'>
): number => {
  if (scope === 'together') return expense.amount;
  if (household) {
    return getExpenseUserShareDetails(expense, household, currentUser, false).userShare;
  }
  if (expense.ownership === 'ours') {
    const extA = expense.splitDetails?.A;
    const extB = expense.splitDetails?.B;
    const total = (extA ?? 0) + (extB ?? 0);
    if (total > 0 && (expense.splitMethod === 'income' || expense.splitMethod === 'exact' || expense.splitMethod === 'percentage')) {
      const userVal = currentUser === 'A' ? (extA ?? 0) : (extB ?? 0);
      return expense.amount * (userVal / total);
    }
    if (expense.splitMethod === 'equal') return expense.amount * 0.5;
  }
  return expense.amount;
};

export const filterCashFlowExpenses = (
  expenses: Expense[],
  period: CashFlowPeriodFilter,
  scope: CashFlowScope,
  currentUser: 'A' | 'B',
  selectedAccountIds: string[]
): { included: Expense[]; excluded: Expense[] } => {
  const { startDate, endDate } = getPeriodBounds(period);
  const accSet = selectedAccountIds.length > 0 ? new Set(selectedAccountIds) : null;
  const included: Expense[] = [];
  const excluded: Expense[] = [];

  for (const e of expenses) {
    if (!e.date) continue;
    const d = e.date.slice(0, 10);
    if (d < startDate || d > endDate) continue;
    if (!isExpenseInScope(e, scope, currentUser)) continue;
    if (accSet && (!e.accountId || !accSet.has(e.accountId))) continue;
    if (e.isSettlement) {
      excluded.push(e);
    } else {
      included.push(e);
    }
  }

  return { included, excluded };
};

export const filterCashFlowContributions = (
  savingsGoals: SavingsGoal[],
  period: CashFlowPeriodFilter,
  scope: CashFlowScope,
  currentUser: 'A' | 'B'
): CashFlowContributionItem[] => {
  const { startDate, endDate } = getPeriodBounds(period);
  const items: CashFlowContributionItem[] = [];

  for (const goal of savingsGoals) {
    const goalType = goal.type || 'shared';
    if (scope === 'personal' && goalType === 'personal') {
      // Keep only current user's contributions
    }
    for (const c of goal.contributions || []) {
      const d = (c.date || '').slice(0, 10);
      if (!d || d < startDate || d > endDate) continue;
      if (scope === 'personal' && c.contributor !== currentUser) continue;
      items.push({
        id: c.id,
        goalId: goal.id,
        goalName: goal.name,
        amount: c.amount,
        date: d,
        contributor: c.contributor,
        goalType,
      });
    }
  }

  return items.sort((a, b) => b.date.localeCompare(a.date));
};

export const getMonthlyIncoming = (
  household: Household,
  scope: CashFlowScope,
  currentUser: 'A' | 'B'
): number => {
  if (scope === 'together') {
    return (household.incomeA || 0) + (household.incomeB || 0);
  }
  return currentUser === 'A' ? household.incomeA || 0 : household.incomeB || 0;
};

export const buildCategoryBuckets = (
  expenses: Expense[],
  categories: Category[],
  scope: CashFlowScope,
  currentUser: 'A' | 'B',
  household?: Pick<Household, 'incomeA' | 'incomeB' | 'mode'>
): CashFlowBucket[] => {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const totals = new Map<string, { amount: number; count: number }>();
  let grandTotal = 0;

  for (const e of expenses) {
    const amt = getExpenseEffectiveAmount(e, scope, currentUser, household);
    grandTotal += amt;
    const rootId = e.category ? getRootCategoryId(e.category, categories) : '__untagged__';
    const cur = totals.get(rootId) || { amount: 0, count: 0 };
    totals.set(rootId, { amount: cur.amount + amt, count: cur.count + 1 });
  }

  return Array.from(totals.entries())
    .map(([id, data]) => {
      const cat = catMap.get(id);
      return {
        id,
        label: cat?.name || (id === '__untagged__' ? 'Untagged' : 'Other'),
        icon: cat?.icon || 'tag',
        color: cat?.color || '#64748b',
        amount: data.amount,
        percentage: grandTotal > 0 ? (data.amount / grandTotal) * 100 : 0,
        count: data.count,
      };
    })
    .sort((a, b) => b.amount - a.amount);
};

export const buildSubcategoryBuckets = (
  expenses: Expense[],
  categories: Category[],
  parentCategoryId: string,
  scope: CashFlowScope,
  currentUser: 'A' | 'B',
  household?: Pick<Household, 'incomeA' | 'incomeB' | 'mode'>
): CashFlowBucket[] => {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const parentCat = catMap.get(parentCategoryId);
  const totals = new Map<string, { amount: number; count: number }>();
  let grandTotal = 0;

  for (const e of expenses) {
    const rootId = e.category ? getRootCategoryId(e.category, categories) : '__untagged__';
    if (rootId !== parentCategoryId) continue;
    const amt = getExpenseEffectiveAmount(e, scope, currentUser, household);
    grandTotal += amt;
    const key = e.category || parentCategoryId;
    const cur = totals.get(key) || { amount: 0, count: 0 };
    totals.set(key, { amount: cur.amount + amt, count: cur.count + 1 });
  }

  return Array.from(totals.entries())
    .map(([id, data]) => {
      const cat = catMap.get(id);
      const isParentDirect = id === parentCategoryId;
      return {
        id,
        label: isParentDirect ? 'Others' : cat?.name || 'Other',
        subtitle: parentCat?.name,
        icon: isParentDirect ? parentCat?.icon || 'tag' : cat?.icon || 'tag',
        color: cat?.color || parentCat?.color || '#64748b',
        amount: data.amount,
        percentage: grandTotal > 0 ? (data.amount / grandTotal) * 100 : 0,
        count: data.count,
      };
    })
    .sort((a, b) => b.amount - a.amount);
};

export const buildLabelBuckets = (
  expenses: Expense[],
  scope: CashFlowScope,
  currentUser: 'A' | 'B',
  household?: Pick<Household, 'incomeA' | 'incomeB' | 'mode'>
): CashFlowBucket[] => {
  const totals = new Map<string, { amount: number; count: number }>();
  let grandTotal = 0;

  for (const e of expenses) {
    const amt = getExpenseEffectiveAmount(e, scope, currentUser, household);
    grandTotal += amt;
    const tags = (e.tags || []).map((t) => t.trim()).filter(Boolean);
    if (tags.length === 0) {
      const cur = totals.get('__untagged__') || { amount: 0, count: 0 };
      totals.set('__untagged__', { amount: cur.amount + amt, count: cur.count + 1 });
      continue;
    }
    for (const tag of tags) {
      const cur = totals.get(tag) || { amount: 0, count: 0 };
      totals.set(tag, { amount: cur.amount + amt, count: cur.count + 1 });
    }
  }

  return Array.from(totals.entries())
    .map(([id, data]) => ({
      id,
      label: id === '__untagged__' ? 'Unlabeled' : id,
      icon: 'tag',
      color: id === '__untagged__' ? '#94a3b8' : '#3b82f6',
      amount: data.amount,
      percentage: grandTotal > 0 ? (data.amount / grandTotal) * 100 : 0,
      count: data.count,
    }))
    .sort((a, b) => b.amount - a.amount);
};

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const getAvailableYears = (expenses: Expense[], savingsGoals: SavingsGoal[]): number[] => {
  const nowYear = new Date().getFullYear();
  const years = new Set<number>([nowYear]);
  for (const e of expenses) {
    const y = parseInt((e.date || '').slice(0, 4), 10);
    if (y >= 2000 && y <= nowYear + 1) years.add(y);
  }
  for (const g of savingsGoals) {
    for (const c of g.contributions || []) {
      const y = parseInt((c.date || '').slice(0, 4), 10);
      if (y >= 2000 && y <= nowYear + 1) years.add(y);
    }
  }
  if (years.size === 1) years.add(nowYear - 1);
  return Array.from(years).sort((a, b) => a - b);
};

export const buildCashFlowSeries = (params: {
  mode: 'monthly' | 'yearly';
  year: number;
  expenses: Expense[];
  savingsGoals: SavingsGoal[];
  household: Household;
  scope: CashFlowScope;
  currentUser: 'A' | 'B';
  selectedAccountIds: string[];
  predicate?: (e: Expense) => boolean;
}): CashFlowSeriesPoint[] => {
  const { mode, year, expenses, savingsGoals, household, scope, currentUser, selectedAccountIds, predicate } = params;
  const accSet = selectedAccountIds.length > 0 ? new Set(selectedAccountIds) : null;
  const monthlyIncome = getMonthlyIncoming(household, scope, currentUser);
  const now = new Date();

  const matchingExpenses = expenses.filter((e) => {
    if (!e.date || e.isSettlement) return false;
    if (!isExpenseInScope(e, scope, currentUser)) return false;
    if (accSet && (!e.accountId || !accSet.has(e.accountId))) return false;
    if (predicate && !predicate(e)) return false;
    return true;
  });

  if (mode === 'monthly') {
    const outMap = new Array<number>(12).fill(0);
    const invMap = new Array<number>(12).fill(0);

    for (const e of matchingExpenses) {
      if (!e.date.startsWith(`${year}-`)) continue;
      const mIdx = parseInt(e.date.slice(5, 7), 10) - 1;
      if (mIdx >= 0 && mIdx < 12) {
        outMap[mIdx] += getExpenseEffectiveAmount(e, scope, currentUser, household);
      }
    }

    for (const g of savingsGoals) {
      for (const c of g.contributions || []) {
        if (!c.date || !c.date.startsWith(`${year}-`)) continue;
        if (scope === 'personal' && c.contributor !== currentUser) continue;
        const mIdx = parseInt(c.date.slice(5, 7), 10) - 1;
        if (mIdx >= 0 && mIdx < 12) {
          invMap[mIdx] += c.amount;
        }
      }
    }

    const maxMonth = year === now.getFullYear() ? now.getMonth() + 1 : 12;
    return Array.from({ length: maxMonth }, (_, mIdx) => ({
      key: `${year}-${pad2(mIdx + 1)}`,
      label: SHORT_MONTHS[mIdx],
      subLabel: `'${String(year).slice(-2)}`,
      incoming: monthlyIncome,
      invested: invMap[mIdx],
      outgoing: outMap[mIdx],
    }));
  }

  // Yearly mode
  const years = getAvailableYears(expenses, savingsGoals);
  return years.map((yr) => {
    let outgoing = 0;
    for (const e of matchingExpenses) {
      if (e.date.startsWith(`${yr}-`)) {
        outgoing += getExpenseEffectiveAmount(e, scope, currentUser, household);
      }
    }
    let invested = 0;
    for (const g of savingsGoals) {
      for (const c of g.contributions || []) {
        if (c.date && c.date.startsWith(`${yr}-`)) {
          if (scope === 'personal' && c.contributor !== currentUser) continue;
          invested += c.amount;
        }
      }
    }
    const monthsElapsed = yr === now.getFullYear() ? now.getMonth() + 1 : yr > now.getFullYear() ? 0 : 12;
    return {
      key: String(yr),
      label: String(yr),
      incoming: monthlyIncome * monthsElapsed,
      invested,
      outgoing,
    };
  });
};

export const formatCompactCurrency = (amount: number, currency: string): string => {
  const abs = Math.abs(Math.round(amount));
  return `${currency}${abs.toLocaleString('en-IN')}`;
};
