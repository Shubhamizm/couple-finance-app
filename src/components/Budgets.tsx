

import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { getLocalDateString } from '../utils/dateHelpers';
import { ArrowLeft, Info, X, Calendar, Users, User, MoreVertical } from 'lucide-react';

interface BudgetsProps {
  onOpenBudgetForm: (category: string, type: 'shared' | 'personal', limit: string, month: string) => void;
  onBack?: () => void;
  progressBarStyle?: 'simple' | 'detailed';
  onOpenSettings?: () => void;
}

export const Budgets: React.FC<BudgetsProps> = ({ onOpenBudgetForm, onBack, progressBarStyle = 'detailed', onOpenSettings }) => {
  const { 
    currentUser, 
    budgets, 
    expenses, 
    categories, 
    household,
    billingCycleStartDay,
    budgetWarningThreshold,
    budgetRolloverEnabled,
    profile
  } = useApp();

  const isSolo = profile?.status === 'solo';

  const [selectedMonth, setSelectedMonth] = useState(() => getLocalDateString().substring(0, 7));
  const [typeFilter, setTypeFilter] = useState<'all' | 'shared' | 'personal'>('all');
  const cSign = household.currency || '₹';

  // Dynamic list of unique months from shared transactions, always including '2026-06'
  const uniqueMonths = Array.from(
    new Set([
      getLocalDateString().substring(0, 7),
      '2026-06',
      ...expenses
        .filter(e => e.date && e.visibility === 'shared')
        .map(e => e.date.substring(0, 7))
    ])
  ).sort((a, b) => b.localeCompare(a)); // Sort descending (most recent first)

  // Filter budgets to only those active in the selected month
  const activeBudgets = budgets.filter(
    (b) => !b.endMonth || selectedMonth <= b.endMonth
  );

  const filteredBudgets = activeBudgets.filter(b => {
    if (typeFilter === 'all') return true;
    return b.type === typeFilter;
  });

  const [showInfo, setShowInfo] = useState(() => localStorage.getItem('hide_budget_info_toggle') !== 'true');

  const isDateInBudgetMonth = (dateStr: string, budgetMonth: string, startDay: number) => {
    if (!dateStr) return false;
    const [yearStr, monthStr] = budgetMonth.split('-');
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthStr, 10); // 1-12

    const startDate = new Date(year, month - 1, startDay, 0, 0, 0, 0);
    const endDate = new Date(year, month, startDay - 1, 23, 59, 59, 999);

    const parts = dateStr.split('-');
    const txYear = parseInt(parts[0], 10);
    const txMonth = parseInt(parts[1], 10);
    const txDay = parseInt(parts[2] || '1', 10);
    const txDate = new Date(txYear, txMonth - 1, txDay, 12, 0, 0);

    return txDate >= startDate && txDate <= endDate;
  };

  const getRolloverForCategory = (catId: string, type: 'shared' | 'personal', targetMonth: string): number => {
    if (!budgetRolloverEnabled) return 0;
    
    // Get all months in ascending order
    const monthsAsc = Array.from(
      new Set([
        '2026-06',
        ...expenses
          .filter(e => e.date)
          .map(e => e.date.substring(0, 7))
      ])
    ).sort((a, b) => a.localeCompare(b)); // Ascending (earliest first)

    let accumulatedRollover = 0;

    for (const m of monthsAsc) {
      if (m >= targetMonth) {
        break; // We only calculate rollover from months strictly before targetMonth
      }

      const budget = budgets.find(b => b.category === catId && b.type === type && (!b.endMonth || m <= b.endMonth));
      if (!budget) {
        continue;
      }

      const spent = type === 'shared'
        ? expenses
            .filter((e) => e.category === catId && isDateInBudgetMonth(e.date, m, billingCycleStartDay) && e.visibility === 'shared')
            .reduce((sum, e) => sum + e.amount, 0)
        : expenses
            .filter((e) => e.category === catId && isDateInBudgetMonth(e.date, m, billingCycleStartDay) && e.visibility !== 'shared' && e.paidBy === currentUser)
            .reduce((sum, e) => sum + e.amount, 0);

      const budgetLimitInMonth = budget.limit + accumulatedRollover;
      accumulatedRollover = budgetLimitInMonth - spent;
    }

    return accumulatedRollover;
  };

  // Calculate actual spending per budgeted category
  const budgetedCategories = [...filteredBudgets].sort((x, y) => {
    const nameX = categories.find(c => c.id === x.category)?.name || '';
    const nameY = categories.find(c => c.id === y.category)?.name || '';
    return nameX.localeCompare(nameY);
  }).map((b) => {
    const catObj = categories.find(c => c.id === b.category);
    
    const rollover = getRolloverForCategory(b.category, b.type, selectedMonth);
    const effectiveLimit = b.limit + rollover;

    // Expenses in this category for the selected month
    const actualSpent = b.type === 'shared'
      ? expenses
          .filter((e) => e.category === b.category && isDateInBudgetMonth(e.date, selectedMonth, billingCycleStartDay) && e.visibility === 'shared')
          .reduce((sum, e) => sum + e.amount, 0)
      : expenses
          .filter((e) => e.category === b.category && isDateInBudgetMonth(e.date, selectedMonth, billingCycleStartDay) && e.visibility !== 'shared' && e.paidBy === currentUser)
          .reduce((sum, e) => sum + e.amount, 0);

    const remaining = effectiveLimit - actualSpent;
    const percent = effectiveLimit > 0 ? (actualSpent / effectiveLimit) * 100 : 0;

    return {
      ...b,
      limit: effectiveLimit,
      baseLimit: b.limit,
      rollover,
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
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', minHeight: '36px', width: '100%' }}>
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
              type="button"
              onClick={onOpenSettings}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--text-muted)',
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
              title="Page settings"
            >
              <MoreVertical size={20} />
            </button>
          </div>

          {/* Row 2: Filters */}
          <div style={{ 
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'center', 
            flexWrap: 'wrap', 
            gap: '0.5rem',
            width: '100%',
            marginBottom: '0.25rem'
          }}>
            {/* Filter Chips for Personal & Shared */}
            {!isSolo && (
              <div style={{ 
                display: 'flex', 
                gap: '0.45rem', 
                alignItems: 'center'
              }}>
                <button
                  type="button"
                  onClick={() => setTypeFilter('all')}
                  style={{
                    padding: '0 0.75rem',
                    fontSize: '0.7rem',
                    borderRadius: 'var(--radius-full)',
                    background: typeFilter === 'all' ? 'rgba(255, 255, 255, 0.08)' : 'rgba(255, 255, 255, 0.02)',
                    border: 'var(--border-weight, 1px) solid ' + (typeFilter === 'all' ? 'var(--text-secondary)' : 'var(--border-color)'),
                    color: typeFilter === 'all' ? 'var(--text-primary)' : 'var(--text-secondary)',
                    cursor: 'pointer',
                    fontWeight: 600,
                    height: '26px',
                    display: 'flex',
                    alignItems: 'center',
                    transition: 'all 0.2s ease'
                  }}
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => setTypeFilter('shared')}
                  style={{
                    padding: '0 0.75rem',
                    fontSize: '0.7rem',
                    borderRadius: 'var(--radius-full)',
                    background: typeFilter === 'shared' ? 'var(--primary-light)' : 'rgba(255, 255, 255, 0.02)',
                    border: 'var(--border-weight, 1px) solid ' + (typeFilter === 'shared' ? 'var(--primary)' : 'var(--border-color)'),
                    color: typeFilter === 'shared' ? 'var(--primary-hover)' : 'var(--text-secondary)',
                    cursor: 'pointer',
                    fontWeight: 600,
                    height: '26px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <Users size={11} />
                  <span>Shared</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTypeFilter('personal')}
                  style={{
                    padding: '0 0.75rem',
                    fontSize: '0.7rem',
                    borderRadius: 'var(--radius-full)',
                    background: typeFilter === 'personal' ? 'var(--accent-light)' : 'rgba(255, 255, 255, 0.02)',
                    border: 'var(--border-weight, 1px) solid ' + (typeFilter === 'personal' ? 'var(--accent)' : 'var(--border-color)'),
                    color: typeFilter === 'personal' ? 'var(--badge-accent-text-color, #a78bfa)' : 'var(--text-secondary)',
                    cursor: 'pointer',
                    fontWeight: 600,
                    height: '26px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <User size={11} />
                  <span>Personal</span>
                </button>
              </div>
            )}

            {/* Month Select Dropdown on the right */}
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Calendar 
                size={12} 
                style={{ 
                  position: 'absolute', 
                  left: '0.75rem', 
                  color: 'var(--accent)', 
                  pointerEvents: 'none' 
                }} 
              />
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                style={{
                  appearance: 'none',
                  WebkitAppearance: 'none',
                  padding: '0 1.75rem 0 1.85rem',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  borderRadius: 'var(--radius-full)',
                  background: 'rgba(255,255,255,0.03)',
                  border: 'var(--border-weight, 1px) solid var(--border-color)',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                  height: '32px',
                  margin: 0,
                  lineHeight: '32px',
                  display: 'flex',
                  alignItems: 'center',
                  transition: 'all 0.2s ease'
                }}
              >
                {uniqueMonths.map(m => {
                  const [year, month] = m.split('-');
                  const date = new Date(parseInt(year), parseInt(month) - 1, 1);
                  const shortLabel = date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
                  return (
                    <option key={m} value={m}>{shortLabel}</option>
                  );
                })}
              </select>
              <div style={{ position: 'absolute', right: '0.75rem', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', display: 'flex', alignItems: 'center', color: 'var(--text-muted)' }}>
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
              Set monthly spending caps for individual expense categories to control your shared outgoing cashflow. Honeyly visualizes your real-time usage rates with interactive ring indicators, tracks remaining limits, and flags categories that are nearing or exceeding their budgeted targets. Switch months in the calendar to view past performance and plan future budgets.
            </p>
          </div>
        )}

        {/* Budgets List (Premium Style - matching Savings Goals style) */}
        {budgetedCategories.length === 0 ? (
          <div className="glass-panel" style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
            {budgets.length === 0 
              ? "No category budgets set yet. Set a budget limit to track household targets!" 
              : "No matching budgets found."}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
            {budgetedCategories.map((b) => {
              const isWarning = b.percent >= budgetWarningThreshold && b.percent < 100;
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
                        {!isSolo && (
                          <span className={`badge badge-${b.type === 'shared' ? 'ours' : 'mine'}`} style={{ fontSize: '0.55rem', padding: '0.12rem 0.45rem', borderRadius: 'var(--radius-full)', fontWeight: 700 }}>
                            {b.type === 'shared' ? 'Shared' : 'Personal'}
                          </span>
                        )}
                      </h3>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <span style={{ fontSize: '1.02rem', fontWeight: 700, color: isOver ? 'var(--coral)' : 'var(--text-primary)' }}>
                        {cSign}{Math.round(b.actualSpent).toLocaleString()}
                      </span>
                      <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', display: 'block', marginTop: '0.1rem' }}>
                        of {cSign}{Math.round(b.limit).toLocaleString()}
                        {b.rollover !== 0 && (
                          <span style={{ fontSize: '0.58rem', display: 'block', color: b.rollover > 0 ? 'var(--primary)' : 'var(--coral)' }}>
                            {b.rollover > 0 ? '▲' : '▼'} {cSign}{Math.round(Math.abs(b.rollover)).toLocaleString()} rollover
                          </span>
                        )}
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
