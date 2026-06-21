

import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { ArrowLeft, Info, X, Calendar, ChevronDown } from 'lucide-react';

interface BudgetsProps {
  onOpenBudgetForm: (category: string, type: 'shared' | 'personal', limit: string, month: string) => void;
  onBack?: () => void;
  progressBarStyle?: 'simple' | 'detailed';
}

export const Budgets: React.FC<BudgetsProps> = ({ onOpenBudgetForm, onBack, progressBarStyle = 'detailed' }) => {
  const { currentUser, budgets, expenses, categories, household } = useApp();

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

  const [showInfo, setShowInfo] = useState(() => localStorage.getItem('hide_budget_info_toggle') !== 'true');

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

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Main Budgets List View */}
      <>
        {/* Consolidated Header (Redesigned Layout) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', marginBottom: '0.5rem' }}>
          {/* Row 1: Title and Add Button */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', minHeight: '36px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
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
                    borderRadius: '50%',
                    transition: 'background-color 0.2s',
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--bg-card-hover)'}
                  onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                >
                  <ArrowLeft size={20} />
                </button>
              )}
              <h2 style={{ fontSize: '1.45rem', fontFamily: 'var(--font-title)', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>Budgets</h2>
              <span className="badge" style={{ 
                fontSize: '0.65rem', 
                padding: '0.18rem 0.55rem', 
                borderRadius: 'var(--radius-full)', 
                fontWeight: 700,
                borderColor: 'var(--accent)',
                color: 'var(--accent)',
                background: 'var(--accent-glow)'
              }}>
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
                  padding: '4px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: '50%',
                  transition: 'all 0.2s',
                }}
                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--bg-card-hover)'}
                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                title="Toggle help information"
              >
                <Info size={14} />
              </button>
            </div>
            <button 
              className="btn btn-primary"
              style={{ 
                padding: '0.45rem 1rem', 
                fontSize: '0.72rem', 
                borderRadius: 'var(--radius-full)', 
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                boxShadow: 'var(--shadow-sm)',
                transition: 'transform 0.2s, background-color 0.2s'
              }}
              onClick={() => {
                const firstUnbudgeted = activeCategories.find(
                  (cat) => !activeBudgets.some((b) => b.category === cat.id && b.type === 'shared')
                )?.id || '';
                onOpenBudgetForm(firstUnbudgeted, 'shared', '', selectedMonth);
              }}
              onMouseDown={(e) => e.currentTarget.style.transform = 'scale(0.96)'}
              onMouseUp={(e) => e.currentTarget.style.transform = 'scale(1)'}
            >
              Set Limit
            </button>
          </div>

          {/* Row 2: Filters */}
          <div style={{ display: 'flex', justifyContent: 'flex-start', alignItems: 'center' }}>
            {/* Styled Month Selector Capsule */}
            <div style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: '0.35rem', 
              background: 'var(--bg-opacity-04)', 
              color: 'var(--text-primary)', 
              padding: '0.35rem 0.85rem', 
              borderRadius: 'var(--radius-full)', 
              fontSize: '0.72rem', 
              fontWeight: 700, 
              fontFamily: 'var(--font-sans)',
              position: 'relative', 
              border: 'var(--border-weight, 1px) solid var(--border-color)',
              cursor: 'pointer',
              boxShadow: 'var(--shadow-sm)',
              transition: 'all 0.2s ease'
            }} className="hover-scale">
              <select 
                value={selectedMonth} 
                onChange={(e) => setSelectedMonth(e.target.value)} 
                style={{ position: 'absolute', inset: 0, opacity: 0, width: '100%', height: '100%', cursor: 'pointer' }}
              >
                {uniqueMonths.map(m => (
                  <option key={m} value={m}>{formatMonth(m)}</option>
                ))}
              </select>
              <Calendar size={12} style={{ color: 'var(--text-secondary)', marginRight: '2px' }} />
              <span>{formatMonth(selectedMonth)}</span>
              <ChevronDown size={11} style={{ color: 'var(--text-secondary)', opacity: 0.8, marginLeft: '2px' }} />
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
              Set monthly spending caps for individual expense categories to control your shared outgoing cashflow. Honeyly visualizes your real-time usage rates with interactive ring indicators, tracks remaining limits, and flags categories that are nearing or exceeding their budgeted targets. Switch months in the calendar to view past performance and plan future budgets.
            </p>
          </div>
        )}

        {/* Budgets List (Premium Style - matching Savings Goals style) */}
        {budgetedCategories.length === 0 ? (
          <div className="glass-panel" style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
            No category budgets set yet. Set a budget limit to track household targets!
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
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
                    onOpenBudgetForm(b.category, b.type || 'shared', b.limit.toString(), selectedMonth);
                  }}
                  style={{ 
                    padding: '1.1rem 1.25rem',
                    border: `var(--border-weight, 1px) solid ${borderColor}`,
                    '--card-tint': tintColor,
                    '--card-border-hover': hoverBorder,
                    '--card-shadow-hover': hoverShadow,
                  } as React.CSSProperties}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <h3 style={{ fontSize: '0.95rem', fontFamily: 'var(--font-title)', fontWeight: 700, color: 'var(--text-primary)', margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                        <span style={{ fontSize: '1.25rem' }}>{b.categoryIcon}</span>
                        <span>{b.categoryName}</span>
                        <span className={`badge badge-${b.type === 'shared' ? 'ours' : 'mine'}`} style={{ fontSize: '0.55rem', padding: '0.12rem 0.45rem', borderRadius: 'var(--radius-full)', fontWeight: 700 }}>
                          {b.type === 'shared' ? 'Shared' : 'Personal'}
                        </span>
                      </h3>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <span style={{ fontSize: '1.02rem', fontWeight: 700, color: isOver ? 'var(--coral)' : 'var(--text-primary)' }}>
                        {cSign}{Math.round(b.actualSpent).toLocaleString()}
                      </span>
                      <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', display: 'block', marginTop: '0.1rem' }}>
                        of {cSign}{Math.round(b.limit).toLocaleString()}
                      </span>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="progress-container" style={{ height: '6px' }}>
                    <div 
                      className="progress-bar" 
                      style={{ 
                        width: `${Math.min(b.percent, 100)}%`,
                        backgroundColor: statusColor
                      }} 
                    />
                  </div>

                  {progressBarStyle !== 'simple' && (
                    <div className="premium-card-well">
                      <span style={{ color: statusColor, fontWeight: 700, fontSize: '0.72rem' }}>
                        {Math.round(b.percent)}% Used
                      </span>
                      {b.remaining >= 0 ? (
                        <span style={{ color: 'var(--primary)', fontWeight: 700, fontSize: '0.72rem' }}>
                          {cSign}{Math.round(b.remaining).toLocaleString()} left
                        </span>
                      ) : (
                        <span style={{ color: 'var(--coral)', fontWeight: 700, fontSize: '0.72rem' }}>
                          {cSign}{Math.round(Math.abs(b.remaining)).toLocaleString()} over limit
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </>

    </div>
  );
};
