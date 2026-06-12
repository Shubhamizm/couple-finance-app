import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { type Expense, type OwnershipType, type VisibilityType, type SplitMethod } from '../types';
import { Camera, Save, X, ArrowLeft } from 'lucide-react';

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

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
      {/* Back Arrow Header */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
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
          <h2 style={{ fontSize: '1.25rem', fontFamily: 'var(--font-title)', fontWeight: 800, margin: 0 }}>
            {isEditing ? 'Edit Transaction' : 'New Transaction'}
          </h2>
        </div>
      </div>

      <form onSubmit={handleSave} className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        
        {/* Hero Area: Category Icon & Amount */}
        <div style={{ 
          display: 'flex', 
          alignItems: 'center', 
          gap: '1rem', 
          padding: '0.75rem 1rem', 
          background: 'var(--bg-opacity-02)', 
          border: '1px solid var(--border-color)', 
          borderRadius: 'var(--radius-lg)' 
        }}>
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            width: '56px',
            height: '56px',
            borderRadius: 'var(--radius-md)',
            background: 'var(--bg-opacity-03)',
            border: '1px solid var(--border-color)',
            fontSize: '1.75rem',
            flexShrink: 0
          }}>
            {selectedCategoryObj?.icon || '❓'}
          </div>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Amount ({cSign})</span>
            <input 
              type="number" 
              step="any"
              value={amount} 
              onChange={(e) => setAmount(e.target.value)} 
              placeholder="0.00" 
              className="form-input" 
              style={{ 
                fontSize: '1.75rem', 
                fontWeight: '800', 
                padding: '0.15rem 0', 
                color: 'var(--primary)',
                borderBottom: '2px solid var(--bg-opacity-15)',
                borderRadius: 0,
                background: 'none',
                width: '100%',
                margin: 0
              }}
              required
              autoFocus
            />
            <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>
              Category: <strong>{selectedCategoryObj?.name || 'Unassigned'}</strong>
            </span>
          </div>
        </div>

        {/* Category Chip Slider */}
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label" style={{ fontSize: '0.62rem' }}>Select Category</label>
          <div style={{ display: 'flex', gap: '0.35rem', overflowX: 'auto', paddingBottom: '0.35rem', WebkitOverflowScrolling: 'touch', scrollbarWidth: 'none' }}>
            {categories.filter(c => !c.isArchived || c.id === category).map(cat => {
              const isSelected = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  style={{
                    flexShrink: 0,
                    padding: '0.3rem 0.6rem',
                    borderRadius: 'var(--radius-full)',
                    border: isSelected ? '1.5px solid var(--primary)' : '1px solid var(--border-color)',
                    background: isSelected ? 'var(--primary-light)' : 'var(--bg-opacity-02)',
                    color: isSelected ? 'var(--primary)' : 'var(--text-secondary)',
                    fontSize: '0.7rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.2rem',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <span>{cat.icon}</span>
                  <span>{cat.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Bucket Chip Slider */}
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label" style={{ fontSize: '0.62rem' }}>Select Bucket / Project</label>
          <div style={{ display: 'flex', gap: '0.35rem', overflowX: 'auto', paddingBottom: '0.35rem', WebkitOverflowScrolling: 'touch', scrollbarWidth: 'none' }}>
            {buckets.map(b => {
              const isSelected = bucketId === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setBucketId(b.id)}
                  style={{
                    flexShrink: 0,
                    padding: '0.3rem 0.6rem',
                    borderRadius: 'var(--radius-full)',
                    border: isSelected ? '1.5px solid var(--primary)' : '1px solid var(--border-color)',
                    background: isSelected ? 'var(--primary-light)' : 'var(--bg-opacity-02)',
                    color: isSelected ? 'var(--primary)' : 'var(--text-secondary)',
                    fontSize: '0.7rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.2rem',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <span>{b.icon}</span>
                  <span>{b.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Description */}
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label" style={{ fontSize: '0.62rem' }}>Description</label>
          <input 
            type="text" 
            value={title} 
            onChange={(e) => setTitle(e.target.value)} 
            placeholder="e.g. Groceries, Gas, Dinner" 
            className="form-input" 
            style={{ padding: '0.45rem', fontSize: '0.82rem' }}
            required 
          />
        </div>

        {/* Date and Paid By Row */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.1fr', gap: '0.75rem' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" style={{ fontSize: '0.62rem' }}>Date</label>
            <input 
              type="date" 
              value={date} 
              onChange={(e) => setDate(e.target.value)} 
              className="form-input" 
              style={{ padding: '0.42rem', fontSize: '0.8rem' }}
              required 
            />
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" style={{ fontSize: '0.62rem' }}>Paid By</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.25rem' }}>
              <button 
                type="button" 
                className={`btn ${paidBy === 'A' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setPaidBy('A')}
                disabled={ownership !== 'ours'}
                style={{ padding: '0.42rem 0.25rem', fontSize: '0.72rem', borderRadius: 'var(--radius-full)' }}
              >
                {household.nameA}
              </button>
              <button 
                type="button" 
                className={`btn ${paidBy === 'B' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setPaidBy('B')}
                disabled={ownership !== 'ours'}
                style={{ padding: '0.42rem 0.25rem', fontSize: '0.72rem', borderRadius: 'var(--radius-full)' }}
              >
                {household.nameB}
              </button>
            </div>
          </div>
        </div>

        {/* Ownership and Split Method Row */}
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '0.75rem' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" style={{ fontSize: '0.62rem' }}>Ownership</label>
            <div style={{ display: 'flex', gap: '0.25rem' }}>
              {(['mine', 'ours', 'partner'] as const).map(o => (
                <button 
                  key={o}
                  type="button" 
                  className={`btn ${ownership === o ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setOwnership(o)}
                  style={{ flex: 1, padding: '0.42rem 0.2rem', fontSize: '0.72rem', borderRadius: 'var(--radius-full)' }}
                >
                  {o === 'mine' ? 'Mine' : o === 'ours' ? 'Ours' : 'Gift'}
                </button>
              ))}
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" style={{ fontSize: '0.62rem' }}>Split Method</label>
            {ownership === 'ours' ? (
              <select
                value={splitMethod}
                onChange={(e) => setSplitMethod(e.target.value as SplitMethod)}
                className="form-select"
                style={{ padding: '0.42rem', fontSize: '0.8rem' }}
              >
                <option value="equal">50/50</option>
                <option value="income" disabled={household.incomeA === 0 || household.incomeB === 0}>Income</option>
                <option value="percentage">% Custom</option>
                <option value="exact">Exact</option>
              </select>
            ) : (
              <div style={{ 
                fontSize: '0.72rem', 
                color: 'var(--text-muted)', 
                padding: '0.42rem 0.25rem', 
                background: 'var(--bg-opacity-02)', 
                borderRadius: 'var(--radius-sm)', 
                border: '1px solid var(--bg-opacity-05)', 
                textAlign: 'center',
                height: '29px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                100% {paidBy === 'A' ? household.nameA : household.nameB}
              </div>
            )}
          </div>
        </div>

        {/* Custom Split Details (rendered below if active) */}
        {ownership === 'ours' && (splitMethod === 'percentage' || splitMethod === 'exact') && (
          <div style={{ 
            display: 'grid', 
            gridTemplateColumns: '1fr 1fr', 
            gap: '0.75rem', 
            padding: '0.5rem 0.75rem', 
            background: 'var(--bg-opacity-02)', 
            borderRadius: 'var(--radius-sm)', 
            border: '1px solid var(--bg-opacity-05)' 
          }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" style={{ fontSize: '0.62rem' }}>{household.nameA} ({splitMethod === 'percentage' ? '%' : cSign})</label>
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
                style={{ padding: '0.35rem', fontSize: '0.8rem' }}
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" style={{ fontSize: '0.62rem' }}>{household.nameB} ({splitMethod === 'percentage' ? '%' : cSign})</label>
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
                style={{ padding: '0.35rem', fontSize: '0.8rem' }}
              />
            </div>
          </div>
        )}

        {/* Notes and Receipt Row */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 50px', gap: '0.75rem', alignItems: 'center' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" style={{ fontSize: '0.62rem' }}>Notes (Optional)</label>
            <input 
              type="text" 
              value={notes} 
              onChange={(e) => setNotes(e.target.value)} 
              placeholder="Location details, tags..." 
              className="form-input"
              style={{ padding: '0.45rem', fontSize: '0.82rem' }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.15rem' }}>
            <span className="form-label" style={{ fontSize: '0.62rem', textAlign: 'center' }}>Receipt</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              <label style={{ 
                width: '30px', 
                height: '30px', 
                borderRadius: '50%', 
                background: receipt ? 'var(--primary-glow)' : 'var(--bg-opacity-04)', 
                border: receipt ? '1px solid var(--primary)' : '1px solid var(--border-color)', 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center', 
                cursor: 'pointer',
                color: receipt ? 'var(--primary)' : 'var(--text-secondary)'
              }}>
                <Camera size={13} />
                <input 
                  type="file" 
                  accept="image/*" 
                  onChange={handleReceiptChange} 
                  style={{ display: 'none' }} 
                />
              </label>
              {receipt && (
                <button 
                  type="button" 
                  onClick={() => setReceipt('')} 
                  className="btn btn-danger btn-icon" 
                  style={{ width: '14px', height: '14px', minHeight: 'unset', borderRadius: '50%', padding: 0 }}
                >
                  <X size={8} style={{ color: 'white' }} />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.4rem' }}>
          {isEditing && (
            <button 
              type="button" 
              className="btn btn-danger" 
              onClick={handleDelete}
              style={{ flex: 1, padding: '0.45rem', borderRadius: 'var(--radius-full)', fontWeight: 800, fontSize: '0.8rem' }}
            >
              Delete
            </button>
          )}
          <button 
            type="submit" 
            className="btn btn-primary" 
            style={{ flex: 2, padding: '0.45rem', borderRadius: 'var(--radius-full)', fontWeight: 800, fontSize: '0.8rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem' }}
          >
            <Save size={13} />
            <span>{isEditing ? 'Save Changes' : 'Log Expense'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
