import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useApp, CategoryIcon, resolveItemIcon, resolveAccountIcon, isBrandIconKey } from '../context/AppContext';
import { UI_TERMINOLOGY, getCurrencySymbol, AVAILABLE_CURRENCIES } from '../constants/appConfig';
import { type Account, type Expense, type OwnershipType, type VisibilityType, type SplitMethod } from '../types';
import { Camera, Save, X, Calendar, Folder, LayoutGrid, Pencil, Repeat, Scale, MessageSquare, Trash2, ArrowLeft, Check, Tag, ChevronDown, ChevronRight, ChevronUp, Loader2, RefreshCw, CreditCard, User, Users, Smile } from 'lucide-react';
import { formatNumberString } from '../utils/numberHelpers';
import { getLocalDateString, getYesterdayLocalDateString, isRecurringVisibleToUser } from '../utils/dateHelpers';
import { ReceiptPreviewModal } from './ReceiptPreviewModal';
import { FoldPickerSheet, type FoldPickerItem } from './FoldPickerSheet';
import { FoldSwitch } from './FoldSwitch';
import { FoldReceiptIcon } from './TransactionDetailSheet';
import { isPdfReceipt, readReceiptFileAsDataUrl, RECEIPT_ACCEPT } from '../utils/receiptHelpers';
import { buildFrequencyMap, getQuickPickSlice, sortByFrequency } from '../utils/pickerHelpers';
import { supabase } from '../utils/supabaseClient';
import { upsertLearnedMerchantRule } from '../utils/merchantRuleLearning';
import { IOS_HAPTIC_SWITCH_ID, type HapticType, type HapticOptions } from '../utils/nativeHaptics';

/** Leading icon + label cell matching Fold's TransactionDetailSheet rows (0.84rem, 600). */
const FormRowLabel: React.FC<{ icon: React.ReactNode; label: string }> = ({ icon, label }) => (
  <span
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: '0.58rem',
      fontSize: '0.84rem',
      color: 'var(--text-primary)',
      fontWeight: 600,
      flexShrink: 0,
    }}
  >
    <span style={{ display: 'inline-flex', color: 'var(--text-primary)', flexShrink: 0 }}>{icon}</span>
    <span>{label}</span>
  </span>
);

interface FoldSegmentOption<T extends string> {
  key: T;
  label: string;
  disabled?: boolean;
}

/** Crisp Fold segmented pill tray matching cash flow & filter sheets. */
function FoldSegmentControl<T extends string>({
  options,
  value,
  onChange,
  disabled = false,
  onHaptic,
}: {
  options: FoldSegmentOption<T>[];
  value: T;
  onChange: (key: T) => void;
  disabled?: boolean;
  onHaptic?: () => void;
}) {
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '3px',
        padding: '3px',
        borderRadius: '11px',
        background: 'var(--bg-well)',
        opacity: disabled ? 0.55 : 1,
      }}
    >
      {options.map((opt) => {
        const isSelected = value === opt.key;
        const isDisabled = disabled || opt.disabled;
        return (
          <button
            key={opt.key}
            type="button"
            disabled={isDisabled}
            onClick={() => {
              if (isDisabled) return;
              onHaptic?.();
              onChange(opt.key);
            }}
            style={{
              padding: '0.32rem 0.68rem',
              borderRadius: '8px',
              border: 'none',
              background: isSelected ? 'var(--fold-navy-btn)' : 'transparent',
              color: isSelected ? 'var(--fold-navy-btn-text)' : 'var(--text-secondary)',
              fontSize: '0.76rem',
              fontWeight: 600,
              fontFamily: 'var(--font-sans)',
              cursor: isDisabled ? 'not-allowed' : 'pointer',
              opacity: opt.disabled && !disabled ? 0.4 : 1,
              whiteSpace: 'nowrap',
              transition: 'background 0.16s ease, color 0.16s ease',
              boxShadow: isSelected ? '0 1px 2px rgba(10, 38, 91, 0.12)' : 'none',
              touchAction: 'manipulation',
            }}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

const NUMPAD_KEYS: Array<{ key: string; isOperator?: boolean; isBackspace?: boolean }> = [
  { key: '7' },
  { key: '8' },
  { key: '9' },
  { key: '÷', isOperator: true },
  { key: '4' },
  { key: '5' },
  { key: '6' },
  { key: '×', isOperator: true },
  { key: '1' },
  { key: '2' },
  { key: '3' },
  { key: '-', isOperator: true },
  { key: '0' },
  { key: '.' },
  { key: '⌫', isOperator: true, isBackspace: true },
  { key: '+', isOperator: true },
];

const isAccountValidForPayer = (acc: Account | undefined, payer: 'A' | 'B'): boolean =>
  Boolean(acc && acc.status === 'active' && (acc.owner === 'joint' || acc.owner === payer));

const findDefaultAccountIdForPayer = (accounts: Account[], payer: 'A' | 'B', autoSelect: boolean): string => {
  if (!autoSelect) return '';
  const defaultAcc = accounts.find(
    (a) => a.status === 'active' && a.defaultForPayer === payer && (a.owner === 'joint' || a.owner === payer)
  );
  return defaultAcc ? defaultAcc.id : '';
};

interface ExpenseFormProps {
  expenseId?: string; // If editing
  prefilledData?: Partial<Expense> & { emailRawMerchant?: string }; // If creating from template
  onClose: () => void;
  triggerHaptic?: (type?: HapticType, options?: HapticOptions) => void;
  hapticEnabled?: boolean;
  onOpenIconPicker?: (currentIcon: string, color: string, callback: (emoji: string) => void, onReset?: () => void) => void;
}

export const ExpenseForm: React.FC<ExpenseFormProps> = ({ expenseId, prefilledData, onClose, triggerHaptic, hapticEnabled = true, onOpenIconPicker }) => {
  const { 
    currentUser, 
    household, 
    expenses, 
    buckets,
    categories, 
    addExpense, 
    editExpense,
    deleteExpense,
    showAlert,
    showConfirm,
    showDatePicker,
    useCollapsibleLayout,
    showFormNotes,
    showFormTags,
    showFormReceipts,
    showFormSplits,
    showFormDatePayer,
    accounts,
    accountsWarningThreshold,
    accountsAutoSelect,
    isLocalMode,
    uploadReceipt,
    profile,
    recurringExpenses
  } = useApp();

  const isSolo = profile?.status === 'solo';

  const isEditing = !!expenseId;
  const editingExpense = isEditing ? expenses.find(e => e.id === expenseId) : null;
  const cSign = household.currency || '₹';

  // Form states
  const [amount, setAmount] = useState<string>('');
  const [title, setTitle] = useState<string>('');
  const [customIcon, setCustomIcon] = useState<string | undefined>(() => editingExpense?.icon || prefilledData?.icon || undefined);
  const [category, setCategory] = useState<string>(() => {
    if (prefilledData && prefilledData.category) {
      const matched = categories.find(c => 
        c.id === prefilledData.category || 
        c.name.toLowerCase() === prefilledData.category!.toLowerCase()
      );
      if (matched) return matched.id;
    }
    const defaultCat = categories.find(c => !c.isArchived && c.name.toLowerCase() === 'groceries')
      || categories.find(c => !c.isArchived)
      || categories[0];
    return defaultCat ? defaultCat.id : 'cat-groceries';
  });
  const [date, setDate] = useState<string>(() => {
    if (prefilledData && prefilledData.date) {
      return prefilledData.date;
    }
    return getLocalDateString();
  });
  const [notes, setNotes] = useState<string>('');
  const [receipt, setReceipt] = useState<string>('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [paidBy, setPaidBy] = useState<'A' | 'B'>(() => editingExpense?.paidBy || prefilledData?.paidBy || currentUser);
  const [ownership, setOwnership] = useState<OwnershipType>('ours');
  const [visibility, setVisibility] = useState<VisibilityType>('shared');
  const [splitMethod, setSplitMethod] = useState<SplitMethod>(() => {
    if (household.incomeA === 0 || household.incomeB === 0) return 'equal';
    return household.mode === 'income-based' ? 'income' : 'equal';
  });
  const [bucketId, setBucketId] = useState<string>(() => {
    return prefilledData?.bucketId || editingExpense?.bucketId || 'b-1';
  });
  const primaryCurrency = household.primaryCurrencyCode || 'INR';
  const [expenseCurrency, setExpenseCurrency] = useState<string>(() => {
    if (editingExpense?.originalCurrency) return editingExpense.originalCurrency;
    if (prefilledData?.originalCurrency) return prefilledData.originalCurrency;
    const initialBId = prefilledData?.bucketId || editingExpense?.bucketId || 'b-1';
    const b = buckets.find(b => b.id === initialBId);
    return b?.currency || primaryCurrency;
  });
  const [isExactDebitEnabled, setIsExactDebitEnabled] = useState<boolean>(false);
  const [exactDebitedAmount, setExactDebitedAmount] = useState<string>('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState<string>('');
  
  // Split values (custom percentages or exact amounts)
  const [splitA, setSplitA] = useState<string>('50');
  const [splitB, setSplitB] = useState<string>('50');

  // Virtual Keypad integration
  const [isNumPadOpen, setIsNumPadOpen] = useState<boolean>(!expenseId);
  const amountInputRef = useRef<HTMLInputElement>(null);
  const [shellElement, setShellElement] = useState<Element | null>(null);
  const [isAdditionalDetailsOpen, setIsAdditionalDetailsOpen] = useState<boolean>(isEditing);
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [pickerMode, setPickerMode] = useState<'space' | 'category' | 'account' | null>(null);
  const [selectedRecurringId, setSelectedRecurringId] = useState<string>(
    prefilledData?.recurringExpenseId || editingExpense?.recurringExpenseId || ''
  );
  const [isRecurringBill, setIsRecurringBill] = useState<boolean>(
    !!(prefilledData?.recurringExpenseId || editingExpense?.recurringExpenseId)
  );

  // Set/sync default account on creation mode without overriding valid manual selections
  useEffect(() => {
    if (isEditing) return;
    const effectivePayer = prefilledData?.paidBy || paidBy || currentUser;

    if (prefilledData?.accountId) {
      const prefilledAcc = accounts.find((a) => a.id === prefilledData.accountId);
      setSelectedAccountId(
        isAccountValidForPayer(prefilledAcc, effectivePayer)
          ? prefilledData.accountId
          : findDefaultAccountIdForPayer(accounts, effectivePayer, accountsAutoSelect)
      );
      return;
    }

    setSelectedAccountId((prevId) => {
      if (prevId) {
        const prevAcc = accounts.find((a) => a.id === prevId);
        if (isAccountValidForPayer(prevAcc, effectivePayer)) {
          return prevId;
        }
      }
      return findDefaultAccountIdForPayer(accounts, effectivePayer, accountsAutoSelect);
    });
  }, [isEditing, prefilledData, paidBy, currentUser, accountsAutoSelect, accounts]);

  useEffect(() => {
    if (editingExpense && editingExpense.accountId) {
      setSelectedAccountId(editingExpense.accountId);
    }
  }, [editingExpense]);

  const handlePayerChange = (payer: 'A' | 'B') => {
    setPaidBy(payer);
    const currentAcc = accounts.find(a => a.id === selectedAccountId);
    if (!isAccountValidForPayer(currentAcc, payer)) {
      setSelectedAccountId(findDefaultAccountIdForPayer(accounts, payer, accountsAutoSelect));
    }
  };

  useEffect(() => {
    setShellElement(document.querySelector('.mobile-shell') || document.body);
  }, []);

  const getEvaluatedAmount = (expr: string): number => {
    if (!expr) return 0;
    // Strip commas, replace × with *, and ÷ with /
    let sanitized = expr.replace(/,/g, '').replace(/×/g, '*').replace(/÷/g, '/');
    // Strip anything that is NOT a digit, operator, decimal point, or whitespace
    sanitized = sanitized.replace(/[^0-9+\-*/.\s]/g, '');
    
    // If the last character is an operator or decimal, strip it for evaluation
    while (sanitized && /[+\-*/.]$/.test(sanitized)) {
      sanitized = sanitized.slice(0, -1);
    }
    
    if (!sanitized) return 0;
    
    try {
      const result = new Function(`return (${sanitized})`)();
      const num = parseFloat(result);
      return isNaN(num) || !isFinite(num) ? 0 : num;
    } catch (e) {
      return 0;
    }
  };

  const isCompletedExpression = (val: string) => {
    const clean = val.replace(/,/g, '').replace(/×/g, '*').replace(/÷/g, '/');
    return /\d+(\.\d+)?\s*[+\-*/]\s*\d+(\.\d+)?/.test(clean);
  };

  const handleNumPadPress = (key: string) => {
    if (triggerHaptic) {
      if (['⌫', 'clear', '='].includes(key)) {
        triggerHaptic('medium', { skipIosSwitch: true });
      } else {
        triggerHaptic('light', { skipIosSwitch: true });
      }
    }
    const input = amountInputRef.current;
    
    // Handle Arithmetic Evaluation key
    if (key === '=') {
      const evaluated = getEvaluatedAmount(amount);
      const newVal = evaluated > 0 ? formatNumberString(Number(evaluated.toFixed(2)).toString()) : '';
      setAmount(newVal);
      if (input) {
        setTimeout(() => {
          input.setSelectionRange(newVal.length, newVal.length);
          input.focus();
        }, 0);
      }
      return;
    }

    if (!input) {
      setAmount(prev => {
        if (key === '⌫') {
          if (prev.length <= 1) return '';
          return prev.slice(0, -1);
        } else if (key === 'clear') {
          return '';
        } else if (['+', '-', '×', '÷'].includes(key)) {
          if (!prev && key === '-') return '-';
          if (!prev) return '';
          
          if (isCompletedExpression(prev)) {
            const evaluated = getEvaluatedAmount(prev);
            return evaluated > 0 ? Number(evaluated.toFixed(2)).toString() + key : key;
          }

          const last = prev.trim().slice(-1);
          if (['+', '-', '×', '÷'].includes(last)) {
            return prev.slice(0, -1) + key;
          }
          return prev + key;
        } else if (key === '.') {
          const parts = prev.split(/[+\-×÷]/);
          const lastPart = parts[parts.length - 1];
          if (lastPart.includes('.')) return prev;
          return prev + '.';
        } else {
          return prev + key;
        }
      });
      return;
    }

    const start = input.selectionStart ?? amount.length;
    const end = input.selectionEnd ?? amount.length;
    
    if (key === '⌫') {
      if (start === end) {
        if (start === 0) return;
        const newAmount = amount.slice(0, start - 1) + amount.slice(start);
        setAmount(newAmount);
        setTimeout(() => {
          input.setSelectionRange(start - 1, start - 1);
          input.focus();
        }, 0);
      } else {
        const newAmount = amount.slice(0, start) + amount.slice(end);
        setAmount(newAmount);
        setTimeout(() => {
          input.setSelectionRange(start, start);
          input.focus();
        }, 0);
      }
    } else if (key === 'clear') {
      setAmount('');
      setTimeout(() => {
        input.focus();
      }, 0);
    } else if (['+', '-', '×', '÷'].includes(key)) {
      if (!amount && key === '-') {
        setAmount('-');
        return;
      }

      if (isCompletedExpression(amount)) {
        const evaluated = getEvaluatedAmount(amount);
        const newVal = evaluated > 0 ? Number(evaluated.toFixed(2)).toString() + key : key;
        setAmount(newVal);
        setTimeout(() => {
          input.setSelectionRange(newVal.length, newVal.length);
          input.focus();
        }, 0);
        return;
      }

      const prevChar = amount.slice(0, start).trim().slice(-1);
      if (['+', '-', '×', '÷'].includes(prevChar)) {
        const newAmount = amount.slice(0, start - 1) + key + amount.slice(end);
        setAmount(newAmount);
        setTimeout(() => {
          input.setSelectionRange(start, start);
          input.focus();
        }, 0);
      } else {
        const newAmount = amount.slice(0, start) + key + amount.slice(end);
        setAmount(newAmount);
        setTimeout(() => {
          input.setSelectionRange(start + 1, start + 1);
          input.focus();
        }, 0);
      }
    } else if (key === '.') {
      const beforeCursor = amount.slice(0, start);
      const partsBefore = beforeCursor.split(/[+\-×÷]/);
      const currentPartBefore = partsBefore[partsBefore.length - 1];
      
      const afterCursor = amount.slice(end);
      const partsAfter = afterCursor.split(/[+\-×÷]/);
      const currentPartAfter = partsAfter[0];
      
      const currentBlock = currentPartBefore + currentPartAfter;
      if (currentBlock.includes('.')) {
        return;
      }
      
      const newAmount = amount.slice(0, start) + '.' + amount.slice(end);
      setAmount(newAmount);
      setTimeout(() => {
        input.setSelectionRange(start + 1, start + 1);
        input.focus();
      }, 0);
    } else {
      const newAmount = amount.slice(0, start) + key + amount.slice(end);
      setAmount(newAmount);
      setTimeout(() => {
        input.setSelectionRange(start + 1, start + 1);
        input.focus();
      }, 0);
    }
  };

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawValue = e.target.value;
    let cleaned = rawValue.replace(/\*/g, '×').replace(/\//g, '÷');
    cleaned = cleaned.replace(/[^0-9.,+\-×÷\s]/g, '');
    
    const hasOperators = /[+\-×÷]/.test(cleaned);
    if (!hasOperators) {
      const formatted = formatNumberString(cleaned);
      setAmount(formatted);
    } else {
      setAmount(cleaned);
    }
  };

  useEffect(() => {
    if (!isNumPadOpen) return;

    const handleOutsideClick = (e: MouseEvent | TouchEvent) => {
      if ((e.target as Element | null)?.closest?.('[data-fold-picker="true"], [data-fold-picker-trigger="true"]')) {
        return;
      }
      const keypad = document.querySelector('.virtual-keypad-container');
      const amountInput = amountInputRef.current;
      
      if (
        keypad && !keypad.contains(e.target as Node) &&
        amountInput && !amountInput.contains(e.target as Node)
      ) {
        setIsNumPadOpen(false);
        setAmount(prev => {
          const evaluated = getEvaluatedAmount(prev);
          return evaluated > 0 ? formatNumberString(Number(evaluated.toFixed(2)).toString()) : '';
        });
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('touchstart', handleOutsideClick);

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('touchstart', handleOutsideClick);
    };
  }, [isNumPadOpen, amount]);

  const selectedBucketObj = buckets.find(b => b.id === bucketId);
  const isPersonalBucket = selectedBucketObj?.type === 'personal';
  const selectedCategoryObj = categories.find(c => c.id === category);
  const activeRecurring = recurringExpenses ? recurringExpenses.filter(re => re.isActive && isRecurringVisibleToUser(re, currentUser)) : [];

  const bucketCurrency = selectedBucketObj?.currency || primaryCurrency;
  const isBucketForeign = bucketCurrency !== primaryCurrency;
  const isMultiCurrency = expenseCurrency !== primaryCurrency;
  const expenseCurrencySymbol = getCurrencySymbol(expenseCurrency);

  const currentRate = (household.exchangeRates?.[expenseCurrency] || 1) > 0 
    ? (household.exchangeRates?.[expenseCurrency] || 1) 
    : 1;
  const rawEvaluatedAmount = getEvaluatedAmount(amount);
  const autoConvertedInr = isMultiCurrency ? (rawEvaluatedAmount / currentRate) : rawEvaluatedAmount;
  const parsedExactDebit = parseFloat(exactDebitedAmount.replace(/,/g, '')) || 0;
  const effectiveInrAmount = (isMultiCurrency && isExactDebitEnabled && parsedExactDebit > 0)
    ? parsedExactDebit
    : autoConvertedInr;
  const effectiveExchangeRate = (isMultiCurrency && rawEvaluatedAmount > 0 && effectiveInrAmount > 0)
    ? (rawEvaluatedAmount / effectiveInrAmount)
    : currentRate;

  const initFormContextRef = useRef({
    bucketId,
    category,
    primaryCurrency,
    exchangeRates: household.exchangeRates,
  });
  initFormContextRef.current = {
    bucketId,
    category,
    primaryCurrency,
    exchangeRates: household.exchangeRates,
  };

  useEffect(() => {
    const {
      bucketId: latestBucketId,
      category: latestCategory,
      primaryCurrency: latestPrimaryCurrency,
      exchangeRates: latestExchangeRates,
    } = initFormContextRef.current;

    if (editingExpense) {
      if (editingExpense.originalCurrency && editingExpense.originalAmount !== undefined) {
        setAmount(formatNumberString(editingExpense.originalAmount.toString()));
        setExpenseCurrency(editingExpense.originalCurrency);
        const stdRate = (latestExchangeRates?.[editingExpense.originalCurrency] || 1) > 0 
          ? (latestExchangeRates?.[editingExpense.originalCurrency] || 1) 
          : 1;
        const stdInr = editingExpense.originalAmount / stdRate;
        if (editingExpense.amount && Math.abs(editingExpense.amount - stdInr) > 0.1) {
          setIsExactDebitEnabled(true);
          setExactDebitedAmount(formatNumberString(Number(editingExpense.amount.toFixed(2)).toString()));
        } else {
          setIsExactDebitEnabled(false);
          setExactDebitedAmount('');
        }
      } else {
        setAmount(formatNumberString(editingExpense.amount.toString()));
        setExpenseCurrency(latestPrimaryCurrency);
        setIsExactDebitEnabled(false);
        setExactDebitedAmount('');
      }
      setTitle(editingExpense.title);
      setCustomIcon(editingExpense.icon || undefined);
      setCategory(editingExpense.category);
      setDate(editingExpense.date);
      setNotes(editingExpense.notes || '');
      setReceipt(editingExpense.receipt || '');
      setPaidBy(editingExpense.paidBy);
      setOwnership(editingExpense.ownership);
      setVisibility(editingExpense.visibility);
      let method = editingExpense.splitMethod;
      if (method === 'income' && (household.incomeA === 0 || household.incomeB === 0)) {
        method = 'equal';
      }
      setSplitMethod(method);
      setBucketId(editingExpense.bucketId || 'b-1');
      setTags(editingExpense.tags || []);
      if (editingExpense.splitDetails) {
        if (editingExpense.originalCurrency && editingExpense.exchangeRate) {
          const rate = editingExpense.exchangeRate;
          const loadA = editingExpense.splitDetails.A * rate;
          const loadB = editingExpense.splitDetails.B * rate;
          setSplitA(formatNumberString(Number(loadA.toFixed(2)).toString()));
          setSplitB(formatNumberString(Number(loadB.toFixed(2)).toString()));
        } else {
          setSplitA(formatNumberString(editingExpense.splitDetails.A.toString()));
          setSplitB(formatNumberString(editingExpense.splitDetails.B.toString()));
        }
      }
    } else if (prefilledData) {
      if (prefilledData.originalCurrency && prefilledData.originalAmount !== undefined) {
        setAmount(formatNumberString(prefilledData.originalAmount.toString()));
        setExpenseCurrency(prefilledData.originalCurrency);
      } else if (prefilledData.amount !== undefined) {
        setAmount(formatNumberString(prefilledData.amount.toString()));
        setExpenseCurrency(latestPrimaryCurrency);
      }
      if (prefilledData.title) setTitle(prefilledData.title);
      if (prefilledData.notes) setNotes(prefilledData.notes);
      setCustomIcon(prefilledData.icon || undefined);
      if (prefilledData.category) {
        const matched = categories.find(c =>
          c.id === prefilledData.category ||
          c.name.toLowerCase() === prefilledData.category!.toLowerCase()
        );
        if (matched) {
          setCategory(matched.id);
        } else {
          setCategory(prefilledData.category);
        }
      }
      if (prefilledData.date) setDate(prefilledData.date);
      if (prefilledData.paidBy) setPaidBy(prefilledData.paidBy);
      if (prefilledData.ownership) setOwnership(prefilledData.ownership);
      if (prefilledData.visibility) setVisibility(prefilledData.visibility);
      if (prefilledData.tags) setTags(prefilledData.tags);
      if (prefilledData.splitMethod) {
        let method = prefilledData.splitMethod;
        if (method === 'income' && (household.incomeA === 0 || household.incomeB === 0)) {
          method = 'equal';
        }
        setSplitMethod(method);
      }
      if (prefilledData.bucketId) {
        setBucketId(prefilledData.bucketId);
        const b = buckets.find(b => b.id === prefilledData.bucketId);
        if (b && !prefilledData.originalCurrency) {
          setExpenseCurrency(b.currency || latestPrimaryCurrency);
        }
      }
      if (prefilledData.accountId) setSelectedAccountId(prefilledData.accountId);
      if (prefilledData.splitDetails) {
        if (prefilledData.originalCurrency && prefilledData.exchangeRate) {
          const rate = prefilledData.exchangeRate;
          const loadA = prefilledData.splitDetails.A * rate;
          const loadB = prefilledData.splitDetails.B * rate;
          setSplitA(formatNumberString(Number(loadA.toFixed(2)).toString()));
          setSplitB(formatNumberString(Number(loadB.toFixed(2)).toString()));
        } else {
          setSplitA(formatNumberString(prefilledData.splitDetails.A.toString()));
          setSplitB(formatNumberString(prefilledData.splitDetails.B.toString()));
        }
      }
    } else {
      setPaidBy(currentUser);
      setTags([]);
      const targetBId = latestBucketId || 'b-1';
      const b = buckets.find(b => b.id === targetBId);
      setExpenseCurrency(b?.currency || latestPrimaryCurrency);
      setIsExactDebitEnabled(false);
      setExactDebitedAmount('');
      
      const isValid = categories.some(c => c.id === latestCategory);
      if (!isValid) {
        const defaultCat = categories.find(c => !c.isArchived && c.name.toLowerCase() === 'groceries')
          || categories.find(c => !c.isArchived)
          || categories[0];
        if (defaultCat) setCategory(defaultCat.id);
      }

      // Load default bucket ('b-1') configurations
      const defaultBucket = buckets.find(b => b.id === 'b-1');
      if (defaultBucket) {
        if (defaultBucket.type === 'personal') {
          setOwnership('mine');
          setVisibility('private');
          setSplitMethod('exact');
        } else {
          setOwnership(defaultBucket.defaultOwnership);
          let method = defaultBucket.defaultSplitMethod;
          if (method === 'income' && (household.incomeA === 0 || household.incomeB === 0)) {
            method = 'equal';
          }
          setSplitMethod(method);
          if (defaultBucket.defaultSplitDetails) {
            setSplitA(defaultBucket.defaultSplitDetails.A.toString());
            setSplitB(defaultBucket.defaultSplitDetails.B.toString());
          }
        }
      }
    }
  }, [editingExpense, prefilledData, currentUser, household.incomeA, household.incomeB, buckets, categories]);

  const handleBucketChange = (newBucketId: string) => {
    setBucketId(newBucketId);
    const selectedBucket = buckets.find(b => b.id === newBucketId);
    if (selectedBucket) {
      const bCurr = selectedBucket.currency || primaryCurrency;
      setExpenseCurrency(bCurr);
      setIsExactDebitEnabled(false);
      setExactDebitedAmount('');
      if (selectedBucket.type === 'personal') {
        setOwnership('mine');
        setVisibility('private');
        setSplitMethod('exact');
        handlePayerChange(currentUser);
      } else {
        setOwnership(selectedBucket.defaultOwnership);
        setVisibility('shared');
        let method = selectedBucket.defaultSplitMethod;
        if (method === 'income' && (household.incomeA === 0 || household.incomeB === 0)) {
          method = 'equal';
        }
        setSplitMethod(method);
        if (selectedBucket.defaultSplitDetails) {
          setSplitA(selectedBucket.defaultSplitDetails.A.toString());
          setSplitB(selectedBucket.defaultSplitDetails.B.toString());
        } else {
          setSplitA('50');
          setSplitB('50');
        }
      }
    }
  };

  const handleOwnershipChange = (o: OwnershipType) => {
    setOwnership(o);
    
    // Auto-select a valid bucket for the new ownership type
    let nextBucketId = bucketId;
    if (o === 'ours') {
      // Shared transaction -> show shared buckets. Switch if currently a personal bucket is selected.
      const currentBucket = buckets.find(b => b.id === bucketId);
      if (!currentBucket || currentBucket.type === 'personal') {
        const firstShared = buckets.find(b => b.type !== 'personal' && b.status === 'active');
        nextBucketId = firstShared ? firstShared.id : 'b-1';
      }
    } else {
      // Personal transaction -> both personal and shared buckets are valid.
      const currentBucket = buckets.find(b => b.id === bucketId);
      if (!currentBucket) {
        const firstPersonal = buckets.find(b => b.type === 'personal' && b.status === 'active');
        const firstShared = buckets.find(b => b.type !== 'personal' && b.status === 'active');
        nextBucketId = firstPersonal ? firstPersonal.id : (firstShared ? firstShared.id : 'b-1');
      }
    }
    setBucketId(nextBucketId);

    if (o === 'mine') {
      setVisibility('private');
      handlePayerChange(currentUser);
      setSplitMethod('exact');
    } else if (o === 'partner') {
      setVisibility('gift');
      handlePayerChange(currentUser);
      setSplitMethod('exact');
    } else {
      setVisibility('shared');
      const selectedBucket = buckets.find(b => b.id === nextBucketId);
      if (selectedBucket) {
        let method = selectedBucket.defaultSplitMethod;
        if (method === 'income' && (household.incomeA === 0 || household.incomeB === 0)) {
          method = 'equal';
        }
        setSplitMethod(method);
        if (selectedBucket.defaultSplitDetails) {
          setSplitA(selectedBucket.defaultSplitDetails.A.toString());
          setSplitB(selectedBucket.defaultSplitDetails.B.toString());
        } else {
          setSplitA('50');
          setSplitB('50');
        }
      } else {
        setSplitMethod(
          household.mode === 'income-based' && household.incomeA > 0 && household.incomeB > 0
            ? 'income'
            : 'equal'
        );
        setSplitA('50');
        setSplitB('50');
      }
    }
  };



  // Income ratio calculation
  const totalIncome = household.incomeA + household.incomeB;
  const ratioA = totalIncome > 0 ? (household.incomeA / totalIncome) * 100 : 50;
  const ratioB = totalIncome > 0 ? (household.incomeB / totalIncome) * 100 : 50;

  // Handle Receipt Upload (images & PDFs)
  const handleReceiptSelection = async (file: File) => {
    try {
      const dataUrl = await readReceiptFileAsDataUrl(file);
      setReceiptFile(file);
      setReceipt(dataUrl);
    } catch (err: any) {
      await showAlert('Invalid Receipt', err?.message || 'Could not attach receipt file.');
    }
  };

  const handleReceiptChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      void handleReceiptSelection(file);
    }
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    const amt = getEvaluatedAmount(amount);
    if (amt <= 0) {
      triggerHaptic?.('warning');
      await showAlert('Invalid Amount', 'Please enter a valid amount greater than 0.');
      return;
    }

    const finalOwnership = isPersonalBucket ? 'mine' : ownership;
    const finalVisibility = isPersonalBucket ? 'private' : visibility;
    const finalSplitMethod = isPersonalBucket ? 'exact' : (finalOwnership === 'ours' ? splitMethod : 'exact');
    const finalPaidBy = isPersonalBucket ? currentUser : paidBy;

    const safeRate = effectiveExchangeRate;
    const convertedAmt = effectiveInrAmount;

    // Split details build
    let details: { A: number; B: number } = { A: 0, B: 0 };
    if (finalOwnership === 'mine') {
      if (finalPaidBy === 'A') details = { A: convertedAmt, B: 0 };
      else details = { A: 0, B: convertedAmt };
    } else if (finalOwnership === 'partner') {
      if (finalPaidBy === 'A') details = { A: convertedAmt, B: 0 }; // paid by A for B
      else details = { A: 0, B: convertedAmt };
    } else {
      // Shared Split Methods
      if (finalSplitMethod === 'equal') {
        details = { A: convertedAmt * 0.5, B: convertedAmt * 0.5 };
      } else if (finalSplitMethod === 'income') {
        details = { 
          A: convertedAmt * (ratioA / 100), 
          B: convertedAmt * (ratioB / 100) 
        };
      } else if (finalSplitMethod === 'percentage') {
        const pctA = parseFloat(splitA);
        const pctB = parseFloat(splitB);
        if (isNaN(pctA) || isNaN(pctB) || Math.round(pctA + pctB) !== 100) {
          triggerHaptic?.('warning');
          await showAlert('Invalid Split', 'Percentages must sum to 100%.');
          return;
        }
        details = { A: pctA, B: pctB };
      } else if (finalSplitMethod === 'exact') {
        const valA = parseFloat(splitA.replace(/,/g, ''));
        const valB = parseFloat(splitB.replace(/,/g, ''));
        if (isNaN(valA) || isNaN(valB) || Math.abs(valA + valB - amt) > 0.05) {
          triggerHaptic?.('warning');
          await showAlert(
            'Invalid Split',
            `Exact amounts must sum to the total amount (${expenseCurrencySymbol}${formatNumberString(amt.toString())}).`
          );
          return;
        }
        // Convert split values to primary currency proportionately
        details = { 
          A: amt > 0 ? (valA / amt) * convertedAmt : valA, 
          B: amt > 0 ? (valB / amt) * convertedAmt : valB 
        };
      } else if (finalSplitMethod === 'none') {
        if (finalPaidBy === 'A') {
          details = { A: convertedAmt, B: 0 };
        } else {
          details = { A: 0, B: convertedAmt };
        }
      }
    }

    let finalTitle = title.trim();
    if (!finalTitle) {
      finalTitle = selectedCategoryObj?.name || 'Expense';
    }

    let finalReceipt = receipt;
    if (!isLocalMode && receiptFile) {
      setIsUploading(true);
      try {
        finalReceipt = await uploadReceipt(receiptFile);
      } catch (err: any) {
        console.error("Receipt upload failed:", err);
        triggerHaptic?.('error');
        await showAlert('Upload Failed', 'Failed to upload receipt: ' + err.message);
        setIsUploading(false);
        return;
      }
      setIsUploading(false);
    }

    const payload: Omit<Expense, 'id'> = {
      amount: convertedAmt,
      title: finalTitle,
      category,
      date,
      notes: notes.trim() || undefined,
      receipt: finalReceipt || undefined,
      paidBy: finalPaidBy,
      ownership: finalOwnership,
      visibility: finalVisibility,
      splitMethod: finalSplitMethod,
      splitDetails: details,
      bucketId,
      isSettlement: isEditing ? (editingExpense?.isSettlement || false) : (prefilledData?.isSettlement || false),
      accountId: selectedAccountId ? selectedAccountId : undefined,
      tags: tags.length > 0 ? tags : undefined,
      isRecurring: !!selectedRecurringId || (isEditing ? (editingExpense?.isRecurring || false) : (prefilledData?.isRecurring || false)),
      idempotencyKey: !isEditing ? prefilledData?.idempotencyKey : undefined,
      recurringType: selectedRecurringId ? (recurringExpenses.find(re => re.id === selectedRecurringId)?.type || 'Recurring') : (isEditing ? (editingExpense?.recurringType || undefined) : (prefilledData?.recurringType || undefined)),
      recurringExpenseId: selectedRecurringId || undefined,
      icon: customIcon || undefined,
      ...(isMultiCurrency ? {
        originalAmount: amt,
        originalCurrency: expenseCurrency,
        exchangeRate: safeRate
      } : {
        originalAmount: undefined,
        originalCurrency: undefined,
        exchangeRate: undefined
      })
    };

    if (isEditing && editingExpense) {
      editExpense(editingExpense.id, payload);
    } else {
      addExpense(payload);
    }

    const emailRawMerchant = (prefilledData as any)?.emailRawMerchant as string | undefined;
    const isFromEmailPrefill =
      !isEditing &&
      Boolean(emailRawMerchant || (prefilledData as any)?.idempotencyKey?.startsWith('email-'));
    const isEditingEmailExpense =
      isEditing && Boolean(editingExpense?.notes?.includes('Auto-logged via email'));
    const resolvedCategoryName =
      selectedCategoryObj?.name || categories.find((c) => c.id === category)?.name || '';

    if (
      (isFromEmailPrefill || isEditingEmailExpense) &&
      profile?.household_id &&
      !isLocalMode &&
      !payload.isSettlement &&
      resolvedCategoryName
    ) {
      void upsertLearnedMerchantRule(supabase, {
        householdId: profile.household_id,
        rawMerchant: emailRawMerchant,
        title: finalTitle,
        categoryName: resolvedCategoryName,
        tags,
        ownership: finalOwnership,
        bucketId,
      });
    }

    onClose();
  };

  const handleDelete = async () => {
    if (!editingExpense) return;
    const confirm = await showConfirm(
      'Delete Expense',
      'Are you sure you want to delete this expense?',
      'Delete',
      'Cancel',
      true
    );
    if (confirm) {
      deleteExpense(editingExpense.id);
      onClose();
    }
  };

  // Format date for display
  const formatDateLabel = (dateStr: string) => {
    const today = getLocalDateString();
    const yesterday = getYesterdayLocalDateString();
    if (dateStr === today) return 'Today';
    if (dateStr === yesterday) return 'Yesterday';
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  };

  // Tag handling functions
  const handleTagInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ' ' || e.key === ',') {
      e.preventDefault();
      const cleaned = tagInput.trim().toLowerCase().replace(/,/g, '');
      if (cleaned) {
        if (!tags.includes(cleaned)) {
          setTags(prev => [...prev, cleaned]);
        }
        setTagInput('');
      }
    }
  };

  const handleAddTag = (tag: string) => {
    const cleaned = tag.trim().toLowerCase();
    if (cleaned && !tags.includes(cleaned)) {
      setTags(prev => [...prev, cleaned]);
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(prev => prev.filter(t => t !== tagToRemove));
  };

  // Get dynamic suggestions of recent tags
  const allUniqueTags = Array.from(
    new Set(
      expenses.flatMap(e => e.tags || []).filter(Boolean)
    )
  );
  const suggestedTags = allUniqueTags.filter(t => !tags.includes(t)).slice(0, 5);

  const hasActiveAccounts = accounts.filter(a => a.status === 'active').length > 0;
  const hasPaymentCard = showFormDatePayer || hasActiveAccounts || (!isSolo && showFormSplits && ownership === 'ours');
  const hasMetaCard = showFormNotes || showFormTags || activeRecurring.length > 0 || showFormReceipts;
  const hasAdditionalDetails = hasPaymentCard || hasMetaCard;
  const showDetailsSection = hasAdditionalDetails && (!useCollapsibleLayout || isAdditionalDetailsOpen);

  const allChipStyle: React.CSSProperties = {
    flexShrink: 0,
    padding: '0.36rem 0.72rem',
    borderRadius: '9999px',
    border: '1px solid var(--border-color)',
    background: 'var(--bg-well)',
    color: 'var(--text-primary)',
    fontSize: '0.73rem',
    fontWeight: 600,
    fontFamily: 'var(--font-sans)',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: '0.22rem',
    whiteSpace: 'nowrap',
  };

  const primaryCtaStyle: React.CSSProperties = {
    width: '100%',
    padding: '0.78rem',
    borderRadius: 'var(--radius-full)',
    fontSize: '0.88rem',
    fontWeight: 700,
    background: 'var(--fold-navy-btn)',
    border: 'none',
    color: 'var(--fold-navy-btn-text)',
    cursor: isUploading ? 'not-allowed' : 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.4rem',
    boxShadow: 'var(--shadow-sm)',
    transition: 'all 0.2s ease',
    opacity: isUploading ? 0.6 : 1
  };

  const filteredCategories = categories.filter(c => !c.isArchived || c.id === category);
  const catFreq = buildFrequencyMap(expenses, e => e.category);
  const categoryPickerItems: FoldPickerItem[] = sortByFrequency(
    filteredCategories,
    category,
    catFreq,
  ).map(cat => ({
    id: cat.id,
    label: cat.name,
    icon: cat.icon,
    keywords: cat.name,
    parentId: cat.parentId,
  }));

  const filteredBuckets = buckets.filter(b => {
    if (b.status !== 'active' && b.id !== bucketId) return false;
    if (ownership === 'ours') {
      return b.type !== 'personal';
    }
    return true;
  });
  const bucketFreq = buildFrequencyMap(expenses, e => e.bucketId);
  const spacePickerItems: FoldPickerItem[] = sortByFrequency(
    filteredBuckets,
    bucketId,
    bucketFreq,
  ).map(b => ({
    id: b.id,
    label: b.name,
    icon: b.icon || '📂',
    subtitle: b.type === 'personal' ? 'Personal Space' : 'Shared Space',
    keywords: b.name,
  }));

  const currentMonthKey = new Date().toISOString().slice(0, 7);
  const getMonthlyAccountSpend = (accountId: string) =>
    expenses
      .filter(e => e.accountId === accountId && e.date.startsWith(currentMonthKey) && !e.isSettlement)
      .reduce((sum, e) => sum + e.amount, 0);

  const allActiveAccounts = accounts.filter(a => a.status === 'active');
  const eligibleAccounts = allActiveAccounts.filter(a => a.owner === 'joint' || a.owner === paidBy);

  const accFreq = buildFrequencyMap(expenses, e => e.accountId);
  const { quickItems: quickAccounts, hasMore: hasMoreAccounts } = getQuickPickSlice(
    eligibleAccounts,
    selectedAccountId,
    accFreq,
    4,
  );
  const accountPickerItems: FoldPickerItem[] = sortByFrequency(
    eligibleAccounts,
    selectedAccountId,
    accFreq,
  ).map(acc => {
    const spent = getMonthlyAccountSpend(acc.id);
    const limit = acc.limit || 0;
    const isHighUtil = limit > 0 && (spent / limit) >= (accountsWarningThreshold / 100);
    const ownerLabel = acc.owner === 'joint' ? 'Joint' : acc.owner === 'A' ? household.nameA : household.nameB;
    const typeLabel = acc.type.toUpperCase();
    return {
      id: acc.id,
      label: acc.name,
      icon: resolveAccountIcon(acc),
      subtitle: `${ownerLabel} · ${typeLabel}`,
      rightTop: spent > 0 || limit > 0 ? `${cSign}${Math.round(spent).toLocaleString()}` : undefined,
      rightBottom: limit > 0 ? `of ${cSign}${Math.round(limit).toLocaleString()}` : undefined,
      dotColor: isHighUtil ? 'var(--coral)' : undefined,
      keywords: `${acc.name} ${ownerLabel} ${typeLabel}`,
    };
  });

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '0' }}>
      <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '0' }}>
        
        {/* ═══ HEADER — Circular Back + Title + Delete ═══ */}
        <div style={{ 
          display: 'grid',
          gridTemplateColumns: '36px 1fr 36px',
          alignItems: 'center',
          gap: '0.6rem',
          marginBottom: '0.85rem'
        }}>
          <button
            type="button"
            onClick={onClose}
            aria-label="Go back"
            className="fold-circle-close-btn"
          >
            <ArrowLeft size={16} />
          </button>
          <h2 style={{ 
            fontSize: '1.1rem', 
            fontFamily: 'var(--font-title)', 
            fontWeight: 800, 
            margin: 0,
            textAlign: 'center',
            letterSpacing: '-0.02em',
            color: 'var(--text-primary)'
          }}>
            {isEditing ? 'Edit Transaction' : 'Add Transaction'}
          </h2>
          {isEditing ? (
            <button
              type="button"
              onClick={handleDelete}
              title="Delete transaction"
              aria-label="Delete transaction"
              style={{
                width: '36px',
                height: '36px',
                background: 'var(--semantic-negative-bg)',
                border: '1px solid var(--semantic-negative-border)',
                color: 'var(--semantic-negative)',
                cursor: 'pointer',
                padding: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: '50%',
                transition: 'all 0.2s ease'
              }}
            >
              <Trash2 size={15} />
            </button>
          ) : (
            <span style={{ width: '36px' }} />
          )}
        </div>

        {/* ═══ HERO SECTION — Fold Card + Icon + Amount ═══ */}
        <div style={{
          background: 'var(--bg-card)',
          borderRadius: '20px',
          padding: '1.35rem 1.15rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem',
          marginBottom: '1rem',
          border: '1px solid var(--border-color)',
          boxShadow: 'var(--shadow-sm)',
          position: 'relative',
          overflow: 'hidden'
        }}>
          {/* Item Icon Override (tap to pick OTT brand or custom icon) */}
          {(() => {
            const displayIcon = resolveItemIcon({ icon: customIcon, title }, selectedCategoryObj?.icon);
            const isBrand = isBrandIconKey(displayIcon);
            return (
              <button
                type="button"
                data-fold-picker-trigger="true"
                onClick={() => {
                  if (onOpenIconPicker) {
                    onOpenIconPicker(
                      displayIcon,
                      'var(--accent)',
                      (chosen) => setCustomIcon(chosen),
                      customIcon ? () => setCustomIcon(undefined) : undefined
                    );
                  } else {
                    setPickerMode('category');
                  }
                }}
                title={customIcon ? 'Custom icon (tap to change or reset)' : 'Tap to customize icon'}
                className="fold-icon-squircle"
                style={{
                  width: '52px',
                  height: '52px',
                  position: 'relative',
                  cursor: 'pointer',
                  padding: 0,
                  borderColor: customIcon ? 'var(--accent)' : undefined,
                }}
              >
                <CategoryIcon icon={displayIcon} size={isBrand ? 26 : 24} color="var(--text-primary)" />
                <span
                  style={{
                    position: 'absolute',
                    bottom: '-4px',
                    right: '-4px',
                    width: '18px',
                    height: '18px',
                    borderRadius: '50%',
                    background: customIcon ? 'var(--accent)' : 'var(--bg-card)',
                    border: '1px solid var(--border-color)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: customIcon ? '#ffffff' : 'var(--text-secondary)',
                  }}
                >
                  <Smile size={10} />
                </span>
              </button>
            );
          })()}

          {/* Amount + Category Name */}
          <div style={{ 
            flex: 1, 
            display: 'flex', 
            flexDirection: 'column', 
            alignItems: 'flex-end',
            position: 'relative'
          }}>
            {/* Currency Selector Pills when Bucket is Foreign or Multi-currency is active */}
            {(isBucketForeign || isMultiCurrency) && (
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.25rem',
                marginBottom: '0.35rem',
                background: 'var(--bg-well)',
                padding: '0.15rem 0.25rem',
                borderRadius: '16px',
                border: '1px solid var(--border-color)'
              }}>
                {isBucketForeign && (
                  <button
                    type="button"
                    onClick={() => {
                      setExpenseCurrency(bucketCurrency);
                      setIsExactDebitEnabled(false);
                    }}
                    style={{
                      padding: '0.2rem 0.55rem',
                      borderRadius: '12px',
                      border: 'none',
                      background: expenseCurrency === bucketCurrency ? 'var(--accent)' : 'transparent',
                      color: expenseCurrency === bucketCurrency ? '#fff' : 'var(--text-secondary)',
                      fontSize: '0.68rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.2rem',
                      transition: 'all 0.15s'
                    }}
                  >
                    <span>{getCurrencySymbol(bucketCurrency)}</span>
                    <span>{bucketCurrency}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setExpenseCurrency(primaryCurrency);
                    setIsExactDebitEnabled(false);
                    setExactDebitedAmount('');
                  }}
                  style={{
                    padding: '0.2rem 0.55rem',
                    borderRadius: '12px',
                    border: 'none',
                    background: expenseCurrency === primaryCurrency ? 'var(--accent)' : 'transparent',
                    color: expenseCurrency === primaryCurrency ? '#fff' : 'var(--text-secondary)',
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.2rem',
                    transition: 'all 0.15s'
                  }}
                >
                  <span>{cSign}</span>
                  <span>{primaryCurrency}</span>
                </button>
                {/* Optional other currency selector */}
                <select
                  value={expenseCurrency}
                  onChange={(e) => {
                    setExpenseCurrency(e.target.value);
                    setIsExactDebitEnabled(false);
                    setExactDebitedAmount('');
                  }}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-muted)',
                    fontSize: '0.68rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    outline: 'none',
                    padding: '0 0.15rem'
                  }}
                  title="More currencies"
                >
                  <option value={expenseCurrency} disabled>▾ Other</option>
                  {AVAILABLE_CURRENCIES.map(c => (
                    <option key={c.code} value={c.code} style={{ background: 'var(--bg-sheet)', color: 'var(--text-primary)' }}>
                      {c.code} ({c.symbol})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div
              onClick={() => {
                amountInputRef.current?.focus();
                setIsNumPadOpen(true);
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'baseline',
                justifyContent: 'flex-end',
                gap: '0.2rem',
                maxWidth: '100%',
                cursor: 'text'
              }}
            >
              <span style={{
                fontSize: '1.25rem',
                fontWeight: 700,
                color: 'var(--text-secondary)',
                lineHeight: 1,
                flexShrink: 0
              }}>
                {expenseCurrencySymbol}
              </span>
              <div style={{ position: 'relative', display: 'inline-block', maxWidth: '100%' }}>
                <span
                  aria-hidden="true"
                  style={{
                    display: 'inline-block',
                    visibility: 'hidden',
                    whiteSpace: 'pre',
                    fontSize: '2.25rem',
                    fontWeight: 800,
                    fontFamily: 'var(--font-sans)',
                    fontVariantNumeric: 'tabular-nums',
                    letterSpacing: '-0.03em',
                    lineHeight: 1.1,
                    padding: 0,
                    minWidth: '1ch'
                  }}
                >
                  {amount || '0'}
                </span>
                <input
                  ref={amountInputRef}
                  type="text"
                  inputMode="none"
                  size={1}
                  className="hero-amount-input"
                  value={amount}
                  onChange={handleAmountChange}
                  onFocus={() => setIsNumPadOpen(true)}
                  onClick={() => setIsNumPadOpen(true)}
                  placeholder="0"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    fontSize: '2.25rem',
                    fontWeight: 800,
                    fontFamily: 'var(--font-sans)',
                    fontVariantNumeric: 'tabular-nums',
                    letterSpacing: '-0.03em',
                    color: 'var(--text-primary)',
                    background: 'none',
                    border: 'none',
                    outline: 'none',
                    textAlign: 'right',
                    width: '100%',
                    height: '100%',
                    minWidth: 0,
                    padding: 0,
                    margin: 0,
                    lineHeight: 1.1
                  }}
                  required
                  autoFocus={!isEditing}
                />
              </div>
            </div>
            {/[+\-×÷]/.test(amount) && (
              <div 
                style={{
                  marginTop: '0.25rem',
                  fontSize: '0.85rem',
                  color: 'var(--text-secondary)',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  opacity: 0.9,
                  cursor: 'pointer'
                }}
                onClick={() => {
                  const evaluated = getEvaluatedAmount(amount);
                  if (evaluated > 0) {
                    setAmount(formatNumberString(evaluated.toString()));
                  }
                }}
                title="Click to resolve calculation"
              >
                <span>=</span>
                <span style={{ color: 'var(--accent)' }}>
                  {expenseCurrencySymbol}{formatNumberString(getEvaluatedAmount(amount).toFixed(2))}
                </span>
              </div>
            )}

            {/* Foreign currency conversion preview & Zero-forex exact debit */}
            {isMultiCurrency && amount && getEvaluatedAmount(amount) > 0 && (
              <div style={{
                marginTop: '0.35rem',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-end',
                gap: '0.3rem'
              }}>
                <div style={{
                  padding: '0.25rem 0.5rem',
                  border: '1px dashed var(--border-color)',
                  borderRadius: '6px',
                  fontSize: '0.7rem',
                  color: 'var(--text-secondary)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  background: 'var(--bg-well)'
                }}>
                  <span>≈</span>
                  <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                    {cSign}{(getEvaluatedAmount(amount) / currentRate).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                  <span style={{ opacity: 0.6 }}>
                    (1 {expenseCurrency} ≈ {cSign}{(1 / currentRate).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })})
                  </span>
                </div>

                {/* Zero-Forex Exact Bank Debit Toggle Button */}
                <button
                  type="button"
                  onClick={() => setIsExactDebitEnabled(!isExactDebitEnabled)}
                  style={{
                    background: isExactDebitEnabled ? 'var(--fold-navy-btn)' : 'var(--fold-slate-btn)',
                    border: 'none',
                    borderRadius: '9999px',
                    padding: '0.24rem 0.58rem',
                    color: isExactDebitEnabled ? 'var(--fold-navy-btn-text)' : 'var(--text-primary)',
                    fontSize: '0.67rem',
                    fontWeight: 600,
                    fontFamily: 'var(--font-sans)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    transition: 'background 0.16s ease, color 0.16s ease'
                  }}
                  title="If using a Zero-Forex card, enter exact amount charged on your bank statement"
                >
                  <CreditCard size={11} />
                  <span>{isExactDebitEnabled ? 'Exact debit active' : 'Zero-Forex exact debit?'}</span>
                </button>

                {/* Zero-Forex Exact Debit Input Field */}
                {isExactDebitEnabled && (
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    background: 'rgba(212, 149, 39, 0.08)',
                    border: '1px solid rgba(212, 149, 39, 0.3)',
                    padding: '0.25rem 0.5rem',
                    borderRadius: '8px',
                    fontSize: '0.72rem'
                  }}>
                    <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>Bank debited:</span>
                    <span style={{ fontWeight: 700, color: 'var(--accent)' }}>{cSign}</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={exactDebitedAmount}
                      onChange={(e) => setExactDebitedAmount(e.target.value)}
                      placeholder={(getEvaluatedAmount(amount) / currentRate).toFixed(2)}
                      onFocus={() => setIsNumPadOpen(false)}
                      style={{
                        width: '85px',
                        background: 'var(--bg-card)',
                        border: '1px solid var(--border-color)',
                        borderRadius: '6px',
                        padding: '0.2rem 0.35rem',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        color: 'var(--text-primary)',
                        textAlign: 'right',
                        outline: 'none'
                      }}
                    />
                    {parsedExactDebit > 0 && getEvaluatedAmount(amount) > 0 && (
                      <span style={{ fontSize: '0.62rem', color: '#10b981', fontWeight: 600 }} title="Statement matched">
                        ✓
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Note when paying in INR inside a foreign bucket */}
            {!isMultiCurrency && isBucketForeign && (
              <div style={{
                marginTop: '0.25rem',
                fontSize: '0.65rem',
                color: 'var(--accent)',
                fontWeight: 600
              }}>
                Paid directly in {primaryCurrency} (Domestic / Flights)
              </div>
            )}

            <button
              type="button"
              data-fold-picker-trigger="true"
              onClick={() => setPickerMode('category')}
              style={{
                fontSize: '0.78rem',
                color: 'var(--accent)',
                fontWeight: 600,
                marginTop: '0.2rem',
                background: 'transparent',
                border: 'none',
                padding: 0,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.2rem',
              }}
            >
              <span>{selectedCategoryObj?.name || 'Select category'}</span>
              <ChevronDown size={12} />
            </button>
          </div>
        </div>

        {/* ═══ FORM BODY — Grouped Hairline-Divided Fold Cards ═══ */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>

          {/* ── Card 1: Core Details (Title, Space, Category, Type) ── */}
          <div className="fold-inner-card" style={{ overflow: 'hidden' }}>
            {/* Title Input Row */}
            <div className="fold-form-row" style={{ display: 'flex', alignItems: 'center', gap: '0.58rem' }}>
              <Pencil size={16} style={{ color: 'var(--text-primary)', flexShrink: 0 }} />
              <input 
                type="text" 
                value={title} 
                onChange={(e) => {
                  const val = e.target.value;
                  setTitle(val);
                  const valLower = val.toLowerCase().trim();
                  if (!valLower) return;

                  const shoppingCat = categories.find(c => !c.isArchived && (c.name.toLowerCase().includes('shopping') || c.id === 'cat-shopping'));
                  const diningCat = categories.find(c => !c.isArchived && (c.name.toLowerCase().includes('dining') || c.name.toLowerCase().includes('food') || c.id === 'cat-dining'));
                  const groceryCat = categories.find(c => !c.isArchived && (c.name.toLowerCase().includes('grocer') || c.id === 'cat-groceries'));
                  const transportCat = categories.find(c => !c.isArchived && (c.name.toLowerCase().includes('transport') || c.id === 'cat-transport'));
                  const utilCat = categories.find(c => !c.isArchived && (c.name.toLowerCase().includes('util') || c.name.toLowerCase().includes('bill') || c.id === 'cat-utilities'));
                  const travelCat = categories.find(c => !c.isArchived && (c.name.toLowerCase().includes('travel') || c.id === 'cat-travel'));
                  const entCat = categories.find(c => !c.isArchived && (c.name.toLowerCase().includes('ent') || c.id === 'cat-ent'));

                  if (shoppingCat && (valLower.includes('amazon') || valLower.includes('flipkart') || valLower.includes('myntra') || valLower.includes('ajio') || valLower.includes('nykaa') || valLower.includes('croma'))) {
                    if (!valLower.includes('fresh') && !valLower.includes('pantry')) {
                      setCategory(shoppingCat.id);
                    }
                  } else if (diningCat && (valLower.includes('swiggy') || valLower.includes('zomato') || valLower.includes('starbucks') || valLower.includes('mcdonald') || valLower.includes('kfc') || valLower.includes('domino') || valLower.includes('pizza') || valLower.includes('cafe'))) {
                    if (!valLower.includes('instamart')) {
                      setCategory(diningCat.id);
                    }
                  } else if (groceryCat && (valLower.includes('blinkit') || valLower.includes('zepto') || valLower.includes('instamart') || valLower.includes('bigbasket') || valLower.includes('dmart') || valLower.includes('nature basket') || valLower.includes('fresh'))) {
                    setCategory(groceryCat.id);
                  } else if (transportCat && (valLower.includes('uber') || valLower.includes('ola') || valLower.includes('rapido') || valLower.includes('metro') || valLower.includes('petrol') || valLower.includes('fuel'))) {
                    setCategory(transportCat.id);
                  } else if (utilCat && (valLower.includes('electricity') || valLower.includes('water bill') || valLower.includes('gas bill') || valLower.includes('airtel') || valLower.includes('jio') || valLower.includes('broadband') || valLower.includes('dth') || valLower.includes('recharge'))) {
                    setCategory(utilCat.id);
                  } else if (travelCat && (valLower.includes('flight') || valLower.includes('indigo') || valLower.includes('air india') || valLower.includes('makemytrip') || valLower.includes('cleartrip') || valLower.includes('hotel') || valLower.includes('airbnb'))) {
                    setCategory(travelCat.id);
                  } else if (entCat && (valLower.includes('netflix') || valLower.includes('spotify') || valLower.includes('bookmyshow') || valLower.includes('pvr') || valLower.includes('inox') || valLower.includes('cinema'))) {
                    setCategory(entCat.id);
                  }
                }} 
                onFocus={() => setIsNumPadOpen(false)}
                placeholder={`Merchant or title (${selectedCategoryObj?.name || 'Expense'})`} 
                style={{
                  flex: 1,
                  minWidth: 0,
                  background: 'none',
                  border: 'none',
                  outline: 'none',
                  color: 'var(--text-primary)',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  padding: 0,
                  fontFamily: 'var(--font-sans)'
                }}
              />
            </div>

            {/* Space (Bucket) Selector Row */}
            <button
              type="button"
              data-fold-picker-trigger="true"
              onClick={() => {
                setIsNumPadOpen(false);
                triggerHaptic?.('light');
                setPickerMode('space');
              }}
              className="fold-form-row"
              style={{
                width: '100%',
                background: 'none',
                border: 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.65rem',
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <FormRowLabel icon={<Folder size={16} />} label={UI_TERMINOLOGY.bucket} />
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', minWidth: 0 }}>
                {selectedBucketObj ? (
                  <>
                    <CategoryIcon icon={selectedBucketObj.icon || '📂'} size={14} color="var(--text-secondary)" />
                    <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {selectedBucketObj.name}
                    </span>
                  </>
                ) : (
                  <span style={{ fontSize: '0.84rem', fontWeight: 500, color: 'var(--text-muted)' }}>
                    Select {UI_TERMINOLOGY.bucketLower}
                  </span>
                )}
                <ChevronRight size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
              </div>
            </button>

            {/* Category Selector Row */}
            <button
              type="button"
              data-fold-picker-trigger="true"
              onClick={() => {
                setIsNumPadOpen(false);
                triggerHaptic?.('light');
                setPickerMode('category');
              }}
              className="fold-form-row"
              style={{
                width: '100%',
                background: 'none',
                border: 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.65rem',
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <FormRowLabel icon={<LayoutGrid size={16} />} label="Category" />
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', minWidth: 0 }}>
                {selectedCategoryObj ? (
                  <>
                    <CategoryIcon icon={selectedCategoryObj.icon} size={14} color="var(--text-secondary)" />
                    <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {selectedCategoryObj.name}
                    </span>
                  </>
                ) : (
                  <span style={{ fontSize: '0.84rem', fontWeight: 500, color: 'var(--text-muted)' }}>
                    Select category
                  </span>
                )}
                <ChevronRight size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
              </div>
            </button>

            {/* Type (Ownership) Segmented Control Row */}
            {!isSolo && showFormSplits && !isPersonalBucket && (
              <div className="fold-form-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.65rem' }}>
                <FormRowLabel icon={<Users size={16} />} label="Type" />
                <FoldSegmentControl
                  options={[
                    { key: 'ours', label: 'Ours' },
                    { key: 'mine', label: 'Mine' },
                    { key: 'partner', label: 'Gift' },
                  ]}
                  value={ownership}
                  onChange={handleOwnershipChange}
                  onHaptic={() => triggerHaptic?.('light')}
                />
              </div>
            )}
          </div>

          {/* ── Additional Details Toggle Header ── */}
          {useCollapsibleLayout && hasAdditionalDetails && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic?.('light');
                setIsAdditionalDetailsOpen(!isAdditionalDetailsOpen);
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0.2rem 0.25rem',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: 'var(--text-muted)',
                fontSize: '0.76rem',
                fontWeight: 700,
                letterSpacing: '0.02em',
                width: '100%',
                textAlign: 'left',
                transition: 'all 0.2s ease'
              }}
            >
              <span>Additional Details</span>
              {isAdditionalDetailsOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>
          )}

          {/* ── Card 2: Date, Paid by, Account & Split ── */}
          {showDetailsSection && hasPaymentCard && (
            <div className="fold-inner-card" style={{ overflow: 'hidden' }}>
              {/* Date Row */}
              {showFormDatePayer && (
                <div 
                  className="fold-form-row"
                  onClick={async () => {
                    triggerHaptic?.('light');
                    const selected = await showDatePicker(date);
                    if (selected) setDate(selected);
                  }}
                  style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'space-between',
                    gap: '0.65rem',
                    cursor: 'pointer'
                  }}
                >
                  <FormRowLabel icon={<Calendar size={16} />} label="Date" />
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', minWidth: 0 }}>
                    <span className="tabular" style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
                      {(() => {
                        const rel = formatDateLabel(date);
                        const shortDate = new Date(date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
                        return rel === 'Today' || rel === 'Yesterday' ? `${rel} · ${shortDate}` : shortDate;
                      })()}
                    </span>
                    <ChevronRight size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                  </div>
                </div>
              )}

              {/* Paid By Row */}
              {showFormDatePayer && !isSolo && (
                <div className="fold-form-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.65rem' }}>
                  <FormRowLabel icon={<User size={16} />} label="Paid by" />
                  <FoldSegmentControl
                    options={[
                      { key: 'A', label: household.nameA },
                      { key: 'B', label: household.nameB },
                    ]}
                    value={paidBy}
                    onChange={handlePayerChange}
                    disabled={ownership !== 'ours'}
                    onHaptic={() => triggerHaptic?.('light')}
                  />
                </div>
              )}

              {/* Account Selector (Opt-in) */}
              {allActiveAccounts.length > 0 && (() => {
                const selectedAcc = accounts.find(a => a.id === selectedAccountId);

                const selectedAccHighUtil = selectedAcc && (selectedAcc.limit || 0) > 0
                  ? (getMonthlyAccountSpend(selectedAcc.id) / (selectedAcc.limit || 1)) >= (accountsWarningThreshold / 100)
                  : false;

                return (
                  <div className="fold-form-row">
                    <button
                      type="button"
                      data-fold-picker-trigger="true"
                      onClick={() => {
                        setIsNumPadOpen(false);
                        triggerHaptic?.('light');
                        setPickerMode('account');
                      }}
                      style={{
                        width: '100%',
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.65rem',
                        cursor: 'pointer',
                        textAlign: 'left',
                      }}
                    >
                      <FormRowLabel icon={<CreditCard size={16} />} label="Account" />
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', minWidth: 0 }}>
                        {selectedAcc ? (
                          <>
                            {(() => {
                              const resolvedAccIcon = resolveAccountIcon(selectedAcc, '💳');
                              return <CategoryIcon icon={resolvedAccIcon} size={isBrandIconKey(resolvedAccIcon) ? 16 : 14} color="var(--text-secondary)" />;
                            })()}
                            <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {selectedAcc.name}
                            </span>
                            {selectedAccHighUtil && (
                              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--coral)', flexShrink: 0 }} title="High utilization warning" />
                            )}
                          </>
                        ) : (
                          <span style={{ fontSize: '0.84rem', fontWeight: 500, color: 'var(--text-muted)' }}>
                            Select account
                          </span>
                        )}
                        <ChevronRight size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                      </div>
                    </button>
                  </div>
                );
              })()}

              {/* Split Row & Inline Partner Split Fields */}
              {!isSolo && showFormSplits && ownership === 'ours' && (() => {
                const splitOptions: FoldSegmentOption<SplitMethod>[] = [
                  { key: 'equal', label: '50/50' },
                  { key: 'income', label: 'Income', disabled: household.incomeA === 0 || household.incomeB === 0 },
                  { key: 'percentage', label: '% Custom' },
                  { key: 'exact', label: 'Exact' },
                  { key: 'none', label: 'No Split' },
                ];
                const sortedMethods = [...splitOptions].sort((x, y) =>
                  x.key === splitMethod ? -1 : y.key === splitMethod ? 1 : 0
                );
                return (
                  <div className="fold-form-row" style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                      <FormRowLabel icon={<Scale size={16} />} label="Split" />
                      <div
                        style={{
                          flex: 1,
                          minWidth: 0,
                          display: 'flex',
                          gap: '0.4rem',
                          overflowX: 'auto',
                          paddingBottom: '0.1rem',
                          WebkitOverflowScrolling: 'touch',
                          scrollbarWidth: 'none',
                          msOverflowStyle: 'none',
                        }}
                      >
                        {sortedMethods.map((m) => {
                          const isSelected = splitMethod === m.key;
                          return (
                            <button
                              key={m.key}
                              type="button"
                              onClick={() => {
                                if (m.disabled) return;
                                triggerHaptic?.('light');
                                setSplitMethod(m.key);
                              }}
                              disabled={m.disabled}
                              style={{
                                flexShrink: 0,
                                padding: '0.36rem 0.78rem',
                                borderRadius: '9999px',
                                border: 'none',
                                background: isSelected ? 'var(--fold-navy-btn)' : 'var(--fold-slate-btn)',
                                color: isSelected ? 'var(--fold-navy-btn-text)' : 'var(--text-primary)',
                                fontSize: '0.76rem',
                                fontWeight: isSelected ? 700 : 600,
                                fontFamily: 'var(--font-sans)',
                                cursor: m.disabled ? 'not-allowed' : 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.3rem',
                                whiteSpace: 'nowrap',
                                opacity: m.disabled ? 0.4 : 1,
                                transition: 'background 0.16s ease, color 0.16s ease',
                                touchAction: 'manipulation',
                              }}
                            >
                              {isSelected && <Check size={12} />}
                              <span>{m.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {(splitMethod === 'percentage' || splitMethod === 'exact') && (
                      <div style={{ 
                        display: 'flex',
                        gap: '0.65rem', 
                        padding: '0.6rem 0.75rem',
                        background: 'var(--bg-well)',
                        borderRadius: '12px'
                      }}>
                        <div style={{ flex: 1 }}>
                          <label style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600, display: 'block', marginBottom: '0.3rem' }}>
                            {household.nameA} ({splitMethod === 'percentage' ? '%' : expenseCurrencySymbol})
                          </label>
                          <input 
                            type="text" 
                            inputMode="decimal"
                            value={splitA} 
                            onChange={(e) => {
                              if (splitMethod === 'percentage') {
                                setSplitA(e.target.value);
                                const val = 100 - parseFloat(e.target.value);
                                setSplitB(isNaN(val) ? '' : val.toString());
                              } else {
                                const cleanAmt = getEvaluatedAmount(amount) || 0;
                                const cleanA = parseFloat(e.target.value.replace(/,/g, '')) || 0;
                                const cleanB = cleanAmt - cleanA;
                                
                                const formattedA = formatNumberString(e.target.value);
                                setSplitA(formattedA);
                                setSplitB(formatNumberString(cleanB.toFixed(2)));
                              }
                            }} 
                            onFocus={() => setIsNumPadOpen(false)}
                            className="form-input tabular" 
                            style={{ padding: '0.4rem 0.55rem', fontSize: '0.84rem', fontWeight: 600, borderRadius: '10px' }}
                          />
                        </div>
                        <div style={{ flex: 1 }}>
                          <label style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600, display: 'block', marginBottom: '0.3rem' }}>
                            {household.nameB} ({splitMethod === 'percentage' ? '%' : expenseCurrencySymbol})
                          </label>
                          <input 
                            type="text" 
                            inputMode="decimal"
                            value={splitB} 
                            onChange={(e) => {
                              if (splitMethod === 'percentage') {
                                setSplitB(e.target.value);
                                const val = 100 - parseFloat(e.target.value);
                                setSplitA(isNaN(val) ? '' : val.toString());
                              } else {
                                const cleanAmt = getEvaluatedAmount(amount) || 0;
                                const cleanB = parseFloat(e.target.value.replace(/,/g, '')) || 0;
                                const cleanA = cleanAmt - cleanB;
                                
                                const formattedB = formatNumberString(e.target.value);
                                setSplitB(formattedB);
                                setSplitA(formatNumberString(cleanA.toFixed(2)));
                              }
                            }} 
                            onFocus={() => setIsNumPadOpen(false)}
                            className="form-input tabular" 
                            style={{ padding: '0.4rem 0.55rem', fontSize: '0.84rem', fontWeight: 600, borderRadius: '10px' }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          )}

          {/* ── Card 3: Notes, Labels, Recurring & Receipt ── */}
          {showDetailsSection && hasMetaCard && (
            <div className="fold-inner-card" style={{ overflow: 'hidden' }}>
              {/* Notes Row */}
              {showFormNotes && (
                <div className="fold-form-row" style={{ display: 'flex', alignItems: 'flex-start', gap: '0.58rem' }}>
                  <MessageSquare size={16} style={{ color: 'var(--text-primary)', flexShrink: 0, marginTop: '0.16rem' }} />
                  <textarea 
                    value={notes} 
                    onChange={(e) => setNotes(e.target.value)} 
                    onFocus={() => setIsNumPadOpen(false)}
                    placeholder="Add a note"
                    rows={notes.includes('\n') || notes.length > 42 ? 2 : 1}
                    style={{
                      flex: 1,
                      minWidth: 0,
                      background: 'none',
                      border: 'none',
                      outline: 'none',
                      color: 'var(--text-primary)',
                      fontSize: '0.84rem',
                      fontWeight: 500,
                      padding: 0,
                      fontFamily: 'var(--font-sans)',
                      resize: 'none',
                      lineHeight: 1.45
                    }}
                  />
                </div>
              )}

              {/* Labels / Tags Row */}
              {showFormTags && (
                <div className="fold-form-row" style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.58rem' }}>
                    <Tag size={16} style={{ color: 'var(--text-primary)', flexShrink: 0 }} />
                    <input 
                      type="text" 
                      value={tagInput} 
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={handleTagInputKeyDown}
                      onFocus={() => setIsNumPadOpen(false)}
                      placeholder="Add labels" 
                      style={{
                        flex: 1,
                        minWidth: 0,
                        background: 'none',
                        border: 'none',
                        outline: 'none',
                        color: 'var(--text-primary)',
                        fontSize: '0.84rem',
                        fontWeight: 500,
                        padding: 0,
                        fontFamily: 'var(--font-sans)'
                      }}
                    />
                  </div>

                  {tags.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', paddingLeft: '1.58rem' }}>
                      {tags.map((tag) => (
                        <span
                          key={tag}
                          className="fold-tag-pill"
                          style={{
                            background: 'var(--fold-navy-btn)',
                            color: 'var(--fold-navy-btn-text)',
                            borderColor: 'var(--fold-navy-btn)',
                            fontSize: '0.72rem',
                            fontWeight: 600,
                            padding: '3px 9px',
                            cursor: 'pointer',
                          }}
                          onClick={() => handleRemoveTag(tag)}
                        >
                          #{tag}
                          <X size={11} style={{ color: 'var(--fold-navy-btn-text)' }} />
                        </span>
                      ))}
                    </div>
                  )}

                  {suggestedTags.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.35rem', paddingLeft: '1.58rem', paddingTop: '0.15rem' }}>
                      <span style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-muted)', marginRight: '0.1rem' }}>Recent</span>
                      {suggestedTags.map((tag) => (
                        <span
                          key={tag}
                          className="fold-tag-pill"
                          style={{
                            fontSize: '0.7rem',
                            fontWeight: 600,
                            padding: '2px 8px',
                            cursor: 'pointer',
                          }}
                          onClick={() => {
                            triggerHaptic?.('light');
                            handleAddTag(tag);
                          }}
                        >
                          +{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Optional: Link to Recurring Bill Row */}
              {activeRecurring.length > 0 && (
                <div className="fold-form-row" style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.65rem' }}>
                    <FormRowLabel icon={<Repeat size={16} />} label="Recurring bill" />
                    <FoldSwitch
                      compact
                      checked={isRecurringBill}
                      onChange={(checked) => {
                        setIsRecurringBill(checked);
                        if (!checked) setSelectedRecurringId('');
                      }}
                      ariaLabel="Paid a recurring bill?"
                      hapticEnabled={hapticEnabled}
                    />
                  </div>

                  {isRecurringBill && (
                    <div style={{
                      background: 'var(--bg-well)',
                      borderRadius: '11px',
                      padding: '0.5rem 0.75rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.6rem'
                    }}>
                      <select
                        value={selectedRecurringId}
                        onChange={(e) => setSelectedRecurringId(e.target.value)}
                        style={{
                          flex: 1,
                          background: 'none',
                          border: 'none',
                          outline: 'none',
                          color: 'var(--text-primary)',
                          fontSize: '0.84rem',
                          fontWeight: 500,
                          fontFamily: 'var(--font-sans)',
                          cursor: 'pointer'
                        }}
                      >
                        <option value="">Select recurring bill to link</option>
                        {activeRecurring.map(re => (
                          <option key={re.id} value={re.id}>
                            {re.title} ({re.type || 'Bill'} · {cSign}{re.amount.toLocaleString()})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              )}

              {/* Receipt / Attachment Row */}
              {showFormReceipts && (
                <div 
                  className="fold-form-row"
                  onClick={() => { if (receipt) setShowPreview(true); }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.65rem',
                    cursor: receipt ? 'pointer' : 'default',
                  }}
                >
                  <FormRowLabel
                    icon={<FoldReceiptIcon size={16} style={{ color: receipt ? 'var(--primary)' : 'var(--text-primary)' }} />}
                    label="Receipt"
                  />
                  {receipt ? (
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                      <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--primary)' }}>
                        {isPdfReceipt(receipt) ? 'PDF Attached' : 'Attached'} · {receipt.startsWith('data:') ? 'Local' : 'Cloud'}
                      </span>
                      <label
                        onClick={(e) => e.stopPropagation()}
                        title="Replace receipt"
                        aria-label="Replace receipt"
                        style={{
                          background: 'var(--bg-well)',
                          border: 'var(--border-weight, 1px) solid var(--border-color)',
                          borderRadius: '50%',
                          width: '24px',
                          height: '24px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          color: 'var(--text-secondary)'
                        }}
                      >
                        <RefreshCw size={11} />
                        <input
                          type="file"
                          accept={RECEIPT_ACCEPT}
                          onChange={handleReceiptChange}
                          style={{ display: 'none' }}
                        />
                      </label>
                      <button 
                        type="button" 
                        title="Remove receipt"
                        aria-label="Remove receipt"
                        onClick={(e) => { e.stopPropagation(); setReceipt(''); setReceiptFile(null); }} 
                        style={{
                          background: 'var(--semantic-negative-bg)',
                          border: 'var(--border-weight, 1px) solid var(--semantic-negative-border)',
                          borderRadius: '50%',
                          width: '24px',
                          height: '24px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          color: 'var(--semantic-negative)'
                        }}
                      >
                        <X size={11} />
                      </button>
                    </div>
                  ) : (
                    <label style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      cursor: 'pointer',
                      fontSize: '0.84rem',
                      fontWeight: 600,
                      color: 'var(--text-secondary)',
                    }}>
                      <span>Add receipt</span>
                      <Camera size={14} style={{ color: 'var(--text-muted)' }} />
                      <input 
                        type="file" 
                        accept={RECEIPT_ACCEPT} 
                        onChange={handleReceiptChange} 
                        style={{ display: 'none' }} 
                      />
                    </label>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Spacer to push content above sticky keypad */}
          {isNumPadOpen && <div style={{ height: '300px', flexShrink: 0 }} />}

          {/* ── Action Button ── */}
          {!isNumPadOpen && (
            <div style={{
              display: 'flex',
              paddingTop: '0.35rem',
              paddingBottom: '0.85rem'
            }}>
              <label
                htmlFor={hapticEnabled && !isUploading ? IOS_HAPTIC_SWITCH_ID : undefined}
                role="button"
                tabIndex={isUploading ? -1 : 0}
                aria-disabled={isUploading}
                onClick={() => {
                  if (isUploading) return;
                  triggerHaptic?.('medium', { skipIosSwitch: true });
                  handleSave();
                }}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && !isUploading) {
                    e.preventDefault();
                    triggerHaptic?.('medium', { skipIosSwitch: true });
                    handleSave();
                  }
                }}
                style={{
                  ...primaryCtaStyle,
                  opacity: isUploading ? 0.65 : 1,
                  pointerEvents: isUploading ? 'none' : 'auto',
                  userSelect: 'none',
                  WebkitUserSelect: 'none',
                  WebkitTouchCallout: 'none',
                }}
              >
                {isUploading ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    <span>Uploading Receipt...</span>
                  </>
                ) : (
                  <>
                    <Save size={15} />
                    <span>{isEditing ? 'Save Changes' : 'Add Transaction'}</span>
                  </>
                )}
              </label>
            </div>
          )}

        </div>
      </form>

      {/* Sticky Keypad at the bottom of the form */}
      {isNumPadOpen && shellElement && createPortal(
        <div className="virtual-keypad-container">
          {/* Keypad Quick-Tap Accounts Toolbar */}
          {useCollapsibleLayout && eligibleAccounts.length > 0 && (
            <div style={{
              display: 'flex',
              gap: '0.45rem',
              overflowX: 'auto',
              padding: '0.35rem 0.55rem',
              margin: '0 0.25rem 0.4rem 0.25rem',
              borderRadius: '10px',
              scrollbarWidth: 'none',
              WebkitOverflowScrolling: 'touch',
              background: 'var(--bg-well)'
            }}>
              {quickAccounts.map(acc => {
                const isSelected = selectedAccountId === acc.id;
                const limit = acc.limit || 0;
                const spent = getMonthlyAccountSpend(acc.id);
                const isHighUtil = limit > 0 && (spent / limit) >= (accountsWarningThreshold / 100);

                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => {
                      setSelectedAccountId(isSelected ? '' : acc.id);
                      triggerHaptic?.('light');
                    }}
                    style={{
                      flexShrink: 0,
                      padding: '0.3rem 0.65rem',
                      borderRadius: '20px',
                      border: isSelected ? '1.5px solid var(--accent)' : '1px solid var(--border-color)',
                      background: isSelected ? 'var(--accent-light)' : 'var(--bg-card)',
                      color: isSelected ? 'var(--accent)' : 'var(--text-secondary)',
                      fontSize: '0.7rem',
                      fontWeight: isSelected ? 700 : 500,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.25rem',
                      transition: 'all 0.15s'
                    }}
                  >
                    {isSelected && <Check size={12} />}
                    {(() => {
                      const resolvedAccIcon = resolveAccountIcon(acc);
                      return <CategoryIcon icon={resolvedAccIcon} size={isBrandIconKey(resolvedAccIcon) ? 15 : 14} />;
                    })()}
                    <span>{acc.name}</span>
                    {isHighUtil && <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--coral)' }} title="High utilization warning" />}
                  </button>
                );
              })}
              {hasMoreAccounts && (
                <button
                  type="button"
                  onClick={() => setPickerMode('account')}
                  style={{
                    ...allChipStyle,
                    padding: '0.3rem 0.65rem',
                    fontSize: '0.7rem',
                    background: 'var(--bg-card)',
                  }}
                >
                  <span>All</span>
                  <ChevronDown size={12} />
                </button>
              )}
            </div>
          )}

          {/* Key Grid (direct <label htmlFor="ios-haptic-switch"> for native iOS 18+ Taptic feedback on tap) */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gap: '0.4rem',
            padding: '0 0.25rem'
          }}>
            {NUMPAD_KEYS.map(({ key, isOperator, isBackspace }) => (
              <label
                key={key}
                htmlFor={hapticEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                role="button"
                tabIndex={0}
                onClick={() => handleNumPadPress(key)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleNumPadPress(key);
                  }
                }}
                className={`virtual-keypad-btn ${isOperator ? 'virtual-keypad-operator' : ''}`.trim()}
                style={isBackspace ? {
                  color: 'var(--coral)',
                  borderColor: 'var(--border-color)',
                  background: 'var(--bg-well)'
                } : undefined}
                title={isBackspace ? 'Backspace' : undefined}
                aria-label={isBackspace ? 'Backspace' : key}
              >
                {key}
              </label>
            ))}
          </div>

          {/* Integrated Save Button */}
          <div style={{ padding: '0.25rem 0.25rem 0.5rem', marginTop: '0.2rem' }}>
            <label
              htmlFor={hapticEnabled && !isUploading ? IOS_HAPTIC_SWITCH_ID : undefined}
              role="button"
              tabIndex={isUploading ? -1 : 0}
              aria-disabled={isUploading}
              onClick={() => {
                if (isUploading) return;
                triggerHaptic?.('medium', { skipIosSwitch: true });
                handleSave();
              }}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !isUploading) {
                  e.preventDefault();
                  triggerHaptic?.('medium', { skipIosSwitch: true });
                  handleSave();
                }
              }}
              style={{
                ...primaryCtaStyle,
                opacity: isUploading ? 0.65 : 1,
                pointerEvents: isUploading ? 'none' : 'auto',
                userSelect: 'none',
                WebkitUserSelect: 'none',
                WebkitTouchCallout: 'none',
              }}
            >
              {isUploading ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  <span>Uploading Receipt...</span>
                </>
              ) : (
                <>
                  <Save size={15} />
                  <span>{isEditing ? 'Save Changes' : 'Add Transaction'}</span>
                </>
              )}
            </label>
          </div>
        </div>,
        shellElement
      )}

      {showPreview && receipt && (
        <ReceiptPreviewModal
          imageUrl={receipt}
          onClose={() => setShowPreview(false)}
          title={title || 'Receipt Preview'}
          onReplace={handleReceiptSelection}
          onRemove={() => {
            setReceipt('');
            setReceiptFile(null);
            setShowPreview(false);
          }}
        />
      )}

      <FoldPickerSheet
        isOpen={pickerMode === 'space'}
        onClose={() => setPickerMode(null)}
        title={`Select ${UI_TERMINOLOGY.bucket}`}
        subtitle={`${filteredBuckets.length} ${filteredBuckets.length === 1 ? UI_TERMINOLOGY.bucketLower : UI_TERMINOLOGY.bucketPluralLower}`}
        mode="list"
        items={spacePickerItems}
        selectedId={bucketId}
        onSelect={(id) => {
          handleBucketChange(id);
          triggerHaptic?.('light');
        }}
        searchPlaceholder={`Search ${UI_TERMINOLOGY.bucketPluralLower}...`}
      />

      <FoldPickerSheet
        isOpen={pickerMode === 'category'}
        onClose={() => setPickerMode(null)}
        title="Select Category"
        subtitle={`${filteredCategories.length} categories`}
        mode="grid"
        items={categoryPickerItems}
        selectedId={category}
        onSelect={(id) => setCategory(id)}
        searchPlaceholder="Search categories..."
      />

      <FoldPickerSheet
        isOpen={pickerMode === 'account'}
        onClose={() => setPickerMode(null)}
        title="Select Account"
        subtitle={`${eligibleAccounts.length} eligible accounts`}
        mode="list"
        items={accountPickerItems}
        selectedId={selectedAccountId}
        onSelect={(id) => {
          setSelectedAccountId(id);
          triggerHaptic?.('light');
        }}
        allowClear
        clearLabel="No specific account"
        onClear={() => setSelectedAccountId('')}
        searchPlaceholder="Search cards or accounts..."
      />
    </div>
  );
};
