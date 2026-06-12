import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Check, ArrowLeft, Info, X, Trash2 } from 'lucide-react';

interface BudgetsProps {
  isAdding: boolean;
  setIsAdding: (val: boolean) => void;
  onBack?: () => void;
  progressBarStyle?: 'simple' | 'detailed';
}

export const Budgets: React.FC<BudgetsProps> = ({ isAdding, setIsAdding, onBack, progressBarStyle = 'detailed' }) => {
  const { currentUser, budgets, expenses, updateBudget, deleteBudget, categories, household } = useApp();

  const [selectedMonth, setSelectedMonth] = useState('2026-06');
  const cSign = household.currency || '₹';
  const activeCategories = categories.filter(c => !c.isArchived);

  // Dynamic list of unique months from shared transactions, always including '2026-06'
  const uniqueMonths = Array.from(
    new Set([
      '2026-06',
      ...expenses
        .filter(e => e.date && e.visibility === 'shared')
        .map(e => e.date.substring(0, 7))
    ])
  ).sort((a, b) => b.localeCompare(a)); // Sort descending (most recent first)

  // Map month string to a readable format
  const formatMonth = (mStr: string) => {
    const [year, month] = mStr.split('-');
    const date = new Date(parseInt(year), parseInt(month) - 1, 1);
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  };

  // Filter budgets to only those active in the selected month
  const activeBudgets = budgets.filter(
    (b) => !b.endMonth || selectedMonth <= b.endMonth
  );

  // Form states
  const [selectedCategory, setSelectedCategory] = useState(() => activeCategories[0]?.id || '');
  const [budgetType, setBudgetType] = useState<'shared' | 'personal'>('shared');
  const [limit, setLimit] = useState('');
  const [showInfo, setShowInfo] = useState(() => localStorage.getItem('hide_budget_info_toggle') !== 'true');

  // Categories not yet budgeted in the selected month
  const unbudgetedCategories = activeCategories.filter(
    (cat) => !activeBudgets.some((b) => b.category === cat.id && b.type === budgetType)
  );

  // Calculate actual spending per budgeted category
  const budgetedCategories = activeBudgets.map((b) => {
    const catObj = categories.find(c => c.id === b.category);
    // Expenses in this category for the selected month
    let actualSpent = 0;
    if (b.type === 'shared') {
      actualSpent = expenses
        .filter((e) => e.category === b.category && e.date.startsWith(selectedMonth) && e.visibility === 'shared')
        .reduce((sum, e) => sum + e.amount, 0);
    } else {
      actualSpent = expenses
        .filter((e) => e.category === b.category && e.date.startsWith(selectedMonth) && e.visibility !== 'shared' && e.paidBy === currentUser)
        .reduce((sum, e) => sum + e.amount, 0);
    }

    const remaining = b.limit - actualSpent;
    const percent = b.limit > 0 ? (actualSpent / b.limit) * 100 : 0;

    return {
      ...b,
      categoryName: catObj ? catObj.name : 'Unknown Category',
      categoryIcon: catObj ? catObj.icon : '🏷️',
      categoryColor: catObj ? catObj.color : '#6b7280',
      actualSpent,
      remaining,
      percent
    };
  });



  const isEditing = activeBudgets.some(b => b.category === selectedCategory && b.type === budgetType);

  const handleSaveBudget = (e: React.FormEvent) => {
    e.preventDefault();
    const lim = parseFloat(limit);
    if (isNaN(lim) || lim <= 0) {
      alert('Please enter a valid budget limit');
      return;
    }
    updateBudget(selectedCategory, lim, budgetType);
    setLimit('');
    setIsAdding(false);
  };

  const handleDeleteBudget = () => {
    if (window.confirm('Are you sure you want to delete this budget? It will still be retained in history for past months.')) {
      deleteBudget(selectedCategory, selectedMonth, budgetType);
      setLimit('');
      setIsAdding(false);
    }
  };

  const selectedCategoryObj = activeCategories.find(c => c.id === selectedCategory);

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {isAdding ? (
        /* Dedicated Full-Page Creation View */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }} className="animate-fade-in">
          {/* Back Arrow Header */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', marginBottom: '0.25rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <button 
                type="button"
                onClick={() => {
                  setIsAdding(false);
                  setLimit('');
                }}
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
              <h2 style={{ fontSize: '1.25rem', fontFamily: 'var(--font-title)', fontWeight: 700, margin: 0 }}>Configure Budget</h2>
            </div>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginLeft: '2.5rem' }}>Set or modify category spending limits</p>
          </div>



          {/* Budget Limit Setup Form */}
          {/* Budget Limit Setup Form */}
          <form onSubmit={handleSaveBudget} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {/* Type Switcher */}
            <div className="segment-tabs" style={{ marginBottom: '0.25rem' }}>
              <button
                type="button"
                className={`segment-tab ${budgetType === 'shared' ? 'active' : ''}`}
                onClick={() => setBudgetType('shared')}
              >
                Shared Budget
              </button>
              <button
                type="button"
                className={`segment-tab ${budgetType === 'personal' ? 'active' : ''}`}
                onClick={() => setBudgetType('personal')}
              >
                Personal Budget
              </button>
            </div>
            
            {/* Hero Area: Category Icon & Limit Amount */}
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
                <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Budget Limit ({cSign})</span>
                <input 
                  type="number" 
                  placeholder="0.00" 
                  value={limit}
                  onChange={(e) => setLimit(e.target.value)}
                  className="form-input"
                  style={{ 
                    fontSize: '1.75rem', 
                    fontWeight: '800', 
                    padding: '0.15rem 0', 
                    color: 'var(--primary)',
                    borderBottom: '2px solid var(--border-color)',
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
                {activeCategories.map(cat => {
                  const isSelected = selectedCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategory(cat.id)}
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

            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.4rem' }}>
              <button 
                type="submit" 
                className="btn btn-primary" 
                style={{ flex: isEditing ? 2 : 1, padding: '0.5rem', fontSize: '0.8rem', borderRadius: 'var(--radius-full)', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem' }}
              >
                <Check size={14} />
                <span>Apply Budget</span>
              </button>
              {isEditing && (
                <button 
                  type="button" 
                  onClick={handleDeleteBudget}
                  className="btn btn-secondary" 
                  style={{ 
                    flex: 1, 
                    padding: '0.5rem', 
                    fontSize: '0.8rem', 
                    borderRadius: 'var(--radius-full)', 
                    fontWeight: 700, 
                    color: 'var(--semantic-negative)',
                    border: '1px solid var(--semantic-negative-border)',
                    background: 'var(--semantic-negative-bg)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.35rem'
                  }}
                >
                  <Trash2 size={14} />
                  <span>Delete</span>
                </button>
              )}
            </div>
          </form>
        </div>
      ) : (
        /* Main Budgets List View */
        <>
          {/* Consolidated Header (2-Row Layout) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '0.5rem' }}>
            {/* Row 1: Title and Add Button */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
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
                <h2 style={{ fontSize: '1.25rem', fontFamily: 'var(--font-title)', fontWeight: 700, margin: 0 }}>Budgets</h2>
                <span className="badge badge-ours" style={{ fontSize: '0.62rem', padding: '0.12rem 0.45rem', borderRadius: 'var(--radius-full)', fontWeight: 700 }}>
                  {budgetedCategories.length} Active
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const nextVal = !showInfo;
                    setShowInfo(nextVal);
                    localStorage.setItem('hide_budget_info_toggle', nextVal ? 'false' : 'true');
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
                  <Info size={13} />
                </button>
              </div>
              <button 
                className="btn btn-primary"
                style={{ padding: '0.4rem 0.85rem', fontSize: '0.75rem', borderRadius: 'var(--radius-full)', fontWeight: 700 }}
                onClick={() => {
                  setIsAdding(true);
                  if (unbudgetedCategories.length > 0) {
                    setSelectedCategory(unbudgetedCategories[0].id);
                  }
                }}
              >
                Set Limit
              </button>
            </div>

            {/* Row 2: Filters */}
            <div style={{ display: 'flex', justifyContent: 'flex-start', alignItems: 'center' }}>
              <div style={{ position: 'relative', display: 'inline-block' }}>
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="form-select"
                  style={{
                    appearance: 'none',
                    WebkitAppearance: 'none',
                    padding: '0.3rem 1.6rem 0.3rem 0.75rem',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    borderRadius: 'var(--radius-full)',
                    background: 'var(--bg-opacity-03)',
                    border: '1px solid var(--border-color)',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer',
                    height: '28px',
                    margin: 0,
                    lineHeight: 1.2
                  }}
                >
                  {uniqueMonths.map(m => (
                    <option key={m} value={m}>📅 {formatMonth(m)}</option>
                  ))}
                </select>
                <div style={{ position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', display: 'flex', alignItems: 'center', color: 'var(--text-muted)' }}>
                  <span style={{ fontSize: '0.55rem' }}>▼</span>
                </div>
              </div>
            </div>
          </div>

          {showInfo && (
            <div className="info-banner-card animate-fade-in" style={{ marginBottom: '1.25rem' }}>
              <div className="info-banner-header">
                <div className="info-banner-title">
                  <Info size={16} style={{ color: 'var(--accent)' }} />
                  <span>Budgets</span>
                </div>
                <button 
                  type="button" 
                  className="info-banner-close"
                  onClick={() => {
                    localStorage.setItem('hide_budget_info_toggle', 'true');
                    setShowInfo(false);
                  }}
                >
                  <X size={14} />
                </button>
              </div>
              <p className="info-banner-body">
                A budget represents a limit on how much you want to spend on a specific category each month. It helps you track your shared household targets and alerts you when you are close to or over your limit.
              </p>
            </div>
          )}

          {/* Budgets Grid (Premium Style) */}
          {budgetedCategories.length === 0 ? (
            <div className="glass-panel" style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
              No category budgets set yet. Set a budget limit to track household targets!
            </div>
          ) : (
            <div className="budget-grid" style={{ gap: '1.1rem' }}>
              {budgetedCategories.map((b) => {
                const isWarning = b.percent >= 80 && b.percent < 100;
                const isOver = b.percent >= 100;
                const statusColor = isOver 
                  ? 'var(--coral)' 
                  : isWarning 
                    ? 'var(--amber)' 
                    : b.categoryColor;

                // Color tint settings for the premium-card CSS variables
                const tintColor = isOver 
                  ? 'var(--semantic-negative-bg)' 
                  : isWarning 
                    ? 'var(--accent-light)' 
                    : `${b.categoryColor}12`;

                const hoverBorder = isOver 
                  ? 'var(--semantic-negative-border)' 
                  : isWarning 
                    ? 'var(--accent-border)' 
                    : `${b.categoryColor}60`;

                const hoverShadow = isOver 
                  ? 'var(--bg-opacity-15)' 
                  : isWarning 
                    ? 'var(--bg-opacity-15)' 
                    : `${b.categoryColor}15`;

                const borderColor = isOver 
                  ? 'var(--semantic-negative-border)' 
                  : isWarning 
                    ? 'var(--accent-border)' 
                    : `${b.categoryColor}25`;

                return (
                  <div 
                    key={b.category} 
                    className="premium-card" 
                    onClick={() => {
                      setSelectedCategory(b.category);
                      setBudgetType(b.type || 'shared');
                      setLimit(b.limit.toString());
                      setIsAdding(true);
                    }}
                    style={{ 
                      padding: '0.95rem',
                      border: `1px solid ${borderColor}`,
                      '--card-tint': tintColor,
                      '--card-border-hover': hoverBorder,
                      '--card-shadow-hover': hoverShadow,
                    } as React.CSSProperties}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <h3 style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)', wordBreak: 'break-word', flex: 1, margin: 0, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <span style={{ fontSize: '1.15rem' }}>{b.categoryIcon}</span>
                        <span>{b.categoryName}</span>
                        <span className={`badge badge-${b.type === 'shared' ? 'ours' : 'mine'}`} style={{ marginLeft: 'auto', fontSize: '0.55rem' }}>
                          {b.type === 'shared' ? 'Shared' : 'Personal'}
                        </span>
                      </h3>
                    </div>

                    <div style={{
                      background: 'var(--bg-well)',
                      padding: '0.55rem 0.65rem',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--border-color)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.35rem',
                      marginTop: '0.15rem'
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                        <strong style={{ fontSize: '0.98rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                          {cSign}{Math.round(b.actualSpent).toLocaleString()}
                        </strong>
                        <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>
                          of {cSign}{Math.round(b.limit).toLocaleString()}
                        </span>
                      </div>

                      {/* Progress Bar */}
                      <div className="progress-container" style={{ height: '5px' }}>
                        <div 
                          className="progress-bar" 
                          style={{ 
                            width: `${Math.min(b.percent, 100)}%`, 
                            backgroundColor: statusColor 
                          }} 
                        />
                      </div>

                      {/* Remaining Info */}
                      {progressBarStyle !== 'simple' && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.62rem', fontWeight: 700 }}>
                          <span style={{ color: statusColor }}>
                            {Math.round(b.percent)}%
                          </span>
                          {b.remaining >= 0 ? (
                            <span style={{ color: 'var(--primary)' }}>
                              {cSign}{Math.round(b.remaining).toLocaleString()} left
                            </span>
                          ) : (
                            <span style={{ color: 'var(--coral)' }}>
                              over {cSign}{Math.round(Math.abs(b.remaining)).toLocaleString()}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
};
