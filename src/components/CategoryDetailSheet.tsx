import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Layers, PieChart, Receipt, Store, X } from 'lucide-react';
import { CategoryIcon, resolveItemIcon, isBrandIconKey, useApp } from '../context/AppContext';
import { isCategoryOrDescendant } from '../utils/categoryHelpers';
import { IOS_HAPTIC_SWITCH_ID, isHapticEnabled, triggerNativeHaptic } from '../utils/nativeHaptics';
import { useSwipeToDismiss } from '../utils/useSwipeToDismiss';
import type { Expense } from '../types';
import { CategorySegmentedBar } from './CategorySegmentedBar';
import { FoldAmount } from './FoldAmount';
import { FoldWidget } from './FoldWidget';
import { TransactionDetailSheet } from './TransactionDetailSheet';

interface CategoryDetailSheetProps {
  categoryId: string | null;
  expenses: Expense[];
  titleSuffix?: string;
  onClose: () => void;
  onEditExpense?: (expenseId: string) => void;
}

const CHART_COLORS = ['#2c8aff', '#f05243', '#13b145', '#f59e0b', '#6366f1', '#ec4899', '#14b8a6', '#94a3b8'];

function normalizeMerchantKey(title: string): string {
  return (title || 'Expense')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export const CategoryDetailSheet: React.FC<CategoryDetailSheetProps> = ({
  categoryId,
  expenses,
  titleSuffix,
  onClose,
  onEditExpense,
}) => {
  const { categories, household, formatDate, accounts, buckets } = useApp();
  const [mode, setMode] = useState<'sub' | 'merch' | 'space'>('sub');
  const [selectedFilterKey, setSelectedFilterKey] = useState<string | null>(null);
  const [detailExpenseId, setDetailExpenseId] = useState<string | null>(null);
  const hapticsEnabled = isHapticEnabled();
  const { dragHandlers, dragStyle } = useSwipeToDismiss({ isOpen: !!categoryId, onClose });

  useEffect(() => {
    setMode('sub');
    setSelectedFilterKey(null);
    setDetailExpenseId(null);
  }, [categoryId]);

  if (!categoryId) return null;

  const target =
    typeof document !== 'undefined'
      ? document.querySelector('.mobile-shell') || document.body
      : null;
  if (!target) return null;

  const currency = household.currency || '₹';
  const parentCat = categories.find((c) => c.id === categoryId);

  const scopedExpenses = expenses
    .filter((e) => !e.isSettlement && e.amount > 0 && isCategoryOrDescendant(e.category, categoryId, categories))
    .slice()
    .sort((a, b) => {
      const d = (b.date || '').localeCompare(a.date || '');
      if (d !== 0) return d;
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });

  const totalSpent = scopedExpenses.reduce((sum, e) => sum + e.amount, 0);

  // Build By Subcategory data
  const subMap: Record<string, { key: string; label: string; icon: string; amount: number; count: number }> = {};
  for (const exp of scopedExpenses) {
    const isDirectParent = exp.category === categoryId;
    const catObj = categories.find((c) => c.id === exp.category);
    const key = exp.category;
    const label = isDirectParent ? 'General (Legacy)' : catObj?.name || exp.category;
    const icon = catObj?.icon || parentCat?.icon || '🏷️';
    if (!subMap[key]) {
      subMap[key] = { key, label, icon, amount: 0, count: 0 };
    }
    subMap[key].amount += exp.amount;
    subMap[key].count += 1;
  }

  const subcategoryItems = Object.values(subMap)
    .sort((a, b) => b.amount - a.amount)
    .map((item, idx) => ({
      ...item,
      percentage: totalSpent > 0 ? (item.amount / totalSpent) * 100 : 0,
      color: CHART_COLORS[idx % CHART_COLORS.length],
    }));

  // Build By Merchant data
  const merchMap: Record<string, { key: string; label: string; icon: string; amount: number; count: number }> = {};
  for (const exp of scopedExpenses) {
    const key = normalizeMerchantKey(exp.title);
    const displayLabel = (exp.title || 'Expense').trim() || 'Expense';
    const catObj = categories.find((c) => c.id === exp.category);
    const icon = resolveItemIcon(exp, catObj?.icon || parentCat?.icon || '🏷️');
    if (!merchMap[key]) {
      merchMap[key] = { key, label: displayLabel, icon, amount: 0, count: 0 };
    }
    merchMap[key].amount += exp.amount;
    merchMap[key].count += 1;
  }

  const merchantItems = Object.values(merchMap)
    .sort((a, b) => b.amount - a.amount)
    .map((item, idx) => ({
      ...item,
      percentage: totalSpent > 0 ? (item.amount / totalSpent) * 100 : 0,
      color: CHART_COLORS[idx % CHART_COLORS.length],
    }));

  // Build By Space / Trip data (includes both active and closed spaces)
  const spaceMap: Record<string, { key: string; label: string; icon: string; amount: number; count: number; isClosed?: boolean }> = {};
  for (const exp of scopedExpenses) {
    const key = exp.bucketId || 'unassigned';
    const bObj = buckets.find((b) => b.id === key);
    const label = bObj ? bObj.name : 'General Space';
    const icon = bObj?.icon || '📂';
    if (!spaceMap[key]) {
      spaceMap[key] = { key, label, icon, amount: 0, count: 0, isClosed: bObj?.status === 'closed' };
    }
    spaceMap[key].amount += exp.amount;
    spaceMap[key].count += 1;
  }

  const spaceItems = Object.values(spaceMap)
    .sort((a, b) => b.amount - a.amount)
    .map((item, idx) => ({
      ...item,
      percentage: totalSpent > 0 ? (item.amount / totalSpent) * 100 : 0,
      color: CHART_COLORS[idx % CHART_COLORS.length],
    }));

  const hasMultipleSpaces = spaceItems.length > 1;
  const effectiveMode = mode === 'space' && !hasMultipleSpaces ? 'sub' : mode;

  const activeItems =
    effectiveMode === 'sub' ? subcategoryItems : effectiveMode === 'merch' ? merchantItems : spaceItems;

  const filteredTxns = selectedFilterKey
    ? scopedExpenses.filter((exp) =>
        effectiveMode === 'sub'
          ? exp.category === selectedFilterKey
          : effectiveMode === 'merch'
            ? normalizeMerchantKey(exp.title) === selectedFilterKey
            : (exp.bucketId || 'unassigned') === selectedFilterKey
      )
    : scopedExpenses;

  const detailExpense = detailExpenseId
    ? expenses.find((e) => e.id === detailExpenseId) || null
    : null;

  const content = (
    <>
      <div className="bottom-sheet-backdrop show" onClick={onClose} style={{ zIndex: 115 }} />
      <div
        className="bottom-sheet-panel show"
        onClick={(e) => e.stopPropagation()}
        style={{
          zIndex: 116,
          padding: '0.85rem 1.05rem 1.8rem 1.05rem',
          maxHeight: '88dvh',
          overflowY: 'auto',
          ...dragStyle,
        }}
      >
        <div className="bottom-sheet-grab" {...dragHandlers} />

        {/* Header */}
        <div className="fold-sheet-header" style={{ marginBottom: '0.85rem' }}>
          <button
            type="button"
            onClick={() => {
              triggerNativeHaptic('light', hapticsEnabled);
              onClose();
            }}
            aria-label="Close category breakdown"
            className="fold-circle-close-btn"
          >
            <X size={16} />
          </button>
          <div className="fold-sheet-title-wrap" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.45rem' }}>
            <CategoryIcon icon={parentCat?.icon || '🏷️'} size={17} color="var(--text-primary)" />
            <h3 className="fold-sheet-title">{parentCat?.name || 'Category'}</h3>
          </div>
          <span style={{ width: '36px' }} />
        </div>

        {/* Summary Hero */}
        <div className="fold-inner-card" style={{ padding: '0.9rem 1rem', marginBottom: '0.85rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
          <div>
            <div style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-muted)' }}>
              {titleSuffix ? `Total · ${titleSuffix}` : 'Total Spent'}
            </div>
            <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '0.18rem', fontWeight: 600 }}>
              {scopedExpenses.length} {scopedExpenses.length === 1 ? 'transaction' : 'transactions'} · {subcategoryItems.length} {subcategoryItems.length === 1 ? 'group' : 'groups'}
            </div>
          </div>
          <FoldAmount value={Math.round(totalSpent)} sign="" overridePrecision={0} fontSize="1.45rem" />
        </div>

        {/* Segmented Switch: Subcategory vs Merchant (plus Space/Trip when category spans >1 space) */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: hasMultipleSpaces ? '1fr 1fr 1fr' : '1fr 1fr',
            padding: '0.22rem',
            borderRadius: '9999px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            marginBottom: '0.85rem',
            gap: '0.18rem',
          }}
        >
          {[
            { key: 'sub' as const, label: 'Subcategory', icon: <PieChart size={12} /> },
            { key: 'merch' as const, label: 'Merchant', icon: <Store size={12} /> },
            ...(hasMultipleSpaces ? [{ key: 'space' as const, label: 'Space / Trip', icon: <Layers size={12} /> }] : []),
          ].map((tab) => {
            const active = effectiveMode === tab.key;
            return (
              <label
                key={tab.key}
                htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                role="button"
                tabIndex={0}
                onClick={() => {
                  triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                  setMode(tab.key);
                  setSelectedFilterKey(null);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.35rem',
                  padding: '0.45rem 0.6rem',
                  borderRadius: '9999px',
                  fontSize: '0.76rem',
                  fontWeight: active ? 700 : 600,
                  background: active ? 'var(--fold-navy-btn)' : 'transparent',
                  color: active ? 'var(--fold-navy-btn-text)' : 'var(--text-secondary)',
                  cursor: 'pointer',
                  touchAction: 'manipulation',
                  userSelect: 'none',
                  WebkitUserSelect: 'none',
                }}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </label>
            );
          })}
        </div>

        {/* Proportion Bar & Breakdown Rows */}
        {activeItems.length > 0 && (
          <div style={{ marginBottom: '0.85rem' }}>
            <FoldWidget
              icon={effectiveMode === 'sub' ? <PieChart size={15} /> : effectiveMode === 'merch' ? <Store size={15} /> : <Layers size={15} />}
              title={effectiveMode === 'sub' ? 'Subcategories' : effectiveMode === 'merch' ? 'Top Merchants' : 'Spaces & Trips'}
              rightAction={
                selectedFilterKey ? (
                  <button
                    type="button"
                    onClick={() => setSelectedFilterKey(null)}
                    style={{
                      background: 'var(--bg-card)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '999px',
                      padding: '0.18rem 0.55rem',
                      fontSize: '0.68rem',
                      fontWeight: 700,
                      color: 'var(--accent)',
                      cursor: 'pointer',
                    }}
                  >
                    Clear filter
                  </button>
                ) : (
                  <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600 }}>Tap to filter</span>
                )
              }
              bodyStyle={{ padding: '0.85rem 0.95rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}
            >
              <CategorySegmentedBar
                data={activeItems.map((i) => ({
                  category: i.label,
                  amount: i.amount,
                  percentage: i.percentage,
                  color: i.color,
                  emoji: i.icon,
                }))}
                totalAmount={totalSpent}
                cSign={currency}
              />

              <div className="fold-hairline" />

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.28rem' }}>
                {activeItems.map((item) => {
                  const isActive = selectedFilterKey === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        triggerNativeHaptic('light', hapticsEnabled);
                        setSelectedFilterKey(isActive ? null : item.key);
                      }}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.65rem',
                        padding: '0.52rem 0.6rem',
                        borderRadius: '12px',
                        border: isActive ? '1.5px solid var(--accent)' : '1px solid transparent',
                        background: isActive ? 'var(--accent-light)' : 'transparent',
                        cursor: 'pointer',
                        textAlign: 'left',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0, flex: 1 }}>
                        <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: item.color, flexShrink: 0 }} />
                        <div className="fold-icon-squircle" style={{ width: '32px', height: '32px', flexShrink: 0 }}>
                          <CategoryIcon icon={item.icon} size={isBrandIconKey(item.icon) ? 16 : 15} color="var(--text-primary)" />
                        </div>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.label}</span>
                            {'isClosed' in item && Boolean((item as { isClosed?: boolean }).isClosed) && (
                              <span style={{ fontSize: '0.6rem', fontWeight: 700, padding: '0.08rem 0.35rem', borderRadius: '999px', background: 'var(--bg-well)', border: '1px solid var(--border-color)', color: 'var(--text-muted)', flexShrink: 0 }}>
                                Closed
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                            {item.count} {item.count === 1 ? 'txn' : 'txns'} · {Math.round(item.percentage)}%
                          </div>
                        </div>
                      </div>
                      <FoldAmount value={Math.round(item.amount)} sign="" overridePrecision={0} fontSize="0.92rem" />
                    </button>
                  );
                })}
              </div>
            </FoldWidget>
          </div>
        )}

        {/* Scoped Transactions */}
        <FoldWidget
          icon={<Receipt size={15} />}
          title="Transactions"
          rightAction={
            <span className="fold-tag-pill tabular" style={{ background: 'var(--bg-card)' }}>
              {filteredTxns.length}
            </span>
          }
          bodyStyle={{ padding: '0.15rem 0.95rem' }}
        >
          {filteredTxns.length === 0 ? (
            <div style={{ padding: '1.25rem 0', textAlign: 'center', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              No matching transactions.
            </div>
          ) : (
            filteredTxns.map((exp, idx) => {
              const catObj = categories.find((c) => c.id === exp.category);
              const icon = resolveItemIcon(exp, catObj?.icon || parentCat?.icon || '🏷️');
              const accObj = exp.accountId ? accounts.find((a) => a.id === exp.accountId) : null;
              return (
                <div
                  key={exp.id}
                  onClick={() => {
                    triggerNativeHaptic('light', hapticsEnabled);
                    setDetailExpenseId(exp.id);
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.7rem',
                    padding: '0.68rem 0',
                    borderTop: idx > 0 ? '1px solid var(--fold-divider)' : 'none',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0, flex: 1 }}>
                    <div className="fold-icon-squircle" style={{ width: '36px', height: '36px', flexShrink: 0 }}>
                      <CategoryIcon icon={icon} size={isBrandIconKey(icon) ? 18 : 16} color="var(--text-primary)" />
                    </div>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {exp.title || 'Expense'}
                      </div>
                      <div style={{ fontSize: '0.69rem', color: 'var(--text-muted)', marginTop: '0.1rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {formatDate(exp.date)}
                        {catObj && exp.category !== categoryId ? ` · ${catObj.name}` : ''}
                        {accObj ? ` · ${accObj.name}` : ''}
                      </div>
                    </div>
                  </div>
                  <FoldAmount value={exp.amount} sign="-" overridePrecision={0} fontSize="0.94rem" />
                </div>
              );
            })
          )}
        </FoldWidget>
      </div>

      <TransactionDetailSheet
        expense={detailExpense}
        onClose={() => setDetailExpenseId(null)}
        onEditExpense={(id) => {
          setDetailExpenseId(null);
          onClose();
          onEditExpense?.(id);
        }}
      />
    </>
  );

  return createPortal(content, target);
};
