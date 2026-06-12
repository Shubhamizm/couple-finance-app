import React, { useState } from 'react';
import { useApp, CategoryIcon } from '../context/AppContext';
import { 
  TrendingUp, 
  ChevronRight, 
  AlertTriangle,
  Calendar,
  ArrowRightLeft,
  ArrowLeft,
  MoreVertical,
  Wallet,
  Smile,
  Heart,
  Info
} from 'lucide-react';
import { CashewDonutChart } from './CashewDonutChart';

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
}

export const Dashboard: React.FC<DashboardProps> = ({ 
  onNavigate, 
  onNavigateToGoal, 
  onAddExpense: _onAddExpense,
  visibleWidgets = [
    'netBalances',
    'circularRingBudget',
    'spendingSplit',
    'topBuckets',
    'recentSharedExpenses',
    'donutBreakdown',
    'savingsGoals',
    'upcomingRecurringBills'
  ],
  onEditExpense,
  onBack,
  onOpenCustomizer,
  netTotalStyle = 'colorful',
  progressBarStyle = 'detailed',
  onAddRecurring: _onAddRecurring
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
    buckets
  } = useApp();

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

  // Extract all unique months from visible expenses (descending)
  const uniqueMonths = Array.from(
    new Set([
      '2026-06',
      '2026-05',
      ...visibleExpenses.filter(e => e.date).map(e => e.date.substring(0, 7))
    ])
  ).sort((a, b) => b.localeCompare(a));

  // Month navigation state: defaults to current month
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    const latestMonth = expenses.reduce((latest, e) => {
      return e.date && e.date.substring(0, 7) > latest ? e.date.substring(0, 7) : latest;
    }, '2026-06');
    return latestMonth;
  });

  const [yStr, mStrNum] = selectedMonth.split('-');
  const selectedMonthName = new Date(parseInt(yStr), parseInt(mStrNum) - 1, 1).toLocaleDateString('en-US', { month: 'long' });

  // Outgoing vs Incoming tab in breakdown
  const [breakdownTab, setBreakdownTab] = useState<'outgoing' | 'incoming'>('outgoing');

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
  const totalBudgetLimit = budgets.reduce((sum, b) => sum + b.limit, 0);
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
  const budgetStatus = budgets.map(b => {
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
  const spentA = visibleExpenses
    .filter(e => e.date.startsWith(selectedMonth) && !e.isSettlement && e.visibility === 'shared' && e.paidBy === 'A')
    .reduce((sum, e) => sum + e.amount, 0);

  const spentB = visibleExpenses
    .filter(e => e.date.startsWith(selectedMonth) && !e.isSettlement && e.visibility === 'shared' && e.paidBy === 'B')
    .reduce((sum, e) => sum + e.amount, 0);

  const totalSpentBoth = spentA + spentB;
  const pctA = totalSpentBoth > 0 ? (spentA / totalSpentBoth) * 100 : 50;
  const pctB = totalSpentBoth > 0 ? (spentB / totalSpentBoth) * 100 : 50;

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

  // --- INCOMING BREAKDOWN CALCULATIONS ---
  const incomeA = household.incomeA || 0;
  const incomeB = household.incomeB || 0;
  const totalIncoming = incomeA + incomeB;

  const incomingData = [
    { category: `${household.nameA}'s Income`, amount: incomeA, percentage: totalIncoming > 0 ? (incomeA / totalIncoming) * 100 : 0, color: 'var(--accent)' },
    { category: `${household.nameB}'s Income`, amount: incomeB, percentage: totalIncoming > 0 ? (incomeB / totalIncoming) * 100 : 0, color: 'var(--text-primary)' }
  ].filter(item => item.amount > 0);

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
      .filter(e => e.bucketId === bucketId && e.visibility === 'shared' && e.date.startsWith(selectedMonth))
      .reduce((sum, e) => sum + e.amount, 0);
  };

  // Calculate total spent across all buckets for the selected month
  const totalBucketSpending = buckets
    .filter(b => b.status === 'active')
    .reduce((sum, b) => sum + getBucketTotalSpent(b.id), 0) || 1;

  // Get top buckets sorted by spent amount descending
  const topBucketsList = buckets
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
      
      {/* Page Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          {onBack && (
            <button 
              type="button"
              onClick={onBack}
              style={{ 
                background: 'none', 
                border: 'none', 
                color: 'var(--text-primary)', 
                cursor: 'pointer', 
                padding: '0.25rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: '50%'
              }}
            >
              <ArrowLeft size={20} />
            </button>
          )}
          <h2 style={{ fontSize: '1.35rem', fontFamily: 'var(--font-title)', fontWeight: 700, margin: 0, letterSpacing: '-0.02em' }}>Overview</h2>
        </div>
        {onOpenCustomizer && (
          <button
            onClick={onOpenCustomizer}
            style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '0.25rem' }}
          >
            <MoreVertical size={20} />
          </button>
        )}
      </div>

      {/* Month Selector Switcher */}
      <div 
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--bg-opacity-02)', padding: '0.5rem 0.85rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)' }}
      >
        <button 
          type="button" 
          onClick={handlePrevMonth}
          disabled={uniqueMonths.indexOf(selectedMonth) === uniqueMonths.length - 1}
          style={{ background: 'none', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', padding: '0.3rem 0.5rem', fontWeight: 'bold', fontSize: '0.9rem', opacity: uniqueMonths.indexOf(selectedMonth) === uniqueMonths.length - 1 ? 0.3 : 1 }}
        >
          &larr; Prev
        </button>
        <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)' }}>
          {formatMonth(selectedMonth)}
        </span>
        <button 
          type="button" 
          onClick={handleNextMonth}
          disabled={uniqueMonths.indexOf(selectedMonth) === 0}
          style={{ background: 'none', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', padding: '0.3rem 0.5rem', fontWeight: 'bold', fontSize: '0.9rem', opacity: uniqueMonths.indexOf(selectedMonth) === 0 ? 0.3 : 1 }}
        >
          Next &rarr;
        </button>
      </div>



      {/* 1. Ledger Net Balance Panel */}
      {visibleWidgets.includes('netBalances') && (
        <div className="glass-panel" style={{ 
          boxShadow: netTotalStyle === 'simple' ? 'none' : undefined
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <span className="stat-label" style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: 'var(--accent)', fontWeight: 700 }}>
              <ArrowRightLeft size={14} /> Net Balances
            </span>
            <span className="badge badge-shared" style={{ fontSize: '0.6rem' }}>Ledger</span>
          </div>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            
            {/* Conditional Columns layout */}
            {(() => {
              const isOwed = allTimeBalances.totalOwed > 0;
              const totalAmt = Math.round(Math.abs(allTimeBalances.totalOwed));
              
              // Helper for previous month
              const cardThemeColor = isOwed ? 'var(--semantic-positive)' : 'var(--semantic-negative)';
              const iconBgColor = isOwed ? 'var(--semantic-positive-icon)' : 'var(--semantic-negative-icon)';

              if (totalAmt === 0) {
                // Settled Zero-Balance Card
                return (
                  <div style={{ 
                    display: 'flex', 
                    flexDirection: 'column', 
                    alignItems: 'center', 
                    justifyContent: 'center', 
                    padding: '1.25rem 1rem 0.75rem 1rem', 
                    position: 'relative'
                  }}>
                    {/* Top left smile icon */}
                    <div style={{ 
                      position: 'absolute', 
                      top: '0rem', 
                      left: '0rem', 
                      width: '1.8rem', 
                      height: '1.8rem', 
                      borderRadius: '50%', 
                      background: 'var(--accent-light)', 
                      color: 'var(--accent)', 
                      display: 'flex', 
                      alignItems: 'center', 
                      justifyContent: 'center' 
                    }}>
                      <Smile size={14} />
                    </div>

                    {/* Party Popper */}
                    <span style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>🎉</span>

                    {/* Title & Subtitle */}
                    <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 0.25rem 0' }}>
                      You're all settled!
                    </h3>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: '0 0 0.85rem 0' }}>
                      No outstanding balance
                    </p>

                    {/* Heart Icon */}
                    <div style={{ color: 'var(--accent-border)' }}>
                      <Heart size={14} fill="var(--accent-glow)" />
                    </div>
                  </div>
                );
              }

              // Outstanding Balance Card (Always shown if totalAmt !== 0)
              return (
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  {/* Title and Top Header */}
                  <div style={{ display: 'flex', gap: '0.85rem', alignItems: 'flex-start', position: 'relative' }}>
                    <div style={{ 
                      width: '2.5rem', 
                      height: '2.5rem', 
                      borderRadius: 'var(--radius-md)', 
                      background: iconBgColor, 
                      display: 'flex', 
                      alignItems: 'center', 
                      justifyContent: 'center',
                      color: cardThemeColor
                    }}>
                      <Wallet size={20} />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', flex: 1 }}>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                        Outstanding Balance
                      </span>
                      <span style={{ fontSize: '1.8rem', color: cardThemeColor, fontWeight: 900, letterSpacing: '-0.02em', lineHeight: '2.2rem' }}>
                        {cSign}{totalAmt.toLocaleString()}
                      </span>
                      <span style={{ fontSize: '0.7rem', color: cardThemeColor, fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.15rem' }}>
                        {isOwed ? 'You are owed' : 'You owe'} <Heart size={10} fill={cardThemeColor} style={{ marginTop: '1px' }} />
                      </span>
                    </div>
                    <div style={{ color: 'var(--text-muted)', cursor: 'pointer' }} title="Ledger balance detail">
                      <Info size={14} />
                    </div>
                  </div>

                  {/* Simplified outstanding display, hiding complex carry forward math */}
                  <div style={{ 
                    display: 'flex', 
                    justifyContent: 'space-between', 
                    alignItems: 'center', 
                    padding: '0.5rem 0',
                    marginTop: '0.25rem'
                  }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                      View detailed settlement breakdown in the Ledger
                    </span>
                  </div>

                    {/* Consolidated Spent & Saved Summary Stats */}
                    <div style={{ 
                      display: 'grid', 
                      gridTemplateColumns: '1fr 1fr', 
                      borderTop: '1px solid var(--border-color)',
                      paddingTop: '0.85rem',
                      marginTop: '0.65rem',
                      gap: '1rem' 
                    }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                        <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.03em' }}>Spent this month</span>
                        <strong style={{ fontSize: '0.98rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                          {cSign}{Math.round(myTotalSpending).toLocaleString()}
                        </strong>
                        <span style={{ fontSize: '0.58rem', color: 'var(--text-muted)' }}>
                          {cSign}{Math.round(mySharedShare).toLocaleString()} ours + {cSign}{Math.round(myPersonalSpentThisMonth).toLocaleString()} mine
                        </span>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', borderLeft: '1px solid var(--border-color)', paddingLeft: '0.75rem' }}>
                        <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.03em' }}>Saved this month</span>
                        <strong style={{ fontSize: '0.98rem', fontWeight: 700, color: 'var(--primary)' }}>
                          {cSign}{Math.round(totalSavingsThisMonth).toLocaleString()}
                        </strong>
                        <span style={{ fontSize: '0.58rem', color: 'var(--text-muted)' }}>
                          You saved {cSign}{Math.round(mySavingsThisMonth).toLocaleString()}
                        </span>
                      </div>
                    </div>
                </div>
              );
            })()}

            {/* Action Row */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', borderTop: '1px solid var(--border-color)', paddingTop: '0.65rem', marginTop: '0.85rem' }}>
              <button 
                className="btn btn-secondary" 
                style={{ padding: '0.45rem 1rem', fontSize: '0.75rem', borderRadius: 'var(--radius-full)' }}
                onClick={() => onNavigate('ledger')}
              >
                Settle Ledger
              </button>
            </div>
            </div>
        </div>
      )}

      {/* 2. CASHEW CIRCULAR RING BUDGET Cockpit */}
      {visibleWidgets.includes('circularRingBudget') && (
        <div className="glass-panel" style={{ 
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
              <span style={{ fontSize: '1.5rem', fontWeight: 700, fontFamily: 'var(--font-title)', color: gaugeColor }}>
                {remainingBudget >= 0 ? `${cSign}${Math.round(remainingBudget).toLocaleString()}` : `${cSign}${Math.round(Math.abs(remainingBudget)).toLocaleString()}`}
              </span>
              <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>
                of {cSign}{Math.round(totalBudgetLimit).toLocaleString()}
              </span>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', width: '100%', borderTop: '1px solid var(--border-color)', paddingTop: '1rem', textAlign: 'center' }}>
            <div style={{ borderRight: '1px solid var(--border-color)' }}>
              <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.03em' }}>Total Spent</span>
              <p style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                {cSign}{Math.round(totalSpentAgainstBudgets).toLocaleString()}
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
              borderTop: '1px solid var(--border-color)', 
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
                        {cSign}{Math.round(b.spent).toLocaleString()} / {cSign}{Math.round(b.limit).toLocaleString()} ({Math.round(b.percent)}%)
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
      )}

      {/* 3. SPENDING CONTRIBUTIONS SPLIT GAUGE */}
      {visibleWidgets.includes('spendingSplit') && (
        <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
              Shared Spending Split
            </span>
            <span className="badge badge-shared" style={{ fontSize: '0.58rem' }}>Contributions</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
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

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.15rem' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.1rem' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--accent)', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--accent)' }} />
                  {household.nameA}
                </span>
                <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                  Paid {cSign}{Math.round(spentA).toLocaleString()} ({Math.round(pctA)}%)
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.1rem' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                  {household.nameB}
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--text-primary)' }} />
                </span>
                <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                  Paid {cSign}{Math.round(spentB).toLocaleString()} ({Math.round(pctB)}%)
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. Top Buckets Feed (as requested in screenshot) */}
      {visibleWidgets.includes('topBuckets') && (
        <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', padding: '1.1rem 1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.2rem' }}>
            <h4 style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>Top Buckets</h4>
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
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0, padding: '0.5rem 0' }}>No active buckets</p>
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
                      borderBottom: isLast ? 'none' : '1px solid var(--border-color)',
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
                        border: `1px solid ${b.color}25`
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
                        {cSign}{Math.round(b.spent).toLocaleString()}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* 5. Recent Activity Feed */}
      {visibleWidgets.includes('recentSharedExpenses') && (
        <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', padding: '1.1rem 1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.2rem' }}>
            <h4 style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>Recent Shared Expenses</h4>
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
                      borderBottom: isLast ? 'none' : '1px solid var(--border-color)',
                      cursor: onEditExpense ? 'pointer' : 'default'
                    }}
                  >
                    <div>
                      <p style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>{expense.title}</p>
                      <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.15rem', margin: 0 }}>
                        {whoPaid} paid
                      </p>
                    </div>
                    <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.15rem' }}>
                      <p style={{ fontSize: '0.85rem', fontWeight: 900, color: 'var(--text-primary)', margin: 0 }}>
                        {cSign}{expense.amount.toLocaleString()}
                      </p>
                      <span className={`badge ${isOurs ? 'badge-ours' : expense.ownership === 'mine' ? 'badge-mine' : 'badge-partner'}`} style={{ fontSize: '0.55rem', padding: '0.1rem 0.35rem', margin: 0 }}>
                        {expense.ownership}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* 6. Outgoing vs Incoming Tabs Selector & Donut Breakdown Visualizer */}
      {visibleWidgets.includes('donutBreakdown') && (
        <>
          <div className="segment-tabs">
            <button
              type="button"
              onClick={() => {
                setBreakdownTab('outgoing');
              }}
              className={`segment-tab ${breakdownTab === 'outgoing' ? 'active' : ''}`}
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.3rem' }}
            >
              <TrendingUp size={12} />
              <span>Outgoing Breakdown</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setBreakdownTab('incoming');
              }}
              className={`segment-tab ${breakdownTab === 'incoming' ? 'active' : ''}`}
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.3rem' }}
            >
              <TrendingUp size={12} style={{ transform: 'rotate(180deg)' }} />
              <span>Incoming Breakdown</span>
            </button>
          </div>

          <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', padding: '1.25rem 1.1rem' }}>
            {breakdownTab === 'outgoing' && totalOutgoing === 0 ? (
              <div style={{ padding: '2.5rem 0', textAlign: 'center', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <span style={{ fontSize: '1.75rem' }}>🍃</span>
                <span style={{ fontSize: '0.75rem' }}>No outgoing expenses recorded for this period</span>
              </div>
            ) : breakdownTab === 'incoming' && totalIncoming === 0 ? (
              <div style={{ padding: '2.5rem 0', textAlign: 'center', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <span style={{ fontSize: '1.75rem' }}>🍃</span>
                <span style={{ fontSize: '0.75rem' }}>No incoming income recorded for this period</span>
              </div>
            ) : (
              <CashewDonutChart
                key={`${selectedMonth}-${breakdownTab}`}
                data={breakdownTab === 'outgoing' 
                  ? categoryData.map(item => ({
                      category: getCategoryName(item.category),
                      amount: item.amount,
                      percentage: item.percentage,
                      count: item.count,
                      color: getCategoryColor(item.category),
                      emoji: getCategoryIcon(item.category)
                    }))
                  : incomingData.map(item => ({
                      category: item.category,
                      amount: item.amount,
                      percentage: item.percentage,
                      color: item.color,
                      emoji: item.category.includes(household.nameA) ? '🧑‍💻' : '👩‍💻'
                    }))
                }
                totalAmount={breakdownTab === 'outgoing' ? totalOutgoing : totalIncoming}
                totalCount={breakdownTab === 'outgoing' ? monthExpenses.filter(e => !e.isSettlement).length : incomingData.length}
                type={breakdownTab}
                cSign={cSign}
              />
            )}
          </div>
        </>
      )}

      {/* 7. Savings Goals Widget */}
      {visibleWidgets.includes('savingsGoals') && (
        <div className="glass-panel glass-panel-hover" onClick={() => onNavigate('savings')} style={{ cursor: 'pointer' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <h4 style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Shared Goals progress</h4>
            <ChevronRight size={14} style={{ color: 'var(--text-muted)' }} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {savingsGoals.slice(0, 2).map((goal) => {
              const pct = goal.targetAmount > 0 ? (goal.currentAmount / goal.targetAmount) * 100 : 0;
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
                    <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{goal.name}</span>
                    {progressBarStyle !== 'simple' && (
                      <span style={{ color: 'var(--text-secondary)', fontWeight: 700 }}>
                        {Math.round(pct)}%
                      </span>
                    )}
                  </div>
                  <div className="progress-container" style={{ height: '6px' }}>
                    <div 
                      className="progress-bar" 
                      style={{ 
                        width: `${pct}%`
                      }} 
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 8. Upcoming Recurring Bills */}
      {visibleWidgets.includes('upcomingRecurringBills') && upcomingBills.length > 0 && (
        <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', padding: '1.1rem 1.25rem' }}>
          <h4 style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.2rem', margin: 0, padding: 0 }}>
            <Calendar size={14} style={{ color: 'var(--accent)' }} /> Upcoming Bills ({selectedMonthName})
          </h4>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {upcomingBills.map((re, idx) => {
              const isLast = idx === upcomingBills.length - 1;
              return (
                <div key={re.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem', padding: '0.85rem 0', borderBottom: isLast ? 'none' : '1px solid var(--border-color)' }}>
                  <div>
                    <p style={{ fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>{re.title}</p>
                    <p style={{ fontSize: '0.65rem', color: 'var(--text-muted)', margin: 0, marginTop: '0.15rem' }}>
                      Due {getFormattedDueDateText(re.dueDateDay)} • {re.type} • {re.paidBy === 'A' ? household.nameA : household.nameB} Pays
                    </p>
                  </div>
                  <span style={{ fontWeight: 700 }}>{cSign}{re.amount.toLocaleString()}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
