import React, { useState, useEffect } from 'react';
import { useApp, getTagColor } from '../context/AppContext';
import { UI_TERMINOLOGY, getCurrencySymbol } from '../constants/appConfig';
import { type Expense, type OwnershipType, type VisibilityType, type SplitMethod } from '../types';
import { Camera, Save, X, Calendar, Paperclip, Type, MessageSquare, Trash2, ArrowLeft, Check, Tag } from 'lucide-react';
import { formatNumberString, handleNumberInputChange } from '../utils/numberHelpers';

interface ExpenseFormProps {
  expenseId?: string; // If editing
  prefilledData?: Partial<Expense>; // If creating from template
  onClose: () => void;
}

export const ExpenseForm: React.FC<ExpenseFormProps> = ({ expenseId, prefilledData, onClose }) => {
  const { 
    currentUser, 
    household, 
    expenses, 
    buckets,
    categories, 
    addExpense, 
    editExpense,
    deleteExpense,
    showConfirm
  } = useApp();

  const isEditing = !!expenseId;
  const editingExpense = isEditing ? expenses.find(e => e.id === expenseId) : null;
  const cSign = household.currency || '₹';

  // Form states
  const [amount, setAmount] = useState<string>('');
  const [title, setTitle] = useState<string>('');
  const [category, setCategory] = useState<string>(() => {
    const defaultCat = categories.find(c => !c.isArchived && c.name.toLowerCase() === 'groceries')
      || categories.find(c => !c.isArchived)
      || categories[0];
    return defaultCat ? defaultCat.id : 'cat-groceries';
  });
  const [date, setDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState<string>('');
  const [receipt, setReceipt] = useState<string>('');
  const [paidBy, setPaidBy] = useState<'A' | 'B'>('A');
  const [ownership, setOwnership] = useState<OwnershipType>('ours');
  const [visibility, setVisibility] = useState<VisibilityType>('shared');
  const [splitMethod, setSplitMethod] = useState<SplitMethod>(() => {
    if (household.incomeA === 0 || household.incomeB === 0) return 'equal';
    return household.mode === 'income-based' ? 'income' : 'equal';
  });
  const [bucketId, setBucketId] = useState<string>('b-1');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState<string>('');
  
  // Split values (custom percentages or exact amounts)
  const [splitA, setSplitA] = useState<string>('50');
  const [splitB, setSplitB] = useState<string>('50');

  const selectedBucketObj = buckets.find(b => b.id === bucketId);
  const isPersonalBucket = selectedBucketObj?.type === 'personal';
  const selectedCategoryObj = categories.find(c => c.id === category);

  const bucketCurrency = selectedBucketObj?.currency || household.primaryCurrencyCode || 'INR';
  const isMultiCurrency = bucketCurrency !== (household.primaryCurrencyCode || 'INR');
  const bucketCurrencySymbol = getCurrencySymbol(bucketCurrency);

  useEffect(() => {
    if (editingExpense) {
      if (editingExpense.originalCurrency && editingExpense.originalAmount !== undefined) {
        setAmount(formatNumberString(editingExpense.originalAmount.toString()));
      } else {
        setAmount(formatNumberString(editingExpense.amount.toString()));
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
      } else if (prefilledData.amount !== undefined) {
        setAmount(formatNumberString(prefilledData.amount.toString()));
      }
      if (prefilledData.title) setTitle(prefilledData.title);
      if (prefilledData.category) setCategory(prefilledData.category);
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
      if (prefilledData.bucketId) setBucketId(prefilledData.bucketId);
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
      const selectedBucket = buckets.find(b => b.id === bucketId);
      if (selectedBucket) {
        let method = selectedBucket.defaultSplitMethod;
        if (method === 'income' && (household.incomeA === 0 || household.incomeB === 0)) {
          method = 'equal';
        }
        setSplitMethod(method);
      } else {
        setSplitMethod(
          household.mode === 'income-based' && household.incomeA > 0 && household.incomeB > 0
            ? 'income'
            : 'equal'
        );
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
      const reader = new FileReader();
      reader.onloadend = () => {
        setReceipt(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();

    const amt = parseFloat(amount.replace(/,/g, ''));
    if (isNaN(amt) || amt <= 0) {
      alert('Please enter a valid amount');
      return;
    }

    if (!title.trim()) {
      alert('Please enter a title');
      return;
    }

    const finalOwnership = isPersonalBucket ? 'mine' : ownership;
    const finalVisibility = isPersonalBucket ? 'private' : visibility;
    const finalSplitMethod = isPersonalBucket ? 'exact' : (finalOwnership === 'ours' ? splitMethod : 'exact');
    const finalPaidBy = isPersonalBucket ? currentUser : paidBy;

    const safeRate = (household.exchangeRates?.[bucketCurrency] || 1) > 0 ? (household.exchangeRates?.[bucketCurrency] || 1) : 1;
    const convertedAmt = isMultiCurrency ? amt / safeRate : amt;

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
        details = { A: convertedAmt * (pctA / 100), B: convertedAmt * (pctB / 100) };
      } else if (finalSplitMethod === 'exact') {
        const valA = parseFloat(splitA.replace(/,/g, ''));
        const valB = parseFloat(splitB.replace(/,/g, ''));
        if (isNaN(valA) || isNaN(valB) || Math.abs(valA + valB - amt) > 0.05) {
          alert(`Exact amounts must sum to the total amount (${bucketCurrencySymbol}${formatNumberString(amt.toString())})`);
          return;
        }
        // Convert split values to primary currency
        details = { A: valA / safeRate, B: valB / safeRate };
      }
    }

    const payload: Omit<Expense, 'id'> = {
      amount: convertedAmt,
      title: title.trim(),
      category,
      date,
      notes: notes.trim() || undefined,
      receipt: receipt || undefined,
      paidBy: finalPaidBy,
      ownership: finalOwnership,
      visibility: finalVisibility,
      splitMethod: finalSplitMethod,
      splitDetails: details,
      bucketId,
      tags: tags.length > 0 ? tags : undefined,
      ...(isMultiCurrency ? {
        originalAmount: amt,
        originalCurrency: bucketCurrency,
        exchangeRate: safeRate
      } : {})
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
    const today = new Date().toISOString().split('T')[0];
    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
    if (dateStr === today) return 'Today';
    if (dateStr === yesterday) return 'Yesterday';
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  };

  const catColor = selectedCategoryObj?.color || '#6b7280';

  // Chip row style helper
  const chipStyle = (isSelected: boolean, accentColor?: string) => {
    // Determine contrast-safe color if selected
    let displayColor = accentColor || 'var(--accent)';
    
    // If the color is hex-based, let's check its brightness
    if (isSelected && displayColor && displayColor.startsWith('#')) {
      const color = displayColor.slice(1);
      if (color.length === 6 || color.length === 3) {
        const r = parseInt(color.length === 3 ? color[0]+color[0] : color.slice(0, 2), 16);
        const g = parseInt(color.length === 3 ? color[1]+color[1] : color.slice(2, 4), 16);
        const b = parseInt(color.length === 3 ? color[2]+color[2] : color.slice(4, 6), 16);
        
        // YIQ brightness formula
        const yiq = (r * 299 + g * 587 + b * 114) / 1000;
        
        // Determine theme mode (default is dark-mode)
        const isDarkMode = document.documentElement.classList.contains('dark-mode') || 
                           !document.documentElement.classList.contains('light-mode');
                           
        if (isDarkMode && yiq < 60) {
          displayColor = 'var(--text-primary)';
        } else if (!isDarkMode && yiq > 200) {
          displayColor = 'var(--text-primary)';
        }
      }
    }

    return {
      flexShrink: 0 as const,
      padding: '0.4rem 0.75rem',
      borderRadius: '20px',
      border: isSelected 
        ? `2px solid ${displayColor}` 
        : 'var(--border-weight, 1px) solid var(--border-color)',
      background: isSelected 
        ? (displayColor.startsWith('var(') ? `${displayColor.replace(')', '-light)')}` : `${displayColor}18`)
        : 'var(--bg-card)',
      color: isSelected 
        ? displayColor 
        : 'var(--text-secondary)',
      fontSize: '0.75rem',
      fontWeight: isSelected ? 700 : 500,
      cursor: 'pointer',
      display: 'flex' as const,
      alignItems: 'center' as const,
      gap: '0.35rem',
      transition: 'all 0.2s ease',
      whiteSpace: 'nowrap' as const,
      opacity: isSelected ? 1 : 0.6, // Fades inactive chips so the selected one pops
      boxShadow: isSelected 
        ? `0 2px 8px ${displayColor.startsWith('var(') ? 'rgba(139, 92, 246, 0.15)' : `${displayColor}20`}`
        : 'none'
    };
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

        {/* ═══ HERO SECTION — Category Color Gradient + Icon + Amount ═══ */}
        <div style={{
          background: `linear-gradient(145deg, ${catColor}30, ${catColor}08)`,
          borderRadius: 'var(--radius-lg)',
          padding: '1.75rem 1.25rem 1.5rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem',
          marginBottom: '1rem',
          border: `var(--border-weight, 1px) solid ${catColor}20`,
          position: 'relative',
          overflow: 'hidden'
        }}>
          {/* Decorative glow */}
          <div style={{
            position: 'absolute',
            top: '-40px',
            right: '-40px',
            width: '120px',
            height: '120px',
            borderRadius: '50%',
            background: `${catColor}15`,
            filter: 'blur(30px)',
            pointerEvents: 'none'
          }} />
          
          {/* Category Icon */}
          <div style={{
            width: '64px',
            height: '64px',
            borderRadius: '18px',
            background: `${catColor}20`,
            border: `var(--border-weight, 1px) solid ${catColor}30`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '2rem',
            flexShrink: 0,
            position: 'relative'
          }}>
            {selectedCategoryObj?.icon || '❓'}
          </div>

          {/* Amount + Category Name */}
          <div style={{ 
            flex: 1, 
            display: 'flex', 
            flexDirection: 'column', 
            alignItems: 'flex-end',
            position: 'relative'
          }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.15rem' }}>
              <span style={{ 
                fontSize: '1rem', 
                fontWeight: 700, 
                color: 'var(--text-secondary)',
                opacity: 0.7
              }}>
                {bucketCurrencySymbol}
              </span>
              <input 
                type="text" 
                inputMode="decimal"
                value={amount} 
                onChange={(e) => handleNumberInputChange(e, setAmount)} 
                placeholder="0" 
                style={{ 
                  fontSize: '2.25rem', 
                  fontWeight: 700, 
                  fontFamily: 'var(--font-title)',
                  letterSpacing: '-0.03em',
                  color: 'var(--text-primary)',
                  background: 'none',
                  border: 'none',
                  outline: 'none',
                  textAlign: 'right',
                  width: '100%',
                  padding: 0,
                  margin: 0,
                  lineHeight: 1.1
                }}
                required
                autoFocus={!isEditing}
              />
            </div>
            {isMultiCurrency && amount && !isNaN(parseFloat(amount)) && (
              <div style={{
                marginTop: '0.25rem',
                padding: '0.25rem 0.5rem',
                border: '1px dashed var(--border-color)',
                borderRadius: '6px',
                fontSize: '0.7rem',
                color: 'var(--text-secondary)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.25rem',
                background: 'rgba(255, 255, 255, 0.02)'
              }}>
                <span>≈</span>
                <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                  {cSign}{(parseFloat(amount) / (household.exchangeRates?.[bucketCurrency] || 1)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                <span style={{ opacity: 0.6 }}>
                  (1 {bucketCurrency} ≈ {cSign}{(1 / (household.exchangeRates?.[bucketCurrency] || 1)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })})
                </span>
              </div>
            )}
            <span style={{ 
              fontSize: '0.78rem', 
              color: catColor, 
              fontWeight: 600,
              marginTop: '0.2rem'
            }}>
              {selectedCategoryObj?.name || 'Select category'}
            </span>
          </div>
        </div>

        {/* ═══ FORM BODY — Chip Rows + Inputs ═══ */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>

          {/* ── Date Row ── */}
          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'space-between',
            padding: '0.65rem 0.85rem',
            background: 'var(--bg-card)',
            border: 'var(--border-weight, 1px) solid var(--border-color)',
            borderRadius: 'var(--radius-md)',
            cursor: 'pointer',
            position: 'relative'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <Calendar size={18} style={{ color: 'var(--accent)', flexShrink: 0 }} />
              <span style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                {formatDateLabel(date)}
              </span>
            </div>
            <input 
              type="date" 
              value={date} 
              onChange={(e) => setDate(e.target.value)} 
              onClick={(e) => {
                try {
                  e.currentTarget.showPicker();
                } catch (err) {
                  console.error(err);
                }
              }}
              required
              style={{ 
                position: 'absolute',
                inset: 0,
                opacity: 0,
                cursor: 'pointer',
                width: '100%',
                height: '100%',
                zIndex: 10
              }}
            />
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              {new Date(date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
            </span>
          </div>

          {/* ── Paid By Row ── */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600, minWidth: '52px', flexShrink: 0 }}>
              Paid by
            </span>
            <div style={chipRowStyle}>
              <button
                type="button"
                onClick={() => setPaidBy('A')}
                disabled={ownership !== 'ours'}
                style={chipStyle(paidBy === 'A', 'var(--primary)')}
              >
                {paidBy === 'A' && <Check size={12} />}
                <span>{household.nameA}</span>
              </button>
              <button
                type="button"
                onClick={() => setPaidBy('B')}
                disabled={ownership !== 'ours'}
                style={chipStyle(paidBy === 'B', 'var(--accent)')}
              >
                {paidBy === 'B' && <Check size={12} />}
                <span>{household.nameB}</span>
              </button>
            </div>
          </div>

          {/* ── Category Chip Row ── */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600, minWidth: '52px', flexShrink: 0 }}>
              Category
            </span>
            <div style={chipRowStyle} className="no-scrollbar">
              {categories.filter(c => !c.isArchived || c.id === category).map(cat => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  style={chipStyle(category === cat.id, cat.color)}
                >
                  {category === cat.id && <Check size={12} />}
                  <span>{cat.icon}</span>
                  <span>{cat.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* ── Bucket Chip Row ── */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600, minWidth: '52px', flexShrink: 0 }}>
              {UI_TERMINOLOGY.bucket}
            </span>
            <div style={chipRowStyle} className="no-scrollbar">
              {buckets.filter(b => {
                if (b.type === 'personal') {
                  return b.createdBy === currentUser;
                }
                return true;
              }).map(b => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => handleBucketChange(b.id)}
                  style={chipStyle(bucketId === b.id, b.color)}
                >
                  {bucketId === b.id && <Check size={12} />}
                  <span>{b.icon}</span>
                  <span>{b.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* ── Ownership Chip Row ── */}
          {!isPersonalBucket && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600, minWidth: '52px', flexShrink: 0 }}>
                Type
              </span>
              <div style={chipRowStyle}>
                {(['mine', 'ours', 'partner'] as const).map(o => (
                  <button 
                    key={o}
                    type="button" 
                    onClick={() => handleOwnershipChange(o)}
                    style={chipStyle(ownership === o)}
                  >
                    {ownership === o && <Check size={12} />}
                    <span>{o === 'mine' ? '👤 Mine' : o === 'ours' ? '👥 Ours' : '🎁 Gift'}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* ── Split Method Row (only when Ours) ── */}
          {ownership === 'ours' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600, minWidth: '52px', flexShrink: 0 }}>
                Split
              </span>
              <div style={chipRowStyle}>
                <button type="button" onClick={() => setSplitMethod('equal')} style={chipStyle(splitMethod === 'equal')}>
                  {splitMethod === 'equal' && <Check size={12} />}
                  <span>50/50</span>
                </button>
                <button 
                  type="button" 
                  onClick={() => setSplitMethod('income')} 
                  disabled={household.incomeA === 0 || household.incomeB === 0}
                  style={{
                    ...chipStyle(splitMethod === 'income'),
                    opacity: (household.incomeA === 0 || household.incomeB === 0) ? 0.4 : (splitMethod === 'income' ? 1 : 0.6)
                  }}
                >
                  {splitMethod === 'income' && <Check size={12} />}
                  <span>Income</span>
                </button>
                <button type="button" onClick={() => setSplitMethod('percentage')} style={chipStyle(splitMethod === 'percentage')}>
                  {splitMethod === 'percentage' && <Check size={12} />}
                  <span>% Custom</span>
                </button>
                <button type="button" onClick={() => setSplitMethod('exact')} style={chipStyle(splitMethod === 'exact')}>
                  {splitMethod === 'exact' && <Check size={12} />}
                  <span>Exact</span>
                </button>
              </div>
            </div>
          )}

          {/* ── Custom Split Detail (conditional) ── */}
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
                  {household.nameA} ({splitMethod === 'percentage' ? '%' : bucketCurrencySymbol})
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
                      const cleanAmt = parseFloat((amount || '').replace(/,/g, '')) || 0;
                      const cleanA = parseFloat(e.target.value.replace(/,/g, '')) || 0;
                      const cleanB = cleanAmt - cleanA;
                      
                      const formattedA = formatNumberString(e.target.value);
                      setSplitA(formattedA);
                      setSplitB(formatNumberString(cleanB.toFixed(2)));
                    }
                  }} 
                  className="form-input" 
                  style={{ padding: '0.4rem 0.5rem', fontSize: '0.85rem', borderRadius: '10px' }}
                />
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: '0.6rem', color: 'var(--text-muted)', fontWeight: 600, display: 'block', marginBottom: '0.3rem' }}>
                  {household.nameB} ({splitMethod === 'percentage' ? '%' : bucketCurrencySymbol})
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
                      const cleanAmt = parseFloat((amount || '').replace(/,/g, '')) || 0;
                      const cleanB = parseFloat(e.target.value.replace(/,/g, '')) || 0;
                      const cleanA = cleanAmt - cleanB;
                      
                      const formattedB = formatNumberString(e.target.value);
                      setSplitB(formattedB);
                      setSplitA(formatNumberString(cleanA.toFixed(2)));
                    }
                  }} 
                  className="form-input" 
                  style={{ padding: '0.4rem 0.5rem', fontSize: '0.85rem', borderRadius: '10px' }}
                />
              </div>
            </div>
          )}

          {/* ── Title Input Card ── */}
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
              onChange={(e) => setTitle(e.target.value)} 
              placeholder="Title" 
              required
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

          {/* ── Notes Input Card ── */}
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

          {/* ── Tags/Labels Input Card ── */}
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

            {/* Selected Tags Pills */}
            {tags.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginTop: '0.15rem' }}>
                {tags.map((tag) => (
                  <span 
                    key={tag} 
                    className="tag-pill" 
                    style={{ 
                      background: getTagColor(tag), 
                      color: '#ffffff',
                      fontSize: '0.65rem',
                      fontWeight: 700,
                      padding: '3px 8px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.25rem',
                      cursor: 'pointer',
                      border: 'none'
                    }}
                    onClick={() => handleRemoveTag(tag)}
                  >
                    #{tag}
                    <X size={10} style={{ color: '#ffffff', opacity: 0.9 }} />
                  </span>
                ))}
              </div>
            )}

            {/* Tag Suggestions */}
            {suggestedTags.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginTop: '0.2rem', borderTop: '1px solid rgba(255,255,255,0.04)', paddingTop: '0.4rem' }}>
                <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', alignSelf: 'center', marginRight: '0.2rem' }}>Recent:</span>
                {suggestedTags.map((tag) => (
                  <span 
                    key={tag} 
                    className="tag-pill" 
                    style={{ 
                      borderColor: 'var(--border-color)', 
                      color: 'var(--text-secondary)',
                      fontSize: '0.62rem',
                      fontWeight: 500,
                      padding: '2px 6px',
                      cursor: 'pointer',
                      background: 'rgba(255,255,255,0.02)'
                    }}
                    onClick={() => handleAddTag(tag)}
                  >
                    +{tag}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* ── Receipt / Attachment Row ── */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0.6rem 0.85rem',
            background: 'var(--bg-card)',
            border: 'var(--border-weight, 1px) solid var(--border-color)',
            borderRadius: 'var(--radius-md)',
            cursor: 'pointer',
            position: 'relative',
            marginBottom: '1.25rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <Paperclip size={16} style={{ color: receipt ? 'var(--primary)' : 'var(--text-muted)' }} />
              <span style={{ 
                fontSize: '0.85rem', 
                color: receipt ? 'var(--primary)' : 'var(--text-secondary)',
                fontWeight: receipt ? 600 : 500
              }}>
                {receipt ? 'Receipt attached' : 'Add attachment'}
              </span>
            </div>
            {receipt ? (
              <button 
                type="button" 
                onClick={(e) => { e.stopPropagation(); setReceipt(''); }} 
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

          {/* ── Action Buttons ── */}
          <div style={{
            display: 'flex',
            paddingTop: '0.85rem',
            paddingBottom: '0.85rem',
            borderTop: 'var(--border-weight, 1px) solid var(--border-color)'
          }}>
            <button 
              type="submit" 
              style={{
                width: '100%',
                padding: '0.75rem',
                borderRadius: 'var(--radius-full)',
                fontSize: '0.88rem',
                fontWeight: 700,
                background: 'var(--accent)',
                border: 'none',
                color: '#fff',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.4rem',
                boxShadow: '0 4px 16px -4px var(--accent-glow)',
                transition: 'all 0.2s ease'
              }}
            >
              <Save size={15} />
              {isEditing ? 'Save Changes' : 'Add Transaction'}
            </button>
          </div>

        </div>
      </form>
    </div>
  );
};
