import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useApp, getTagColor, CategoryIcon } from '../context/AppContext';
import { getCurrencySymbol } from '../constants/appConfig';
import { Search, ArrowRightLeft, ArrowDown, ArrowUp, Calendar, Filter, FileText, X, ArrowRight, MoreVertical, Settings, ChevronLeft, ArrowLeft, Info, ChevronRight, Receipt, CreditCard, Paperclip, ChevronUp, ChevronDown, User } from 'lucide-react';
import { CategorySegmentedBar } from './CategorySegmentedBar';
import { CategoryProgressList } from './CategoryProgressList';
import { ReceiptPreviewModal } from './ReceiptPreviewModal';
import { formatNumberString, handleNumberInputChange } from '../utils/numberHelpers';
import { getLocalDateString } from '../utils/dateHelpers';


interface LedgerProps {
  onEditExpense: (id: string) => void;
  onLogUpcomingPrefilled: (data: any) => void;
  onBack?: () => void;
  onOpenSettings?: () => void;
  selectedMonth?: string;
  onSelectMonth?: (month: string) => void;
  initialShowSettlementLedger?: boolean;
}

export const Ledger: React.FC<LedgerProps> = ({ 
  onEditExpense, 
  onLogUpcomingPrefilled, 
  onBack, 
  onOpenSettings,
  selectedMonth: propSelectedMonth,
  onSelectMonth: propOnSelectMonth,
  initialShowSettlementLedger
}) => {
  const { 
    currentUser, 
    household, 
    expenses, 
    addExpense, 
    buckets,
    recurringExpenses,
    skipRecurringExpenseForMonth,
    categories,
    deleteExpense,
    formatMoney,
    formatDate,
    showConfirm,
    showDatePicker: globalShowDatePicker,
    accounts,
    profile
  } = useApp();

  const isSolo = profile?.status === 'solo';

  const partnerName = currentUser === 'A' ? household.nameB : household.nameA;
  const cSign = household.currency || '₹';

  const [isMounted, setIsMounted] = useState<boolean>(false);
  const [showInfo, setShowInfo] = useState<boolean>(() => localStorage.getItem('hide_ledger_info_toggle') !== 'true');

  useEffect(() => {
    setIsMounted(true);
  }, []);
  // Month navigation state: defaults to current calendar month or latest expense month, whichever is newer
  const [localSelectedMonth, setLocalSelectedMonth] = useState<string>(() => {
    const todayStr = getLocalDateString();
    const currentCalendarMonth = todayStr.substring(0, 7);
    const latestMonth = expenses.reduce((latest, e) => {
      return e.date && e.date.substring(0, 7) > latest ? e.date.substring(0, 7) : latest;
    }, currentCalendarMonth);
    return latestMonth > currentCalendarMonth ? latestMonth : currentCalendarMonth;
  });

  const selectedMonth = propSelectedMonth || localSelectedMonth;
  const setSelectedMonth = propOnSelectMonth || setLocalSelectedMonth;

  // Search & filter states for detailed transaction list (multi-select)
  const [search, setSearch] = useState('');
  const [selectedOwnerships, setSelectedOwnerships] = useState<string[]>(['all']);
  const [selectedCategories, setSelectedCategories] = useState<string[]>(['All']);
  const [selectedBucketIds, setSelectedBucketIds] = useState<string[]>([]);
  const [showArchivedSpacesInFilter, setShowArchivedSpacesInFilter] = useState<boolean>(false);
  const [selectedPaidBys, setSelectedPaidBys] = useState<string[]>(['all']);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [selectedAccountIds, setSelectedAccountIds] = useState<string[]>([]);

  // Multi-select & Bulk Deletion States
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedExpenseIds, setSelectedExpenseIds] = useState<string[]>([]);
  const [showAllUpcomingAccordionBills, setShowAllUpcomingAccordionBills] = useState(false);
  
  const pressTimeoutRef = React.useRef<any | null>(null);
  const pressActiveRef = React.useRef<boolean>(false);
  const hasTriggeredLongPressRef = React.useRef<boolean>(false);
  const touchMovedRef = React.useRef<boolean>(false);
  const touchStartPosRef = React.useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const handleRowTouchStart = (expenseId: string, e?: React.MouseEvent | React.TouchEvent) => {
    pressActiveRef.current = true;
    hasTriggeredLongPressRef.current = false;
    touchMovedRef.current = false;
    
    if (e) {
      const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
      const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
      touchStartPosRef.current = { x: clientX, y: clientY };
    }
    
    pressTimeoutRef.current = setTimeout(() => {
      if (pressActiveRef.current) {
        hasTriggeredLongPressRef.current = true;
        setIsSelectionMode(true);
        setSelectedExpenseIds(prev => {
          if (prev.includes(expenseId)) return prev;
          return [...prev, expenseId];
        });
        if (navigator.vibrate) {
          navigator.vibrate(30);
        }
      }
    }, 600); // 600ms hold
  };

  const handleRowTouchMove = (e: React.MouseEvent | React.TouchEvent) => {
    if (!pressActiveRef.current) return;
    
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    const distX = Math.abs(clientX - touchStartPosRef.current.x);
    const distY = Math.abs(clientY - touchStartPosRef.current.y);
    
    // If they moved by more than 8 pixels, consider it a drag/scroll gesture and cancel hold
    if (distX > 8 || distY > 8) {
      touchMovedRef.current = true;
      pressActiveRef.current = false;
      if (pressTimeoutRef.current) {
        clearTimeout(pressTimeoutRef.current);
      }
    }
  };

  const handleRowTouchEnd = (expenseId: string, e: React.MouseEvent | React.TouchEvent) => {
    pressActiveRef.current = false;
    if (pressTimeoutRef.current) {
      clearTimeout(pressTimeoutRef.current);
    }
    
    if (touchMovedRef.current) {
      // It was a drag/scroll gesture, do not trigger tap or selection actions
      return;
    }
    
    if (!hasTriggeredLongPressRef.current) {
      if (isSelectionMode) {
        e.preventDefault();
        e.stopPropagation();
        setSelectedExpenseIds(prev =>
          prev.includes(expenseId)
            ? prev.filter(id => id !== expenseId)
            : [...prev, expenseId]
        );
      } else {
        onEditExpense(expenseId);
      }
    } else {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const handleBulkDelete = async () => {
    if (selectedExpenseIds.length === 0) return;
    const confirmMessage = `Are you sure you want to permanently delete these ${selectedExpenseIds.length} transactions? This will recalculate your shared balances.`;
    const confirm = await showConfirm(
      'Delete Transactions',
      confirmMessage,
      'Delete All',
      'Cancel',
      true
    );
    if (confirm) {
      selectedExpenseIds.forEach(id => {
        deleteExpense(id);
      });
      setIsSelectionMode(false);
      setSelectedExpenseIds([]);
    }
  };

  const selectedExpensesSum = expenses
    .filter(e => selectedExpenseIds.includes(e.id))
    .reduce((sum, e) => sum + e.amount, 0);

  const toggleCategoryFilter = (cat: string) => {
    if (cat === 'All') {
      setSelectedCategories(['All']);
    } else {
      let next = selectedCategories.filter(c => c !== 'All');
      if (next.includes(cat)) {
        next = next.filter(c => c !== cat);
        if (next.length === 0) {
          next = ['All'];
        }
      } else {
        next.push(cat);
      }
      setSelectedCategories(next);
    }
  };

  const toggleBucketFilter = (bucketId: string | null) => {
    if (bucketId === null) {
      setSelectedBucketIds([]);
    } else {
      if (selectedBucketIds.includes(bucketId)) {
        const next = selectedBucketIds.filter(id => id !== bucketId);
        setSelectedBucketIds(next);
      } else {
        setSelectedBucketIds([...selectedBucketIds, bucketId]);
      }
    }
  };

  const toggleAccountFilter = (accountId: string | null) => {
    if (accountId === null) {
      setSelectedAccountIds([]);
    } else {
      if (selectedAccountIds.includes(accountId)) {
        const next = selectedAccountIds.filter(id => id !== accountId);
        setSelectedAccountIds(next);
      } else {
        setSelectedAccountIds([...selectedAccountIds, accountId]);
      }
    }
  };

  const toggleOwnershipFilter = (tab: 'all' | 'ours' | 'mine' | 'partner') => {
    if (tab === 'all') {
      setSelectedOwnerships(['all']);
    } else {
      let next = selectedOwnerships.filter(t => t !== 'all');
      if (next.includes(tab)) {
        next = next.filter(t => t !== tab);
        if (next.length === 0) {
          next = ['all'];
        }
      } else {
        next.push(tab);
      }
      setSelectedOwnerships(next);
    }
  };

  const togglePaidByFilter = (payer: 'all' | 'A' | 'B') => {
    if (payer === 'all') {
      setSelectedPaidBys(['all']);
    } else {
      let next = selectedPaidBys.filter(p => p !== 'all');
      if (next.includes(payer)) {
        next = next.filter(p => p !== payer);
        if (next.length === 0) {
          next = ['all'];
        }
      } else {
        next.push(payer);
      }
      setSelectedPaidBys(next);
    }
  };

  const toggleTagFilter = (tag: string) => {
    if (selectedTags.includes(tag)) {
      setSelectedTags(prev => prev.filter(t => t !== tag));
    } else {
      setSelectedTags(prev => [...prev, tag]);
    }
  };

  const getActiveBalances = (
    monthOrYear?: string,
    useFilters: boolean = false
  ) => {
    const cats = useFilters ? selectedCategories : ['All'];
    const bucketsList = selectedBucketIds;
    
    let paidA = 0;
    let paidB = 0;
    let shareA = 0;
    let shareB = 0;
    let settlementsA = 0;
    let settlementsB = 0;
    let totalSharedExpenses = 0;
    let totalPersonalExpenses = 0;

    expenses.forEach((expense) => {
      if (monthOrYear) {
        if (monthOrYear.length === 4) {
          if (!expense.date || expense.date.substring(0, 4) !== monthOrYear) {
            return;
          }
        } else {
          if (!expense.date || expense.date.substring(0, 7) !== monthOrYear) {
            return;
          }
        }
      }
      if (useFilters && !isAllTime) {
        if (monthOrYear && monthOrYear.length === 4) {
          // Bypass month-specific date bounds for yearly overview
        } else {
          if (expense.date < startDate || expense.date > endDate) return;
        }
      }
      if (bucketsList.length > 0) {
        if (!expense.bucketId || !bucketsList.includes(expense.bucketId)) return;
      }
      if (!cats.includes('All')) {
        if (!cats.includes(expense.category)) return;
      }
      if (useFilters && !selectedOwnerships.includes('all')) {
        if (!selectedOwnerships.includes(expense.ownership)) return;
      }
      if (useFilters && !selectedPaidBys.includes('all')) {
        if (!selectedPaidBys.includes(expense.paidBy)) return;
      }

      const amount = expense.amount;

      if (expense.visibility === 'private' || expense.visibility === 'gift') {
        if (expense.paidBy === currentUser) {
          totalPersonalExpenses += amount;
        }
        return;
      }

      if (!expense.isSettlement) {
        totalSharedExpenses += amount;
      }

      if (expense.isSettlement) {
        if (expense.paidBy === 'A') {
          settlementsA += amount;
        } else {
          settlementsB += amount;
        }
        return;
      }

      const paidBy = expense.paidBy;
      if (paidBy === 'A') paidA += amount;
      else paidB += amount;

      const totalIncome = (household.incomeA || 0) + (household.incomeB || 0);
      const shareRatioA = totalIncome > 0 ? (household.incomeA || 0) / totalIncome : 0.5;
      const shareRatioB = totalIncome > 0 ? (household.incomeB || 0) / totalIncome : 0.5;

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
        shareA += amount * (expense.splitDetails.A / 100);
        shareB += amount * (expense.splitDetails.B / 100);
      } else if (expense.splitMethod === 'exact') {
        const totalExact = expense.splitDetails.A + expense.splitDetails.B;
        if (totalExact === amount || totalExact === 0) {
          shareA += expense.splitDetails.A;
          shareB += expense.splitDetails.B;
        } else {
          shareA += amount * (expense.splitDetails.A / totalExact);
          shareB += amount * (expense.splitDetails.B / totalExact);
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

    const netA = paidA - shareA;
    const finalNetA = netA + settlementsA - settlementsB;
    const totalOwed = currentUser === 'A' ? finalNetA : -finalNetA;

    return {
      totalOwed,
      partnerOwed: -totalOwed,
      shares: { A: shareA, B: shareB },
      paid: { A: paidA, B: paidB },
      totalSharedExpenses,
      totalPersonalExpenses,
      settlements: { A: settlementsA, B: settlementsB }
    };
  };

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

  const [showSettlementLedger, setShowSettlementLedger] = useState<boolean>(!!initialShowSettlementLedger);

  useEffect(() => {
    if (initialShowSettlementLedger) {
      setShowSettlementLedger(true);
    }
  }, [initialShowSettlementLedger]);
  const [showSettleUpForm, setShowSettleUpForm] = useState<boolean>(false);
  const [settleAmount, setSettleAmount] = useState<string>('');
  const [settlePayer, setSettlePayer] = useState<'A' | 'B'>('A');
  const [settleDate, setSettleDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [settleNotes, setSettleNotes] = useState<string>('Ledger balance settlement');
  const [showSpendingDetail, setShowSpendingDetail] = useState<boolean>(false);
  const [spendingDetailType, setSpendingDetailType] = useState<'monthly' | 'yearly'>('monthly');
  const [detailTab, setDetailTab] = useState<'all' | 'shared' | 'personal'>('all');
  const [expandedUpcomingBills, setExpandedUpcomingBills] = useState<boolean>(false);
  const [expandedLedgerMonths, setExpandedLedgerMonths] = useState<Set<string>>(new Set());
  const [previewReceiptUrl, setPreviewReceiptUrl] = useState<string | null>(null);
  const [previewReceiptTitle, setPreviewReceiptTitle] = useState<string>('');
  const [selectedLedgerYear, setSelectedLedgerYear] = useState<string>('');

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

  const allTimeBalances = getActiveBalances(undefined, false);

  // monthlyBalances removed because it was replaced by filteredExpenses in the Spent card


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
  const getSplitLabel = (expense: any) => {
    if (expense.ownership === 'mine') return 'Personal';
    if (expense.splitMethod === 'equal') return '50/50';
    if (expense.splitMethod === 'income') return 'Income';
    if (expense.splitMethod === 'percentage' && expense.splitDetails) {
      const total = expense.amount;
      if (total > 0) {
        const pctA = Math.round((expense.splitDetails.A / total) * 100);
        const pctB = 100 - pctA;
        return `${pctA}/${pctB}`;
      }
      return 'Custom';
    }
    if (expense.splitMethod === 'none') return 'No Split';
    if (expense.splitMethod === 'exact' && expense.splitDetails) {
      const userShare = expense.splitDetails[currentUser] || 0;
      return `My share: ${cSign}${Math.round(userShare).toLocaleString()}`;
    }
    return 'Split';
  };

  const getUserShareDetails = (expense: any) => {
    if (isSolo || expense.isSettlement) {
      return { hasSplit: false, userShare: expense.amount, userOriginalShare: expense.originalAmount };
    }

    const isSplitActive = expense.ownership === 'ours' || 
      (expense.splitMethod && expense.splitMethod !== 'none' && expense.ownership !== 'mine');

    if (!isSplitActive) {
      const userIsPayer = expense.paidBy === currentUser;
      const isMine = expense.ownership === 'mine';
      const isPartner = expense.ownership === 'partner';

      let userShare = expense.amount;
      if (isMine) {
        userShare = userIsPayer ? expense.amount : 0;
      } else if (isPartner) {
        userShare = userIsPayer ? 0 : expense.amount;
      } else {
        userShare = userIsPayer ? expense.amount : 0;
      }

      return {
        hasSplit: false,
        userShare,
        userOriginalShare: expense.originalAmount !== undefined ? (userShare / (expense.amount || 1)) * expense.originalAmount : undefined
      };
    }

    let shareA = 0;
    let shareB = 0;
    const amount = expense.amount;

    const totalIncome = (household.incomeA || 0) + (household.incomeB || 0);
    const shareRatioA = totalIncome > 0 ? (household.incomeA || 0) / totalIncome : 0.5;
    const shareRatioB = totalIncome > 0 ? (household.incomeB || 0) / totalIncome : 0.5;

    if (expense.splitMethod === 'equal') {
      shareA = amount * 0.5;
      shareB = amount * 0.5;
    } else if (expense.splitMethod === 'income') {
      const extA = expense.splitDetails?.A;
      const extB = expense.splitDetails?.B;
      const totalDetails = (extA !== undefined && extB !== undefined) ? (extA + extB) : 0;
      if (totalDetails > 0) {
        shareA = amount * (extA / totalDetails);
        shareB = amount * (extB / totalDetails);
      } else {
        const totalIncome = (household.incomeA || 0) + (household.incomeB || 0);
        const ratioA = totalIncome > 0 ? household.incomeA / totalIncome : 0.5;
        const ratioB = totalIncome > 0 ? household.incomeB / totalIncome : 0.5;
        shareA = amount * ratioA;
        shareB = amount * ratioB;
      }
    } else if (expense.splitMethod === 'percentage' && expense.splitDetails) {
      shareA = amount * ((expense.splitDetails.A ?? 50) / 100);
      shareB = amount * ((expense.splitDetails.B ?? 50) / 100);
    } else if (expense.splitMethod === 'exact' && expense.splitDetails) {
      const extA = expense.splitDetails.A ?? 0;
      const extB = expense.splitDetails.B ?? 0;
      const totalExact = extA + extB;
      if (totalExact === amount || totalExact === 0) {
        shareA = extA;
        shareB = extB;
      } else {
        shareA = amount * (extA / totalExact);
        shareB = amount * (extB / totalExact);
      }
    } else if (expense.splitMethod === 'none') {
      if (expense.paidBy === 'A') {
        shareA = amount;
      } else {
        shareB = amount;
      }
    } else {
      if (household.mode === 'fully-shared') {
        shareA = amount * 0.5;
        shareB = amount * 0.5;
      } else if (household.mode === 'income-based') {
        shareA = amount * shareRatioA;
        shareB = amount * shareRatioB;
      } else {
        shareA = amount * 0.5;
        shareB = amount * 0.5;
      }
    }

    const userShare = currentUser === 'A' ? shareA : shareB;
    const userRatio = amount > 0 ? userShare / amount : 0;
    const userOriginalShare = expense.originalAmount !== undefined 
      ? Math.round(expense.originalAmount * userRatio * 100) / 100 
      : undefined;

    return {
      hasSplit: true,
      userShare: Math.round(userShare * 100) / 100,
      userOriginalShare,
      userRatio
    };
  };

  const handleSettleUpOpen = () => {
    const amountOwed = Math.round(Math.abs(allTimeBalances.totalOwed));
    if (amountOwed <= 0) {
      alert('You are already settled!');
      return;
    }
    const debtor = allTimeBalances.totalOwed < 0 ? currentUser : (currentUser === 'A' ? 'B' : 'A');
    setSettlePayer(debtor);
    setSettleAmount(formatNumberString(amountOwed.toString()));
    setSettleDate(new Date().toISOString().split('T')[0]);
    setSettleNotes(`Ledger balance settlement on ${new Date().toLocaleDateString()}`);
    setShowSettleUpForm(true);
  };

  const handleSaveSettlement = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = parseFloat(settleAmount.replace(/,/g, '').trim());
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      alert('Please enter a valid positive number for the settlement amount.');
      return;
    }

    const debtor = settlePayer;
    const creditor = debtor === 'A' ? 'B' : 'A';
    const debtorName = debtor === 'A' ? household.nameA : household.nameB;
    const creditorName = creditor === 'A' ? household.nameA : household.nameB;

    addExpense({
      amount: parsedAmount,
      title: `Settlement: ${debtorName} ➔ ${creditorName}`,
      category: 'cat-misc',
      date: settleDate,
      paidBy: debtor,
      ownership: 'ours',
      visibility: 'shared',
      splitMethod: 'exact',
      splitDetails: {
        A: debtor === 'A' ? 0 : parsedAmount,
        B: debtor === 'B' ? 0 : parsedAmount
      },
      notes: settleNotes.trim(),
      isSettlement: true,
      bucketId: 'b-1'
    });

    setShowSettleUpForm(false);
    setShowSettlementLedger(true);
  };

  const handleSettleUp = () => {
    handleSettleUpOpen();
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
      getLocalDateString().substring(0, 7),
      '2026-06',
      '2026-05',
      ...visibleExpenses.filter(e => e.date).map(e => e.date.substring(0, 7))
    ])
  ).sort((a, b) => b.localeCompare(a));

  const uniqueYears = Array.from(
    new Set([
      '2026',
      '2025',
      '2024',
      ...visibleExpenses.filter(e => e.date).map(e => e.date.substring(0, 4))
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
    const isYearlyMode = activeMode === 'yearly' || (showSpendingDetail && spendingDetailType === 'yearly');
    const matchesDate = isAllTime 
      ? true 
      : (isYearlyMode 
          ? (expense.date && expense.date.startsWith(selectedYear))
          : (expense.date >= startDate && expense.date <= endDate));

    if (!matchesDate) return false;

    // 2. Search filter
    let matchesSearch = true;
    if (search.trim()) {
      const query = search.trim().toLowerCase();
      if (query.startsWith('#')) {
        const searchTag = query.slice(1);
        matchesSearch = expense.tags !== undefined && expense.tags.some(tag => tag.toLowerCase().includes(searchTag));
      } else {
        matchesSearch =
          expense.title.toLowerCase().includes(query) ||
          !!(expense.notes && expense.notes.toLowerCase().includes(query)) ||
          getCategoryName(expense.category).toLowerCase().includes(query) ||
          !!(expense.tags && expense.tags.some(tag => tag.toLowerCase().includes(query)));
      }
    }

    if (!matchesSearch) return false;

    // 3. Ownership / Tab filter
    let matchesTab = true;
    if (!selectedOwnerships.includes('all')) {
      matchesTab = selectedOwnerships.includes(expense.ownership);
    }
    if (!matchesTab) return false;

    // 4. Category filter
    let matchesCategory = true;
    if (!selectedCategories.includes('All')) {
      matchesCategory = selectedCategories.includes(expense.category);
    }
    if (!matchesCategory) return false;

    // 5. Bucket filter
    let matchesBucket = true;
    if (selectedBucketIds.length > 0) {
      matchesBucket = expense.bucketId !== undefined && selectedBucketIds.includes(expense.bucketId);
    }
    if (!matchesBucket) return false;

    // 6. Paid By filter
    let matchesPaidBy = true;
    if (!selectedPaidBys.includes('all')) {
      matchesPaidBy = selectedPaidBys.includes(expense.paidBy);
    }
    if (!matchesPaidBy) return false;

    // 7. Tag filter
    let matchesTags = true;
    if (selectedTags.length > 0) {
      matchesTags = expense.tags !== undefined && selectedTags.some(tag => expense.tags!.includes(tag));
    }
    if (!matchesTags) return false;

    // 8. Account filter
    let matchesAccount = true;
    if (selectedAccountIds.length > 0) {
      matchesAccount = expense.accountId !== undefined && selectedAccountIds.includes(expense.accountId);
    }
    if (!matchesAccount) return false;

    return true;
  });

  const uniqueCategories = ['All', ...Array.from(new Set(visibleExpenses.map(e => e.category)))];
  const uniqueTags = Array.from(new Set(expenses.flatMap(e => e.tags || []).filter(Boolean)));

  // Sort and group by date
  const sortedFilteredExpenses = [...filteredExpenses].sort((a, b) => {
    const dateCompare = b.date.localeCompare(a.date);
    if (dateCompare !== 0) return dateCompare;
    return (b.createdAt || '').localeCompare(a.createdAt || '');
  });
  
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
    return formatDate(dateStr);
  };

  // --- RENDER METHODS ---

  const hasAdvancedFilters = 
    !selectedCategories.includes('All') || 
    selectedBucketIds.length > 0 || 
    !selectedOwnerships.includes('all') || 
    !selectedPaidBys.includes('all');

  const hasActiveFilters = 
    search !== '' || 
    hasAdvancedFilters ||
    isAllTime;

  // --- Redesigned Calculations ---
  
  // Calculate date range outcomes for Current View (strictly date-based for upcoming bills check)
  const rangeExpenses = visibleExpenses.filter(e => {
    if (isAllTime) return true;
    return e.date >= startDate && e.date <= endDate;
  });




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
    return {
      month: mStr,
      outflow
    };
  });

  const outflowValues = chartData.map(d => d.outflow);
  const maxOutflow = Math.max(...outflowValues);
  const minOutflow = Math.min(...outflowValues);
  const diffVal = maxOutflow - minOutflow;
  const paddingVal = diffVal * 0.15 || 5000;
  const yMax = maxOutflow + paddingVal;
  const yMin = Math.max(0, minOutflow - paddingVal);

  const points = chartData.map((d, i) => {
    const x = 45 + (i * (240 / (historyPeriod - 1)));
    const y = 15 + 85 * (1 - (d.outflow - yMin) / (yMax - yMin));
    return { x, y, month: d.month, val: d.outflow };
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

  const shellElement = isMounted ? (document.querySelector('.mobile-shell') || document.body) : null;

  // Settlement Ledger: compute month-by-month data
  const settlementLedgerData = (() => {
    if (!showSettlementLedger) return [];
    
    // Get all unique months from shared expenses, sorted chronologically (oldest first)
    const allMonths = Array.from(
      new Set(
        expenses
          .filter(e => e.date && e.visibility === 'shared')
          .map(e => e.date.substring(0, 7))
      )
    ).sort();

    let runningBalance = 0;
    return allMonths.map(month => {
      const bal = getActiveBalances(month, false);
      const carryForward = runningBalance;
      // Net for this month: how much the current user overpaid vs their share
      const netA = bal.paid.A - bal.shares.A;
      const finalNetA = netA + bal.settlements.A - bal.settlements.B;
      const monthNet = currentUser === 'A' ? finalNetA : -finalNetA;
      runningBalance += monthNet;

      const settlementsPaid = bal.settlements[currentUser];
      const settlementsReceived = bal.settlements[currentUser === 'A' ? 'B' : 'A'];

      return {
        month,
        totalShared: bal.totalSharedExpenses,
        yourShare: bal.shares[currentUser],
        youPaid: bal.paid[currentUser],
        monthNet,
        settlementsPaid,
        settlementsReceived,
        carryForward,
        runningBalance
      };
    });
  })();

  const availableLedgerYears = Array.from(
    new Set(settlementLedgerData.map(d => d.month.split('-')[0]))
  ).sort().reverse();

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', paddingBottom: '2rem' }}>

      {/* Spending Detail Full Page */}
      {showSpendingDetail ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <button 
              type="button"
              onClick={() => setShowSpendingDetail(false)}
              style={{ 
                background: 'none', border: 'none', color: 'var(--text-primary)', 
                cursor: 'pointer', padding: '0.25rem', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%'
              }}
            >
              <ArrowLeft size={20} />
            </button>
            <h2 style={{ fontSize: '1.25rem', fontFamily: 'var(--font-title)', fontWeight: 700, margin: 0 }}>Spending Details</h2>
          </div>
          <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: '-0.5rem 0 0 0', paddingLeft: '2.45rem' }}>
            {spendingDetailType === 'yearly' ? `${selectedYear} (Annual Outflows)` : formatMonth(selectedMonth)}
            {hasActiveFilters && ' • Filtered View'}
          </p>

          {/* Segment Tab Selector */}
          {!isSolo && (
            <div className="segment-tabs" style={{ marginBottom: '0.25rem' }}>
              <button
                type="button"
                className={`segment-tab ${detailTab === 'all' ? 'active' : ''}`}
                onClick={() => setDetailTab('all')}
              >
                All
              </button>
              <button
                type="button"
                className={`segment-tab ${detailTab === 'shared' ? 'active' : ''}`}
                onClick={() => setDetailTab('shared')}
              >
                Shared
              </button>
              <button
                type="button"
                className={`segment-tab ${detailTab === 'personal' ? 'active' : ''}`}
                onClick={() => setDetailTab('personal')}
              >
                Personal
              </button>
            </div>
          )}

          {/* Render detail view content based on active tab */}
          {(() => {
            // Filter expenses for this selected period and active bucket ID
            const detailExpenses = filteredExpenses.filter(e => {
              if (spendingDetailType === 'yearly') {
                if (e.date && !e.date.startsWith(selectedYear)) return false;
              } else {
                if (e.date && !e.date.startsWith(selectedMonth)) return false;
              }
              return true;
            });

            // Filter based on selected detailTab
            const filteredDetailExpenses = detailExpenses.filter(e => {
              // Ignore settlements in standard spending chart/breakdown
              if (e.isSettlement) return false;

              if (detailTab === 'shared') {
                return e.visibility === 'shared';
              } else if (detailTab === 'personal') {
                // Personal means private or gift visibility paid by current user
                return (e.visibility === 'private' || e.visibility === 'gift') && e.paidBy === currentUser;
              } else {
                // 'all' includes shared and current user's personal
                if (e.visibility === 'shared') return true;
                return (e.visibility === 'private' || e.visibility === 'gift') && e.paidBy === currentUser;
              }
            });

            const totalAmount = filteredDetailExpenses.reduce((sum, e) => sum + e.amount, 0);

            // Group by category for chart
            const categorySpentMap: Record<string, number> = {};
            filteredDetailExpenses.forEach((e) => {
              categorySpentMap[e.category] = (categorySpentMap[e.category] || 0) + e.amount;
            });

            const categoryData = Object.entries(categorySpentMap)
              .map(([catId, amount]) => {
                const percentage = totalAmount > 0 ? (amount / totalAmount) * 100 : 0;
                return {
                  category: getCategoryName(catId),
                  amount,
                  percentage,
                  color: getCategoryColor(catId),
                  emoji: getCategoryIcon(catId)
                };
              })
              .sort((a, b) => b.amount - a.amount);

            // Group by bucket for chart
            const bucketSpentMap: Record<string, number> = {};
            filteredDetailExpenses.forEach((e) => {
              const bId = e.bucketId || 'unassigned';
              bucketSpentMap[bId] = (bucketSpentMap[bId] || 0) + e.amount;
            });

            const bucketData = Object.entries(bucketSpentMap)
              .map(([bId, amount]) => {
                const bucketObj = buckets.find(b => b.id === bId);
                const percentage = totalAmount > 0 ? (amount / totalAmount) * 100 : 0;
                return {
                  category: bucketObj ? bucketObj.name : 'Unassigned',
                  amount,
                  percentage,
                  color: bucketObj ? (bucketObj.color || 'var(--accent)') : '#475569',
                  emoji: bucketObj ? (bucketObj.icon || '🏷️') : '🏷️'
                };
              })
              .sort((a, b) => b.amount - a.amount);

            // Fetch balances for shared expected vs paid cards
            const detailBalances = getActiveBalances(
              spendingDetailType === 'yearly' ? selectedYear : selectedMonth,
              true
            );

            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                {/* Total Stats Card */}
                <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                  <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>
                    {detailTab === 'all' ? 'Total Spent' : detailTab === 'shared' ? 'Total Shared Spent' : 'Your Personal Spent'}
                  </span>
                  <span style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                    {cSign}{Math.round(totalAmount).toLocaleString()}
                  </span>
                  {detailTab === 'all' && !isSolo && (
                    <div style={{ display: 'flex', gap: '1rem', marginTop: '0.5rem', paddingTop: '0.5rem', borderTop: 'var(--border-weight, 1px) solid var(--border-color)' }}>
                      <div>
                        <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)', display: 'block' }}>Shared Part</span>
                        <span style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                          {cSign}{Math.round(detailBalances.totalSharedExpenses).toLocaleString()}
                        </span>
                      </div>
                      <div>
                        <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)', display: 'block' }}>Personal Part</span>
                        <span style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                          {cSign}{Math.round(detailBalances.totalPersonalExpenses).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Category spending chart */}
                <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <h3 style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 700, margin: 0 }}>Category Spending</h3>
                  {categoryData.length === 0 ? (
                    <p style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.75rem', padding: '1.5rem 0' }}>
                      No transactions found for this selection.
                    </p>
                  ) : (
                    <>
                      <CategorySegmentedBar
                        data={categoryData}
                        totalAmount={totalAmount}
                        cSign={cSign}
                      />
                      <div style={{ borderTop: 'var(--border-weight, 1px) solid var(--border-color)', paddingTop: '0.85rem', marginTop: '0.25rem' }}>
                        <CategoryProgressList
                          data={categoryData}
                          cSign={cSign}
                        />
                      </div>
                    </>
                  )}
                </div>

                {/* Bucket spending chart */}
                <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <h3 style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 700, margin: 0 }}>Bucket Spending</h3>
                  {bucketData.length === 0 ? (
                    <p style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.75rem', padding: '1.5rem 0' }}>
                      No transactions found for this selection.
                    </p>
                  ) : (
                    <>
                      <CategorySegmentedBar
                        data={bucketData}
                        totalAmount={totalAmount}
                        cSign={cSign}
                      />
                      <div style={{ borderTop: 'var(--border-weight, 1px) solid var(--border-color)', paddingTop: '0.85rem', marginTop: '0.25rem' }}>
                        <CategoryProgressList
                          data={bucketData}
                          cSign={cSign}
                          itemType="buckets"
                        />
                      </div>
                    </>
                  )}
                </div>

                {/* Expected contribution vs paid (Shared only) */}
                {detailTab === 'shared' && (
                  <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    <h3 style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 700, margin: 0 }}>Partner Breakdown</h3>
                    
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                      {/* Shubham Card */}
                      {(() => {
                        const paidA = detailBalances.paid.A + detailBalances.settlements.A - detailBalances.settlements.B;
                        const shareA = detailBalances.shares.A;
                        const diffA = paidA - shareA;
                        const pctA = shareA > 0 ? Math.min(100, Math.round((paidA / shareA) * 100)) : 0;
                        const statusBadge = () => {
                          if (diffA > 0.5) {
                            return (
                              <span style={{ fontSize: '0.65rem', padding: '0.15rem 0.45rem', borderRadius: 'var(--radius-full)', background: 'var(--semantic-positive-bg)', border: 'var(--border-weight, 1px) solid var(--semantic-positive-border)', color: 'var(--semantic-positive)', fontWeight: 700 }}>
                                Paid {cSign}{Math.round(diffA).toLocaleString()} extra
                              </span>
                            );
                          } else if (diffA < -0.5) {
                            return (
                              <span style={{ fontSize: '0.65rem', padding: '0.15rem 0.45rem', borderRadius: 'var(--radius-full)', background: 'var(--semantic-negative-bg)', border: 'var(--border-weight, 1px) solid var(--semantic-negative-border)', color: 'var(--semantic-negative)', fontWeight: 700 }}>
                                Underpaid {cSign}{Math.round(-diffA).toLocaleString()}
                              </span>
                            );
                          } else {
                            return (
                              <span style={{ fontSize: '0.65rem', padding: '0.15rem 0.45rem', borderRadius: 'var(--radius-full)', background: 'var(--bg-opacity-03)', border: 'var(--border-weight, 1px) solid var(--border-color)', color: 'var(--text-muted)', fontWeight: 700 }}>
                                Settled
                              </span>
                            );
                          }
                        };
                        return (
                          <div style={{ background: 'var(--bg-well)', padding: '0.75rem 0.85rem', borderRadius: 'var(--radius-md)', border: 'var(--border-weight, 1px) solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-primary)' }}>{household.nameA}</span>
                              {statusBadge()}
                            </div>
                            
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                              <div>
                                <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)', display: 'block' }}>Expected Share</span>
                                <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)' }}>{cSign}{Math.round(shareA).toLocaleString()}</span>
                              </div>
                              <div>
                                <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)', display: 'block' }}>Actually Paid</span>
                                <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)' }}>{cSign}{Math.round(paidA).toLocaleString()}</span>
                              </div>
                            </div>
                            
                            {/* Visual indicator bar */}
                            <div style={{ width: '100%', height: '5px', background: 'rgba(255, 255, 255, 0.04)', borderRadius: 'var(--radius-full)', overflow: 'hidden', marginTop: '0.2rem' }}>
                              <div style={{ width: `${pctA}%`, height: '100%', background: diffA >= 0 ? 'var(--primary)' : 'var(--accent)', borderRadius: 'var(--radius-full)' }} />
                            </div>
                          </div>
                        );
                      })()}

                      {/* Partner B Card */}
                      {(() => {
                        const paidB = detailBalances.paid.B + detailBalances.settlements.B - detailBalances.settlements.A;
                        const shareB = detailBalances.shares.B;
                        const diffB = paidB - shareB;
                        const pctB = shareB > 0 ? Math.min(100, Math.round((paidB / shareB) * 100)) : 0;
                        const statusBadge = () => {
                          if (diffB > 0.5) {
                            return (
                              <span style={{ fontSize: '0.65rem', padding: '0.15rem 0.45rem', borderRadius: 'var(--radius-full)', background: 'var(--semantic-positive-bg)', border: 'var(--border-weight, 1px) solid var(--semantic-positive-border)', color: 'var(--semantic-positive)', fontWeight: 700 }}>
                                Paid {cSign}{Math.round(diffB).toLocaleString()} extra
                              </span>
                            );
                          } else if (diffB < -0.5) {
                            return (
                              <span style={{ fontSize: '0.65rem', padding: '0.15rem 0.45rem', borderRadius: 'var(--radius-full)', background: 'var(--semantic-negative-bg)', border: 'var(--border-weight, 1px) solid var(--semantic-negative-border)', color: 'var(--semantic-negative)', fontWeight: 700 }}>
                                Underpaid {cSign}{Math.round(-diffB).toLocaleString()}
                              </span>
                            );
                          } else {
                            return (
                              <span style={{ fontSize: '0.65rem', padding: '0.15rem 0.45rem', borderRadius: 'var(--radius-full)', background: 'var(--bg-opacity-03)', border: 'var(--border-weight, 1px) solid var(--border-color)', color: 'var(--text-muted)', fontWeight: 700 }}>
                                Settled
                              </span>
                            );
                          }
                        };
                        return (
                          <div style={{ background: 'var(--bg-well)', padding: '0.75rem 0.85rem', borderRadius: 'var(--radius-md)', border: 'var(--border-weight, 1px) solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-primary)' }}>{household.nameB}</span>
                              {statusBadge()}
                            </div>
                            
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                              <div>
                                <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)', display: 'block' }}>Expected Share</span>
                                <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)' }}>{cSign}{Math.round(shareB).toLocaleString()}</span>
                              </div>
                              <div>
                                <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)', display: 'block' }}>Actually Paid</span>
                                <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)' }}>{cSign}{Math.round(paidB).toLocaleString()}</span>
                              </div>
                            </div>
                            
                            {/* Visual indicator bar */}
                            <div style={{ width: '100%', height: '5px', background: 'rgba(255, 255, 255, 0.04)', borderRadius: 'var(--radius-full)', overflow: 'hidden', marginTop: '0.2rem' }}>
                              <div style={{ width: `${pctB}%`, height: '100%', background: diffB >= 0 ? 'var(--primary)' : 'var(--accent)', borderRadius: 'var(--radius-full)' }} />
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      ) : showSettlementLedger ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <button 
              type="button"
              onClick={() => setShowSettlementLedger(false)}
              style={{ 
                background: 'none', border: 'none', color: 'var(--text-primary)', 
                cursor: 'pointer', padding: '0.25rem', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%'
              }}
            >
              <ArrowLeft size={20} />
            </button>
            <h2 style={{ fontSize: '1.25rem', fontFamily: 'var(--font-title)', fontWeight: 700, margin: 0 }}>Settlement Ledger</h2>
          </div>

          <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: '-0.5rem 0 0 0' }}>
            Month-by-month balance history
          </p>

          {/* Year Selector & Summary Card */}
          {(() => {
            const activeLedgerYear = selectedLedgerYear || (() => {
              const currentYear = new Date().getFullYear().toString();
              if (availableLedgerYears.includes(currentYear)) return currentYear;
              return availableLedgerYears[0] || currentYear;
            })();

            const filteredLedgerData = settlementLedgerData.filter(d => d.month.startsWith(activeLedgerYear));

            const yearlySummary = filteredLedgerData.reduce((acc, curr) => {
              acc.totalShared += curr.totalShared;
              acc.yourShare += curr.yourShare;
              acc.youPaid += curr.youPaid;
              acc.monthNet += curr.monthNet;
              acc.settlementsPaid += curr.settlementsPaid;
              acc.settlementsReceived += curr.settlementsReceived;
              return acc;
            }, {
              totalShared: 0,
              yourShare: 0,
              youPaid: 0,
              monthNet: 0,
              settlementsPaid: 0,
              settlementsReceived: 0
            });

            return (
              <>
                {/* Year Selector Tabs */}
                {availableLedgerYears.length > 1 && (
                  <div style={{ display: 'flex', gap: '0.5rem', overflowX: 'auto', paddingBottom: '0.25rem', WebkitOverflowScrolling: 'touch' }} className="no-scrollbar">
                    {availableLedgerYears.map(year => {
                      const isActive = activeLedgerYear === year;
                      return (
                        <button
                          key={year}
                          type="button"
                          onClick={() => setSelectedLedgerYear(year)}
                          style={{
                            padding: '0.4rem 0.85rem',
                            borderRadius: 'var(--radius-full)',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            border: 'var(--border-weight, 1px) solid ' + (isActive ? 'var(--accent-border)' : 'var(--border-color)'),
                            background: isActive ? 'var(--accent-light)' : 'var(--bg-card)',
                            color: isActive ? 'var(--accent)' : 'var(--text-secondary)',
                            cursor: 'pointer',
                            transition: 'all 0.2s ease',
                            outline: 'none',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          {year}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Yearly Summary Card */}
                {filteredLedgerData.length > 0 && (
                  <div style={{
                    padding: '1rem',
                    borderRadius: 'var(--radius-lg)',
                    background: 'linear-gradient(135deg, var(--bg-card) 0%, var(--bg-app) 100%)',
                    border: 'var(--border-weight, 1px) solid var(--border-color)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.75rem',
                    boxShadow: 'var(--shadow-sm)'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                        Yearly Summary ({activeLedgerYear})
                      </span>
                      <span style={{
                        fontSize: '0.58rem',
                        padding: '0.15rem 0.45rem',
                        borderRadius: 'var(--radius-full)',
                        fontWeight: 700,
                        background: yearlySummary.monthNet >= 0 ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                        color: yearlySummary.monthNet >= 0 ? 'var(--semantic-positive)' : 'var(--semantic-negative)'
                      }}>
                        {yearlySummary.monthNet >= 0 ? 'Overpaid' : 'Underpaid'}
                      </span>
                    </div>
                    
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ fontSize: '1.2rem', fontWeight: 900, color: 'var(--text-primary)', fontFamily: 'var(--font-title)' }}>
                          {cSign}{Math.round(yearlySummary.totalShared).toLocaleString()}
                        </span>
                        <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', fontWeight: 600 }}>Total Shared Spending</span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                        <span style={{ 
                          fontSize: '1.1rem', fontWeight: 800, 
                          color: yearlySummary.monthNet >= 0 ? 'var(--semantic-positive)' : 'var(--semantic-negative)' 
                        }}>
                          {yearlySummary.monthNet >= 0 ? '+' : ''}{cSign}{Math.round(yearlySummary.monthNet).toLocaleString()}
                        </span>
                        <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', fontWeight: 600 }}>Net Balance</span>
                      </div>
                    </div>

                    {/* Progress Comparison Line */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', marginTop: '0.25rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.65rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                        <span>You Paid: {cSign}{Math.round(yearlySummary.youPaid).toLocaleString()}</span>
                        <span>Your Share: {cSign}{Math.round(yearlySummary.yourShare).toLocaleString()}</span>
                      </div>
                      <div style={{ height: '4px', background: 'var(--border-color)', borderRadius: 'var(--radius-full)', overflow: 'hidden', position: 'relative' }}>
                        {(() => {
                          const pct = yearlySummary.totalShared > 0 ? (yearlySummary.youPaid / yearlySummary.totalShared) * 100 : 50;
                          return (
                            <div style={{
                              position: 'absolute',
                              left: 0, top: 0, bottom: 0,
                              width: `${Math.min(100, Math.max(0, pct))}%`,
                              background: 'var(--accent)',
                              borderRadius: 'var(--radius-full)'
                            }} />
                          );
                        })()}
                      </div>
                    </div>
                  </div>
                )}

                {/* Month Rows */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                  {filteredLedgerData.length > 0 ? (
                    filteredLedgerData.map((entry) => {
                      const monthLabel = (() => {
                        const [y, m] = entry.month.split('-');
                        const d = new Date(parseInt(y), parseInt(m) - 1, 1);
                        return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
                      })();
                      const isExpanded = expandedLedgerMonths.has(entry.month);
                      const isCurrent = entry.month === selectedMonth;
                      const isPositive = entry.runningBalance > 0;
                      const isNegative = entry.runningBalance < 0;

                      return (
                        <div key={entry.month} style={{ 
                          borderRadius: 'var(--radius-md)', 
                          border: `var(--border-weight, 1px) solid ${isCurrent ? 'var(--accent-border)' : 'var(--border-color)'}`,
                          background: isCurrent ? 'var(--accent-light)' : 'var(--bg-card)',
                          overflow: 'hidden'
                        }}>
                          {/* Collapsed Row */}
                          <button
                            type="button"
                            onClick={() => {
                              setExpandedLedgerMonths(prev => {
                                const next = new Set(prev);
                                if (next.has(entry.month)) next.delete(entry.month);
                                else next.add(entry.month);
                                return next;
                              });
                            }}
                            style={{
                              width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                              padding: '0.65rem 0.85rem', background: 'none', border: 'none', color: 'var(--text-primary)', cursor: 'pointer'
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                              <span style={{ fontSize: '0.75rem' }}>📅</span>
                              <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>{monthLabel}</span>
                              {isCurrent && <span style={{ fontSize: '0.55rem', background: 'var(--accent)', color: 'white', padding: '0.1rem 0.35rem', borderRadius: 'var(--radius-full)', fontWeight: 700 }}>NOW</span>}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.05rem' }}>
                                <span style={{ 
                                  fontSize: '0.72rem', fontWeight: 700,
                                  color: entry.monthNet > 0 ? 'var(--semantic-positive)' : entry.monthNet < 0 ? 'var(--semantic-negative)' : 'var(--text-muted)'
                                }}>
                                  {entry.monthNet > 0 ? '+' : ''}{cSign}{Math.round(entry.monthNet).toLocaleString()}
                                </span>
                                <span style={{ 
                                  fontSize: '0.62rem', fontWeight: 600,
                                  color: isPositive ? 'var(--semantic-positive)' : isNegative ? 'var(--semantic-negative)' : 'var(--text-muted)'
                                }}>
                                  Bal: {cSign}{Math.round(entry.runningBalance).toLocaleString()}
                                </span>
                              </div>
                              <ChevronRight size={13} style={{ 
                                color: 'var(--text-muted)', 
                                transform: isExpanded ? 'rotate(90deg)' : 'rotate(0deg)',
                                transition: 'transform 0.2s ease' 
                              }} />
                            </div>
                          </button>

                          {/* Expanded Details */}
                          {isExpanded && (
                            <div style={{ 
                              padding: '0 0.85rem 0.75rem 0.85rem', 
                              borderTop: 'var(--border-weight, 1px) solid var(--border-color)',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '0.45rem',
                              paddingTop: '0.65rem'
                            }}>
                              {/* Carry Forward */}
                              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.15rem 0', alignItems: 'center' }}>
                                <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Carry Forward (prev. months)</span>
                                <span style={{ 
                                  fontSize: '0.78rem', 
                                  fontWeight: 700, 
                                  color: entry.carryForward > 0 
                                    ? 'var(--semantic-positive)' 
                                    : entry.carryForward < 0 
                                      ? 'var(--semantic-negative)' 
                                      : 'var(--text-muted)' 
                                }}>
                                  {entry.carryForward > 0 ? 'Owed +' : entry.carryForward < 0 ? 'Owes -' : ''}{cSign}{Math.round(Math.abs(entry.carryForward)).toLocaleString()}
                                </span>
                              </div>

                              {/* This Month's shared ledger activity */}
                              <div style={{ 
                                background: 'var(--bg-well)', 
                                padding: '0.5rem 0.65rem', 
                                borderRadius: 'var(--radius-sm)', 
                                border: 'var(--border-weight, 1px) dashed var(--border-color)',
                                display: 'flex', 
                                flexDirection: 'column', 
                                gap: '0.3rem',
                                marginTop: '0.2rem',
                                marginBottom: '0.2rem'
                              }}>
                                <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>
                                  This Month's Split Activity
                                </span>
                                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.05rem 0' }}>
                                  <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>You Paid (Shared)</span>
                                  <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)' }}>+{cSign}{Math.round(entry.youPaid).toLocaleString()}</span>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.05rem 0' }}>
                                  <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Your Split Share</span>
                                  <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)' }}>-{cSign}{Math.round(entry.yourShare).toLocaleString()}</span>
                                </div>
                                {(entry.settlementsPaid > 0 || entry.settlementsReceived > 0) && (
                                  <div style={{ borderTop: '1px dashed var(--border-color)', marginTop: '0.15rem', paddingTop: '0.2rem', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                                    {entry.settlementsPaid > 0 && (
                                      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.05rem 0' }}>
                                        <span style={{ fontSize: '0.75rem', color: 'var(--semantic-positive)' }}>Settlement Sent (you paid partner)</span>
                                        <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--semantic-positive)' }}>+{cSign}{Math.round(entry.settlementsPaid).toLocaleString()}</span>
                                      </div>
                                    )}
                                    {entry.settlementsReceived > 0 && (
                                      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.05rem 0' }}>
                                        <span style={{ fontSize: '0.75rem', color: 'var(--semantic-negative)' }}>Settlement Received (partner paid you)</span>
                                        <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--semantic-negative)' }}>-{cSign}{Math.round(entry.settlementsReceived).toLocaleString()}</span>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>

                              {/* Net Movement */}
                              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.15rem 0', alignItems: 'center' }}>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.05rem' }}>
                                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)' }}>Net Movement This Month</span>
                                  <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>
                                    {entry.monthNet > 0 
                                      ? 'Positive: You overpaid your share (+)' 
                                      : entry.monthNet < 0 
                                        ? 'Negative: You underpaid your share (-)' 
                                        : 'Settled balance changes'}
                                  </span>
                                </div>
                                <span style={{ 
                                  fontSize: '0.78rem', 
                                  fontWeight: 700,
                                  color: entry.monthNet > 0 ? 'var(--semantic-positive)' : entry.monthNet < 0 ? 'var(--semantic-negative)' : 'var(--text-primary)'
                                }}>
                                  {entry.monthNet > 0 ? '+' : ''}{cSign}{Math.round(entry.monthNet).toLocaleString()}
                                </span>
                              </div>

                              {/* Closing Running Balance */}
                              <div style={{ 
                                display: 'flex', justifyContent: 'space-between', 
                                padding: '0.5rem 0.65rem', marginTop: '0.3rem',
                                background: isPositive ? 'var(--semantic-positive-bg)' : isNegative ? 'var(--semantic-negative-bg)' : 'var(--bg-opacity-03)',
                                borderRadius: 'var(--radius-sm)',
                                border: `var(--border-weight, 1px) solid ${isPositive ? 'var(--semantic-positive-border)' : isNegative ? 'var(--semantic-negative-border)' : 'var(--border-color)'}`
                              }}>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.05rem' }}>
                                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Closing Balance</span>
                                  <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)' }}>Carry Forward + This Month's Net</span>
                                </div>
                                <span style={{ 
                                  fontSize: '0.85rem', 
                                  fontWeight: 800,
                                  color: isPositive ? 'var(--semantic-positive)' : isNegative ? 'var(--semantic-negative)' : 'var(--text-primary)'
                                }}>
                                  {entry.runningBalance > 0 ? 'Owed +' : entry.runningBalance < 0 ? 'Owes -' : ''}{cSign}{Math.round(Math.abs(entry.runningBalance)).toLocaleString()}
                                </span>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })
                  ) : (
                    <div style={{ padding: '2rem 1rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                      No history for this year
                    </div>
                  )}
                </div>
              </>
            );
          })()}

          {/* Final Outstanding Balance */}
          <div style={{ 
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            padding: '0.85rem', background: 'var(--bg-card)', borderRadius: 'var(--radius-md)',
            border: `2px solid ${allTimeBalances.totalOwed > 0 ? 'var(--semantic-positive-border)' : allTimeBalances.totalOwed < 0 ? 'var(--semantic-negative-border)' : 'var(--border-color)'}`
          }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.1rem' }}>
              <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>Outstanding Balance</span>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                {Math.abs(allTimeBalances.totalOwed) < 1 ? 'Fully settled' : allTimeBalances.totalOwed > 0 ? `${partnerName} owes you` : `You owe ${partnerName}`}
              </span>
            </div>
            <span style={{ 
              fontSize: '1.2rem', fontWeight: 800,
              color: allTimeBalances.totalOwed > 0 ? 'var(--semantic-positive)' : allTimeBalances.totalOwed < 0 ? 'var(--semantic-negative)' : 'var(--text-primary)'
            }}>
              {cSign}{Math.round(Math.abs(allTimeBalances.totalOwed)).toLocaleString()}
            </span>
          </div>

          {/* Record Settlement Button */}
          {Math.abs(allTimeBalances.totalOwed) >= 1 && (
            <button
              type="button"
              onClick={handleSettleUp}
              className="btn btn-primary"
              style={{
                width: '100%', padding: '0.75rem', fontSize: '0.85rem', borderRadius: 'var(--radius-md)',
                fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem'
              }}
            >
              <ArrowRightLeft size={15} />
              Record Settlement
            </button>
          )}
        </div>
      ) : (
      <>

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
                border: `var(--border-weight, 1px) solid ${showSearchModal ? 'var(--accent)' : 'var(--border-color)'}`,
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
                background: hasAdvancedFilters ? 'var(--primary-glow)' : 'rgba(255, 255, 255, 0.03)',
                border: `var(--border-weight, 1px) solid ${hasAdvancedFilters ? 'var(--primary)' : 'var(--border-color)'}`,
                color: hasAdvancedFilters ? 'var(--primary)' : 'var(--text-secondary)',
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
                  setSelectedCategories(['All']);
                  setSelectedBucketIds([]);
                  setSelectedOwnerships(['all']);
                  setSelectedPaidBys(['all']);
                  setIsAllTime(false);
                  const range = getMonthRange(selectedMonth);
                  setStartDate(range.start);
                  setEndDate(range.end);
                  setTempStartDate(range.start);
                  setTempEndDate(range.end);
                }}
                style={{
                  background: 'var(--semantic-negative-bg)',
                  border: 'var(--border-weight, 1px) solid var(--semantic-negative-border)',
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
            Browse your complete cashflow records in a double-sorted chronological order (latest first). Use the tabs to toggle between the current month's transactions, historical archives, and yearly aggregate summaries. You can filter the ledger by category, payment owner, or specific search keywords, split individual expenses retroactively, and export data summaries.
          </p>
        </div>
      )}

      {/* Switcher Tabs & Date Capsule Container */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', marginBottom: '1.25rem', width: '100%', flexWrap: 'nowrap' }}>
        <div className="segment-tabs" style={{ marginBottom: 0, width: 'auto', flex: '0 1 auto' }}>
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

        {/* Date Selector Capsule next to tabs */}
        {activeMode === 'current' && (
          <div 
            style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: '0.35rem', 
              background: 'rgba(255,255,255,0.02)', 
              padding: '0.35rem 0.65rem', 
              borderRadius: 'var(--radius-full)', 
              border: 'var(--border-weight, 1px) solid var(--border-color)' 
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
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)', minWidth: '65px', textAlign: 'center' }}>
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
        )}

        {activeMode === 'yearly' && (
          <div 
            style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: '0.35rem', 
              background: 'rgba(255,255,255,0.02)', 
              padding: '0.35rem 0.65rem', 
              borderRadius: 'var(--radius-full)', 
              border: 'var(--border-weight, 1px) solid var(--border-color)' 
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
              style={{ background: 'none', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', padding: '0.1rem 0.2rem', fontWeight: 'bold', fontSize: '0.75rem', opacity: uniqueYears.indexOf(selectedYear) === uniqueYears.length - 1 ? 0.3 : 1 }}
            >
              &larr;
            </button>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)', minWidth: '65px', textAlign: 'center' }}>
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
              style={{ background: 'none', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', padding: '0.1rem 0.2rem', fontWeight: 'bold', fontSize: '0.75rem', opacity: uniqueYears.indexOf(selectedYear) === 0 ? 0.3 : 1 }}
            >
              &rarr;
            </button>
          </div>
        )}
      </div>



      {/* Render Current View */}
      {activeMode === 'current' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>



          {/* Cards (Hides during searching/filtering to show clean search result rows) */}
          {search === '' && (
            <>
              {/* Card 1: Spending Summary (always visible) */}
              <div 
                className="net-total-card clickable"
                onClick={() => {
                  setShowSpendingDetail(true);
                  setSpendingDetailType('monthly');
                }}
              >
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.05em', display: 'block', width: '100%', textAlign: 'center' }}>
                  {hasActiveFilters ? 'Spent (Filtered)' : 'Spent this month'}
                </span>
                <ChevronRight size={14} style={{ position: 'absolute', right: '1.25rem', top: '1.5rem', color: 'var(--text-muted)', opacity: 0.6 }} />
                {(() => {
                  const filteredMonthlyShared = filteredExpenses
                    .filter(e => !e.isSettlement && e.visibility === 'shared')
                    .reduce((sum, e) => sum + e.amount, 0);

                  const filteredMonthlyPersonal = filteredExpenses
                    .filter(e => !e.isSettlement && (e.visibility === 'private' || e.visibility === 'gift') && e.paidBy === currentUser)
                    .reduce((sum, e) => sum + e.amount, 0);

                  return isSolo ? (
                    <div style={{ textAlign: 'center', marginTop: '0.5rem' }}>
                      <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, display: 'block', marginBottom: '0.1rem' }}>Total Spent</span>
                      <span style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                        {cSign}{Math.round(filteredMonthlyShared + filteredMonthlyPersonal).toLocaleString()}
                      </span>
                    </div>
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginTop: '0.5rem' }}>
                      <div>
                        <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, display: 'block', marginBottom: '0.1rem' }}>Total Shared</span>
                        <span style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-primary)' }}>{cSign}{Math.round(filteredMonthlyShared).toLocaleString()}</span>
                      </div>
                      <div>
                        <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, display: 'block', marginBottom: '0.1rem' }}>Your Personal</span>
                        <span style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-primary)' }}>{cSign}{Math.round(filteredMonthlyPersonal).toLocaleString()}</span>
                      </div>
                    </div>
                  );
                })()}
              </div>
 
              {/* Card 2: Settlement Card (hidden when filtering personal only) */}
              {!isSolo && !(selectedOwnerships.length === 1 && selectedOwnerships[0] === 'mine') && (() => {
                const totalOwed = allTimeBalances.totalOwed;
                const isSettled = Math.abs(totalOwed) < 1;
                const youAreOwed = totalOwed > 0;
                
                return (
                  <div 
                    className="glass-panel clickable" 
                    onClick={() => setShowSettlementLedger(true)}
                    style={{ 
                      padding: '1.15rem 1.25rem',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.85rem',
                      position: 'relative',
                      overflow: 'hidden'
                    }}
                  >
                    {/* Left vertical status line indicator */}
                    {!isSettled && (
                      <div style={{
                        position: 'absolute',
                        left: 0,
                        top: 0,
                        bottom: 0,
                        width: '4px',
                        background: youAreOwed ? 'var(--semantic-positive)' : 'var(--semantic-negative)'
                      }} />
                    )}

                    <ChevronRight size={14} style={{ position: 'absolute', right: '1.25rem', top: '1.5rem', color: 'var(--text-muted)', opacity: 0.6 }} />
 
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      {/* Icon Indicator */}
                      <div 
                        style={{
                          width: '36px',
                          height: '36px',
                          borderRadius: '50%',
                          background: isSettled 
                            ? 'var(--bg-well)' 
                            : youAreOwed 
                              ? 'var(--semantic-positive-bg)' 
                              : 'var(--semantic-negative-bg)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: isSettled 
                            ? 'var(--text-muted)' 
                            : youAreOwed 
                              ? 'var(--semantic-positive)' 
                              : 'var(--semantic-negative)',
                          flexShrink: 0,
                          border: `var(--border-weight, 1px) solid ${isSettled ? 'var(--border-color)' : youAreOwed ? 'var(--semantic-positive-border)' : 'var(--semantic-negative-border)'}`
                        }}
                      >
                        {isSettled ? (
                          <span style={{ fontSize: '1rem' }}>✨</span>
                        ) : youAreOwed ? (
                          <ArrowDown size={18} />
                        ) : (
                          <ArrowUp size={18} />
                        )}
                      </div>
 
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.1rem', flex: 1, minWidth: 0 }}>
                        <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.05em' }}>
                          Total Outstanding Balance
                        </span>
                        <span 
                          style={{ 
                            fontSize: '1.1rem', 
                            fontWeight: 800, 
                            color: isSettled ? 'var(--text-primary)' : youAreOwed ? 'var(--semantic-positive)' : 'var(--semantic-negative)',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap'
                          }}
                          title={isSettled ? 'All settled!' : youAreOwed ? `Owes you ${cSign}${Math.round(totalOwed).toLocaleString()}` : `You owe ${cSign}${Math.round(-totalOwed).toLocaleString()}`}
                        >
                          {isSettled 
                            ? 'All settled! ✨' 
                            : youAreOwed 
                              ? `Owes you ${cSign}${Math.round(totalOwed).toLocaleString()}`
                              : `You owe ${cSign}${Math.round(-totalOwed).toLocaleString()}`
                          }
                        </span>
                        {selectedMonth !== 'all' && (() => {
                          const monthBal = getActiveBalances(selectedMonth, false);
                          const monthNetA = (monthBal.paid.A - monthBal.shares.A) + (monthBal.settlements.A - monthBal.settlements.B);
                          const monthNet = currentUser === 'A' ? monthNetA : -monthNetA;
                          const monthNameStr = new Date(selectedMonth + '-01T00:00:00').toLocaleDateString('en-US', { month: 'short' });
                          return (
                            <span style={{
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              marginTop: '0.15rem',
                              color: monthNet > 0 ? 'var(--semantic-positive)' : monthNet < 0 ? 'var(--semantic-negative)' : 'var(--text-secondary)'
                            }}>
                              {monthNet > 0 ? `+${cSign}${Math.round(monthNet).toLocaleString()} net shift in ${monthNameStr}` : monthNet < 0 ? `-${cSign}${Math.round(Math.abs(monthNet)).toLocaleString()} net shift in ${monthNameStr}` : `${cSign}0 net shift in ${monthNameStr}`}
                            </span>
                          );
                        })()}
                      </div>
                    </div>
 
                    {/* Action buttons */}
                    {!isSettled && (
                      <div style={{ width: '100%', display: 'flex', marginTop: '0.2rem' }}>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSettleUp();
                          }}
                          className="btn btn-primary"
                          style={{
                            width: '100%',
                            padding: '0.5rem 0.75rem',
                            fontSize: '0.75rem',
                            borderRadius: 'var(--radius-md)',
                            fontWeight: 700,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.35rem',
                            background: youAreOwed ? 'var(--semantic-positive-bg)' : 'var(--semantic-negative-bg)',
                            border: youAreOwed ? 'var(--border-weight, 1px) solid var(--semantic-positive-border)' : 'var(--border-weight, 1px) solid var(--semantic-negative-border)',
                            color: youAreOwed ? 'var(--semantic-positive)' : 'var(--semantic-negative)'
                          }}
                        >
                          <ArrowRightLeft size={13} />
                          Settle Up
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Upcoming Bills Accordion Banner */}
              {upcomingCount > 0 && (
                <div className="glass-panel" style={{ padding: 0, overflow: 'hidden' }}>
                  {/* Collapsed banner */}
                  <button
                    type="button"
                    onClick={() => setExpandedUpcomingBills(!expandedUpcomingBills)}
                    style={{
                      width: '100%',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '0.65rem 0.85rem',
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-primary)',
                      cursor: 'pointer'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                      <span style={{ fontSize: '0.85rem' }}>⚡</span>
                      <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>{upcomingCount} upcoming bill{upcomingCount > 1 ? 's' : ''}</span>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                        — {cSign}{upcomingBills.reduce((s, b) => s + b.amount, 0).toLocaleString()}
                      </span>
                    </div>
                    <ChevronRight size={14} style={{ 
                      color: 'var(--text-muted)', 
                      transform: expandedUpcomingBills ? 'rotate(90deg)' : 'rotate(0deg)',
                      transition: 'transform 0.2s ease' 
                    }} />
                  </button>

                  {/* Expanded bill rows */}
                  {expandedUpcomingBills && (
                    <div style={{ padding: '0 0.85rem 0.65rem 0.85rem', display: 'flex', flexDirection: 'column', gap: '0.25rem', borderTop: 'var(--border-weight, 1px) solid var(--border-color)' }}>
                      {(() => {
                        const showMoreAccordionBtn = upcomingBills.length > 2;
                        const displayedAccordionBills = showMoreAccordionBtn && !showAllUpcomingAccordionBills
                          ? upcomingBills.slice(0, 2)
                          : upcomingBills;
                        return (
                          <>
                            {displayedAccordionBills.map((re, index) => {
                              const catColor = getCategoryColor(re.category);
                              return (
                                <div 
                                  key={re.id} 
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
                                      bucketId: re.bucketId || 'b-1',
                                      accountId: re.accountId,
                                      tags: re.tags,
                                      isRecurring: true,
                                      recurringType: re.type || 'Recurring',
                                      recurringExpenseId: re.id
                                    });
                                  }}
                                  style={{ 
                                    display: 'flex', 
                                    justifyContent: 'space-between', 
                                    alignItems: 'center', 
                                    padding: '0.55rem 0', 
                                    borderBottom: index === displayedAccordionBills.length - 1 ? 'none' : 'var(--border-weight, 1px) solid var(--border-color)',
                                    cursor: 'pointer'
                                  }}
                                >
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flex: 1 }}>
                                    <div style={{ 
                                      width: '28px', height: '28px', borderRadius: 'var(--radius-full)', 
                                      background: `${catColor}15`, color: catColor,
                                      display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.85rem'
                                    }}>
                                      <CategoryIcon icon={getCategoryIcon(re.category)} size={14} color={catColor} />
                                    </div>
                                    <div>
                                      <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)' }}>{re.title}</span>
                                      <div style={{ fontSize: '0.6rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.25rem', flexWrap: 'wrap' }}>
                                        <span>Day {re.dueDateDay}</span>
                                        <span>•</span>
                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.15rem' }}>
                                          {re.type === 'Subscription' ? <CreditCard size={10} /> : <Receipt size={10} />}
                                          {re.type === 'Subscription' ? 'Subscription' : 'Bill'}
                                        </span>
                                        {!isSolo && (
                                          <>
                                            <span>•</span>
                                            <span>{re.paidBy === 'A' ? household.nameA : household.nameB}</span>
                                          </>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                    <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)', marginRight: '0.2rem' }}>{cSign}{re.amount.toLocaleString()}</span>
                                    <button
                                      type="button"
                                      onClick={async (e) => {
                                        e.stopPropagation();
                                        const confirm = await showConfirm(
                                          'Skip Bill',
                                          `Skip this upcoming bill for ${formatMonth(selectedMonth)}?`,
                                          'Skip',
                                          'Keep'
                                        );
                                        if (confirm) {
                                          skipRecurringExpenseForMonth(re.id, selectedMonth);
                                        }
                                      }}
                                      className="btn btn-secondary"
                                      style={{ 
                                        padding: '0.2rem 0.5rem', 
                                        fontSize: '0.62rem', 
                                        borderRadius: 'var(--radius-md)', 
                                        fontWeight: 700, 
                                        background: 'rgba(255,255,255,0.03)',
                                        border: 'var(--border-weight, 1px) solid var(--border-color)',
                                        color: 'var(--text-secondary)'
                                      }}
                                    >
                                      Skip
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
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
                                      }}
                                      className="btn btn-primary"
                                      style={{ padding: '0.2rem 0.5rem', fontSize: '0.62rem', borderRadius: 'var(--radius-md)', fontWeight: 700 }}
                                    >
                                      Log
                                    </button>
                                  </div>
                                </div>
                              );
                            })}

                            {showMoreAccordionBtn && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setShowAllUpcomingAccordionBills(!showAllUpcomingAccordionBills);
                                }}
                                className="btn btn-secondary"
                                style={{
                                  width: '100%',
                                  padding: '0.4rem',
                                  fontSize: '0.68rem',
                                  borderRadius: 'var(--radius-md)',
                                  background: 'rgba(255,255,255,0.02)',
                                  border: '1px solid var(--border-color)',
                                  color: 'var(--text-secondary)',
                                  marginTop: '0.25rem',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: '0.25rem'
                                }}
                              >
                                {showAllUpcomingAccordionBills ? (
                                  <>
                                    <ChevronUp size={11} />
                                    <span>Show Less</span>
                                  </>
                                ) : (
                                  <>
                                    <ChevronDown size={11} />
                                    <span>Show More ({upcomingBills.length - 2} more)</span>
                                  </>
                                )}
                              </button>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  )}
                </div>
              )}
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
                    const cardColor = getCategoryColor(expense.category);
                    const cardEmoji = getCategoryIcon(expense.category);
                    const bucketObj = buckets.find(b => b.id === expense.bucketId);

                    return (
                      <div 
                        key={expense.id} 
                        onMouseDown={(e) => handleRowTouchStart(expense.id, e)}
                        onMouseMove={(e) => handleRowTouchMove(e)}
                        onMouseUp={(e) => handleRowTouchEnd(expense.id, e)}
                        onMouseLeave={() => {
                          pressActiveRef.current = false;
                          if (pressTimeoutRef.current) clearTimeout(pressTimeoutRef.current);
                        }}
                        onTouchStart={(e) => handleRowTouchStart(expense.id, e)}
                        onTouchMove={(e) => handleRowTouchMove(e)}
                        onTouchEnd={(e) => handleRowTouchEnd(expense.id, e)}
                        onContextMenu={(e) => e.preventDefault()}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '0.75rem 0.15rem',
                          gap: '0.85rem',
                          cursor: 'pointer',
                          background: selectedExpenseIds.includes(expense.id) ? 'var(--accent-light)' : 'transparent',
                          borderRadius: 'var(--radius-md)',
                          margin: '0 0.15rem',
                          transition: 'background 0.2s ease',
                          userSelect: 'none',
                          WebkitUserSelect: 'none',
                          WebkitTouchCallout: 'none'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', minWidth: 0, flex: 1 }}>
                          {/* Selection Checkbox */}
                          {isSelectionMode && (
                            <div 
                              style={{ 
                                display: 'flex', 
                                alignItems: 'center', 
                                justifyContent: 'center',
                                marginRight: '0.15rem',
                                flexShrink: 0
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={selectedExpenseIds.includes(expense.id)}
                                readOnly
                                style={{
                                  width: '18px',
                                  height: '18px',
                                  accentColor: 'var(--accent)',
                                  borderRadius: 'var(--radius-sm)',
                                  cursor: 'pointer'
                                }}
                              />
                            </div>
                          )}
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
                              border: `var(--border-weight, 1.5px) solid ${cardColor}25`,
                              flexShrink: 0
                            }}
                          >
                            {isSettlement ? <ArrowRightLeft size={20} /> : <CategoryIcon icon={cardEmoji} size={24} />}
                          </div>
                          
                          {/* Title and simplified details row */}
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <h4 style={{ 
                              fontSize: '0.9rem', 
                              fontWeight: 700, 
                              color: 'var(--text-primary)', 
                              whiteSpace: 'nowrap', 
                              overflow: 'hidden', 
                              textOverflow: 'ellipsis', 
                              letterSpacing: '-0.01em',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.35rem'
                            }}>
                              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {isSettlement 
                                  ? (expense.paidBy === currentUser ? 'Settlement Sent' : 'Settlement Received') 
                                  : expense.title}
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
                            </h4>
                            
                            <div style={{ marginTop: '0.25rem' }}>
                              {isSettlement ? (
                                <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>{expense.paidBy === currentUser ? `You paid ${partnerName}` : `${partnerName} paid you`}</div>
                              ) : (
                                <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', alignItems: 'center' }}>
                                  {bucketObj && (
                                    <span className="tag-pill" style={{ 
                                      background: bucketObj.color ? `${bucketObj.color}15` : 'var(--accent-light)',
                                      borderColor: bucketObj.color || 'var(--accent)', 
                                      color: bucketObj.color || 'var(--accent)',
                                      fontSize: '0.62rem',
                                      fontWeight: 700
                                    }}>
                                      {bucketObj.icon} {bucketObj.name}
                                    </span>
                                  )}
                                  {!isSolo && (
                                    <>
                                      <span className="tag-pill" style={{ 
                                        fontSize: '0.62rem', 
                                        color: 'var(--text-secondary)',
                                        background: 'var(--bg-opacity-05)',
                                        borderColor: 'var(--border-color)'
                                      }}>
                                        {expense.paidBy === currentUser ? 'You' : partnerName}
                                      </span>
                                      <span className="tag-pill" style={{ 
                                        fontSize: '0.62rem', 
                                        background: expense.ownership === 'mine' ? 'var(--bg-opacity-03)' : 'var(--accent-light)',
                                        borderColor: expense.ownership === 'mine' ? 'var(--border-color)' : 'var(--accent)',
                                        color: expense.ownership === 'mine' ? 'var(--text-secondary)' : 'var(--accent)',
                                        fontWeight: expense.ownership === 'mine' ? 400 : 700
                                      }}>
                                        {getSplitLabel(expense)}
                                      </span>
                                    </>
                                  )}
                                  {expense.tags && expense.tags.map(tag => (
                                    <span key={tag} className="tag-pill" style={{ 
                                      background: getTagColor(tag), 
                                      color: '#ffffff',
                                      fontSize: '0.62rem',
                                      fontWeight: 600,
                                      border: 'none'
                                    }}>
                                      #{tag}
                                    </span>
                                  ))}
                                  {expense.accountId && (
                                    (() => {
                                      const acc = accounts.find(a => a.id === expense.accountId);
                                      if (!acc) return null;
                                      return (
                                        <span className="tag-pill" style={{
                                          fontSize: '0.62rem',
                                          background: `${acc.color}12`,
                                          borderColor: `${acc.color}35`,
                                          color: acc.color,
                                          fontWeight: 600,
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '0.15rem'
                                        }}>
                                          <span>{acc.icon}</span>
                                          <span>{acc.name}</span>
                                        </span>
                                      );
                                    })()
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                          {expense.receipt && (
                            <div 
                              onClick={(e) => {
                                e.stopPropagation();
                                setPreviewReceiptUrl(expense.receipt || null);
                                setPreviewReceiptTitle(expense.title);
                              }}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                padding: '4px',
                                borderRadius: '6px',
                                background: 'rgba(59, 130, 246, 0.15)',
                                color: 'rgba(59, 130, 246, 0.85)',
                                flexShrink: 0,
                                cursor: 'pointer'
                              }}
                              title="Click to view receipt"
                            >
                              <Paperclip size={12} />
                            </div>
                          )}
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
                              title="Notes attached"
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
                              <span style={{ 
                                color: isSettlement 
                                  ? (expense.paidBy === currentUser ? 'var(--text-primary)' : 'var(--primary)') 
                                  : 'var(--text-primary)' 
                              }}>
                                {isSettlement 
                                  ? (expense.paidBy === currentUser ? '-' : '+') 
                                  : ''}
                                {formatMoney(expense.amount)}
                              </span>
                            </div>
                            {(() => {
                              const { hasSplit, userShare, userOriginalShare } = getUserShareDetails(expense);
                              if (!hasSplit) return null;
                              return (
                                <div style={{ 
                                  fontSize: '0.62rem', 
                                  color: 'var(--text-secondary)', 
                                  fontFamily: 'var(--font-mono)', 
                                  fontWeight: 500,
                                  marginTop: '0.08rem',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'flex-end',
                                  gap: '0.2rem'
                                }}>
                                  <User size={10} style={{ opacity: 0.8, flexShrink: 0 }} />
                                  <span>{formatMoney(userShare)}</span>
                                  {userOriginalShare !== undefined && expense.originalCurrency && expense.originalCurrency !== (household.primaryCurrencyCode || 'INR') && (
                                    <span style={{ fontSize: '0.58rem', color: 'var(--text-muted)', marginLeft: '0.15rem' }}>
                                      ({formatMoney(userOriginalShare, undefined, getCurrencySymbol(expense.originalCurrency))})
                                    </span>
                                  )}
                                </div>
                              );
                            })()}
                            {expense.originalCurrency && expense.originalCurrency !== (household.primaryCurrencyCode || 'INR') && expense.originalAmount !== undefined && (
                              <div style={{ fontSize: '0.70rem', color: 'var(--text-muted)', marginTop: '0.1rem' }}>
                                Total: {formatMoney(expense.originalAmount, undefined, getCurrencySymbol(expense.originalCurrency))}
                              </div>
                            )}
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
              Total spending: <span style={{ color: totalCashFlow > 0 ? 'var(--coral)' : 'var(--text-primary)' }}>
                {formatMoney(totalCashFlow)}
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
            
            <button 
              type="button"
              onClick={onOpenSettings}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--text-muted)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                padding: '0.25rem'
              }}
              title="Transactions Settings"
            >
              <Settings size={15} />
            </button>
          </div>

          {/* SVG Chart Card */}
          <div className="history-chart-card" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Monthly spending trend</span>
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
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.85rem 1rem' }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                    <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                      {monthName}
                    </span>
                    <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                      Click to view details
                    </span>
                  </div>
                  <span style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary)', fontFamily: 'var(--font-title)' }}>
                    {cSign}{Math.round(d.outflow).toLocaleString()}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Render Yearly View */}
      {activeMode === 'yearly' && (() => {
        const yearlyExpenses = filteredExpenses.filter(e => e.date && e.date.startsWith(selectedYear));

        const yearlyOutflows = yearlyExpenses
          .filter(e => !e.isSettlement)
          .reduce((sum, e) => sum + e.amount, 0);

        const yearlyOutflowsCount = yearlyExpenses.filter(e => !e.isSettlement).length;

        const yearlySettlements = yearlyExpenses.filter(e => e.isSettlement);
        const settlementsA = yearlySettlements.filter(e => e.paidBy === 'A').reduce((sum, e) => sum + e.amount, 0);
        const settlementsB = yearlySettlements.filter(e => e.paidBy === 'B').reduce((sum, e) => sum + e.amount, 0);

        const rawPaidByA = yearlyExpenses
          .filter(e => !e.isSettlement && e.paidBy === 'A')
          .reduce((sum, e) => sum + e.amount, 0);

        const rawPaidByB = yearlyExpenses
          .filter(e => !e.isSettlement && e.paidBy === 'B')
          .reduce((sum, e) => sum + e.amount, 0);

        const yearlyPaidByA = Math.max(0, rawPaidByA + settlementsA - settlementsB);
        const yearlyPaidByB = Math.max(0, rawPaidByB + settlementsB - settlementsA);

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
            {/* Annual summary spent card */}
            <div 
              className="net-total-card clickable"
              onClick={() => {
                setShowSpendingDetail(true);
                setSpendingDetailType('yearly');
              }}
              style={{ 
                background: 'linear-gradient(135deg, var(--bg-card) 0%, var(--bg-card-hover) 100%)',
                position: 'relative'
              }}
            >
              <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Annual Outflows</span>
              <ChevronRight size={14} style={{ position: 'absolute', right: '1.25rem', top: '1.5rem', color: 'var(--text-muted)', opacity: 0.6 }} />
              <h3 style={{ fontSize: '1.85rem', fontWeight: 850, color: 'var(--text-primary)', fontFamily: 'var(--font-title)' }}>
                {cSign}{Math.round(yearlyOutflows).toLocaleString()}
              </h3>

              {!isSolo && (
                <div style={{ display: 'flex', justifyContent: 'center', gap: '2.5rem', borderTop: 'var(--border-weight, 1px) solid rgba(255,255,255,0.06)', paddingTop: '0.75rem', marginTop: '0.35rem' }}>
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
              )}

              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600, marginTop: '0.2rem' }}>
                {yearlyOutflowsCount} transactions in {selectedYear}
              </span>
            </div>

            {/* Category Breakdown list */}
            <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', padding: '1.15rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: 'var(--border-weight, 1px) solid var(--border-color)', paddingBottom: '0.50rem' }}>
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
                             <CategoryIcon icon={cardEmoji} size={18} />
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
      </>
      )}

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
                  border: 'var(--border-weight, 1px) solid var(--border-color)',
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
                  <button
                    type="button"
                    onClick={async () => {
                      const selectedStart = await globalShowDatePicker(tempStartDate, 'Select Start Date', 'Choose the beginning of your search range');
                      if (selectedStart) {
                        setTempStartDate(selectedStart);
                        const selectedEnd = await globalShowDatePicker(tempEndDate || selectedStart, 'Select End Date', 'Choose the end of your search range');
                        if (selectedEnd) {
                          setTempEndDate(selectedEnd);
                        }
                      }
                    }}
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: '4px',
                      color: 'var(--accent)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: '6px'
                    }}
                    title="Select range from calendar"
                  >
                    <Calendar size={16} />
                  </button>
                </div>

                <div className="date-range-display" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', margin: '0.5rem 0' }}>
                  <div 
                    onClick={async () => {
                      const selectedStart = await globalShowDatePicker(tempStartDate, 'Select Start Date', 'Choose the beginning of your search range');
                      if (selectedStart) {
                        setTempStartDate(selectedStart);
                        const selectedEnd = await globalShowDatePicker(tempEndDate || selectedStart, 'Select End Date', 'Choose the end of your search range');
                        if (selectedEnd) {
                          setTempEndDate(selectedEnd);
                        }
                      }
                    }}
                    className="date-input-field" 
                    style={{ 
                      display: 'flex', 
                      flexDirection: 'column', 
                      gap: '0.35rem', 
                      flex: 1, 
                      position: 'relative',
                      cursor: 'pointer'
                    }}
                  >
                    <span style={{ fontSize: '0.6rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'center' }}>Start Date</span>
                    <div style={{
                      background: 'var(--bg-opacity-02)',
                      borderBottom: '2px solid var(--bg-opacity-10)',
                      borderRadius: '4px 4px 0 0',
                      color: 'var(--text-primary)',
                      fontFamily: 'var(--font-title)',
                      fontSize: '0.85rem',
                      fontWeight: 700,
                      padding: '0.5rem 0.25rem',
                      textAlign: 'center',
                      minHeight: '28px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.35rem'
                    }}>
                      <Calendar size={13} style={{ color: 'var(--accent)', opacity: 0.8 }} />
                      <span>
                        {tempStartDate ? new Date(tempStartDate + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Select'}
                      </span>
                    </div>
                  </div>

                  <ArrowRight size={16} style={{ color: 'var(--text-muted)', marginTop: '1.1rem', flexShrink: 0 }} />

                  <div 
                    onClick={async () => {
                      const selected = await globalShowDatePicker(tempEndDate, 'Select End Date', 'Choose the end of your search range');
                      if (selected) setTempEndDate(selected);
                    }}
                    className="date-input-field" 
                    style={{ 
                      display: 'flex', 
                      flexDirection: 'column', 
                      gap: '0.35rem', 
                      flex: 1, 
                      position: 'relative',
                      cursor: 'pointer'
                    }}
                  >
                    <span style={{ fontSize: '0.6rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'center' }}>End Date</span>
                    <div style={{
                      background: 'var(--bg-opacity-02)',
                      borderBottom: '2px solid var(--bg-opacity-10)',
                      borderRadius: '4px 4px 0 0',
                      color: 'var(--text-primary)',
                      fontFamily: 'var(--font-title)',
                      fontSize: '0.85rem',
                      fontWeight: 700,
                      padding: '0.5rem 0.25rem',
                      textAlign: 'center',
                      minHeight: '28px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.35rem'
                    }}>
                      <Calendar size={13} style={{ color: 'var(--accent)', opacity: 0.8 }} />
                      <span>
                        {tempEndDate ? new Date(tempEndDate + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Select'}
                      </span>
                    </div>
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
                      const isActive = selectedCategories.includes(cat);
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => toggleCategoryFilter(cat)}
                          className={`filter-chip-item ${isActive ? 'active' : ''}`}
                        >
                           {cat === 'All' ? (
                            'All Categories'
                          ) : (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                              <CategoryIcon icon={getCategoryIcon(cat)} size={14} />
                              <span>{getCategoryName(cat)}</span>
                            </div>
                          )}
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
                      onClick={() => toggleBucketFilter(null)}
                      className={`filter-chip-item ${selectedBucketIds.length === 0 ? 'active' : ''}`}
                    >
                      All Buckets
                    </button>
                    {(() => {
                      const userBuckets = buckets.filter(b => {
                        if (b.type === 'personal') {
                          return !b.createdBy || b.createdBy === currentUser;
                        }
                        return true;
                      });
                      const activeBuckets = userBuckets.filter(b => b.status !== 'closed');
                      const closedBuckets = userBuckets.filter(b => b.status === 'closed');
                      
                      const bucketsToRender = [
                        ...activeBuckets,
                        ...closedBuckets.filter(b => showArchivedSpacesInFilter || selectedBucketIds.includes(b.id))
                      ];

                      return (
                        <>
                          {bucketsToRender.map((b) => {
                            const isActive = selectedBucketIds.includes(b.id);
                            const isClosed = b.status === 'closed';
                            return (
                              <button
                                key={b.id}
                                type="button"
                                onClick={() => toggleBucketFilter(b.id)}
                                className={`filter-chip-item ${isActive ? 'active' : ''}`}
                                style={{
                                  borderColor: isActive ? b.color : 'var(--border-color)',
                                  opacity: isClosed && !isActive ? 0.6 : 1,
                                  fontStyle: isClosed ? 'italic' : 'normal'
                                }}
                              >
                                {b.icon} {b.name}{isClosed && ' 📁'}
                              </button>
                            );
                          })}
                          
                          {closedBuckets.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setShowArchivedSpacesInFilter(!showArchivedSpacesInFilter)}
                              className="filter-chip-item"
                              style={{
                                borderStyle: 'dashed',
                                borderColor: 'var(--accent)',
                                color: 'var(--accent)',
                                background: showArchivedSpacesInFilter ? 'var(--accent-light)' : 'transparent',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.25rem'
                              }}
                            >
                              {showArchivedSpacesInFilter ? '📁 Hide Closed' : '📁 Show Closed'}
                            </button>
                          )}
                        </>
                      );
                    })()}
                  </div>
                </div>

                {!isSolo && (
                  <>
                    <div className="filter-option-section">
                      <span className="form-label" style={{ fontSize: '0.65rem' }}>Ownership</span>
                      <div className="filter-chips-deck">
                        {(['all', 'ours', 'mine', 'partner'] as const).map((tab) => {
                          const isActive = selectedOwnerships.includes(tab);
                          const label = tab === 'all' ? 'All' : tab === 'ours' ? 'Shared' : tab === 'mine' ? 'Mine' : 'Gift/Surprise';
                          return (
                            <button
                              key={tab}
                              type="button"
                              onClick={() => toggleOwnershipFilter(tab)}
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
                          onClick={() => togglePaidByFilter('all')}
                          className={`filter-chip-item ${selectedPaidBys.includes('all') ? 'active' : ''}`}
                        >
                          All Transactions
                        </button>
                        <button
                          type="button"
                          onClick={() => togglePaidByFilter('A')}
                          className={`filter-chip-item ${selectedPaidBys.includes('A') ? 'active' : ''}`}
                        >
                          Paid by {household.nameA}
                        </button>
                        <button
                          type="button"
                          onClick={() => togglePaidByFilter('B')}
                          className={`filter-chip-item ${selectedPaidBys.includes('B') ? 'active' : ''}`}
                        >
                          Paid by {household.nameB}
                        </button>
                      </div>
                    </div>
                  </>
                )}

                {accounts.length > 0 && (
                  <div className="filter-option-section">
                    <span className="form-label" style={{ fontSize: '0.65rem' }}>Account</span>
                    <div className="filter-chips-deck">
                      <button
                        type="button"
                        onClick={() => toggleAccountFilter(null)}
                        className={`filter-chip-item ${selectedAccountIds.length === 0 ? 'active' : ''}`}
                      >
                        All Accounts
                      </button>
                      {accounts.map((acc) => {
                        const isActive = selectedAccountIds.includes(acc.id);
                        return (
                          <button
                            key={acc.id}
                            type="button"
                            onClick={() => toggleAccountFilter(acc.id)}
                            className={`filter-chip-item ${isActive ? 'active' : ''}`}
                            style={{ borderColor: isActive ? acc.color : 'var(--border-color)' }}
                          >
                            {acc.icon} {acc.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {uniqueTags.length > 0 && (
                  <div className="filter-option-section">
                    <span className="form-label" style={{ fontSize: '0.65rem' }}>Tags / Labels</span>
                    <div className="filter-chips-deck">
                      {uniqueTags.map((tag) => {
                        const isActive = selectedTags.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => toggleTagFilter(tag)}
                            className={`filter-chip-item ${isActive ? 'active' : ''}`}
                            style={{ 
                              background: isActive ? getTagColor(tag) : 'rgba(255, 255, 255, 0.02)',
                              color: isActive ? '#ffffff' : 'var(--text-secondary)',
                              borderColor: isActive ? 'transparent' : 'var(--border-color)',
                              borderStyle: isActive ? 'solid' : 'dashed'
                            }}
                          >
                            #{tag}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem', marginTop: '1.75rem' }}>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategories(['All']);
                    setSelectedBucketIds([]);
                    setSelectedOwnerships(['all']);
                    setSelectedPaidBys(['all']);
                    setSelectedTags([]);
                    setSelectedAccountIds([]);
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
                      border: 'var(--border-weight, 1px) solid var(--border-color)',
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
                    border: 'var(--border-weight, 1px) solid var(--accent-border)',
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
                    border: 'var(--border-weight, 1px) solid var(--border-color)',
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
                                border: `var(--border-weight, 1.5px) solid ${isSettlement ? 'var(--primary)' : cardColor}25`,
                                fontSize: '1.35rem',
                                flexShrink: 0
                              }}>
                                {isSettlement ? (
                                  <ArrowRightLeft size={20} />
                                ) : (
                                  <CategoryIcon icon={cardEmoji} size={24} />
                                )}
                              </div>

                              <div style={{ minWidth: 0, flex: 1 }}>
                                <h4 style={{ 
                                  fontSize: '0.9rem', 
                                  fontWeight: 700, 
                                  color: 'var(--text-primary)', 
                                  whiteSpace: 'nowrap', 
                                  overflow: 'hidden', 
                                  textOverflow: 'ellipsis', 
                                  letterSpacing: '-0.01em',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '0.35rem'
                                }}>
                                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    {isSettlement 
                                      ? (expense.paidBy === currentUser ? 'Settlement Sent' : 'Settlement Received') 
                                      : expense.title}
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
                                </h4>
                                <div style={{ marginTop: '0.25rem' }}>
                                  {isSettlement ? (
                                    <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>{expense.paidBy === currentUser ? `You paid ${partnerName}` : `${partnerName} paid you`}</div>
                                  ) : (
                                    <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', alignItems: 'center' }}>
                                      {bucketObj && (
                                        <span className="tag-pill" style={{ 
                                          background: bucketObj.color ? `${bucketObj.color}15` : 'var(--accent-light)',
                                          borderColor: bucketObj.color || 'var(--accent)', 
                                          color: bucketObj.color || 'var(--accent)',
                                          fontSize: '0.62rem',
                                          fontWeight: 700
                                        }}>
                                          {bucketObj.icon} {bucketObj.name}
                                        </span>
                                      )}
                                      {!isSolo && (
                                        <>
                                          <span className="tag-pill" style={{ 
                                            fontSize: '0.62rem', 
                                            color: 'var(--text-secondary)',
                                            background: 'var(--bg-opacity-05)',
                                            borderColor: 'var(--border-color)'
                                          }}>
                                            {expense.paidBy === currentUser ? 'You' : partnerName}
                                          </span>
                                          <span className="tag-pill" style={{ 
                                            fontSize: '0.62rem', 
                                            background: expense.ownership === 'mine' ? 'var(--bg-opacity-03)' : 'var(--accent-light)',
                                            borderColor: expense.ownership === 'mine' ? 'var(--border-color)' : 'var(--accent)',
                                            color: expense.ownership === 'mine' ? 'var(--text-secondary)' : 'var(--accent)',
                                            fontWeight: expense.ownership === 'mine' ? 400 : 700
                                          }}>
                                            {getSplitLabel(expense)}
                                          </span>
                                        </>
                                      )}
                                      {expense.tags && expense.tags.map(tag => (
                                        <span key={tag} className="tag-pill" style={{ 
                                          background: getTagColor(tag), 
                                          color: '#ffffff',
                                          fontSize: '0.62rem',
                                          fontWeight: 600,
                                          border: 'none'
                                        }}>
                                          #{tag}
                                        </span>
                                      ))}
                                      {expense.accountId && (
                                        (() => {
                                          const acc = accounts.find(a => a.id === expense.accountId);
                                          if (!acc) return null;
                                          return (
                                            <span className="tag-pill" style={{
                                              fontSize: '0.62rem',
                                              background: `${acc.color}12`,
                                              borderColor: `${acc.color}35`,
                                              color: acc.color,
                                              fontWeight: 600,
                                              display: 'inline-flex',
                                              alignItems: 'center',
                                              gap: '0.15rem'
                                            }}>
                                              <span>{acc.icon}</span>
                                              <span>{acc.name}</span>
                                            </span>
                                          );
                                        })()
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexShrink: 0 }}>
                              {expense.receipt && (
                                <div 
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setPreviewReceiptUrl(expense.receipt || null);
                                    setPreviewReceiptTitle(expense.title);
                                  }}
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    padding: '4px',
                                    borderRadius: '6px',
                                    background: 'rgba(59, 130, 246, 0.15)',
                                    color: 'rgba(59, 130, 246, 0.85)',
                                    flexShrink: 0,
                                    cursor: 'pointer'
                                  }}
                                  title="Click to view receipt"
                                >
                                  <Paperclip size={12} />
                                </div>
                              )}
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
                                  <span style={{ 
                                    color: isSettlement 
                                      ? (expense.paidBy === currentUser ? 'var(--text-primary)' : 'var(--primary)') 
                                      : 'var(--text-primary)' 
                                  }}>
                                    {isSettlement 
                                      ? (expense.paidBy === currentUser ? '-' : '+') 
                                      : ''}
                                    {formatMoney(expense.amount)}
                                  </span>
                                </div>
                                {(() => {
                                  const { hasSplit, userShare, userOriginalShare } = getUserShareDetails(expense);
                                  if (!hasSplit) return null;
                                  return (
                                    <div style={{ 
                                      fontSize: '0.62rem', 
                                      color: 'var(--text-secondary)', 
                                      fontFamily: 'var(--font-mono)', 
                                      fontWeight: 500,
                                      marginTop: '0.08rem',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'flex-end',
                                      gap: '0.2rem'
                                    }}>
                                      <User size={10} style={{ opacity: 0.8, flexShrink: 0 }} />
                                      <span>{formatMoney(userShare)}</span>
                                      {userOriginalShare !== undefined && expense.originalCurrency && expense.originalCurrency !== (household.primaryCurrencyCode || 'INR') && (
                                        <span style={{ fontSize: '0.58rem', color: 'var(--text-muted)', marginLeft: '0.15rem' }}>
                                          ({formatMoney(userOriginalShare, undefined, getCurrencySymbol(expense.originalCurrency))})
                                        </span>
                                      )}
                                    </div>
                                  );
                                })()}
                                {expense.originalCurrency && expense.originalCurrency !== (household.primaryCurrencyCode || 'INR') && expense.originalAmount !== undefined && (
                                  <div style={{ fontSize: '0.70rem', color: 'var(--text-muted)', marginTop: '0.1rem' }}>
                                    Total: {formatMoney(expense.originalAmount, undefined, getCurrencySymbol(expense.originalCurrency))}
                                  </div>
                                )}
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
                    borderTop: 'var(--border-weight, 1px) solid var(--border-color)',
                    paddingTop: '1rem',
                    marginTop: '1rem'
                  }}
                >
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: 0, fontWeight: 700 }}>
                    Total spending: <span style={{ color: totalCashFlow > 0 ? 'var(--coral)' : 'var(--text-primary)' }}>
                      {formatMoney(totalCashFlow)}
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
                      border: 'var(--border-weight, 1px) solid var(--border-color)',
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

            {/* Custom Settle Up Bottom Sheet */}
            <div 
              className={`bottom-sheet-backdrop ${showSettleUpForm ? 'show' : ''}`}
              onClick={() => setShowSettleUpForm(false)}
              style={{ zIndex: 110 }}
            />
            <div 
              className={`bottom-sheet-panel ${showSettleUpForm ? 'show' : ''}`}
              style={{ padding: '1.25rem 1.25rem 2rem 1.25rem', zIndex: 111 }}
            >
              <div className="bottom-sheet-grab" />
              
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <div>
                  <h3 style={{ fontSize: '1rem', fontWeight: 700, fontFamily: 'var(--font-title)' }}>Settle Up Ledger</h3>
                  <p style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Record a cash transfer between partners</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSettleUpForm(false)}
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

              <form onSubmit={handleSaveSettlement} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                {/* Hero balance summary */}
                <div style={{
                  padding: '0.75rem 1rem',
                  background: 'var(--bg-opacity-02)',
                  border: 'var(--border-weight, 1px) solid var(--border-color)',
                  borderRadius: 'var(--radius-md)',
                  textAlign: 'center'
                }}>
                  <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Outstanding Balance</span>
                  <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--accent)', margin: '0.15rem 0', fontFamily: 'var(--font-title)' }}>
                    {cSign}{Math.round(Math.abs(allTimeBalances.totalOwed)).toLocaleString()}
                  </div>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                    {allTimeBalances.totalOwed < 0 
                      ? `You owe ${partnerName}` 
                      : `${partnerName} owes you`}
                  </span>
                </div>

                {/* Amount input */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                  <span className="form-label" style={{ fontSize: '0.65rem' }}>Settlement Amount ({cSign})</span>
                  <div style={{
                    background: 'var(--bg-card)',
                    border: 'var(--border-weight, 1px) solid var(--border-color)',
                    borderRadius: 'var(--radius-md)',
                    padding: '0.15rem 0.85rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem'
                  }}>
                    <input 
                      type="text" 
                      inputMode="decimal"
                      placeholder="0.00" 
                      value={settleAmount} 
                      onChange={(e) => handleNumberInputChange(e, setSettleAmount)} 
                      style={{
                        flex: 1,
                        background: 'none',
                        border: 'none',
                        outline: 'none',
                        color: 'var(--text-primary)',
                        fontSize: '0.88rem',
                        fontWeight: 700,
                        padding: '0.65rem 0',
                        fontFamily: 'var(--font-sans)'
                      }}
                      required
                    />
                    <CreditCard size={16} style={{ color: 'var(--text-muted)', flexShrink: 0, opacity: 0.5 }} />
                  </div>
                </div>

                {/* Payer Toggle Row */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                  <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600, minWidth: '52px', flexShrink: 0 }}>
                    Paid by
                  </span>
                  <div style={{ display: 'flex', gap: '0.4rem', flex: 1 }}>
                    <button 
                      type="button" 
                      onClick={() => setSettlePayer('A')} 
                      style={{
                        flex: 1,
                        padding: '0.4rem 0.75rem',
                        borderRadius: '20px',
                        border: settlePayer === 'A' ? 'var(--border-weight, 1.5px) solid var(--primary)' : 'var(--border-weight, 1px) solid var(--border-color)',
                        background: settlePayer === 'A' ? 'var(--primary-light)' : 'var(--bg-card)',
                        color: settlePayer === 'A' ? 'var(--primary)' : 'var(--text-secondary)',
                        fontSize: '0.75rem',
                        fontWeight: settlePayer === 'A' ? 600 : 500,
                        cursor: 'pointer',
                        textAlign: 'center'
                      }}
                    >
                      {household.nameA}
                    </button>
                    <button 
                      type="button" 
                      onClick={() => setSettlePayer('B')} 
                      style={{
                        flex: 1,
                        padding: '0.4rem 0.75rem',
                        borderRadius: '20px',
                        border: settlePayer === 'B' ? 'var(--border-weight, 1.5px) solid var(--accent)' : 'var(--border-weight, 1px) solid var(--border-color)',
                        background: settlePayer === 'B' ? 'var(--accent-light)' : 'var(--bg-card)',
                        color: settlePayer === 'B' ? 'var(--accent)' : 'var(--text-secondary)',
                        fontSize: '0.75rem',
                        fontWeight: settlePayer === 'B' ? 600 : 500,
                        cursor: 'pointer',
                        textAlign: 'center'
                      }}
                    >
                      {household.nameB}
                    </button>
                  </div>
                </div>

                {/* Datepicker & Bucket select */}
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  {/* Date field */}
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                    <span className="form-label" style={{ fontSize: '0.65rem' }}>Date</span>
                    <div 
                      onClick={async () => {
                        const selected = await globalShowDatePicker(settleDate);
                        if (selected) setSettleDate(selected);
                      }}
                      style={{ 
                        display: 'flex', 
                        alignItems: 'center', 
                        justifyContent: 'space-between',
                        padding: '0.5rem 0.75rem',
                        background: 'var(--bg-card)',
                        border: 'var(--border-weight, 1px) solid var(--border-color)',
                        borderRadius: 'var(--radius-md)',
                        cursor: 'pointer',
                        position: 'relative',
                        height: '34px'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', overflow: 'hidden' }}>
                        <Calendar size={14} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                        <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
                          {settleDate ? new Date(settleDate + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Select Date'}
                        </span>
                      </div>
                    </div>
                  </div>


                </div>

                {/* Notes input */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                  <span className="form-label" style={{ fontSize: '0.65rem' }}>Notes</span>
                  <div style={{
                    background: 'var(--bg-card)',
                    border: 'var(--border-weight, 1px) solid var(--border-color)',
                    borderRadius: 'var(--radius-md)',
                    padding: '0.15rem 0.85rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem'
                  }}>
                    <input 
                      type="text" 
                      placeholder="Notes (optional)" 
                      value={settleNotes} 
                      onChange={(e) => setSettleNotes(e.target.value)} 
                      style={{
                        flex: 1,
                        background: 'none',
                        border: 'none',
                        outline: 'none',
                        color: 'var(--text-primary)',
                        fontSize: '0.82rem',
                        fontWeight: 500,
                        padding: '0.5rem 0',
                        fontFamily: 'var(--font-sans)'
                      }}
                    />
                    <FileText size={14} style={{ color: 'var(--text-muted)', flexShrink: 0, opacity: 0.5 }} />
                  </div>
                </div>

                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{
                    padding: '0.6rem',
                    fontSize: '0.8rem',
                    borderRadius: 'var(--radius-full)',
                    fontWeight: 700,
                    marginTop: '0.4rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.35rem'
                  }}
                >
                  <ArrowRightLeft size={14} />
                  <span>Log Settlement</span>
                </button>
              </form>
            </div>

            {/* Receipt Preview Modal */}
            <ReceiptPreviewModal
              imageUrl={previewReceiptUrl}
              onClose={() => setPreviewReceiptUrl(null)}
              title={previewReceiptTitle}
            />

            {/* Floating Selection Action Panel */}
            {isSelectionMode && (
              <div 
                style={{
                  position: 'fixed',
                  bottom: onBack ? '20px' : '95px',
                  left: 0,
                  right: 0,
                  display: 'flex',
                  justifyContent: 'center',
                  pointerEvents: 'none',
                  zIndex: 990
                }}
              >
                <div 
                  style={{
                    width: 'calc(100% - 2.5rem)',
                    maxWidth: '440px',
                    background: 'var(--bg-card)',
                    border: 'var(--border-weight, 1.5px) solid var(--accent)',
                    borderRadius: 'var(--radius-lg)',
                    boxShadow: 'var(--shadow-lg)',
                    padding: '0.85rem 1.15rem',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    pointerEvents: 'auto',
                    animation: 'slideUp 0.25s cubic-bezier(0.16, 1, 0.3, 1)'
                  }}
                  className="glass-panel"
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                      {selectedExpenseIds.length} Selected
                    </span>
                    <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>
                      Sum: {cSign}{Math.round(selectedExpensesSum).toLocaleString()}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      type="button"
                      onClick={() => {
                        setIsSelectionMode(false);
                        setSelectedExpenseIds([]);
                      }}
                      className="btn btn-secondary"
                      style={{ padding: '0.4rem 0.85rem', fontSize: '0.72rem', borderRadius: 'var(--radius-full)' }}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleBulkDelete}
                      disabled={selectedExpenseIds.length === 0}
                      className="btn btn-primary"
                      style={{ 
                        padding: '0.4rem 0.85rem', 
                        fontSize: '0.72rem', 
                        borderRadius: 'var(--radius-full)', 
                        background: 'var(--coral)', 
                        borderColor: 'var(--coral)',
                        color: 'white',
                        fontWeight: 700
                      }}
                    >
                      Delete Selected
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>,
          shellElement
        )
      ) : null}

    </div>
  );
};
