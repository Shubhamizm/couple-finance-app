import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useApp, CategoryIcon } from '../context/AppContext';
import { UI_TERMINOLOGY, getCurrencySymbol, AVAILABLE_CURRENCIES } from '../constants/appConfig';
import { type Expense, type OwnershipType, type VisibilityType, type SplitMethod } from '../types';
import { Camera, Save, X, Calendar, Paperclip, Type, MessageSquare, Trash2, ArrowLeft, Check, Tag, ChevronDown, ChevronUp, Loader2, Sparkles, CreditCard, User, Users, Gift } from 'lucide-react';
import { formatNumberString } from '../utils/numberHelpers';
import { getLocalDateString, getYesterdayLocalDateString } from '../utils/dateHelpers';
import { ReceiptPreviewModal } from './ReceiptPreviewModal';
import { FoldPickerSheet, type FoldPickerItem } from './FoldPickerSheet';
import { getBestCardRecommendation, calculateExpenseReward } from '../utils/cardRewardEngine';
import { buildFrequencyMap, getQuickPickSlice, sortByFrequency } from '../utils/pickerHelpers';

interface ExpenseFormProps {
  expenseId?: string; // If editing
  prefilledData?: Partial<Expense>; // If creating from template
  onClose: () => void;
  triggerHaptic?: (type?: 'light' | 'medium' | 'heavy') => void;
}

export const ExpenseForm: React.FC<ExpenseFormProps> = ({ expenseId, prefilledData, onClose, triggerHaptic }) => {
  const { 
    currentUser, 
    household, 
    expenses, 
    buckets,
    categories, 
    addExpense, 
    editExpense,
    deleteExpense,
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
  const [paidBy, setPaidBy] = useState<'A' | 'B'>('A');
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
  const [pickerMode, setPickerMode] = useState<'category' | 'account' | null>(null);
  const [selectedRecurringId, setSelectedRecurringId] = useState<string>(
    prefilledData?.recurringExpenseId || editingExpense?.recurringExpenseId || ''
  );
  const [isRecurringBill, setIsRecurringBill] = useState<boolean>(
    !!(prefilledData?.recurringExpenseId || editingExpense?.recurringExpenseId)
  );

  // Set initial default account on creation mode
  useEffect(() => {
    if (!isEditing) {
      if (prefilledData && prefilledData.accountId) {
        setSelectedAccountId(prefilledData.accountId);
      } else if (accountsAutoSelect) {
        const defaultAcc = accounts.find(a => a.status === 'active' && a.defaultForPayer === paidBy);
        if (defaultAcc) {
          setSelectedAccountId(defaultAcc.id);
        }
      } else {
        setSelectedAccountId('');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefilledData, accountsAutoSelect]);

  useEffect(() => {
    if (editingExpense && editingExpense.accountId) {
      setSelectedAccountId(editingExpense.accountId);
    }
  }, [editingExpense]);

  const handlePayerChange = (payer: 'A' | 'B') => {
    setPaidBy(payer);
    const currentAcc = accounts.find(a => a.id === selectedAccountId);
    const isCurrentValid = currentAcc && currentAcc.status === 'active' && (currentAcc.owner === 'joint' || currentAcc.owner === payer);
    if (!isCurrentValid) {
      if (accountsAutoSelect) {
        const defaultAcc = accounts.find(a => a.status === 'active' && a.defaultForPayer === payer);
        if (defaultAcc) {
          setSelectedAccountId(defaultAcc.id);
        } else {
          setSelectedAccountId('');
        }
      } else {
        setSelectedAccountId('');
      }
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
        triggerHaptic('medium');
      } else {
        triggerHaptic('light');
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
  const activeRecurring = recurringExpenses ? recurringExpenses.filter(re => re.isActive) : [];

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

  useEffect(() => {
    if (editingExpense) {
      if (editingExpense.originalCurrency && editingExpense.originalAmount !== undefined) {
        setAmount(formatNumberString(editingExpense.originalAmount.toString()));
        setExpenseCurrency(editingExpense.originalCurrency);
        const stdRate = (household.exchangeRates?.[editingExpense.originalCurrency] || 1) > 0 
          ? (household.exchangeRates?.[editingExpense.originalCurrency] || 1) 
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
        setExpenseCurrency(primaryCurrency);
        setIsExactDebitEnabled(false);
        setExactDebitedAmount('');
      }
      setTitle(editingExpense.title);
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
        setExpenseCurrency(primaryCurrency);
      }
      if (prefilledData.title) setTitle(prefilledData.title);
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
          setExpenseCurrency(b.currency || primaryCurrency);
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
      const targetBId = bucketId || 'b-1';
      const b = buckets.find(b => b.id === targetBId);
      setExpenseCurrency(b?.currency || primaryCurrency);
      setIsExactDebitEnabled(false);
      setExactDebitedAmount('');
      
      const isValid = categories.some(c => c.id === category);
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
        setPaidBy(currentUser);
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
      setPaidBy(currentUser);
      setSplitMethod('exact');
    } else if (o === 'partner') {
      setVisibility('gift');
      setPaidBy(currentUser);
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

  // Handle Receipt Upload
  const handleReceiptChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setReceiptFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setReceipt(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    const amt = getEvaluatedAmount(amount);
    if (amt <= 0) {
      alert('Please enter a valid amount');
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
          alert('Percentages must sum to 100%');
          return;
        }
        details = { A: pctA, B: pctB };
      } else if (finalSplitMethod === 'exact') {
        const valA = parseFloat(splitA.replace(/,/g, ''));
        const valB = parseFloat(splitB.replace(/,/g, ''));
        if (isNaN(valA) || isNaN(valB) || Math.abs(valA + valB - amt) > 0.05) {
          alert(`Exact amounts must sum to the total amount (${expenseCurrencySymbol}${formatNumberString(amt.toString())})`);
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
        alert("Failed to upload receipt: " + err.message);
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
      recurringType: selectedRecurringId ? (recurringExpenses.find(re => re.id === selectedRecurringId)?.type || 'Recurring') : (isEditing ? (editingExpense?.recurringType || undefined) : (prefilledData?.recurringType || undefined)),
      recurringExpenseId: selectedRecurringId || undefined,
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

  // Unified Fold selector chip style (monochrome inactive, crisp Fold accent active)
  const chipStyle = (isSelected: boolean) => ({
    flexShrink: 0 as const,
    padding: '0.4rem 0.78rem',
    borderRadius: '20px',
    border: isSelected
      ? '1.5px solid var(--accent)'
      : '1px solid var(--border-color)',
    background: isSelected
      ? 'var(--accent-light)'
      : 'var(--bg-card)',
    color: isSelected
      ? 'var(--accent)'
      : 'var(--text-secondary)',
    fontSize: '0.75rem',
    fontWeight: isSelected ? 700 : 500,
    cursor: 'pointer',
    display: 'flex' as const,
    alignItems: 'center' as const,
    gap: '0.32rem',
    transition: 'all 0.16s ease',
    whiteSpace: 'nowrap' as const,
    boxShadow: 'none'
  });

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

  // Scrollable chip row container style
  const chipRowStyle: React.CSSProperties = {
    display: 'flex',
    gap: '0.4rem',
    overflowX: 'auto',
    paddingBottom: '0.15rem',
    WebkitOverflowScrolling: 'touch',
    scrollbarWidth: 'none',
    msOverflowStyle: 'none'
  };

  const hasActiveAccounts = accounts.filter(a => a.status === 'active').length > 0;
  const hasAdditionalDetails = showFormDatePayer || showFormSplits || showFormNotes || showFormTags || showFormReceipts || hasActiveAccounts;
  const showDetailsSection = hasAdditionalDetails && (!useCollapsibleLayout || isAdditionalDetailsOpen);

  const allChipStyle: React.CSSProperties = {
    flexShrink: 0,
    padding: '0.38rem 0.7rem',
    borderRadius: '20px',
    border: '1px solid var(--border-color)',
    background: 'var(--bg-well)',
    color: 'var(--text-primary)',
    fontSize: '0.73rem',
    fontWeight: 600,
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
  const { quickItems: quickCategories, hasMore: hasMoreCategories } = getQuickPickSlice(
    filteredCategories,
    category,
    catFreq,
    4,
  );
  const categoryPickerItems: FoldPickerItem[] = sortByFrequency(
    filteredCategories,
    category,
    catFreq,
  ).map(cat => ({
    id: cat.id,
    label: cat.name,
    icon: cat.icon,
    keywords: cat.name,
  }));

  const currentMonthKey = new Date().toISOString().slice(0, 7);
  const getMonthlyAccountSpend = (accountId: string) =>
    expenses
      .filter(e => e.accountId === accountId && e.date.startsWith(currentMonthKey) && !e.isSettlement)
      .reduce((sum, e) => sum + e.amount, 0);

  const allActiveAccounts = accounts.filter(a => a.status === 'active');
  const eligibleAccounts = allActiveAccounts.filter(a => a.owner === 'joint' || a.owner === paidBy);
  const numAmountForRec = isMultiCurrency ? effectiveInrAmount : (parseFloat(amount.replace(/,/g, '')) || 0);
  const bestCardRec = allActiveAccounts.length > 0
    ? getBestCardRecommendation(
        eligibleAccounts.length > 0 ? eligibleAccounts : allActiveAccounts,
        {
          amount: numAmountForRec,
          categoryId: category,
          categoryName: selectedCategoryObj?.name,
          title,
          notes,
        },
        expenses,
      )
    : null;

  const accFreq = buildFrequencyMap(expenses, e => e.accountId);
  const { quickItems: quickAccounts, hasMore: hasMoreAccounts } = getQuickPickSlice(
    eligibleAccounts,
    selectedAccountId,
    accFreq,
    4,
    bestCardRec?.account.id,
  );
  const accountPickerItems: FoldPickerItem[] = sortByFrequency(
    eligibleAccounts,
    selectedAccountId,
    accFreq,
    bestCardRec?.account.id,
  ).map(acc => {
    const spent = getMonthlyAccountSpend(acc.id);
    const limit = acc.limit || 0;
    const isHighUtil = limit > 0 && (spent / limit) >= (accountsWarningThreshold / 100);
    const ownerLabel = acc.owner === 'joint' ? 'Joint' : acc.owner === 'A' ? household.nameA : household.nameB;
    const typeLabel = acc.type.toUpperCase();
    return {
      id: acc.id,
      label: acc.name,
      icon: acc.icon,
      subtitle: `${ownerLabel} · ${typeLabel}`,
      rightTop: spent > 0 || limit > 0 ? `${cSign}${Math.round(spent).toLocaleString()}` : undefined,
      rightBottom: limit > 0 ? `of ${cSign}${Math.round(limit).toLocaleString()}` : undefined,
      badge: bestCardRec?.account.id === acc.id ? '⭐ Best' : undefined,
      dotColor: isHighUtil ? 'var(--coral)' : undefined,
      keywords: `${acc.name} ${ownerLabel} ${typeLabel}`,
    };
  });

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '0' }}>
      <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '0' }}>
        
        {/* ═══ HEADER — Back + Title + Delete ═══ */}
        <div style={{ 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'space-between',
          marginBottom: '0.85rem'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <button
              type="button"
              onClick={onClose}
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
            <h2 style={{ 
              fontSize: '1.15rem', 
              fontFamily: 'var(--font-title)', 
              fontWeight: 700, 
              margin: 0,
              letterSpacing: '-0.02em'
            }}>
              {isEditing ? 'Edit Transaction' : 'Add Transaction'}
            </h2>
          </div>

          {isEditing && (
            <button
              type="button"
              onClick={handleDelete}
              title="Delete transaction"
              style={{
                background: 'var(--semantic-negative-bg)',
                border: 'var(--border-weight, 1px) solid var(--semantic-negative-border)',
                color: 'var(--semantic-negative)',
                cursor: 'pointer',
                padding: '0.45rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 'var(--radius-md)',
                transition: 'all 0.2s ease'
              }}
            >
              <Trash2 size={16} />
            </button>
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
          {/* Category Icon (tap to open full picker) */}
          <button
            type="button"
            data-fold-picker-trigger="true"
            onClick={() => setPickerMode('category')}
            title="Choose category"
            className="fold-icon-squircle"
            style={{
              width: '52px',
              height: '52px',
              position: 'relative',
              cursor: 'pointer',
              padding: 0,
            }}
          >
            <CategoryIcon icon={selectedCategoryObj?.icon || '❓'} size={24} color="var(--text-primary)" />
            <span
              style={{
                position: 'absolute',
                bottom: '-4px',
                right: '-4px',
                width: '18px',
                height: '18px',
                borderRadius: '50%',
                background: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--text-secondary)',
              }}
            >
              <ChevronDown size={11} />
            </span>
          </button>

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
                    background: isExactDebitEnabled ? 'var(--accent-light)' : 'var(--bg-well)',
                    border: isExactDebitEnabled ? '1px solid var(--accent)' : '1px solid var(--border-color)',
                    borderRadius: '8px',
                    padding: '0.2rem 0.45rem',
                    color: isExactDebitEnabled ? 'var(--accent)' : 'var(--text-secondary)',
                    fontSize: '0.66rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    transition: 'all 0.15s'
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

        {/* ═══ FORM BODY — Chip Rows + Inputs ═══ */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>

          {/* ── Space (Bucket) Chip Row (Core) ── */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600, minWidth: '52px', flexShrink: 0 }}>
              {UI_TERMINOLOGY.bucket}
            </span>
            <div style={chipRowStyle} className="no-scrollbar">
              {(() => {
                const filteredBuckets = buckets.filter(b => {
                  if (b.status !== 'active' && b.id !== bucketId) return false;
                  if (ownership === 'ours') {
                    // Shared transaction -> show only shared spaces
                    return b.type !== 'personal';
                  } else {
                    // Personal transaction -> both personal and shared spaces are valid
                    return true;
                  }
                });
                if (filteredBuckets.length === 0) {
                   return (
                     <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontStyle: 'italic', padding: '0.25rem 0' }}>
                       No personal spaces found. Create one in Spaces!
                     </span>
                   );
                }
                const sortedBuckets = [...filteredBuckets].sort((x, y) => (x.id === bucketId ? -1 : y.id === bucketId ? 1 : 0));
                return sortedBuckets.map(b => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => handleBucketChange(b.id)}
                    style={chipStyle(bucketId === b.id)}
                  >
                    {bucketId === b.id && <Check size={12} />}
                    <CategoryIcon icon={b.icon} size={14} />
                    <span>{b.name}</span>
                  </button>
                ));
              })()}
            </div>
          </div>

          {/* ── Category Chip Row (Top Used + All Picker) ── */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600, minWidth: '52px', flexShrink: 0 }}>
              Category
            </span>
            <div style={chipRowStyle} className="no-scrollbar">
              {quickCategories.map(cat => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  style={chipStyle(category === cat.id)}
                >
                  {category === cat.id && <Check size={12} />}
                  <CategoryIcon icon={cat.icon} size={14} />
                  <span>{cat.name}</span>
                </button>
              ))}
              {hasMoreCategories && (
                <button
                  type="button"
                  data-fold-picker-trigger="true"
                  onClick={() => setPickerMode('category')}
                  style={allChipStyle}
                >
                  <span>All</span>
                  <ChevronDown size={12} />
                </button>
              )}
            </div>
          </div>

          {/* ── Type (Ownership) Chip Row (Core) ── */}
          {!isSolo && showFormSplits && !isPersonalBucket && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600, minWidth: '52px', flexShrink: 0 }}>
                Type
              </span>
              <div style={chipRowStyle}>
                {(() => {
                  const ownerships = ['mine', 'ours', 'partner'] as const;
                  const sortedOwnerships = [...ownerships].sort((x, y) => (x === ownership ? -1 : y === ownership ? 1 : 0));
                  return sortedOwnerships.map(o => (
                    <button 
                      key={o}
                      type="button" 
                      onClick={() => handleOwnershipChange(o)}
                      style={chipStyle(ownership === o)}
                    >
                      {ownership === o && <Check size={12} />}
                      {o === 'mine' ? <User size={13} /> : o === 'ours' ? <Users size={13} /> : <Gift size={13} />}
                      <span>{o === 'mine' ? 'Mine' : o === 'ours' ? 'Ours' : 'Gift'}</span>
                    </button>
                  ));
                })()}
              </div>
            </div>
          )}

          {/* ── Title Input Card (Core) ── */}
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
              placeholder={`Title (defaults to "${selectedCategoryObj?.name || 'Expense'}")`} 
              style={{
                flex: 1,
                background: 'none',
                border: 'none',
                outline: 'none',
                color: 'var(--text-primary)',
                fontSize: '0.88rem',
                fontWeight: 500,
                padding: '0.65rem 0',
                fontFamily: 'var(--font-sans)'
              }}
            />
            <Type size={16} style={{ color: 'var(--text-muted)', flexShrink: 0, opacity: 0.5 }} />
          </div>

          {/* ── Additional Details Toggle Header ── */}
          {useCollapsibleLayout && hasAdditionalDetails && (
            <button
              type="button"
              onClick={() => setIsAdditionalDetailsOpen(!isAdditionalDetailsOpen)}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0.65rem 0',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: 'var(--text-secondary)',
                fontSize: '0.82rem',
                fontWeight: 600,
                width: '100%',
                textAlign: 'left',
                transition: 'all 0.2s ease',
                marginTop: '0.25rem',
                marginBottom: '0.25rem'
              }}
            >
              <span style={{ opacity: 0.85 }}>Additional Details</span>
              {isAdditionalDetailsOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
          )}

          {/* ── Collapsible Panel ── */}
          {showDetailsSection && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {/* Date Row & Paid By Row */}
              {showFormDatePayer && (
                <>
                  <div 
                    onClick={async () => {
                      const selected = await showDatePicker(date);
                      if (selected) setDate(selected);
                    }}
                    style={{ 
                      display: 'flex', 
                      alignItems: 'center', 
                      justifyContent: 'space-between',
                      padding: '0.65rem 0.85rem',
                      background: 'var(--bg-card)',
                      border: 'var(--border-weight, 1px) solid var(--border-color)',
                      borderRadius: 'var(--radius-md)',
                      cursor: 'pointer',
                      position: 'relative'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                      <Calendar size={18} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                      <span style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                        {formatDateLabel(date)}
                      </span>
                    </div>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      {new Date(date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </span>
                  </div>

                  {!isSolo && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                      <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600, minWidth: '52px', flexShrink: 0 }}>
                        Paid by
                      </span>
                      <div style={chipRowStyle}>
                        {(() => {
                          const payers = [
                            { key: 'A', name: household.nameA, color: 'var(--primary)' },
                            { key: 'B', name: household.nameB, color: 'var(--accent)' }
                          ];
                          const sortedPayers = [...payers].sort((x, y) => (x.key === paidBy ? -1 : y.key === paidBy ? 1 : 0));
                          return sortedPayers.map(p => (
                            <button
                              key={p.key}
                              type="button"
                              onClick={() => handlePayerChange(p.key as 'A' | 'B')}
                              disabled={ownership !== 'ours'}
                              style={{
                                ...chipStyle(paidBy === p.key),
                                opacity: ownership !== 'ours' ? 0.45 : 1
                              }}
                            >
                              {paidBy === p.key && <Check size={12} />}
                              <span>{p.name}</span>
                            </button>
                          ));
                        })()}
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* Account Selector (Opt-in) with Best Card Recommendation */}
              {allActiveAccounts.length > 0 && (() => {
                const numAmount = numAmountForRec;
                const selectedCatObj = selectedCategoryObj;

                const selectedAcc = accounts.find(a => a.id === selectedAccountId);
                const selectedReward = selectedAcc
                  ? calculateExpenseReward(
                      {
                        amount: numAmount,
                        categoryId: category,
                        categoryName: selectedCatObj?.name,
                        title,
                        notes
                      },
                      selectedAcc,
                      expenses
                    )
                  : null;

                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                    {/* Best Card Recommendation Banner */}
                    {bestCardRec && (
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '0.45rem 0.75rem',
                        borderRadius: '10px',
                        background: 'var(--accent-light)',
                        border: '1px solid var(--accent-border)',
                        gap: '0.5rem'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', minWidth: 0 }}>
                          <Sparkles size={14} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            <strong style={{ color: 'var(--text-primary)' }}>Best Card: </strong>
                            <span style={{ fontWeight: 600, color: 'var(--accent)' }}>{bestCardRec.account.name}</span>
                            {' '}
                            <span>
                              ({numAmount > 0
                                ? `${bestCardRec.result.ratePercent}% · ~${cSign}${bestCardRec.result.valueInInr} ${bestCardRec.result.unitName}`
                                : bestCardRec.result.ruleDescription.includes('%')
                                  ? bestCardRec.result.ruleDescription
                                  : `${bestCardRec.result.ratePercent}% · ${bestCardRec.result.ruleDescription}`})
                            </span>
                          </div>
                        </div>
                        {selectedAccountId !== bestCardRec.account.id && (
                          <button
                            type="button"
                            onClick={() => setSelectedAccountId(bestCardRec.account.id)}
                            style={{
                              padding: '0.25rem 0.55rem',
                              borderRadius: '12px',
                              border: 'none',
                              background: 'var(--accent)',
                              color: '#fff',
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                              flexShrink: 0
                            }}
                          >
                            Use Card
                          </button>
                        )}
                      </div>
                    )}

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                      <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600, minWidth: '52px', flexShrink: 0 }}>
                        Account
                      </span>
                      <div style={{ display: 'flex', gap: '0.4rem', overflowX: 'auto', flex: 1, paddingBottom: '0.15rem', scrollbarWidth: 'none' }}>
                        {quickAccounts.map(acc => {
                          const isSelected = selectedAccountId === acc.id;
                          const isBestCard = bestCardRec?.account.id === acc.id;
                          const limit = acc.limit || 0;
                          const spent = getMonthlyAccountSpend(acc.id);
                          const isHighUtil = limit > 0 && (spent / limit) >= (accountsWarningThreshold / 100);

                          return (
                            <button
                              key={acc.id}
                              type="button"
                              onClick={() => setSelectedAccountId(isSelected ? '' : acc.id)}
                              style={{
                                ...chipStyle(isSelected),
                                border: isSelected
                                  ? '1.5px solid var(--accent)'
                                  : isBestCard
                                    ? '1.5px dashed var(--accent)'
                                    : '1px solid var(--border-color)',
                                background: isSelected || isBestCard ? 'var(--accent-light)' : 'var(--bg-card)',
                              }}
                            >
                              {isSelected && <Check size={12} />}
                              <CategoryIcon icon={acc.icon} size={14} />
                              <span>{acc.name}</span>
                              {isBestCard && !isSelected && (
                                <span title="Best reward card" style={{ display: 'inline-flex', alignItems: 'center' }}>
                                  <Sparkles size={11} style={{ color: 'var(--accent)' }} />
                                </span>
                              )}
                              {isHighUtil && <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--coral)' }} title="High utilization warning" />}
                            </button>
                          );
                        })}
                        {hasMoreAccounts && (
                          <button
                            type="button"
                            data-fold-picker-trigger="true"
                            onClick={() => setPickerMode('account')}
                            style={allChipStyle}
                          >
                            <span>All</span>
                            <ChevronDown size={12} />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Selected Card Reward Preview (hide if identical to Best Card banner) */}
                    {selectedReward && selectedReward.ratePercent > 0 && selectedAccountId !== bestCardRec?.account.id && (
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        fontSize: '0.68rem',
                        color: 'var(--accent)',
                        paddingLeft: '58px'
                      }}>
                        <Sparkles size={11} />
                        <span>
                          {numAmount > 0 
                            ? `Earns ~${selectedReward.points} ${selectedReward.unitName} (${selectedReward.ruleDescription})`
                            : selectedReward.ruleDescription.includes('%')
                              ? `Earns ${selectedReward.ruleDescription}`
                              : `Earns ${selectedReward.ratePercent}% (${selectedReward.ruleDescription})`}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Ownership Chip Row (Type) & Splits */}
              {!isSolo && showFormSplits && (
                <>

                  {ownership === 'ours' && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                      <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600, minWidth: '52px', flexShrink: 0 }}>
                        Split
                      </span>
                      <div style={chipRowStyle}>
                        {(() => {
                          const methods = [
                            { key: 'equal', label: '50/50', disabled: false },
                            { key: 'income', label: 'Income', disabled: household.incomeA === 0 || household.incomeB === 0 },
                            { key: 'percentage', label: '% Custom', disabled: false },
                            { key: 'exact', label: 'Exact', disabled: false },
                            { key: 'none', label: 'No Split', disabled: false }
                          ];
                          const sortedMethods = [...methods].sort((x, y) => (x.key === splitMethod ? -1 : y.key === splitMethod ? 1 : 0));
                          return sortedMethods.map(m => (
                            <button 
                              key={m.key}
                              type="button" 
                              onClick={() => setSplitMethod(m.key as any)}
                              disabled={m.disabled}
                              style={{
                                ...chipStyle(splitMethod === m.key),
                                opacity: m.disabled ? 0.4 : 1
                              }}
                            >
                              {splitMethod === m.key && <Check size={12} />}
                              <span>{m.label}</span>
                            </button>
                          ));
                        })()}
                      </div>
                    </div>
                  )}

                  {ownership === 'ours' && (splitMethod === 'percentage' || splitMethod === 'exact') && (
                    <div style={{ 
                      display: 'flex',
                      gap: '0.75rem', 
                      padding: '0.65rem 0.85rem',
                      background: 'var(--bg-card)',
                      borderRadius: 'var(--radius-md)',
                      border: 'var(--border-weight, 1px) solid var(--border-color)',
                      marginLeft: '0'
                    }}>
                      <div style={{ flex: 1 }}>
                        <label style={{ fontSize: '0.6rem', color: 'var(--text-muted)', fontWeight: 600, display: 'block', marginBottom: '0.3rem' }}>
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
                          className="form-input" 
                          style={{ padding: '0.4rem 0.5rem', fontSize: '0.85rem', borderRadius: '10px' }}
                        />
                      </div>
                      <div style={{ flex: 1 }}>
                        <label style={{ fontSize: '0.6rem', color: 'var(--text-muted)', fontWeight: 600, display: 'block', marginBottom: '0.3rem' }}>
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
                          className="form-input" 
                          style={{ padding: '0.4rem 0.5rem', fontSize: '0.85rem', borderRadius: '10px' }}
                        />
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* Notes Input Card */}
              {showFormNotes && (
                <div style={{
                  background: 'var(--bg-card)',
                  border: 'var(--border-weight, 1px) solid var(--border-color)',
                  borderRadius: 'var(--radius-md)',
                  padding: '0.15rem 0.85rem',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.5rem'
                }}>
                  <textarea 
                    value={notes} 
                    onChange={(e) => setNotes(e.target.value)} 
                    onFocus={() => setIsNumPadOpen(false)}
                    placeholder="Notes"
                    rows={2}
                    style={{
                      flex: 1,
                      background: 'none',
                      border: 'none',
                      outline: 'none',
                      color: 'var(--text-primary)',
                      fontSize: '0.85rem',
                      fontWeight: 500,
                      padding: '0.65rem 0',
                      fontFamily: 'var(--font-sans)',
                      resize: 'none',
                      lineHeight: 1.5
                    }}
                  />
                  <MessageSquare size={16} style={{ color: 'var(--text-muted)', flexShrink: 0, opacity: 0.5, marginTop: '0.7rem' }} />
                </div>
              )}

              {/* Tags/Labels Input Card */}
              {showFormTags && (
                <div style={{
                  background: 'var(--bg-card)',
                  border: 'var(--border-weight, 1px) solid var(--border-color)',
                  borderRadius: 'var(--radius-md)',
                  padding: '0.65rem 0.85rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.45rem'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <input 
                      type="text"
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={handleTagInputKeyDown}
                      onFocus={() => setIsNumPadOpen(false)}
                      placeholder="Add labels (press Enter, Space or Comma)"
                      style={{
                        flex: 1,
                        background: 'none',
                        border: 'none',
                        outline: 'none',
                        color: 'var(--text-primary)',
                        fontSize: '0.85rem',
                        fontWeight: 500,
                        padding: '0.35rem 0',
                        fontFamily: 'var(--font-sans)'
                      }}
                    />
                    <Tag size={16} style={{ color: 'var(--text-muted)', flexShrink: 0, opacity: 0.5 }} />
                  </div>

                  {tags.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginTop: '0.15rem' }}>
                      {tags.map((tag) => (
                        <span 
                          key={tag} 
                          className="tag-pill" 
                          style={{ 
                            background: 'var(--accent-light)', 
                            color: 'var(--accent)',
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            padding: '4px 10px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.28rem',
                            cursor: 'pointer',
                            border: '1px solid var(--accent-border)'
                          }}
                          onClick={() => handleRemoveTag(tag)}
                        >
                          #{tag}
                          <X size={11} style={{ color: 'var(--accent)' }} />
                        </span>
                      ))}
                    </div>
                  )}

                  {suggestedTags.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginTop: '0.2rem', borderTop: '1px solid var(--fold-divider)', paddingTop: '0.45rem' }}>
                      <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', alignSelf: 'center', marginRight: '0.2rem' }}>Recent:</span>
                      {suggestedTags.map((tag) => (
                        <span 
                          key={tag} 
                          className="tag-pill" 
                          style={{ 
                            borderColor: 'var(--border-color)', 
                            color: 'var(--text-secondary)',
                            fontSize: '0.66rem',
                            fontWeight: 500,
                            padding: '3px 8px',
                            cursor: 'pointer',
                            background: 'var(--bg-well)'
                          }}
                          onClick={() => handleAddTag(tag)}
                        >
                          +{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Optional: Link to Recurring Bill Dropdown */}
              {activeRecurring.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', userSelect: 'none', paddingLeft: '0.2rem' }}>
                    <input
                      type="checkbox"
                      id="isRecurringBillCheckbox"
                      checked={isRecurringBill}
                      onChange={(e) => {
                        setIsRecurringBill(e.target.checked);
                        if (!e.target.checked) setSelectedRecurringId('');
                      }}
                      style={{ cursor: 'pointer', width: '16px', height: '16px', accentColor: 'var(--fold-navy-btn)' }}
                    />
                    <label 
                      htmlFor="isRecurringBillCheckbox" 
                      style={{ 
                        fontSize: '0.8rem', 
                        fontWeight: 600, 
                        color: 'var(--text-secondary)', 
                        cursor: 'pointer' 
                      }}
                    >
                      Paid a recurring bill?
                    </label>
                  </div>

                  {isRecurringBill && (
                    <div style={{
                      background: 'var(--bg-card)',
                      border: 'var(--border-weight, 1px) solid var(--border-color)',
                      borderRadius: 'var(--radius-md)',
                      padding: '0.65rem 0.85rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.65rem'
                    }}>
                      <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600, minWidth: '52px', flexShrink: 0 }}>
                        Link Bill
                      </span>
                      <select
                        value={selectedRecurringId}
                        onChange={(e) => setSelectedRecurringId(e.target.value)}
                        style={{
                          flex: 1,
                          background: 'none',
                          border: 'none',
                          outline: 'none',
                          color: 'var(--text-primary)',
                          fontSize: '0.82rem',
                          fontWeight: 500,
                          fontFamily: 'var(--font-sans)',
                          cursor: 'pointer'
                        }}
                      >
                        <option value="">-- Select Recurring Bill to Link --</option>
                        {activeRecurring.map(re => (
                          <option key={re.id} value={re.id}>
                            {re.title} ({re.type || 'Bill'} - {cSign}{re.amount.toLocaleString()})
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
                  onClick={() => { if (receipt) setShowPreview(true); }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0.6rem 0.85rem',
                    background: 'var(--bg-card)',
                    border: 'var(--border-weight, 1px) solid var(--border-color)',
                    borderRadius: 'var(--radius-md)',
                    cursor: receipt ? 'pointer' : 'default',
                    position: 'relative',
                    marginBottom: '0.5rem'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                    <Paperclip size={16} style={{ color: receipt ? 'var(--primary)' : 'var(--text-muted)' }} />
                    <span style={{ 
                      fontSize: '0.85rem', 
                      color: receipt ? 'var(--primary)' : 'var(--text-secondary)',
                      fontWeight: receipt ? 600 : 500
                    }}>
                      {receipt ? (receipt.startsWith('data:') ? 'Receipt attached (Local)' : 'Receipt attached (Cloud)') : 'Add attachment'}
                    </span>
                  </div>
                  {receipt ? (
                    <button 
                      type="button" 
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
                      <X size={12} />
                    </button>
                  ) : (
                    <>
                      <label style={{
                        width: '28px',
                        height: '28px',
                        borderRadius: '50%',
                        background: 'var(--bg-opacity-04)',
                        border: 'var(--border-weight, 1px) solid var(--border-color)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        color: 'var(--text-muted)'
                      }}>
                        <Camera size={13} />
                        <input 
                          type="file" 
                          accept="image/*" 
                          onChange={handleReceiptChange} 
                          style={{ display: 'none' }} 
                        />
                      </label>
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Spacer to push content above sticky keypad */}
          {isNumPadOpen && <div style={{ height: '300px', flexShrink: 0 }} />}

          {/* ── Action Buttons ── */}
          {!isNumPadOpen && (
            <div style={{
              display: 'flex',
              paddingTop: '0.85rem',
              paddingBottom: '0.85rem',
              borderTop: 'var(--border-weight, 1px) solid var(--border-color)'
            }}>
              <button 
                type="submit" 
                disabled={isUploading}
                style={primaryCtaStyle}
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
              </button>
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
                    <CategoryIcon icon={acc.icon} size={14} />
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

          {/* Key Grid */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gap: '0.4rem',
            padding: '0 0.25rem'
          }}>
            {/* Row 1 */}
            <button type="button" onClick={() => handleNumPadPress('7')} className="virtual-keypad-btn">7</button>
            <button type="button" onClick={() => handleNumPadPress('8')} className="virtual-keypad-btn">8</button>
            <button type="button" onClick={() => handleNumPadPress('9')} className="virtual-keypad-btn">9</button>
            <button type="button" onClick={() => handleNumPadPress('÷')} className="virtual-keypad-btn virtual-keypad-operator">÷</button>

            {/* Row 2 */}
            <button type="button" onClick={() => handleNumPadPress('4')} className="virtual-keypad-btn">4</button>
            <button type="button" onClick={() => handleNumPadPress('5')} className="virtual-keypad-btn">5</button>
            <button type="button" onClick={() => handleNumPadPress('6')} className="virtual-keypad-btn">6</button>
            <button type="button" onClick={() => handleNumPadPress('×')} className="virtual-keypad-btn virtual-keypad-operator">×</button>

            {/* Row 3 */}
            <button type="button" onClick={() => handleNumPadPress('1')} className="virtual-keypad-btn">1</button>
            <button type="button" onClick={() => handleNumPadPress('2')} className="virtual-keypad-btn">2</button>
            <button type="button" onClick={() => handleNumPadPress('3')} className="virtual-keypad-btn">3</button>
            <button type="button" onClick={() => handleNumPadPress('-')} className="virtual-keypad-btn virtual-keypad-operator">-</button>

            {/* Row 4 */}
            <button type="button" onClick={() => handleNumPadPress('0')} className="virtual-keypad-btn">0</button>
            <button type="button" onClick={() => handleNumPadPress('.')} className="virtual-keypad-btn">.</button>
            <button
              type="button"
              onClick={() => handleNumPadPress('⌫')}
              className="virtual-keypad-btn virtual-keypad-operator"
              style={{
                color: 'var(--coral)',
                borderColor: 'var(--border-color)',
                background: 'var(--bg-well)'
              }}
              title="Backspace"
            >
              ⌫
            </button>
            <button type="button" onClick={() => handleNumPadPress('+')} className="virtual-keypad-btn virtual-keypad-operator">+</button>
          </div>

          {/* Integrated Save Button */}
          <div style={{ padding: '0.25rem 0.25rem 0.5rem', marginTop: '0.2rem' }}>
            <button 
              type="button" 
              onClick={() => handleSave()}
              disabled={isUploading}
              style={primaryCtaStyle}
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
            </button>
          </div>
        </div>,
        shellElement
      )}

      {showPreview && receipt && (
        <ReceiptPreviewModal
          imageUrl={receipt}
          onClose={() => setShowPreview(false)}
          title={title || 'Receipt Preview'}
        />
      )}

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
