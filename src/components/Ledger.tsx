import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../context/AppContext';
import { CategorySegmentedBar } from './CategorySegmentedBar';
import type { CategorySegmentItem } from './CategorySegmentedBar';
import { Search, ArrowRightLeft, ArrowDown, ArrowUp, Calendar, Filter, FileText, X, ArrowRight, MoreVertical, Clock, Settings, CalendarX, ChevronLeft, ArrowLeft, LineChart, Info, Wallet, History, ChevronRight, Smile, Heart } from 'lucide-react';

interface LedgerProps {
  onEditExpense: (id: string) => void;
  onLogUpcomingPrefilled: (data: any) => void;
  onBack?: () => void;
}

export const Ledger: React.FC<LedgerProps> = ({ onEditExpense, onLogUpcomingPrefilled, onBack }) => {
  const { 
    currentUser, 
    household, 
    expenses, 
    addExpense, 
    getBalances,
    buckets,
    recurringExpenses,
    logRecurringExpense,
    skipRecurringExpenseForMonth,
    categories
  } = useApp();

  const partnerName = currentUser === 'A' ? household.nameB : household.nameA;
  const currentUserName = currentUser === 'A' ? household.nameA : household.nameB;
  const cSign = household.currency || '₹';

  const [isMounted, setIsMounted] = useState<boolean>(false);
  const [showInfo, setShowInfo] = useState<boolean>(() => localStorage.getItem('hide_ledger_info_toggle') !== 'true');
  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Month navigation state: defaults to current month
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    const latestMonth = expenses.reduce((latest, e) => {
      return e.date && e.date.substring(0, 7) > latest ? e.date.substring(0, 7) : latest;
    }, '2026-06');
    return latestMonth;
  });

  // Search & filter states for detailed transaction list
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'ours' | 'mine' | 'partner'>('all');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedBucketId, setSelectedBucketId] = useState<string | null>(null);
  const [filterPaidBy, setFilterPaidBy] = useState<'all' | 'A' | 'B'>('all');

  // Date range search states
  const getMonthRange = (monthStr: string) => {
    const year = parseInt(monthStr.substring(0, 4));
    const month = parseInt(monthStr.substring(5, 7));
    const lastDay = new Date(year, month, 0).getDate();
    return {
      start: `${monthStr}-01`,
      end: `${monthStr}-${lastDay < 10 ? '0' + lastDay : lastDay}`
    };
  };

  const [startDate, setStartDate] = useState<string>(() => getMonthRange(selectedMonth).start);
  const [endDate, setEndDate] = useState<string>(() => getMonthRange(selectedMonth).end);
  const [tempStartDate, setTempStartDate] = useState<string>(() => getMonthRange(selectedMonth).start);
  const [tempEndDate, setTempEndDate] = useState<string>(() => getMonthRange(selectedMonth).end);
  const [isAllTime, setIsAllTime] = useState<boolean>(false);
  const [showDatePicker, setShowDatePicker] = useState<boolean>(false);
  const [showFilterSheet, setShowFilterSheet] = useState<boolean>(false);
  const [showOutstandingInfo, setShowOutstandingInfo] = useState<boolean>(false);

  // Redesigned Switcher and History states
  const [activeMode, setActiveMode] = useState<'current' | 'history' | 'yearly'>('current');
  const [historyPeriod, setHistoryPeriod] = useState<5 | 12>(5);
  const [showSearchModal, setShowSearchModal] = useState<boolean>(false);
  const [selectedYear, setSelectedYear] = useState<string>(() => {
    const latestYear = expenses.reduce((latest, e) => {
      return e.date && e.date.substring(0, 4) > latest ? e.date.substring(0, 4) : latest;
    }, '2026');
    return latestYear;
  });

  const searchInputRef = React.useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (showSearchModal) {
      const timer = setTimeout(() => {
        searchInputRef.current?.focus();
      }, 80);
      return () => clearTimeout(timer);
    }
  }, [showSearchModal]);

  useEffect(() => {
    const range = getMonthRange(selectedMonth);
    setStartDate(range.start);
    setEndDate(range.end);
    setTempStartDate(range.start);
    setTempEndDate(range.end);
    setIsAllTime(false);
  }, [selectedMonth]);

  const allTimeBalances = getBalances(selectedBucketId || undefined);
  const monthlyLedgerBalances = getBalances(selectedBucketId || undefined, selectedMonth);
  const monthlyBalances = getBalances(
    selectedBucketId || undefined,
    isAllTime ? undefined : selectedMonth,
    selectedCategory,
    isAllTime ? undefined : startDate,
    isAllTime ? undefined : endDate
  );


  // Helper functions for category lookups
  const getCategoryColor = (catId: string) => {
    return categories.find(c => c.id === catId)?.color || '#6b7280';
  };
  const getCategoryIcon = (catId: string) => {
    return categories.find(c => c.id === catId)?.icon || '🏷️';
  };
  const getCategoryName = (catId: string) => {
    return categories.find(c => c.id === catId)?.name || catId;
  };

  const handleSettleUp = () => {
    const amountOwed = Math.round(Math.abs(allTimeBalances.totalOwed));
    if (amountOwed <= 0) {
      alert('You are already settled!');
      return;
    }

    const debtor = allTimeBalances.totalOwed < 0 ? currentUser : (currentUser === 'A' ? 'B' : 'A');
    const creditor = debtor === 'A' ? 'B' : 'A';
    const debtorName = debtor === 'A' ? currentUserName : partnerName;
    const creditorName = creditor === 'A' ? currentUserName : partnerName;

    if (window.confirm(`Log a settlement of ${cSign}${amountOwed.toLocaleString()} paid by ${debtorName} to ${creditorName}?`)) {
      addExpense({
        amount: amountOwed,
        title: `Settlement: ${debtorName} ➔ ${creditorName}`,
        category: 'cat-misc',
        date: new Date().toISOString().split('T')[0],
        paidBy: debtor,
        ownership: 'ours',
        visibility: 'shared',
        splitMethod: 'exact',
        splitDetails: {
          A: debtor === 'A' ? 0 : amountOwed,
          B: debtor === 'B' ? 0 : amountOwed
        },
        notes: `Ledger balance settlement on ${new Date().toLocaleDateString()}`,
        isSettlement: true,
        bucketId: selectedBucketId || 'b-1'
      });
    }
  };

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

  // --- DETAILED LIST VIEW FILTERING ---
  const filteredExpenses = visibleExpenses.filter((expense) => {
    // 1. Date filter
    const matchesDate = isAllTime 
      ? true 
      : (expense.date >= startDate && expense.date <= endDate);

    if (!matchesDate) return false;

    // 2. Search filter
    const matchesSearch = 
      expense.title.toLowerCase().includes(search.toLowerCase()) ||
      (expense.notes && expense.notes.toLowerCase().includes(search.toLowerCase())) ||
      getCategoryName(expense.category).toLowerCase().includes(search.toLowerCase());

    if (!matchesSearch) return false;

    // 3. Ownership / Tab filter
    let matchesTab = true;
    if (activeTab === 'ours') matchesTab = expense.ownership === 'ours';
    else if (activeTab === 'mine') matchesTab = expense.ownership === 'mine';
    else if (activeTab === 'partner') matchesTab = expense.ownership === 'partner';

    if (!matchesTab) return false;

    // 4. Category filter
    const matchesCategory = selectedCategory === 'All' || expense.category === selectedCategory;
    if (!matchesCategory) return false;

    // 5. Bucket filter
    const matchesBucket = selectedBucketId === null || expense.bucketId === selectedBucketId;
    if (!matchesBucket) return false;

    // 6. Paid By filter
    const matchesPaidBy = filterPaidBy === 'all' || expense.paidBy === filterPaidBy;
    if (!matchesPaidBy) return false;

    return true;
  });

  const uniqueCategories = ['All', ...Array.from(new Set(visibleExpenses.map(e => e.category)))];

  // Sort and group by date
  const sortedFilteredExpenses = [...filteredExpenses].sort((a, b) => b.date.localeCompare(a.date));
  
  const groupedExpenses: Record<string, typeof filteredExpenses> = {};
  sortedFilteredExpenses.forEach((expense) => {
    const dateKey = expense.date;
    if (!groupedExpenses[dateKey]) {
      groupedExpenses[dateKey] = [];
    }
    groupedExpenses[dateKey].push(expense);
  });

  const dateKeys = Object.keys(groupedExpenses);

  const totalCashFlow = filteredExpenses
    .filter(e => !e.isSettlement)
    .reduce((sum, e) => sum + e.amount, 0);

  // Timezone-safe date formatting helpers
  const formatDateGroupHeader = (dateStr: string) => {
    const [year, month, day] = dateStr.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    return date.toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long' });
  };

  const formatDateCapsule = (dateStr: string) => {
    const [year, month, day] = dateStr.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    return date.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  // --- RENDER METHODS ---

  const hasActiveFilters = 
    search !== '' || 
    selectedCategory !== 'All' || 
    selectedBucketId !== null || 
    activeTab !== 'all' || 
    filterPaidBy !== 'all' ||
    isAllTime;

  // --- Redesigned Calculations ---
  
  // Calculate date range outcomes for Current View (strictly date-based for upcoming bills check)
  const rangeExpenses = visibleExpenses.filter(e => {
    if (isAllTime) return true;
    return e.date >= startDate && e.date <= endDate;
  });

  // Display expenses for stats card (filters applied, excluding search query)
  const displayExpenses = visibleExpenses.filter(e => {
    const matchesDate = isAllTime ? true : (e.date >= startDate && e.date <= endDate);
    if (!matchesDate) return false;

    let matchesTab = true;
    if (activeTab === 'ours') matchesTab = e.ownership === 'ours';
    else if (activeTab === 'mine') matchesTab = e.ownership === 'mine';
    else if (activeTab === 'partner') matchesTab = e.ownership === 'partner';
    if (!matchesTab) return false;

    const matchesCategory = selectedCategory === 'All' || e.category === selectedCategory;
    if (!matchesCategory) return false;

    const matchesBucket = selectedBucketId === null || e.bucketId === selectedBucketId;
    if (!matchesBucket) return false;

    const matchesPaidBy = filterPaidBy === 'all' || e.paidBy === filterPaidBy;
    if (!matchesPaidBy) return false;

    return true;
  });
  
  // For the Spent Card and partner columns, only include shared expenses
  const sharedDisplayExpenses = displayExpenses.filter(e => e.visibility === 'shared');

  const currentMonthOutflows = sharedDisplayExpenses
    .filter(e => !e.isSettlement)
    .reduce((sum, e) => sum + e.amount, 0);
  
  const paidByA = sharedDisplayExpenses
    .filter(e => !e.isSettlement && e.paidBy === 'A')
    .reduce((sum, e) => sum + e.amount, 0);

  const paidByB = sharedDisplayExpenses
    .filter(e => !e.isSettlement && e.paidBy === 'B')
    .reduce((sum, e) => sum + e.amount, 0);

  const ledgerCategorySpentMap: Record<string, number> = {};
  sharedDisplayExpenses
    .filter(e => !e.isSettlement)
    .forEach((e) => {
      ledgerCategorySpentMap[e.category] = (ledgerCategorySpentMap[e.category] || 0) + e.amount;
    });

  const ledgerCategoryData: CategorySegmentItem[] = Object.entries(ledgerCategorySpentMap)
    .map(([category, amount]) => ({
      category: getCategoryName(category),
      amount,
      percentage: currentMonthOutflows > 0 ? (amount / currentMonthOutflows) * 100 : 0,
      color: getCategoryColor(category),
      emoji: getCategoryIcon(category)
    }))
    .sort((a, b) => b.amount - a.amount);

  // Dynamic Upcoming Bills from recurringExpenses templates
  const upcomingBills = recurringExpenses.filter(re => {
    if (!re.isActive) return false;
    if (re.skippedMonths?.includes(selectedMonth)) return false;
    const isPaid = rangeExpenses.some(e => 
      e.title.toLowerCase().includes(re.title.toLowerCase()) || 
      re.title.toLowerCase().includes(e.title.toLowerCase())
    );
    return !isPaid;
  });

  const upcomingCount = upcomingBills.length;

  // History View Calculations
  const getLastMonths = (n: number) => {
    const baseMonth = selectedMonth || '2026-06';
    const [yearStr, monthStr] = baseMonth.split('-');
    const baseYear = parseInt(yearStr);
    const baseMonthIdx = parseInt(monthStr) - 1;
    
    const list = [];
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(baseYear, baseMonthIdx - i, 1);
      const y = d.getFullYear();
      const m = d.getMonth() + 1;
      const mStr = `${y}-${m < 10 ? '0' + m : m}`;
      list.push(mStr);
    }
    return list;
  };

  const formatYLabel = (val: number) => {
    const absVal = Math.abs(val);
    const sign = val < 0 ? '-' : '';
    if (absVal >= 100000) {
      return `${sign}${cSign}${(absVal / 100000).toFixed(1)}L`;
    }
    if (absVal >= 1000) {
      return `${sign}${cSign}${Math.round(absVal / 1000)}K`;
    }
    return `${sign}${cSign}${Math.round(absVal)}`;
  };

  const formatMonthLabel = (mStr: string) => {
    const [, m] = mStr.split('-');
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return monthNames[parseInt(m) - 1];
  };

  const monthsList = getLastMonths(historyPeriod);
  const chartData = monthsList.map(mStr => {
    const monthExpenses = visibleExpenses.filter(e => e.date && e.date.startsWith(mStr) && !e.isSettlement);
    const outflow = monthExpenses.reduce((sum, e) => sum + e.amount, 0);
    const inflow = household.incomeA + household.incomeB;
    const net = inflow - outflow;
    return {
      month: mStr,
      inflow,
      outflow,
      net
    };
  });

  const netValues = chartData.map(d => d.net);
  const maxNet = Math.max(...netValues);
  const minNet = Math.min(...netValues);
  const diffVal = maxNet - minNet;
  const paddingVal = diffVal * 0.15 || 5000;
  const yMax = maxNet + paddingVal;
  const yMin = minNet - paddingVal;

  const points = chartData.map((d, i) => {
    const x = 45 + (i * (240 / (historyPeriod - 1)));
    const y = 15 + 85 * (1 - (d.net - yMin) / (yMax - yMin));
    return { x, y, month: d.month, val: d.net };
  });

  // Smooth bezier curve generator
  let linePath = '';
  if (points.length > 0) {
    linePath = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const cpX1 = p0.x + (p1.x - p0.x) / 2;
      const cpY1 = p0.y;
      const cpX2 = p0.x + (p1.x - p0.x) / 2;
      const cpY2 = p1.y;
      linePath += ` C ${cpX1} ${cpY1}, ${cpX2} ${cpY2}, ${p1.x} ${p1.y}`;
    }
  }

  const areaPath = points.length > 0 
    ? `${linePath} L ${points[points.length - 1].x} 100 L ${points[0].x} 100 Z`
    : '';

  const gridLines = [
    { y: 15, label: formatYLabel(yMax) },
    { y: 57.5, label: formatYLabel((yMax + yMin) / 2) },
    { y: 100, label: formatYLabel(yMin) }
  ];

  const shellElement = isMounted ? document.querySelector('.mobile-shell') : null;

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', paddingBottom: '2rem' }}>
      
      {/* Header title area */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '0.25rem' }}>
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
          <h2 style={{ fontSize: '1.25rem', fontFamily: 'var(--font-title)', fontWeight: 700, margin: 0 }}>Summary</h2>
        </div>
        
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginLeft: onBack ? '2.5rem' : '0' }}>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0 }}>Shared & personal accounts</p>
            <button
              type="button"
              onClick={() => {
                const nextVal = !showInfo;
                setShowInfo(nextVal);
                localStorage.setItem('hide_ledger_info_toggle', nextVal ? 'false' : 'true');
              }}
              style={{
                background: 'none',
                border: 'none',
                color: showInfo ? 'var(--accent)' : 'var(--text-muted)',
                cursor: 'pointer',
                padding: '2px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: '4px',
                transition: 'all 0.2s'
              }}
              title="Toggle help information"
            >
              <Info size={14} />
            </button>
          </div>
          
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <button
              type="button"
              onClick={() => setShowSearchModal(true)}
              style={{
                width: '36px',
                height: '36px',
                borderRadius: 'var(--radius-full)',
                background: showSearchModal ? 'var(--accent-glow)' : 'rgba(255, 255, 255, 0.03)',
                border: `1px solid ${showSearchModal ? 'var(--accent)' : 'var(--border-color)'}`,
                color: showSearchModal ? 'var(--accent)' : 'var(--text-secondary)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                outline: 'none',
                padding: 0
              }}
            >
              <Search size={18} />
            </button>
            
            <button
              type="button"
              onClick={() => setShowFilterSheet(true)}
              style={{
                width: '36px',
                height: '36px',
                borderRadius: 'var(--radius-full)',
                background: (selectedCategory !== 'All' || selectedBucketId !== null || activeTab !== 'all' || filterPaidBy !== 'all') ? 'var(--primary-glow)' : 'rgba(255, 255, 255, 0.03)',
                border: `1px solid ${(selectedCategory !== 'All' || selectedBucketId !== null || activeTab !== 'all' || filterPaidBy !== 'all') ? 'var(--primary)' : 'var(--border-color)'}`,
                color: (selectedCategory !== 'All' || selectedBucketId !== null || activeTab !== 'all' || filterPaidBy !== 'all') ? 'var(--primary)' : 'var(--text-secondary)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                outline: 'none',
                padding: 0
              }}
            >
              <Filter size={18} />
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setSelectedCategory('All');
                  setSelectedBucketId(null);
                  setActiveTab('all');
                  setFilterPaidBy('all');
                  setIsAllTime(false);
                  const range = getMonthRange(selectedMonth);
                  setStartDate(range.start);
                  setEndDate(range.end);
                  setTempStartDate(range.start);
                  setTempEndDate(range.end);
                }}
                style={{
                  background: 'var(--semantic-negative-bg)',
                  border: '1px solid var(--semantic-negative-border)',
                  color: 'var(--semantic-negative)',
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  padding: '0.35rem 0.65rem',
                  borderRadius: 'var(--radius-full)',
                  cursor: 'pointer'
                }}
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {showInfo && (
        <div className="info-banner-card animate-fade-in" style={{ marginBottom: '1.25rem' }}>
          <div className="info-banner-header">
            <div className="info-banner-title">
              <Info size={16} style={{ color: 'var(--accent)' }} />
              <span>Summary</span>
            </div>
            <button 
              type="button" 
              className="info-banner-close"
              onClick={() => {
                localStorage.setItem('hide_ledger_info_toggle', 'true');
                setShowInfo(false);
              }}
            >
              <X size={14} />
            </button>
          </div>
          <p className="info-banner-body">
            Transaction summary displays personal & shared cashflow. Use Current for this month, History for all records, and Yearly for annual aggregates.
          </p>
        </div>
      )}

      {/* Switcher Tabs */}
      <div className="segment-tabs" style={{ marginBottom: '0.25rem' }}>
        <button
          type="button"
          className={`segment-tab ${activeMode === 'current' ? 'active' : ''}`}
          onClick={() => setActiveMode('current')}
        >
          Current
        </button>
        <button
          type="button"
          className={`segment-tab ${activeMode === 'history' ? 'active' : ''}`}
          onClick={() => setActiveMode('history')}
        >
          History
        </button>
        <button
          type="button"
          className={`segment-tab ${activeMode === 'yearly' ? 'active' : ''}`}
          onClick={() => setActiveMode('yearly')}
        >
          Yearly
        </button>
      </div>



      {/* Render Current View */}
      {activeMode === 'current' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Month Range selector capsule */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', gap: '0.5rem', marginBottom: '0.25rem' }}>
            <div 
              style={{ 
                display: 'flex', 
                alignItems: 'center', 
                gap: '0.35rem', 
                background: 'rgba(255,255,255,0.02)', 
                padding: '0.35rem 0.65rem', 
                borderRadius: 'var(--radius-full)', 
                border: '1px solid var(--border-color)' 
              }}
            >
              <button 
                type="button" 
                onClick={handlePrevMonth}
                disabled={uniqueMonths.indexOf(selectedMonth) === uniqueMonths.length - 1}
                style={{ background: 'none', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', padding: '0.1rem 0.2rem', fontWeight: 'bold', fontSize: '0.75rem', opacity: uniqueMonths.indexOf(selectedMonth) === uniqueMonths.length - 1 ? 0.3 : 1 }}
              >
                &larr;
              </button>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)', minWidth: '70px', textAlign: 'center' }}>
                {formatMonth(selectedMonth).split(' ')[0]} '{formatMonth(selectedMonth).split(' ')[1].substring(2)}
              </span>
              <button 
                type="button" 
                onClick={handleNextMonth}
                disabled={uniqueMonths.indexOf(selectedMonth) === 0}
                style={{ background: 'none', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', padding: '0.1rem 0.2rem', fontWeight: 'bold', fontSize: '0.75rem', opacity: uniqueMonths.indexOf(selectedMonth) === 0 ? 0.3 : 1 }}
              >
                &rarr;
              </button>
            </div>

            <div 
              className="date-range-capsule" 
              onClick={() => setShowDatePicker(true)}
              style={{ display: 'flex', margin: 0 }}
            >
              <Clock size={13} style={{ color: 'var(--accent)' }} />
              <span style={{ fontSize: '0.7rem', fontWeight: 700 }}>
                {isAllTime ? 'All Time' : `${formatDateCapsule(startDate)} - ${formatDateCapsule(endDate)}`}
              </span>
            </div>
          </div>

          {/* Partner Payer Filter chips row */}
          <div style={{ display: 'flex', gap: '0.4rem', overflowX: 'auto', paddingBottom: '0.2rem', marginTop: '-0.35rem', scrollbarWidth: 'none', WebkitOverflowScrolling: 'touch' }}>
            <button
              type="button"
              onClick={() => setFilterPaidBy('all')}
              className={`filter-chip-item ${filterPaidBy === 'all' ? 'active' : ''}`}
              style={{ padding: '0.3rem 0.65rem', fontSize: '0.72rem', borderRadius: 'var(--radius-full)', whiteSpace: 'nowrap' }}
            >
              All Transactions
            </button>
            <button
              type="button"
              onClick={() => setFilterPaidBy('A')}
              className={`filter-chip-item ${filterPaidBy === 'A' ? 'active' : ''}`}
              style={{ padding: '0.3rem 0.65rem', fontSize: '0.72rem', borderRadius: 'var(--radius-full)', whiteSpace: 'nowrap' }}
            >
              Paid by {household.nameA}
            </button>
            <button
              type="button"
              onClick={() => setFilterPaidBy('B')}
              className={`filter-chip-item ${filterPaidBy === 'B' ? 'active' : ''}`}
              style={{ padding: '0.3rem 0.65rem', fontSize: '0.72rem', borderRadius: 'var(--radius-full)', whiteSpace: 'nowrap' }}
            >
              Paid by {household.nameB}
            </button>
          </div>

          {/* Cards (Hides during searching/filtering to show clean search result rows) */}
          {search === '' && (
            <>
              {/* Total Spent & Contributions Card */}
              <div className="net-total-card">
                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  {filterPaidBy === 'all' 
                    ? 'Total Spent' 
                    : `Spent by ${filterPaidBy === 'A' ? household.nameA : household.nameB}`}
                </span>
                <h3 style={{ fontSize: '1.85rem', fontWeight: 850, color: 'var(--text-primary)', fontFamily: 'var(--font-title)' }}>
                  {cSign}{Math.round(currentMonthOutflows).toLocaleString()}
                </h3>

                {filterPaidBy === 'all' ? (
                  (() => {
                    const diffA = paidByA - Math.round(monthlyBalances.shares.A);
                    const diffB = paidByB - Math.round(monthlyBalances.shares.B);
                    return (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '0.85rem', marginTop: '0.25rem' }}>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', textAlign: 'center' }}>
                          {/* Column A */}
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', borderRight: '1px solid rgba(255,255,255,0.05)', paddingRight: '0.75rem' }}>
                            <span style={{ fontSize: '0.7rem', color: 'var(--accent)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.05em' }}>
                              {household.nameA}
                            </span>
                            
                            <div>
                              <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)', display: 'block', textTransform: 'uppercase', fontWeight: 700, marginBottom: '0.1rem' }}>Actual Paid</span>
                              <span style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                                {cSign}{paidByA.toLocaleString()}
                              </span>
                            </div>
                            
                            <div style={{ borderTop: '1px solid rgba(255,255,255,0.03)', paddingTop: '0.5rem' }}>
                              <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)', display: 'block', textTransform: 'uppercase', fontWeight: 700, marginBottom: '0.1rem' }}>Expected Share</span>
                              <span style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                                {cSign}{Math.round(monthlyBalances.shares.A).toLocaleString()}
                              </span>
                              <span style={{ 
                                fontSize: '0.65rem', 
                                display: 'block', 
                                marginTop: '0.15rem', 
                                fontWeight: 700, 
                                color: diffA > 0 ? 'var(--semantic-positive)' : diffA < 0 ? 'var(--semantic-negative)' : 'var(--text-muted)' 
                              }}>
                                {diffA > 0 ? 'Owed +' : diffA < 0 ? 'Owes -' : ''}{cSign}{Math.abs(diffA).toLocaleString()}
                              </span>
                            </div>
                          </div>

                          {/* Column B */}
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', paddingLeft: '0.75rem' }}>
                            <span style={{ fontSize: '0.7rem', color: 'var(--accent)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.05em' }}>
                              {household.nameB}
                            </span>
                            
                            <div>
                              <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)', display: 'block', textTransform: 'uppercase', fontWeight: 700, marginBottom: '0.1rem' }}>Actual Paid</span>
                              <span style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                                {cSign}{paidByB.toLocaleString()}
                              </span>
                            </div>
                            
                            <div style={{ borderTop: '1px solid rgba(255,255,255,0.03)', paddingTop: '0.5rem' }}>
                              <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)', display: 'block', textTransform: 'uppercase', fontWeight: 700, marginBottom: '0.1rem' }}>Expected Share</span>
                              <span style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                                {cSign}{Math.round(monthlyBalances.shares.B).toLocaleString()}
                              </span>
                              <span style={{ 
                                fontSize: '0.65rem', 
                                display: 'block', 
                                marginTop: '0.15rem', 
                                fontWeight: 700, 
                                color: diffB > 0 ? 'var(--semantic-positive)' : diffB < 0 ? 'var(--semantic-negative)' : 'var(--text-muted)' 
                              }}>
                                {diffB > 0 ? 'Owed +' : diffB < 0 ? 'Owes -' : ''}{cSign}{Math.abs(diffB).toLocaleString()}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })()
                ) : (
                  <div style={{ display: 'flex', justifyContent: 'center', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '0.6rem', marginTop: '0.25rem' }}>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                      Showing expenses paid exclusively by <strong>{filterPaidBy === 'A' ? household.nameA : household.nameB}</strong>
                    </span>
                  </div>
                )}

                {currentMonthOutflows > 0 && (
                  <div style={{ width: '100%', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '0.6rem', marginTop: '0.6rem' }}>
                    <CategorySegmentedBar data={ledgerCategoryData} totalAmount={currentMonthOutflows} cSign={cSign} />
                  </div>
                )}

                {filterPaidBy === 'all' ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: 'var(--text-secondary)', fontSize: '0.72rem', marginTop: '0.65rem', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '0.65rem', width: '100%', justifyContent: 'center' }}>
                    <LineChart size={13} style={{ color: 'var(--primary)' }} />
                    <span>
                      {paidByA > paidByB ? (
                        <><strong>{household.nameA}</strong> contributes more this month</>
                      ) : paidByB > paidByA ? (
                        <><strong>{household.nameB}</strong> contributes more this month</>
                      ) : (
                        <>Contributions are split equally</>
                      )}
                    </span>
                  </div>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: 'var(--primary)', fontSize: '0.72rem', marginTop: '0.65rem', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '0.65rem', width: '100%', justifyContent: 'center', cursor: 'pointer' }} onClick={() => setFilterPaidBy('all')}>
                    <CalendarX size={13} />
                    <span>Show All Partner Transactions</span>
                  </div>
                )}
              </div>

              {/* Upcoming Bills List (Dynamic) */}
              {upcomingCount > 0 && (
                <div className="glass-panel animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', padding: '0.85rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h4 style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 700 }}>
                      Upcoming Bills
                    </h4>
                    <span className="badge badge-private" style={{ fontSize: '0.65rem', background: 'rgba(255,255,255,0.05)', color: 'var(--text-muted)' }}>
                      Unpaid Obligations
                    </span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                    {upcomingBills.map((re, index) => {
                      const catColor = getCategoryColor(re.category);
                      const iconBg = `${catColor}15`;
                      const iconColor = catColor;
                      return (
                        <div key={re.id} style={{ 
                          display: 'flex', 
                          flexDirection: 'column', 
                          gap: '0.65rem', 
                          padding: '0.65rem 0', 
                          borderBottom: index === upcomingBills.length - 1 ? 'none' : '1px solid var(--border-color)'
                        }}>
                          <div 
                             onClick={() => {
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
                                 bucketId: re.bucketId || 'b-1'
                               });
                             }}
                             style={{ 
                               display: 'flex', 
                               justifyContent: 'space-between', 
                               alignItems: 'center',
                               cursor: 'pointer'
                             }}
                           >
                             <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                               <div style={{ 
                                 width: '32px', 
                                 height: '32px', 
                                 borderRadius: 'var(--radius-full)', 
                                 background: iconBg,
                                 color: iconColor,
                                 display: 'flex',
                                 alignItems: 'center',
                                 justifyContent: 'center',
                                 fontSize: '1rem'
                               }}>
                                 {getCategoryIcon(re.category)}
                               </div>
                               <div>
                                 <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                   <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)' }}>{re.title}</span>
                                   <span className="badge badge-ours" style={{ fontSize: '0.55rem', padding: '0.05rem 0.25rem' }}>Day {re.dueDateDay}</span>
                                 </div>
                                 <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', marginTop: '0.1rem' }}>
                                   {getCategoryName(re.category)} • {re.paidBy === 'A' ? household.nameA : household.nameB} pays
                                 </div>
                               </div>
                             </div>
                             
                             <span style={{ fontSize: '0.95rem', fontWeight: 850, color: 'var(--text-primary)' }}>
                               {cSign}{re.amount.toLocaleString()}
                             </span>
                           </div>

                          {/* Actions Row */}
                          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.4rem', borderTop: '1px solid rgba(255,255,255,0.03)', paddingTop: '0.5rem' }}>
                            <button
                              type="button"
                              className="btn btn-secondary"
                              onClick={() => {
                                if (window.confirm(`Are you sure you want to skip ${re.title} for ${formatMonth(selectedMonth)}?`)) {
                                  skipRecurringExpenseForMonth(re.id, selectedMonth);
                                }
                              }}
                              style={{ 
                                padding: '0.25rem 0.55rem', 
                                fontSize: '0.68rem', 
                                borderRadius: 'var(--radius-md)', 
                                display: 'flex', 
                                alignItems: 'center', 
                                gap: '0.25rem',
                                color: 'var(--semantic-negative)',
                                background: 'var(--semantic-negative-bg)',
                                border: '1px solid var(--semantic-negative-border)'
                              }}
                            >
                              <CalendarX size={11} />
                              <span>Skip</span>
                            </button>

                            <button
                              type="button"
                              className="btn btn-primary"
                              onClick={() => {
                                let logDate = new Date().toISOString().split('T')[0];
                                if (selectedMonth && selectedMonth !== 'all') {
                                  logDate = `${selectedMonth}-${String(re.dueDateDay).padStart(2, '0')}`;
                                }
                                logRecurringExpense(re.id, logDate);
                              }}
                              style={{ 
                                padding: '0.25rem 0.65rem', 
                                fontSize: '0.68rem', 
                                borderRadius: 'var(--radius-md)', 
                                fontWeight: 700,
                                display: 'flex', 
                                alignItems: 'center', 
                                gap: '0.25rem' 
                              }}
                            >
                              <span>⚡ Log</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Settle Up Balance Cockpit */}
              <div className="glass-panel" style={{ 
                background: 'linear-gradient(135deg, var(--bg-card) 0%, var(--bg-card-hover) 100%)',
                border: '1px solid var(--border-color)'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                  <h4 style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 700 }}>
                    {selectedBucketId ? (buckets.find(b => b.id === selectedBucketId)?.name || 'Bucket Ledger') : 'Household Ledger'}
                  </h4>
                  <span className="badge badge-shared" style={{ fontSize: '0.65rem' }}>Net Balances</span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                  {(() => {
                    const isOwed = allTimeBalances.totalOwed > 0;
                    const totalAmt = Math.round(Math.abs(allTimeBalances.totalOwed));
                    const currentMonthName = formatMonth(selectedMonth).split(' ')[0];
                    
                    // Helper for previous month
                    const getPrevMonthLabel = (mStr: string) => {
                      const [year, month] = mStr.split('-');
                      const date = new Date(parseInt(year), parseInt(month) - 2, 1);
                      return date.toLocaleDateString('en-US', { month: 'long' });
                    };
                    const prevMonthName = getPrevMonthLabel(selectedMonth);

                    let thisMonthAmt = 0;
                    let carryForwardAmt = 0;

                    if (isOwed) {
                      thisMonthAmt = Math.round(monthlyLedgerBalances.totalOwed);
                      carryForwardAmt = Math.round(allTimeBalances.totalOwed - monthlyLedgerBalances.totalOwed);
                    } else {
                      thisMonthAmt = Math.round(-monthlyLedgerBalances.totalOwed);
                      carryForwardAmt = Math.round(-allTimeBalances.totalOwed - (-monthlyLedgerBalances.totalOwed));
                    }

                    const cardThemeColor = isOwed ? 'var(--semantic-positive)' : 'var(--semantic-negative)';
                    const cardBgColor = isOwed ? 'var(--semantic-positive-bg)' : 'var(--semantic-negative-bg)';
                    const iconBgColor = isOwed ? 'var(--semantic-positive-icon)' : 'var(--semantic-negative-icon)';

                    const formatBreakdownValue = (amount: number, isOwedTheme: boolean) => {
                      const displayAmt = Math.round(Math.abs(amount)).toLocaleString();
                      if (amount < 0) {
                        return (
                          <span style={{ color: 'var(--coral)', fontWeight: 700 }}>
                            -{cSign}{displayAmt}
                          </span>
                        );
                      }
                      return (
                        <span style={{ color: isOwedTheme ? 'var(--semantic-positive)' : 'var(--semantic-negative)', fontWeight: 700 }}>
                          {cSign}{displayAmt}
                        </span>
                      );
                    };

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
                          <button
                            type="button"
                            onClick={() => setShowOutstandingInfo(true)}
                            style={{ 
                              background: 'none', 
                              border: 'none', 
                              color: 'var(--text-muted)', 
                              cursor: 'pointer', 
                              padding: '0.25rem',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              borderRadius: '4px'
                            }}
                            title="Ledger balance detail"
                          >
                            <Info size={14} />
                          </button>
                        </div>

                        {/* Dotted Divider */}
                        <div style={{ borderTop: '2px dashed rgba(255, 255, 255, 0.08)', margin: '0.85rem 0' }} />

                        {/* List Rows */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                          {/* Row 1: This Month */}
                          <div 
                            className="dropdown-item"
                            onClick={() => {
                              setIsAllTime(false);
                              const range = getMonthRange(selectedMonth);
                              setStartDate(range.start);
                              setEndDate(range.end);
                            }}
                            style={{ 
                              display: 'flex', 
                              justifyContent: 'space-between', 
                              alignItems: 'center', 
                              padding: '0.45rem 0.5rem',
                              borderRadius: '8px',
                              cursor: 'pointer',
                              transition: 'background 0.2s',
                              userSelect: 'none'
                            }}
                            title="Filter list to this month"
                          >
                            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                              <div style={{ 
                                width: '1.8rem', 
                                height: '1.8rem', 
                                borderRadius: '50%', 
                                background: 'rgba(255,255,255,0.03)', 
                                display: 'flex', 
                                alignItems: 'center', 
                                justifyContent: 'center',
                                color: 'var(--text-muted)'
                              }}>
                                <Calendar size={12} />
                              </div>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.05rem' }}>
                                <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-primary)' }}>This Month</span>
                                <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>({currentMonthName})</span>
                              </div>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                              <span style={{ fontSize: '0.85rem' }}>{formatBreakdownValue(thisMonthAmt, isOwed)}</span>
                              <ChevronRight size={12} style={{ color: 'var(--text-muted)' }} />
                            </div>
                          </div>

                          {/* Row 2: Carry Forward */}
                          {carryForwardAmt !== 0 && (
                            <div 
                              className="dropdown-item"
                              onClick={() => {
                                setIsAllTime(false);
                                setStartDate('2000-01-01');
                                const range = getMonthRange(selectedMonth);
                                const prevDate = new Date(new Date(range.start).getTime() - 24 * 60 * 60 * 1000);
                                const prevDateStr = prevDate.toISOString().split('T')[0];
                                setEndDate(prevDateStr);
                              }}
                              style={{ 
                                display: 'flex', 
                                justifyContent: 'space-between', 
                                alignItems: 'center', 
                                padding: '0.45rem 0.5rem',
                                borderRadius: '8px',
                                cursor: 'pointer',
                                transition: 'background 0.2s',
                                userSelect: 'none'
                              }}
                              title="Filter list to previous carry-forward months"
                            >
                              <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                                <div style={{ 
                                  width: '1.8rem', 
                                  height: '1.8rem', 
                                  borderRadius: '50%', 
                                  background: 'rgba(255,255,255,0.03)', 
                                  display: 'flex', 
                                  alignItems: 'center', 
                                  justifyContent: 'center',
                                  color: 'var(--text-muted)'
                                }}>
                                  <History size={12} />
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.05rem' }}>
                                  <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-primary)' }}>Carry Forward</span>
                                  <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>(From {prevMonthName} and before)</span>
                                </div>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                                <span style={{ fontSize: '0.85rem' }}>{formatBreakdownValue(carryForwardAmt, isOwed)}</span>
                                <ChevronRight size={12} style={{ color: 'var(--text-muted)' }} />
                              </div>
                            </div>
                          )}

                          {/* Row 3: Total Outstanding */}
                          {carryForwardAmt !== 0 && (
                            <div style={{ 
                              display: 'flex', 
                              justifyContent: 'space-between', 
                              alignItems: 'center', 
                              background: cardBgColor, 
                              padding: '0.65rem 0.85rem', 
                              borderRadius: 'var(--radius-md)', 
                              marginTop: '0.45rem',
                              border: `1px solid ${isOwed ? 'var(--semantic-positive-border)' : 'var(--semantic-negative-border)'}`
                            }}>
                              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: isOwed ? 'var(--semantic-positive-muted)' : 'var(--semantic-negative-muted)' }}>
                                Total Outstanding
                              </span>
                              <span style={{ fontSize: '0.85rem', fontWeight: 700, color: cardThemeColor }}>
                                {cSign}{totalAmt.toLocaleString()}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Record Settlement Button */}
                        <button 
                          className="btn"
                          style={{ 
                            width: '100%', 
                            padding: '0.65rem 1rem', 
                            fontSize: '0.8rem', 
                            borderRadius: 'var(--radius-md)', 
                            fontWeight: 700,
                            background: 'var(--accent)',
                            color: 'white',
                            border: 'none',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.45rem',
                            marginTop: '0.85rem',
                            transition: 'all 0.2s ease',
                            cursor: 'pointer',
                            boxShadow: '0 4px 12px var(--accent-glow)'
                          }}
                          onClick={handleSettleUp}
                        >
                          <ArrowRightLeft size={14} />
                          <span>Record Settlement</span>
                        </button>
                      </div>
                    );
                  })()}
                </div>
              </div>
            </>
          )}

          {/* Grouped Transaction List */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {dateKeys.length === 0 ? (
              <div className="glass-panel" style={{ padding: '3.5rem 1.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                No transactions found matching the filters.
              </div>
            ) : (
              dateKeys.map((dateKey) => {
                const dayTotal = groupedExpenses[dateKey]
                  .filter(e => !e.isSettlement)
                  .reduce((sum, e) => sum + e.amount, 0);
                
                return (
                <div key={dateKey} style={{ display: 'flex', flexDirection: 'column' }}>
                  <div className="date-section-header">
                    <span>{formatDateGroupHeader(dateKey)}</span>
                    {dayTotal > 0 && (
                      <span className="day-total">-{cSign}{dayTotal.toLocaleString()}</span>
                    )}
                  </div>

                  {groupedExpenses[dateKey].map((expense) => {
                    const isSettlement = expense.isSettlement;
                    const isOurs = expense.ownership === 'ours';
                    
                    const cardColor = getCategoryColor(expense.category);
                    const cardEmoji = getCategoryIcon(expense.category);
                    const bucketObj = buckets.find(b => b.id === expense.bucketId);

                    return (
                      <div 
                        key={expense.id} 
                        onClick={() => onEditExpense(expense.id)}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '0.75rem 0.15rem',
                          gap: '0.85rem',
                          cursor: 'pointer'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', minWidth: 0, flex: 1 }}>
                          {/* Emoji category card — Cashew-style large rounded square */}
                          <div 
                            style={{ 
                              width: '48px', 
                              height: '48px', 
                              borderRadius: '14px', 
                              background: `${cardColor}18`, 
                              display: 'flex', 
                              alignItems: 'center', 
                              justifyContent: 'center',
                              fontSize: '1.35rem',
                              border: `1.5px solid ${cardColor}25`,
                              flexShrink: 0
                            }}
                          >
                            {isSettlement ? <ArrowRightLeft size={20} /> : cardEmoji}
                          </div>
                          
                          {/* Title and tags group */}
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <h4 style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', letterSpacing: '-0.01em' }}>
                              {expense.title}
                            </h4>
                            
                            <div className="transaction-tags-row">
                              {bucketObj && (
                                <span 
                                  className="tag-pill tag-pill-bucket"
                                  style={{
                                    '--bucket-color': bucketObj.color,
                                    background: `${bucketObj.color}10`,
                                    border: `1px solid ${bucketObj.color}25`,
                                    color: bucketObj.color
                                  } as React.CSSProperties}
                                >
                                  {bucketObj.icon} {bucketObj.name}
                                </span>
                              )}

                              <span 
                                className="tag-pill tag-pill-owner"
                                style={{
                                  color: expense.paidBy === 'A' ? 'var(--primary)' : 'var(--accent)',
                                  borderColor: expense.paidBy === 'A' ? 'var(--primary-glow)' : 'var(--accent-border)',
                                  background: expense.paidBy === 'A' ? 'var(--primary-light)' : 'var(--accent-light)'
                                }}
                              >
                                {expense.paidBy === 'A' ? household.nameA : household.nameB}
                              </span>

                              {!isSettlement && isOurs && (
                                <span className="tag-pill tag-pill-owner">
                                  {expense.splitMethod === 'equal' ? '50/50' : expense.splitMethod === 'income' ? 'Income' : 'Custom'}
                                </span>
                              )}
                              {(!isOurs && !isSettlement) && (
                                <span className="tag-pill tag-pill-owner" style={{ textTransform: 'capitalize' }}>
                                  {expense.ownership}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexShrink: 0 }}>
                          {expense.notes && (
                            <div 
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                padding: '4px',
                                borderRadius: '6px',
                                background: 'var(--bg-opacity-04)',
                                color: 'var(--text-muted)',
                                flexShrink: 0
                              }}
                            >
                              <FileText size={12} />
                            </div>
                          )}
                          <div style={{ textAlign: 'right' }}>
                            <div 
                              style={{ 
                                fontSize: '0.95rem', 
                                fontWeight: 700, 
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'flex-end',
                                gap: '0.15rem',
                                fontFamily: 'var(--font-title)',
                                letterSpacing: '-0.02em'
                              }}
                            >
                              {!isSettlement && (
                                <span style={{ color: 'var(--coral)', fontSize: '0.55rem', marginRight: '0.05rem' }}>▼</span>
                              )}
                              
                              <span style={{ color: isSettlement ? 'var(--primary)' : 'var(--coral)' }}>
                                {isSettlement ? '+' : ''}{cSign}{expense.amount.toLocaleString()}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
              })
            )}
          </div>

          {/* Bottom Summary & Date Range Capsule */}
          <div className="summary-capsule-row">
            <p className="summary-capsule-totals">
              Total cash flow: <span style={{ color: totalCashFlow > 0 ? 'var(--coral)' : 'var(--text-primary)' }}>
                -{cSign}{totalCashFlow.toLocaleString()}
              </span>
              {' • '}
              <span>{filteredExpenses.length} transactions</span>
            </p>

            <div 
              className="date-range-capsule" 
              onClick={() => setShowDatePicker(true)}
            >
              <Calendar size={13} />
              <span>
                {isAllTime ? 'All Time' : `${formatDateCapsule(startDate)} - ${formatDateCapsule(endDate)}`}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Render History View */}
      {activeMode === 'history' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Period Selector */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', marginBottom: '0.25rem' }}>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 700 }}>Trend Period:</span>
              <div className="segment-tabs" style={{ width: 'auto', padding: '0.15rem' }}>
                <button
                  type="button"
                  className={`segment-tab ${historyPeriod === 5 ? 'active' : ''}`}
                  onClick={() => setHistoryPeriod(5)}
                  style={{ padding: '0.25rem 0.65rem', fontSize: '0.7rem' }}
                >
                  5 Months
                </button>
                <button
                  type="button"
                  className={`segment-tab ${historyPeriod === 12 ? 'active' : ''}`}
                  onClick={() => setHistoryPeriod(12)}
                  style={{ padding: '0.25rem 0.65rem', fontSize: '0.7rem' }}
                >
                  12 Months
                </button>
              </div>
            </div>
            
            <div style={{ display: 'flex', color: 'var(--text-muted)' }}>
              <Settings size={15} />
            </div>
          </div>

          {/* SVG Chart Card */}
          <div className="history-chart-card" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Net cash flow trend</span>
            <div style={{ position: 'relative', width: '100%', marginTop: '0.25rem' }}>
              <svg viewBox="0 0 300 120" width="100%" height="auto" style={{ overflow: 'visible' }}>
                <defs>
                  <linearGradient id="chart-glow" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.35" />
                    <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.00" />
                  </linearGradient>
                </defs>

                {/* Grid lines and y-axis labels */}
                {gridLines.map((gl, i) => (
                  <g key={i}>
                    <line 
                      x1="45" 
                      y1={gl.y} 
                      x2="285" 
                      y2={gl.y} 
                      stroke="rgba(255, 255, 255, 0.05)" 
                      strokeDasharray="3,3" 
                    />
                    <text 
                      x="40" 
                      y={gl.y + 2.5} 
                      textAnchor="end" 
                      fontSize="6.5" 
                      fill="var(--text-muted)" 
                      fontWeight="700"
                    >
                      {gl.label}
                    </text>
                  </g>
                ))}

                {/* Vertical dashlines for months */}
                {points.map((p, idx) => (
                  <line 
                    key={idx} 
                    x1={p.x} 
                    y1="15" 
                    x2={p.x} 
                    y2="100" 
                    stroke="rgba(255, 255, 255, 0.02)" 
                    strokeDasharray="2,2" 
                  />
                ))}

                {/* Area fill under the curve */}
                {areaPath && <path d={areaPath} fill="url(#chart-glow)" />}

                {/* Bold trend line */}
                {linePath && (
                  <path 
                    d={linePath} 
                    fill="none" 
                    stroke="var(--accent)" 
                    strokeWidth="2.5" 
                    strokeLinecap="round" 
                    strokeLinejoin="round" 
                  />
                )}

                {/* Circular markers at each data point */}
                {points.map((p, idx) => (
                  <g key={idx}>
                    <circle 
                      cx={p.x} 
                      cy={p.y} 
                      r="3.5" 
                      fill="var(--accent)" 
                      stroke="var(--bg-card)" 
                      strokeWidth="1.5" 
                    />
                    <text 
                      x={p.x} 
                      y={p.y - 6} 
                      textAnchor="middle" 
                      fontSize="6" 
                      fill="var(--text-primary)" 
                      fontWeight="800"
                    >
                      {formatYLabel(p.val).replace(cSign, '')}
                    </text>
                  </g>
                ))}

                {/* X Axis month labels */}
                {points.map((p, idx) => (
                  <text 
                    key={idx} 
                    x={p.x} 
                    y="112" 
                    textAnchor="middle" 
                    fontSize="7" 
                    fill="var(--text-muted)" 
                    fontWeight="800"
                  >
                    {formatMonthLabel(p.month)}
                  </text>
                ))}
              </svg>
            </div>
          </div>

          {/* Past Month Listing */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', marginTop: '0.5rem' }}>
              Monthly summary history
            </span>
            {[...chartData].reverse().map((d) => {
              const [year, month] = d.month.split('-');
              const monthDate = new Date(parseInt(year), parseInt(month) - 1, 1);
              const monthName = monthDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
              
              return (
                <div 
                  key={d.month}
                  className="history-list-row"
                  onClick={() => {
                    setSelectedMonth(d.month);
                    setActiveMode('current');
                  }}
                >
                  <div className="history-month-info">
                    <span className="history-month-name">{monthName}</span>
                    <span className="history-month-total" style={{ color: d.net >= 0 ? 'var(--primary)' : 'var(--coral)' }}>
                      {d.net >= 0 ? '+' : '-'}{cSign}{Math.round(Math.abs(d.net)).toLocaleString()}
                    </span>
                  </div>

                  <div className="history-split-details">
                    <div className="history-split-row" style={{ color: 'var(--primary)' }}>
                      <ArrowUp size={12} />
                      <span>Inflow: {cSign}{d.inflow.toLocaleString()}</span>
                    </div>
                    <div className="history-split-row" style={{ color: 'var(--coral)' }}>
                      <ArrowDown size={12} />
                      <span>Outflow: {cSign}{d.outflow.toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Render Yearly View */}
      {activeMode === 'yearly' && (() => {
        const uniqueYears = Array.from(
          new Set([
            '2026',
            '2025',
            '2024',
            ...visibleExpenses.filter(e => e.date).map(e => e.date.substring(0, 4))
          ])
        ).sort((a, b) => b.localeCompare(a));

        const yearlyExpenses = visibleExpenses.filter(e => e.date && e.date.startsWith(selectedYear));

        const yearlyOutflows = yearlyExpenses
          .filter(e => !e.isSettlement)
          .reduce((sum, e) => sum + e.amount, 0);

        const yearlyOutflowsCount = yearlyExpenses.filter(e => !e.isSettlement).length;

        const yearlyPaidByA = yearlyExpenses
          .filter(e => !e.isSettlement && e.paidBy === 'A')
          .reduce((sum, e) => sum + e.amount, 0);

        const yearlyPaidByB = yearlyExpenses
          .filter(e => !e.isSettlement && e.paidBy === 'B')
          .reduce((sum, e) => sum + e.amount, 0);

        const categoryTotals: Record<string, number> = {};
        yearlyExpenses.forEach(e => {
          if (e.isSettlement) return;
          categoryTotals[e.category] = (categoryTotals[e.category] || 0) + e.amount;
        });

        const yearlyCategories = Object.entries(categoryTotals)
          .map(([category, amount]) => ({
            category,
            amount,
            percentage: yearlyOutflows > 0 ? Math.round((amount / yearlyOutflows) * 100) : 0
          }))
          .sort((a, b) => b.amount - a.amount);

        return (
          <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {/* Year selector capsule */}
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', width: '100%', marginBottom: '0.25rem' }}>
              <div 
                style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '0.5rem', 
                  background: 'rgba(255,255,255,0.02)', 
                  padding: '0.45rem 1rem', 
                  borderRadius: 'var(--radius-full)', 
                  border: '1px solid var(--border-color)',
                  boxShadow: 'var(--shadow-sm)'
                }}
              >
                <button 
                  type="button" 
                  onClick={() => {
                    const idx = uniqueYears.indexOf(selectedYear);
                    if (idx < uniqueYears.length - 1) {
                      setSelectedYear(uniqueYears[idx + 1]);
                    }
                  }}
                  disabled={uniqueYears.indexOf(selectedYear) === uniqueYears.length - 1}
                  style={{ background: 'none', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', padding: '0.1rem 0.4rem', fontWeight: 'bold', fontSize: '0.85rem', opacity: uniqueYears.indexOf(selectedYear) === uniqueYears.length - 1 ? 0.3 : 1 }}
                >
                  &larr;
                </button>
                <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)', minWidth: '70px', textAlign: 'center', letterSpacing: '0.05em' }}>
                  {selectedYear}
                </span>
                <button 
                  type="button" 
                  onClick={() => {
                    const idx = uniqueYears.indexOf(selectedYear);
                    if (idx > 0) {
                      setSelectedYear(uniqueYears[idx - 1]);
                    }
                  }}
                  disabled={uniqueYears.indexOf(selectedYear) === 0}
                  style={{ background: 'none', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', padding: '0.1rem 0.4rem', fontWeight: 'bold', fontSize: '0.85rem', opacity: uniqueYears.indexOf(selectedYear) === 0 ? 0.3 : 1 }}
                >
                  &rarr;
                </button>
              </div>
            </div>

            {/* Annual summary spent card */}
            <div className="net-total-card" style={{ background: 'linear-gradient(135deg, var(--bg-card) 0%, var(--bg-card-hover) 100%)' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Annual Outflows</span>
              <h3 style={{ fontSize: '1.85rem', fontWeight: 850, color: 'var(--text-primary)', fontFamily: 'var(--font-title)' }}>
                {cSign}{Math.round(yearlyOutflows).toLocaleString()}
              </h3>

              <div style={{ display: 'flex', justifyContent: 'center', gap: '2.5rem', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '0.75rem', marginTop: '0.35rem' }}>
                <div>
                  <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', display: 'block', textTransform: 'uppercase', fontWeight: 700 }}>{household.nameA}</span>
                  <span style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--primary)' }}>
                    {cSign}{yearlyPaidByA.toLocaleString()}
                  </span>
                </div>
                <div>
                  <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', display: 'block', textTransform: 'uppercase', fontWeight: 700 }}>{household.nameB}</span>
                  <span style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--accent)' }}>
                    {cSign}{yearlyPaidByB.toLocaleString()}
                  </span>
                </div>
              </div>

              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600, marginTop: '0.2rem' }}>
                {yearlyOutflowsCount} transactions in {selectedYear}
              </span>
            </div>

            {/* Category Breakdown list */}
            <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', padding: '1.15rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.50rem' }}>
                <h4 style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 700 }}>
                  Category Breakdown
                </h4>
                <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                  % of annual spend
                </span>
              </div>

              {yearlyCategories.length === 0 ? (
                <div style={{ padding: '2rem 1rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                  No transaction data available for this year.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {yearlyCategories.map(({ category, amount, percentage }) => {
                    const cardColor = getCategoryColor(category);
                    const cardEmoji = getCategoryIcon(category);
                    const percentageRounded = percentage || 0;
                    
                    return (
                      <div key={category} style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                            <span style={{ fontSize: '1.1rem' }}>{cardEmoji}</span>
                            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                              {getCategoryName(category)}
                            </span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                              {cSign}{amount.toLocaleString()}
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
                            height: '6px', 
                            background: 'rgba(255, 255, 255, 0.04)', 
                            borderRadius: 'var(--radius-full)',
                            overflow: 'hidden',
                            position: 'relative'
                          }}
                        >
                          <div 
                            style={{
                              width: `${percentageRounded}%`,
                              height: '100%',
                              background: cardColor,
                              borderRadius: 'var(--radius-full)',
                              opacity: 0.85
                            }}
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
      })()}

      {/* Portaled Overlays (Modals & Bottom Sheet) to avoid positioning contexts inside scroll contents */}
      {shellElement ? (
        createPortal(
          <>
            {/* Custom Date Range Picker Modal */}
            <div 
              className={`date-picker-overlay ${showDatePicker ? 'show' : ''}`}
              onClick={() => {
                setShowDatePicker(false);
                setTempStartDate(startDate);
                setTempEndDate(endDate);
              }}
            >
              <div 
                className="date-picker-modal"
                onClick={(e) => e.stopPropagation()}
                style={{
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 'var(--radius-lg)',
                  boxShadow: 'var(--shadow-lg)',
                  padding: '1.5rem',
                  width: '95%',
                  maxWidth: '360px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '1.25rem',
                  backdropFilter: 'blur(20px)',
                  WebkitBackdropFilter: 'blur(20px)'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h3 style={{ fontSize: '1rem', fontWeight: 700, fontFamily: 'var(--font-title)', color: 'var(--text-primary)' }}>Select range</h3>
                  <Calendar size={16} style={{ color: 'var(--accent)' }} />
                </div>

                <div className="date-range-display" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', margin: '0.5rem 0' }}>
                  <div className="date-input-field" style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', flex: 1, position: 'relative' }}>
                    <span style={{ fontSize: '0.6rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'center' }}>Start Date</span>
                    <input
                      type="date"
                      value={tempStartDate}
                      onChange={(e) => setTempStartDate(e.target.value)}
                      style={{
                        background: 'var(--bg-opacity-02)',
                        border: 'none',
                        borderBottom: '2px solid var(--bg-opacity-10)',
                        borderRadius: '4px 4px 0 0',
                        color: 'var(--text-primary)',
                        fontFamily: 'var(--font-title)',
                        fontSize: '0.95rem',
                        fontWeight: 700,
                        padding: '0.5rem 0.25rem',
                        textAlign: 'center',
                        width: '100%',
                        outline: 'none',
                        cursor: 'pointer',
                        WebkitAppearance: 'none',
                        appearance: 'none'
                      }}
                    />
                  </div>

                  <ArrowRight size={16} style={{ color: 'var(--text-muted)', marginTop: '1.1rem', flexShrink: 0 }} />

                  <div className="date-input-field" style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', flex: 1, position: 'relative' }}>
                    <span style={{ fontSize: '0.6rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'center' }}>End Date</span>
                    <input
                      type="date"
                      value={tempEndDate}
                      onChange={(e) => setTempEndDate(e.target.value)}
                      style={{
                        background: 'var(--bg-opacity-02)',
                        border: 'none',
                        borderBottom: '2px solid var(--bg-opacity-10)',
                        borderRadius: '4px 4px 0 0',
                        color: 'var(--text-primary)',
                        fontFamily: 'var(--font-title)',
                        fontSize: '0.95rem',
                        fontWeight: 700,
                        padding: '0.5rem 0.25rem',
                        textAlign: 'center',
                        width: '100%',
                        outline: 'none',
                        cursor: 'pointer',
                        WebkitAppearance: 'none',
                        appearance: 'none'
                      }}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.5rem' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAllTime(true);
                      setShowDatePicker(false);
                    }}
                    className="btn btn-secondary"
                    style={{ padding: '0.5rem 1rem', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.35rem', borderRadius: 'var(--radius-full)' }}
                  >
                    <Calendar size={12} />
                    <span>All Time</span>
                  </button>

                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      type="button"
                      onClick={() => {
                        setShowDatePicker(false);
                        setTempStartDate(startDate);
                        setTempEndDate(endDate);
                      }}
                      className="btn btn-secondary"
                      style={{ padding: '0.5rem 1rem', fontSize: '0.75rem', border: 'none', background: 'none', borderRadius: 'var(--radius-full)' }}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (tempStartDate && tempEndDate) {
                          setStartDate(tempStartDate);
                          setEndDate(tempEndDate);
                          setIsAllTime(false);
                          setShowDatePicker(false);
                        } else {
                          alert('Please select valid dates.');
                        }
                      }}
                      className="btn btn-primary"
                      style={{ padding: '0.5rem 1.25rem', fontSize: '0.75rem', borderRadius: 'var(--radius-full)' }}
                    >
                      OK
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Outstanding Balance Info Modal */}
            <div 
              className={`date-picker-overlay ${showOutstandingInfo ? 'show' : ''}`}
              onClick={() => setShowOutstandingInfo(false)}
              style={{ zIndex: 130 }}
            >
              <div 
                className="date-picker-modal"
                onClick={(e) => e.stopPropagation()}
                style={{
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 'var(--radius-lg)',
                  boxShadow: 'var(--shadow-lg)',
                  padding: '1.5rem',
                  width: '95%',
                  maxWidth: '350px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '1rem',
                  backdropFilter: 'blur(20px)',
                  WebkitBackdropFilter: 'blur(20px)'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.65rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    <Info size={18} style={{ color: 'var(--accent)' }} />
                    <h3 style={{ fontSize: '1rem', fontWeight: 700, fontFamily: 'var(--font-title)', color: 'var(--text-primary)', margin: 0 }}>Calculation Details</h3>
                  </div>
                  <button 
                    type="button"
                    onClick={() => setShowOutstandingInfo(false)}
                    style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', padding: 0 }}
                  >
                    <X size={18} />
                  </button>
                </div>

                {(() => {
                  const monthlyOwed = Math.round(monthlyLedgerBalances.totalOwed);
                  const absMonthlyOwed = Math.abs(monthlyOwed);

                  const allTimeOwed = Math.round(allTimeBalances.totalOwed);
                  const carryForward = Math.round(allTimeBalances.totalOwed - monthlyLedgerBalances.totalOwed);
                  const absCarryForward = Math.abs(carryForward);

                  const diffA = paidByA - Math.round(monthlyBalances.shares.A);
                  const diffB = paidByB - Math.round(monthlyBalances.shares.B);

                  const monthlySettlementsA = displayExpenses
                    .filter(e => e.isSettlement && e.paidBy === 'A')
                    .reduce((sum, e) => sum + e.amount, 0);

                  const monthlySettlementsB = displayExpenses
                    .filter(e => e.isSettlement && e.paidBy === 'B')
                    .reduce((sum, e) => sum + e.amount, 0);

                  const finalNetA = diffA + monthlySettlementsA - monthlySettlementsB;
                  const finalNetB = diffB + monthlySettlementsB - monthlySettlementsA;

                  return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: '1.45' }}>
                      <p style={{ margin: 0 }}>
                        Here is the calculation breakdown for your outstanding balances:
                      </p>

                      {/* Section 1: This Month */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', background: 'rgba(255,255,255,0.02)', padding: '0.65rem 0.8rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, color: 'var(--text-primary)' }}>
                          <span>📅 This Month ({selectedMonth})</span>
                          <span style={{ color: monthlyOwed >= 0 ? 'var(--semantic-positive)' : 'var(--semantic-negative)' }}>
                            {monthlyOwed >= 0 ? 'Owed' : 'Owes'} {cSign}{absMonthlyOwed.toLocaleString()}
                          </span>
                        </div>
                        <div style={{ borderTop: '1px dashed rgba(255,255,255,0.05)', margin: '0.15rem 0' }} />
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                          <div>
                            <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{household.nameA}</span>
                            <div style={{ display: 'flex', justifyContent: 'space-between', paddingLeft: '0.5rem', color: 'var(--text-muted)' }}>
                              <span>Paid (Expenses):</span>
                              <span>{cSign}{paidByA.toLocaleString()}</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', paddingLeft: '0.5rem', color: 'var(--text-muted)' }}>
                              <span>Expected Share:</span>
                              <span>{cSign}{Math.round(monthlyBalances.shares.A).toLocaleString()}</span>
                            </div>
                            {monthlySettlementsA > 0 && (
                              <div style={{ display: 'flex', justifyContent: 'space-between', paddingLeft: '0.5rem', color: 'var(--text-muted)' }}>
                                <span>Settlements Paid:</span>
                                <span style={{ color: 'var(--semantic-positive)' }}>+{cSign}{monthlySettlementsA.toLocaleString()}</span>
                              </div>
                            )}
                            {monthlySettlementsB > 0 && (
                              <div style={{ display: 'flex', justifyContent: 'space-between', paddingLeft: '0.5rem', color: 'var(--text-muted)' }}>
                                <span>Settlements Received:</span>
                                <span style={{ color: 'var(--semantic-negative)' }}>-{cSign}{monthlySettlementsB.toLocaleString()}</span>
                              </div>
                            )}
                            <div style={{ display: 'flex', justifyContent: 'space-between', paddingLeft: '0.5rem', fontWeight: 600, color: finalNetA >= 0 ? 'var(--semantic-positive)' : 'var(--semantic-negative)' }}>
                              <span>Net Position:</span>
                              <span>{finalNetA >= 0 ? '+' : ''}{cSign}{finalNetA.toLocaleString()}</span>
                            </div>
                          </div>
                          <div style={{ borderTop: '1px dashed rgba(255,255,255,0.03)', margin: '0.15rem 0' }} />
                          <div>
                            <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{household.nameB}</span>
                            <div style={{ display: 'flex', justifyContent: 'space-between', paddingLeft: '0.5rem', color: 'var(--text-muted)' }}>
                              <span>Paid (Expenses):</span>
                              <span>{cSign}{paidByB.toLocaleString()}</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', paddingLeft: '0.5rem', color: 'var(--text-muted)' }}>
                              <span>Expected Share:</span>
                              <span>{cSign}{Math.round(monthlyBalances.shares.B).toLocaleString()}</span>
                            </div>
                            {monthlySettlementsB > 0 && (
                              <div style={{ display: 'flex', justifyContent: 'space-between', paddingLeft: '0.5rem', color: 'var(--text-muted)' }}>
                                <span>Settlements Paid:</span>
                                <span style={{ color: 'var(--semantic-positive)' }}>+{cSign}{monthlySettlementsB.toLocaleString()}</span>
                              </div>
                            )}
                            {monthlySettlementsA > 0 && (
                              <div style={{ display: 'flex', justifyContent: 'space-between', paddingLeft: '0.5rem', color: 'var(--text-muted)' }}>
                                <span>Settlements Received:</span>
                                <span style={{ color: 'var(--semantic-negative)' }}>-{cSign}{monthlySettlementsA.toLocaleString()}</span>
                              </div>
                            )}
                            <div style={{ display: 'flex', justifyContent: 'space-between', paddingLeft: '0.5rem', fontWeight: 600, color: finalNetB >= 0 ? 'var(--semantic-positive)' : 'var(--semantic-negative)' }}>
                              <span>Net Position:</span>
                              <span>{finalNetB >= 0 ? '+' : ''}{cSign}{finalNetB.toLocaleString()}</span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Section 2: Carry Forward (if any) */}
                      {carryForward !== 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', background: 'rgba(255,255,255,0.02)', padding: '0.65rem 0.8rem', borderRadius: '8px', border: '1px solid var(--border-color)', fontWeight: 700, color: 'var(--text-primary)' }}>
                          <span>⏮️ Carry Forward:</span>
                          <span style={{ color: carryForward >= 0 ? 'var(--semantic-positive)' : 'var(--semantic-negative)' }}>
                            {carryForward >= 0 ? 'Owed' : 'Owes'} {cSign}{absCarryForward.toLocaleString()}
                          </span>
                        </div>
                      )}

                      {/* Section 3: Total Outstanding */}
                      {carryForward !== 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', background: allTimeOwed >= 0 ? 'var(--semantic-positive-bg)' : 'var(--semantic-negative-bg)', padding: '0.75rem 0.8rem', borderRadius: '8px', border: `1px solid ${allTimeOwed >= 0 ? 'var(--semantic-positive-border)' : 'var(--semantic-negative-border)'}`, fontWeight: 700, color: allTimeOwed >= 0 ? 'var(--semantic-positive)' : 'var(--semantic-negative)', fontSize: '0.85rem' }}>
                          <span>💼 Total Outstanding:</span>
                          <span>{allTimeOwed >= 0 ? 'Owed' : 'Owes'} {cSign}{Math.abs(allTimeOwed).toLocaleString()}</span>
                        </div>
                      )}
                    </div>
                  );
                })()}

                <button
                  type="button"
                  onClick={() => setShowOutstandingInfo(false)}
                  className="btn btn-primary"
                  style={{ width: '100%', padding: '0.65rem', fontSize: '0.8rem', borderRadius: 'var(--radius-full)', marginTop: '0.5rem' }}
                >
                  Got it
                </button>
              </div>
            </div>

            {/* Advanced Filters Bottom Sheet */}
            <div 
              className={`bottom-sheet-backdrop ${showFilterSheet ? 'show' : ''}`}
              onClick={() => setShowFilterSheet(false)}
              style={{ zIndex: 110 }}
            />
            <div 
              className={`bottom-sheet-panel ${showFilterSheet ? 'show' : ''}`}
              style={{ padding: '1.25rem 1.25rem 2rem 1.25rem', zIndex: 111 }}
            >
              <div className="bottom-sheet-grab" />
              
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                <div>
                  <h3 style={{ fontSize: '1rem', fontWeight: 700 }}>Advanced Filters</h3>
                  <p style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Combine multiple dimensions</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowFilterSheet(false)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer',
                    padding: '0.3rem'
                  }}
                >
                  <X size={18} />
                </button>
              </div>

              <div className="filter-options-grid">
                <div className="filter-option-section">
                  <span className="form-label" style={{ fontSize: '0.65rem' }}>Category</span>
                  <div className="filter-chips-deck">
                    {uniqueCategories.map((cat) => {
                      const isActive = selectedCategory === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setSelectedCategory(cat)}
                          className={`filter-chip-item ${isActive ? 'active' : ''}`}
                        >
                          {cat === 'All' ? 'All Categories' : `${getCategoryIcon(cat)} ${getCategoryName(cat)}`}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="filter-option-section">
                  <span className="form-label" style={{ fontSize: '0.65rem' }}>Bucket</span>
                  <div className="filter-chips-deck">
                    <button
                      type="button"
                      onClick={() => setSelectedBucketId(null)}
                      className={`filter-chip-item ${selectedBucketId === null ? 'active' : ''}`}
                    >
                      All Buckets
                    </button>
                    {buckets.map((b) => {
                      const isActive = selectedBucketId === b.id;
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => setSelectedBucketId(b.id)}
                          className={`filter-chip-item ${isActive ? 'active' : ''}`}
                          style={{ borderColor: isActive ? b.color : 'var(--border-color)' }}
                        >
                          {b.icon} {b.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="filter-option-section">
                  <span className="form-label" style={{ fontSize: '0.65rem' }}>Ownership</span>
                  <div className="filter-chips-deck">
                    {(['all', 'ours', 'mine', 'partner'] as const).map((tab) => {
                      const isActive = activeTab === tab;
                      const label = tab === 'all' ? 'All' : tab === 'ours' ? 'Shared' : tab === 'mine' ? 'Mine' : 'Gift/Surprise';
                      return (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => setActiveTab(tab)}
                          className={`filter-chip-item ${isActive ? 'active' : ''}`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="filter-option-section">
                  <span className="form-label" style={{ fontSize: '0.65rem' }}>Paid By</span>
                  <div className="filter-chips-deck">
                    <button
                      type="button"
                      onClick={() => setFilterPaidBy('all')}
                      className={`filter-chip-item ${filterPaidBy === 'all' ? 'active' : ''}`}
                    >
                      All Transactions
                    </button>
                    <button
                      type="button"
                      onClick={() => setFilterPaidBy('A')}
                      className={`filter-chip-item ${filterPaidBy === 'A' ? 'active' : ''}`}
                    >
                      Paid by {household.nameA}
                    </button>
                    <button
                      type="button"
                      onClick={() => setFilterPaidBy('B')}
                      className={`filter-chip-item ${filterPaidBy === 'B' ? 'active' : ''}`}
                    >
                      Paid by {household.nameB}
                    </button>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem', marginTop: '1.75rem' }}>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('All');
                    setSelectedBucketId(null);
                    setActiveTab('all');
                    setFilterPaidBy('all');
                  }}
                  className="btn btn-secondary"
                  style={{ flex: 1, padding: '0.65rem', fontSize: '0.8rem' }}
                >
                  Reset Filters
                </button>
                
                <button
                  type="button"
                  onClick={() => setShowFilterSheet(false)}
                  className="btn btn-primary"
                  style={{ flex: 1.5, padding: '0.65rem', fontSize: '0.8rem' }}
                >
                  Apply Filters
                </button>
              </div>
            </div>

            {/* Search Modal full height overlay */}
            <div 
              className={`bottom-sheet-backdrop ${showSearchModal ? 'show' : ''}`}
              onClick={() => setShowSearchModal(false)}
              style={{ zIndex: 105 }}
            />
            <div 
              className={`bottom-sheet-panel ${showSearchModal ? 'show' : ''}`}
              style={{ 
                height: '100%', 
                maxHeight: '100%', 
                top: 0, 
                bottom: 0, 
                borderRadius: 0, 
                padding: 'calc(env(safe-area-inset-top, 0px) + 0.85rem) 1.25rem 1.5rem 1.25rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '1rem',
                background: 'var(--bg-app)',
                zIndex: 106
              }}
            >
              {/* Header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', padding: '0.25rem 0' }}>
                <button
                  type="button"
                  onClick={() => setShowSearchModal(false)}
                  style={{ background: 'none', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', padding: '0.25rem', display: 'flex', alignItems: 'center' }}
                >
                  <ChevronLeft size={24} />
                </button>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>Search</h3>
                <button
                  type="button"
                  style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: '0.25rem', display: 'flex', alignItems: 'center' }}
                >
                  <MoreVertical size={20} />
                </button>
              </div>

              {/* Input Row */}
              <div style={{ display: 'flex', gap: '0.65rem', width: '100%', alignItems: 'center' }}>
                <div style={{ position: 'relative', flex: 1 }}>
                  <input
                    ref={searchInputRef}
                    type="text"
                    placeholder="Search..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="form-input"
                    style={{
                      margin: 0,
                      paddingLeft: '0.85rem',
                      paddingRight: '2.25rem',
                      borderRadius: '12px',
                      background: 'var(--bg-card)',
                      border: '1px solid var(--border-color)',
                      fontSize: '0.85rem',
                      height: '42px',
                      width: '100%',
                      outline: 'none',
                      color: 'var(--text-primary)'
                    }}
                  />
                  <Search 
                    size={16} 
                    style={{
                      position: 'absolute',
                      right: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--text-muted)',
                      pointerEvents: 'none'
                    }}
                  />
                </div>

                {/* Calendar Button */}
                <button
                  type="button"
                  onClick={() => setShowDatePicker(true)}
                  style={{
                    width: '42px',
                    height: '42px',
                    borderRadius: '12px',
                    background: 'var(--accent-light)',
                    border: '1px solid var(--accent-border)',
                    color: 'var(--accent)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    outline: 'none'
                  }}
                >
                  <Calendar size={18} />
                </button>

                {/* Filter Button */}
                <button
                  type="button"
                  onClick={() => setShowFilterSheet(true)}
                  style={{
                    width: '42px',
                    height: '42px',
                    borderRadius: '12px',
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border-color)',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    outline: 'none'
                  }}
                >
                  <Filter size={18} />
                </button>
              </div>

              {/* Scrolled Content Area */}
              <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.5rem', paddingBottom: '2rem' }}>
                {dateKeys.length === 0 ? (
                  <div style={{ padding: '3.5rem 1.5rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                    No matching transactions.
                  </div>
                ) : (
                  dateKeys.map((dateKey) => {
                    const dayTotal = groupedExpenses[dateKey]
                      .filter(e => !e.isSettlement)
                      .reduce((sum, e) => sum + e.amount, 0);

                    return (
                    <div key={dateKey} style={{ display: 'flex', flexDirection: 'column' }}>
                      <div className="date-section-header">
                        <span>{formatDateGroupHeader(dateKey)}</span>
                        {dayTotal > 0 && (
                          <span className="day-total">-{cSign}{dayTotal.toLocaleString()}</span>
                        )}
                      </div>

                      {groupedExpenses[dateKey].map((expense) => {
                        const isSettlement = expense.isSettlement;
                        const isOurs = expense.ownership === 'ours';
                        const cardColor = getCategoryColor(expense.category);
                        const cardEmoji = getCategoryIcon(expense.category);
                        const bucketObj = buckets.find(b => b.id === expense.bucketId);

                        return (
                          <div 
                            key={expense.id} 
                            onClick={() => {
                              setShowSearchModal(false);
                              onEditExpense(expense.id);
                            }}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              padding: '0.75rem 0.15rem',
                              gap: '0.85rem',
                              cursor: 'pointer'
                            }}
                          >
                            <div style={{ display: 'flex', gap: '0.85rem', alignItems: 'center', flex: 1, minWidth: 0 }}>
                              {/* Cashew-style large rounded square */}
                              <div style={{
                                width: '48px',
                                height: '48px',
                                borderRadius: '14px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                background: isSettlement ? 'var(--primary-glow)' : `${cardColor}18`,
                                color: isSettlement ? 'var(--primary)' : cardColor,
                                border: `1.5px solid ${isSettlement ? 'var(--primary)' : cardColor}25`,
                                fontSize: '1.35rem',
                                flexShrink: 0
                              }}>
                                {isSettlement ? (
                                  <ArrowRightLeft size={20} />
                                ) : (
                                  <span>{cardEmoji}</span>
                                )}
                              </div>

                              <div style={{ flex: 1, minWidth: 0 }}>
                                <h4 style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', letterSpacing: '-0.01em' }}>
                                  {expense.title}
                                </h4>
                                
                                <div className="transaction-tags-row">
                                  <span 
                                    className="tag-pill tag-pill-category"
                                    style={{
                                      background: `${cardColor}15`,
                                      border: `1px solid ${cardColor}25`,
                                      color: cardColor
                                    }}
                                  >
                                    {getCategoryName(expense.category)}
                                  </span>

                                  {bucketObj && (
                                    <span 
                                      className="tag-pill tag-pill-bucket"
                                      style={{
                                        '--bucket-color': bucketObj.color,
                                        background: `${bucketObj.color}10`,
                                        border: `1px solid ${bucketObj.color}25`,
                                        color: bucketObj.color
                                      } as React.CSSProperties}
                                    >
                                      {bucketObj.icon} {bucketObj.name}
                                    </span>
                                  )}

                                  {isOurs && !isSettlement && (
                                    <span className="tag-pill tag-pill-owner">
                                      {expense.splitMethod === 'equal' ? '50/50' : expense.splitMethod === 'income' ? 'Income' : 'Custom'}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexShrink: 0 }}>
                              {expense.notes && (
                                <div 
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    padding: '4px',
                                    borderRadius: '6px',
                                    background: 'var(--bg-opacity-04)',
                                    color: 'var(--text-muted)',
                                    flexShrink: 0
                                  }}
                                >
                                  <FileText size={12} />
                                </div>
                              )}
                              <div style={{ textAlign: 'right' }}>
                                <div 
                                  style={{ 
                                    fontSize: '0.95rem', 
                                    fontWeight: 700, 
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'flex-end',
                                    gap: '0.15rem',
                                    fontFamily: 'var(--font-title)',
                                    letterSpacing: '-0.02em'
                                  }}
                                >
                                  {!isSettlement && (
                                    <span style={{ color: 'var(--coral)', fontSize: '0.55rem', marginRight: '0.05rem' }}>▼</span>
                                  )}
                                  
                                  <span style={{ color: isSettlement ? 'var(--primary)' : 'var(--coral)' }}>
                                    {isSettlement ? '+' : ''}{cSign}{expense.amount.toLocaleString()}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                  })
                )}

                {/* Search result summary */}
                <div 
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '0.55rem',
                    borderTop: '1px solid var(--border-color)',
                    paddingTop: '1rem',
                    marginTop: '1rem'
                  }}
                >
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: 0, fontWeight: 700 }}>
                    Total cash flow: <span style={{ color: totalCashFlow > 0 ? 'var(--coral)' : 'var(--text-primary)' }}>
                      -{cSign}{totalCashFlow.toLocaleString()}
                    </span>
                  </p>
                  <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: 0, fontWeight: 600 }}>
                    {filteredExpenses.length} transactions
                  </p>

                  <div 
                    className="date-range-capsule" 
                    onClick={() => setShowDatePicker(true)}
                    style={{ 
                      marginTop: '0.35rem',
                      background: 'var(--bg-opacity-04)',
                      border: '1px solid var(--border-color)',
                      color: 'var(--text-secondary)'
                    }}
                  >
                    <Calendar size={13} />
                    <span>
                      {isAllTime ? 'All Time' : `${formatDateCapsule(startDate)} - ${formatDateCapsule(endDate)}`}
                    </span>
                  </div>
                </div>

              </div>
            </div>
          </>,
          shellElement
        )
      ) : null}

    </div>
  );
};
