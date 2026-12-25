import React, { useState } from 'react';
import { useApp, CategoryIcon, getTagColor, resolveAccountIcon, isBrandIconKey } from '../context/AppContext';
import { getLocalDateString, isPersonalRecurring, isRecurringDueInMonth, isRecurringPaidForMonth, isRecurringVisibleToUser } from '../utils/dateHelpers';
import { getRootCategoryId, isCategoryOrDescendant } from '../utils/categoryHelpers';
import { CategoryDetailSheet } from './CategoryDetailSheet';
import { 
  ChevronLeft,
  ChevronRight, 
  AlertTriangle,
  Calendar,
  ArrowRightLeft,
  ArrowUpDown,
  ArrowLeft,
  MoreVertical,
  ChevronUp,
  ChevronDown,
  Tag,
  Bell,
  MoreHorizontal,
  PlusCircle,
  MinusCircle,
  Sparkles,
  Gauge,
  Scale,
  FolderHeart,
  Receipt,
  PieChart,
  PiggyBank
} from 'lucide-react';
import { CashewDonutChart } from './CashewDonutChart';
import { CategoryProgressList } from './CategoryProgressList';
import { FoldAmount } from './FoldAmount';
import { CashFlowPage } from './CashFlowPage';
import { UI_TERMINOLOGY, getCurrencySymbol } from '../constants/appConfig';
import { IOS_HAPTIC_SWITCH_ID, isHapticEnabled, triggerNativeHaptic } from '../utils/nativeHaptics';

interface DashboardProps {
  onNavigate: (tab: string) => void;
  onNavigateToGoal?: (goalId: string) => void;
  onAddExpense: () => void;
  visibleWidgets?: string[];
  onEditExpense?: (id: string) => void;
  onBack?: () => void;
  onOpenCustomizer?: () => void;
  onAddRecurring?: () => void;
  onLogUpcomingPrefilled?: (data: any) => void;
  onOpenNotifications?: () => void;
  unreadCount?: number;
  selectedMonth?: string;
  onSelectMonth?: (month: string) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ 
  onNavigate, 
  onNavigateToGoal, 
  onAddExpense: _onAddExpense,
  visibleWidgets = [
    'netBalances',
    'monthlyCashflow',
    'circularRingBudget',
    'spendingSplit',
    'monthlyHighlights',
    'topBuckets',
    'recentSharedExpenses',
    'donutBreakdown',
    'labelsBreakdown',
    'savingsGoals',
    'upcomingRecurringBills'
  ],
  onEditExpense,
  onBack,
  onOpenCustomizer,
  onAddRecurring: _onAddRecurring,
  onLogUpcomingPrefilled,
  onOpenNotifications,
  unreadCount = 0,
  selectedMonth: propSelectedMonth,
  onSelectMonth: propOnSelectMonth
}) => {
  const { 
    currentUser, 
    household, 
    expenses, 
    savingsGoals, 
    budgets, 
    getBalances,
    recurringExpenses,
    categories,
    buckets,
    accounts,
    formatMoney,
    focusGoalId,
    profile
  } = useApp();

  const isSolo = profile?.status === 'solo';
  const hapticsEnabled = isHapticEnabled();
  const [cashFlowOpen, setCashFlowOpen] = useState(false);

  const getCategoryColor = (catId: string) => {
    return categories.find(c => c.id === catId)?.color || '#6b7280';
  };
  const getCategoryIcon = (catId: string, size = 16) => {
    const cat = categories.find(c => c.id === catId);
    return <CategoryIcon icon={cat?.icon || '🏷️'} size={size} color="var(--text-primary)" />;
  };
  const getCategoryName = (catId: string) => {
    return categories.find(c => c.id === catId)?.name || catId;
  };

  const partnerName = currentUser === 'A' ? household.nameB : household.nameA;
  const cSign = household.currency || '₹';

  // 1. FILTER FOR PRIVACY AND GIFTS
  const visibleExpenses = expenses.filter((expense) => {
    if (expense.visibility === 'private') {
      return expense.paidBy === currentUser;
    }
    if (expense.visibility === 'gift') {
      return expense.paidBy === currentUser;
    }
    return true; // shared
  });

  const todayStr = getLocalDateString();
  const currentCalendarMonth = todayStr.substring(0, 7);

  // Extract all unique months from visible expenses (descending)
  const uniqueMonths = Array.from(
    new Set([
      currentCalendarMonth,
      '2026-06',
      '2026-05',
      ...visibleExpenses.filter(e => e.date).map(e => e.date.substring(0, 7))
    ])
  ).sort((a, b) => b.localeCompare(a));

  // Month navigation state: defaults to current calendar month or latest expense month, whichever is newer
  const [localSelectedMonth, setLocalSelectedMonth] = useState<string>(() => {
    const latestMonth = expenses.reduce((latest, e) => {
      return e.date && e.date.substring(0, 7) > latest ? e.date.substring(0, 7) : latest;
    }, currentCalendarMonth);
    return latestMonth > currentCalendarMonth ? latestMonth : currentCalendarMonth;
  });

  const selectedMonth = propSelectedMonth || localSelectedMonth;
  const setSelectedMonth = propOnSelectMonth || setLocalSelectedMonth;

  const [expandedUpcoming, setExpandedUpcoming] = useState(false);

  const [yStr, mStrNum] = selectedMonth.split('-');
  const selectedMonthName = new Date(parseInt(yStr), parseInt(mStrNum) - 1, 1).toLocaleDateString('en-US', { month: 'long' });



  const allTimeBalances = getBalances();
  const monthlyBalances = getBalances(undefined, selectedMonth);


  // Dynamic Upcoming Bills based on unpaid active obligations due in selectedMonth
  const upcomingBills = recurringExpenses.filter(re => {
    if (!re.isActive) return false;
    if (!isRecurringVisibleToUser(re, currentUser)) return false;
    if (!isRecurringDueInMonth(re, selectedMonth, expenses)) return false;
    if (re.skippedMonths?.includes(selectedMonth)) return false;
    return !isRecurringPaidForMonth(re, expenses, selectedMonth);
  });

  const getFormattedDueDateText = (dueDateDay: number) => {
    const [yearStr, monthStr] = selectedMonth.split('-');
    const dateObj = new Date(parseInt(yearStr), parseInt(monthStr) - 1, dueDateDay);
    return dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  // Calculate this month's stats dynamically based on selectedMonth
  const currentMonthStr = selectedMonth;
  
  // Total shared spent this month
  const totalSharedSpent = monthlyBalances.totalSharedExpenses;

  // My personal spent this month (including gifts)
  const myPersonalSpentThisMonth = monthlyBalances.totalPersonalExpenses;

  // Total cashflow this month overall (from current user perspective)
  const mySharedShare = monthlyBalances.shares[currentUser];

  // Monthly savings contributions (total from A and B this month)
  const totalSavingsThisMonth = savingsGoals.reduce((sum, goal) => {
    const monthContributions = goal.contributions
      .filter(c => c.date.startsWith(currentMonthStr))
      .reduce((s, c) => s + c.amount, 0);
    return sum + monthContributions;
  }, 0);

  const mySavingsThisMonth = savingsGoals.reduce((sum, goal) => {
    const monthContributions = goal.contributions
      .filter(c => c.date.startsWith(currentMonthStr) && c.contributor === currentUser)
      .reduce((s, c) => s + c.amount, 0);
    return sum + monthContributions;
  }, 0);

  // Recent 3 shared expenses (visible to both)
  const recentSharedExpenses = visibleExpenses
    .filter(e => e.visibility === 'shared')
    .slice(0, 3);

  // Total budget limit sum
  const activeBudgets = budgets.filter(b => !b.endMonth || selectedMonth <= b.endMonth);
  const totalBudgetLimit = activeBudgets.reduce((sum, b) => sum + b.limit, 0);
  const totalSpentAgainstBudgets = totalSharedSpent + myPersonalSpentThisMonth;

  const remainingBudget = totalBudgetLimit - totalSpentAgainstBudgets;
  const budgetPercentage = totalBudgetLimit > 0 ? (totalSpentAgainstBudgets / totalBudgetLimit) * 100 : 0;
  
  // Circle ring stroke parameters
  const radius = 15.915;
  const strokeDashoffset = 100 - Math.min(budgetPercentage, 100);

  // Circle color
  const gaugeColor = budgetPercentage >= 100 
    ? 'var(--coral)' 
    : budgetPercentage >= 80 
      ? 'var(--amber)' 
      : 'var(--primary)';

  // Budget warnings (categories close to or exceeding budget)
  const budgetStatus = activeBudgets.map(b => {
    let spent = 0;
    if (b.type === 'shared') {
      spent = visibleExpenses
        .filter(e => isCategoryOrDescendant(e.category, b.category, categories) && e.date.startsWith(currentMonthStr) && e.visibility === 'shared')
        .reduce((sum, e) => sum + e.amount, 0);
    } else {
      spent = visibleExpenses
        .filter(e => isCategoryOrDescendant(e.category, b.category, categories) && e.date.startsWith(currentMonthStr) && e.visibility !== 'shared' && e.paidBy === currentUser)
        .reduce((sum, e) => sum + e.amount, 0);
    }
    const percent = b.limit > 0 ? (spent / b.limit) * 100 : 0;
    return { 
      ...b, 
      categoryName: getCategoryName(b.category),
      categoryIcon: getCategoryIcon(b.category),
      spent, 
      percent 
    };
  }).filter(b => b.percent >= 80);

  // --- OUTGOING BREAKDOWN CALCULATIONS ---
  const monthExpenses = visibleExpenses.filter(e => e.date.startsWith(selectedMonth));

  const totalOutgoing = monthExpenses
    .filter(e => !e.isSettlement)
    .reduce((sum, e) => sum + e.amount, 0);

  // Fold Spent (tdy / wk / mth) calculations
  const todayDateObj = new Date(todayStr + 'T00:00:00');
  const weekAgoObj = new Date(todayDateObj);
  weekAgoObj.setDate(weekAgoObj.getDate() - 6);
  const weekAgoStr = `${weekAgoObj.getFullYear()}-${String(weekAgoObj.getMonth() + 1).padStart(2, '0')}-${String(weekAgoObj.getDate()).padStart(2, '0')}`;

  const spentToday = visibleExpenses
    .filter(e => !e.isSettlement && e.date === todayStr)
    .reduce((sum, e) => sum + e.amount, 0);

  const spentThisWeek = visibleExpenses
    .filter(e => !e.isSettlement && e.date >= weekAgoStr && e.date <= todayStr)
    .reduce((sum, e) => sum + e.amount, 0);

  // Spending Split Gauge calculations
  const monthlySettlements = monthExpenses.filter(e => e.isSettlement);
  const settlementsA = monthlySettlements.filter(e => e.paidBy === 'A').reduce((sum, e) => sum + e.amount, 0);
  const settlementsB = monthlySettlements.filter(e => e.paidBy === 'B').reduce((sum, e) => sum + e.amount, 0);

  const spentA_raw = visibleExpenses
    .filter(e => e.date.startsWith(selectedMonth) && !e.isSettlement && e.visibility === 'shared' && e.paidBy === 'A')
    .reduce((sum, e) => sum + e.amount, 0);

  const spentB_raw = visibleExpenses
    .filter(e => e.date.startsWith(selectedMonth) && !e.isSettlement && e.visibility === 'shared' && e.paidBy === 'B')
    .reduce((sum, e) => sum + e.amount, 0);

  const spentA = spentA_raw + settlementsA - settlementsB;
  const spentB = spentB_raw + settlementsB - settlementsA;

  const spentA_clamped = Math.max(0, spentA);
  const spentB_clamped = Math.max(0, spentB);
  const totalSpentBoth = spentA_clamped + spentB_clamped;
  const pctA = totalSpentBoth > 0 ? (spentA_clamped / totalSpentBoth) * 100 : 50;
  const pctB = totalSpentBoth > 0 ? (spentB_clamped / totalSpentBoth) * 100 : 50;

  const [drillCategoryId, setDrillCategoryId] = useState<string | null>(null);

  const categorySpentMap: Record<string, number> = {};
  const categoryCountMap: Record<string, number> = {};
  monthExpenses
    .filter(e => !e.isSettlement)
    .forEach((e) => {
      const rootId = getRootCategoryId(e.category, categories);
      categorySpentMap[rootId] = (categorySpentMap[rootId] || 0) + e.amount;
      categoryCountMap[rootId] = (categoryCountMap[rootId] || 0) + 1;
    });

  const categoryData = Object.entries(categorySpentMap)
    .map(([category, amount]) => ({
      category,
      amount,
      count: categoryCountMap[category] || 0,
      percentage: totalOutgoing > 0 ? (amount / totalOutgoing) * 100 : 0
    }))
    .sort((a, b) => b.amount - a.amount);

  // Labels/Tags calculations
  const tagSpentMap: Record<string, number> = {};
  const tagCountMap: Record<string, number> = {};
  monthExpenses
    .filter(e => !e.isSettlement && e.tags && e.tags.length > 0)
    .forEach((e) => {
      e.tags!.forEach((tag) => {
        tagSpentMap[tag] = (tagSpentMap[tag] || 0) + e.amount;
        tagCountMap[tag] = (tagCountMap[tag] || 0) + 1;
      });
    });

  const tagData = Object.entries(tagSpentMap)
    .map(([tag, amount]) => ({
      tag,
      amount,
      count: tagCountMap[tag] || 0,
      percentage: totalOutgoing > 0 ? (amount / totalOutgoing) * 100 : 0,
      color: getTagColor(tag)
    }))
    .sort((a, b) => b.amount - a.amount);

  // --- DAYS LEFT IN SELECTED MONTH ---
  const today = new Date();
  const [selYear, selMon] = selectedMonth.split('-').map(Number);
  const isCurrentMonth = today.getFullYear() === selYear && today.getMonth() + 1 === selMon;
  const lastDayOfMonth = new Date(selYear, selMon, 0).getDate();
  const daysLeft = isCurrentMonth ? lastDayOfMonth - today.getDate() : null;

  // --- SPLIT BAR expanded state ---
  const [splitExpanded, setSplitExpanded] = useState(false);

  const formatMonth = (mStr: string) => {
    const [year, month] = mStr.split('-');
    const date = new Date(parseInt(year), parseInt(month) - 1, 1);
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  };

  const handlePrevMonth = () => {
    const idx = uniqueMonths.indexOf(selectedMonth);
    if (idx < uniqueMonths.length - 1) {
      setSelectedMonth(uniqueMonths[idx + 1]);
    }
  };

  const handleNextMonth = () => {
    const idx = uniqueMonths.indexOf(selectedMonth);
    if (idx > 0) {
      setSelectedMonth(uniqueMonths[idx - 1]);
    }
  };

  // Helper to calculate total spent in a bucket for the selected month
  const getBucketTotalSpent = (bucketId: string) => {
    return visibleExpenses
      .filter(e => e.bucketId === bucketId && e.date.startsWith(selectedMonth))
      .reduce((sum, e) => sum + e.amount, 0);
  };

  // Filter buckets to only include user's personal buckets or shared buckets
  const visibleBuckets = buckets.filter(b => {
    if (b.type === 'personal') {
      return !b.createdBy || b.createdBy === currentUser;
    }
    return true;
  });

  // Calculate total spent across all buckets for the selected month
  const totalBucketSpending = visibleBuckets
    .filter(b => b.status === 'active')
    .reduce((sum, b) => sum + getBucketTotalSpent(b.id), 0) || 1;

  // Get top buckets sorted by spent amount descending
  const topBucketsList = visibleBuckets
    .filter(b => b.status === 'active')
    .map(b => {
      const spent = getBucketTotalSpent(b.id);
      const pct = (spent / totalBucketSpending) * 100;
      return { ...b, spent, pct };
    })
    .sort((a, b) => b.spent - a.spent)
    .slice(0, 4); // show top 4 buckets

  return (
    <div className="dashboard-container animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.65rem' }}>
      
      {/* Merged Header — month nav + customizer in one row */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
        {/* Left: back arrow (if shown) + prev month */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              style={{ background: 'none', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', padding: '0.25rem', display: 'flex', alignItems: 'center', borderRadius: '50%' }}
            >
              <ArrowLeft size={20} />
            </button>
          )}
          <label
            htmlFor={uniqueMonths.indexOf(selectedMonth) !== uniqueMonths.length - 1 && hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
            role="button"
            tabIndex={uniqueMonths.indexOf(selectedMonth) === uniqueMonths.length - 1 ? -1 : 0}
            aria-disabled={uniqueMonths.indexOf(selectedMonth) === uniqueMonths.length - 1}
            onClick={() => {
              if (uniqueMonths.indexOf(selectedMonth) === uniqueMonths.length - 1) return;
              triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
              handlePrevMonth();
            }}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && uniqueMonths.indexOf(selectedMonth) !== uniqueMonths.length - 1) {
                e.preventDefault();
                triggerNativeHaptic('light', hapticsEnabled);
                handlePrevMonth();
              }
            }}
            style={{
              color: 'var(--text-primary)',
              cursor: uniqueMonths.indexOf(selectedMonth) === uniqueMonths.length - 1 ? 'default' : 'pointer',
              padding: '0.3rem 0.4rem',
              opacity: uniqueMonths.indexOf(selectedMonth) === uniqueMonths.length - 1 ? 0.25 : 1,
              display: 'flex',
              alignItems: 'center',
              touchAction: 'manipulation',
              userSelect: 'none',
              WebkitUserSelect: 'none',
            }}
            aria-label="Previous month"
          >
            <ChevronLeft size={18} />
          </label>
        </div>

        {/* Centre: month name as the page title */}
        <h2 style={{
          fontSize: '1.35rem',
          fontFamily: 'var(--font-title)',
          fontWeight: 800,
          margin: 0,
          letterSpacing: '-0.02em',
          color: 'var(--text-primary)'
        }}>
          {formatMonth(selectedMonth)}
        </h2>

        {/* Right: next month + customizer */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
          <label
            htmlFor={uniqueMonths.indexOf(selectedMonth) !== 0 && hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
            role="button"
            tabIndex={uniqueMonths.indexOf(selectedMonth) === 0 ? -1 : 0}
            aria-disabled={uniqueMonths.indexOf(selectedMonth) === 0}
            onClick={() => {
              if (uniqueMonths.indexOf(selectedMonth) === 0) return;
              triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
              handleNextMonth();
            }}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && uniqueMonths.indexOf(selectedMonth) !== 0) {
                e.preventDefault();
                triggerNativeHaptic('light', hapticsEnabled);
                handleNextMonth();
              }
            }}
            style={{
              color: 'var(--text-primary)',
              cursor: uniqueMonths.indexOf(selectedMonth) === 0 ? 'default' : 'pointer',
              padding: '0.3rem 0.4rem',
              opacity: uniqueMonths.indexOf(selectedMonth) === 0 ? 0.25 : 1,
              display: 'flex',
              alignItems: 'center',
              touchAction: 'manipulation',
              userSelect: 'none',
              WebkitUserSelect: 'none',
            }}
            aria-label="Next month"
          >
            <ChevronRight size={18} />
          </label>
          {onOpenNotifications && (
            <label
              htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
              role="button"
              tabIndex={0}
              onClick={() => {
                triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                onOpenNotifications();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  triggerNativeHaptic('light', hapticsEnabled);
                  onOpenNotifications();
                }
              }}
              style={{ color: 'var(--text-secondary)', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '0.25rem', position: 'relative', touchAction: 'manipulation', userSelect: 'none', WebkitUserSelect: 'none' }}
              aria-label="Open notifications"
            >
              <Bell size={20} />
              {unreadCount > 0 && (
                <span style={{
                  position: 'absolute',
                  top: '-2px',
                  right: '-2px',
                  background: 'var(--coral, #ef4444)',
                  color: 'white',
                  fontSize: '0.62rem',
                  fontWeight: 700,
                  borderRadius: '50%',
                  minWidth: '15px',
                  height: '15px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '0 2px',
                  boxShadow: '0 0 0 2px var(--bg-card)'
                }}>
                  {unreadCount}
                </span>
              )}
            </label>
          )}
          {onOpenCustomizer && (
            <label
              htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
              role="button"
              tabIndex={0}
              onClick={() => {
                triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                onOpenCustomizer();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  triggerNativeHaptic('light', hapticsEnabled);
                  onOpenCustomizer();
                }
              }}
              style={{ color: 'var(--text-secondary)', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '0.25rem', touchAction: 'manipulation', userSelect: 'none', WebkitUserSelect: 'none' }}
              aria-label="Customize dashboard"
            >
              <MoreVertical size={20} />
            </label>
          )}
        </div>
      </div>

      {cashFlowOpen && (
        <CashFlowPage
          open={cashFlowOpen}
          initialScope={isSolo ? 'personal' : 'together'}
          selectedMonth={selectedMonth}
          onEditExpense={onEditExpense}
          onClose={() => setCashFlowOpen(false)}
        />
      )}

      {(() => {
        const renderWidgetHeader = (
          icon: React.ReactNode,
          title: string,
          rightAction?: React.ReactNode
        ) => (
          <div className="fold-widget-header">
            <span style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              fontSize: '0.96rem',
              fontWeight: 600,
              color: 'var(--text-secondary)',
              letterSpacing: '-0.01em',
              fontFamily: 'var(--font-sans)'
            }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', color: 'var(--text-secondary)', flexShrink: 0 }}>
                {icon}
              </span>
              <span>{title}</span>
            </span>
            {rightAction}
          </div>
        );

        const renderWidgetMoreBtn = (onClick: () => void, ariaLabel: string) => (
          <label
            htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
            role="button"
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation();
              triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
              onClick();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                triggerNativeHaptic('light', hapticsEnabled);
                onClick();
              }
            }}
            style={{
              color: 'var(--primary)',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              padding: '0.15rem 0.2rem',
              touchAction: 'manipulation',
              userSelect: 'none',
              WebkitUserSelect: 'none',
            }}
            aria-label={ariaLabel}
          >
            <MoreHorizontal size={18} />
          </label>
        );

        const activeWidgets = isSolo
          ? visibleWidgets.filter(w => w !== 'netBalances' && w !== 'spendingSplit' && w !== 'monthlyHighlights')
          : visibleWidgets;
        return activeWidgets.map((widgetId) => {
          switch (widgetId) {
          case 'monthlyHighlights': {
            const currentMonthExpenses = expenses.filter(
              (e) => e.date && e.date.startsWith(selectedMonth) && !e.isSettlement
            );

            const diningCat = categories.find(c => {
              const n = c.name.toLowerCase();
              return n.includes('dining') || n.includes('restaurant') || n.includes('food') || n.includes('cafe');
            });
            const diningCatId = diningCat?.id || 'cat-dining';

            const travelCat = categories.find(c => {
              const n = c.name.toLowerCase();
              return n.includes('travel') || n.includes('trip') || n.includes('flight') || n.includes('vacation');
            });
            const travelCatId = travelCat?.id || 'cat-travel';

            const entCat = categories.find(c => {
              const n = c.name.toLowerCase();
              return n.includes('entertainment') || n.includes('fun') || n.includes('movie') || n.includes('show') || n.includes('leisure');
            });
            const entCatId = entCat?.id || 'cat-ent';

            const dinnerDates = currentMonthExpenses.filter(e => e.category === diningCatId || e.category === 'cat-dining').length;
            const trips = currentMonthExpenses.filter(e => e.category === travelCatId || e.category === 'cat-travel').length;
            const coffeeRuns = currentMonthExpenses.filter(e => {
              const titleLower = e.title.toLowerCase();
              return titleLower.includes('coffee') || titleLower.includes('cafe') || titleLower.includes('starbucks') || titleLower.includes('tea') || titleLower.includes('boba');
            }).length;
            const moviesFun = currentMonthExpenses.filter(e => e.category === entCatId || e.category === 'cat-ent').length;

            const totalHighlights = dinnerDates + trips + coffeeRuns + moviesFun;

            return (
              <div key="monthlyHighlights" className="fold-widget-frame">
                {renderWidgetHeader(
                  <Sparkles size={15} />,
                  "This Month's Highlights",
                  <span className="fold-tag-pill">Memories</span>
                )}

                {totalHighlights === 0 ? (
                  <div className="fold-inner-card" style={{
                    padding: '1.15rem 0.75rem',
                    textAlign: 'center',
                    fontSize: '0.78rem',
                    color: 'var(--text-muted)',
                    lineHeight: 1.4,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '0.35rem'
                  }}>
                    <span>No shared highlights recorded yet for this month.</span>
                    <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>Go out on a date! 🍕</span>
                  </div>
                ) : (
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(2, 1fr)',
                    gap: '0.55rem',
                    padding: '0.85rem'
                  }}>
                    {[
                      { emoji: '🍔', count: dinnerDates, label: `Dinner Date${dinnerDates !== 1 ? 's' : ''}`, bg: 'rgba(245, 158, 11, 0.12)' },
                      { emoji: '☕', count: coffeeRuns, label: `Coffee Run${coffeeRuns !== 1 ? 's' : ''}`, bg: 'rgba(139, 92, 246, 0.12)' },
                      { emoji: '✈️', count: trips, label: `Getaway${trips !== 1 ? 's' : ''}`, bg: 'rgba(16, 185, 129, 0.12)' },
                      { emoji: '🍿', count: moviesFun, label: `Movie Night${moviesFun !== 1 ? 's' : ''}`, bg: 'rgba(244, 63, 94, 0.12)' }
                    ].map((h) => (
                      <div key={h.label} style={{
                        background: 'var(--bg-well)',
                        borderRadius: '14px',
                        padding: '0.7rem 0.8rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.65rem'
                      }}>
                        <div style={{
                          width: '34px',
                          height: '34px',
                          borderRadius: '11px',
                          background: h.bg,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '1.05rem',
                          flexShrink: 0
                        }}>
                          {h.emoji}
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          <span className="tabular" style={{ fontSize: '1.15rem', fontWeight: 800, fontFamily: 'var(--font-title)', color: 'var(--text-primary)', lineHeight: 1.1 }}>
                            {h.count}
                          </span>
                          <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                            {h.label}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          }
          case 'netBalances': {
            const monthNameStr = new Date(selectedMonth + '-01T00:00:00').toLocaleDateString('en-US', { month: 'short' });
            const isOwed = allTimeBalances.totalOwed > 0;
            const totalAmt = Math.round(Math.abs(allTimeBalances.totalOwed));
            const isSettled = totalAmt === 0;
            const currentUserName = currentUser === 'A' ? household.nameA : household.nameB;

            const debtorText = isSettled
              ? "You're all settled!"
              : (isOwed
                  ? `${partnerName} owes ${currentUserName}`
                  : `${currentUserName} owes ${partnerName}`);

            const monthSharedExps = visibleExpenses.filter(e => e.date && e.date.startsWith(selectedMonth) && e.visibility === 'shared');
            let monthPaidUser = 0;
            let monthShareUser = 0;
            let monthSettlementsNetUser = 0;

            monthSharedExps.forEach(e => {
              if (e.isSettlement) {
                if (e.paidBy === currentUser) monthSettlementsNetUser += e.amount;
                else monthSettlementsNetUser -= e.amount;
              } else {
                if (e.paidBy === currentUser) monthPaidUser += e.amount;
                const extA = e.splitDetails?.A;
                const extB = e.splitDetails?.B;
                const totalDetails = (extA !== undefined && extB !== undefined) ? (extA + extB) : 0;
                let shareUser = 0;
                if (totalDetails > 0) {
                  const userVal = currentUser === 'A' ? extA : extB;
                  shareUser = e.amount * (userVal / totalDetails);
                } else {
                  const totalInc = household.incomeA + household.incomeB;
                  const userInc = currentUser === 'A' ? household.incomeA : household.incomeB;
                  shareUser = e.amount * (totalInc > 0 ? userInc / totalInc : 0.5);
                }
                monthShareUser += shareUser;
              }
            });

            const monthNet = (monthPaidUser - monthShareUser) + monthSettlementsNetUser;

            return (
              <div key="netBalances" className="fold-widget-frame">
                {renderWidgetHeader(
                  <ArrowRightLeft size={15} />,
                  'Couple Pulse',
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <button
                      type="button"
                      onClick={() => onNavigate('ledger')}
                      className="fold-tag-pill"
                      style={{ cursor: 'pointer', background: 'var(--bg-card)' }}
                    >
                      {monthNameStr}
                    </button>
                    {renderWidgetMoreBtn(() => onNavigate('ledger'), 'Open Couple Pulse details')}
                  </div>
                )}

                <div className="fold-inner-card" style={{ padding: '1.1rem 1.15rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                  {/* Hero Balance + Partner Avatars */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', minWidth: 0 }}>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 700 }}>
                        {isSettled ? 'Balance Status' : 'Outstanding Balance'}
                      </span>
                      <span style={{ fontFamily: 'var(--font-title)', fontSize: '1rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                        {debtorText}
                      </span>
                      <div style={{ marginTop: '0.22rem' }}>
                        <FoldAmount
                          value={totalAmt}
                          sign=""
                          overridePrecision={0}
                          fontSize="2.2rem"
                          color={isSettled ? 'var(--semantic-positive)' : 'var(--text-primary)'}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                      <div style={{
                        width: '34px',
                        height: '34px',
                        borderRadius: '50%',
                        background: 'var(--fold-navy-btn)',
                        color: '#ffffff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 700,
                        fontSize: '0.8rem',
                        border: '2px solid var(--bg-card)'
                      }}>
                        {household.nameA ? household.nameA[0] : 'A'}
                      </div>
                      {!isSolo && (
                        <div style={{
                          width: '34px',
                          height: '34px',
                          borderRadius: '50%',
                          background: 'var(--bg-well)',
                          color: 'var(--text-primary)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 700,
                          fontSize: '0.8rem',
                          border: '2px solid var(--bg-card)',
                          marginLeft: '-10px',
                          position: 'relative',
                          zIndex: 1
                        }}>
                          {household.nameB ? household.nameB[0] : 'B'}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Single Net Shift Status Pill */}
                  <div>
                    <span
                      className="fold-tag-pill"
                      style={{
                        fontSize: '0.78rem',
                        padding: '0.26rem 0.65rem',
                        color: monthNet > 0 ? 'var(--semantic-positive)' : monthNet < 0 ? 'var(--semantic-negative)' : 'var(--text-secondary)',
                        background: monthNet > 0 ? 'var(--semantic-positive-bg)' : monthNet < 0 ? 'var(--semantic-negative-bg)' : 'var(--bg-well)',
                        borderColor: monthNet > 0 ? 'var(--semantic-positive-border)' : monthNet < 0 ? 'var(--semantic-negative-border)' : 'var(--border-color)'
                      }}
                    >
                      {monthNet > 0
                        ? `+${formatMoney(Math.round(monthNet), 0)} net shift in ${monthNameStr}`
                        : monthNet < 0
                          ? `-${formatMoney(Math.round(Math.abs(monthNet)), 0)} net shift in ${monthNameStr}`
                          : `Balanced in ${monthNameStr}`}
                    </span>
                  </div>
                </div>

                {/* Focused Action Footer */}
                {!isSolo && (
                  <div style={{ display: 'flex', gap: '0.55rem', padding: '0 1.15rem 1.05rem 1.15rem' }}>
                    <button
                      type="button"
                      className="fold-pill-navy"
                      style={{ flex: 1, justifyContent: 'center', borderRadius: '14px', padding: '0.68rem 0.95rem', fontSize: '0.84rem' }}
                      onClick={() => onNavigate('settle_ledger')}
                    >
                      Settle Ledger
                    </button>
                    <button
                      type="button"
                      className="fold-pill-tertiary"
                      style={{ flex: 1, justifyContent: 'center', borderRadius: '14px', padding: '0.68rem 0.95rem', fontSize: '0.84rem' }}
                      onClick={() => onNavigate('ledger')}
                    >
                      View Activity
                    </button>
                  </div>
                )}
              </div>
            );
          }

          case 'monthlyCashflow': {
            const monthYearLabel = new Date(selectedMonth + '-01T00:00:00').toLocaleDateString('en-US', {
              month: 'short',
              year: 'numeric'
            });
            const activeAccs = accounts.filter(a => a.status !== 'archived');
            const accountTxCounts: Record<string, number> = {};
            const accountSpendMap: Record<string, number> = {};
            monthExpenses.forEach(e => {
              if (!e.isSettlement && e.accountId) {
                accountTxCounts[e.accountId] = (accountTxCounts[e.accountId] || 0) + 1;
                accountSpendMap[e.accountId] = (accountSpendMap[e.accountId] || 0) + e.amount;
              }
            });
            const sortedAccs = [...activeAccs].sort((a, b) => {
              const countDiff = (accountTxCounts[b.id] || 0) - (accountTxCounts[a.id] || 0);
              if (countDiff !== 0) return countDiff;
              return (accountSpendMap[b.id] || 0) - (accountSpendMap[a.id] || 0);
            });
            const nonSettlementCount = monthExpenses.filter(e => !e.isSettlement).length;
            const topCashflowCategories = categoryData.slice(0, 5);
            const maxCatAmt = Math.max(1, ...topCashflowCategories.map(c => c.amount));

            return (
              <div key="monthlyCashflow" className="fold-widget-frame">
                {renderWidgetHeader(
                  <ArrowUpDown size={15} />,
                  'Cash Flow',
                  renderWidgetMoreBtn(() => {
                    triggerNativeHaptic('light', hapticsEnabled);
                    setCashFlowOpen(true);
                  }, 'Open Cash Flow')
                )}

                <div
                  className="fold-inner-card"
                  onClick={() => {
                    triggerNativeHaptic('light', hapticsEnabled);
                    setCashFlowOpen(true);
                  }}
                  style={{ padding: '1.05rem 1.05rem 0.95rem 1.05rem', display: 'flex', flexDirection: 'column', gap: '0.9rem', cursor: 'pointer' }}
                >
                  {/* Period Title + Share Pill */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ fontFamily: 'var(--font-title)', fontSize: '0.98rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                      {monthYearLabel}
                    </span>
                    {!isSolo ? (
                      <span className="fold-tag-pill tabular" style={{ fontSize: '0.76rem', padding: '0.24rem 0.65rem' }}>
                        Your share: {formatMoney(Math.round(mySharedShare), 0)}
                      </span>
                    ) : (
                      <span className="fold-tag-pill tabular" style={{ fontSize: '0.76rem', padding: '0.24rem 0.65rem' }}>
                        {nonSettlementCount} {nonSettlementCount === 1 ? 'tx' : 'txs'}
                      </span>
                    )}
                  </div>

                  {/* Usage-Sorted Payment Accounts Strip */}
                  {sortedAccs.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', alignItems: 'center' }}>
                      {sortedAccs.slice(0, 7).map(acc => {
                        const txCount = accountTxCounts[acc.id] || 0;
                        const accDisplayIcon = resolveAccountIcon(acc, '💳');
                        const isBankBadge = isBrandIconKey(accDisplayIcon);
                        return (
                          <div
                            key={acc.id}
                            title={`${acc.name}${txCount > 0 ? ` (${txCount})` : ''}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              triggerNativeHaptic('light', hapticsEnabled);
                              onNavigate('accounts');
                            }}
                            style={{
                              position: 'relative',
                              width: '34px',
                              height: '34px',
                              borderRadius: '10px',
                              background: 'var(--bg-well)',
                              border: '1px solid var(--border-color)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer',
                              opacity: txCount > 0 ? 1 : 0.45,
                              transition: 'opacity 0.16s ease'
                            }}
                          >
                            <CategoryIcon icon={accDisplayIcon} size={isBankBadge ? 21 : 15} color="var(--text-primary)" />
                            {txCount > 0 && (
                              <span
                                className="tabular"
                                style={{
                                  position: 'absolute',
                                  top: '-5px',
                                  right: '-5px',
                                  minWidth: '15px',
                                  height: '15px',
                                  borderRadius: '9999px',
                                  background: 'var(--bg-card)',
                                  border: '1px solid var(--border-color)',
                                  color: 'var(--text-secondary)',
                                  fontSize: '0.55rem',
                                  fontWeight: 700,
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  padding: '0 3px',
                                  boxShadow: 'var(--shadow-sm)',
                                }}
                              >
                                {txCount}
                              </span>
                            )}
                          </div>
                        );
                      })}
                      {sortedAccs.length > 7 && (
                        <div
                          onClick={() => {
                            triggerNativeHaptic('light', hapticsEnabled);
                            onNavigate('accounts');
                          }}
                          style={{
                            height: '34px',
                            padding: '0 0.55rem',
                            borderRadius: '10px',
                            background: 'var(--bg-well)',
                            border: '1px solid var(--border-color)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            color: 'var(--text-secondary)',
                            cursor: 'pointer'
                          }}
                        >
                          +{sortedAccs.length - 7}
                        </div>
                      )}
                    </div>
                  )}

                  {/* 2 Side-by-Side Metric Cards (Matched to Trends Saved / Outgoing Palette) */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
                    <div
                      onClick={() => {
                        triggerNativeHaptic('light', hapticsEnabled);
                        onNavigate('savings');
                      }}
                      style={{
                        background: 'var(--bg-card)',
                        border: '1px solid var(--border-color)',
                        borderRadius: '16px',
                        padding: '0.88rem 0.95rem',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.28rem',
                        cursor: 'pointer',
                        minWidth: 0
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                        <PlusCircle size={14} style={{ color: '#13b145', flexShrink: 0 }} />
                        <span>Saved</span>
                      </span>
                      <FoldAmount
                        value={Math.round(totalSavingsThisMonth)}
                        sign={totalSavingsThisMonth > 0 ? '+' : ''}
                        overridePrecision={0}
                        fontSize="1.48rem"
                        color="var(--text-primary)"
                      />
                      <span className="tabular" style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {!isSolo ? `You: ${formatMoney(Math.round(mySavingsThisMonth), 0)}` : 'Goal contributions'}
                      </span>
                    </div>

                    <div
                      onClick={() => {
                        triggerNativeHaptic('light', hapticsEnabled);
                        onNavigate('ledger');
                      }}
                      style={{
                        background: 'var(--bg-card)',
                        border: '1px solid var(--border-color)',
                        borderRadius: '16px',
                        padding: '0.88rem 0.95rem',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.28rem',
                        cursor: 'pointer',
                        minWidth: 0
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                        <MinusCircle size={14} style={{ color: '#f05243', flexShrink: 0 }} />
                        <span>Outgoing</span>
                      </span>
                      <FoldAmount
                        value={Math.round(totalOutgoing)}
                        sign=""
                        overridePrecision={0}
                        fontSize="1.48rem"
                        color="var(--text-primary)"
                      />
                      <span className="tabular" style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {!isSolo
                          ? `Pers: ${formatMoney(Math.round(myPersonalSpentThisMonth), 0)}`
                          : `${nonSettlementCount} ${nonSettlementCount === 1 ? 'expense' : 'expenses'}`}
                      </span>
                    </div>
                  </div>

                  {/* Fold Horizontal Pill-Bar Category List */}
                  {topCashflowCategories.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.42rem', marginTop: '0.1rem' }}>
                      {topCashflowCategories.map((c) => {
                        const barWidthPct = c.amount > 0 ? Math.max(12, (c.amount / maxCatAmt) * 56) : 0;
                        return (
                          <div
                            key={c.category}
                            onClick={() => {
                              triggerNativeHaptic('light', hapticsEnabled);
                              onNavigate('ledger');
                            }}
                            style={{
                              position: 'relative',
                              height: '38px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              padding: '0 0.25rem 0 0.78rem',
                              gap: '0.75rem',
                              cursor: 'pointer'
                            }}
                          >
                            {/* Soft Fold Capsule Background Bar proportional to spend */}
                            <div
                              style={{
                                position: 'absolute',
                                left: 0,
                                top: '2px',
                                bottom: '2px',
                                width: `${barWidthPct}%`,
                                background: 'var(--fold-pill-bg)',
                                borderRadius: '10px',
                                zIndex: 0,
                                transition: 'width 0.3s ease'
                              }}
                            />
                            <div style={{
                              position: 'relative',
                              zIndex: 1,
                              display: 'inline-flex',
                              alignItems: 'center',
                              minWidth: 0,
                              maxWidth: '58%'
                            }}>
                              <span style={{
                                fontFamily: 'var(--font-title)',
                                fontSize: '0.92rem',
                                fontWeight: 600,
                                color: 'var(--text-primary)',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                              }}>
                                {getCategoryName(c.category)}
                              </span>
                            </div>
                            <div style={{ position: 'relative', zIndex: 1, display: 'inline-flex', alignItems: 'baseline', flexShrink: 0 }}>
                              <FoldAmount
                                value={Math.round(c.amount)}
                                sign="-"
                                overridePrecision={0}
                                fontSize="0.94rem"
                                color="var(--text-primary)"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          }

          case 'circularRingBudget': {
            const hasBudget = totalBudgetLimit > 0;
            const centerValue = hasBudget
              ? (remainingBudget >= 0 ? remainingBudget : Math.abs(remainingBudget))
              : totalOutgoing;
            const amountString = formatMoney(centerValue, 0);
            const amountLength = amountString.length;
            const fontSizeAmount = amountLength > 10 
              ? '1.2rem' 
              : amountLength > 8 
                ? '1.4rem' 
                : '1.62rem';

            return (
              <div key="circularRingBudget" className="fold-widget-frame">
                {renderWidgetHeader(
                  <Gauge size={15} />,
                  'Spent & Budget Pulse',
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    {hasBudget ? (
                      <span className="tabular" style={{ fontSize: '0.74rem', fontWeight: 700, color: gaugeColor }}>
                        {Math.round(budgetPercentage)}% used
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onNavigate('budgets')}
                        className="fold-tag-pill"
                        style={{ cursor: 'pointer', background: 'var(--bg-card)', color: 'var(--accent)' }}
                      >
                        Set Budget
                      </button>
                    )}
                    {renderWidgetMoreBtn(() => onNavigate('budgets'), 'Open Budgets')}
                  </div>
                )}

                {/* Fold Spent (tdy / wk / mth) Bento Strip */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.45rem' }}>
                  {[
                    { label: 'tdy', val: spentToday },
                    { label: 'wk', val: spentThisWeek },
                    { label: 'mth', val: totalOutgoing }
                  ].map((s, idx) => (
                    <div key={s.label} className="fold-inner-card" style={{ padding: '0.68rem 0.78rem', display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '0.25rem' }}>
                      <FoldAmount
                        value={s.val}
                        sign=""
                        overridePrecision={0}
                        fontSize="0.95rem"
                        color={idx === 0 ? 'var(--text-primary)' : 'var(--text-secondary)'}
                      />
                      <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)' }}>{s.label}</span>
                    </div>
                  ))}
                </div>

                <div className="fold-inner-card" style={{
                  padding: '1.2rem 1.05rem',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '1rem'
                }}>
                  <div className="circle-gauge-container">
                    <svg className="circle-gauge-svg" width="100%" height="100%" viewBox="0 0 42 42">
                      <circle className="circle-gauge-bg" cx="21" cy="21" r={radius} />
                      <circle
                        className="circle-gauge-fill"
                        cx="21"
                        cy="21"
                        r={radius}
                        stroke={hasBudget ? gaugeColor : 'var(--accent)'}
                        strokeDasharray="100 100"
                        strokeDashoffset={hasBudget ? strokeDashoffset : 100}
                      />
                    </svg>
                    <div className="circle-gauge-text">
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>
                        {!hasBudget ? 'Spent' : remainingBudget >= 0 ? 'Remaining' : 'Over Limit'}
                      </span>
                      <span className="tabular" style={{ fontSize: fontSizeAmount, fontWeight: 800, color: hasBudget ? gaugeColor : 'var(--text-primary)' }}>
                        {amountString}
                      </span>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        {hasBudget ? `of ${formatMoney(totalBudgetLimit, 0)}` : 'No budget limit set'}
                      </span>
                      {daysLeft !== null && (
                        <span style={{
                          marginTop: '0.3rem',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          color: daysLeft <= 5 ? 'var(--coral)' : daysLeft <= 10 ? 'var(--amber)' : 'var(--text-muted)',
                          letterSpacing: '0.04em',
                          textTransform: 'uppercase'
                        }}>
                          {daysLeft === 0 ? 'Last day' : `${daysLeft}d left`}
                        </span>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', width: '100%', borderTop: '1px solid var(--fold-divider)', paddingTop: '0.9rem', textAlign: 'center' }}>
                    <div style={{ borderRight: '1px solid var(--fold-divider)' }}>
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>Total Spent</span>
                      <p className="tabular" style={{ fontSize: '1.18rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0.12rem 0 0 0' }}>
                        {formatMoney(hasBudget ? totalSpentAgainstBudgets : totalOutgoing, 0)}
                      </p>
                    </div>
                    <div>
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>
                        {hasBudget ? 'Usage Rate' : 'Budget Limit'}
                      </span>
                      <p className="tabular" style={{ fontSize: '1.18rem', fontWeight: 800, color: hasBudget ? gaugeColor : 'var(--text-muted)', margin: '0.12rem 0 0 0' }}>
                        {hasBudget ? `${Math.round(budgetPercentage)}%` : 'Not set'}
                      </p>
                    </div>
                  </div>

                  {budgetStatus.length > 0 && (
                    <div style={{
                      width: '100%',
                      borderTop: '1px solid var(--fold-divider)',
                      paddingTop: '0.85rem',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.65rem'
                    }}>
                      <span style={{
                        fontSize: '0.65rem',
                        color: 'var(--amber)',
                        textTransform: 'uppercase',
                        fontWeight: 700,
                        letterSpacing: '0.05em',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.25rem'
                      }}>
                        <AlertTriangle size={12} /> Budget Limit Alerts
                      </span>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                        {budgetStatus.map((b) => (
                          <div key={b.category} style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem' }}>
                              <span style={{ color: 'var(--text-secondary)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                                {b.categoryIcon}
                                <span>{b.categoryName}</span>
                              </span>
                              <span className="tabular" style={{ color: b.percent >= 100 ? 'var(--coral)' : 'var(--amber)', fontWeight: 700 }}>
                                {formatMoney(b.spent, 0)} / {formatMoney(b.limit, 0)} ({Math.round(b.percent)}%)
                              </span>
                            </div>
                            <div className="progress-container" style={{ height: '4px' }}>
                              <div
                                className="progress-bar"
                                style={{
                                  width: `${Math.min(b.percent, 100)}%`,
                                  backgroundColor: b.percent >= 100 ? 'var(--coral)' : 'var(--amber)'
                                }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          }

          case 'spendingSplit':
            return (
              <div key="spendingSplit" className="fold-widget-frame">
                {renderWidgetHeader(
                  <Scale size={15} />,
                  'Shared Spending Split',
                  renderWidgetMoreBtn(() => setSplitExpanded(prev => !prev), 'Toggle exact amounts')
                )}

                <div
                  className="fold-inner-card"
                  style={{ padding: '0.95rem 1.05rem', display: 'flex', flexDirection: 'column', gap: '0.55rem', cursor: 'pointer' }}
                  onClick={() => setSplitExpanded(prev => !prev)}
                  role="button"
                  aria-expanded={splitExpanded}
                  title="Tap to see exact amounts"
                >
                  <div style={{
                    height: '10px',
                    borderRadius: 'var(--radius-full)',
                    background: 'var(--fold-tray-bg)',
                    display: 'flex',
                    overflow: 'hidden',
                    width: '100%'
                  }}>
                    <div style={{
                      width: `${pctA}%`,
                      background: 'var(--accent)',
                      transition: 'width 0.3s ease'
                    }} />
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.1rem' }}>
                    <span className="tabular" style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--accent)', display: 'flex', alignItems: 'center', gap: '0.28rem' }}>
                      <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--accent)', flexShrink: 0 }} />
                      {household.nameA} · {Math.round(pctA)}%
                    </span>
                    <span className="tabular" style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.28rem' }}>
                      {Math.round(pctB)}% · {household.nameB}
                      <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--text-muted)', flexShrink: 0 }} />
                    </span>
                  </div>

                  {splitExpanded && (
                    <div style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      borderTop: '1px solid var(--fold-divider)',
                      paddingTop: '0.72rem',
                      marginTop: '0.2rem'
                    }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.1rem', borderRight: '1px solid var(--fold-divider)', paddingRight: '0.75rem' }}>
                        <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>{household.nameA} paid</span>
                        <strong className="tabular" style={{ fontFamily: 'var(--font-title)', fontSize: '1.16rem', fontWeight: 800, color: 'var(--accent)' }}>
                          {formatMoney(spentA, 0)}
                        </strong>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.1rem', alignItems: 'flex-end', paddingLeft: '0.75rem' }}>
                        <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>{household.nameB} paid</span>
                        <strong className="tabular" style={{ fontFamily: 'var(--font-title)', fontSize: '1.16rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                          {formatMoney(spentB, 0)}
                        </strong>
                      </div>
                    </div>
                  )}

                  {!splitExpanded && (
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textAlign: 'center', opacity: 0.78 }}>
                      tap to see exact amounts
                    </span>
                  )}
                </div>
              </div>
            );
          case 'topBuckets':
            return (
              <div key="topBuckets" className="fold-widget-frame">
                {renderWidgetHeader(
                  <FolderHeart size={15} />,
                  `Top ${UI_TERMINOLOGY.bucketPlural}`,
                  renderWidgetMoreBtn(() => onNavigate('buckets'), `Open ${UI_TERMINOLOGY.bucketPlural}`)
                )}

                <div className="fold-inner-card" style={{ padding: '0.2rem 0.95rem', display: 'flex', flexDirection: 'column' }}>
                  {topBucketsList.length === 0 ? (
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0, padding: '0.85rem 0' }}>No active {UI_TERMINOLOGY.bucketPluralLower}</p>
                  ) : (
                    topBucketsList.map((b, idx, arr) => {
                      const isLast = idx === arr.length - 1;
                      return (
                        <div key={b.id}
                          onClick={() => onNavigate('buckets')}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            padding: '0.8rem 0',
                            borderBottom: isLast ? 'none' : '1px solid var(--fold-divider)',
                            cursor: 'pointer'
                          }}
                        >
                          <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'center' }}>
                            <div className="fold-icon-squircle" style={{ width: '40px', height: '40px' }}>
                              <CategoryIcon icon={b.icon || '📂'} size={18} color="var(--text-primary)" />
                            </div>
                            <div>
                              <p style={{ fontFamily: 'var(--font-title)', fontSize: '0.94rem', fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>{b.name}</p>
                              <p className="tabular" style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.14rem', margin: 0 }}>
                                {Math.round(b.pct)}% of total
                              </p>
                            </div>
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <p className="tabular" style={{ fontFamily: 'var(--font-title)', fontSize: '0.96rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                              {formatMoney(b.spent, 0)}
                            </p>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );

          case 'recentSharedExpenses':
            return (
              <div key="recentSharedExpenses" className="fold-widget-frame">
                {renderWidgetHeader(
                  <Receipt size={15} />,
                  isSolo ? 'Recent Expenses' : 'Recent Shared',
                  renderWidgetMoreBtn(() => onNavigate('ledger'), 'Open all transactions')
                )}

                <div className="fold-inner-card" style={{ padding: '0.2rem 0.95rem', display: 'flex', flexDirection: 'column' }}>
                  {recentSharedExpenses.length === 0 ? (
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0, padding: '0.85rem 0' }}>No recent expenses</p>
                  ) : (
                    recentSharedExpenses.map((expense, idx, arr) => {
                      const isLast = idx === arr.length - 1;
                      const isOurs = expense.ownership === 'ours';
                      const whoPaid = expense.paidBy === currentUser ? 'You' : partnerName;
                      return (
                        <div key={expense.id}
                          onClick={() => {
                            if (onEditExpense) {
                              triggerNativeHaptic('light', hapticsEnabled);
                              onEditExpense(expense.id);
                            }
                          }}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            padding: '0.8rem 0',
                            borderBottom: isLast ? 'none' : '1px solid var(--fold-divider)',
                            cursor: onEditExpense ? 'pointer' : 'default',
                            gap: '0.7rem'
                          }}
                        >
                          <div style={{ minWidth: 0 }}>
                            <p style={{
                              fontFamily: 'var(--font-title)',
                              fontSize: '0.94rem',
                              fontWeight: 600,
                              color: 'var(--text-primary)',
                              margin: 0,
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.35rem'
                            }}>
                              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {expense.title}
                              </span>
                              {expense.isRecurring && (
                                <span
                                  className="fold-tag-pill"
                                  title={expense.recurringType === 'Subscription' ? 'Paid via active subscription' : 'Paid via recurring bill'}
                                  style={{ flexShrink: 0 }}
                                >
                                  {expense.recurringType === 'Subscription' ? 'Sub' : 'Bill'}
                                </span>
                              )}
                            </p>
                            {!isSolo && (
                              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.14rem', margin: 0 }}>
                                {whoPaid} paid
                              </p>
                            )}
                          </div>
                          <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.18rem', flexShrink: 0 }}>
                            <FoldAmount value={expense.amount} sign="-" overridePrecision={0} fontSize="1.02rem" />
                            {expense.originalCurrency && expense.originalCurrency !== (household.primaryCurrencyCode || 'INR') && expense.originalAmount !== undefined && (
                              <p className="tabular" style={{ fontSize: '0.74rem', color: 'var(--text-muted)', margin: 0 }}>
                                {formatMoney(expense.originalAmount, undefined, getCurrencySymbol(expense.originalCurrency))}
                              </p>
                            )}
                            {!isSolo && (
                              <span className={`fold-tag-pill ${isOurs ? 'badge-ours' : expense.ownership === 'mine' ? 'badge-mine' : 'badge-partner'}`}>
                                {expense.ownership}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );

          case 'donutBreakdown':
            return (
              <div key="donutBreakdown" className="fold-widget-frame">
                {renderWidgetHeader(
                  <PieChart size={15} />,
                  'Spending Breakdown',
                  renderWidgetMoreBtn(() => onNavigate('reports'), 'Open Analytics')
                )}
                <div className="fold-inner-card" style={{ padding: '1rem 0.9rem' }}>
                  {totalOutgoing === 0 ? (
                    <div style={{ padding: '2rem 0', textAlign: 'center', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      <span style={{ fontSize: '1.75rem' }}>🍃</span>
                      <span style={{ fontSize: '0.75rem' }}>No expenses recorded for this period</span>
                    </div>
                  ) : (
                    <CashewDonutChart
                      key={`${selectedMonth}-outgoing`}
                      data={categoryData.map(item => ({
                        id: item.category,
                        category: getCategoryName(item.category),
                        amount: item.amount,
                        percentage: item.percentage,
                        count: item.count,
                        color: getCategoryColor(item.category),
                        emoji: getCategoryIcon(item.category)
                      }))}
                      totalAmount={totalOutgoing}
                      totalCount={monthExpenses.filter(e => !e.isSettlement).length}
                      type="outgoing"
                      cSign={cSign}
                      onCategoryClick={(catId) => setDrillCategoryId(catId)}
                    />
                  )}
                </div>
              </div>
            );

          case 'labelsBreakdown':
            return (
              <div key="labelsBreakdown" className="fold-widget-frame">
                {renderWidgetHeader(
                  <Tag size={15} />,
                  'Spending by Labels',
                  renderWidgetMoreBtn(() => onNavigate('ledger'), 'Open label transactions')
                )}

                <div className="fold-inner-card" style={{ padding: '0.95rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                  {tagData.length === 0 ? (
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0, padding: '0.5rem 0', textAlign: 'center' }}>
                      No labels tagged on transactions this month
                    </p>
                  ) : (
                    <CategoryProgressList
                      data={tagData.map((item) => ({
                        id: item.tag,
                        category: item.tag,
                        amount: item.amount,
                        percentage: item.percentage,
                        color: item.color,
                        emoji: '#',
                      }))}
                      cSign={cSign}
                      itemType="labels"
                    />
                  )}
                </div>
              </div>
            );

          case 'savingsGoals':
            return (
              <div key="savingsGoals" onClick={() => onNavigate('savings')} className="fold-widget-frame" style={{ cursor: 'pointer' }}>
                {renderWidgetHeader(
                  <PiggyBank size={15} />,
                  isSolo ? 'Goals Progress' : 'Shared Goals',
                  renderWidgetMoreBtn(() => onNavigate('savings'), 'Open Savings')
                )}
                <div className="fold-inner-card" style={{ padding: '0.95rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
                  {(() => {
                    const focusGoal = savingsGoals.find(g => g.id === focusGoalId);
                    const remainingGoals = savingsGoals.filter(g => g.id !== focusGoalId);
                    const goalsToRender = focusGoal ? [focusGoal, ...remainingGoals].slice(0, 2) : savingsGoals.slice(0, 2);
                    return goalsToRender.map((goal) => {
                      const pct = goal.targetAmount > 0 ? (goal.currentAmount / goal.targetAmount) * 100 : 0;
                      const isFocus = goal.id === focusGoalId;
                      return (
                        <div
                          key={goal.id}
                          onClick={(e) => {
                            if (onNavigateToGoal) {
                              e.stopPropagation();
                              onNavigateToGoal(goal.id);
                            }
                          }}
                          style={{ display: 'flex', flexDirection: 'column', gap: '0.28rem', cursor: onNavigateToGoal ? 'pointer' : 'default' }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem' }}>
                            <span style={{ color: 'var(--text-primary)', fontWeight: isFocus ? 700 : 600, display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                              {isFocus && <span style={{ color: 'var(--accent)', fontSize: '0.7rem' }}>⭐</span>}
                              {goal.name}
                            </span>
                              <span className="tabular" style={{ color: isFocus ? 'var(--accent)' : 'var(--text-secondary)', fontWeight: 700 }}>
                                {Math.round(pct)}%
                              </span>
                          </div>
                          <div className="progress-container" style={{ height: '6px' }}>
                            <div
                              className="progress-bar"
                              style={{
                                width: `${pct}%`,
                                background: isFocus ? 'var(--accent)' : undefined
                              }}
                            />
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>
            );

          case 'upcomingRecurringBills':
            if (upcomingBills.length === 0) return null;
            const showMoreBtn = upcomingBills.length > 2;
            const displayedBills = showMoreBtn && !expandedUpcoming 
              ? upcomingBills.slice(0, 2) 
              : upcomingBills;
            return (
              <div key="upcomingRecurringBills" className="fold-widget-frame">
                {renderWidgetHeader(
                  <Calendar size={15} />,
                  `Upcoming Bills (${selectedMonthName})`,
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span className="tabular" style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                      {upcomingBills.length} due
                    </span>
                    {renderWidgetMoreBtn(() => onNavigate('subscriptions'), 'Open Recurring')}
                  </div>
                )}
                <div className="fold-inner-card" style={{ padding: '0.25rem 0.9rem', display: 'flex', flexDirection: 'column' }}>
                  {displayedBills.map((re, idx) => {
                    const isLast = idx === displayedBills.length - 1;
                    return (
                      <div 
                        key={re.id} 
                        onClick={() => {
                          if (onLogUpcomingPrefilled) {
                            triggerNativeHaptic('light', hapticsEnabled);
                            let logDate = new Date().toISOString().split('T')[0];
                            if (selectedMonth && selectedMonth !== 'all') {
                              logDate = `${selectedMonth}-${String(re.dueDateDay).padStart(2, '0')}`;
                            }
                            onLogUpcomingPrefilled({
                              title: re.title,
                              amount: re.amount,
                              category: re.category,
                              date: logDate,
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
                              recurringExpenseId: re.id,
                              icon: re.icon
                            });
                          }
                        }}
                        style={{ 
                          display: 'flex', 
                          justifyContent: 'space-between', 
                          alignItems: 'center', 
                          fontSize: '0.8rem', 
                          padding: '0.75rem 0', 
                          borderBottom: isLast ? 'none' : '1px solid var(--fold-divider)',
                          cursor: onLogUpcomingPrefilled ? 'pointer' : 'default',
                          gap: '0.75rem'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', minWidth: 0 }}>
                          <div className="fold-date-badge">
                            <span className="tabular" style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                              {String(re.dueDateDay).padStart(2, '0')}
                            </span>
                            <span style={{ fontSize: '0.56rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                              {selectedMonthName.slice(0, 3)}
                            </span>
                          </div>
                          <div style={{ minWidth: 0 }}>
                            <p style={{ fontWeight: 700, color: 'var(--text-primary)', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{re.title}</p>
                            <p style={{ fontSize: '0.68rem', color: 'var(--text-muted)', margin: 0, marginTop: '0.12rem' }}>
                              Due {getFormattedDueDateText(re.dueDateDay)} · {re.type}{!isSolo ? ` · ${re.paidBy === 'A' ? household.nameA : household.nameB}` : ''}
                            </p>
                          </div>
                        </div>
                        <span className="tabular" style={{ fontWeight: 800, fontSize: '0.86rem', color: 'var(--text-primary)', flexShrink: 0 }}>{formatMoney(re.amount, 0)}</span>
                      </div>
                    );
                  })}
                </div>
                {showMoreBtn && (
                  <div style={{ padding: '0.15rem 0.9rem 0.85rem 0.9rem' }}>
                    <label
                      htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                        setExpandedUpcoming(!expandedUpcoming);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          triggerNativeHaptic('light', hapticsEnabled);
                          setExpandedUpcoming(!expandedUpcoming);
                        }
                      }}
                      className="btn btn-secondary"
                      style={{
                        width: '100%',
                        padding: '0.45rem',
                        fontSize: '0.72rem',
                        borderRadius: '12px',
                        background: 'var(--bg-well)',
                        border: '1px solid var(--border-color)',
                        color: 'var(--text-secondary)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.25rem',
                        cursor: 'pointer',
                        touchAction: 'manipulation',
                        userSelect: 'none',
                        WebkitUserSelect: 'none',
                      }}
                    >
                      {expandedUpcoming ? (
                        <>
                          <ChevronUp size={12} />
                          <span>Show Less</span>
                        </>
                      ) : (
                        <>
                          <ChevronDown size={12} />
                          <span>Show More ({upcomingBills.length - 2} more)</span>
                        </>
                      )}
                    </label>
                  </div>
                )}
              </div>
            );

          default:
            return null;
        }
      });
      })()}

      <CategoryDetailSheet
        categoryId={drillCategoryId}
        expenses={monthExpenses}
        titleSuffix={formatMonth(selectedMonth)}
        onClose={() => setDrillCategoryId(null)}
      />
    </div>
  );
};
