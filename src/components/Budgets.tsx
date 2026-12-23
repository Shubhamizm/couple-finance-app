import React, { useState } from 'react';
import { useApp, CategoryIcon } from '../context/AppContext';
import { getLocalDateString } from '../utils/dateHelpers';
import { isCategoryOrDescendant } from '../utils/categoryHelpers';
import { IOS_HAPTIC_SWITCH_ID, isHapticEnabled, triggerNativeHaptic } from '../utils/nativeHaptics';
import { ArrowLeft, Calendar, MoreVertical, ChevronDown, PieChart, Plus } from 'lucide-react';
import { FoldAmount } from './FoldAmount';
import { FoldWidget } from './FoldWidget';
import { CategoryDetailSheet } from './CategoryDetailSheet';

interface BudgetsProps {
  onOpenBudgetForm: (category: string, type: 'shared' | 'personal', limit: string, month: string) => void;
  onAddBudget?: () => void;
  onBack?: () => void;
  onOpenSettings?: () => void;
}

export const Budgets: React.FC<BudgetsProps> = ({ onOpenBudgetForm, onAddBudget, onBack, onOpenSettings }) => {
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
  const hapticsEnabled = isHapticEnabled();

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
  ).sort((a, b) => b.localeCompare(a));

  // Filter budgets to only those active in the selected month
  const activeBudgets = budgets.filter(
    (b) => !b.endMonth || selectedMonth <= b.endMonth
  );

  const filteredBudgets = activeBudgets.filter(b => {
    if (typeFilter === 'all') return true;
    return b.type === typeFilter;
  });

  const isDateInBudgetMonth = (dateStr: string, budgetMonth: string, startDay: number) => {
    if (!dateStr) return false;
    const [yearStr, monthStr] = budgetMonth.split('-');
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthStr, 10);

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

    const monthsAsc = Array.from(
      new Set([
        '2026-06',
        ...expenses
          .filter(e => e.date)
          .map(e => e.date.substring(0, 7))
      ])
    ).sort((a, b) => a.localeCompare(b));

    let accumulatedRollover = 0;

    for (const m of monthsAsc) {
      if (m >= targetMonth) {
        break;
      }

      const budget = budgets.find(b => b.category === catId && b.type === type && (!b.endMonth || m <= b.endMonth));
      if (!budget) {
        continue;
      }

      const spent = type === 'shared'
        ? expenses
            .filter((e) => isCategoryOrDescendant(e.category, catId, categories) && isDateInBudgetMonth(e.date, m, billingCycleStartDay) && e.visibility === 'shared')
            .reduce((sum, e) => sum + e.amount, 0)
        : expenses
            .filter((e) => isCategoryOrDescendant(e.category, catId, categories) && isDateInBudgetMonth(e.date, m, billingCycleStartDay) && e.visibility !== 'shared' && e.paidBy === currentUser)
            .reduce((sum, e) => sum + e.amount, 0);

      const budgetLimitInMonth = budget.limit + accumulatedRollover;
      accumulatedRollover = budgetLimitInMonth - spent;
    }

    return accumulatedRollover;
  };

  const [drillBudget, setDrillBudget] = useState<{ categoryId: string; type: 'shared' | 'personal' } | null>(null);

  // Calculate actual spending per budgeted category
  const budgetedCategories = [...filteredBudgets].sort((x, y) => {
    const nameX = categories.find(c => c.id === x.category)?.name || '';
    const nameY = categories.find(c => c.id === y.category)?.name || '';
    return nameX.localeCompare(nameY);
  }).map((b) => {
    const catObj = categories.find(c => c.id === b.category);

    const rollover = getRolloverForCategory(b.category, b.type, selectedMonth);
    const effectiveLimit = b.limit + rollover;

    const actualSpent = b.type === 'shared'
      ? expenses
          .filter((e) => isCategoryOrDescendant(e.category, b.category, categories) && isDateInBudgetMonth(e.date, selectedMonth, billingCycleStartDay) && e.visibility === 'shared')
          .reduce((sum, e) => sum + e.amount, 0)
      : expenses
          .filter((e) => isCategoryOrDescendant(e.category, b.category, categories) && isDateInBudgetMonth(e.date, selectedMonth, billingCycleStartDay) && e.visibility !== 'shared' && e.paidBy === currentUser)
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
      actualSpent,
      remaining,
      percent
    };
  });

  const totalBudgetLimit = budgetedCategories.reduce((sum, b) => sum + b.limit, 0);
  const totalBudgetSpent = budgetedCategories.reduce((sum, b) => sum + b.actualSpent, 0);
  const totalBudgetRemaining = totalBudgetLimit - totalBudgetSpent;
  const totalBudgetPct = totalBudgetLimit > 0 ? (totalBudgetSpent / totalBudgetLimit) * 100 : 0;
  const summaryStatusColor = totalBudgetPct >= 100
    ? 'var(--semantic-negative)'
    : totalBudgetPct >= budgetWarningThreshold
      ? 'var(--amber)'
      : 'var(--fold-blue)';

  const selectedMonthLabel = (() => {
    const [year, month] = selectedMonth.split('-');
    return new Date(parseInt(year, 10), parseInt(month, 10) - 1, 1).toLocaleDateString('en-US', {
      month: 'short',
      year: 'numeric',
    });
  })();

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', minHeight: '36px', width: '100%' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            {onBack && (
              <button 
                type="button"
                onClick={() => {
                  triggerNativeHaptic('light', hapticsEnabled);
                  onBack();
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
                  borderRadius: '50%',
                }}
                aria-label="Go back"
              >
                <ArrowLeft size={20} />
              </button>
            )}
            <h2 style={{ fontSize: '1.55rem', fontFamily: 'var(--font-title)', fontWeight: 800, letterSpacing: '-0.02em', margin: 0, color: 'var(--text-primary)' }}>
              Budgets
            </h2>
          </div>

          {onOpenSettings && (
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
              }}
              title="Page settings"
            >
              <MoreVertical size={20} />
            </button>
          )}
        </div>

        {/* Fold Filter Pills & Month Dropdown */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          {!isSolo ? (
            <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
              {(['all', 'shared', 'personal'] as const).map((filterKey) => {
                const active = typeFilter === filterKey;
                return (
                  <label
                    key={filterKey}
                    htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                      setTypeFilter(filterKey);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        triggerNativeHaptic('light', hapticsEnabled);
                        setTypeFilter(filterKey);
                      }
                    }}
                    style={{
                      padding: '0.34rem 0.78rem',
                      fontSize: '0.75rem',
                      fontWeight: active ? 700 : 600,
                      borderRadius: '9999px',
                      background: active ? 'var(--fold-navy-btn)' : 'var(--fold-slate-btn)',
                      color: active ? 'var(--fold-navy-btn-text)' : 'var(--text-primary)',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      touchAction: 'manipulation',
                      userSelect: 'none',
                      WebkitUserSelect: 'none',
                      transition: 'background 0.16s ease, color 0.16s ease',
                    }}
                  >
                    {filterKey === 'all' ? 'All' : filterKey === 'shared' ? 'Shared' : 'Personal'}
                  </label>
                );
              })}
            </div>
          ) : (
            <span />
          )}

          {/* Month Selector Pill */}
          <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
            <div
              className="fold-tag-pill"
              style={{
                background: 'var(--bg-card)',
                borderColor: 'var(--border-color)',
                color: 'var(--text-primary)',
                padding: '0.32rem 0.72rem',
                fontSize: '0.76rem',
                fontWeight: 700,
                gap: '0.35rem',
                pointerEvents: 'none',
              }}
            >
              <Calendar size={12} style={{ color: 'var(--text-secondary)' }} />
              <span className="tabular">{selectedMonthLabel}</span>
              <ChevronDown size={13} style={{ color: 'var(--text-muted)' }} />
            </div>
            <select
              value={selectedMonth}
              onChange={(e) => {
                triggerNativeHaptic('light', hapticsEnabled);
                setSelectedMonth(e.target.value);
              }}
              aria-label="Select budget month"
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                opacity: 0,
                cursor: 'pointer',
              }}
            >
              {uniqueMonths.map(m => {
                const [year, month] = m.split('-');
                const date = new Date(parseInt(year, 10), parseInt(month, 10) - 1, 1);
                const shortLabel = date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
                return (
                  <option key={m} value={m}>{shortLabel}</option>
                );
              })}
            </select>
          </div>
        </div>
      </div>

      {/* Fold Summary Card */}
      {budgetedCategories.length > 0 && (
        <FoldWidget
          icon={<PieChart size={15} />}
          title={`Monthly Budget (${selectedMonthLabel})`}
          rightAction={
            <span className="fold-tag-pill tabular" style={{ background: 'var(--bg-card)', color: 'var(--text-primary)' }}>
              {budgetedCategories.length} {budgetedCategories.length === 1 ? 'category' : 'categories'}
            </span>
          }
          bodyStyle={{ padding: '1.05rem 1.1rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}
        >
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.8rem' }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.18rem' }}>
              <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Spent so far</span>
              <FoldAmount
                value={Math.round(totalBudgetSpent)}
                sign=""
                overridePrecision={0}
                fontSize="1.46rem"
                color={totalBudgetPct >= 100 ? 'var(--semantic-negative)' : 'var(--text-primary)'}
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.18rem', paddingLeft: '0.9rem', borderLeft: '1px solid var(--fold-divider)' }}>
              <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Total limit</span>
              <FoldAmount value={Math.round(totalBudgetLimit)} sign="" overridePrecision={0} fontSize="1.46rem" />
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', borderTop: '1px solid var(--fold-divider)', paddingTop: '0.75rem' }}>
            <div className="progress-container" style={{ height: '7px' }}>
              <div
                className="progress-bar"
                style={{
                  width: `${Math.min(totalBudgetPct, 100)}%`,
                  backgroundColor: summaryStatusColor
                }}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="tabular" style={{ color: summaryStatusColor, fontWeight: 700, fontSize: '0.82rem' }}>
                {Math.round(totalBudgetPct)}% used
              </span>
              <span
                className="tabular"
                style={{
                  color: totalBudgetRemaining >= 0 ? 'var(--semantic-positive)' : 'var(--semantic-negative)',
                  fontWeight: 700,
                  fontSize: '0.82rem',
                }}
              >
                {totalBudgetRemaining >= 0
                  ? `${cSign}${Math.round(totalBudgetRemaining).toLocaleString()} left`
                  : `${cSign}${Math.round(Math.abs(totalBudgetRemaining)).toLocaleString()} over limit`}
              </span>
            </div>
          </div>
        </FoldWidget>
      )}

      {/* Budgets List */}
      {budgetedCategories.length === 0 ? (
        <div className="fold-inner-card" style={{ padding: '2.25rem 1.25rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.84rem' }}>
          {budgets.length === 0
            ? 'No category budgets set yet. Tap + to set your first monthly limit.'
            : 'No matching budgets found for this filter.'}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          {budgetedCategories.map((b) => {
            const isWarning = b.percent >= budgetWarningThreshold && b.percent < 100;
            const isOver = b.percent >= 100;
            const statusColor = isOver
              ? 'var(--semantic-negative)'
              : isWarning
                ? 'var(--amber)'
                : 'var(--fold-blue)';

            return (
              <div
                key={`${b.category}-${b.type || 'shared'}`}
                className="fold-inner-card clickable"
                onClick={() => {
                  triggerNativeHaptic('light', hapticsEnabled);
                  onOpenBudgetForm(b.category, b.type || 'shared', b.baseLimit.toString(), selectedMonth);
                }}
                style={{
                  padding: '0.95rem 1rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.72rem',
                  cursor: 'pointer'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.72rem', minWidth: 0 }}>
                    <div className="fold-icon-squircle" style={{ width: '40px', height: '40px' }}>
                      <CategoryIcon icon={b.categoryIcon} size={18} color="var(--text-primary)" />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', minWidth: 0 }}>
                      <h3 style={{
                        fontSize: '0.95rem',
                        fontWeight: 700,
                        fontFamily: 'var(--font-title)',
                        color: 'var(--text-primary)',
                        margin: 0,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}>
                        {b.categoryName}
                      </h3>
                      {!isSolo && (
                        <div>
                          <span className="fold-tag-pill">
                            {b.type === 'shared' ? 'Shared' : 'Personal'}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <FoldAmount
                      value={Math.round(b.actualSpent)}
                      sign=""
                      overridePrecision={0}
                      fontSize="1.1rem"
                      color={isOver ? 'var(--semantic-negative)' : 'var(--text-primary)'}
                    />
                    <span className="tabular" style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block', marginTop: '0.08rem' }}>
                      of {cSign}{Math.round(b.limit).toLocaleString()}
                      {b.rollover !== 0 && (
                        <span style={{ fontSize: '0.74rem', display: 'block', color: b.rollover > 0 ? 'var(--semantic-positive)' : 'var(--semantic-negative)' }}>
                          {b.rollover > 0 ? '+' : '-'}{cSign}{Math.round(Math.abs(b.rollover)).toLocaleString()} rollover
                        </span>
                      )}
                    </span>
                  </div>
                </div>

                <div className="progress-container" style={{ height: '6px' }}>
                  <div
                    className="progress-bar"
                    style={{
                      width: `${Math.min(b.percent, 100)}%`,
                      backgroundColor: statusColor
                    }}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--fold-divider)', paddingTop: '0.52rem', gap: '0.5rem' }}>
                  <span className="tabular" style={{ color: statusColor, fontWeight: 700, fontSize: '0.78rem' }}>
                    {Math.round(b.percent)}% used
                  </span>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.55rem' }}>
                    {b.actualSpent > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          triggerNativeHaptic('light', hapticsEnabled);
                          setDrillBudget({ categoryId: b.category, type: b.type || 'shared' });
                        }}
                        className="fold-tag-pill"
                        style={{
                          background: 'var(--bg-well)',
                          border: '1px solid var(--border-color)',
                          color: 'var(--text-secondary)',
                          fontSize: '0.68rem',
                          fontWeight: 700,
                          padding: '0.18rem 0.5rem',
                          cursor: 'pointer',
                        }}
                      >
                        Breakdown ›
                      </button>
                    )}
                    {b.remaining >= 0 ? (
                      <span className="tabular" style={{ color: 'var(--semantic-positive)', fontWeight: 700, fontSize: '0.78rem' }}>
                        {cSign}{Math.round(b.remaining).toLocaleString()} left
                      </span>
                    ) : (
                      <span className="tabular" style={{ color: 'var(--semantic-negative)', fontWeight: 700, fontSize: '0.78rem' }}>
                        {cSign}{Math.round(Math.abs(b.remaining)).toLocaleString()} over limit
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {onAddBudget && (
        <button
          type="button"
          className="fold-pill-navy"
          onClick={() => {
            triggerNativeHaptic('light', hapticsEnabled);
            onAddBudget();
          }}
          style={{
            width: '100%',
            justifyContent: 'center',
            borderRadius: '14px',
            padding: '0.86rem 1rem',
            fontSize: '0.92rem',
            gap: '0.45rem',
          }}
        >
          <Plus size={17} />
          <span>Set Category Budget</span>
        </button>
      )}
      <CategoryDetailSheet
        categoryId={drillBudget?.categoryId || null}
        expenses={expenses.filter((e) =>
          isDateInBudgetMonth(e.date, selectedMonth, billingCycleStartDay) &&
          (drillBudget?.type === 'shared'
            ? e.visibility === 'shared'
            : e.visibility !== 'shared' && e.paidBy === currentUser)
        )}
        titleSuffix={new Date(parseInt(selectedMonth.split('-')[0], 10), parseInt(selectedMonth.split('-')[1], 10) - 1, 1).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
        onClose={() => setDrillBudget(null)}
      />
    </div>
  );
};
