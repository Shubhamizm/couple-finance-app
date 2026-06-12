import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { type Expense, type OwnershipType, type VisibilityType, type SplitMethod } from '../types';
import { Camera, Save, X, Calendar, Paperclip, Type, MessageSquare, Trash2, ArrowLeft } from 'lucide-react';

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
    deleteExpense
  } = useApp();

  const isEditing = !!expenseId;
  const editingExpense = isEditing ? expenses.find(e => e.id === expenseId) : null;
  const cSign = household.currency || '₹';

  // Form states
  const [amount, setAmount] = useState<string>('');
  const [title, setTitle] = useState<string>('');
  const [category, setCategory] = useState<string>('cat-groceries');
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
  
  // Split values (custom percentages or exact amounts)
  const [splitA, setSplitA] = useState<string>('50');
  const [splitB, setSplitB] = useState<string>('50');

  // Load editing or prefilled values if applicable
  useEffect(() => {
    if (editingExpense) {
      setAmount(editingExpense.amount.toString());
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
      if (editingExpense.splitDetails) {
        setSplitA(editingExpense.splitDetails.A.toString());
        setSplitB(editingExpense.splitDetails.B.toString());
      }
    } else if (prefilledData) {
      if (prefilledData.amount !== undefined) setAmount(prefilledData.amount.toString());
      if (prefilledData.title) setTitle(prefilledData.title);
      if (prefilledData.category) setCategory(prefilledData.category);
      if (prefilledData.date) setDate(prefilledData.date);
      if (prefilledData.paidBy) setPaidBy(prefilledData.paidBy);
      if (prefilledData.ownership) setOwnership(prefilledData.ownership);
      if (prefilledData.visibility) setVisibility(prefilledData.visibility);
      if (prefilledData.splitMethod) {
        let method = prefilledData.splitMethod;
        if (method === 'income' && (household.incomeA === 0 || household.incomeB === 0)) {
          method = 'equal';
        }
        setSplitMethod(method);
      }
      if (prefilledData.bucketId) setBucketId(prefilledData.bucketId);
      if (prefilledData.splitDetails) {
        setSplitA(prefilledData.splitDetails.A.toString());
        setSplitB(prefilledData.splitDetails.B.toString());
      }
    } else {
      setPaidBy(currentUser);
    }
  }, [editingExpense, prefilledData, currentUser, household.incomeA, household.incomeB]);

  // Handle bucket selection change to autofill split method, details, ownership
  useEffect(() => {
    if (!isEditing && bucketId) {
      const selectedBucket = buckets.find(b => b.id === bucketId);
      if (selectedBucket) {
        setOwnership(selectedBucket.defaultOwnership);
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
  }, [bucketId, buckets, isEditing, household.incomeA, household.incomeB]);

  // Handle changes in ownership
  useEffect(() => {
    if (!isEditing) {
      if (ownership === 'mine') {
        setVisibility('private');
        setPaidBy(currentUser);
      } else if (ownership === 'partner') {
        setVisibility('gift');
        setPaidBy(currentUser);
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
    }
  }, [ownership, currentUser, isEditing, bucketId, buckets, household.mode, household.incomeA, household.incomeB]);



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

    const amt = parseFloat(amount);
    if (isNaN(amt) || amt <= 0) {
      alert('Please enter a valid amount');
      return;
    }

    if (!title.trim()) {
      alert('Please enter a title');
      return;
    }

    // Split details build
    let details: { A: number; B: number } = { A: 0, B: 0 };
    if (ownership === 'mine') {
      if (currentUser === 'A') details = { A: amt, B: 0 };
      else details = { A: 0, B: amt };
    } else if (ownership === 'partner') {
      if (currentUser === 'A') details = { A: amt, B: 0 }; // paid by A for B
      else details = { A: 0, B: amt };
    } else {
      // Shared Split Methods
      if (splitMethod === 'equal') {
        details = { A: amt * 0.5, B: amt * 0.5 };
      } else if (splitMethod === 'income') {
        details = { 
          A: amt * (ratioA / 100), 
          B: amt * (ratioB / 100) 
        };
      } else if (splitMethod === 'percentage') {
        const pctA = parseFloat(splitA);
        const pctB = parseFloat(splitB);
        if (isNaN(pctA) || isNaN(pctB) || Math.round(pctA + pctB) !== 100) {
          alert('Percentages must sum to 100%');
          return;
        }
        details = { A: amt * (pctA / 100), B: amt * (pctB / 100) };
      } else if (splitMethod === 'exact') {
        const valA = parseFloat(splitA);
        const valB = parseFloat(splitB);
        if (isNaN(valA) || isNaN(valB) || Math.abs(valA + valB - amt) > 0.05) {
          alert(`Exact amounts must sum to the total amount (${cSign}${amt})`);
          return;
        }
        details = { A: valA, B: valB };
      }
    }

    const payload: Omit<Expense, 'id'> = {
      amount: amt,
      title: title.trim(),
      category,
      date,
      notes: notes.trim() || undefined,
      receipt: receipt || undefined,
      paidBy,
      ownership,
      visibility,
      splitMethod: ownership === 'ours' ? splitMethod : 'exact',
      splitDetails: details,
      bucketId
    };

    if (isEditing && editingExpense) {
      editExpense(editingExpense.id, payload);
    } else {
      addExpense(payload);
    }
    onClose();
  };

  const handleDelete = () => {
    if (editingExpense && window.confirm('Are you sure you want to delete this expense?')) {
      deleteExpense(editingExpense.id);
      onClose();
    }
  };

  const selectedCategoryObj = categories.find(c => c.id === category);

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
  const chipStyle = (isSelected: boolean, accentColor?: string) => ({
    flexShrink: 0 as const,
    padding: '0.4rem 0.75rem',
    borderRadius: '20px',
    border: isSelected 
      ? `1.5px solid ${accentColor || 'var(--accent)'}` 
      : '1px solid var(--border-color)',
    background: isSelected 
      ? `${accentColor || 'var(--accent)'}18` 
      : 'var(--bg-card)',
    color: isSelected 
      ? (accentColor || 'var(--accent)') 
      : 'var(--text-secondary)',
    fontSize: '0.75rem',
    fontWeight: isSelected ? 600 : 500,
    cursor: 'pointer',
    display: 'flex' as const,
    alignItems: 'center' as const,
    gap: '0.3rem',
    transition: 'all 0.2s ease',
    whiteSpace: 'nowrap' as const
  });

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
        
        {/* ═══ HEADER — Back + Title ═══ */}
        <div style={{ 
          display: 'flex', 
          alignItems: 'center', 
          gap: '0.75rem',
          marginBottom: '0.85rem'
        }}>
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
          border: `1px solid ${catColor}20`,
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
            border: `1px solid ${catColor}30`,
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
                {cSign}
              </span>
              <input 
                type="number" 
                step="any"
                value={amount} 
                onChange={(e) => setAmount(e.target.value)} 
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
                autoFocus
              />
            </div>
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
            border: '1px solid var(--border-color)',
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
                {household.nameA}
              </button>
              <button
                type="button"
                onClick={() => setPaidBy('B')}
                disabled={ownership !== 'ours'}
                style={chipStyle(paidBy === 'B', 'var(--accent)')}
              >
                {household.nameB}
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
                  <span>{cat.icon}</span>
                  <span>{cat.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* ── Bucket Chip Row ── */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600, minWidth: '52px', flexShrink: 0 }}>
              Bucket
            </span>
            <div style={chipRowStyle} className="no-scrollbar">
              {buckets.map(b => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setBucketId(b.id)}
                  style={chipStyle(bucketId === b.id)}
                >
                  <span>{b.icon}</span>
                  <span>{b.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* ── Ownership Chip Row ── */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600, minWidth: '52px', flexShrink: 0 }}>
              Type
            </span>
            <div style={chipRowStyle}>
              {(['mine', 'ours', 'partner'] as const).map(o => (
                <button 
                  key={o}
                  type="button" 
                  onClick={() => setOwnership(o)}
                  style={chipStyle(ownership === o)}
                >
                  {o === 'mine' ? '👤 Mine' : o === 'ours' ? '👥 Ours' : '🎁 Gift'}
                </button>
              ))}
            </div>
          </div>

          {/* ── Split Method Row (only when Ours) ── */}
          {ownership === 'ours' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600, minWidth: '52px', flexShrink: 0 }}>
                Split
              </span>
              <div style={chipRowStyle}>
                <button type="button" onClick={() => setSplitMethod('equal')} style={chipStyle(splitMethod === 'equal')}>
                  50/50
                </button>
                <button 
                  type="button" 
                  onClick={() => setSplitMethod('income')} 
                  disabled={household.incomeA === 0 || household.incomeB === 0}
                  style={{
                    ...chipStyle(splitMethod === 'income'),
                    opacity: (household.incomeA === 0 || household.incomeB === 0) ? 0.4 : 1
                  }}
                >
                  Income
                </button>
                <button type="button" onClick={() => setSplitMethod('percentage')} style={chipStyle(splitMethod === 'percentage')}>
                  % Custom
                </button>
                <button type="button" onClick={() => setSplitMethod('exact')} style={chipStyle(splitMethod === 'exact')}>
                  Exact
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
              border: '1px solid var(--border-color)',
              marginLeft: '0'
            }}>
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: '0.6rem', color: 'var(--text-muted)', fontWeight: 600, display: 'block', marginBottom: '0.3rem' }}>
                  {household.nameA} ({splitMethod === 'percentage' ? '%' : cSign})
                </label>
                <input 
                  type="number" 
                  value={splitA} 
                  onChange={(e) => {
                    setSplitA(e.target.value);
                    if (splitMethod === 'percentage') {
                      const val = 100 - parseFloat(e.target.value);
                      setSplitB(isNaN(val) ? '' : val.toString());
                    } else {
                      const val = parseFloat(amount || '0') - parseFloat(e.target.value);
                      setSplitB(isNaN(val) ? '' : val.toString());
                    }
                  }} 
                  className="form-input" 
                  style={{ padding: '0.4rem 0.5rem', fontSize: '0.85rem', borderRadius: '10px' }}
                />
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: '0.6rem', color: 'var(--text-muted)', fontWeight: 600, display: 'block', marginBottom: '0.3rem' }}>
                  {household.nameB} ({splitMethod === 'percentage' ? '%' : cSign})
                </label>
                <input 
                  type="number" 
                  value={splitB} 
                  onChange={(e) => {
                    setSplitB(e.target.value);
                    if (splitMethod === 'percentage') {
                      const val = 100 - parseFloat(e.target.value);
                      setSplitA(isNaN(val) ? '' : val.toString());
                    } else {
                      const val = parseFloat(amount || '0') - parseFloat(e.target.value);
                      setSplitA(isNaN(val) ? '' : val.toString());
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
            border: '1px solid var(--border-color)',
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
            border: '1px solid var(--border-color)',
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

          {/* ── Receipt / Attachment Row ── */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0.6rem 0.85rem',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: 'var(--radius-md)',
            cursor: 'pointer',
            position: 'relative'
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
                  border: '1px solid var(--semantic-negative-border)',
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
                  border: '1px solid var(--border-color)',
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
          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.65rem', paddingBottom: '0.5rem' }}>
            {isEditing && (
              <button 
                type="button" 
                onClick={handleDelete}
                style={{
                  flex: 1,
                  padding: '0.75rem',
                  borderRadius: 'var(--radius-full)',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  background: 'var(--semantic-negative-bg)',
                  border: '1px solid var(--semantic-negative-border)',
                  color: 'var(--semantic-negative)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.35rem',
                  transition: 'all 0.2s ease'
                }}
              >
                <Trash2 size={14} />
                Delete
              </button>
            )}
            <button 
              type="submit" 
              style={{
                flex: 2,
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
