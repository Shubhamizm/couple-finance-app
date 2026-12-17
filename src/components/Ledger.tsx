import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useApp, CategoryIcon } from '../context/AppContext';
import { getCurrencySymbol, UI_TERMINOLOGY } from '../constants/appConfig';
import { Search, ArrowRightLeft, Calendar, Filter, FileText, X, ArrowRight, MoreVertical, Settings, ChevronLeft, ArrowLeft, Info, ChevronRight, Receipt, CreditCard, Paperclip, ChevronUp, ChevronDown, User, Edit2, Trash2, CheckCircle2, Zap, Archive, Check } from 'lucide-react';
import { CategorySegmentedBar } from './CategorySegmentedBar';
import { CategoryProgressList } from './CategoryProgressList';
import { ReceiptPreviewModal } from './ReceiptPreviewModal';
import { FoldAmount } from './FoldAmount';
import { formatNumberString, handleNumberInputChange } from '../utils/numberHelpers';
import { getLocalDateString } from '../utils/dateHelpers';
import { triggerNativeHaptic } from '../utils/nativeHaptics';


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
  onOpenSettings: _onOpenSettings,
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
    savingsGoals,
    profile
  } = useApp();

  const isSolo = profile?.status === 'solo';

  const partnerName = currentUser === 'A' ? household.nameB : household.nameA;
  const cSign = household.currency || '₹';

  const [isMounted, setIsMounted] = useState<boolean>(false);
  const [showInfo, setShowInfo] = useState<boolean>(() => localStorage.getItem('hide_ledger_info_toggle') === 'false');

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
  const [detailExpenseId, setDetailExpenseId] = useState<string | null>(null);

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
        const hapticsEnabled = localStorage.getItem('us_finance_haptic_feedback') !== 'false';
        triggerNativeHaptic('medium', hapticsEnabled);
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
        setDetailExpenseId(expenseId);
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
  const [trendRangeMode, setTrendRangeMode] = useState<'monthly' | 'yearly'>('monthly');
  const [showGraphConfigSheet, setShowGraphConfigSheet] = useState<boolean>(false);
  const [showSavedSeries, setShowSavedSeries] = useState<boolean>(true);
  const [showShareSeries, setShowShareSeries] = useState<boolean>(true);
  const [showOutgoingSeries, setShowOutgoingSeries] = useState<boolean>(true);
  const [mergeOutgoingAndSaved, setMergeOutgoingAndSaved] = useState<boolean>(false);
  const [selectedTrendIndex, setSelectedTrendIndex] = useState<number | null>(null);
  const TREND_COL_WIDTH = 56;
  const trendScrollRef = useRef<HTMLDivElement>(null);
  const [trendViewportWidth, setTrendViewportWidth] = useState<number>(320);
  const activeTrendIdxRef = useRef<number>(0);
  const suppressTrendHapticRef = useRef<boolean>(true);
  const dragScrollRef = useRef<{ active: boolean; startX: number; startScrollLeft: number; moved: boolean }>({
    active: false,
    startX: 0,
    startScrollLeft: 0,
    moved: false,
  });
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

  // History View Calculations (Fold horizontally scrollable Jan–Dec or Yearly scrubber)
  const formatMonthLabel = (mStr: string) => {
    if (!mStr.includes('-')) return mStr;
    const [, m] = mStr.split('-');
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return monthNames[parseInt(m, 10) - 1] || mStr;
  };

  const todayYear = getLocalDateString().substring(0, 4);
  const todayMonthStr = getLocalDateString().substring(0, 7);

  const availableTrendYears = (() => {
    const yrs = new Set<string>([todayYear, selectedYear]);
    visibleExpenses.forEach(e => {
      if (e.date && e.date.length >= 4) yrs.add(e.date.substring(0, 4));
    });
    savingsGoals.forEach(g => {
      g.contributions.forEach(c => {
        if (c.date && c.date.length >= 4) yrs.add(c.date.substring(0, 4));
      });
    });
    const sorted = Array.from(yrs).sort();
    // Ensure at least 5 consecutive years for a balanced scrollable Yearly view
    const maxY = parseInt(sorted[sorted.length - 1] || todayYear, 10);
    const minY = Math.min(parseInt(sorted[0] || todayYear, 10), maxY - 4);
    const filled: string[] = [];
    for (let y = minY; y <= maxY; y++) {
      filled.push(String(y));
    }
    return filled;
  })();

  const trendPeriods =
    trendRangeMode === 'monthly'
      ? Array.from({ length: 12 }, (_, idx) => `${selectedYear}-${String(idx + 1).padStart(2, '0')}`)
      : availableTrendYears;

  const chartData = trendPeriods.map(mStr => {
    const monthExpenses = visibleExpenses.filter(e => e.date && e.date.startsWith(mStr) && !e.isSettlement);
    const outflow = monthExpenses.reduce((sum, e) => sum + e.amount, 0);
    const yourShare = monthExpenses.reduce((sum, e) => sum + getUserShareDetails(e).userShare, 0);
    const saved = savingsGoals.reduce((sum, goal) => {
      const monthContrib = goal.contributions
        .filter(c => c.date.startsWith(mStr))
        .reduce((s, c) => s + c.amount, 0);
      return sum + monthContrib;
    }, 0);
    return {
      month: mStr,
      outflow,
      yourShare,
      saved
    };
  });

  const defaultTrendIdx = (() => {
    if (trendRangeMode === 'monthly') {
      if (selectedMonth && selectedMonth.startsWith(selectedYear)) {
        const idx = parseInt(selectedMonth.split('-')[1], 10) - 1;
        if (idx >= 0 && idx < 12) return idx;
      }
      if (selectedYear === todayYear) {
        const idx = parseInt(todayMonthStr.split('-')[1], 10) - 1;
        if (idx >= 0 && idx < 12) return idx;
      }
      return 11;
    }
    const yIdx = chartData.findIndex(d => d.month === selectedYear);
    return yIdx >= 0 ? yIdx : Math.max(0, chartData.length - 1);
  })();

  const halfTrendViewport = trendViewportWidth / 2;
  const totalTrendTrackWidth = Math.max(
    trendViewportWidth,
    trendViewportWidth + Math.max(0, chartData.length - 1) * TREND_COL_WIDTH
  );

  const showSavedPlot = showSavedSeries && !mergeOutgoingAndSaved;
  const showSharePlot = !isSolo && showShareSeries;
  const showOutgoingPlot = showOutgoingSeries || mergeOutgoingAndSaved;

  const allSeriesValues = chartData.flatMap(d => {
    const vals: number[] = [];
    if (showSavedPlot) vals.push(d.saved);
    if (showSharePlot) vals.push(d.yourShare);
    if (showOutgoingPlot) vals.push(mergeOutgoingAndSaved ? d.outflow + d.saved : d.outflow);
    return vals;
  });
  const maxSeriesVal = Math.max(1000, ...allSeriesValues) * 1.12;
  const toY = (val: number) => 18 + 86 * (1 - Math.max(0, val) / maxSeriesVal);

  const points = chartData.map((d, i) => {
    const x = halfTrendViewport + i * TREND_COL_WIDTH;
    const effectiveOutflow = mergeOutgoingAndSaved ? d.outflow + d.saved : d.outflow;
    return {
      x,
      yOutflow: toY(effectiveOutflow),
      yShare: toY(d.yourShare),
      ySaved: toY(d.saved),
      month: d.month,
      val: effectiveOutflow,
      yourShare: d.yourShare,
      saved: d.saved
    };
  });

  const outflowLinePts = points.map(p => `${p.x},${p.yOutflow}`).join(' ');
  const shareLinePts = points.map(p => `${p.x},${p.yShare}`).join(' ');
  const savedLinePts = points.map(p => `${p.x},${p.ySaved}`).join(' ');

  // Measure horizontal chart viewport width on mount/resize
  useEffect(() => {
    if (activeMode !== 'history') return;
    const el = trendScrollRef.current;
    if (!el) return;

    const updateWidth = () => {
      if (el.clientWidth > 0) {
        setTrendViewportWidth(el.clientWidth);
      }
    };
    updateWidth();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateWidth);
      ro.observe(el);
      return () => ro.disconnect();
    }
  }, [activeMode]);

  // Center the initial active month/year whenever opening Trends or switching range/year
  useEffect(() => {
    if (activeMode !== 'history') return;
    const el = trendScrollRef.current;
    if (!el) return;

    const rafId = requestAnimationFrame(() => {
      suppressTrendHapticRef.current = true;
      activeTrendIdxRef.current = defaultTrendIdx;
      setSelectedTrendIndex(defaultTrendIdx);
      el.scrollLeft = defaultTrendIdx * TREND_COL_WIDTH;
      requestAnimationFrame(() => {
        suppressTrendHapticRef.current = false;
      });
    });

    return () => cancelAnimationFrame(rafId);
  }, [activeMode, trendRangeMode, selectedYear, defaultTrendIdx]);

  const handleTrendScroll = () => {
    const el = trendScrollRef.current;
    if (!el || points.length === 0) return;
    const rawIdx = Math.round(el.scrollLeft / TREND_COL_WIDTH);
    const clampedIdx = Math.max(0, Math.min(points.length - 1, rawIdx));
    if (clampedIdx !== activeTrendIdxRef.current) {
      activeTrendIdxRef.current = clampedIdx;
      setSelectedTrendIndex(clampedIdx);
      if (!suppressTrendHapticRef.current) {
        const hapticsEnabled = localStorage.getItem('us_finance_haptic_feedback') !== 'false';
        triggerNativeHaptic('selection', hapticsEnabled, { fromScroll: true });
      }
    }
  };

  const scrollToTrendIndex = (idx: number) => {
    const el = trendScrollRef.current;
    const clamped = Math.max(0, Math.min(points.length - 1, idx));
    if (!el) return;
    const hapticsEnabled = localStorage.getItem('us_finance_haptic_feedback') !== 'false';
    triggerNativeHaptic('selection', hapticsEnabled);
    el.scrollTo({ left: clamped * TREND_COL_WIDTH, behavior: 'smooth' });
  };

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

  const renderExpensePills = (expense: typeof expenses[number]) => {
    const catObj = categories.find(c => c.id === expense.category || c.name.toLowerCase() === String(expense.category || '').toLowerCase());
    const bucketObj = buckets.find(b => b.id === expense.bucketId);
    const acc = expense.accountId ? accounts.find(a => a.id === expense.accountId) : null;

    return (
      <div style={{ display: 'flex', gap: '0.32rem', flexWrap: 'wrap', alignItems: 'center' }}>
        {catObj && (
          <span className="fold-tag-pill" style={{ color: 'var(--text-primary)' }}>
            {catObj.name}
          </span>
        )}
        {bucketObj && (
          <span className="fold-tag-pill">
            <CategoryIcon icon={bucketObj.icon || '📂'} size={11} color="var(--text-secondary)" />
            <span>{bucketObj.name}</span>
          </span>
        )}
        {!isSolo && (
          <>
            <span className="fold-tag-pill">
              {expense.paidBy === currentUser ? 'You' : partnerName}
            </span>
            <span className="fold-tag-pill">
              {getSplitLabel(expense)}
            </span>
          </>
        )}
        {expense.tags && expense.tags.map(tag => (
          <span key={tag} className="fold-tag-pill">
            #{tag}
          </span>
        ))}
        {acc && (
          <span className="fold-tag-pill">
            <CategoryIcon icon={acc.icon || '💳'} size={11} color="var(--text-secondary)" />
            <span>{acc.name}</span>
          </span>
        )}
      </div>
    );
  };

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
            <h2 style={{ fontSize: '1.55rem', fontFamily: 'var(--font-title)', fontWeight: 800, letterSpacing: '-0.02em', margin: 0 }}>Spending Details</h2>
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
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
                {/* Total Stats Well */}
                <div className="fold-well" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.15rem 0.35rem 0 0.35rem' }}>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 700 }}>
                      {detailTab === 'all' ? 'Total Spent' : detailTab === 'shared' ? 'Total Shared Spent' : 'Your Personal Spent'}
                    </span>
                    <span className="fold-tag-pill" style={{ background: 'var(--bg-card)', color: 'var(--text-primary)' }}>
                      {filteredDetailExpenses.length} {filteredDetailExpenses.length === 1 ? 'tx' : 'txs'}
                    </span>
                  </div>

                  <div className="fold-inner-card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
                    <FoldAmount value={Math.round(totalAmount)} sign="" overridePrecision={0} fontSize="1.85rem" />

                    {detailTab === 'all' && !isSolo && (
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', borderTop: '1px solid var(--fold-divider)', paddingTop: '0.75rem' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.18rem', paddingRight: '0.75rem' }}>
                          <span style={{ fontSize: '0.64rem', color: 'var(--text-muted)', fontWeight: 600 }}>Shared Part</span>
                          <FoldAmount value={Math.round(detailBalances.totalSharedExpenses)} sign="" overridePrecision={0} fontSize="1rem" />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.18rem', paddingLeft: '0.75rem', borderLeft: '1px solid var(--fold-divider)' }}>
                          <span style={{ fontSize: '0.64rem', color: 'var(--text-muted)', fontWeight: 600 }}>Personal Part</span>
                          <FoldAmount value={Math.round(detailBalances.totalPersonalExpenses)} sign="" overridePrecision={0} fontSize="1rem" />
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Category Spending Well */}
                <div className="fold-well" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <div style={{ padding: '0.15rem 0.35rem 0 0.35rem' }}>
                    <h3 style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>
                      Category Spending
                    </h3>
                  </div>
                  <div className="fold-inner-card" style={{ padding: '0.95rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                    {categoryData.length === 0 ? (
                      <p style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.78rem', padding: '1.25rem 0', margin: 0 }}>
                        No transactions found for this selection.
                      </p>
                    ) : (
                      <>
                        <CategorySegmentedBar
                          data={categoryData}
                          totalAmount={totalAmount}
                          cSign={cSign}
                        />
                        <div className="fold-hairline" />
                        <CategoryProgressList
                          data={categoryData}
                          cSign={cSign}
                        />
                      </>
                    )}
                  </div>
                </div>

                {/* Space Spending Well */}
                <div className="fold-well" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <div style={{ padding: '0.15rem 0.35rem 0 0.35rem' }}>
                    <h3 style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>
                      {UI_TERMINOLOGY.bucket} Spending
                    </h3>
                  </div>
                  <div className="fold-inner-card" style={{ padding: '0.95rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                    {bucketData.length === 0 ? (
                      <p style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.78rem', padding: '1.25rem 0', margin: 0 }}>
                        No transactions found for this selection.
                      </p>
                    ) : (
                      <>
                        <CategorySegmentedBar
                          data={bucketData}
                          totalAmount={totalAmount}
                          cSign={cSign}
                        />
                        <div className="fold-hairline" />
                        <CategoryProgressList
                          data={bucketData}
                          cSign={cSign}
                          itemType={UI_TERMINOLOGY.bucketPluralLower}
                        />
                      </>
                    )}
                  </div>
                </div>

                {/* Partner Breakdown (Shared only) */}
                {detailTab === 'shared' && !isSolo && (() => {
                  const paidA = detailBalances.paid.A + detailBalances.settlements.A - detailBalances.settlements.B;
                  const paidB = detailBalances.paid.B + detailBalances.settlements.B - detailBalances.settlements.A;
                  const shareA = detailBalances.shares.A;
                  const shareB = detailBalances.shares.B;
                  const netDiffA = paidA - shareA;
                  const isPartnerSettled = Math.abs(netDiffA) < 1;

                  const totalPaidPos = Math.max(0, paidA) + Math.max(0, paidB);
                  const pctPaidA = totalPaidPos > 0 ? Math.round((Math.max(0, paidA) / totalPaidPos) * 100) : 50;
                  const pctPaidB = totalPaidPos > 0 ? 100 - pctPaidA : 50;

                  const totalShareSum = shareA + shareB;
                  const pctShareA = totalShareSum > 0 ? Math.round((shareA / totalShareSum) * 100) : 50;
                  const pctShareB = totalShareSum > 0 ? 100 - pctShareA : 50;

                  const partnerRows = [
                    {
                      key: 'A' as const,
                      name: household.nameA,
                      paid: paidA,
                      share: shareA,
                      diff: paidA - shareA,
                      targetPct: pctShareA,
                      isPrimaryBar: paidA >= paidB,
                    },
                    {
                      key: 'B' as const,
                      name: household.nameB,
                      paid: paidB,
                      share: shareB,
                      diff: paidB - shareB,
                      targetPct: pctShareB,
                      isPrimaryBar: paidB > paidA,
                    },
                  ];

                  return (
                    <div className="fold-well" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.15rem 0.35rem 0 0.35rem' }}>
                        <h3 style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>
                          Partner Breakdown
                        </h3>
                        <span style={{ fontSize: '0.64rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                          Target {pctShareA}% · {pctShareB}%
                        </span>
                      </div>

                      <div className="fold-inner-card" style={{ padding: '0.95rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
                        {/* Unified Net Headline + Overlapping Avatars */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', minWidth: 0 }}>
                            <span style={{ fontSize: '0.64rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                              {isPartnerSettled ? 'Period Status' : netDiffA > 0 ? `${household.nameB} owes ${household.nameA}` : `${household.nameA} owes ${household.nameB}`}
                            </span>
                            {isPartnerSettled ? (
                              <span style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--semantic-positive)', fontFamily: 'var(--font-title)', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                                <CheckCircle2 size={16} /> All settled
                              </span>
                            ) : (
                              <FoldAmount
                                value={Math.round(Math.abs(netDiffA))}
                                sign=""
                                overridePrecision={0}
                                fontSize="1.35rem"
                                color="var(--text-primary)"
                              />
                            )}
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                            <div style={{
                              width: '30px',
                              height: '30px',
                              borderRadius: '50%',
                              background: 'var(--fold-navy-btn)',
                              color: '#ffffff',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontWeight: 700,
                              fontSize: '0.74rem',
                              border: '2px solid var(--bg-card)',
                            }}>
                              {household.nameA ? household.nameA[0] : 'A'}
                            </div>
                            <div style={{
                              width: '30px',
                              height: '30px',
                              borderRadius: '50%',
                              background: 'var(--bg-well)',
                              color: 'var(--text-primary)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontWeight: 700,
                              fontSize: '0.74rem',
                              border: '2px solid var(--bg-card)',
                              marginLeft: '-8px',
                              position: 'relative',
                              zIndex: 1,
                            }}>
                              {household.nameB ? household.nameB[0] : 'B'}
                            </div>
                          </div>
                        </div>

                        {/* Fold Proportional Split Bar */}
                        <div
                          style={{
                            background: 'var(--bg-well)',
                            border: '1px solid var(--border-color)',
                            borderRadius: '14px',
                            padding: '0.38rem',
                            display: 'flex',
                            gap: '0.35rem',
                            width: '100%',
                          }}
                        >
                          {[
                            { key: 'A', name: household.nameA, pct: pctPaidA, highlight: paidA >= paidB },
                            { key: 'B', name: household.nameB, pct: pctPaidB, highlight: paidB > paidA },
                          ].map((seg) => (
                            <div
                              key={seg.key}
                              style={{
                                flex: `${Math.max(seg.pct, 18)} 1 0%`,
                                minWidth: 0,
                                display: 'flex',
                                flexDirection: 'column',
                              }}
                            >
                              <span
                                style={{
                                  alignSelf: 'flex-start',
                                  maxWidth: '100%',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                  padding: '0.1rem 0.42rem',
                                  borderRadius: '6px 6px 0 0',
                                  background: seg.highlight ? 'var(--fold-navy-btn)' : 'var(--border-color)',
                                  color: seg.highlight ? '#ffffff' : 'var(--text-primary)',
                                  fontSize: '0.58rem',
                                  fontWeight: 700,
                                  lineHeight: 1.2,
                                }}
                              >
                                {seg.name}
                              </span>
                              <div
                                style={{
                                  width: '100%',
                                  borderRadius: '0 8px 8px 8px',
                                  padding: '0.32rem 0.25rem',
                                  background: seg.highlight ? 'var(--fold-navy-btn)' : '#8b94b0',
                                  color: '#ffffff',
                                  textAlign: 'center',
                                  fontSize: '0.72rem',
                                  fontWeight: 800,
                                  fontVariantNumeric: 'tabular-nums',
                                  lineHeight: 1.15,
                                }}
                              >
                                {seg.pct}%
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Hairline 2-Row Partner Comparison */}
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          {partnerRows.map((partner, idx) => {
                            const deltaRounded = Math.round(partner.diff);
                            const deltaLabel =
                              partner.diff > 0.5
                                ? `+${cSign}${Math.round(partner.diff).toLocaleString()} extra`
                                : partner.diff < -0.5
                                  ? `-${cSign}${Math.round(-partner.diff).toLocaleString()} due`
                                  : 'Settled';

                            return (
                              <div
                                key={partner.key}
                                style={{
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  gap: '0.65rem',
                                  paddingTop: idx === 0 ? '0.15rem' : '0.65rem',
                                  paddingBottom: idx === 0 ? '0.65rem' : '0.1rem',
                                  borderTop: idx > 0 ? '1px solid var(--fold-divider)' : 'none',
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0 }}>
                                  <div
                                    style={{
                                      width: '26px',
                                      height: '26px',
                                      borderRadius: '50%',
                                      background: partner.key === 'A' ? 'var(--fold-navy-btn)' : 'var(--bg-well)',
                                      color: partner.key === 'A' ? '#ffffff' : 'var(--text-primary)',
                                      border: partner.key === 'A' ? 'none' : '1px solid var(--border-color)',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      fontSize: '0.7rem',
                                      fontWeight: 700,
                                      flexShrink: 0,
                                    }}
                                  >
                                    {partner.name ? partner.name[0] : partner.key}
                                  </div>
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.08rem', minWidth: 0 }}>
                                    <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                      {partner.name}
                                    </span>
                                    <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                                      Share {cSign}{Math.round(partner.share).toLocaleString()} ({partner.targetPct}%)
                                    </span>
                                  </div>
                                </div>

                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.12rem', flexShrink: 0 }}>
                                  <FoldAmount
                                    value={Math.round(partner.paid)}
                                    sign=""
                                    overridePrecision={0}
                                    fontSize="0.94rem"
                                    color="var(--text-primary)"
                                  />
                                  <span
                                    style={{
                                      fontSize: '0.64rem',
                                      fontWeight: 700,
                                      color: deltaRounded > 0 ? 'var(--semantic-positive)' : deltaRounded < 0 ? 'var(--semantic-negative)' : 'var(--text-muted)',
                                    }}
                                  >
                                    {deltaLabel}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })()}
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
            <h2 style={{ fontSize: '1.55rem', fontFamily: 'var(--font-title)', fontWeight: 800, letterSpacing: '-0.02em', margin: 0 }}>Settlement Ledger</h2>
          </div>

          <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: '-0.55rem 0 0 2.45rem' }}>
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
                  <div style={{ display: 'flex', gap: '0.45rem', overflowX: 'auto', paddingBottom: '0.2rem', WebkitOverflowScrolling: 'touch' }} className="no-scrollbar">
                    {availableLedgerYears.map(year => {
                      const isActive = activeLedgerYear === year;
                      return (
                        <button
                          key={year}
                          type="button"
                          onClick={() => setSelectedLedgerYear(year)}
                          style={{
                            padding: '0.38rem 0.9rem',
                            borderRadius: '9999px',
                            fontSize: '0.74rem',
                            fontWeight: 700,
                            border: isActive ? '1px solid var(--fold-navy-btn)' : '1px solid var(--border-color)',
                            background: isActive ? 'var(--fold-navy-btn)' : 'var(--bg-card)',
                            color: isActive ? 'var(--fold-navy-btn-text)' : 'var(--text-secondary)',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease',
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
                {filteredLedgerData.length > 0 && (() => {
                  const totalYearlyNet = yearlySummary.monthNet;
                  const isYearlySettled = Math.abs(totalYearlyNet) < 1;
                  const youPctYear = yearlySummary.totalShared > 0
                    ? Math.max(0, Math.min(100, Math.round((yearlySummary.youPaid / yearlySummary.totalShared) * 100)))
                    : 50;
                  const partnerPctYear = 100 - youPctYear;
                  const currentUserName = currentUser === 'A' ? household.nameA : household.nameB;

                  return (
                    <div className="fold-well" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.15rem 0.35rem 0 0.35rem' }}>
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                          Yearly Summary ({activeLedgerYear})
                        </span>
                        <span
                          className="fold-tag-pill"
                          style={{
                            background: isYearlySettled ? 'var(--bg-card)' : totalYearlyNet > 0 ? 'var(--semantic-positive-bg)' : 'var(--semantic-negative-bg)',
                            borderColor: isYearlySettled ? 'var(--border-color)' : totalYearlyNet > 0 ? 'var(--semantic-positive-border)' : 'var(--semantic-negative-border)',
                            color: isYearlySettled ? 'var(--text-secondary)' : totalYearlyNet > 0 ? 'var(--semantic-positive)' : 'var(--semantic-negative)',
                          }}
                        >
                          {isYearlySettled ? 'Settled' : totalYearlyNet > 0 ? 'Overpaid' : 'Underpaid'}
                        </span>
                      </div>

                      <div className="fold-inner-card" style={{ padding: '0.95rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.15rem' }}>
                            <span style={{ fontSize: '0.64rem', color: 'var(--text-muted)', fontWeight: 600 }}>Total Shared Spending</span>
                            <FoldAmount value={Math.round(yearlySummary.totalShared)} sign="" overridePrecision={0} fontSize="1.15rem" />
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.15rem', paddingLeft: '0.75rem', borderLeft: '1px solid var(--fold-divider)' }}>
                            <span style={{ fontSize: '0.64rem', color: 'var(--text-muted)', fontWeight: 600 }}>Net Balance</span>
                            <FoldAmount
                              value={Math.round(Math.abs(totalYearlyNet))}
                              sign={totalYearlyNet > 0.5 ? '+' : totalYearlyNet < -0.5 ? '-' : ''}
                              overridePrecision={0}
                              fontSize="1.15rem"
                              color={totalYearlyNet > 0.5 ? 'var(--semantic-positive)' : totalYearlyNet < -0.5 ? 'var(--semantic-negative)' : 'var(--text-primary)'}
                            />
                          </div>
                        </div>

                        {/* Fold Proportional Paid Split */}
                        <div
                          style={{
                            background: 'var(--bg-well)',
                            border: '1px solid var(--border-color)',
                            borderRadius: '14px',
                            padding: '0.38rem',
                            display: 'flex',
                            gap: '0.35rem',
                            width: '100%',
                          }}
                        >
                          {[
                            { key: 'you', label: currentUserName || 'You', pct: youPctYear, highlight: youPctYear >= partnerPctYear },
                            { key: 'partner', label: partnerName || 'Partner', pct: partnerPctYear, highlight: partnerPctYear > youPctYear },
                          ].map((seg) => (
                            <div
                              key={seg.key}
                              style={{
                                flex: `${Math.max(seg.pct, 22)} 1 0%`,
                                minWidth: 0,
                                display: 'flex',
                                flexDirection: 'column',
                              }}
                            >
                              <span
                                style={{
                                  alignSelf: 'flex-start',
                                  maxWidth: '100%',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                  padding: '0.1rem 0.45rem',
                                  borderRadius: '6px 6px 0 0',
                                  background: seg.highlight ? 'var(--fold-navy-btn)' : 'var(--border-color)',
                                  color: seg.highlight ? '#ffffff' : 'var(--text-primary)',
                                  fontSize: '0.58rem',
                                  fontWeight: 700,
                                  lineHeight: 1.2,
                                }}
                              >
                                {seg.label}
                              </span>
                              <div
                                style={{
                                  width: '100%',
                                  borderRadius: '0 8px 8px 8px',
                                  padding: '0.3rem 0.25rem',
                                  background: seg.highlight ? 'var(--fold-navy-btn)' : '#8b94b0',
                                  color: '#ffffff',
                                  textAlign: 'center',
                                  fontSize: '0.72rem',
                                  fontWeight: 800,
                                  fontVariantNumeric: 'tabular-nums',
                                  lineHeight: 1.15,
                                }}
                              >
                                {seg.pct}%
                              </div>
                            </div>
                          ))}
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                            <span>You Paid: {cSign}{Math.round(yearlySummary.youPaid).toLocaleString()}</span>
                            <span>Your Share: {cSign}{Math.round(yearlySummary.yourShare).toLocaleString()}</span>
                          </div>
                          {(yearlySummary.settlementsPaid > 0 || yearlySummary.settlementsReceived > 0) && (() => {
                            const netSettledYear = yearlySummary.settlementsPaid - yearlySummary.settlementsReceived;
                            return (
                              <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                                {netSettledYear > 0.5
                                  ? `Includes +${cSign}${Math.round(netSettledYear).toLocaleString()} settled by you`
                                  : netSettledYear < -0.5
                                    ? `Includes -${cSign}${Math.round(Math.abs(netSettledYear)).toLocaleString()} received in settlements`
                                    : `Settlements balanced (${cSign}${Math.round(yearlySummary.settlementsPaid).toLocaleString()})`}
                              </span>
                            );
                          })()}
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Month Rows (Fold Well) */}
                <div className="fold-well" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <div style={{ padding: '0.15rem 0.35rem 0 0.35rem' }}>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      Monthly Breakdown
                    </span>
                  </div>
                  <div className="fold-stack-list">
                    {filteredLedgerData.length > 0 ? (
                      filteredLedgerData.map((entry) => {
                        const monthLabel = (() => {
                          const [y, m] = entry.month.split('-');
                          const d = new Date(parseInt(y), parseInt(m) - 1, 1);
                          return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
                        })();
                        const isExpanded = expandedLedgerMonths.has(entry.month);
                        const isCurrent = entry.month === selectedMonth;
                        const isPositive = entry.runningBalance > 0.5;
                        const isNegative = entry.runningBalance < -0.5;
                        const balSign = isPositive ? '+' : isNegative ? '-' : '';
                        const carrySign = entry.carryForward > 0.5 ? '+' : entry.carryForward < -0.5 ? '-' : '';
                        const monthNetSign = entry.monthNet > 0.5 ? '+' : entry.monthNet < -0.5 ? '-' : '';

                        return (
                          <div key={entry.month} className="fold-stack-item" style={{ overflow: 'hidden' }}>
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
                                padding: '0.72rem 0.9rem', background: 'none', border: 'none', color: 'var(--text-primary)', cursor: 'pointer'
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                                <div className="fold-icon-squircle" style={{ width: '30px', height: '30px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                  <Calendar size={14} style={{ color: 'var(--text-primary)' }} />
                                </div>
                                <span style={{ fontSize: '0.84rem', fontWeight: 700 }}>{monthLabel}</span>
                                {isCurrent && (
                                  <span className="fold-tag-pill" style={{ background: 'var(--fold-navy-btn)', borderColor: 'var(--fold-navy-btn)', color: '#ffffff' }}>
                                    Now
                                  </span>
                                )}
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.1rem' }}>
                                  <FoldAmount
                                    value={Math.round(Math.abs(entry.monthNet))}
                                    sign={monthNetSign}
                                    overridePrecision={0}
                                    fontSize="0.86rem"
                                    color={entry.monthNet > 0.5 ? 'var(--semantic-positive)' : entry.monthNet < -0.5 ? 'var(--semantic-negative)' : 'var(--text-muted)'}
                                  />
                                  <span style={{
                                    fontSize: '0.62rem', fontWeight: 600,
                                    color: isPositive ? 'var(--semantic-positive)' : isNegative ? 'var(--semantic-negative)' : 'var(--text-muted)'
                                  }}>
                                    Bal: {balSign}{cSign}{Math.round(Math.abs(entry.runningBalance)).toLocaleString()}
                                  </span>
                                </div>
                                <ChevronRight size={14} style={{
                                  color: 'var(--text-muted)',
                                  transform: isExpanded ? 'rotate(90deg)' : 'rotate(0deg)',
                                  transition: 'transform 0.2s ease'
                                }} />
                              </div>
                            </button>

                            {/* Expanded Details */}
                            {isExpanded && (
                              <div style={{
                                padding: '0.7rem 0.9rem 0.85rem 0.9rem',
                                borderTop: '1px solid var(--fold-divider)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '0.55rem',
                              }}>
                                {/* Carry Forward */}
                                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.1rem 0', alignItems: 'center' }}>
                                  <span style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>Carry Forward (prev. months)</span>
                                  <span style={{
                                    fontSize: '0.76rem',
                                    fontWeight: 700,
                                    color: entry.carryForward > 0.5
                                      ? 'var(--semantic-positive)'
                                      : entry.carryForward < -0.5
                                        ? 'var(--semantic-negative)'
                                        : 'var(--text-muted)'
                                  }}>
                                    {carrySign}{cSign}{Math.round(Math.abs(entry.carryForward)).toLocaleString()}
                                  </span>
                                </div>

                                {/* This Month's shared ledger activity */}
                                <div style={{
                                  background: 'var(--bg-well)',
                                  padding: '0.55rem 0.7rem',
                                  borderRadius: '12px',
                                  border: '1px solid var(--border-color)',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '0.32rem',
                                }}>
                                  <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                    This Month&apos;s Split Activity
                                  </span>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.05rem 0' }}>
                                    <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>You Paid (Shared)</span>
                                    <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-primary)' }}>+{cSign}{Math.round(entry.youPaid).toLocaleString()}</span>
                                  </div>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.05rem 0' }}>
                                    <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>Your Split Share</span>
                                    <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-secondary)' }}>-{cSign}{Math.round(entry.yourShare).toLocaleString()}</span>
                                  </div>
                                  {(entry.settlementsPaid > 0 || entry.settlementsReceived > 0) && (
                                    <div style={{ borderTop: '1px solid var(--fold-divider)', marginTop: '0.15rem', paddingTop: '0.25rem', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                                      {entry.settlementsPaid > 0 && (
                                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.05rem 0' }}>
                                          <span style={{ fontSize: '0.74rem', color: 'var(--semantic-positive)' }}>Settlement Sent (you paid partner)</span>
                                          <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--semantic-positive)' }}>+{cSign}{Math.round(entry.settlementsPaid).toLocaleString()}</span>
                                        </div>
                                      )}
                                      {entry.settlementsReceived > 0 && (
                                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.05rem 0' }}>
                                          <span style={{ fontSize: '0.74rem', color: 'var(--semantic-negative)' }}>Settlement Received (partner paid you)</span>
                                          <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--semantic-negative)' }}>-{cSign}{Math.round(entry.settlementsReceived).toLocaleString()}</span>
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </div>

                                {/* Net Movement */}
                                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.1rem 0', alignItems: 'center' }}>
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.05rem' }}>
                                    <span style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-primary)' }}>Net Movement This Month</span>
                                    <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>
                                      {entry.monthNet > 0.5
                                        ? 'Overpaid your share'
                                        : entry.monthNet < -0.5
                                          ? 'Underpaid your share'
                                          : 'Settled balance changes'}
                                    </span>
                                  </div>
                                  <FoldAmount
                                    value={Math.round(Math.abs(entry.monthNet))}
                                    sign={monthNetSign}
                                    overridePrecision={0}
                                    fontSize="0.86rem"
                                    color={entry.monthNet > 0.5 ? 'var(--semantic-positive)' : entry.monthNet < -0.5 ? 'var(--semantic-negative)' : 'var(--text-primary)'}
                                  />
                                </div>

                                {/* Closing Running Balance */}
                                <div style={{
                                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                  paddingTop: '0.55rem', marginTop: '0.1rem',
                                  borderTop: '1px solid var(--fold-divider)',
                                }}>
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.08rem' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                      <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)' }}>Closing Balance</span>
                                      <span
                                        className="fold-tag-pill"
                                        style={{
                                          fontSize: '0.56rem',
                                          padding: '0.08rem 0.42rem',
                                          color: isPositive ? 'var(--semantic-positive)' : isNegative ? 'var(--semantic-negative)' : 'var(--text-secondary)',
                                          background: isPositive ? 'var(--semantic-positive-bg)' : isNegative ? 'var(--semantic-negative-bg)' : 'var(--bg-well)',
                                          borderColor: isPositive ? 'var(--semantic-positive-border)' : isNegative ? 'var(--semantic-negative-border)' : 'var(--border-color)',
                                        }}
                                      >
                                        {isPositive ? 'Owed' : isNegative ? 'You owe' : 'Settled'}
                                      </span>
                                    </div>
                                    <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)' }}>Carry Forward + This Month&apos;s Net</span>
                                  </div>
                                  <FoldAmount
                                    value={Math.round(Math.abs(entry.runningBalance))}
                                    sign={balSign}
                                    overridePrecision={0}
                                    fontSize="0.96rem"
                                    color={isPositive ? 'var(--semantic-positive)' : isNegative ? 'var(--semantic-negative)' : 'var(--text-primary)'}
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })
                    ) : (
                      <div className="fold-inner-card" style={{ padding: '2rem 1rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                        No history for this year
                      </div>
                    )}
                  </div>
                </div>
              </>
            );
          })()}

          {/* Final Outstanding Balance */}
          <div className="fold-well" style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
            <div className="fold-inner-card" style={{ padding: '0.9rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.12rem' }}>
                <span style={{ fontSize: '0.64rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>
                  Outstanding Balance
                </span>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                  {Math.abs(allTimeBalances.totalOwed) < 1 ? 'Fully settled' : allTimeBalances.totalOwed > 0 ? `${partnerName} owes you` : `You owe ${partnerName}`}
                </span>
              </div>
              <FoldAmount
                value={Math.round(Math.abs(allTimeBalances.totalOwed))}
                sign=""
                overridePrecision={0}
                fontSize="1.35rem"
                color={allTimeBalances.totalOwed > 0 ? 'var(--semantic-positive)' : allTimeBalances.totalOwed < 0 ? 'var(--semantic-negative)' : 'var(--text-primary)'}
              />
            </div>

            {/* Record Settlement Button */}
            {Math.abs(allTimeBalances.totalOwed) >= 1 && (
              <button
                type="button"
                onClick={handleSettleUp}
                className="fold-pill-navy"
                style={{
                  width: '100%', padding: '0.72rem 1rem', fontSize: '0.82rem',
                  justifyContent: 'center', gap: '0.45rem'
                }}
              >
                <ArrowRightLeft size={14} />
                Record Settlement
              </button>
            )}
          </div>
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
              <h2 style={{ fontSize: '1.55rem', fontFamily: 'var(--font-title)', fontWeight: 800, letterSpacing: '-0.02em', margin: 0 }}>Summary</h2>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginLeft: onBack ? '2.5rem' : '0' }}>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>Shared & personal accounts</p>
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
                    background: showSearchModal ? 'var(--accent-glow)' : 'var(--bg-card)',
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
                    background: hasAdvancedFilters ? 'var(--primary-glow)' : 'var(--bg-card)',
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
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  background: 'var(--bg-well)',
                  padding: '0.32rem 0.55rem',
                  borderRadius: '9999px',
                  border: '1px solid var(--border-color)'
                }}
              >
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  disabled={uniqueMonths.indexOf(selectedMonth) === uniqueMonths.length - 1}
                  style={{ background: 'none', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', padding: '0.15rem', display: 'flex', alignItems: 'center', opacity: uniqueMonths.indexOf(selectedMonth) === uniqueMonths.length - 1 ? 0.3 : 1 }}
                  aria-label="Previous month"
                >
                  <ChevronLeft size={14} />
                </button>
                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-primary)', minWidth: '62px', textAlign: 'center' }}>
                  {formatMonth(selectedMonth).split(' ')[0]} &apos;{formatMonth(selectedMonth).split(' ')[1].substring(2)}
                </span>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  disabled={uniqueMonths.indexOf(selectedMonth) === 0}
                  style={{ background: 'none', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', padding: '0.15rem', display: 'flex', alignItems: 'center', opacity: uniqueMonths.indexOf(selectedMonth) === 0 ? 0.3 : 1 }}
                  aria-label="Next month"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            )}

            {activeMode === 'yearly' && (
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  background: 'var(--bg-well)',
                  padding: '0.32rem 0.55rem',
                  borderRadius: '9999px',
                  border: '1px solid var(--border-color)'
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
                  style={{ background: 'none', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', padding: '0.15rem', display: 'flex', alignItems: 'center', opacity: uniqueYears.indexOf(selectedYear) === uniqueYears.length - 1 ? 0.3 : 1 }}
                  aria-label="Previous year"
                >
                  <ChevronLeft size={14} />
                </button>
                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-primary)', minWidth: '54px', textAlign: 'center' }}>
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
                  style={{ background: 'none', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', padding: '0.15rem', display: 'flex', alignItems: 'center', opacity: uniqueYears.indexOf(selectedYear) === 0 ? 0.3 : 1 }}
                  aria-label="Next year"
                >
                  <ChevronRight size={14} />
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
                  {/* Card 1: Spending Summary (Fold Well) */}
                  <div
                    className="fold-well"
                    onClick={() => {
                      setShowSpendingDetail(true);
                      setSpendingDetailType('monthly');
                    }}
                    style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', cursor: 'pointer' }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.15rem 0.35rem 0 0.35rem' }}>
                      <span style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.05em' }}>
                        {hasActiveFilters ? 'Spent (Filtered)' : 'Spent This Month'}
                      </span>
                      <span className="fold-tag-pill" style={{ background: 'var(--bg-card)', color: 'var(--text-primary)' }}>
                        <span>Details</span>
                        <ChevronRight size={11} />
                      </span>
                    </div>

                    {(() => {
                      const filteredMonthlyShared = filteredExpenses
                        .filter(e => !e.isSettlement && e.visibility === 'shared')
                        .reduce((sum, e) => sum + e.amount, 0);

                      const filteredMonthlyPersonal = filteredExpenses
                        .filter(e => !e.isSettlement && (e.visibility === 'private' || e.visibility === 'gift') && e.paidBy === currentUser)
                        .reduce((sum, e) => sum + e.amount, 0);

                      return (
                        <div className="fold-inner-card" style={{ padding: '0.95rem 1rem' }}>
                          {isSolo ? (
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.2rem' }}>
                              <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 600 }}>Total Spent</span>
                              <FoldAmount value={Math.round(filteredMonthlyShared + filteredMonthlyPersonal)} sign="" overridePrecision={0} fontSize="1.8rem" />
                            </div>
                          ) : (
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.2rem', paddingRight: '0.75rem' }}>
                                <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 600 }}>Total Shared</span>
                                <FoldAmount value={Math.round(filteredMonthlyShared)} sign="" overridePrecision={0} fontSize="1.55rem" />
                              </div>
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.2rem', paddingLeft: '0.75rem', borderLeft: '1px solid var(--fold-divider)' }}>
                                <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 600 }}>Your Personal</span>
                                <FoldAmount value={Math.round(filteredMonthlyPersonal)} sign="" overridePrecision={0} fontSize="1.55rem" />
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>

                  {/* Card 2: Settlement Card (hidden when filtering personal only) */}
                  {!isSolo && !(selectedOwnerships.length === 1 && selectedOwnerships[0] === 'mine') && (() => {
                    const totalOwed = allTimeBalances.totalOwed;
                    const isSettled = Math.abs(totalOwed) < 1;
                    const youAreOwed = totalOwed > 0;
                    const currentUserName = currentUser === 'A' ? household.nameA : household.nameB;

                    const monthShiftMeta = selectedMonth !== 'all' ? (() => {
                      const monthBal = getActiveBalances(selectedMonth, false);
                      const monthNetA = (monthBal.paid.A - monthBal.shares.A) + (monthBal.settlements.A - monthBal.settlements.B);
                      const monthNet = currentUser === 'A' ? monthNetA : -monthNetA;
                      const monthNameStr = new Date(selectedMonth + '-01T00:00:00').toLocaleDateString('en-US', { month: 'short' });
                      return { monthNet, monthNameStr };
                    })() : null;

                    return (
                      <div
                        className="fold-well clickable"
                        onClick={() => setShowSettlementLedger(true)}
                        style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.15rem 0.35rem 0 0.35rem' }}>
                          <span style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.05em' }}>
                            Outstanding Balance
                          </span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem', fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                            History <ChevronRight size={13} />
                          </span>
                        </div>

                        <div className="fold-inner-card" style={{ padding: '0.95rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', flex: 1, minWidth: 0 }}>
                              <span style={{ fontSize: '0.84rem', color: isSettled ? 'var(--semantic-positive)' : 'var(--text-secondary)', fontWeight: 600 }}>
                                {isSettled
                                  ? 'All settled between you'
                                  : youAreOwed
                                    ? `${partnerName} owes ${currentUserName}`
                                    : `${currentUserName} owes ${partnerName}`}
                              </span>
                              {isSettled ? (
                                <span style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--semantic-positive)', fontFamily: 'var(--font-title)', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', marginTop: '0.1rem' }}>
                                  <CheckCircle2 size={18} /> Balanced
                                </span>
                              ) : (
                                <div style={{ marginTop: '0.1rem' }}>
                                  <FoldAmount
                                    value={Math.round(Math.abs(totalOwed))}
                                    sign=""
                                    overridePrecision={0}
                                    fontSize="1.75rem"
                                    color="var(--text-primary)"
                                  />
                                </div>
                              )}
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                              <div style={{
                                width: '32px',
                                height: '32px',
                                borderRadius: '50%',
                                background: 'var(--fold-navy-btn)',
                                color: '#ffffff',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontWeight: 700,
                                fontSize: '0.76rem',
                                border: '2px solid var(--bg-card)'
                              }}>
                                {household.nameA ? household.nameA[0] : 'A'}
                              </div>
                              <div style={{
                                width: '32px',
                                height: '32px',
                                borderRadius: '50%',
                                background: 'var(--bg-well)',
                                color: 'var(--text-primary)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontWeight: 700,
                                fontSize: '0.76rem',
                                border: '2px solid var(--bg-card)',
                                marginLeft: '-9px',
                                position: 'relative',
                                zIndex: 1
                              }}>
                                {household.nameB ? household.nameB[0] : 'B'}
                              </div>
                            </div>
                          </div>

                          {monthShiftMeta && (
                            <div>
                              <span
                                className="fold-tag-pill"
                                style={{
                                  color: monthShiftMeta.monthNet > 0 ? 'var(--semantic-positive)' : monthShiftMeta.monthNet < 0 ? 'var(--semantic-negative)' : 'var(--text-secondary)',
                                  background: monthShiftMeta.monthNet > 0 ? 'var(--semantic-positive-bg)' : monthShiftMeta.monthNet < 0 ? 'var(--semantic-negative-bg)' : 'var(--bg-well)',
                                  borderColor: monthShiftMeta.monthNet > 0 ? 'var(--semantic-positive-border)' : monthShiftMeta.monthNet < 0 ? 'var(--semantic-negative-border)' : 'var(--border-color)',
                                }}
                              >
                                {monthShiftMeta.monthNet > 0
                                  ? `+${cSign}${Math.round(monthShiftMeta.monthNet).toLocaleString()} net shift in ${monthShiftMeta.monthNameStr}`
                                  : monthShiftMeta.monthNet < 0
                                    ? `-${cSign}${Math.round(Math.abs(monthShiftMeta.monthNet)).toLocaleString()} net shift in ${monthShiftMeta.monthNameStr}`
                                    : `${cSign}0 net shift in ${monthShiftMeta.monthNameStr}`}
                              </span>
                            </div>
                          )}

                          {!isSettled && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSettleUp();
                              }}
                              className="fold-pill-navy"
                              style={{
                                width: '100%',
                                padding: '0.62rem 0.9rem',
                                fontSize: '0.78rem',
                                justifyContent: 'center',
                                gap: '0.4rem',
                              }}
                            >
                              <ArrowRightLeft size={14} />
                              Settle Up
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Upcoming Bills Accordion Banner (Fold Well) */}
                  {upcomingCount > 0 && (
                    <div className="fold-well" style={{ padding: '0.45rem' }}>
                      <div className="fold-inner-card" style={{ overflow: 'hidden' }}>
                        {/* Collapsed banner */}
                        <button
                          type="button"
                          onClick={() => setExpandedUpcomingBills(!expandedUpcomingBills)}
                          style={{
                            width: '100%',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            padding: '0.72rem 0.85rem',
                            background: 'none',
                            border: 'none',
                            color: 'var(--text-primary)',
                            cursor: 'pointer'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0 }}>
                            <div className="fold-icon-squircle" style={{ width: '32px', height: '32px' }}>
                              <Zap size={14} style={{ color: 'var(--text-primary)' }} />
                            </div>
                            <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.45rem', flexWrap: 'wrap' }}>
                              <span style={{ fontSize: '0.82rem', fontWeight: 700 }}>
                                {upcomingCount} upcoming bill{upcomingCount > 1 ? 's' : ''}
                              </span>
                              <FoldAmount
                                value={Math.round(upcomingBills.reduce((s, b) => s + b.amount, 0))}
                                sign=""
                                overridePrecision={0}
                                fontSize="0.82rem"
                                color="var(--text-secondary)"
                              />
                            </div>
                          </div>
                          <ChevronRight size={14} style={{
                            color: 'var(--text-muted)',
                            transform: expandedUpcomingBills ? 'rotate(90deg)' : 'rotate(0deg)',
                            transition: 'transform 0.2s ease'
                          }} />
                        </button>

                        {/* Expanded bill rows */}
                        {expandedUpcomingBills && (
                          <div style={{ padding: '0 0.85rem 0.7rem 0.85rem', display: 'flex', flexDirection: 'column', gap: '0.2rem', borderTop: '1px solid var(--fold-divider)' }}>
                            {(() => {
                              const showMoreAccordionBtn = upcomingBills.length > 2;
                              const displayedAccordionBills = showMoreAccordionBtn && !showAllUpcomingAccordionBills
                                ? upcomingBills.slice(0, 2)
                                : upcomingBills;
                              return (
                                <>
                                  {displayedAccordionBills.map((re, index) => {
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
                                          padding: '0.6rem 0',
                                          gap: '0.5rem',
                                          borderBottom: index === displayedAccordionBills.length - 1 ? 'none' : '1px solid var(--fold-divider)',
                                          cursor: 'pointer'
                                        }}
                                      >
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flex: 1, minWidth: 0 }}>
                                          <div className="fold-icon-squircle" style={{ width: '34px', height: '34px' }}>
                                            <CategoryIcon icon={getCategoryIcon(re.category)} size={16} color="var(--text-primary)" />
                                          </div>
                                          <div style={{ minWidth: 0 }}>
                                            <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{re.title}</div>
                                            <div style={{ fontSize: '0.62rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.25rem', flexWrap: 'wrap' }}>
                                              <span>Day {re.dueDateDay}</span>
                                              <span>•</span>
                                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.15rem' }}>
                                                {re.type === 'Subscription' ? <CreditCard size={10} /> : <Receipt size={10} />}
                                                {re.type === 'Subscription' ? 'Sub' : 'Bill'}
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
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                                          <FoldAmount value={Math.round(re.amount)} sign="" overridePrecision={0} fontSize="0.86rem" color="var(--text-primary)" />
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
                                            className="fold-pill-slate"
                                            style={{ padding: '0.26rem 0.55rem', fontSize: '0.64rem' }}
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
                                            className="fold-pill-navy"
                                            style={{ padding: '0.26rem 0.6rem', fontSize: '0.64rem' }}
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
                                      className="fold-pill-slate"
                                      style={{
                                        width: '100%',
                                        padding: '0.45rem',
                                        fontSize: '0.7rem',
                                        marginTop: '0.25rem',
                                        justifyContent: 'center',
                                        gap: '0.25rem'
                                      }}
                                    >
                                      {showAllUpcomingAccordionBills ? (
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
                                </>
                              );
                            })()}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}
              {/* Grouped Transaction List */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {dateKeys.length === 0 ? (
                  <div className="fold-well" style={{ padding: '0.5rem' }}>
                    <div className="fold-inner-card" style={{ padding: '3rem 1.5rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                      No transactions found matching the filters.
                    </div>
                  </div>
                ) : (
                  dateKeys.map((dateKey) => {
                    const dayTotal = groupedExpenses[dateKey]
                      .filter(e => !e.isSettlement)
                      .reduce((sum, e) => sum + e.amount, 0);

                    return (
                      <div key={dateKey} style={{ display: 'flex', flexDirection: 'column' }}>
                        <div className="date-section-header" style={{ marginBottom: '0.45rem' }}>
                          <span>{formatDateGroupHeader(dateKey)}</span>
                          {dayTotal > 0 && (
                            <span className="day-total tabular">-{cSign}{dayTotal.toLocaleString()}</span>
                          )}
                        </div>
                        <div className="fold-well" style={{ padding: '0.4rem', marginBottom: '0.5rem' }}>
                          <div className="fold-inner-card" style={{ overflow: 'hidden' }}>
                            {groupedExpenses[dateKey].map((expense, rowIdx) => {
                              const isSettlement = expense.isSettlement;
                              const cardEmoji = getCategoryIcon(expense.category);
                              const isLastRow = rowIdx === groupedExpenses[dateKey].length - 1;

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
                                    padding: '0.8rem 0.9rem',
                                    gap: '0.8rem',
                                    cursor: 'pointer',
                                    background: selectedExpenseIds.includes(expense.id) ? 'var(--accent-light)' : 'transparent',
                                    borderBottom: isLastRow ? 'none' : '1px solid var(--fold-divider)',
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
                                    {/* Fold-style neutral monochrome icon squircle */}
                                    <div
                                      className="fold-icon-squircle"
                                      style={{
                                        width: '40px',
                                        height: '40px',
                                      }}
                                    >
                                      {isSettlement ? <ArrowRightLeft size={18} strokeWidth={1.7} /> : <CategoryIcon icon={cardEmoji} size={18} color="var(--text-primary)" />}
                                    </div>

                                    {/* Title and simplified details row */}
                                    <div style={{ minWidth: 0, flex: 1 }}>
                                      <h4 style={{
                                        fontSize: '0.96rem',
                                        fontWeight: 600,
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
                                          <span
                                            className="fold-tag-pill"
                                            title={expense.recurringType === 'Subscription' ? 'Paid via active subscription' : 'Paid via recurring bill'}
                                            style={{ flexShrink: 0 }}
                                          >
                                            {expense.recurringType === 'Subscription' ? 'Sub' : 'Bill'}
                                          </span>
                                        )}
                                      </h4>

                                      <div style={{ marginTop: '0.28rem' }}>
                                        {isSettlement ? (
                                          <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>{expense.paidBy === currentUser ? `You paid ${partnerName}` : `${partnerName} paid you`}</div>
                                        ) : (
                                          renderExpensePills(expense)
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
                                          background: 'var(--bg-well)',
                                          border: '1px solid var(--border-color)',
                                          color: 'var(--text-secondary)',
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
                                          display: 'flex',
                                          alignItems: 'center',
                                          justifyContent: 'flex-end',
                                        }}
                                      >
                                        <FoldAmount
                                          value={expense.amount}
                                          sign={isSettlement ? (expense.paidBy === currentUser ? '-' : '+') : '-'}
                                          fontSize="1.2rem"
                                          color={isSettlement
                                            ? (expense.paidBy === currentUser ? 'var(--text-primary)' : 'var(--primary)')
                                            : 'var(--text-primary)'}
                                        />
                                      </div>
                                      {(() => {
                                        const { hasSplit, userShare, userOriginalShare } = getUserShareDetails(expense);
                                        if (!hasSplit) return null;
                                        return (
                                          <div style={{
                                            fontSize: '0.72rem',
                                            color: 'var(--text-secondary)',
                                            fontFamily: 'var(--font-sans)',
                                            fontVariantNumeric: 'tabular-nums',
                                            fontWeight: 500,
                                            marginTop: '0.12rem',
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
                        </div>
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
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
              {/* Fold Range & Year Controls (replacing 5M/12M tabs) */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', gap: '0.5rem' }}>
                <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
                  <div className="segment-tabs" style={{ width: 'auto', padding: '0.16rem' }}>
                    <button
                      type="button"
                      className={`segment-tab ${trendRangeMode === 'monthly' ? 'active' : ''}`}
                      onClick={() => {
                        setTrendRangeMode('monthly');
                        setSelectedTrendIndex(null);
                      }}
                      style={{ padding: '0.28rem 0.7rem', fontSize: '0.72rem' }}
                    >
                      Monthly
                    </button>
                    <button
                      type="button"
                      className={`segment-tab ${trendRangeMode === 'yearly' ? 'active' : ''}`}
                      onClick={() => {
                        setTrendRangeMode('yearly');
                        setSelectedTrendIndex(null);
                      }}
                      style={{ padding: '0.28rem 0.7rem', fontSize: '0.72rem' }}
                    >
                      Yearly
                    </button>
                  </div>

                  {trendRangeMode === 'monthly' && (
                    <div style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.15rem',
                      background: 'var(--bg-well)',
                      border: '1px solid var(--border-color)',
                      borderRadius: 'var(--radius-full)',
                      padding: '0.16rem 0.3rem',
                    }}>
                      <button
                        type="button"
                        onClick={() => {
                          const nextY = String(parseInt(selectedYear, 10) - 1);
                          setSelectedYear(nextY);
                          setSelectedTrendIndex(null);
                        }}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--text-secondary)',
                          cursor: 'pointer',
                          padding: '0.15rem',
                          display: 'flex',
                          alignItems: 'center'
                        }}
                        title="Previous year"
                      >
                        <ChevronLeft size={13} />
                      </button>
                      <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-primary)', padding: '0 0.15rem' }}>
                        {selectedYear}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const nextY = String(parseInt(selectedYear, 10) + 1);
                          if (parseInt(nextY, 10) <= parseInt(todayYear, 10) + 1) {
                            setSelectedYear(nextY);
                            setSelectedTrendIndex(null);
                          }
                        }}
                        disabled={parseInt(selectedYear, 10) >= parseInt(todayYear, 10)}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--text-secondary)',
                          cursor: parseInt(selectedYear, 10) >= parseInt(todayYear, 10) ? 'default' : 'pointer',
                          opacity: parseInt(selectedYear, 10) >= parseInt(todayYear, 10) ? 0.35 : 1,
                          padding: '0.15rem',
                          display: 'flex',
                          alignItems: 'center'
                        }}
                        title="Next year"
                      >
                        <ChevronRight size={13} />
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setShowGraphConfigSheet(true)}
                  style={{
                    background: 'var(--bg-well)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '10px',
                    color: 'var(--text-primary)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '0.35rem 0.45rem'
                  }}
                  title="Graph Options"
                  aria-label="Graph Options"
                >
                  <Settings size={15} />
                </button>
              </div>

              {/* Fold Horizontally Scrollable Cash Flow Graph Card */}
              {(() => {
                const activeIdx =
                  selectedTrendIndex !== null && selectedTrendIndex >= 0 && selectedTrendIndex < points.length
                    ? selectedTrendIndex
                    : defaultTrendIdx;
                const activePoint = points[activeIdx];
                const activeTitle = activePoint
                  ? activePoint.month.includes('-')
                    ? (() => {
                      const [ay, am] = activePoint.month.split('-');
                      return new Date(parseInt(ay, 10), parseInt(am, 10) - 1, 1).toLocaleDateString('en-US', {
                        month: 'long',
                        year: 'numeric',
                      });
                    })()
                    : `Year ${activePoint.month}`
                  : '';
                const hGridYs = [18, 40, 62, 84, 104];

                const activeSeries = [
                  ...(showSavedPlot ? [{ key: 'saved', pts: savedLinePts, getY: (p: typeof points[number]) => p.ySaved, color: '#16a34a' }] : []),
                  ...(showSharePlot ? [{ key: 'share', pts: shareLinePts, getY: (p: typeof points[number]) => p.yShare, color: '#2e8cff' }] : []),
                  ...(showOutgoingPlot ? [{ key: 'outflow', pts: outflowLinePts, getY: (p: typeof points[number]) => p.yOutflow, color: '#ef5350' }] : []),
                ];
                const trayColCount = (showSavedPlot ? 1 : 0) + (showSharePlot ? 1 : 0) + (showOutgoingPlot ? 1 : 0);

                return (
                  <div className="fold-well" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.15rem 0.35rem 0 0.35rem' }}>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                        Cash Flow Graph
                      </span>
                      <span style={{ fontSize: '0.68rem', color: 'var(--text-primary)', fontWeight: 700 }}>
                        {activeTitle}
                      </span>
                    </div>

                    <div className="fold-inner-card" style={{ padding: '0.9rem 0.65rem 0.65rem 0.65rem', display: 'flex', flexDirection: 'column', gap: '0' }}>
                      {/* Stationary Fold Tab-Ear Tray above the fixed center crosshair */}
                      {activePoint && (
                        <div
                          className="fold-tray"
                          style={{
                            gridTemplateColumns: `repeat(${Math.max(1, trayColCount)}, 1fr)`,
                            marginBottom: '0.15rem',
                            marginInline: '0.2rem'
                          }}
                        >
                          {showSavedPlot && (
                            <div className="fold-ear-col">
                              <span className="fold-ear-tab" style={{ background: '#7ae597', color: '#0b4a1e' }}>Saved</span>
                              <div className="fold-ear-body" style={{ background: '#13b145' }}>
                                +{cSign}{Math.round(activePoint.saved).toLocaleString()}
                              </div>
                            </div>
                          )}
                          {showSharePlot && (
                            <div className="fold-ear-col">
                              <span className="fold-ear-tab" style={{ background: '#7bb9ff', color: '#0b3366' }}>Your Share</span>
                              <div className="fold-ear-body" style={{ background: '#2c8aff' }}>
                                {cSign}{Math.round(activePoint.yourShare).toLocaleString()}
                              </div>
                            </div>
                          )}
                          {showOutgoingPlot && (
                            <div className="fold-ear-col">
                              <span className="fold-ear-tab" style={{ background: '#d9b5b0', color: '#4e1c17' }}>
                                {mergeOutgoingAndSaved ? 'Outgoing + Saved' : 'Outgoing'}
                              </span>
                              <div className="fold-ear-body" style={{ background: '#f05243' }}>
                                -{cSign}{Math.round(activePoint.val).toLocaleString()}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Interactive Horizontally Scrollable Chart Viewport with Fixed Center Crosshair */}
                      <div style={{ position: 'relative', width: '100%', height: '134px', overflow: 'hidden' }}>
                        {/* Fixed Full-Width Horizontal Gridlines */}
                        <svg
                          width="100%"
                          height="134"
                          style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 0 }}
                        >
                          {hGridYs.map((gy) => (
                            <line
                              key={`hg-${gy}`}
                              x1="0"
                              y1={gy}
                              x2="100%"
                              y2={gy}
                              stroke="var(--fold-divider)"
                              strokeWidth="1"
                            />
                          ))}
                        </svg>

                        {/* Horizontally Scrollable Timeline + Snap Columns */}
                        <div
                          ref={trendScrollRef}
                          onScroll={handleTrendScroll}
                          onPointerDown={(e) => {
                            if (e.pointerType !== 'mouse') return;
                            const el = trendScrollRef.current;
                            if (!el) return;
                            dragScrollRef.current = {
                              active: true,
                              startX: e.clientX,
                              startScrollLeft: el.scrollLeft,
                              moved: false,
                            };
                          }}
                          onPointerMove={(e) => {
                            if (!dragScrollRef.current.active || e.pointerType !== 'mouse') return;
                            const el = trendScrollRef.current;
                            if (!el) return;
                            const dx = e.clientX - dragScrollRef.current.startX;
                            if (Math.abs(dx) > 4) dragScrollRef.current.moved = true;
                            el.scrollLeft = dragScrollRef.current.startScrollLeft - dx;
                          }}
                          onPointerUp={() => {
                            dragScrollRef.current.active = false;
                          }}
                          onPointerCancel={() => {
                            dragScrollRef.current.active = false;
                          }}
                          className="no-scrollbar"
                          style={{
                            position: 'relative',
                            width: '100%',
                            height: '134px',
                            overflowX: 'auto',
                            overflowY: 'hidden',
                            scrollSnapType: 'x mandatory',
                            WebkitOverflowScrolling: 'touch',
                            touchAction: 'pan-x',
                            userSelect: 'none',
                            cursor: 'grab',
                            zIndex: 1
                          }}
                        >
                          <div
                            style={{
                              position: 'relative',
                              width: `${totalTrendTrackWidth}px`,
                              height: '134px',
                              display: 'flex',
                              alignItems: 'stretch',
                              paddingLeft: `${Math.max(0, halfTrendViewport - TREND_COL_WIDTH / 2)}px`,
                              paddingRight: `${Math.max(0, halfTrendViewport - TREND_COL_WIDTH / 2)}px`,
                              boxSizing: 'border-box'
                            }}
                          >
                            {/* Snap columns + tap-to-center hit areas */}
                            {points.map((p, idx) => (
                              <div
                                key={`snap-${p.month}`}
                                onClick={() => {
                                  if (dragScrollRef.current.moved) return;
                                  scrollToTrendIndex(idx);
                                }}
                                style={{
                                  width: `${TREND_COL_WIDTH}px`,
                                  height: '134px',
                                  flexShrink: 0,
                                  scrollSnapAlign: 'center',
                                  cursor: 'pointer'
                                }}
                              />
                            ))}

                            {/* Foreground SVG: Vertical Gridlines, Polylines, Hollow/Filled Dots, Month Labels */}
                            <svg
                              width={totalTrendTrackWidth}
                              height={134}
                              style={{
                                position: 'absolute',
                                top: 0,
                                left: 0,
                                pointerEvents: 'none',
                                overflow: 'visible'
                              }}
                            >
                              {/* Vertical gridlines */}
                              {points.map((p) => (
                                <line
                                  key={`vg-${p.month}`}
                                  x1={p.x}
                                  y1="8"
                                  x2={p.x}
                                  y2="108"
                                  stroke="var(--fold-divider)"
                                  strokeWidth="1"
                                />
                              ))}

                              {/* Multi-series 3px polylines & nodes */}
                              {activeSeries.map((series) => (
                                <g key={series.key}>
                                  <polyline
                                    fill="none"
                                    stroke={series.color}
                                    strokeWidth="2.8"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    points={series.pts}
                                  />
                                  {points.map((p, idx) => {
                                    const isActive = idx === activeIdx;
                                    const cy = series.getY(p);
                                    return (
                                      <circle
                                        key={`${series.key}-${p.month}`}
                                        cx={p.x}
                                        cy={cy}
                                        r={isActive ? 4.6 : 3.8}
                                        fill={isActive ? series.color : 'var(--bg-card)'}
                                        stroke={series.color}
                                        strokeWidth="2.6"
                                      />
                                    );
                                  })}
                                </g>
                              ))}

                              {/* Month / Year Labels */}
                              {points.map((p, idx) => {
                                const isActive = idx === activeIdx;
                                return (
                                  <text
                                    key={`lbl-${p.month}`}
                                    x={p.x}
                                    y="124"
                                    textAnchor="middle"
                                    fontSize="11"
                                    fill={isActive ? 'var(--text-primary)' : 'var(--text-muted)'}
                                    fontWeight={isActive ? '800' : '500'}
                                  >
                                    {formatMonthLabel(p.month)}
                                  </text>
                                );
                              })}
                            </svg>
                          </div>
                        </div>

                        {/* Stationary Center Vertical Crosshair Line + Knob */}
                        <svg
                          width="14"
                          height="112"
                          viewBox="0 0 14 112"
                          style={{
                            position: 'absolute',
                            left: '50%',
                            top: 0,
                            transform: 'translateX(-50%)',
                            pointerEvents: 'none',
                            zIndex: 3,
                            overflow: 'visible'
                          }}
                        >
                          <line
                            x1="7"
                            y1="6"
                            x2="7"
                            y2="108"
                            stroke="var(--text-muted)"
                            strokeWidth="1.6"
                          />
                          <circle
                            cx="7"
                            cy="6"
                            r="4.2"
                            fill="var(--text-muted)"
                            stroke="var(--bg-card)"
                            strokeWidth="1.8"
                          />
                        </svg>
                      </div>

                      <span style={{
                        fontSize: '0.64rem',
                        color: 'var(--text-muted)',
                        textAlign: 'center',
                        marginTop: '0.2rem',
                        fontWeight: 500
                      }}>
                        {trendRangeMode === 'monthly'
                          ? 'Swipe left or right to scrub through months'
                          : 'Swipe left or right to scrub through years'}
                      </span>
                    </div>
                  </div>
                );
              })()}

              {/* Past Month / Year Listing (Fold Well) */}
              <div className="fold-well" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <div style={{ padding: '0.15rem 0.35rem 0 0.35rem' }}>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    {trendRangeMode === 'monthly' ? `Monthly Summary (${selectedYear})` : 'Yearly Summary History'}
                  </span>
                </div>
                <div className="fold-inner-card" style={{ padding: '0.15rem 0.9rem', display: 'flex', flexDirection: 'column' }}>
                  {[...chartData]
                    .filter(d => trendRangeMode === 'yearly' || d.month <= todayMonthStr || d.outflow > 0 || d.saved > 0)
                    .reverse()
                    .map((d, idx, arr) => {
                      const isMonth = d.month.includes('-');
                      const displayTitle = isMonth
                        ? (() => {
                          const [year, month] = d.month.split('-');
                          const monthDate = new Date(parseInt(year, 10), parseInt(month, 10) - 1, 1);
                          return monthDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
                        })()
                        : `Year ${d.month}`;
                      const isLast = idx === arr.length - 1;

                      return (
                        <div
                          key={d.month}
                          onClick={() => {
                            if (isMonth) {
                              setSelectedMonth(d.month);
                              setActiveMode('current');
                            } else {
                              setSelectedYear(d.month);
                              setTrendRangeMode('monthly');
                            }
                          }}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            padding: '0.82rem 0',
                            borderBottom: isLast ? 'none' : '1px solid var(--fold-divider)',
                            cursor: 'pointer'
                          }}
                        >
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.12rem' }}>
                            <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                              {displayTitle}
                            </span>
                            <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                              {isMonth ? 'Tap to view month breakdown' : 'Tap to inspect monthly breakdown'}
                            </span>
                          </div>
                          <FoldAmount value={Math.round(d.outflow)} sign="" overridePrecision={0} fontSize="0.96rem" />
                        </div>
                      );
                    })}
                </div>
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

            const yearlyChartData = yearlyCategories.map(({ category, amount }) => ({
              category: getCategoryName(category),
              amount,
              percentage: yearlyOutflows > 0 ? (amount / yearlyOutflows) * 100 : 0,
              color: getCategoryColor(category),
              emoji: getCategoryIcon(category),
            }));

            return (
              <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
                {/* Annual Summary Well */}
                <div
                  className="fold-well"
                  onClick={() => {
                    setShowSpendingDetail(true);
                    setSpendingDetailType('yearly');
                  }}
                  style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', cursor: 'pointer' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.15rem 0.35rem 0 0.35rem' }}>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      Annual Outflows ({selectedYear})
                    </span>
                    <span className="fold-tag-pill" style={{ background: 'var(--bg-card)', color: 'var(--text-primary)' }}>
                      <span>{yearlyOutflowsCount} txs</span>
                      <ChevronRight size={11} />
                    </span>
                  </div>

                  <div className="fold-inner-card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                    <FoldAmount value={Math.round(yearlyOutflows)} sign="" overridePrecision={0} fontSize="1.9rem" />

                    {!isSolo && (
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', borderTop: '1px solid var(--fold-divider)', paddingTop: '0.75rem' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.15rem', paddingRight: '0.75rem' }}>
                          <span style={{ fontSize: '0.64rem', color: 'var(--text-muted)', fontWeight: 600 }}>{household.nameA} Paid</span>
                          <FoldAmount value={Math.round(yearlyPaidByA)} sign="" overridePrecision={0} fontSize="1.02rem" />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.15rem', paddingLeft: '0.75rem', borderLeft: '1px solid var(--fold-divider)' }}>
                          <span style={{ fontSize: '0.64rem', color: 'var(--text-muted)', fontWeight: 600 }}>{household.nameB} Paid</span>
                          <FoldAmount value={Math.round(yearlyPaidByB)} sign="" overridePrecision={0} fontSize="1.02rem" />
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Yearly Category Breakdown (Reusing Fold Allocation Tray & Squircles) */}
                <div className="fold-well" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.15rem 0.35rem 0 0.35rem' }}>
                    <h4 style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 700, margin: 0 }}>
                      Category Breakdown
                    </h4>
                    <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                      % of annual spend
                    </span>
                  </div>

                  <div className="fold-inner-card" style={{ padding: '0.95rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                    {yearlyChartData.length === 0 ? (
                      <div style={{ padding: '1.5rem 1rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                        No transaction data available for this year.
                      </div>
                    ) : (
                      <>
                        <CategorySegmentedBar
                          data={yearlyChartData}
                          totalAmount={yearlyOutflows}
                          cSign={cSign}
                        />
                        <div className="fold-hairline" />
                        <CategoryProgressList
                          data={yearlyChartData}
                          cSign={cSign}
                        />
                      </>
                    )}
                  </div>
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
                    className="fold-pill-slate"
                    style={{ padding: '0.5rem 0.95rem', fontSize: '0.75rem' }}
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
                      className="fold-pill-slate"
                      style={{ padding: '0.5rem 0.95rem', fontSize: '0.75rem', background: 'none' }}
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
                      className="fold-pill-navy"
                      style={{ padding: '0.5rem 1.2rem', fontSize: '0.75rem' }}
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
                  className="fold-pill-slate"
                  style={{ padding: '0.35rem 0.85rem', fontSize: '0.72rem', cursor: 'pointer' }}
                >
                  Close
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
                                  opacity: isClosed && !isActive ? 0.6 : 1,
                                  fontStyle: isClosed ? 'italic' : 'normal',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.32rem'
                                }}
                              >
                                <CategoryIcon icon={b.icon} size={13} />
                                <span>{b.name}</span>
                                {isClosed && <Archive size={11} style={{ opacity: 0.7 }} />}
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
                                gap: '0.28rem'
                              }}
                            >
                              <Archive size={12} />
                              <span>{showArchivedSpacesInFilter ? 'Hide Closed' : 'Show Closed'}</span>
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
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.32rem' }}
                          >
                            <CategoryIcon icon={acc.icon} size={13} />
                            <span>{acc.name}</span>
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
                  className="fold-pill-slate"
                  style={{ flex: 1, padding: '0.68rem', fontSize: '0.78rem', justifyContent: 'center' }}
                >
                  Reset Filters
                </button>

                <button
                  type="button"
                  onClick={() => setShowFilterSheet(false)}
                  className="fold-pill-navy"
                  style={{ flex: 1.5, padding: '0.68rem', fontSize: '0.78rem', justifyContent: 'center' }}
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

              {/* Input Row (Fold Figma Search Container) */}
              <div style={{ display: 'flex', gap: '0.65rem', width: '100%', alignItems: 'center' }}>
                <div className="fold-search-box" style={{ flex: 1, height: '46px' }}>
                  <Search size={18} color="var(--text-muted)" style={{ flexShrink: 0 }} />
                  <input
                    ref={searchInputRef}
                    type="text"
                    placeholder="Search transactions"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    style={{
                      flex: 1,
                      border: 'none',
                      background: 'transparent',
                      fontSize: '0.95rem',
                      fontWeight: 500,
                      width: '100%',
                      outline: 'none',
                      color: 'var(--text-primary)',
                      minWidth: 0
                    }}
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      aria-label="Clear search"
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        display: 'flex',
                        alignItems: 'center',
                        color: 'var(--text-muted)',
                        cursor: 'pointer'
                      }}
                    >
                      <X size={16} />
                    </button>
                  )}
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
                          const cardEmoji = getCategoryIcon(expense.category);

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
                                {/* Fold-style neutral monochrome icon squircle */}
                                <div className="fold-icon-squircle" style={{ width: '40px', height: '40px' }}>
                                  {isSettlement ? (
                                    <ArrowRightLeft size={18} strokeWidth={1.7} />
                                  ) : (
                                    <CategoryIcon icon={cardEmoji} size={18} color="var(--text-primary)" />
                                  )}
                                </div>

                                <div style={{ minWidth: 0, flex: 1 }}>
                                  <h4 style={{
                                    fontSize: '0.96rem',
                                    fontWeight: 600,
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
                                      <span
                                        className="fold-tag-pill"
                                        title={expense.recurringType === 'Subscription' ? 'Paid via active subscription' : 'Paid via recurring bill'}
                                        style={{ flexShrink: 0 }}
                                      >
                                        {expense.recurringType === 'Subscription' ? 'Sub' : 'Bill'}
                                      </span>
                                    )}
                                  </h4>
                                  <div style={{ marginTop: '0.28rem' }}>
                                    {isSettlement ? (
                                      <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>{expense.paidBy === currentUser ? `You paid ${partnerName}` : `${partnerName} paid you`}</div>
                                    ) : (
                                      renderExpensePills(expense)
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
                                      fontSize: '1.18rem',
                                      fontWeight: 800,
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
                                        fontSize: '0.72rem',
                                        color: 'var(--text-secondary)',
                                        fontFamily: 'var(--font-mono)',
                                        fontWeight: 500,
                                        marginTop: '0.12rem',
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
                  className="fold-pill-slate"
                  style={{ padding: '0.35rem 0.85rem', fontSize: '0.72rem', cursor: 'pointer' }}
                >
                  Close
                </button>
              </div>

              <form onSubmit={handleSaveSettlement} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                {/* Hero balance summary (Fold Well) */}
                <div className="fold-well" style={{ padding: '0.35rem' }}>
                  <div className="fold-inner-card" style={{ padding: '0.85rem 1rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.2rem' }}>
                    <span style={{ fontSize: '0.64rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 700 }}>
                      Outstanding Balance
                    </span>
                    <FoldAmount value={Math.round(Math.abs(allTimeBalances.totalOwed))} sign="" overridePrecision={0} fontSize="1.65rem" color="var(--accent)" />
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                      {allTimeBalances.totalOwed < 0
                        ? `You owe ${partnerName}`
                        : `${partnerName} owes you`}
                    </span>
                  </div>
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
                    {(['A', 'B'] as const).map((payerKey) => {
                      const active = settlePayer === payerKey;
                      const label = payerKey === 'A' ? household.nameA : household.nameB;
                      return (
                        <button
                          key={payerKey}
                          type="button"
                          onClick={() => setSettlePayer(payerKey)}
                          style={{
                            flex: 1,
                            padding: '0.42rem 0.75rem',
                            borderRadius: '20px',
                            border: active ? '1.5px solid var(--accent)' : '1px solid var(--border-color)',
                            background: active ? 'var(--accent-light)' : 'var(--bg-card)',
                            color: active ? 'var(--accent)' : 'var(--text-secondary)',
                            fontSize: '0.75rem',
                            fontWeight: active ? 700 : 500,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.3rem',
                            transition: 'all 0.16s ease'
                          }}
                        >
                          {active && <Check size={12} />}
                          <span>{label}</span>
                        </button>
                      );
                    })}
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
                  className="fold-pill-navy"
                  style={{
                    width: '100%',
                    padding: '0.7rem 1rem',
                    fontSize: '0.8rem',
                    marginTop: '0.4rem',
                    justifyContent: 'center',
                    gap: '0.4rem'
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
                  className="fold-well"
                  style={{
                    width: 'calc(100% - 2.2rem)',
                    maxWidth: '440px',
                    boxShadow: 'var(--shadow-lg)',
                    pointerEvents: 'auto',
                    animation: 'slideUp 0.25s cubic-bezier(0.16, 1, 0.3, 1)'
                  }}
                >
                  <div
                    className="fold-inner-card"
                    style={{
                      padding: '0.8rem 1rem',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '0.75rem',
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                      <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                        {selectedExpenseIds.length} Selected
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                        <span>Sum:</span>
                        <FoldAmount value={Math.round(selectedExpensesSum)} sign="" overridePrecision={0} fontSize="0.82rem" color="var(--text-primary)" />
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '0.45rem' }}>
                      <button
                        type="button"
                        onClick={() => {
                          setIsSelectionMode(false);
                          setSelectedExpenseIds([]);
                        }}
                        className="fold-pill-slate"
                        style={{ padding: '0.45rem 0.85rem', fontSize: '0.72rem' }}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleBulkDelete}
                        disabled={selectedExpenseIds.length === 0}
                        className="fold-pill-navy"
                        style={{
                          padding: '0.45rem 0.9rem',
                          fontSize: '0.72rem',
                          background: 'var(--semantic-negative)',
                          color: '#ffffff',
                          opacity: selectedExpenseIds.length === 0 ? 0.5 : 1,
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Fold Split-Detail Sheet (matching Fold split-transaction-light.png) */}
            {detailExpenseId && (() => {
              const detailIndex = filteredExpenses.findIndex(e => e.id === detailExpenseId);
              const detailExpense = detailIndex >= 0 ? filteredExpenses[detailIndex] : expenses.find(e => e.id === detailExpenseId);
              if (!detailExpense) return null;

              const detailCatName = getCategoryName(detailExpense.category);
              const detailCatIcon = getCategoryIcon(detailExpense.category);
              const detailBucket = buckets.find(b => b.id === detailExpense.bucketId);
              const detailAccount = detailExpense.accountId ? accounts.find(a => a.id === detailExpense.accountId) : null;
              const detailPayerName = detailExpense.paidBy === currentUser ? 'You' : partnerName;
              const { hasSplit, userShare } = getUserShareDetails(detailExpense);
              const hasPrev = detailIndex > 0;
              const hasNext = detailIndex >= 0 && detailIndex < filteredExpenses.length - 1;

              return (
                <>
                  <div
                    className="bottom-sheet-backdrop show"
                    onClick={() => setDetailExpenseId(null)}
                    style={{ zIndex: 120 }}
                  />
                  <div
                    className="bottom-sheet-panel show"
                    style={{ padding: '1rem 1.15rem 1.75rem 1.15rem', zIndex: 121 }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="bottom-sheet-grab" />

                    {/* Top Nav Row: Back + Prev/Next */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
                      <button
                        type="button"
                        onClick={() => setDetailExpenseId(null)}
                        style={{ background: 'none', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 700, fontSize: '0.82rem', padding: '0.2rem' }}
                      >
                        <ArrowLeft size={18} />
                        <span>Close</span>
                      </button>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <button
                          type="button"
                          disabled={!hasPrev}
                          onClick={() => hasPrev && setDetailExpenseId(filteredExpenses[detailIndex - 1].id)}
                          style={{ background: 'var(--bg-well)', border: '1px solid var(--border-color)', borderRadius: '10px', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-primary)', opacity: hasPrev ? 1 : 0.35, cursor: hasPrev ? 'pointer' : 'default' }}
                          aria-label="Previous transaction"
                        >
                          <ChevronLeft size={16} />
                        </button>
                        <button
                          type="button"
                          disabled={!hasNext}
                          onClick={() => hasNext && setDetailExpenseId(filteredExpenses[detailIndex + 1].id)}
                          style={{ background: 'var(--bg-well)', border: '1px solid var(--border-color)', borderRadius: '10px', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-primary)', opacity: hasNext ? 1 : 0.35, cursor: hasNext ? 'pointer' : 'default' }}
                          aria-label="Next transaction"
                        >
                          <ChevronRight size={16} />
                        </button>
                      </div>
                    </div>

                    {/* Fold Split Card */}
                    <div className="fold-well" style={{ marginBottom: '0.9rem' }}>
                      <div className="fold-inner-card" style={{ overflow: 'hidden' }}>
                        <div style={{ padding: '1.35rem 1rem 1.15rem 1rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.55rem' }}>
                          <FoldAmount
                            value={detailExpense.amount}
                            sign={detailExpense.isSettlement
                              ? (detailExpense.paidBy === currentUser ? '-' : '+')
                              : '-'}
                            fontSize="2.15rem"
                            color="var(--text-primary)"
                          />
                          <div className="fold-tag-pill" style={{ padding: '0.3rem 0.75rem', fontSize: '0.72rem' }}>
                            <CategoryIcon icon={detailCatIcon} size={13} color="var(--text-secondary)" />
                            <span>{detailExpense.isSettlement ? 'Settlement' : detailCatName}</span>
                          </div>
                          <div style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)', marginTop: '0.05rem' }}>
                            {detailExpense.title}
                          </div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap', justifyContent: 'center' }}>
                            <span>{formatDate(detailExpense.date)}</span>
                            {detailBucket && (
                              <>
                                <span>·</span>
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.22rem' }}>
                                  <CategoryIcon icon={detailBucket.icon || '📂'} size={11} color="var(--text-muted)" />
                                  <span>{detailBucket.name}</span>
                                </span>
                              </>
                            )}
                            {detailAccount && (
                              <>
                                <span>·</span>
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.22rem' }}>
                                  <CategoryIcon icon={detailAccount.icon || '💳'} size={11} color="var(--text-muted)" />
                                  <span>{detailAccount.name}</span>
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        {/* 2-Column Hairline-Divided Footer */}
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', borderTop: '1px solid var(--fold-divider)' }}>
                          <div style={{ padding: '0.75rem 0.95rem', borderRight: '1px solid var(--fold-divider)' }}>
                            <div style={{ fontSize: '0.6rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)' }}>Paid By</div>
                            <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)', marginTop: '0.1rem' }}>{detailPayerName}</div>
                          </div>
                          <div style={{ padding: '0.75rem 0.95rem' }}>
                            <div style={{ fontSize: '0.6rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)' }}>Split</div>
                            <div className="tabular" style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)', marginTop: '0.1rem' }}>
                              {detailExpense.isSettlement
                                ? 'Direct Settlement'
                                : hasSplit
                                  ? `${getSplitLabel(detailExpense)} · ${formatMoney(userShare)}`
                                  : getSplitLabel(detailExpense)}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {detailExpense.notes && (
                      <div style={{ padding: '0.65rem 0.85rem', borderRadius: '14px', background: 'var(--bg-well)', border: '1px solid var(--border-color)', fontSize: '0.76rem', color: 'var(--text-secondary)', marginBottom: '0.85rem' }}>
                        {detailExpense.notes}
                      </div>
                    )}

                    {/* Actions */}
                    <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
                      <button
                        type="button"
                        className="fold-pill-navy"
                        style={{ flex: 1, justifyContent: 'center', padding: '0.7rem 1rem', fontSize: '0.8rem' }}
                        onClick={() => {
                          const id = detailExpense.id;
                          setDetailExpenseId(null);
                          onEditExpense(id);
                        }}
                      >
                        <Edit2 size={14} />
                        <span>Edit Expense</span>
                      </button>

                      {detailExpense.receipt && (
                        <button
                          type="button"
                          className="fold-pill-slate"
                          style={{ padding: '0.7rem 0.9rem', fontSize: '0.8rem' }}
                          onClick={() => {
                            setPreviewReceiptUrl(detailExpense.receipt || null);
                            setPreviewReceiptTitle(detailExpense.title);
                          }}
                        >
                          <Paperclip size={14} />
                          <span>Receipt</span>
                        </button>
                      )}

                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ padding: '0.7rem 0.9rem', borderRadius: '9999px', color: 'var(--semantic-negative)', borderColor: 'var(--semantic-negative-border)', background: 'var(--semantic-negative-bg)' }}
                        onClick={async () => {
                          const ok = await showConfirm(
                            'Delete Transaction?',
                            `Remove "${detailExpense.title}" (${formatMoney(detailExpense.amount)})?`,
                            'Delete',
                            'Cancel',
                            true
                          );
                          if (ok) {
                            deleteExpense(detailExpense.id);
                            setDetailExpenseId(null);
                          }
                        }}
                        aria-label="Delete transaction"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </>
              );
            })()}
            {/* Fold Cash Flow Graph Config Sheet (matching Fold second screenshot) */}
            <div
              className={`bottom-sheet-backdrop ${showGraphConfigSheet ? 'show' : ''}`}
              onClick={() => setShowGraphConfigSheet(false)}
              style={{ zIndex: 130 }}
            />
            <div
              className={`bottom-sheet-panel ${showGraphConfigSheet ? 'show' : ''}`}
              style={{ padding: '0.85rem 1.15rem 2rem 1.15rem', zIndex: 131 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bottom-sheet-grab" />
              {showGraphConfigSheet && (() => {
                const activeVarCount =
                  (showSavedSeries && !mergeOutgoingAndSaved ? 1 : 0) +
                  (!isSolo && showShareSeries ? 1 : 0) +
                  (showOutgoingSeries || mergeOutgoingAndSaved ? 1 : 0);

                const renderFoldSwitch = (checked: boolean, onToggle: () => void, disabled = false) => (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={checked}
                    disabled={disabled}
                    onClick={onToggle}
                    style={{
                      width: '48px',
                      height: '28px',
                      borderRadius: '9999px',
                      background: checked ? 'var(--fold-navy-btn)' : 'var(--fold-tray-bg)',
                      border: 'none',
                      padding: '3px',
                      cursor: disabled ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: checked ? 'flex-end' : 'flex-start',
                      transition: 'background-color 0.2s ease',
                      opacity: disabled ? 0.55 : 1,
                      flexShrink: 0
                    }}
                  >
                    <span style={{
                      width: '22px',
                      height: '22px',
                      borderRadius: '50%',
                      background: '#ffffff',
                      boxShadow: '0 1px 3px rgba(0, 0, 0, 0.2)',
                      display: 'block'
                    }} />
                  </button>
                );

                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1.05rem', marginTop: '0.25rem' }}>
                    {/* Header */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, fontFamily: 'var(--font-title)', color: 'var(--text-primary)' }}>
                        Graph Options
                      </h3>
                      <button
                        type="button"
                        onClick={() => setShowGraphConfigSheet(false)}
                        className="fold-pill-slate"
                        style={{ padding: '0.35rem 0.85rem', fontSize: '0.74rem', fontWeight: 700 }}
                      >
                        Done
                      </button>
                    </div>

                    {/* Range & For year Card */}
                    <div className="fold-well" style={{ padding: '0.35rem' }}>
                      <div className="fold-inner-card" style={{ padding: 0, overflow: 'hidden' }}>
                        {/* Range row */}
                        <div style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '0.75rem 0.9rem'
                        }}>
                          <span style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                            Range
                          </span>
                          <div style={{ display: 'flex', gap: '0.4rem' }}>
                            {(['monthly', 'yearly'] as const).map((mode) => {
                              const active = trendRangeMode === mode;
                              return (
                                <button
                                  key={mode}
                                  type="button"
                                  onClick={() => {
                                    setTrendRangeMode(mode);
                                    setSelectedTrendIndex(null);
                                  }}
                                  style={{
                                    padding: '0.4rem 0.85rem',
                                    borderRadius: '10px',
                                    border: 'none',
                                    background: active ? 'var(--fold-navy-btn)' : 'var(--fold-slate-btn)',
                                    color: active ? 'var(--fold-navy-btn-text)' : 'var(--text-primary)',
                                    fontSize: '0.8rem',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    transition: 'all 0.16s ease'
                                  }}
                                >
                                  {mode === 'monthly' ? 'Monthly' : 'Yearly'}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* For year row */}
                        {trendRangeMode === 'monthly' && (
                          <div style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            padding: '0.75rem 0.9rem',
                            borderTop: '1px solid var(--fold-divider)'
                          }}>
                            <span style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                              For year
                            </span>
                            <div style={{
                              position: 'relative',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              background: 'var(--fold-slate-btn)',
                              color: 'var(--text-primary)',
                              padding: '0.4rem 0.78rem',
                              borderRadius: '10px',
                              fontSize: '0.82rem',
                              fontWeight: 700
                            }}>
                              <select
                                value={selectedYear}
                                onChange={(e) => {
                                  setSelectedYear(e.target.value);
                                  setSelectedTrendIndex(null);
                                }}
                                style={{ position: 'absolute', inset: 0, opacity: 0, width: '100%', height: '100%', cursor: 'pointer' }}
                                aria-label="Select year"
                              >
                                {[...availableTrendYears].reverse().map(yr => (
                                  <option key={yr} value={yr}>{yr}</option>
                                ))}
                              </select>
                              <span className="tabular">{selectedYear}</span>
                              <ChevronDown size={13} />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Variables Section */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                      <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)', paddingLeft: '0.2rem' }}>
                        Variables
                      </span>
                      <div className="fold-well" style={{ padding: '0.35rem' }}>
                        <div className="fold-inner-card" style={{ padding: 0, overflow: 'hidden' }}>
                          {/* Saved */}
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              padding: '0.78rem 0.9rem',
                              opacity: mergeOutgoingAndSaved ? 0.5 : 1
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                              <span style={{ width: '9px', height: '9px', borderRadius: '50%', background: '#13b145', display: 'inline-block' }} />
                              <span style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                                Saved
                              </span>
                              {mergeOutgoingAndSaved && (
                                <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>(Merged)</span>
                              )}
                            </div>
                            {renderFoldSwitch(
                              showSavedSeries && !mergeOutgoingAndSaved,
                              () => {
                                if (mergeOutgoingAndSaved) {
                                  setMergeOutgoingAndSaved(false);
                                  setShowSavedSeries(true);
                                  return;
                                }
                                if (showSavedSeries && activeVarCount <= 1) return;
                                setShowSavedSeries(!showSavedSeries);
                              }
                            )}
                          </div>

                          {/* Outgoing */}
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              padding: '0.78rem 0.9rem',
                              borderTop: '1px solid var(--fold-divider)'
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                              <span style={{ width: '9px', height: '9px', borderRadius: '50%', background: '#f05243', display: 'inline-block' }} />
                              <span style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                                {mergeOutgoingAndSaved ? 'Outgoing + Saved' : 'Outgoing'}
                              </span>
                            </div>
                            {renderFoldSwitch(
                              showOutgoingSeries || mergeOutgoingAndSaved,
                              () => {
                                if (mergeOutgoingAndSaved) return;
                                if (showOutgoingSeries && activeVarCount <= 1) return;
                                setShowOutgoingSeries(!showOutgoingSeries);
                              },
                              mergeOutgoingAndSaved
                            )}
                          </div>

                          {/* Your Share (couples mode only) */}
                          {!isSolo && (
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                padding: '0.78rem 0.9rem',
                                borderTop: '1px solid var(--fold-divider)'
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                                <span style={{ width: '9px', height: '9px', borderRadius: '50%', background: '#2c8aff', display: 'inline-block' }} />
                                <span style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                                  Your Share
                                </span>
                              </div>
                              {renderFoldSwitch(
                                showShareSeries,
                                () => {
                                  if (showShareSeries && activeVarCount <= 1) return;
                                  setShowShareSeries(!showShareSeries);
                                }
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                      <p style={{ margin: '0.1rem 0.25rem 0 0.25rem', fontSize: '0.74rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
                        {isSolo
                          ? 'Savings goal contributions are counted toward Saved.'
                          : 'Savings goal contributions count toward Saved, and your split portion counts toward Your Share.'}
                      </p>
                    </div>

                    {/* Merge Outgoing & Saved Card */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                      <div className="fold-well" style={{ padding: '0.35rem' }}>
                        <div className="fold-inner-card" style={{ padding: '0.78rem 0.9rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                            Merge outgoing &amp; saved
                          </span>
                          {renderFoldSwitch(mergeOutgoingAndSaved, () => {
                            const next = !mergeOutgoingAndSaved;
                            setMergeOutgoingAndSaved(next);
                            if (next) setShowOutgoingSeries(true);
                          })}
                        </div>
                      </div>
                      <p style={{ margin: '0.05rem 0.25rem 0 0.25rem', fontSize: '0.74rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
                        Combine and see Saved and Outgoing graphs as a single curve.
                      </p>
                    </div>
                  </div>
                );
              })()}
            </div>
          </>,
          shellElement
        )
      ) : null}

    </div>
  );
};
