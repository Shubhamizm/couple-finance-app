import React, { useState } from 'react';
import { useApp, CategoryIcon, getTagColor } from '../context/AppContext';
import { getLocalDateString } from '../utils/dateHelpers';
import { 
  ChevronLeft,
  ChevronRight, 
  AlertTriangle,
  Calendar,
  ArrowRightLeft,
  ArrowLeft,
  MoreVertical,
  ChevronUp,
  ChevronDown,
  Tag,
  Bell
} from 'lucide-react';
import { CashewDonutChart } from './CashewDonutChart';
import { UI_TERMINOLOGY, getCurrencySymbol } from '../constants/appConfig';

interface DashboardProps {
  onNavigate: (tab: string) => void;
  onNavigateToGoal?: (goalId: string) => void;
  onAddExpense: () => void;
  visibleWidgets?: string[];
  onEditExpense?: (id: string) => void;
  onBack?: () => void;
  onOpenCustomizer?: () => void;
  netTotalStyle?: 'colorful' | 'simple';
  progressBarStyle?: 'simple' | 'detailed';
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
  netTotalStyle = 'colorful',
  progressBarStyle = 'detailed',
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
    formatMoney,
    focusGoalId,
    profile
  } = useApp();

  const isSolo = profile?.status === 'solo';

  const getCategoryColor = (catId: string) => {
    return categories.find(c => c.id === catId)?.color || '#6b7280';
  };
  const getCategoryIcon = (catId: string, size = 16) => {
    const cat = categories.find(c => c.id === catId);
    return <CategoryIcon icon={cat?.icon || '🏷️'} size={size} color={cat?.color} />;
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
  const [expandedLabels, setExpandedLabels] = useState(false);

  const [yStr, mStrNum] = selectedMonth.split('-');
  const selectedMonthName = new Date(parseInt(yStr), parseInt(mStrNum) - 1, 1).toLocaleDateString('en-US', { month: 'long' });



  const allTimeBalances = getBalances();
  const monthlyBalances = getBalances(undefined, selectedMonth);


  // Dynamic Upcoming Bills based on unpaid active obligations
  const upcomingBills = recurringExpenses.filter(re => {
    if (!re.isActive) return false;
    if (re.skippedMonths?.includes(selectedMonth)) return false;
    
    // Check pause timeline constraints:
    // If paused, re.isActive is false, handled above.
    // If it was paused in a month but we are viewing an active month, handled.
    
    // Check if there is an expense logged for this recurring item in the selected month
    const isPaid = expenses.some(e => 
      e.date.startsWith(selectedMonth) &&
      (e.title.toLowerCase().includes(re.title.toLowerCase()) || 
       re.title.toLowerCase().includes(e.title.toLowerCase()))
    );
    return !isPaid;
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
  const myTotalSpending = mySharedShare + myPersonalSpentThisMonth;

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
        .filter(e => e.category === b.category && e.date.startsWith(currentMonthStr) && e.visibility === 'shared')
        .reduce((sum, e) => sum + e.amount, 0);
    } else {
      spent = visibleExpenses
        .filter(e => e.category === b.category && e.date.startsWith(currentMonthStr) && e.visibility !== 'shared' && e.paidBy === currentUser)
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

  const categorySpentMap: Record<string, number> = {};
  const categoryCountMap: Record<string, number> = {};
  monthExpenses
    .filter(e => !e.isSettlement)
    .forEach((e) => {
      categorySpentMap[e.category] = (categorySpentMap[e.category] || 0) + e.amount;
      categoryCountMap[e.category] = (categoryCountMap[e.category] || 0) + 1;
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
    const bucket = buckets.find(b => b.id === bucketId);
    const isPersonal = bucket?.type === 'personal';
    return visibleExpenses
      .filter(e => e.bucketId === bucketId && (isPersonal ? true : e.visibility === 'shared') && e.date.startsWith(selectedMonth))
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
          <button
            type="button"
            onClick={handlePrevMonth}
            disabled={uniqueMonths.indexOf(selectedMonth) === uniqueMonths.length - 1}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--text-primary)',
              cursor: uniqueMonths.indexOf(selectedMonth) === uniqueMonths.length - 1 ? 'default' : 'pointer',
              padding: '0.3rem 0.4rem',
              opacity: uniqueMonths.indexOf(selectedMonth) === uniqueMonths.length - 1 ? 0.25 : 1,
              display: 'flex',
              alignItems: 'center'
            }}
            aria-label="Previous month"
          >
            <ChevronLeft size={18} />
          </button>
        </div>

        {/* Centre: month name as the page title */}
        <h2 style={{
          fontSize: '1.15rem',
          fontFamily: 'var(--font-title)',
          fontWeight: 700,
          margin: 0,
          letterSpacing: '-0.01em',
          color: 'var(--text-primary)'
        }}>
          {formatMonth(selectedMonth)}
        </h2>

        {/* Right: next month + customizer */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
          <button
            type="button"
            onClick={handleNextMonth}
            disabled={uniqueMonths.indexOf(selectedMonth) === 0}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--text-primary)',
              cursor: uniqueMonths.indexOf(selectedMonth) === 0 ? 'default' : 'pointer',
              padding: '0.3rem 0.4rem',
              opacity: uniqueMonths.indexOf(selectedMonth) === 0 ? 0.25 : 1,
              display: 'flex',
              alignItems: 'center'
            }}
            aria-label="Next month"
          >
            <ChevronRight size={18} />
          </button>
          {onOpenNotifications && (
            <button
              onClick={onOpenNotifications}
              style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '0.25rem', position: 'relative' }}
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
            </button>
          )}
          {onOpenCustomizer && (
            <button
              onClick={onOpenCustomizer}
              style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '0.25rem' }}
              aria-label="Customize dashboard"
            >
              <MoreVertical size={20} />
            </button>
          )}
        </div>
      </div>

      {(() => {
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
              <div key="monthlyHighlights" className="glass-panel">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                  <span className="stat-label" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: 'var(--accent)', fontWeight: 700 }}>
                    💖 This Month's Highlights
                  </span>
                  <span className="badge badge-ours" style={{ fontSize: '0.65rem' }}>Memories</span>
                </div>

                {totalHighlights === 0 ? (
                  <div style={{ 
                    padding: '1.25rem 0.5rem', 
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
                    gap: '0.75rem', 
                    marginTop: '0.5rem' 
                  }}>
                    <div style={{
                      background: 'rgba(255, 255, 255, 0.02)',
                      border: 'var(--border-weight, 1px) solid var(--border-color)',
                      borderRadius: 'var(--radius-md)',
                      padding: '0.65rem 0.85rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.65rem'
                    }}>
                      <div style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '50%',
                        background: 'rgba(245, 158, 11, 0.12)',
                        border: '1px solid rgba(245, 158, 11, 0.25)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '1.1rem',
                        flexShrink: 0
                      }}>
                        🍔
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ fontSize: '1.15rem', fontWeight: 800, fontFamily: 'var(--font-title)', color: 'var(--text-primary)', lineHeight: 1.1 }}>
                          {dinnerDates}
                        </span>
                        <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
                          Dinner Date{dinnerDates !== 1 && 's'}
                        </span>
                      </div>
                    </div>

                    <div style={{
                      background: 'rgba(255, 255, 255, 0.02)',
                      border: 'var(--border-weight, 1px) solid var(--border-color)',
                      borderRadius: 'var(--radius-md)',
                      padding: '0.65rem 0.85rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.65rem'
                    }}>
                      <div style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '50%',
                        background: 'rgba(139, 92, 246, 0.12)',
                        border: '1px solid rgba(139, 92, 246, 0.25)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '1.1rem',
                        flexShrink: 0
                      }}>
                        ☕
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ fontSize: '1.15rem', fontWeight: 800, fontFamily: 'var(--font-title)', color: 'var(--text-primary)', lineHeight: 1.1 }}>
                          {coffeeRuns}
                        </span>
                        <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
                          Coffee Run{coffeeRuns !== 1 && 's'}
                        </span>
                      </div>
                    </div>

                    <div style={{
                      background: 'rgba(255, 255, 255, 0.02)',
                      border: 'var(--border-weight, 1px) solid var(--border-color)',
                      borderRadius: 'var(--radius-md)',
                      padding: '0.65rem 0.85rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.65rem'
                    }}>
                      <div style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '50%',
                        background: 'rgba(16, 185, 129, 0.12)',
                        border: '1px solid rgba(16, 185, 129, 0.25)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '1.1rem',
                        flexShrink: 0
                      }}>
                        ✈️
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ fontSize: '1.15rem', fontWeight: 800, fontFamily: 'var(--font-title)', color: 'var(--text-primary)', lineHeight: 1.1 }}>
                          {trips}
                        </span>
                        <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
                          Getaway{trips !== 1 && 's'}
                        </span>
                      </div>
                    </div>

                    <div style={{
                      background: 'rgba(255, 255, 255, 0.02)',
                      border: 'var(--border-weight, 1px) solid var(--border-color)',
                      borderRadius: 'var(--radius-md)',
                      padding: '0.65rem 0.85rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.65rem'
                    }}>
                      <div style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '50%',
                        background: 'rgba(244, 63, 94, 0.12)',
                        border: '1px solid rgba(244, 63, 94, 0.25)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '1.1rem',
                        flexShrink: 0
                      }}>
                        🍿
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ fontSize: '1.15rem', fontWeight: 800, fontFamily: 'var(--font-title)', color: 'var(--text-primary)', lineHeight: 1.1 }}>
                          {moviesFun}
                        </span>
                        <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
                          Movie Night{moviesFun !== 1 && 's'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          }
          case 'netBalances':
            return (
              <div key="netBalances" className="glass-panel" style={{ 
                boxShadow: netTotalStyle === 'simple' ? 'none' : undefined
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                  <span className="stat-label" style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: 'var(--accent)', fontWeight: 700 }}>
                    <ArrowRightLeft size={14} /> Net Balances
                  </span>
                  <span className="badge badge-shared" style={{ fontSize: '0.6rem' }}>Ledger</span>
                </div>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                  {(() => {
                    const isOwed = allTimeBalances.totalOwed > 0;
                    const totalAmt = Math.round(Math.abs(allTimeBalances.totalOwed));
                    const isSettled = totalAmt === 0;
                    const currentUserName = currentUser === 'A' ? household.nameA : household.nameB;

                    const debtorText = isSettled 
                      ? "You're all settled!" 
                      : (isOwed 
                          ? `${partnerName} owes ${currentUserName}` 
                          : `${currentUserName} owes ${partnerName}`);

                    return (
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '0.5rem', position: 'relative' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                             <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600 }}>
                              Total Outstanding Balance
                            </span>
                            <span style={{ fontSize: '0.95rem', color: 'var(--text-primary)', fontWeight: 700 }}>
                              {debtorText}
                            </span>
                            <span style={{ fontSize: '2.2rem', color: 'var(--text-primary)', fontWeight: 900, fontFamily: 'var(--font-sans)', letterSpacing: '-0.02em', lineHeight: '2.5rem', marginTop: '0.15rem' }}>
                              {formatMoney(totalAmt, 0)}
                            </span>
                            {/* Monthly Net Shift Indicator */}
                            {(() => {
                              const monthNameStr = new Date(selectedMonth + '-01T00:00:00').toLocaleDateString('en-US', { month: 'short' });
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
                                <div style={{ marginTop: '0.25rem', display: 'flex', alignItems: 'center' }}>
                                  <span style={{
                                    fontSize: '0.7rem',
                                    fontWeight: 700,
                                    color: monthNet > 0 ? 'var(--semantic-positive)' : monthNet < 0 ? 'var(--semantic-negative)' : 'var(--text-secondary)',
                                    background: monthNet > 0 ? 'var(--semantic-positive-bg)' : monthNet < 0 ? 'var(--semantic-negative-bg)' : 'var(--bg-well)',
                                    padding: '0.15rem 0.5rem',
                                    borderRadius: 'var(--radius-full)',
                                    border: `1px solid ${monthNet > 0 ? 'var(--semantic-positive-border)' : monthNet < 0 ? 'var(--semantic-negative-border)' : 'var(--border-color)'}`
                                  }}>
                                    {monthNet > 0 ? `+${formatMoney(Math.round(monthNet), 0)} net shift in ${monthNameStr}` : monthNet < 0 ? `-${formatMoney(Math.round(Math.abs(monthNet)), 0)} net shift in ${monthNameStr}` : `${formatMoney(0, 0)} net shift in ${monthNameStr}`}
                                  </span>
                                </div>
                              );
                            })()}
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', paddingRight: '0.25rem' }}>
                            <div style={{
                              width: '36px',
                              height: '36px',
                              borderRadius: '50%',
                              background: 'var(--accent)',
                              color: '#faf7f2',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontWeight: 700,
                              fontSize: '0.85rem',
                              border: '2px solid var(--bg-card)',
                              boxShadow: '0 2px 6px rgba(0,0,0,0.1)'
                            }}>
                              {household.nameA ? household.nameA[0] : 'A'}
                            </div>
                            {!isSolo && (
                              <div style={{
                                width: '36px',
                                height: '36px',
                                borderRadius: '50%',
                                background: 'var(--text-primary)',
                                color: '#faf7f2',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontWeight: 700,
                                fontSize: '0.85rem',
                                border: '2px solid var(--bg-card)',
                                boxShadow: '0 2px 6px rgba(0,0,0,0.1)',
                                marginLeft: '-12px',
                                position: 'relative',
                                zIndex: 1
                              }}>
                                {household.nameB ? household.nameB[0] : 'B'}
                              </div>
                            )}
                          </div>
                        </div>

                        <div style={{ 
                          display: 'grid', 
                          gridTemplateColumns: '1fr 1fr', 
                          borderTop: 'var(--border-weight, 1px) solid var(--border-color)',
                          paddingTop: '0.85rem',
                          marginTop: '0.65rem',
                          gap: '1rem'
                        }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                            <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.03em' }}>Spent this month</span>
                            <strong style={{ fontSize: '0.98rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                              {formatMoney(myTotalSpending, 0)}
                            </strong>
                            {!isSolo && (
                              <span style={{ fontSize: '0.58rem', color: 'var(--text-muted)' }}>
                                {formatMoney(mySharedShare, 0)} ours + {formatMoney(myPersonalSpentThisMonth, 0)} mine
                              </span>
                            )}
                          </div>

                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', borderLeft: 'var(--border-weight, 1px) solid var(--border-color)', paddingLeft: '0.75rem' }}>
                            <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.03em' }}>Saved this month</span>
                            <strong style={{ fontSize: '0.98rem', fontWeight: 700, color: 'var(--primary)' }}>
                              {formatMoney(totalSavingsThisMonth, 0)}
                            </strong>
                            {!isSolo && (
                              <span style={{ fontSize: '0.58rem', color: 'var(--text-muted)' }}>
                                You saved {formatMoney(mySavingsThisMonth, 0)}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {!isSolo && (
                    <div style={{ display: 'flex', justifyContent: 'flex-end', borderTop: 'var(--border-weight, 1px) solid var(--border-color)', paddingTop: '0.65rem', marginTop: '0.85rem' }}>
                      <button 
                        className="btn btn-secondary" 
                        style={{ padding: '0.45rem 1rem', fontSize: '0.75rem', borderRadius: 'var(--radius-full)' }}
                        onClick={() => onNavigate('settle_ledger')}
                      >
                        Settle Ledger
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );

          case 'circularRingBudget': {
            const amountString = remainingBudget >= 0 ? formatMoney(remainingBudget, 0) : formatMoney(Math.abs(remainingBudget), 0);
            const amountLength = amountString.length;
            const fontSizeAmount = amountLength > 10 
              ? '1.1rem' 
              : amountLength > 8 
                ? '1.3rem' 
                : '1.5rem';

            return (
              <div key="circularRingBudget" className="glass-panel" style={{ 
                padding: '1.5rem 1.25rem', 
                display: 'flex', 
                flexDirection: 'column', 
                alignItems: 'center', 
                gap: '1.25rem'
              }}>
                <div className="circle-gauge-container">
                  <svg className="circle-gauge-svg" width="100%" height="100%" viewBox="0 0 42 42">
                    <circle className="circle-gauge-bg" cx="21" cy="21" r={radius} />
                    <circle 
                      className="circle-gauge-fill" 
                      cx="21" 
                      cy="21" 
                      r={radius} 
                      stroke={gaugeColor}
                      strokeDasharray="100 100"
                      strokeDashoffset={strokeDashoffset}
                    />
                  </svg>
                  <div className="circle-gauge-text">
                    <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.05em' }}>
                      {remainingBudget >= 0 ? 'Remaining' : 'Over Limit'}
                    </span>
                    <span style={{ fontSize: fontSizeAmount, fontWeight: 700, fontFamily: 'var(--font-title)', color: gaugeColor }}>
                      {amountString}
                    </span>
                    <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>
                      of {formatMoney(totalBudgetLimit, 0)}
                    </span>
                    {daysLeft !== null && (
                      <span style={{
                        marginTop: '0.3rem',
                        fontSize: '0.6rem',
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

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', width: '100%', borderTop: 'var(--border-weight, 1px) solid var(--border-color)', paddingTop: '1rem', textAlign: 'center' }}>
                  <div style={{ borderRight: 'var(--border-weight, 1px) solid var(--border-color)' }}>
                    <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.03em' }}>Total Spent</span>
                    <p style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                      {formatMoney(totalSpentAgainstBudgets, 0)}
                    </p>
                  </div>
                  <div style={{ borderRight: 'none' }}>
                    <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.03em' }}>Usage Rate</span>
                    <p style={{ fontSize: '1.05rem', fontWeight: 700, color: gaugeColor }}>
                      {Math.round(budgetPercentage)}%
                    </p>
                  </div>
                </div>

                {budgetStatus.length > 0 && (
                  <div style={{ 
                    width: '100%', 
                    borderTop: 'var(--border-weight, 1px) solid var(--border-color)', 
                    paddingTop: '1rem', 
                    display: 'flex', 
                    flexDirection: 'column', 
                    gap: '0.75rem' 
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
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                      {budgetStatus.map((b) => (
                        <div key={b.category} style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>{b.categoryIcon} &nbsp; {b.categoryName}</span>
                            <span style={{ color: b.percent >= 100 ? 'var(--coral)' : 'var(--amber)', fontWeight: 700 }}>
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
            );
          }

          case 'spendingSplit':
            return (
              <div key="spendingSplit" className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', padding: '1.25rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                    Shared Spending Split
                  </span>
                  <span className="badge badge-shared" style={{ fontSize: '0.58rem' }}>Contributions</span>
                </div>

                {/* Tappable bar + legend */}
                <div
                  style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', cursor: 'pointer' }}
                  onClick={() => setSplitExpanded(prev => !prev)}
                  role="button"
                  aria-expanded={splitExpanded}
                  title="Tap to see exact amounts"
                >
                  {/* Split bar */}
                  <div style={{
                    height: '10px',
                    borderRadius: 'var(--radius-full)',
                    background: 'var(--text-primary)',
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

                  {/* Always-visible name + % row */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.1rem' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--accent)', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                      <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--accent)', flexShrink: 0 }} />
                      {household.nameA} · {Math.round(pctA)}%
                    </span>
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                      {Math.round(pctB)}% · {household.nameB}
                      <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--text-primary)', flexShrink: 0 }} />
                    </span>
                  </div>

                  {/* Expanded exact amounts — toggled on tap */}
                  {splitExpanded && (
                    <div style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '0.55rem 0.75rem',
                      background: 'var(--bg-opacity-02)',
                      border: 'var(--border-weight, 1px) solid var(--border-color)',
                      borderRadius: 'var(--radius-md)',
                      marginTop: '0.15rem',
                      animation: 'scale-up 0.18s cubic-bezier(0.16, 1, 0.3, 1)'
                    }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.05rem' }}>
                        <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{household.nameA} paid</span>
                        <strong style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--accent)', fontFamily: 'var(--font-sans)' }}>
                          {formatMoney(spentA, 0)}
                        </strong>
                      </div>
                      <div style={{ width: '1px', height: '2rem', background: 'var(--border-color)' }} />
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.05rem', alignItems: 'flex-end' }}>
                        <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{household.nameB} paid</span>
                        <strong style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'var(--font-sans)' }}>
                          {formatMoney(spentB, 0)}
                        </strong>
                      </div>
                    </div>
                  )}

                  {/* Tap hint */}
                  {!splitExpanded && (
                    <span style={{ fontSize: '0.58rem', color: 'var(--text-muted)', textAlign: 'center', opacity: 0.7, letterSpacing: '0.03em' }}>
                      tap to see exact amounts
                    </span>
                  )}
                </div>
              </div>
            );
          case 'topBuckets':
            return (
              <div key="topBuckets" className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', padding: '1.1rem 1.25rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.2rem' }}>
                  <h4 style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>Top {UI_TERMINOLOGY.bucketPlural}</h4>
                  <button 
                    className="btn btn-secondary" 
                    style={{ padding: '0.25rem 0.6rem', fontSize: '0.7rem', borderRadius: 'var(--radius-full)' }}
                    onClick={() => onNavigate('buckets')}
                  >
                    View All
                  </button>
                </div>
                
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  {topBucketsList.length === 0 ? (
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0, padding: '0.5rem 0' }}>No active {UI_TERMINOLOGY.bucketPluralLower}</p>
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
                            padding: '0.85rem 0', 
                            borderBottom: isLast ? 'none' : 'var(--border-weight, 1px) solid var(--border-color)',
                            cursor: 'pointer'
                          }}
                        >
                          <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'center' }}>
                            <div style={{
                              width: '32px',
                              height: '32px',
                              borderRadius: 'var(--radius-sm)',
                              background: `${b.color}15`,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: '1.1rem',
                              border: `var(--border-weight, 1px) solid ${b.color}25`
                            }}>
                              {b.icon || '📂'}
                            </div>
                            <div>
                              <p style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>{b.name}</p>
                              <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.15rem', margin: 0 }}>
                                {Math.round(b.pct)}% of total
                              </p>
                            </div>
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <p style={{ fontSize: '0.85rem', fontWeight: 900, color: 'var(--text-primary)', margin: 0 }}>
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
              <div key="recentSharedExpenses" className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', padding: '1.1rem 1.25rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.2rem' }}>
                  <h4 style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>
                    {isSolo ? 'Recent Expenses' : 'Recent Shared Expenses'}
                  </h4>
                  <button 
                    className="btn btn-secondary" 
                    style={{ padding: '0.25rem 0.6rem', fontSize: '0.7rem', borderRadius: 'var(--radius-full)' }}
                    onClick={() => onNavigate('ledger')}
                  >
                    View All
                  </button>
                </div>
                
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  {recentSharedExpenses.length === 0 ? (
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0, padding: '0.5rem 0' }}>No recent expenses</p>
                  ) : (
                    recentSharedExpenses.map((expense, idx, arr) => {
                      const isLast = idx === arr.length - 1;
                      const isOurs = expense.ownership === 'ours';
                      const whoPaid = expense.paidBy === currentUser ? 'You' : partnerName;
                      return (
                        <div key={expense.id} 
                          onClick={() => onEditExpense && onEditExpense(expense.id)}
                          style={{ 
                            display: 'flex', 
                            justifyContent: 'space-between', 
                            alignItems: 'center', 
                            padding: '0.85rem 0', 
                            borderBottom: isLast ? 'none' : 'var(--border-weight, 1px) solid var(--border-color)',
                            cursor: onEditExpense ? 'pointer' : 'default'
                          }}
                        >
                          <div>
                            <p style={{ 
                              fontSize: '0.85rem', 
                              fontWeight: 700, 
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
                                <span title={expense.recurringType === 'Subscription' ? 'Paid via active subscription' : 'Paid via recurring bill'} style={{
                                  fontSize: '0.55rem',
                                  fontWeight: 800,
                                  textTransform: 'uppercase',
                                  padding: '0.1rem 0.35rem',
                                  borderRadius: '6px',
                                  background: expense.recurringType === 'Subscription' ? 'rgb(236, 72, 153)' : 'rgb(59, 130, 246)',
                                  color: '#ffffff',
                                  border: 'none',
                                  flexShrink: 0,
                                  lineHeight: 1
                                }}>
                                  {expense.recurringType === 'Subscription' ? 'Sub' : 'Bill'}
                                </span>
                              )}
                            </p>
                            {!isSolo && (
                              <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.15rem', margin: 0 }}>
                                {whoPaid} paid
                              </p>
                            )}
                          </div>
                          <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.15rem' }}>
                            <p style={{ fontSize: '0.85rem', fontWeight: 900, color: 'var(--text-primary)', margin: 0 }}>
                              {formatMoney(expense.amount, 0)}
                            </p>
                            {expense.originalCurrency && expense.originalCurrency !== (household.primaryCurrencyCode || 'INR') && expense.originalAmount !== undefined && (
                              <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', margin: 0 }}>
                                {formatMoney(expense.originalAmount, undefined, getCurrencySymbol(expense.originalCurrency))}
                              </p>
                            )}
                            {!isSolo && (
                              <span className={`badge ${isOurs ? 'badge-ours' : expense.ownership === 'mine' ? 'badge-mine' : 'badge-partner'}`} style={{ fontSize: '0.55rem', padding: '0.1rem 0.35rem', margin: 0, marginTop: '0.15rem' }}>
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
              <div key="donutBreakdown" className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', padding: '1.25rem 1.1rem' }}>
                {/* Heading inside card */}
                <h4 style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.25rem' }}>
                  Spending Breakdown
                </h4>
                {totalOutgoing === 0 ? (
                  <div style={{ padding: '2.5rem 0', textAlign: 'center', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <span style={{ fontSize: '1.75rem' }}>🍃</span>
                    <span style={{ fontSize: '0.75rem' }}>No expenses recorded for this period</span>
                  </div>
                ) : (
                  <CashewDonutChart
                    key={`${selectedMonth}-outgoing`}
                    data={categoryData.map(item => ({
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
                  />
                )}
              </div>
            );

          case 'labelsBreakdown':
            const limitLabels = 4;
            const visibleLabels = expandedLabels ? tagData : tagData.slice(0, limitLabels);
            const hasMoreLabels = tagData.length > limitLabels;

            return (
              <div key="labelsBreakdown" className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', padding: '1.1rem 1.25rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.2rem' }}>
                  <h4 style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    <Tag size={14} style={{ color: 'var(--accent)' }} /> Spending by Labels
                  </h4>
                  <button 
                    className="btn btn-secondary" 
                    style={{ padding: '0.25rem 0.6rem', fontSize: '0.7rem', borderRadius: 'var(--radius-full)' }}
                    onClick={() => onNavigate('ledger')}
                  >
                    Filter List
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                  {tagData.length === 0 ? (
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0, padding: '0.5rem 0', textAlign: 'center' }}>
                      No labels tagged on transactions this month
                    </p>
                  ) : (
                    <>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                        {visibleLabels.map((item) => {
                          const percentageRounded = Math.round(item.percentage) || 0;
                          return (
                            <div key={item.tag} style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0 }}>
                                  <div 
                                    style={{
                                      width: '32px',
                                      height: '32px',
                                      borderRadius: '50%',
                                      background: `${item.color}15`,
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      fontSize: '0.9rem',
                                      fontWeight: 800,
                                      color: item.color,
                                      border: `1px dashed ${item.color}35`,
                                      flexShrink: 0
                                    }}
                                  >
                                    #
                                  </div>
                                  <span 
                                    style={{ 
                                      fontSize: '0.82rem', 
                                      fontWeight: 700, 
                                      color: 'var(--text-primary)',
                                      whiteSpace: 'nowrap',
                                      overflow: 'hidden',
                                      textOverflow: 'ellipsis'
                                    }}
                                  >
                                    {item.tag}
                                  </span>
                                </div>
                                
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexShrink: 0 }}>
                                  <span style={{ fontSize: '0.85rem', fontWeight: 850, color: 'var(--text-primary)' }}>
                                    {formatMoney(item.amount, 0)}
                                  </span>
                                  <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                                    ({percentageRounded}%)
                                  </span>
                                </div>
                              </div>

                              {/* Progress Track */}
                              <div 
                                style={{ 
                                  width: '100%', 
                                  height: '5px', 
                                  background: 'var(--bg-opacity-08)', 
                                  borderRadius: 'var(--radius-full)',
                                  overflow: 'hidden',
                                  position: 'relative'
                                }}
                              >
                                <div 
                                  style={{
                                    width: `${percentageRounded}%`,
                                    height: '100%',
                                    background: item.color,
                                    borderRadius: 'var(--radius-full)',
                                    opacity: 0.85
                                  }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {hasMoreLabels && (
                        <button
                          type="button"
                          onClick={() => setExpandedLabels(!expandedLabels)}
                          style={{
                            background: 'rgba(255, 255, 255, 0.02)',
                            border: 'var(--border-weight, 1px) solid var(--border-color)',
                            borderRadius: 'var(--radius-full)',
                            color: 'var(--text-secondary)',
                            fontSize: '0.72rem',
                            fontWeight: 800,
                            cursor: 'pointer',
                            padding: '0.35rem 0.85rem',
                            alignSelf: 'center',
                            outline: 'none',
                            marginTop: '0.1rem',
                            transition: 'all 0.2s',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.25rem'
                          }}
                          className="btn-secondary"
                        >
                          {expandedLabels ? (
                            <>
                              <ChevronUp size={12} />
                              <span>Show Less</span>
                            </>
                          ) : (
                            <>
                              <ChevronDown size={12} />
                              <span>+ {tagData.length - limitLabels} more labels</span>
                            </>
                          )}
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            );

          case 'savingsGoals':
            return (
              <div key="savingsGoals" className="glass-panel glass-panel-hover" onClick={() => onNavigate('savings')} style={{ cursor: 'pointer' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                  <h4 style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    {isSolo ? 'Goals progress' : 'Shared Goals progress'}
                  </h4>
                  <ChevronRight size={14} style={{ color: 'var(--text-muted)' }} />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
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
                          style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', cursor: onNavigateToGoal ? 'pointer' : 'default' }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem' }}>
                            <span style={{ color: 'var(--text-primary)', fontWeight: isFocus ? 700 : 500, display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                              {isFocus && <span style={{ color: 'var(--accent)', fontSize: '0.7rem' }}>⭐</span>}
                              {goal.name}
                            </span>
                            {progressBarStyle !== 'simple' && (
                              <span style={{ color: isFocus ? 'var(--accent)' : 'var(--text-secondary)', fontWeight: 700 }}>
                                {Math.round(pct)}%
                              </span>
                            )}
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
              <div key="upcomingRecurringBills" className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', padding: '1.1rem 1.25rem' }}>
                <h4 style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.2rem', margin: 0, padding: 0 }}>
                  <Calendar size={14} style={{ color: 'var(--accent)' }} /> Upcoming Bills ({selectedMonthName})
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  {displayedBills.map((re, idx) => {
                    const isLast = idx === displayedBills.length - 1;
                    return (
                      <div 
                        key={re.id} 
                        onClick={() => {
                          if (onLogUpcomingPrefilled) {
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
                              splitMethod: re.splitMethod,
                              splitDetails: re.splitDetails,
                              bucketId: re.bucketId || 'b-1',
                              accountId: re.accountId,
                              tags: re.tags,
                              isRecurring: true,
                              recurringType: re.type || 'Recurring',
                              recurringExpenseId: re.id
                            });
                          }
                        }}
                        style={{ 
                          display: 'flex', 
                          justifyContent: 'space-between', 
                          alignItems: 'center', 
                          fontSize: '0.8rem', 
                          padding: '0.85rem 0', 
                          borderBottom: isLast ? 'none' : 'var(--border-weight, 1px) solid var(--border-color)',
                          cursor: onLogUpcomingPrefilled ? 'pointer' : 'default'
                        }}
                      >
                        <div>
                          <p style={{ fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>{re.title}</p>
                          <p style={{ fontSize: '0.65rem', color: 'var(--text-muted)', margin: 0, marginTop: '0.15rem' }}>
                            Due {getFormattedDueDateText(re.dueDateDay)} • {re.type}{!isSolo ? ` • ${re.paidBy === 'A' ? household.nameA : household.nameB} Pays` : ''}
                          </p>
                        </div>
                        <span style={{ fontWeight: 700 }}>{formatMoney(re.amount, 0)}</span>
                      </div>
                    );
                  })}
                </div>
                {showMoreBtn && (
                  <button
                    type="button"
                    onClick={() => setExpandedUpcoming(!expandedUpcoming)}
                    className="btn btn-secondary"
                    style={{
                      width: '100%',
                      padding: '0.45rem',
                      fontSize: '0.72rem',
                      borderRadius: 'var(--radius-md)',
                      background: 'rgba(255,255,255,0.02)',
                      border: '1px solid var(--border-color)',
                      color: 'var(--text-secondary)',
                      marginTop: '0.4rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.25rem'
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
                  </button>
                )}
              </div>
            );

          default:
            return null;
        }
      });
      })()}
    </div>
  );
};
