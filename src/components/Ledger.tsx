import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useApp, CategoryIcon, resolveItemIcon, resolveAccountIcon, isBrandIconKey } from '../context/AppContext';
import { getCurrencySymbol, UI_TERMINOLOGY } from '../constants/appConfig';
import { Search, ArrowRightLeft, Calendar, Filter, FileText, X, ChevronLeft, ArrowLeft, Info, ChevronRight, Receipt, CreditCard, ChevronUp, ChevronDown, User, CheckCircle2, Zap, Archive, Check, PieChart, Layers, Users, LayoutGrid, Folder, Scale, Trash2 } from 'lucide-react';
import { CategorySegmentedBar } from './CategorySegmentedBar';
import { CategoryProgressList } from './CategoryProgressList';
import { ReceiptPreviewModal } from './ReceiptPreviewModal';
import { FoldAmount } from './FoldAmount';
import { FoldSwitch } from './FoldSwitch';
import { FoldWidget } from './FoldWidget';
import { FoldPickerSheet, type FoldPickerItem } from './FoldPickerSheet';
import { TransactionDetailSheet } from './TransactionDetailSheet';
import { formatNumberString, handleNumberInputChange } from '../utils/numberHelpers';
import { getLocalDateString, isRecurringDueInMonth, isRecurringPaidForMonth } from '../utils/dateHelpers';
import { triggerNativeHaptic, IOS_HAPTIC_SWITCH_ID, prepareHapticSelection, isHapticEnabled } from '../utils/nativeHaptics';
import { useSwipeToDismiss } from '../utils/useSwipeToDismiss';
import { getExpenseUserShareDetails } from '../utils/expenseSplitHelpers';
import { buildFrequencyMap, sortByFrequency } from '../utils/pickerHelpers';
import type { OwnershipType } from '../types';


interface LedgerProps {
  onEditExpense: (id: string) => void;
  onLogUpcomingPrefilled: (data: any) => void;
  onBack?: () => void;
  onOpenSettings?: () => void;
  selectedMonth?: string;
  onSelectMonth?: (month: string) => void;
  initialShowSettlementLedger?: boolean;
  initialShowSpendingDetail?: boolean;
  initialMode?: 'current' | 'trends';
}

export const Ledger: React.FC<LedgerProps> = ({
  onEditExpense,
  onLogUpcomingPrefilled,
  onBack,
  onOpenSettings: _onOpenSettings,
  selectedMonth: propSelectedMonth,
  onSelectMonth: propOnSelectMonth,
  initialShowSettlementLedger,
  initialShowSpendingDetail,
  initialMode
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
    bulkEditExpenses,
    bulkDeleteExpenses,
    formatMoney,
    formatDate,
    showAlert,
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

  // Multi-select & Bulk Actions States
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedExpenseIds, setSelectedExpenseIds] = useState<string[]>([]);
  const [bulkActionMode, setBulkActionMode] = useState<'category' | 'space' | 'split' | null>(null);
  const [bulkOwnership, setBulkOwnership] = useState<OwnershipType>('ours');
  const [bulkSplitMethod, setBulkSplitMethod] = useState<'equal' | 'income' | 'none'>(() => {
    if (household.incomeA === 0 || household.incomeB === 0) return 'equal';
    return household.mode === 'income-based' ? 'income' : 'equal';
  });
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
        setDetailExpenseId(expenseId);
      }
    } else {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const exitSelectionMode = () => {
    setBulkActionMode(null);
    setIsSelectionMode(false);
    setSelectedExpenseIds([]);
  };

  const selectedExpensesList = expenses.filter(e => selectedExpenseIds.includes(e.id));
  const editableSelectedExpenses = selectedExpensesList.filter(e => !e.isSettlement);

  const ensureEditableSelection = async () => {
    if (selectedExpenseIds.length === 0) return null;
    if (editableSelectedExpenses.length === 0) {
      triggerNativeHaptic('warning', isHapticEnabled());
      await showAlert(
        'Settlements Excluded',
        'Category, Space, and Split cannot be modified on settlement transactions.'
      );
      return null;
    }
    return editableSelectedExpenses;
  };

  const handleBulkDelete = async () => {
    if (selectedExpenseIds.length === 0) return;
    triggerNativeHaptic('medium', isHapticEnabled());
    const confirmMessage = `Are you sure you want to permanently delete these ${selectedExpenseIds.length} transactions? This will recalculate your shared balances.`;
    const confirm = await showConfirm(
      'Delete Transactions',
      confirmMessage,
      'Delete All',
      'Cancel',
      true
    );
    if (confirm) {
      await bulkDeleteExpenses(selectedExpenseIds);
      triggerNativeHaptic('success', isHapticEnabled());
      exitSelectionMode();
    }
  };

  const handleBulkCategorySelect = async (categoryId: string) => {
    const targets = await ensureEditableSelection();
    if (!targets) {
      setBulkActionMode(null);
      return;
    }
    const catName = categories.find(c => c.id === categoryId)?.name || 'Category';
    await bulkEditExpenses(
      targets.map(e => ({ id: e.id, changes: { category: categoryId } })),
      `Bulk set category "${catName}" on ${targets.length} transaction${targets.length === 1 ? '' : 's'}`
    );
    triggerNativeHaptic('success', isHapticEnabled());
    exitSelectionMode();
  };

  const handleBulkSpaceSelect = async (targetBucketId: string) => {
    const targets = await ensureEditableSelection();
    if (!targets) {
      setBulkActionMode(null);
      return;
    }
    const targetBucket = buckets.find(b => b.id === targetBucketId);
    const isPersonalTarget = targetBucket?.type === 'personal';

    const updates = targets.map(e => {
      if (isPersonalTarget) {
        return {
          id: e.id,
          changes: {
            bucketId: targetBucketId,
            ownership: 'mine' as const,
            visibility: 'private' as const,
            splitMethod: 'exact' as const,
            paidBy: currentUser,
            splitDetails: {
              A: currentUser === 'A' ? e.amount : 0,
              B: currentUser === 'B' ? e.amount : 0,
            },
          },
        };
      }
      return { id: e.id, changes: { bucketId: targetBucketId } };
    });

    await bulkEditExpenses(
      updates,
      `Bulk moved ${targets.length} transaction${targets.length === 1 ? '' : 's'} to "${targetBucket?.name || UI_TERMINOLOGY.bucket}"`
    );
    triggerNativeHaptic('success', isHapticEnabled());
    exitSelectionMode();
  };

  const handleApplyBulkSplit = async () => {
    const targets = await ensureEditableSelection();
    if (!targets) {
      setBulkActionMode(null);
      return;
    }

    const totalIncome = (household.incomeA || 0) + (household.incomeB || 0);
    const ratioA = totalIncome > 0 ? (household.incomeA || 0) / totalIncome : 0.5;
    const ratioB = totalIncome > 0 ? (household.incomeB || 0) / totalIncome : 0.5;
    const fallbackSharedBucketId =
      buckets.find(b => b.type !== 'personal' && b.status === 'active')?.id || 'b-1';

    const updates = targets.map(e => {
      if (bulkOwnership === 'mine' || bulkOwnership === 'partner') {
        const nextVisibility = bulkOwnership === 'mine' ? 'private' : 'gift';
        return {
          id: e.id,
          changes: {
            ownership: bulkOwnership,
            visibility: nextVisibility as 'private' | 'gift',
            splitMethod: 'exact' as const,
            paidBy: currentUser,
            splitDetails: {
              A: currentUser === 'A' ? e.amount : 0,
              B: currentUser === 'B' ? e.amount : 0,
            },
          },
        };
      }

      const expBucket = buckets.find(b => b.id === e.bucketId);
      const needsSharedBucket = !expBucket || expBucket.type === 'personal';
      const splitDetails =
        bulkSplitMethod === 'equal'
          ? { A: e.amount * 0.5, B: e.amount * 0.5 }
          : bulkSplitMethod === 'income'
            ? { A: e.amount * ratioA, B: e.amount * ratioB }
            : {
                A: e.paidBy === 'A' ? e.amount : 0,
                B: e.paidBy === 'B' ? e.amount : 0,
              };

      return {
        id: e.id,
        changes: {
          ownership: 'ours' as const,
          visibility: 'shared' as const,
          splitMethod: bulkSplitMethod,
          splitDetails,
          ...(needsSharedBucket ? { bucketId: fallbackSharedBucketId } : {}),
        },
      };
    });

    const summaryLabel =
      bulkOwnership === 'mine'
        ? 'Type: Mine'
        : bulkOwnership === 'partner'
          ? 'Type: Gift'
          : `Split: ${bulkSplitMethod === 'equal' ? '50/50' : bulkSplitMethod === 'income' ? 'Income' : 'No Split'}`;

    await bulkEditExpenses(
      updates,
      `Bulk updated ${summaryLabel} on ${targets.length} transaction${targets.length === 1 ? '' : 's'}`
    );
    triggerNativeHaptic('success', isHapticEnabled());
    exitSelectionMode();
  };

  const selectedExpensesSum = selectedExpensesList.reduce((sum, e) => sum + e.amount, 0);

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

  const computeBalanceFromList = (list: typeof expenses) => {
    let paidA = 0;
    let paidB = 0;
    let shareA = 0;
    let shareB = 0;
    let settlementsA = 0;
    let settlementsB = 0;
    let totalSharedExpenses = 0;
    let totalPersonalExpenses = 0;

    list.forEach((expense) => {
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

  const getActiveBalances = (
    monthOrYear?: string,
    useFilters: boolean = false
  ) => {
    const cats = useFilters ? selectedCategories : ['All'];
    const bucketsList = useFilters ? selectedBucketIds : [];

    const filteredList = expenses.filter((expense) => {
      if (monthOrYear) {
        if (monthOrYear.length === 4) {
          if (!expense.date || expense.date.substring(0, 4) !== monthOrYear) {
            return false;
          }
        } else {
          if (!expense.date || expense.date.substring(0, 7) !== monthOrYear) {
            return false;
          }
        }
      }
      if (useFilters && !isAllTime) {
        if (monthOrYear && monthOrYear.length === 4) {
          // Bypass month-specific date bounds for yearly overview
        } else {
          if (expense.date < startDate || expense.date > endDate) return false;
        }
      }
      if (bucketsList.length > 0) {
        if (!expense.bucketId || !bucketsList.includes(expense.bucketId)) return false;
      }
      if (!cats.includes('All')) {
        if (!cats.includes(expense.category)) return false;
      }
      if (useFilters && !selectedOwnerships.includes('all')) {
        if (!selectedOwnerships.includes(expense.ownership)) return false;
      }
      if (useFilters && !selectedPaidBys.includes('all')) {
        if (!selectedPaidBys.includes(expense.paidBy)) return false;
      }
      return true;
    });

    return computeBalanceFromList(filteredList);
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
  const [settleDate, setSettleDate] = useState<string>(() => getLocalDateString());
  const [settleNotes, setSettleNotes] = useState<string>('Ledger balance settlement');
  const [showSpendingDetail, setShowSpendingDetail] = useState<boolean>(!!initialShowSpendingDetail);

  useEffect(() => {
    if (initialShowSpendingDetail) {
      setShowSpendingDetail(true);
    }
  }, [initialShowSpendingDetail]);
  const [spendingDetailType, setSpendingDetailType] = useState<'monthly' | 'yearly'>('monthly');
  const [detailTab, setDetailTab] = useState<'all' | 'shared' | 'personal'>('all');
  const [expandedDetailCategoryId, setExpandedDetailCategoryId] = useState<string | null>(null);
  const [expandedUpcomingBills, setExpandedUpcomingBills] = useState<boolean>(false);
  const [expandedLedgerMonths, setExpandedLedgerMonths] = useState<Set<string>>(new Set());
  const [previewReceiptUrl, setPreviewReceiptUrl] = useState<string | null>(null);
  const [previewReceiptTitle, setPreviewReceiptTitle] = useState<string>('');
  const [selectedLedgerYear, setSelectedLedgerYear] = useState<string>('');

  // Redesigned Switcher and Trends states (Transactions | Trends -> Monthly / Yearly)
  const [activeMode, setActiveMode] = useState<'current' | 'trends'>(initialMode || 'current');

  useEffect(() => {
    if (initialMode) {
      setActiveMode(initialMode);
    }
  }, [initialMode]);

  useEffect(() => {
    if (activeMode === 'trends') {
      setIsSelectionMode(false);
      setSelectedExpenseIds([]);
    }
  }, [activeMode]);
  const [trendRangeMode, setTrendRangeMode] = useState<'monthly' | 'yearly'>('monthly');
  const [showGraphConfigSheet, setShowGraphConfigSheet] = useState<boolean>(false);
  const graphConfigSwipe = useSwipeToDismiss({
    isOpen: showGraphConfigSheet,
    onClose: () => setShowGraphConfigSheet(false),
  });
  const [showSavedSeries, setShowSavedSeries] = useState<boolean>(true);
  const [showShareSeries, setShowShareSeries] = useState<boolean>(true);
  const [showOutgoingSeries, setShowOutgoingSeries] = useState<boolean>(true);
  const [mergeOutgoingAndSaved, setMergeOutgoingAndSaved] = useState<boolean>(false);
  const [selectedTrendIndex, setSelectedTrendIndex] = useState<number | null>(null);
  const TREND_COL_WIDTH = 60;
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
  const [selectedYear, setSelectedYear] = useState<string>(() => {
    const latestYear = expenses.reduce((latest, e) => {
      return e.date && e.date.substring(0, 4) > latest ? e.date.substring(0, 4) : latest;
    }, '2026');
    return latestYear;
  });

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
  const getUserShareDetails = (expense: any) =>
    getExpenseUserShareDetails(expense, household, currentUser, isSolo);

  const handleSettleUpOpen = async () => {
    const amountOwed = Math.round(Math.abs(allTimeBalances.totalOwed));
    if (amountOwed <= 0) {
      await showAlert('Already Settled', 'You are already settled!');
      return;
    }
    const debtor = allTimeBalances.totalOwed < 0 ? currentUser : (currentUser === 'A' ? 'B' : 'A');
    setSettlePayer(debtor);
    setSettleAmount(formatNumberString(amountOwed.toString()));
    setSettleDate(getLocalDateString());
    setSettleNotes(`Ledger balance settlement on ${new Date().toLocaleDateString()}`);
    setShowSettleUpForm(true);
  };

  const handleSaveSettlement = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = parseFloat(settleAmount.replace(/,/g, '').trim());
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      await showAlert('Invalid Amount', 'Please enter a valid positive number for the settlement amount.');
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
    const isYearlyMode = (activeMode === 'trends' && trendRangeMode === 'yearly') || (showSpendingDetail && spendingDetailType === 'yearly');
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
  const tagCounts: Record<string, number> = {};
  visibleExpenses.forEach(e => {
    (e.tags || []).forEach(t => {
      if (t) tagCounts[t] = (tagCounts[t] || 0) + 1;
    });
  });
  const uniqueTags = Object.keys(tagCounts).sort((a, b) => (tagCounts[b] - tagCounts[a]) || a.localeCompare(b));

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

  // Timezone-safe date formatting helpers
  const formatDateGroupHeader = (dateStr: string) => {
    const [year, month, day] = dateStr.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    return date.toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long' });
  };

  const formatDateCapsule = (dateStr: string) => {
    return formatDate(dateStr);
  };

  const defaultMonthRange = getMonthRange(selectedMonth);
  const isCustomDateRange = !isAllTime && (startDate !== defaultMonthRange.start || endDate !== defaultMonthRange.end);
  const isNonMonthRange = isAllTime || isCustomDateRange;

  // --- RENDER METHODS ---

  const hasAdvancedFilters =
    !selectedCategories.includes('All') ||
    selectedBucketIds.length > 0 ||
    !selectedOwnerships.includes('all') ||
    !selectedPaidBys.includes('all') ||
    selectedTags.length > 0 ||
    selectedAccountIds.length > 0;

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
    if (selectedMonth && selectedMonth !== 'all' && !isRecurringDueInMonth(re, selectedMonth, expenses)) return false;
    if (re.skippedMonths?.includes(selectedMonth)) return false;
    return !isRecurringPaidForMonth(re, rangeExpenses, '');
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
  const toY = (val: number) => 24 + 210 * (1 - Math.max(0, val) / maxSeriesVal);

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
    if (activeMode !== 'trends') return;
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
    if (activeMode !== 'trends') return;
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
    el.scrollTo({ left: clamped * TREND_COL_WIDTH, behavior: 'smooth' });
  };

  const shellElement = isMounted ? (document.querySelector('.mobile-shell') || document.body) : null;

  // Settlement Ledger: compute month-by-month data (with Household vs. Spaces/Trips attribution)
  const settlementLedgerData = (() => {
    if (!showSettlementLedger) return [];

    // Get all unique months from shared expenses, sorted chronologically (oldest first)
    const monthExpensesMap: Record<string, typeof expenses> = {};
    expenses.forEach((e) => {
      if (!e.date || e.visibility !== 'shared') return;
      const mKey = e.date.substring(0, 7);
      if (!monthExpensesMap[mKey]) monthExpensesMap[mKey] = [];
      monthExpensesMap[mKey].push(e);
    });
    const allMonths = Object.keys(monthExpensesMap).sort();

    const defaultBucketObj = buckets.find((b) => b.id === 'b-1');
    let runningBalance = 0;

    return allMonths.map((month) => {
      const mExps = monthExpensesMap[month] || [];
      const bal = computeBalanceFromList(mExps);
      const carryForward = runningBalance;
      // Net for this month: how much the current user overpaid vs their share (including settlements)
      const netA = bal.paid.A - bal.shares.A;
      const finalNetA = netA + bal.settlements.A - bal.settlements.B;
      const monthNet = currentUser === 'A' ? finalNetA : -finalNetA;
      runningBalance += monthNet;

      const settlementsPaid = bal.settlements[currentUser];
      const settlementsReceived = bal.settlements[currentUser === 'A' ? 'B' : 'A'];

      // Group non-settlement shared expenses by Space (b-1 = Main Household vs custom Spaces/Trips)
      const byBucket: Record<string, typeof expenses> = {};
      mExps.forEach((e) => {
        if (e.isSettlement) return;
        const bKey = e.bucketId && e.bucketId !== 'b-1' ? e.bucketId : 'b-1';
        if (!byBucket[bKey]) byBucket[bKey] = [];
        byBucket[bKey].push(e);
      });

      const householdList = byBucket['b-1'] || [];
      const hhBal = computeBalanceFromList(householdList);
      const householdSource = {
        bucketId: 'b-1',
        name: defaultBucketObj?.name || 'Main Household',
        icon: defaultBucketObj?.icon || '🏠',
        totalShared: hhBal.totalSharedExpenses,
        youPaid: hhBal.paid[currentUser],
        yourShare: hhBal.shares[currentUser],
        net: hhBal.totalOwed,
      };

      const customSpaces = Object.entries(byBucket)
        .filter(([bId]) => bId !== 'b-1')
        .map(([bId, list]) => {
          const bObj = buckets.find((b) => b.id === bId);
          const sBal = computeBalanceFromList(list);
          return {
            bucketId: bId,
            name: bObj?.name || 'Space',
            icon: bObj?.icon || '✈️',
            totalShared: sBal.totalSharedExpenses,
            youPaid: sBal.paid[currentUser],
            yourShare: sBal.shares[currentUser],
            net: sBal.totalOwed,
          };
        })
        .sort((a, b) => b.totalShared - a.totalShared);

      const spacesNet = customSpaces.reduce((sum, sp) => sum + sp.net, 0);
      const spacesShared = customSpaces.reduce((sum, sp) => sum + sp.totalShared, 0);

      return {
        month,
        totalShared: bal.totalSharedExpenses,
        yourShare: bal.shares[currentUser],
        youPaid: bal.paid[currentUser],
        monthNet,
        settlementsPaid,
        settlementsReceived,
        carryForward,
        runningBalance,
        householdSource,
        customSpaces,
        spacesNet,
        spacesShared,
      };
    });
  })();

  const availableLedgerYears = Array.from(
    new Set(settlementLedgerData.map(d => d.month.split('-')[0]))
  ).sort().reverse();

  const renderExpensePills = (expense: typeof expenses[number]) => {
    const catObj = categories.find(c => c.id === expense.category || c.name.toLowerCase() === String(expense.category || '').toLowerCase());
    const splitLabel = expense.ownership === 'mine'
      ? 'Personal'
      : expense.ownership === 'partner'
        ? 'Gift'
        : expense.splitMethod === 'equal'
          ? '50/50'
          : expense.splitMethod === 'income'
            ? 'Income'
            : expense.splitMethod === 'percentage' && expense.splitDetails && expense.amount > 0
              ? `${Math.round((expense.splitDetails.A / expense.amount) * 100)}/${100 - Math.round((expense.splitDetails.A / expense.amount) * 100)}`
              : expense.splitMethod === 'exact'
                ? 'Exact'
                : expense.splitMethod === 'none'
                  ? 'No Split'
                  : 'Split';

    return (
      <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end' }}>
        {catObj && (
          <span className="fold-tag-pill" style={{ color: 'var(--text-primary)' }}>
            {catObj.name}
          </span>
        )}
        {!isSolo && (
          <span className="fold-tag-pill">
            {splitLabel}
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
          {!isSolo && (() => {
            const hapticsEnabled = localStorage.getItem('us_finance_haptic_feedback') !== 'false';
            return (
              <div className="segment-tabs" style={{ marginBottom: '0.25rem' }}>
                {(['all', 'shared', 'personal'] as const).map((tabKey) => (
                  <label
                    key={tabKey}
                    htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                    role="button"
                    tabIndex={0}
                    className={`segment-tab ${detailTab === tabKey ? 'active' : ''}`}
                    onClick={() => {
                      triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                      setDetailTab(tabKey);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        triggerNativeHaptic('light', hapticsEnabled);
                        setDetailTab(tabKey);
                      }
                    }}
                    style={{ touchAction: 'manipulation', userSelect: 'none', WebkitUserSelect: 'none' }}
                  >
                    {tabKey === 'all' ? 'All' : tabKey === 'shared' ? 'Shared' : 'Personal'}
                  </label>
                ))}
              </div>
            );
          })()}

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
                  id: catId,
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
                {/* Total Stats */}
                <FoldWidget
                  icon={<Receipt size={15} />}
                  title={detailTab === 'all' ? 'Total Spent' : detailTab === 'shared' ? 'Total Shared Spent' : 'Your Personal Spent'}
                  rightAction={
                    <span className="fold-tag-pill tabular" style={{ background: 'var(--bg-card)', color: 'var(--text-primary)' }}>
                      {filteredDetailExpenses.length} {filteredDetailExpenses.length === 1 ? 'tx' : 'txs'}
                    </span>
                  }
                  bodyStyle={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.8rem' }}
                >
                  <FoldAmount value={Math.round(totalAmount)} sign="" overridePrecision={0} fontSize="1.85rem" />

                  {detailTab === 'all' && !isSolo && (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', borderTop: '1px solid var(--fold-divider)', paddingTop: '0.75rem' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.18rem', paddingRight: '0.75rem' }}>
                        <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600 }}>Shared Part</span>
                        <FoldAmount value={Math.round(detailBalances.totalSharedExpenses)} sign="" overridePrecision={0} fontSize="1rem" />
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.18rem', paddingLeft: '0.75rem', borderLeft: '1px solid var(--fold-divider)' }}>
                        <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600 }}>Personal Part</span>
                        <FoldAmount value={Math.round(detailBalances.totalPersonalExpenses)} sign="" overridePrecision={0} fontSize="1rem" />
                      </div>
                    </div>
                  )}
                </FoldWidget>

                {/* Category Spending */}
                <FoldWidget
                  icon={<PieChart size={15} />}
                  title="Category Spending"
                  rightAction={
                    <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                      Tap category
                    </span>
                  }
                  bodyStyle={{ padding: '0.95rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}
                >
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
                        expandedKey={expandedDetailCategoryId}
                        onItemClick={(item) => {
                          triggerNativeHaptic('light');
                          const key = item.id || item.category;
                          setExpandedDetailCategoryId(prev => (prev === key ? null : key));
                        }}
                        renderExpanded={(item) => {
                          const catId = item.id || item.category;
                          const catExps = filteredDetailExpenses.filter(e => e.category === catId);
                          const merchantMap: Record<string, { label: string; amount: number; count: number }> = {};
                          const labelMap: Record<string, { amount: number; count: number }> = {};

                          catExps.forEach(e => {
                            const cleanTitle = (e.title || item.category).trim();
                            const titleKey = cleanTitle.toLowerCase();
                            if (!merchantMap[titleKey]) {
                              merchantMap[titleKey] = { label: cleanTitle, amount: 0, count: 0 };
                            }
                            merchantMap[titleKey].amount += e.amount;
                              merchantMap[titleKey].count += 1;

                              (e.tags || []).forEach(tag => {
                                if (!tag) return;
                                if (!labelMap[tag]) labelMap[tag] = { amount: 0, count: 0 };
                                labelMap[tag].amount += e.amount;
                                labelMap[tag].count += 1;
                              });
                            });

                            const topMerchants = Object.values(merchantMap)
                              .sort((a, b) => b.amount - a.amount)
                              .slice(0, 6);
                            const topLabels = Object.entries(labelMap)
                              .sort((a, b) => b[1].amount - a[1].amount)
                              .slice(0, 5);

                            const applyDrilldownFilter = (opts: { searchTitle?: string; tag?: string }) => {
                              const range = spendingDetailType === 'yearly'
                                ? { start: `${selectedYear}-01-01`, end: `${selectedYear}-12-31` }
                                : getMonthRange(selectedMonth);
                              setIsAllTime(false);
                              setStartDate(range.start);
                              setEndDate(range.end);
                              setTempStartDate(range.start);
                              setTempEndDate(range.end);
                              setSelectedCategories([catId]);
                              setSelectedTags(opts.tag ? [opts.tag] : []);
                              setSearch(opts.searchTitle || '');
                              setActiveMode('current');
                              setShowSpendingDetail(false);
                            };

                            return (
                              <div
                                style={{
                                  marginTop: '0.25rem',
                                  padding: '0.65rem 0.8rem',
                                  borderRadius: '14px',
                                  background: 'var(--bg-well)',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '0.45rem'
                                }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                  <span style={{ fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-muted)' }}>
                                    Merchants in {item.category}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => applyDrilldownFilter({})}
                                    style={{
                                      background: 'none',
                                      border: 'none',
                                      padding: 0,
                                      fontSize: '0.72rem',
                                      fontWeight: 700,
                                      color: 'var(--accent)',
                                      cursor: 'pointer'
                                    }}
                                  >
                                    View all {catExps.length} txs →
                                  </button>
                                </div>

                                <div style={{ display: 'flex', flexDirection: 'column' }}>
                                  {topMerchants.map((m, idx) => {
                                    const sharePct = item.amount > 0 ? Math.round((m.amount / item.amount) * 100) : 0;
                                    return (
                                      <button
                                        key={m.label.toLowerCase()}
                                        type="button"
                                        onClick={() => applyDrilldownFilter({ searchTitle: m.label })}
                                        style={{
                                          display: 'flex',
                                          justifyContent: 'space-between',
                                          alignItems: 'center',
                                          background: 'transparent',
                                          border: 'none',
                                          borderTop: idx > 0 ? '1px solid var(--fold-divider)' : 'none',
                                          padding: '0.46rem 0.1rem',
                                          cursor: 'pointer',
                                          textAlign: 'left',
                                          gap: '0.5rem'
                                        }}
                                      >
                                        <div style={{ minWidth: 0, flex: 1 }}>
                                          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                            {m.label}
                                          </div>
                                          <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                                            {m.count} {m.count === 1 ? 'tx' : 'txs'} · {sharePct}% of {item.category}
                                          </div>
                                        </div>
                                        <span className="tabular" style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-primary)', flexShrink: 0 }}>
                                          {cSign}{Math.round(m.amount).toLocaleString()}
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>

                                {topLabels.length > 0 && (
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.32rem', paddingTop: '0.35rem', borderTop: '1px solid var(--fold-divider)' }}>
                                    <span style={{ fontSize: '0.66rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-muted)' }}>
                                      By Labels
                                    </span>
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                                      {topLabels.map(([tag, info]) => (
                                        <button
                                          key={tag}
                                          type="button"
                                          onClick={() => applyDrilldownFilter({ tag })}
                                          className="fold-tag-pill"
                                          style={{ background: 'var(--bg-card)', cursor: 'pointer', fontSize: '0.71rem', padding: '0.24rem 0.6rem' }}
                                        >
                                          <span>#{tag}</span>
                                          <span className="tabular" style={{ fontWeight: 800, color: 'var(--text-primary)' }}>
                                            {cSign}{Math.round(info.amount).toLocaleString()}
                                          </span>
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          }}
                        />
                    </>
                  )}
                </FoldWidget>

                {/* Space Spending */}
                <FoldWidget
                  icon={<Layers size={15} />}
                  title={`${UI_TERMINOLOGY.bucket} Spending`}
                  bodyStyle={{ padding: '0.95rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}
                >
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
                </FoldWidget>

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
                    <FoldWidget
                      icon={<Users size={15} />}
                      title="Partner Breakdown"
                      rightAction={
                        <span className="fold-tag-pill tabular" style={{ background: 'var(--bg-card)', fontSize: '0.66rem' }}>
                          Target {pctShareA}% · {pctShareB}%
                        </span>
                      }
                      bodyStyle={{ padding: '0.95rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.8rem' }}
                    >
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
                    </FoldWidget>
                  );
                })()}
              </div>
            );
          })()}
        </div>
      ) : showSettlementLedger ? (() => {
        const hapticsEnabled = isHapticEnabled();
        const activeLedgerYear = selectedLedgerYear || (() => {
          const currentYear = new Date().getFullYear().toString();
          if (availableLedgerYears.includes(currentYear)) return currentYear;
          return availableLedgerYears[0] || currentYear;
        })();

        const filteredLedgerData = settlementLedgerData.filter(d => d.month.startsWith(activeLedgerYear));
        const reversedLedgerData = [...filteredLedgerData].reverse();

        const yearlySummary = filteredLedgerData.reduce((acc, curr) => {
          acc.totalShared += curr.totalShared;
          acc.yourShare += curr.yourShare;
          acc.youPaid += curr.youPaid;
          acc.monthNet += curr.monthNet;
          acc.settlementsPaid += curr.settlementsPaid;
          acc.settlementsReceived += curr.settlementsReceived;
          acc.householdNet += curr.householdSource.net;
          acc.spacesNet += curr.spacesNet;
          acc.spacesShared += curr.spacesShared;
          return acc;
        }, {
          totalShared: 0,
          yourShare: 0,
          youPaid: 0,
          monthNet: 0,
          settlementsPaid: 0,
          settlementsReceived: 0,
          householdNet: 0,
          spacesNet: 0,
          spacesShared: 0,
        });

        const openingYearCarry = filteredLedgerData[0]?.carryForward ?? 0;
        const closingYearBalance = filteredLedgerData[filteredLedgerData.length - 1]?.runningBalance ?? openingYearCarry;
        const hasOpeningYearCarry = Math.abs(openingYearCarry) >= 1;

        const allTimeAttribution = settlementLedgerData.reduce((acc, curr) => {
          acc.householdNet += curr.householdSource.net;
          acc.spacesNet += curr.spacesNet;
          acc.spacesShared += curr.spacesShared;
          acc.settlementsNet += curr.settlementsPaid - curr.settlementsReceived;
          return acc;
        }, { householdNet: 0, spacesNet: 0, spacesShared: 0, settlementsNet: 0 });

        const formatSignedAmt = (val: number) => {
          const rounded = Math.round(val);
          const prefix = rounded > 0 ? '+' : rounded < 0 ? '-' : '';
          return `${prefix}${cSign}${Math.abs(rounded).toLocaleString()}`;
        };

        const defaultIcon = buckets.find(b => b.id === 'b-1')?.icon || '🏠';

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', fontFamily: 'var(--font-sans)' }}>
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <label
                htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                role="button"
                tabIndex={0}
                aria-label="Back to summary"
                onClick={() => {
                  triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                  setShowSettlementLedger(false);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    triggerNativeHaptic('light', hapticsEnabled);
                    setShowSettlementLedger(false);
                  }
                }}
                style={{
                  color: 'var(--text-primary)',
                  cursor: 'pointer',
                  padding: '0.25rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: '50%',
                  touchAction: 'manipulation',
                  userSelect: 'none',
                  WebkitUserSelect: 'none',
                }}
              >
                <ArrowLeft size={20} />
              </label>
              <h2 style={{ fontSize: '1.25rem', fontFamily: 'var(--font-title)', fontWeight: 700, margin: 0 }}>Settlement Ledger</h2>
            </div>

            <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: '-0.55rem 0 0 2.45rem' }}>
              Month-by-month balance history · Household + Trips &amp; Spaces
            </p>

            {/* Year Selector Tabs */}
            {availableLedgerYears.length > 1 && (
              <div style={{ display: 'flex', gap: '0.45rem', overflowX: 'auto', paddingBottom: '0.2rem', WebkitOverflowScrolling: 'touch' }} className="no-scrollbar">
                {availableLedgerYears.map(year => {
                  const isActive = activeLedgerYear === year;
                  return (
                    <label
                      key={year}
                      htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                        setSelectedLedgerYear(year);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          triggerNativeHaptic('light', hapticsEnabled);
                          setSelectedLedgerYear(year);
                        }
                      }}
                      style={{
                        padding: '0.38rem 0.9rem',
                        borderRadius: '9999px',
                        fontSize: '0.74rem',
                        fontWeight: 700,
                        border: 'none',
                        background: isActive ? 'var(--fold-navy-btn)' : 'var(--fold-slate-btn)',
                        color: isActive ? 'var(--fold-navy-btn-text)' : 'var(--text-primary)',
                        cursor: 'pointer',
                        transition: 'background 0.16s ease, color 0.16s ease',
                        outline: 'none',
                        whiteSpace: 'nowrap',
                        touchAction: 'manipulation',
                        userSelect: 'none',
                        WebkitUserSelect: 'none',
                      }}
                    >
                      {year}
                    </label>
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
                <FoldWidget
                  icon={<Calendar size={15} />}
                  title={`Yearly Summary (${activeLedgerYear})`}
                  rightAction={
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
                  }
                  bodyStyle={{ padding: '0.95rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.8rem' }}
                >
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.15rem' }}>
                      <span style={{ fontSize: '0.64rem', color: 'var(--text-muted)', fontWeight: 600 }}>Total Shared Spending</span>
                      <FoldAmount value={Math.round(yearlySummary.totalShared)} sign="" overridePrecision={0} fontSize="1.15rem" />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.15rem', paddingLeft: '0.75rem', borderLeft: '1px solid var(--fold-divider)' }}>
                      <span style={{ fontSize: '0.64rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                        {hasOpeningYearCarry ? `${activeLedgerYear} Net Movement` : 'Net Balance'}
                      </span>
                      <FoldAmount
                        value={Math.round(Math.abs(totalYearlyNet))}
                        sign={totalYearlyNet > 0.5 ? '+' : totalYearlyNet < -0.5 ? '-' : ''}
                        overridePrecision={0}
                        fontSize="1.15rem"
                        color={totalYearlyNet > 0.5 ? 'var(--semantic-positive)' : totalYearlyNet < -0.5 ? 'var(--semantic-negative)' : 'var(--text-primary)'}
                      />
                    </div>
                  </div>

                  {/* Cross-Year Carry Forward Bridge */}
                  {hasOpeningYearCarry && (
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '0.45rem 0.65rem',
                        borderRadius: '10px',
                        background: 'var(--bg-well)',
                        border: '1px solid var(--border-color)',
                        fontSize: '0.7rem',
                        gap: '0.5rem',
                      }}
                    >
                      <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
                        Carry Forward ({parseInt(activeLedgerYear, 10) - 1}):{' '}
                        <strong className="tabular" style={{ color: openingYearCarry > 0.5 ? 'var(--semantic-positive)' : 'var(--semantic-negative)' }}>
                          {formatSignedAmt(openingYearCarry)}
                        </strong>
                      </span>
                      <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
                        Closing:{' '}
                        <strong className="tabular" style={{ color: closingYearBalance > 0.5 ? 'var(--semantic-positive)' : closingYearBalance < -0.5 ? 'var(--semantic-negative)' : 'var(--text-primary)' }}>
                          {formatSignedAmt(closingYearBalance)}
                        </strong>
                      </span>
                    </div>
                  )}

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

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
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

                    {/* Yearly Household vs. Trips/Spaces Attribution Strip */}
                    {yearlySummary.spacesShared > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', paddingTop: '0.35rem', borderTop: '1px solid var(--fold-divider)' }}>
                        <span className="fold-tag-pill">
                          <CategoryIcon icon={defaultIcon} size={11} color="var(--text-secondary)" />
                          <span>Household</span>
                          <span
                            className="tabular"
                            style={{
                              fontWeight: 800,
                              color: yearlySummary.householdNet > 0.5 ? 'var(--semantic-positive)' : yearlySummary.householdNet < -0.5 ? 'var(--semantic-negative)' : 'var(--text-primary)',
                            }}
                          >
                            {formatSignedAmt(yearlySummary.householdNet)}
                          </span>
                        </span>
                        <span
                          className="fold-tag-pill"
                          style={{
                            background: 'var(--accent-light)',
                            borderColor: 'var(--accent-border)',
                            color: 'var(--accent)',
                          }}
                        >
                          <Layers size={11} />
                          <span>Trips &amp; Spaces</span>
                          <span
                            className="tabular"
                            style={{
                              fontWeight: 800,
                              color: yearlySummary.spacesNet > 0.5 ? 'var(--semantic-positive)' : yearlySummary.spacesNet < -0.5 ? 'var(--semantic-negative)' : 'var(--accent)',
                            }}
                          >
                            {formatSignedAmt(yearlySummary.spacesNet)}
                          </span>
                        </span>
                      </div>
                    )}
                  </div>
                </FoldWidget>
              );
            })()}

            {/* Month Rows (Newest First, Chronological Carry Forward Preserved) */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.15rem 0.35rem 0 0.35rem' }}>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Monthly Breakdown
                </span>
                <span style={{ fontSize: '0.64rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                  Newest first
                </span>
              </div>
              <div className="fold-stack-list">
                {reversedLedgerData.length > 0 ? (
                  reversedLedgerData.map((entry) => {
                    const monthLabel = (() => {
                      const [y, m] = entry.month.split('-');
                      const d = new Date(parseInt(y, 10), parseInt(m, 10) - 1, 1);
                      return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
                    })();
                    const isExpanded = expandedLedgerMonths.has(entry.month);
                    const isCurrent = entry.month === selectedMonth;
                    const isPositive = entry.runningBalance > 0.5;
                    const isNegative = entry.runningBalance < -0.5;
                    const balSign = isPositive ? '+' : isNegative ? '-' : '';
                    const carrySign = entry.carryForward > 0.5 ? '+' : entry.carryForward < -0.5 ? '-' : '';
                    const monthNetSign = entry.monthNet > 0.5 ? '+' : entry.monthNet < -0.5 ? '-' : '';
                    const hasCustomSpaces = entry.customSpaces.length > 0;
                    const netSettledMonth = entry.settlementsPaid - entry.settlementsReceived;

                    return (
                      <div key={entry.month} className="fold-stack-item" style={{ overflow: 'hidden' }}>
                        {/* Collapsed Row */}
                        <label
                          htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                          role="button"
                          tabIndex={0}
                          onClick={() => {
                            triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                            setExpandedLedgerMonths(prev => {
                              const next = new Set(prev);
                              if (next.has(entry.month)) next.delete(entry.month);
                              else next.add(entry.month);
                              return next;
                            });
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              triggerNativeHaptic('light', hapticsEnabled);
                              setExpandedLedgerMonths(prev => {
                                const next = new Set(prev);
                                if (next.has(entry.month)) next.delete(entry.month);
                                else next.add(entry.month);
                                return next;
                              });
                            }
                          }}
                          style={{
                            width: '100%',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            padding: '0.78rem 0.9rem',
                            color: 'var(--text-primary)',
                            cursor: 'pointer',
                            gap: '0.65rem',
                            boxSizing: 'border-box',
                            touchAction: 'manipulation',
                            userSelect: 'none',
                            WebkitUserSelect: 'none',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.58rem', minWidth: 0, flex: 1 }}>
                            <div className="fold-icon-squircle" style={{ width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                              <Calendar size={14} style={{ color: 'var(--text-primary)' }} />
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.22rem', minWidth: 0 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.38rem', flexWrap: 'wrap' }}>
                                <span style={{ fontSize: '0.86rem', fontWeight: 700 }}>{monthLabel}</span>
                                {isCurrent && (
                                  <span className="fold-tag-pill" style={{ background: 'var(--fold-navy-btn)', borderColor: 'var(--fold-navy-btn)', color: '#ffffff', padding: '0.08rem 0.42rem', fontSize: '0.6rem' }}>
                                    Now
                                  </span>
                                )}
                              </div>
                              {hasCustomSpaces && (
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', flexWrap: 'wrap' }}>
                                  <span
                                    className="fold-tag-pill"
                                    style={{
                                      background: 'var(--accent-light)',
                                      borderColor: 'var(--accent-border)',
                                      color: 'var(--accent)',
                                      padding: '0.08rem 0.42rem',
                                      fontSize: '0.62rem',
                                    }}
                                  >
                                    <CategoryIcon icon={entry.customSpaces[0].icon} size={11} color="var(--accent)" />
                                    <span style={{ maxWidth: '120px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                      {entry.customSpaces[0].name}
                                    </span>
                                  </span>
                                  {entry.customSpaces.length > 1 && (
                                    <span className="fold-tag-pill tabular" style={{ padding: '0.08rem 0.38rem', fontSize: '0.6rem' }}>
                                      +{entry.customSpaces.length - 1}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexShrink: 0 }}>
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.1rem' }}>
                              <FoldAmount
                                value={Math.round(Math.abs(entry.monthNet))}
                                sign={monthNetSign}
                                overridePrecision={0}
                                fontSize="0.88rem"
                                color={entry.monthNet > 0.5 ? 'var(--semantic-positive)' : entry.monthNet < -0.5 ? 'var(--semantic-negative)' : 'var(--text-muted)'}
                              />
                              <span className="tabular" style={{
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
                        </label>

                        {/* Expanded Details */}
                        {isExpanded && (
                          <div style={{
                            padding: '0.72rem 0.9rem 0.88rem 0.9rem',
                            borderTop: '1px solid var(--fold-divider)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.58rem',
                          }}>
                            {/* Carry Forward */}
                            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.1rem 0', alignItems: 'center' }}>
                              <span style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>Carry Forward (prev. months)</span>
                              <span className="tabular" style={{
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

                            {/* This Month's Split Activity (Household + Trips/Spaces Breakdown) */}
                            <div style={{
                              background: 'var(--bg-well)',
                              padding: '0.58rem 0.72rem',
                              borderRadius: '13px',
                              border: '1px solid var(--border-color)',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '0.42rem',
                            }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                                <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                  This Month&apos;s Split Activity
                                </span>
                                {hasCustomSpaces && (
                                  <span className="tabular" style={{ fontSize: '0.62rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                                    Total Shared {cSign}{Math.round(entry.totalShared).toLocaleString()}
                                  </span>
                                )}
                              </div>

                              {hasCustomSpaces ? (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.42rem' }}>
                                  {entry.householdSource.totalShared > 0 && (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.14rem' }}>
                                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                                          <CategoryIcon icon={entry.householdSource.icon} size={13} color="var(--text-secondary)" />
                                          <span>{entry.householdSource.name}</span>
                                        </span>
                                        <span
                                          className="tabular"
                                          style={{
                                            fontSize: '0.75rem',
                                            fontWeight: 700,
                                            color: entry.householdSource.net > 0.5 ? 'var(--semantic-positive)' : entry.householdSource.net < -0.5 ? 'var(--semantic-negative)' : 'var(--text-secondary)',
                                          }}
                                        >
                                          {formatSignedAmt(entry.householdSource.net)}
                                        </span>
                                      </div>
                                      <div className="tabular" style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.66rem', color: 'var(--text-muted)' }}>
                                        <span>Paid {cSign}{Math.round(entry.householdSource.youPaid).toLocaleString()} · Share {cSign}{Math.round(entry.householdSource.yourShare).toLocaleString()}</span>
                                        <span>Household net</span>
                                      </div>
                                    </div>
                                  )}

                                  {entry.customSpaces.map((sp, spIdx) => (
                                    <div
                                      key={sp.bucketId}
                                      style={{
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: '0.14rem',
                                        borderTop: entry.householdSource.totalShared > 0 || spIdx > 0 ? '1px solid var(--fold-divider)' : 'none',
                                        paddingTop: entry.householdSource.totalShared > 0 || spIdx > 0 ? '0.4rem' : 0,
                                      }}
                                    >
                                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.76rem', fontWeight: 700, color: 'var(--accent)', minWidth: 0 }}>
                                          <CategoryIcon icon={sp.icon} size={13} color="var(--accent)" />
                                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{sp.name}</span>
                                        </span>
                                        <span
                                          className="tabular"
                                          style={{
                                            fontSize: '0.75rem',
                                            fontWeight: 700,
                                            color: sp.net > 0.5 ? 'var(--semantic-positive)' : sp.net < -0.5 ? 'var(--semantic-negative)' : 'var(--text-secondary)',
                                            flexShrink: 0,
                                          }}
                                        >
                                          {formatSignedAmt(sp.net)}
                                        </span>
                                      </div>
                                      <div className="tabular" style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.66rem', color: 'var(--text-muted)' }}>
                                        <span>Paid {cSign}{Math.round(sp.youPaid).toLocaleString()} · Share {cSign}{Math.round(sp.yourShare).toLocaleString()}</span>
                                        <span>Shared {cSign}{Math.round(sp.totalShared).toLocaleString()}</span>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.05rem 0' }}>
                                    <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>You Paid (Shared)</span>
                                    <span className="tabular" style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-primary)' }}>+{cSign}{Math.round(entry.youPaid).toLocaleString()}</span>
                                  </div>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.05rem 0' }}>
                                    <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>Your Split Share</span>
                                    <span className="tabular" style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-secondary)' }}>-{cSign}{Math.round(entry.yourShare).toLocaleString()}</span>
                                  </div>
                                </>
                              )}

                              {(entry.settlementsPaid > 0 || entry.settlementsReceived > 0) && (
                                <div style={{ borderTop: '1px solid var(--fold-divider)', marginTop: '0.1rem', paddingTop: '0.35rem', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                                  {entry.settlementsPaid > 0 && (
                                    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.05rem 0' }}>
                                      <span style={{ fontSize: '0.74rem', color: 'var(--semantic-positive)' }}>Settlement Sent (you paid partner)</span>
                                      <span className="tabular" style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--semantic-positive)' }}>+{cSign}{Math.round(entry.settlementsPaid).toLocaleString()}</span>
                                    </div>
                                  )}
                                  {entry.settlementsReceived > 0 && (
                                    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.05rem 0' }}>
                                      <span style={{ fontSize: '0.74rem', color: 'var(--semantic-negative)' }}>Settlement Received (partner paid you)</span>
                                      <span className="tabular" style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--semantic-negative)' }}>-{cSign}{Math.round(entry.settlementsReceived).toLocaleString()}</span>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>

                            {/* Net Movement */}
                            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.1rem 0', alignItems: 'center', gap: '0.5rem' }}>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.05rem', minWidth: 0 }}>
                                <span style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-primary)' }}>Net Movement This Month</span>
                                <span className="tabular" style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>
                                  {hasCustomSpaces
                                    ? `Household (${formatSignedAmt(entry.householdSource.net)}) + Spaces (${formatSignedAmt(entry.spacesNet)})${Math.abs(netSettledMonth) >= 1 ? ` + Settled (${formatSignedAmt(netSettledMonth)})` : ''}`
                                    : entry.monthNet > 0.5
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

            {/* Final Outstanding Balance + All-Time Attribution */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              <div className="fold-inner-card" style={{ padding: '0.9rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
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

                {allTimeAttribution.spacesShared > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', paddingTop: '0.5rem', borderTop: '1px solid var(--fold-divider)' }}>
                    <span className="fold-tag-pill">
                      <CategoryIcon icon={defaultIcon} size={11} color="var(--text-secondary)" />
                      <span>Household</span>
                      <span
                        className="tabular"
                        style={{
                          fontWeight: 800,
                          color: allTimeAttribution.householdNet > 0.5 ? 'var(--semantic-positive)' : allTimeAttribution.householdNet < -0.5 ? 'var(--semantic-negative)' : 'var(--text-primary)',
                        }}
                      >
                        {formatSignedAmt(allTimeAttribution.householdNet)}
                      </span>
                    </span>
                    <span
                      className="fold-tag-pill"
                      style={{
                        background: 'var(--accent-light)',
                        borderColor: 'var(--accent-border)',
                        color: 'var(--accent)',
                      }}
                    >
                      <Layers size={11} />
                      <span>Trips &amp; Spaces</span>
                      <span
                        className="tabular"
                        style={{
                          fontWeight: 800,
                          color: allTimeAttribution.spacesNet > 0.5 ? 'var(--semantic-positive)' : allTimeAttribution.spacesNet < -0.5 ? 'var(--semantic-negative)' : 'var(--accent)',
                        }}
                      >
                        {formatSignedAmt(allTimeAttribution.spacesNet)}
                      </span>
                    </span>
                    {Math.abs(allTimeAttribution.settlementsNet) >= 1 && (
                      <span className="fold-tag-pill">
                        <span>Settled</span>
                        <span className="tabular" style={{ fontWeight: 800, color: 'var(--text-primary)' }}>
                          {formatSignedAmt(allTimeAttribution.settlementsNet)}
                        </span>
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Record Settlement Button */}
              {Math.abs(allTimeBalances.totalOwed) >= 1 && (
                <label
                  htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    triggerNativeHaptic('medium', hapticsEnabled, { skipIosSwitch: true });
                    handleSettleUp();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      triggerNativeHaptic('medium', hapticsEnabled);
                      handleSettleUp();
                    }
                  }}
                  className="fold-pill-navy"
                  style={{
                    width: '100%',
                    padding: '0.72rem 1rem',
                    fontSize: '0.82rem',
                    justifyContent: 'center',
                    gap: '0.45rem',
                    cursor: 'pointer',
                    touchAction: 'manipulation',
                    userSelect: 'none',
                    WebkitUserSelect: 'none',
                  }}
                >
                  <ArrowRightLeft size={14} />
                  <span>Record Settlement</span>
                </label>
              )}
            </div>
          </div>
        );
      })() : (
        <>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '0.6rem',
              marginBottom: '0.25rem',
              position: 'sticky',
              top: '-1.25rem',
              zIndex: 18,
              background: 'color-mix(in srgb, var(--bg-app) 88%, transparent)',
              backdropFilter: 'blur(14px)',
              WebkitBackdropFilter: 'blur(14px)',
              padding: '0.55rem 0 0.45rem 0',
              marginTop: '-0.55rem'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0 }}>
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
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', minWidth: 0 }}>
                  <h2 style={{ fontSize: '1.55rem', fontFamily: 'var(--font-title)', fontWeight: 800, letterSpacing: '-0.02em', margin: 0 }}>
                    {activeMode === 'trends' ? 'Cash Flow' : 'Transactions'}
                  </h2>
                  {activeMode === 'current' && (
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
                      <Info size={15} />
                    </button>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexShrink: 0 }}>
                {activeMode === 'current' && hasActiveFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setSelectedCategories(['All']);
                      setSelectedBucketIds([]);
                      setSelectedOwnerships(['all']);
                      setSelectedPaidBys(['all']);
                      setSelectedTags([]);
                      setSelectedAccountIds([]);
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
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      padding: '0.32rem 0.72rem',
                      borderRadius: 'var(--radius-full)',
                      cursor: 'pointer',
                      flexShrink: 0
                    }}
                  >
                    Reset
                  </button>
                )}

                {activeMode === 'current' && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerNativeHaptic('light');
                      if (isSelectionMode) {
                        setIsSelectionMode(false);
                        setSelectedExpenseIds([]);
                      } else {
                        setIsSelectionMode(true);
                      }
                    }}
                    className={isSelectionMode ? 'fold-pill-navy' : 'fold-pill-slate'}
                    style={{
                      padding: '0.34rem 0.8rem',
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      flexShrink: 0
                    }}
                  >
                    {isSelectionMode ? 'Done' : 'Select'}
                  </button>
                )}
              </div>
            </div>
          </div>

          {activeMode === 'current' && showInfo && (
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

          {/* Switcher Tabs & Period Capsule Container */}
          {(() => {
            const hapticsEnabled = localStorage.getItem('us_finance_haptic_feedback') !== 'false';
            const prevDisabled = !isNonMonthRange && uniqueMonths.indexOf(selectedMonth) === uniqueMonths.length - 1;
            const nextDisabled = !isNonMonthRange && uniqueMonths.indexOf(selectedMonth) === 0;
            return (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', marginBottom: activeMode === 'trends' ? '1.1rem' : '0.85rem', width: '100%', flexWrap: 'nowrap' }}>
                <div className="segment-tabs" style={{ marginBottom: 0, width: 'auto', flex: '0 1 auto' }}>
                  <label
                    htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                    role="button"
                    tabIndex={0}
                    className={`segment-tab ${activeMode === 'current' ? 'active' : ''}`}
                    onClick={() => {
                      triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                      setActiveMode('current');
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        triggerNativeHaptic('light', hapticsEnabled);
                        setActiveMode('current');
                      }
                    }}
                    style={{ touchAction: 'manipulation', userSelect: 'none', WebkitUserSelect: 'none' }}
                  >
                    Transactions
                  </label>
                  <label
                    htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                    role="button"
                    tabIndex={0}
                    className={`segment-tab ${activeMode === 'trends' ? 'active' : ''}`}
                    onClick={() => {
                      triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                      setActiveMode('trends');
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        triggerNativeHaptic('light', hapticsEnabled);
                        setActiveMode('trends');
                      }
                    }}
                    style={{ touchAction: 'manipulation', userSelect: 'none', WebkitUserSelect: 'none' }}
                  >
                    Trends
                  </label>
                </div>

                {/* Date Selector Capsule next to tabs (tap center label to pick custom/yearly/all-time range) */}
                {activeMode === 'current' && (
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.15rem',
                      background: isNonMonthRange ? 'var(--accent-light)' : 'var(--bg-well)',
                      padding: '0.26rem 0.45rem',
                      borderRadius: '9999px',
                      border: `1px solid ${isNonMonthRange ? 'var(--accent-border)' : 'var(--border-color)'}`,
                      minWidth: 0,
                    }}
                  >
                    <label
                      htmlFor={!prevDisabled && hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                      role="button"
                      tabIndex={prevDisabled ? -1 : 0}
                      aria-disabled={prevDisabled}
                      onClick={() => {
                        if (prevDisabled) return;
                        triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                        if (isNonMonthRange && uniqueMonths.indexOf(selectedMonth) === uniqueMonths.length - 1) {
                          const range = getMonthRange(selectedMonth);
                          setStartDate(range.start);
                          setEndDate(range.end);
                          setTempStartDate(range.start);
                          setTempEndDate(range.end);
                          setIsAllTime(false);
                        } else {
                          handlePrevMonth();
                        }
                      }}
                      onKeyDown={(e) => {
                        if (!prevDisabled && (e.key === 'Enter' || e.key === ' ')) {
                          e.preventDefault();
                          triggerNativeHaptic('light', hapticsEnabled);
                          handlePrevMonth();
                        }
                      }}
                      style={{
                        color: 'var(--text-primary)',
                        cursor: prevDisabled ? 'default' : 'pointer',
                        padding: '0.15rem',
                        display: 'flex',
                        alignItems: 'center',
                        opacity: prevDisabled ? 0.3 : 1,
                        touchAction: 'manipulation',
                        userSelect: 'none',
                        WebkitUserSelect: 'none',
                      }}
                      aria-label="Previous month"
                    >
                      <ChevronLeft size={14} />
                    </label>
                    <label
                      htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                        setTempStartDate(startDate);
                        setTempEndDate(endDate);
                        setShowDatePicker(true);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          triggerNativeHaptic('light', hapticsEnabled);
                          setTempStartDate(startDate);
                          setTempEndDate(endDate);
                          setShowDatePicker(true);
                        }
                      }}
                      style={{
                        padding: '0.1rem 0.2rem',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.22rem',
                        fontSize: '0.73rem',
                        fontWeight: 700,
                        color: isNonMonthRange ? 'var(--accent)' : 'var(--text-primary)',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        maxWidth: '142px',
                        overflow: 'hidden',
                        touchAction: 'manipulation',
                        userSelect: 'none',
                        WebkitUserSelect: 'none',
                      }}
                      title="Tap to pick date range, year, or all time"
                    >
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {isAllTime
                          ? 'All Time'
                          : isCustomDateRange
                            ? `${formatDateCapsule(startDate)} – ${formatDateCapsule(endDate)}`
                            : `${formatMonth(selectedMonth).split(' ')[0]} '${formatMonth(selectedMonth).split(' ')[1].substring(2)}`}
                      </span>
                      <ChevronDown size={12} style={{ opacity: 0.7, flexShrink: 0 }} />
                    </label>
                    <label
                      htmlFor={!nextDisabled && hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                      role="button"
                      tabIndex={nextDisabled ? -1 : 0}
                      aria-disabled={nextDisabled}
                      onClick={() => {
                        if (nextDisabled) return;
                        triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                        if (isNonMonthRange && uniqueMonths.indexOf(selectedMonth) === 0) {
                          const range = getMonthRange(selectedMonth);
                          setStartDate(range.start);
                          setEndDate(range.end);
                          setTempStartDate(range.start);
                          setTempEndDate(range.end);
                          setIsAllTime(false);
                        } else {
                          handleNextMonth();
                        }
                      }}
                      onKeyDown={(e) => {
                        if (!nextDisabled && (e.key === 'Enter' || e.key === ' ')) {
                          e.preventDefault();
                          triggerNativeHaptic('light', hapticsEnabled);
                          handleNextMonth();
                        }
                      }}
                      style={{
                        color: 'var(--text-primary)',
                        cursor: nextDisabled ? 'default' : 'pointer',
                        padding: '0.15rem',
                        display: 'flex',
                        alignItems: 'center',
                        opacity: nextDisabled ? 0.3 : 1,
                        touchAction: 'manipulation',
                        userSelect: 'none',
                        WebkitUserSelect: 'none',
                      }}
                      aria-label="Next month"
                    >
                      <ChevronRight size={14} />
                    </label>
                  </div>
                )}

                {/* Trends Period Stepper Pill next to tabs */}
                {activeMode === 'trends' && points.length > 0 && (() => {
                  const activeIdx =
                    selectedTrendIndex !== null && selectedTrendIndex >= 0 && selectedTrendIndex < points.length
                      ? selectedTrendIndex
                      : defaultTrendIdx;
                  const activePoint = points[activeIdx];
                  const activeLabel = activePoint
                    ? activePoint.month.includes('-')
                      ? (() => {
                        const [ay, am] = activePoint.month.split('-');
                        return new Date(parseInt(ay, 10), parseInt(am, 10) - 1, 1).toLocaleDateString('en-US', {
                          month: 'short',
                          year: 'numeric',
                        });
                      })()
                      : `Year ${activePoint.month}`
                    : '';
                  const canPrev = activeIdx > 0;
                  const canNext = activeIdx < points.length - 1;
                  return (
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.15rem',
                        background: 'var(--bg-well)',
                        padding: '0.26rem 0.45rem',
                        borderRadius: '9999px',
                        border: '1px solid var(--border-color)',
                        minWidth: 0,
                      }}
                    >
                      <label
                        htmlFor={canPrev && hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                        role="button"
                        tabIndex={canPrev ? 0 : -1}
                        aria-disabled={!canPrev}
                        aria-label={trendRangeMode === 'monthly' ? 'Previous month' : 'Previous year'}
                        onClick={() => {
                          if (!canPrev) return;
                          triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                          scrollToTrendIndex(activeIdx - 1);
                        }}
                        onKeyDown={(e) => {
                          if ((e.key === 'Enter' || e.key === ' ') && canPrev) {
                            e.preventDefault();
                            triggerNativeHaptic('light', hapticsEnabled);
                            scrollToTrendIndex(activeIdx - 1);
                          }
                        }}
                        style={{
                          color: 'var(--text-primary)',
                          cursor: canPrev ? 'pointer' : 'default',
                          padding: '0.15rem',
                          display: 'flex',
                          alignItems: 'center',
                          opacity: canPrev ? 1 : 0.3,
                          pointerEvents: canPrev ? 'auto' : 'none',
                          touchAction: 'manipulation',
                          userSelect: 'none',
                          WebkitUserSelect: 'none',
                          WebkitTouchCallout: 'none',
                        }}
                      >
                        <ChevronLeft size={14} />
                      </label>
                      <span
                        className="tabular"
                        style={{
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          color: 'var(--text-primary)',
                          padding: '0 0.25rem',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {activeLabel}
                      </span>
                      <label
                        htmlFor={canNext && hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                        role="button"
                        tabIndex={canNext ? 0 : -1}
                        aria-disabled={!canNext}
                        aria-label={trendRangeMode === 'monthly' ? 'Next month' : 'Next year'}
                        onClick={() => {
                          if (!canNext) return;
                          triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                          scrollToTrendIndex(activeIdx + 1);
                        }}
                        onKeyDown={(e) => {
                          if ((e.key === 'Enter' || e.key === ' ') && canNext) {
                            e.preventDefault();
                            triggerNativeHaptic('light', hapticsEnabled);
                            scrollToTrendIndex(activeIdx + 1);
                          }
                        }}
                        style={{
                          color: 'var(--text-primary)',
                          cursor: canNext ? 'pointer' : 'default',
                          padding: '0.15rem',
                          display: 'flex',
                          alignItems: 'center',
                          opacity: canNext ? 1 : 0.3,
                          pointerEvents: canNext ? 'auto' : 'none',
                          touchAction: 'manipulation',
                          userSelect: 'none',
                          WebkitUserSelect: 'none',
                          WebkitTouchCallout: 'none',
                        }}
                      >
                        <ChevronRight size={14} />
                      </label>
                    </div>
                  );
                })()}
              </div>
            );
          })()}



          {/* Render Current View */}
          {activeMode === 'current' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {/* Option A: Compact Unified Summary Card (Hides while searching to spotlight results) */}
              {search === '' && (
                <>
                  {(() => {
                    const filteredMonthlyShared = filteredExpenses
                      .filter(e => !e.isSettlement && e.visibility === 'shared')
                      .reduce((sum, e) => sum + e.amount, 0);

                    const filteredMonthlyPersonal = filteredExpenses
                      .filter(e => !e.isSettlement && (e.visibility === 'private' || e.visibility === 'gift') && e.paidBy === currentUser)
                      .reduce((sum, e) => sum + e.amount, 0);

                    const totalMonthSpend = Math.round(filteredMonthlyShared + filteredMonthlyPersonal);
                    const showBalanceRow = !isSolo && !(selectedOwnerships.length === 1 && selectedOwnerships[0] === 'mine');

                    const totalOwed = allTimeBalances.totalOwed;
                    const isSettled = Math.abs(totalOwed) < 1;
                    const youAreOwed = totalOwed > 0;
                    const monthShort = selectedMonth === 'all' ? 'All Time' : formatMonthLabel(selectedMonth);
                    const monthShiftMeta = selectedMonth !== 'all' ? (() => {
                      const monthBal = getActiveBalances(selectedMonth, false);
                      const monthNetA = (monthBal.paid.A - monthBal.shares.A) + (monthBal.settlements.A - monthBal.settlements.B);
                      const monthNet = currentUser === 'A' ? monthNetA : -monthNetA;
                      return { monthNet, monthNameStr: monthShort };
                    })() : null;

                    return (
                      <div className="fold-inner-card" style={{ overflow: 'hidden' }}>
                        {/* Row 1: Compact Spent Summary -> Details */}
                        <div
                          onClick={() => {
                            triggerNativeHaptic('light');
                            setShowSpendingDetail(true);
                            setSpendingDetailType('monthly');
                          }}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '0.75rem',
                            padding: '0.75rem 0.95rem',
                            cursor: 'pointer',
                          }}
                        >
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                              {hasActiveFilters
                                ? 'Spent (Filtered)'
                                : isAllTime
                                  ? 'Spent (All Time)'
                                  : isCustomDateRange
                                    ? `Spent (${formatDateCapsule(startDate)} – ${formatDateCapsule(endDate)})`
                                    : `Spent in ${monthShort}`}
                            </div>
                            {!isSolo && (
                              <div className="tabular" style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 500, marginTop: '0.12rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                Shared {cSign}{Math.round(filteredMonthlyShared).toLocaleString()}
                                {filteredMonthlyPersonal > 0 ? ` · Personal ${cSign}${Math.round(filteredMonthlyPersonal).toLocaleString()}` : ''}
                              </div>
                            )}
                          </div>

                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                            <FoldAmount value={totalMonthSpend} sign="" overridePrecision={0} fontSize="1.22rem" color="var(--text-primary)" />
                            <ChevronRight size={14} style={{ color: 'var(--text-muted)' }} />
                          </div>
                        </div>

                        {/* Row 2: Compact Balance & Inline Settle Pill -> Settlement History */}
                        {showBalanceRow && (
                          <div
                            onClick={() => {
                              triggerNativeHaptic('light');
                              setShowSettlementLedger(true);
                            }}
                            style={{
                              borderTop: '1px solid var(--fold-divider)',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: '0.65rem',
                              padding: '0.72rem 0.95rem',
                              cursor: 'pointer',
                            }}
                          >
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.4rem', flexWrap: 'wrap' }}>
                                <span style={{ fontSize: '0.78rem', fontWeight: 600, color: isSettled ? 'var(--semantic-positive)' : 'var(--text-secondary)' }}>
                                  {isSettled
                                    ? 'All settled between you'
                                    : youAreOwed
                                      ? `${partnerName} owes you`
                                      : `You owe ${partnerName}`}
                                </span>
                                {!isSettled && (
                                  <FoldAmount
                                    value={Math.round(Math.abs(totalOwed))}
                                    sign=""
                                    overridePrecision={0}
                                    fontSize="1.05rem"
                                    color="var(--text-primary)"
                                  />
                                )}
                              </div>

                              {monthShiftMeta && (
                                <div className="tabular" style={{
                                  fontSize: '0.7rem',
                                  fontWeight: 600,
                                  color: monthShiftMeta.monthNet > 0 ? 'var(--semantic-positive)' : monthShiftMeta.monthNet < 0 ? 'var(--semantic-negative)' : 'var(--text-muted)',
                                  marginTop: '0.12rem',
                                }}>
                                  {monthShiftMeta.monthNet > 0
                                    ? `+${cSign}${Math.round(monthShiftMeta.monthNet).toLocaleString()} net shift in ${monthShiftMeta.monthNameStr}`
                                    : monthShiftMeta.monthNet < 0
                                      ? `-${cSign}${Math.round(Math.abs(monthShiftMeta.monthNet)).toLocaleString()} net shift in ${monthShiftMeta.monthNameStr}`
                                      : `${cSign}0 net shift in ${monthShiftMeta.monthNameStr}`}
                                </div>
                              )}
                            </div>

                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', flexShrink: 0 }}>
                              {!isSettled && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleSettleUp();
                                  }}
                                  className="fold-pill-navy"
                                  style={{ padding: '0.32rem 0.72rem', fontSize: '0.72rem', gap: '0.28rem' }}
                                >
                                  <ArrowRightLeft size={12} />
                                  <span>Settle</span>
                                </button>
                              )}
                              <ChevronRight size={14} style={{ color: 'var(--text-muted)' }} />
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Upcoming Bills Accordion Banner */}
                  {upcomingCount > 0 && (
                    <div>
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
                                            recurringExpenseId: re.id,
                                            icon: re.icon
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
                                            {(() => {
                                              const resolved = resolveItemIcon(re, getCategoryIcon(re.category));
                                              return <CategoryIcon icon={resolved} size={isBrandIconKey(resolved) ? 19 : 16} color="var(--text-primary)" />;
                                            })()}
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
                                                recurringExpenseId: re.id,
                                                icon: re.icon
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
              {/* Inline Search + 1-Tap Quick Ownership Filter Pills Directly Above Rows */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                <div
                  className="fold-search-box"
                  style={{
                    borderRadius: '9999px',
                    height: '42px',
                    padding: '0 0.35rem 0 0.95rem',
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border-color)',
                    gap: '0.5rem',
                    width: '100%'
                  }}
                >
                  <Search size={16} color="var(--text-muted)" style={{ flexShrink: 0 }} />
                  <input
                    type="text"
                    placeholder="Search transactions"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    style={{
                      flex: 1,
                      border: 'none',
                      background: 'transparent',
                      fontSize: '0.9rem',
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
                        background: 'var(--bg-well)',
                        border: 'none',
                        borderRadius: '50%',
                        width: '24px',
                        height: '24px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'var(--text-muted)',
                        cursor: 'pointer',
                        flexShrink: 0
                      }}
                    >
                      <X size={13} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowFilterSheet(true)}
                    aria-label="Filter transactions"
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '50%',
                      background: hasAdvancedFilters ? 'var(--fold-navy-btn)' : 'var(--bg-well)',
                      border: '1px solid var(--border-color)',
                      color: hasAdvancedFilters ? '#ffffff' : 'var(--text-secondary)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      outline: 'none',
                      padding: 0,
                      flexShrink: 0,
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <Filter size={14} />
                  </button>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  {!isSolo ? (
                    <div className="fold-filter-pill-row" role="tablist" aria-label="Quick transaction filters">
                      {([
                        { id: 'all', label: 'All' },
                        { id: 'ours', label: 'Ours' },
                        { id: 'mine', label: 'Mine' },
                        { id: 'partner', label: 'Gift' }
                      ] as const).map((pill) => {
                        const isActive =
                          pill.id === 'all'
                            ? selectedOwnerships.includes('all')
                            : selectedOwnerships.length === 1 && selectedOwnerships[0] === pill.id;
                        return (
                          <button
                            key={pill.id}
                            type="button"
                            role="tab"
                            aria-selected={isActive}
                            onClick={() => {
                              triggerNativeHaptic('light');
                              if (pill.id === 'all' || isActive) {
                                setSelectedOwnerships(['all']);
                              } else {
                                setSelectedOwnerships([pill.id]);
                              }
                            }}
                            className={`fold-filter-pill ${isActive ? 'active' : ''}`}
                          >
                            {pill.label}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                      {selectedMonth === 'all' ? 'All Time' : formatMonth(selectedMonth)}
                    </span>
                  )}

                  <span className="tabular" style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-muted)', marginLeft: 'auto' }}>
                    {filteredExpenses.length} {filteredExpenses.length === 1 ? 'transaction' : 'transactions'}
                  </span>
                </div>
              </div>

              {/* Grouped Transaction List */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {dateKeys.length === 0 ? (
                  <div>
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
                        <div style={{ marginBottom: '0.5rem' }}>
                          <div className="fold-inner-card" style={{ overflow: 'hidden' }}>
                            {groupedExpenses[dateKey].map((expense, rowIdx) => {
                              const isSettlement = expense.isSettlement;
                              const cardEmoji = getCategoryIcon(expense.category);
                              const isLastRow = rowIdx === groupedExpenses[dateKey].length - 1;
                              const { hasSplit, userShare, userOriginalShare } = getUserShareDetails(expense);
                              const payerShort = expense.paidBy === currentUser ? 'You' : partnerName;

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
                                    alignItems: 'center',
                                    padding: '0.85rem 0.95rem',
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
                                  {/* Selection Checkbox */}
                                  {isSelectionMode && (
                                    <div
                                      style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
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

                                  {/* Fold-style neutral monochrome / OTT brand icon squircle */}
                                  <div
                                    className="fold-icon-squircle"
                                    style={{
                                      width: '40px',
                                      height: '40px',
                                    }}
                                  >
                                    {isSettlement ? (
                                      <ArrowRightLeft size={18} strokeWidth={1.7} />
                                    ) : (
                                      (() => {
                                        const resolved = resolveItemIcon(expense, cardEmoji);
                                        return <CategoryIcon icon={resolved} size={isBrandIconKey(resolved) ? 22 : 18} color="var(--text-primary)" />;
                                      })()
                                    )}
                                  </div>

                                  {/* Fold 2-Tier Row Body */}
                                  <div style={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                                    {/* Tier 1: Title left + Payer / Share meta right */}
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', minWidth: 0 }}>
                                      <h4 style={{
                                        fontSize: '0.96rem',
                                        fontWeight: 600,
                                        color: 'var(--text-primary)',
                                        whiteSpace: 'nowrap',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        letterSpacing: '-0.01em',
                                        margin: 0
                                      }}>
                                        {isSettlement
                                          ? (expense.paidBy === currentUser ? 'Settlement Sent' : 'Settlement Received')
                                          : expense.title}
                                      </h4>

                                      {!isSolo && (
                                        <div style={{
                                          fontSize: '0.75rem',
                                          color: 'var(--text-secondary)',
                                          fontWeight: 500,
                                          whiteSpace: 'nowrap',
                                          flexShrink: 0,
                                          display: 'flex',
                                          alignItems: 'center',
                                          gap: '0.25rem',
                                          fontVariantNumeric: 'tabular-nums'
                                        }}>
                                          {isSettlement ? (
                                            <span>{expense.paidBy === currentUser ? `To ${partnerName}` : `From ${partnerName}`}</span>
                                          ) : hasSplit ? (
                                            <>
                                              <span>{payerShort} ·</span>
                                              <User size={11} style={{ opacity: 0.75, flexShrink: 0 }} />
                                              <span>{formatMoney(userShare)}</span>
                                              {userOriginalShare !== undefined && expense.originalCurrency && expense.originalCurrency !== (household.primaryCurrencyCode || 'INR') && (
                                                <span style={{ color: 'var(--text-muted)' }}>
                                                  ({formatMoney(userOriginalShare, undefined, getCurrencySymbol(expense.originalCurrency))})
                                                </span>
                                              )}
                                            </>
                                          ) : (
                                            <span>{payerShort}</span>
                                          )}
                                        </div>
                                      )}
                                    </div>

                                    {/* Tier 2: Hero Amount left + Category & Split pills right */}
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
                                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', flexShrink: 0 }}>
                                        <FoldAmount
                                          value={expense.amount}
                                          sign={isSettlement ? (expense.paidBy === currentUser ? '-' : '+') : '-'}
                                          fontSize="1.22rem"
                                          color={isSettlement
                                            ? (expense.paidBy === currentUser ? 'var(--text-primary)' : 'var(--primary)')
                                            : 'var(--text-primary)'}
                                        />
                                        {expense.originalCurrency && expense.originalCurrency !== (household.primaryCurrencyCode || 'INR') && expense.originalAmount !== undefined && (
                                          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.08rem' }}>
                                            Total: {formatMoney(expense.originalAmount, undefined, getCurrencySymbol(expense.originalCurrency))}
                                          </div>
                                        )}
                                      </div>

                                      {!isSettlement && (
                                        <div style={{ minWidth: 0, flex: 1 }}>
                                          {renderExpensePills(expense)}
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
            </div>
          )}

          {/* Render Unified Trends View (Full-Bleed Fold Cash Flow Graph + Inline Controls) */}
          {activeMode === 'trends' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {/* Fold Edge-to-Edge Horizontally Scrollable Cash Flow Graph */}
              {(() => {
                const activeIdx =
                  selectedTrendIndex !== null && selectedTrendIndex >= 0 && selectedTrendIndex < points.length
                    ? selectedTrendIndex
                    : defaultTrendIdx;
                const activePoint = points[activeIdx];
                const hGridYs = [22, 76, 130, 184, 238];
                const hapticsEnabled = localStorage.getItem('us_finance_haptic_feedback') !== 'false';

                const activeSeries = [
                  ...(showSavedPlot ? [{ key: 'saved', pts: savedLinePts, getY: (p: typeof points[number]) => p.ySaved, color: '#13b145' }] : []),
                  ...(showSharePlot ? [{ key: 'share', pts: shareLinePts, getY: (p: typeof points[number]) => p.yShare, color: '#2c8aff' }] : []),
                  ...(showOutgoingPlot ? [{ key: 'outflow', pts: outflowLinePts, getY: (p: typeof points[number]) => p.yOutflow, color: '#f05243' }] : []),
                ];
                const trayColCount = (showSavedPlot ? 1 : 0) + (showSharePlot ? 1 : 0) + (showOutgoingPlot ? 1 : 0);

                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
                    {/* Full-Bleed Edge-to-Edge Plot Section */}
                    <div style={{ marginInline: '-1.25rem', display: 'flex', flexDirection: 'column' }}>
                      {/* Centered Floating Fold Tab-Ear Tray */}
                      {activePoint && (
                        <div
                          className="fold-tray fold-tray-centered"
                          style={{
                            gridTemplateColumns: `repeat(${Math.max(1, trayColCount)}, 1fr)`,
                            width: 'calc(100% - 2.5rem)',
                            maxWidth: '286px',
                            margin: '0 auto',
                            position: 'relative',
                            zIndex: 4,
                          }}
                        >
                          {showSavedPlot && (
                            <div className="fold-ear-col">
                              <span className="fold-ear-tab" style={{ background: '#7ae597', color: '#0b4a1e' }}>Saved</span>
                              <div className="fold-ear-body" style={{ background: '#13b145', border: '2.5px solid #7ae597' }}>
                                + {cSign}{Math.round(activePoint.saved).toLocaleString()}
                              </div>
                            </div>
                          )}
                          {showSharePlot && (
                            <div className="fold-ear-col">
                              <span className="fold-ear-tab" style={{ background: '#7bb9ff', color: '#0b3366' }}>Your Share</span>
                              <div className="fold-ear-body" style={{ background: '#2c8aff', border: '2.5px solid #7bb9ff' }}>
                                {cSign}{Math.round(activePoint.yourShare).toLocaleString()}
                              </div>
                            </div>
                          )}
                          {showOutgoingPlot && (
                            <div className="fold-ear-col">
                              <span className="fold-ear-tab" style={{ background: '#d9b5b0', color: '#4e1c17' }}>
                                {mergeOutgoingAndSaved ? 'Outgoing + Saved' : 'Outgoing'}
                              </span>
                              <div className="fold-ear-body" style={{ background: '#f05243', border: '2.5px solid #d9b5b0' }}>
                                - {cSign}{Math.round(activePoint.val).toLocaleString()}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Interactive Full-Bleed Scrollable Chart Viewport with Fixed Center Crosshair */}
                      <div style={{ position: 'relative', width: '100%', height: '272px', overflow: 'visible' }}>
                        {/* Fixed Edge-to-Edge Horizontal Gridlines */}
                        <svg
                          width="100%"
                          height="240"
                          style={{ position: 'absolute', top: 0, left: 0, right: 0, pointerEvents: 'none', zIndex: 0 }}
                        >
                          {hGridYs.map((gy) => (
                            <line
                              key={`hg-${gy}`}
                              x1="0"
                              y1={gy}
                              x2="100%"
                              y2={gy}
                              stroke="var(--fold-divider)"
                              strokeOpacity="0.72"
                              strokeWidth="1"
                            />
                          ))}
                        </svg>

                        {/* Horizontally Scrollable Timeline + Snap Columns */}
                        <div
                          ref={trendScrollRef}
                          onScroll={handleTrendScroll}
                          onTouchStart={() => {
                            prepareHapticSelection(hapticsEnabled);
                          }}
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
                            height: '272px',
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
                              height: '272px',
                              display: 'flex',
                              alignItems: 'stretch',
                              paddingLeft: `${Math.max(0, halfTrendViewport - TREND_COL_WIDTH / 2)}px`,
                              paddingRight: `${Math.max(0, halfTrendViewport - TREND_COL_WIDTH / 2)}px`,
                              boxSizing: 'border-box'
                            }}
                          >
                            {/* Snap columns + tap-to-center hit areas */}
                            {points.map((p, idx) => (
                              <label
                                key={`snap-${p.month}`}
                                htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                                role="button"
                                tabIndex={0}
                                aria-label={`Inspect ${formatMonthLabel(p.month)}`}
                                onClick={() => {
                                  if (dragScrollRef.current.moved) return;
                                  triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                                  scrollToTrendIndex(idx);
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    triggerNativeHaptic('light', hapticsEnabled);
                                    scrollToTrendIndex(idx);
                                  }
                                }}
                                style={{
                                  display: 'block',
                                  width: `${TREND_COL_WIDTH}px`,
                                  height: '272px',
                                  flexShrink: 0,
                                  scrollSnapAlign: 'center',
                                  cursor: 'pointer',
                                  userSelect: 'none',
                                  WebkitUserSelect: 'none',
                                  WebkitTouchCallout: 'none',
                                }}
                              />
                            ))}

                            {/* Foreground SVG: Vertical Gridlines, Polylines, Hollow/Filled Dots, Month Labels */}
                            <svg
                              width={totalTrendTrackWidth}
                              height={272}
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
                                  y1="0"
                                  x2={p.x}
                                  y2="238"
                                  stroke="var(--fold-divider)"
                                  strokeOpacity="0.72"
                                  strokeWidth="1"
                                />
                              ))}

                              {/* Multi-series 3px polylines & hollow/active nodes */}
                              {activeSeries.map((series) => (
                                <g key={series.key}>
                                  <polyline
                                    fill="none"
                                    stroke={series.color}
                                    strokeWidth="3"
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
                                        r={isActive ? 5.2 : 4.6}
                                        fill={isActive ? series.color : 'var(--bg-app)'}
                                        stroke={series.color}
                                        strokeWidth="3"
                                      />
                                    );
                                  })}
                                </g>
                              ))}

                              {/* Month / Year Labels cleanly below bottom gridline */}
                              {points.map((p, idx) => {
                                const isActive = idx === activeIdx;
                                return (
                                  <text
                                    key={`lbl-${p.month}`}
                                    x={p.x}
                                    y="260"
                                    textAnchor="middle"
                                    fontSize="12"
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

                        {/* Stationary Center Vertical Crosshair Line + Tray-Anchored Knob */}
                        <svg
                          width="16"
                          height="240"
                          viewBox="0 0 16 240"
                          style={{
                            position: 'absolute',
                            left: '50%',
                            top: '0px',
                            transform: 'translateX(-50%)',
                            pointerEvents: 'none',
                            zIndex: 5,
                            overflow: 'visible'
                          }}
                        >
                          <line
                            x1="8"
                            y1="0"
                            x2="8"
                            y2="238"
                            stroke="var(--text-muted)"
                            strokeOpacity="0.65"
                            strokeWidth="1.5"
                          />
                          <circle
                            cx="8"
                            cy="-1"
                            r="5.5"
                            fill="#8c95aa"
                            stroke="var(--bg-app)"
                            strokeWidth="2.2"
                          />
                        </svg>
                      </div>
                    </div>

                    {/* Single Grouped Fold Card for Graph Controls */}
                    <div className="fold-inner-card" style={{ padding: 0, overflow: 'hidden', fontFamily: 'var(--font-sans)' }}>
                      {/* Range Row */}
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '0.7rem 0.95rem',
                        }}
                      >
                        <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                          Range
                        </span>
                        <div style={{ display: 'flex', gap: '0.38rem' }}>
                          {(['monthly', 'yearly'] as const).map((mode) => {
                            const active = trendRangeMode === mode;
                            return (
                              <label
                                key={mode}
                                htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                                role="button"
                                tabIndex={0}
                                onClick={() => {
                                  triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                                  setTrendRangeMode(mode);
                                  setSelectedTrendIndex(null);
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    triggerNativeHaptic('light', hapticsEnabled);
                                    setTrendRangeMode(mode);
                                    setSelectedTrendIndex(null);
                                  }
                                }}
                                style={{
                                  padding: '0.36rem 0.82rem',
                                  borderRadius: 'var(--radius-full)',
                                  background: active ? 'var(--fold-navy-btn)' : 'var(--fold-slate-btn)',
                                  color: active ? 'var(--fold-navy-btn-text)' : 'var(--text-primary)',
                                  fontSize: '0.76rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  transition: 'all 0.16s ease',
                                  touchAction: 'manipulation',
                                  userSelect: 'none',
                                  WebkitUserSelect: 'none',
                                  WebkitTouchCallout: 'none',
                                }}
                              >
                                {mode === 'monthly' ? 'Monthly' : 'Yearly'}
                              </label>
                            );
                          })}
                        </div>
                      </div>

                      {/* For year Row (when Monthly) */}
                      {trendRangeMode === 'monthly' && (
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            padding: '0.7rem 0.95rem',
                            borderTop: '1px solid var(--fold-divider)',
                          }}
                        >
                          <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                            For year
                          </span>
                          <div
                            style={{
                              position: 'relative',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.3rem',
                              background: 'var(--fold-slate-btn)',
                              color: 'var(--text-primary)',
                              padding: '0.34rem 0.72rem',
                              borderRadius: 'var(--radius-full)',
                              fontSize: '0.76rem',
                              fontWeight: 700,
                            }}
                          >
                            <select
                              value={selectedYear}
                              onChange={(e) => {
                                triggerNativeHaptic('light', hapticsEnabled);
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

                      {/* Variables Trigger Row */}
                      <label
                        htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                          setShowGraphConfigSheet(true);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            triggerNativeHaptic('light', hapticsEnabled);
                            setShowGraphConfigSheet(true);
                          }
                        }}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '0.7rem 0.95rem',
                          borderTop: '1px solid var(--fold-divider)',
                          cursor: 'pointer',
                          touchAction: 'manipulation',
                          userSelect: 'none',
                          WebkitUserSelect: 'none',
                          WebkitTouchCallout: 'none',
                        }}
                      >
                        <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                          Variables
                        </span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.28rem' }}>
                            {showSavedPlot && <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#13b145' }} />}
                            {showSharePlot && <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#2c8aff' }} />}
                            {showOutgoingPlot && <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#f05243' }} />}
                            <span style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-secondary)', marginLeft: '0.12rem' }}>
                              {mergeOutgoingAndSaved ? 'Merged' : `${trayColCount} active`}
                            </span>
                          </div>
                          <ChevronRight size={14} style={{ color: 'var(--text-muted)' }} />
                        </div>
                      </label>
                    </div>
                  </div>
                );
              })()}

              {/* Yearly Breakdown & Merchants Drill-Down (shown directly beneath chart in Trends -> Yearly) */}
              {trendRangeMode === 'yearly' && (() => {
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
                  id: category,
                  category: getCategoryName(category),
                  amount,
                  percentage: yearlyOutflows > 0 ? (amount / yearlyOutflows) * 100 : 0,
                  color: getCategoryColor(category),
                  emoji: getCategoryIcon(category),
                }));

                return (
                  <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
                    {/* Annual Summary Fold Widget */}
                    <FoldWidget
                      icon={<Layers size={15} />}
                      title={`Annual Outflows (${selectedYear})`}
                      onHeaderClick={() => {
                        setShowSpendingDetail(true);
                        setSpendingDetailType('yearly');
                      }}
                      rightAction={
                        <button
                          type="button"
                          onClick={() => {
                            setShowSpendingDetail(true);
                            setSpendingDetailType('yearly');
                          }}
                          className="fold-tag-pill"
                          style={{ background: 'var(--bg-card)', color: 'var(--text-primary)', cursor: 'pointer' }}
                        >
                          <span>{yearlyOutflowsCount} txs</span>
                          <ChevronRight size={11} />
                        </button>
                      }
                      bodyStyle={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.85rem', cursor: 'pointer' }}
                    >
                      <div
                        onClick={() => {
                          setShowSpendingDetail(true);
                          setSpendingDetailType('yearly');
                        }}
                        style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}
                      >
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
                    </FoldWidget>

                    {/* Yearly Category Breakdown Fold Widget */}
                    <FoldWidget
                      icon={<PieChart size={15} />}
                      title={`Category Breakdown (${selectedYear})`}
                      rightAction={
                        <span className="fold-tag-pill tabular" style={{ background: 'var(--bg-card)' }}>
                          {yearlyCategories.length} cats
                        </span>
                      }
                      bodyStyle={{ padding: '0.95rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}
                    >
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
                              expandedKey={expandedDetailCategoryId}
                              onItemClick={(item) => {
                                triggerNativeHaptic('light');
                                const key = item.id || item.category;
                                setExpandedDetailCategoryId(prev => (prev === key ? null : key));
                              }}
                              renderExpanded={(item) => {
                                const catId = item.id || item.category;
                                const catExps = yearlyExpenses.filter(e => !e.isSettlement && e.category === catId);
                                const merchantMap: Record<string, { label: string; amount: number; count: number }> = {};
                                const labelMap: Record<string, { amount: number; count: number }> = {};

                                catExps.forEach(e => {
                                  const cleanTitle = (e.title || item.category).trim();
                                  const titleKey = cleanTitle.toLowerCase();
                                  if (!merchantMap[titleKey]) {
                                    merchantMap[titleKey] = { label: cleanTitle, amount: 0, count: 0 };
                                  }
                                  merchantMap[titleKey].amount += e.amount;
                                  merchantMap[titleKey].count += 1;

                                  (e.tags || []).forEach(tag => {
                                    if (!tag) return;
                                    if (!labelMap[tag]) labelMap[tag] = { amount: 0, count: 0 };
                                    labelMap[tag].amount += e.amount;
                                    labelMap[tag].count += 1;
                                  });
                                });

                                const topMerchants = Object.values(merchantMap)
                                  .sort((a, b) => b.amount - a.amount)
                                  .slice(0, 6);
                                const topLabels = Object.entries(labelMap)
                                  .sort((a, b) => b[1].amount - a[1].amount)
                                  .slice(0, 5);

                                const applyYearlyDrilldown = (opts: { searchTitle?: string; tag?: string }) => {
                                  const range = { start: `${selectedYear}-01-01`, end: `${selectedYear}-12-31` };
                                  setIsAllTime(false);
                                  setStartDate(range.start);
                                  setEndDate(range.end);
                                  setTempStartDate(range.start);
                                  setTempEndDate(range.end);
                                  setSelectedCategories([catId]);
                                  setSelectedTags(opts.tag ? [opts.tag] : []);
                                  setSearch(opts.searchTitle || '');
                                  setActiveMode('current');
                                };

                                return (
                                  <div
                                    style={{
                                      marginTop: '0.25rem',
                                      padding: '0.65rem 0.8rem',
                                      borderRadius: '14px',
                                      background: 'var(--bg-well)',
                                      display: 'flex',
                                      flexDirection: 'column',
                                      gap: '0.45rem'
                                    }}
                                  >
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                      <span style={{ fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-muted)' }}>
                                        {selectedYear} Merchants in {item.category}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => applyYearlyDrilldown({})}
                                        style={{
                                          background: 'none',
                                          border: 'none',
                                          padding: 0,
                                          fontSize: '0.72rem',
                                          fontWeight: 700,
                                          color: 'var(--accent)',
                                          cursor: 'pointer'
                                        }}
                                      >
                                        View all {catExps.length} txs →
                                      </button>
                                    </div>

                                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                                      {topMerchants.map((m, idx) => {
                                        const sharePct = item.amount > 0 ? Math.round((m.amount / item.amount) * 100) : 0;
                                        return (
                                          <button
                                            key={m.label.toLowerCase()}
                                            type="button"
                                            onClick={() => applyYearlyDrilldown({ searchTitle: m.label })}
                                            style={{
                                              display: 'flex',
                                              justifyContent: 'space-between',
                                              alignItems: 'center',
                                              background: 'transparent',
                                              border: 'none',
                                              borderTop: idx > 0 ? '1px solid var(--fold-divider)' : 'none',
                                              padding: '0.46rem 0.1rem',
                                              cursor: 'pointer',
                                              textAlign: 'left',
                                              gap: '0.5rem'
                                            }}
                                          >
                                            <div style={{ minWidth: 0, flex: 1 }}>
                                              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                {m.label}
                                              </div>
                                              <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                                                {m.count} {m.count === 1 ? 'tx' : 'txs'} · {sharePct}% of {item.category}
                                              </div>
                                            </div>
                                            <span className="tabular" style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-primary)', flexShrink: 0 }}>
                                              {cSign}{Math.round(m.amount).toLocaleString()}
                                            </span>
                                          </button>
                                        );
                                      })}
                                    </div>

                                    {topLabels.length > 0 && (
                                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.32rem', paddingTop: '0.35rem', borderTop: '1px solid var(--fold-divider)' }}>
                                        <span style={{ fontSize: '0.66rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-muted)' }}>
                                          By Labels
                                        </span>
                                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                                          {topLabels.map(([tag, info]) => (
                                            <button
                                              key={tag}
                                              type="button"
                                              onClick={() => applyYearlyDrilldown({ tag })}
                                              className="fold-tag-pill"
                                              style={{ background: 'var(--bg-card)', cursor: 'pointer', fontSize: '0.71rem', padding: '0.24rem 0.6rem' }}
                                            >
                                              <span>#{tag}</span>
                                              <span className="tabular" style={{ fontWeight: 800, color: 'var(--text-primary)' }}>
                                                {cSign}{Math.round(info.amount).toLocaleString()}
                                              </span>
                                            </button>
                                          ))}
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                );
                              }}
                            />
                          </>
                        )}
                    </FoldWidget>
                  </div>
                );
              })()}

              {/* Past Month / Year Cashflow Summary Fold Widget */}
              {(() => {
                const summaryRows = [...chartData]
                  .filter(d => trendRangeMode === 'yearly' || d.month <= todayMonthStr || d.outflow > 0 || d.saved > 0)
                  .reverse();
                const activeMonthsCount = summaryRows.filter(r => r.outflow > 0 || r.saved > 0).length;
                const monthlyAvgOutflow = activeMonthsCount > 0
                  ? Math.round(summaryRows.reduce((s, r) => s + r.outflow, 0) / activeMonthsCount)
                  : 0;
                const activeChartMonth = points[selectedTrendIndex !== null && selectedTrendIndex >= 0 && selectedTrendIndex < points.length ? selectedTrendIndex : defaultTrendIdx]?.month;

                return (
                  <FoldWidget
                    icon={<Calendar size={15} />}
                    title={trendRangeMode === 'monthly' ? 'Monthly Summary' : 'Yearly Summary History'}
                    rightAction={
                      trendRangeMode === 'monthly' && monthlyAvgOutflow > 0 ? (
                        <span className="fold-tag-pill tabular" style={{ background: 'var(--bg-card)', color: 'var(--text-secondary)' }}>
                          Avg {cSign}{monthlyAvgOutflow.toLocaleString()}/mo
                        </span>
                      ) : (
                        <span className="fold-tag-pill tabular" style={{ background: 'var(--bg-card)' }}>
                          {summaryRows.length}
                        </span>
                      )
                    }
                    bodyStyle={{ padding: '0.15rem 1rem', display: 'flex', flexDirection: 'column' }}
                  >
                    {summaryRows.length === 0 ? (
                      <div style={{ padding: '1.5rem 0.5rem', textAlign: 'center', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        No cash flow history recorded for {selectedYear} yet.
                      </div>
                    ) : (
                      summaryRows.map((d, idx, arr) => {
                        const isMonth = d.month.includes('-');
                        const isHighlighted = isMonth ? d.month === activeChartMonth : d.month === selectedYear;
                        const displayTitle = isMonth
                          ? (() => {
                            const [year, month] = d.month.split('-');
                            const monthDate = new Date(parseInt(year, 10), parseInt(month, 10) - 1, 1);
                            return monthDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
                          })()
                          : `Year ${d.month}`;
                        const isLast = idx === arr.length - 1;
                        const metaParts: React.ReactNode[] = [];
                        if (d.saved > 0) {
                          metaParts.push(
                            <span key="saved" style={{ color: 'var(--semantic-positive)', fontWeight: 600 }}>
                              +{cSign}{Math.round(d.saved).toLocaleString()} saved
                            </span>
                          );
                        }
                        if (!isSolo && d.yourShare > 0) {
                          metaParts.push(
                            <span key="share">
                              Your share {cSign}{Math.round(d.yourShare).toLocaleString()}
                            </span>
                          );
                        }

                        return (
                          <div
                            key={d.month}
                            onClick={() => {
                              triggerNativeHaptic('light');
                              if (isMonth) {
                                setSelectedMonth(d.month);
                                setActiveMode('current');
                              } else {
                                setSelectedYear(d.month);
                                setSelectedTrendIndex(null);
                              }
                            }}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              padding: '0.8rem 0',
                              borderBottom: isLast ? 'none' : '1px solid var(--fold-divider)',
                              cursor: 'pointer',
                              gap: '0.75rem',
                            }}
                          >
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.16rem', minWidth: 0 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                                <span style={{ fontSize: '0.86rem', fontWeight: 700, color: isHighlighted ? 'var(--accent)' : 'var(--text-primary)' }}>
                                  {displayTitle}
                                </span>
                                {isHighlighted && (
                                  <span style={{ fontSize: '0.62rem', fontWeight: 700, color: 'var(--accent)', background: 'var(--accent-light)', padding: '0.12rem 0.45rem', borderRadius: '999px' }}>
                                    Selected
                                  </span>
                                )}
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem', fontSize: '0.69rem', color: 'var(--text-muted)' }}>
                                {metaParts.length > 0 ? (
                                  metaParts.map((part, pIdx) => (
                                    <React.Fragment key={pIdx}>
                                      {pIdx > 0 && <span>·</span>}
                                      {part}
                                    </React.Fragment>
                                  ))
                                ) : (
                                  <span>{d.outflow > 0 ? 'Tap to inspect transactions' : 'No activity'}</span>
                                )}
                              </div>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexShrink: 0 }}>
                              <FoldAmount value={Math.round(d.outflow)} sign="" overridePrecision={0} fontSize="0.96rem" />
                              <ChevronRight size={14} style={{ color: 'var(--text-muted)' }} />
                            </div>
                          </div>
                        );
                      })
                    )}
                  </FoldWidget>
                );
              })()}
            </div>
          )}
        </>
      )}

      {/* Portaled Overlays (Modals & Bottom Sheet) to avoid positioning contexts inside scroll contents */}
      {shellElement ? (
        createPortal(
          <>
            {/* Custom Date Range Fold Bottom Sheet */}
            <div
              className={`bottom-sheet-backdrop ${showDatePicker ? 'show' : ''}`}
              onClick={() => {
                setShowDatePicker(false);
                setTempStartDate(startDate);
                setTempEndDate(endDate);
              }}
              style={{ zIndex: 115 }}
            />
            <div
              className={`bottom-sheet-panel ${showDatePicker ? 'show' : ''}`}
              onClick={(e) => e.stopPropagation()}
              style={{ padding: '1rem 1.15rem 1.75rem 1.15rem', zIndex: 116 }}
            >
              <div className="bottom-sheet-grab" />

              {/* Signature Fold [✕] Title [✓] Header */}
              <div className="fold-sheet-header" style={{ marginBottom: '0.85rem' }}>
                <button
                  type="button"
                  onClick={() => {
                    setShowDatePicker(false);
                    setTempStartDate(startDate);
                    setTempEndDate(endDate);
                  }}
                  aria-label="Cancel date range"
                  className="fold-circle-close-btn"
                >
                  <X size={16} />
                </button>
                <div className="fold-sheet-title-wrap">
                  <h3 className="fold-sheet-title">Date Range</h3>
                  <p className="fold-sheet-subtitle">Filter transactions by period</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (tempStartDate && tempEndDate) {
                      const nextStart = tempStartDate <= tempEndDate ? tempStartDate : tempEndDate;
                      const nextEnd = tempStartDate <= tempEndDate ? tempEndDate : tempStartDate;
                      setStartDate(nextStart);
                      setEndDate(nextEnd);
                      setTempStartDate(nextStart);
                      setTempEndDate(nextEnd);
                      setIsAllTime(false);
                      setShowDatePicker(false);
                      triggerNativeHaptic('light');
                    }
                  }}
                  aria-label="Apply date range"
                  className="fold-circle-confirm-btn"
                >
                  <Check size={16} />
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                {/* Grouped Hairline-Divided From / To Card */}
                <div className="fold-inner-card" style={{ overflow: 'hidden', display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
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
                      borderRight: '1px solid var(--fold-divider)',
                      padding: '0.85rem 0.95rem',
                      textAlign: 'left',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.2rem'
                    }}
                  >
                    <span style={{ fontSize: '0.66rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)' }}>
                      From
                    </span>
                    <div className="tabular" style={{ display: 'flex', alignItems: 'center', gap: '0.38rem', fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                      <Calendar size={14} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                      <span>
                        {tempStartDate ? new Date(tempStartDate + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Select'}
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      const selected = await globalShowDatePicker(tempEndDate, 'Select End Date', 'Choose the end of your search range');
                      if (selected) setTempEndDate(selected);
                    }}
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: '0.85rem 0.95rem',
                      textAlign: 'left',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.2rem'
                    }}
                  >
                    <span style={{ fontSize: '0.66rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)' }}>
                      To
                    </span>
                    <div className="tabular" style={{ display: 'flex', alignItems: 'center', gap: '0.38rem', fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                      <Calendar size={14} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                      <span>
                        {tempEndDate ? new Date(tempEndDate + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Select'}
                      </span>
                    </div>
                  </button>
                </div>

                {/* Quick 1-Tap Presets */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                  <span style={{ fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)', paddingLeft: '0.15rem' }}>
                    Quick Presets
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                    {(() => {
                      const today = new Date();
                      const curYear = String(today.getFullYear());
                      const prevYear = String(today.getFullYear() - 1);
                      const curMonthStr = getLocalDateString().substring(0, 7);
                      const curMonthRange = getMonthRange(curMonthStr);
                      const presets = [
                        { label: 'This Month', start: curMonthRange.start, end: curMonthRange.end },
                        { label: `This Year (${curYear})`, start: `${curYear}-01-01`, end: `${curYear}-12-31` },
                        { label: `Last Year (${prevYear})`, start: `${prevYear}-01-01`, end: `${prevYear}-12-31` }
                      ];
                      return (
                        <>
                          {presets.map((p) => {
                            const isActive = !isAllTime && startDate === p.start && endDate === p.end;
                            return (
                              <button
                                key={p.label}
                                type="button"
                                onClick={() => {
                                  triggerNativeHaptic('light');
                                  setStartDate(p.start);
                                  setEndDate(p.end);
                                  setTempStartDate(p.start);
                                  setTempEndDate(p.end);
                                  setIsAllTime(false);
                                  setShowDatePicker(false);
                                }}
                                className={isActive ? 'fold-pill-navy' : 'fold-pill-slate'}
                                style={{ padding: '0.42rem 0.85rem', fontSize: '0.74rem' }}
                              >
                                {p.label}
                              </button>
                            );
                          })}
                          <button
                            type="button"
                            onClick={() => {
                              triggerNativeHaptic('light');
                              setIsAllTime(true);
                              setShowDatePicker(false);
                            }}
                            className={isAllTime ? 'fold-pill-navy' : 'fold-pill-slate'}
                            style={{ padding: '0.42rem 0.85rem', fontSize: '0.74rem' }}
                          >
                            All Time
                          </button>
                        </>
                      );
                    })()}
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

              <div className="fold-sheet-header">
                <button
                  type="button"
                  onClick={() => setShowFilterSheet(false)}
                  aria-label="Close filters"
                  className="fold-circle-close-btn"
                >
                  <X size={16} />
                </button>
                <div className="fold-sheet-title-wrap">
                  <h3 className="fold-sheet-title">Advanced Filters</h3>
                  <p className="fold-sheet-subtitle">Combine multiple dimensions</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowFilterSheet(false)}
                  aria-label="Apply filters"
                  className="fold-circle-confirm-btn"
                >
                  <Check size={16} />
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
                            <CategoryIcon icon={resolveAccountIcon(acc)} size={14} />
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

              <div className="fold-sheet-header">
                <button
                  type="button"
                  onClick={() => setShowSettleUpForm(false)}
                  aria-label="Close settle up"
                  className="fold-circle-close-btn"
                >
                  <X size={16} />
                </button>
                <div className="fold-sheet-title-wrap">
                  <h3 className="fold-sheet-title">Settle Up Ledger</h3>
                  <p className="fold-sheet-subtitle">Record a cash transfer between partners</p>
                </div>
                <span style={{ width: '36px' }} />
              </div>

              <form onSubmit={handleSaveSettlement} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                {/* Hero balance summary */}
                <div>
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

                <div className="fold-sheet-sticky-footer">
                  <button
                    type="submit"
                    className="fold-pill-navy"
                    style={{
                      width: '100%',
                      padding: '0.72rem 1rem',
                      fontSize: '0.82rem',
                      justifyContent: 'center',
                      gap: '0.4rem'
                    }}
                  >
                    <ArrowRightLeft size={14} />
                    <span>Log Settlement</span>
                  </button>
                </div>
              </form>
            </div>

            {/* Receipt Preview Modal */}
            <ReceiptPreviewModal
              imageUrl={previewReceiptUrl}
              onClose={() => setPreviewReceiptUrl(null)}
              title={previewReceiptTitle}
            />

            {/* Floating Selection Action Panel */}
            {isSelectionMode && (() => {
              const allFilteredSelected =
                filteredExpenses.length > 0 &&
                filteredExpenses.every(e => selectedExpenseIds.includes(e.id));

              const catFreqMap = buildFrequencyMap(expenses, e => e.category);
              const bulkCategoryItems: FoldPickerItem[] = sortByFrequency(
                categories.filter(c => !c.isArchived),
                '',
                catFreqMap
              ).map(cat => ({
                id: cat.id,
                label: cat.name,
                icon: cat.icon,
                keywords: cat.name,
              }));

              const spaceFreqMap = buildFrequencyMap(expenses, e => e.bucketId);
              const bulkSpaceItems: FoldPickerItem[] = sortByFrequency(
                buckets.filter(b => b.status === 'active'),
                '',
                spaceFreqMap
              ).map(b => ({
                id: b.id,
                label: b.name,
                icon: b.icon || '📂',
                subtitle: b.type === 'personal' ? 'Personal Space' : 'Shared Space',
                keywords: b.name,
              }));

              const hasSelected = selectedExpenseIds.length > 0;
              const incomeAvailable = household.incomeA > 0 && household.incomeB > 0;

              return (
                <>
                  <div
                    style={{
                      position: 'fixed',
                      bottom: onBack ? '18px' : '88px',
                      left: 0,
                      right: 0,
                      display: 'flex',
                      justifyContent: 'center',
                      pointerEvents: 'none',
                      zIndex: 990,
                    }}
                  >
                    <div
                      style={{
                        width: 'calc(100% - 1.8rem)',
                        maxWidth: '440px',
                        boxShadow: 'var(--shadow-lg)',
                        pointerEvents: 'auto',
                        animation: 'slideUp 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
                      }}
                    >
                      <div
                        className="fold-inner-card"
                        style={{
                          padding: '0.78rem 0.9rem',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.62rem',
                        }}
                      >
                        {/* Row 1: Selection Summary + Select All + Done */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 }}>
                            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
                              {selectedExpenseIds.length} selected
                            </span>
                            {hasSelected && (
                              <span style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>·</span>
                            )}
                            {hasSelected && (
                              <FoldAmount
                                value={Math.round(selectedExpensesSum)}
                                sign=""
                                overridePrecision={0}
                                fontSize="0.86rem"
                                color="var(--text-primary)"
                              />
                            )}
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                            {filteredExpenses.length > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  triggerNativeHaptic('light', isHapticEnabled());
                                  if (allFilteredSelected) {
                                    setSelectedExpenseIds([]);
                                  } else {
                                    setSelectedExpenseIds(filteredExpenses.map(e => e.id));
                                  }
                                }}
                                className="fold-pill-slate"
                                style={{ padding: '0.34rem 0.72rem', fontSize: '0.72rem' }}
                              >
                                {allFilteredSelected ? 'Clear' : 'Select all'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                triggerNativeHaptic('light', isHapticEnabled());
                                exitSelectionMode();
                              }}
                              className="fold-pill-slate"
                              style={{ padding: '0.34rem 0.72rem', fontSize: '0.72rem' }}
                            >
                              Done
                            </button>
                          </div>
                        </div>

                        <div className="fold-hairline" />

                        {/* Row 2: Bulk Action Pills (Category, Space, Split/Type, Delete) */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.42rem', overflowX: 'auto', scrollbarWidth: 'none' }}>
                          <button
                            type="button"
                            disabled={!hasSelected}
                            onClick={async () => {
                              triggerNativeHaptic('light', isHapticEnabled());
                              const targets = await ensureEditableSelection();
                              if (targets) setBulkActionMode('category');
                            }}
                            className="fold-pill-slate"
                            style={{
                              flex: 1,
                              justifyContent: 'center',
                              padding: '0.45rem 0.6rem',
                              fontSize: '0.72rem',
                              gap: '0.3rem',
                              opacity: hasSelected ? 1 : 0.45,
                              cursor: hasSelected ? 'pointer' : 'not-allowed',
                            }}
                          >
                            <LayoutGrid size={13} />
                            <span>Category</span>
                          </button>

                          <button
                            type="button"
                            disabled={!hasSelected}
                            onClick={async () => {
                              triggerNativeHaptic('light', isHapticEnabled());
                              const targets = await ensureEditableSelection();
                              if (targets) setBulkActionMode('space');
                            }}
                            className="fold-pill-slate"
                            style={{
                              flex: 1,
                              justifyContent: 'center',
                              padding: '0.45rem 0.6rem',
                              fontSize: '0.72rem',
                              gap: '0.3rem',
                              opacity: hasSelected ? 1 : 0.45,
                              cursor: hasSelected ? 'pointer' : 'not-allowed',
                            }}
                          >
                            <Folder size={13} />
                            <span>{UI_TERMINOLOGY.bucket}</span>
                          </button>

                          {!isSolo && (
                            <button
                              type="button"
                              disabled={!hasSelected}
                              onClick={async () => {
                                triggerNativeHaptic('light', isHapticEnabled());
                                const targets = await ensureEditableSelection();
                                if (targets) {
                                  setBulkOwnership('ours');
                                  setBulkSplitMethod(
                                    household.mode === 'income-based' && incomeAvailable ? 'income' : 'equal'
                                  );
                                  setBulkActionMode('split');
                                }
                              }}
                              className="fold-pill-slate"
                              style={{
                                flex: 1,
                                justifyContent: 'center',
                                padding: '0.45rem 0.6rem',
                                fontSize: '0.72rem',
                                gap: '0.3rem',
                                opacity: hasSelected ? 1 : 0.45,
                                cursor: hasSelected ? 'pointer' : 'not-allowed',
                              }}
                            >
                              <Scale size={13} />
                              <span>Split</span>
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={!hasSelected}
                            onClick={handleBulkDelete}
                            style={{
                              padding: '0.45rem 0.72rem',
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              borderRadius: 'var(--radius-full)',
                              background: 'var(--semantic-negative-bg)',
                              border: '1px solid var(--semantic-negative-border)',
                              color: 'var(--semantic-negative)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '0.28rem',
                              opacity: hasSelected ? 1 : 0.45,
                              cursor: hasSelected ? 'pointer' : 'not-allowed',
                              flexShrink: 0,
                            }}
                          >
                            <Trash2 size={13} />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Bulk Category Picker */}
                  <FoldPickerSheet
                    isOpen={bulkActionMode === 'category'}
                    onClose={() => setBulkActionMode(null)}
                    title="Bulk Set Category"
                    subtitle={`Updating ${editableSelectedExpenses.length} transaction${editableSelectedExpenses.length === 1 ? '' : 's'}`}
                    mode="grid"
                    items={bulkCategoryItems}
                    selectedId=""
                    onSelect={(catId) => {
                      void handleBulkCategorySelect(catId);
                    }}
                    searchPlaceholder="Search categories..."
                  />

                  {/* Bulk Space Picker */}
                  <FoldPickerSheet
                    isOpen={bulkActionMode === 'space'}
                    onClose={() => setBulkActionMode(null)}
                    title={`Move to ${UI_TERMINOLOGY.bucket}`}
                    subtitle={`Moving ${editableSelectedExpenses.length} transaction${editableSelectedExpenses.length === 1 ? '' : 's'}`}
                    mode="list"
                    items={bulkSpaceItems}
                    selectedId=""
                    onSelect={(bId) => {
                      void handleBulkSpaceSelect(bId);
                    }}
                    searchPlaceholder={`Search ${UI_TERMINOLOGY.bucketPluralLower}...`}
                  />

                  {/* Bulk Type & Split Sheet */}
                  {shellElement && bulkActionMode === 'split' && createPortal(
                    <>
                      <div
                        className="bottom-sheet-backdrop show"
                        onClick={() => setBulkActionMode(null)}
                        style={{ zIndex: 1200 }}
                      />
                      <div
                        className="bottom-sheet-panel show"
                        onClick={(e) => e.stopPropagation()}
                        style={{ padding: '0.9rem 1.15rem 1.75rem 1.15rem', zIndex: 1201 }}
                      >
                        <div className="bottom-sheet-grab" />
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '0.2rem' }}>
                          <div className="fold-sheet-header" style={{ marginBottom: '0.1rem' }}>
                            <button
                              type="button"
                              onClick={() => {
                                triggerNativeHaptic('light', isHapticEnabled());
                                setBulkActionMode(null);
                              }}
                              aria-label="Close bulk split editor"
                              className="fold-circle-close-btn"
                            >
                              <X size={16} />
                            </button>
                            <div className="fold-sheet-title-wrap">
                              <h3 className="fold-sheet-title">Bulk Type &amp; Split</h3>
                              <p className="fold-sheet-subtitle">
                                Apply to {editableSelectedExpenses.length} transaction{editableSelectedExpenses.length === 1 ? '' : 's'}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => void handleApplyBulkSplit()}
                              aria-label="Apply bulk split"
                              className="fold-circle-confirm-btn"
                            >
                              <Check size={16} />
                            </button>
                          </div>

                          <div className="fold-inner-card" style={{ padding: '0.9rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                              <span style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                Transaction Type
                              </span>
                              <div className="segment-tabs" style={{ display: 'flex', width: '100%' }}>
                                {([
                                  { id: 'ours', label: 'Ours' },
                                  { id: 'mine', label: 'Mine' },
                                  { id: 'partner', label: 'Gift' },
                                ] as const).map(opt => (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => {
                                      triggerNativeHaptic('light', isHapticEnabled());
                                      setBulkOwnership(opt.id);
                                    }}
                                    className={`segment-tab ${bulkOwnership === opt.id ? 'active' : ''}`}
                                    style={{ flex: 1, border: 'none', padding: '0.42rem 0', fontSize: '0.78rem', cursor: 'pointer' }}
                                  >
                                    {opt.label}
                                  </button>
                                ))}
                              </div>
                            </div>

                            {bulkOwnership === 'ours' && (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', paddingTop: '0.35rem', borderTop: '1px solid var(--fold-divider)' }}>
                                <span style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                  Split Method
                                </span>
                                <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                                  {([
                                    { id: 'equal', label: '50/50', disabled: false },
                                    { id: 'income', label: 'Income', disabled: !incomeAvailable },
                                    { id: 'none', label: 'No Split', disabled: false },
                                  ] as const).map(opt => {
                                    const active = bulkSplitMethod === opt.id;
                                    return (
                                      <button
                                        key={opt.id}
                                        type="button"
                                        disabled={opt.disabled}
                                        onClick={() => {
                                          if (opt.disabled) return;
                                          triggerNativeHaptic('light', isHapticEnabled());
                                          setBulkSplitMethod(opt.id);
                                        }}
                                        className={active ? 'fold-pill-navy' : 'fold-pill-slate'}
                                        style={{
                                          flex: 1,
                                          justifyContent: 'center',
                                          padding: '0.45rem 0.7rem',
                                          fontSize: '0.76rem',
                                          opacity: opt.disabled ? 0.45 : 1,
                                          cursor: opt.disabled ? 'not-allowed' : 'pointer',
                                        }}
                                      >
                                        {active && <Check size={12} />}
                                        <span>{opt.label}</span>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => void handleApplyBulkSplit()}
                            className="fold-pill-navy"
                            style={{ width: '100%', padding: '0.8rem', fontSize: '0.85rem', justifyContent: 'center', gap: '0.4rem' }}
                          >
                            <Check size={15} />
                            <span>Apply to {editableSelectedExpenses.length} Transaction{editableSelectedExpenses.length === 1 ? '' : 's'}</span>
                          </button>
                        </div>
                      </div>
                    </>,
                    shellElement
                  )}
                </>
              );
            })()}

            {/* Fold Read-First Transaction Detail Sheet with Inline Editing */}
            {detailExpenseId && (() => {
              const detailIndex = filteredExpenses.findIndex(e => e.id === detailExpenseId);
              const detailExpense = detailIndex >= 0 ? filteredExpenses[detailIndex] : expenses.find(e => e.id === detailExpenseId);
              const hasPrev = detailIndex > 0;
              const hasNext = detailIndex >= 0 && detailIndex < filteredExpenses.length - 1;

              return (
                <TransactionDetailSheet
                  expense={detailExpense || null}
                  onClose={() => setDetailExpenseId(null)}
                  hasPrev={hasPrev}
                  hasNext={hasNext}
                  onPrev={() => hasPrev && setDetailExpenseId(filteredExpenses[detailIndex - 1].id)}
                  onNext={() => hasNext && setDetailExpenseId(filteredExpenses[detailIndex + 1].id)}
                  onEditExpense={onEditExpense}
                  onPreviewReceipt={(url, title) => {
                    setPreviewReceiptUrl(url);
                    setPreviewReceiptTitle(title);
                  }}
                />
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
              {...graphConfigSwipe.dragHandlers}
              style={{ padding: '0.85rem 1.15rem 2rem 1.15rem', zIndex: 131, ...graphConfigSwipe.dragStyle }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bottom-sheet-grab" />
              {showGraphConfigSheet && (() => {
                const activeVarCount =
                  (showSavedSeries && !mergeOutgoingAndSaved ? 1 : 0) +
                  (!isSolo && showShareSeries ? 1 : 0) +
                  (showOutgoingSeries || mergeOutgoingAndSaved ? 1 : 0);

                const renderFoldSwitch = (checked: boolean, onToggle: () => void, disabled = false) => (
                  <FoldSwitch
                    checked={checked}
                    disabled={disabled}
                    onChange={() => onToggle()}
                  />
                );

                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1.05rem', marginTop: '0.25rem' }}>
                    {/* Signature Circular [✕] & [✓] Header */}
                    <div className="fold-sheet-header" style={{ marginBottom: '0.15rem' }}>
                      <button
                        type="button"
                        onClick={() => setShowGraphConfigSheet(false)}
                        aria-label="Close graph variables"
                        className="fold-circle-close-btn"
                      >
                        <X size={16} />
                      </button>
                      <div className="fold-sheet-title-wrap">
                        <h3 className="fold-sheet-title">Graph Variables</h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowGraphConfigSheet(false)}
                        aria-label="Done graph variables"
                        className="fold-circle-confirm-btn"
                      >
                        <Check size={16} />
                      </button>
                    </div>

                    {/* Variables Section */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                      <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)', paddingLeft: '0.2rem' }}>
                        Variables
                      </span>
                      <div>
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
                      <div>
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
