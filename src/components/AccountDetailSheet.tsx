import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronLeft,
  ChevronRight,
  Edit2,
  PieChart,
  Plus,
  Receipt,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { CategoryIcon, resolveItemIcon, isBrandIconKey, resolveAccountIcon, useApp } from '../context/AppContext';
import { calculateMonthlyAccountRewards, resolveRewardConfig } from '../utils/cardRewardEngine';
import { triggerNativeHaptic } from '../utils/nativeHaptics';
import { useSwipeToDismiss } from '../utils/useSwipeToDismiss';
import type { Account, Expense } from '../types';
import { CategoryProgressList } from './CategoryProgressList';
import { CategorySegmentedBar } from './CategorySegmentedBar';
import { CategoryDetailSheet } from './CategoryDetailSheet';
import { getRootCategoryId } from '../utils/categoryHelpers';
import { FoldAmount } from './FoldAmount';
import { FoldWidget } from './FoldWidget';
import { ReceiptPreviewModal } from './ReceiptPreviewModal';
import { TransactionDetailSheet } from './TransactionDetailSheet';

export interface AccountDetailSheetProps {
  account: Account | null;
  month: string;
  onChangeMonth: (nextMonth: string) => void;
  availableMonths: string[];
  onClose: () => void;
  onEditAccount: (acc: Account) => void;
  onLogExpense: (account: Account) => void;
  onEditExpense: (expenseId: string) => void;
  portalTarget?: Element | null;
}

/**
 * Read-first Account Detail bottom sheet showing monthly spend, utilization,
 * rewards earned, category breakdown, and transactions for a payment account.
 */
export const AccountDetailSheet: React.FC<AccountDetailSheetProps> = ({
  account,
  month,
  onChangeMonth,
  availableMonths,
  onClose,
  onEditAccount,
  onLogExpense,
  onEditExpense,
  portalTarget,
}) => {
  const {
    currentUser,
    household,
    expenses,
    categories,
    accountsWarningThreshold,
    formatDate,
    profile,
  } = useApp();

  const [detailExpenseId, setDetailExpenseId] = useState<string | null>(null);
  const [drillCategoryId, setDrillCategoryId] = useState<string | null>(null);
  const [previewReceiptUrl, setPreviewReceiptUrl] = useState<string | null>(null);
  const [previewReceiptTitle, setPreviewReceiptTitle] = useState<string>('');
  const { dragHandlers, dragStyle } = useSwipeToDismiss({ isOpen: !!account, onClose });

  if (!account) return null;

  const isSolo = profile?.status === 'solo';
  const currency = household.currency || '₹';
  const typeLabel =
    account.type === 'upi'
      ? 'UPI'
      : account.type === 'debit'
        ? 'Bank'
        : account.type.charAt(0).toUpperCase() + account.type.slice(1);
  const ownerName =
    account.owner === 'joint'
      ? 'Joint'
      : account.owner === 'A'
        ? household.nameA
        : household.nameB;

  const accountMonthlyExpenses = expenses
    .filter(
      (e) =>
        e.accountId === account.id &&
        e.date &&
        e.date.startsWith(month) &&
        !e.isSettlement,
    )
    .sort((a, b) => b.date.localeCompare(a.date));

  const totalSpent = accountMonthlyExpenses.reduce((sum, e) => sum + e.amount, 0);
  const limit = account.limit || 0;
  const hasLimit = limit > 0;
  const utilPct = hasLimit ? Math.min(Math.round((totalSpent / limit) * 100), 100) : 0;
  const isHighUtil = hasLimit && utilPct >= accountsWarningThreshold;

  const categoryNameMap = Object.fromEntries(categories.map((c) => [c.id, c.name]));
  const effectiveCfg = resolveRewardConfig(account);
  const reward = effectiveCfg
    ? calculateMonthlyAccountRewards(account, accountMonthlyExpenses, categoryNameMap, categories)
    : null;

  // Category breakdown (rolled up to parent categories)
  const catTotals: Record<string, number> = {};
  const catCounts: Record<string, number> = {};
  for (const exp of accountMonthlyExpenses) {
    const rootId = getRootCategoryId(exp.category, categories);
    catTotals[rootId] = (catTotals[rootId] || 0) + exp.amount;
    catCounts[rootId] = (catCounts[rootId] || 0) + 1;
  }
  const categoryData = Object.entries(catTotals)
    .map(([catId, amount]) => {
      const cat = categories.find((c) => c.id === catId);
      return {
        id: catId,
        category: cat?.name || catId,
        amount,
        percentage: totalSpent > 0 ? (amount / totalSpent) * 100 : 0,
        count: catCounts[catId] || 0,
        color: cat?.color || '#6b7280',
        emoji: cat?.icon || '🏷️',
      };
    })
    .sort((a, b) => b.amount - a.amount);

  const monthIdx = availableMonths.indexOf(month);
  const canPrevMonth = monthIdx >= 0 && monthIdx < availableMonths.length - 1;
  const canNextMonth = monthIdx > 0;
  const monthLabel = (() => {
    const [y, m] = month.split('-');
    return new Date(parseInt(y, 10), parseInt(m, 10) - 1, 1).toLocaleDateString('en-US', {
      month: 'short',
      year: 'numeric',
    });
  })();

  const detailIdx = detailExpenseId
    ? accountMonthlyExpenses.findIndex((e) => e.id === detailExpenseId)
    : -1;
  const detailExpense: Expense | null =
    detailIdx >= 0 ? accountMonthlyExpenses[detailIdx] : null;

  const content = (
    <>
      <div
        className="bottom-sheet-backdrop show"
        onClick={onClose}
        style={{ zIndex: 110 }}
      />
      <div
        className="bottom-sheet-panel show"
        {...dragHandlers}
        style={{ padding: '1rem 1.15rem 1.75rem 1.15rem', zIndex: 111, ...dragStyle }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bottom-sheet-grab" />

        {/* Signature Circular [✕] Title [Month ‹ ›] Header */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '48px 1fr auto',
            alignItems: 'center',
            gap: '0.4rem',
            marginBottom: '0.9rem',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
            <button
              type="button"
              onClick={onClose}
              className="fold-circle-close-btn"
              aria-label="Close account detail"
            >
              <X size={16} />
            </button>
          </div>

          <div className="fold-sheet-title-wrap">
            <h3 className="fold-sheet-title" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {account.name}
            </h3>
          </div>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.15rem',
              background: 'var(--bg-well)',
              padding: '0.22rem 0.4rem',
              borderRadius: '9999px',
              border: '1px solid var(--border-color)',
            }}
          >
            <button
              type="button"
              disabled={!canPrevMonth}
              onClick={() => canPrevMonth && onChangeMonth(availableMonths[monthIdx + 1])}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--text-primary)',
                padding: '0.12rem',
                display: 'flex',
                alignItems: 'center',
                opacity: canPrevMonth ? 1 : 0.3,
                cursor: canPrevMonth ? 'pointer' : 'default',
              }}
              aria-label="Previous month"
            >
              <ChevronLeft size={13} />
            </button>
            <span className="tabular" style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-primary)', minWidth: '54px', textAlign: 'center' }}>
              {monthLabel}
            </span>
            <button
              type="button"
              disabled={!canNextMonth}
              onClick={() => canNextMonth && onChangeMonth(availableMonths[monthIdx - 1])}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--text-primary)',
                padding: '0.12rem',
                display: 'flex',
                alignItems: 'center',
                opacity: canNextMonth ? 1 : 0.3,
                cursor: canNextMonth ? 'pointer' : 'default',
              }}
              aria-label="Next month"
            >
              <ChevronRight size={13} />
            </button>
          </div>
        </div>

        {/* Hero Account Card */}
        <div className="fold-inner-card" style={{ overflow: 'hidden', marginBottom: '0.85rem' }}>
          <div style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0 }}>
                <div className="fold-icon-squircle" style={{ width: '42px', height: '42px' }}>
                  {(() => {
                    const resolvedAccIcon = resolveAccountIcon(account, '🏦');
                    return <CategoryIcon icon={resolvedAccIcon} size={isBrandIconKey(resolvedAccIcon) ? 24 : 19} color="var(--text-primary)" />;
                  })()}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                  <span className="fold-tag-pill">{typeLabel}</span>
                  {account.last4 && (
                    <span className="fold-tag-pill tabular">•••• {account.last4}</span>
                  )}
                  {!isSolo && <span className="fold-tag-pill">{ownerName}</span>}
                  {account.defaultForPayer && (
                    <span
                      className="fold-tag-pill"
                      style={{
                        background: 'var(--fold-navy-btn)',
                        borderColor: 'var(--fold-navy-btn)',
                        color: '#ffffff',
                      }}
                    >
                      <Star size={10} fill="#ffffff" />
                      {isSolo
                        ? 'Default'
                        : `${account.defaultForPayer === 'A' ? household.nameA : household.nameB} default`}
                    </span>
                  )}
                </div>
              </div>
              <span className="tabular" style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)', flexShrink: 0 }}>
                {accountMonthlyExpenses.length} {accountMonthlyExpenses.length === 1 ? 'tx' : 'txs'}
              </span>
            </div>

            <div
              style={{
                borderTop: '1px solid var(--fold-divider)',
                paddingTop: '0.75rem',
                display: 'grid',
                gridTemplateColumns: hasLimit ? '1fr 1fr' : '1fr',
                gap: '0.75rem',
                alignItems: 'center',
              }}
            >
              <div>
                <div style={{ fontSize: '0.64rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                  Spent in {monthLabel}
                </div>
                <FoldAmount
                  value={Math.round(totalSpent)}
                  sign=""
                  overridePrecision={0}
                  fontSize="1.55rem"
                  color="var(--text-primary)"
                />
              </div>

              {hasLimit && (
                <div style={{ paddingLeft: '0.75rem', borderLeft: '1px solid var(--fold-divider)' }}>
                  <div style={{ fontSize: '0.64rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                    Limit {currency}{limit.toLocaleString()}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.28rem' }}>
                    <FoldAmount
                      value={Math.round(Math.abs(limit - totalSpent))}
                      sign={limit - totalSpent < 0 ? '-' : ''}
                      overridePrecision={0}
                      fontSize="1.15rem"
                      color={isHighUtil ? 'var(--semantic-negative)' : 'var(--text-primary)'}
                    />
                    <span style={{ fontSize: '0.68rem', fontWeight: 600, color: isHighUtil ? 'var(--semantic-negative)' : 'var(--text-muted)' }}>
                      {limit - totalSpent < 0 ? 'over' : 'left'}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {hasLimit && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.66rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                  <span>Monthly Utilization</span>
                  <span className="tabular" style={{ fontWeight: 700, color: isHighUtil ? 'var(--semantic-negative)' : 'var(--text-secondary)' }}>
                    {utilPct}%
                  </span>
                </div>
                <div className="progress-container" style={{ width: '100%', height: '5px' }}>
                  <div
                    className="progress-bar"
                    style={{
                      width: `${utilPct}%`,
                      background: isHighUtil ? 'var(--semantic-negative)' : 'var(--fold-navy-btn)',
                    }}
                  />
                </div>
              </div>
            )}

            {reward && effectiveCfg && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingTop: '0.6rem',
                  borderTop: '1px solid var(--fold-divider)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.38rem' }}>
                  <Sparkles size={13} style={{ color: 'var(--accent)' }} />
                  <span style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                    {effectiveCfg.unitName} Earned
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.3rem' }}>
                  <span className="tabular" style={{ fontSize: '0.86rem', fontWeight: 800, color: 'var(--semantic-positive)' }}>
                    {reward.totalPoints.toLocaleString()} {effectiveCfg.unitName}
                  </span>
                  {effectiveCfg.pointValueInInr !== 1 && reward.totalValueInInr > 0 && (
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                      (~{currency}{reward.totalValueInInr.toLocaleString()})
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Category Breakdown */}
        {categoryData.length > 0 && (
          <div style={{ marginBottom: '0.85rem' }}>
            <FoldWidget
              icon={<PieChart size={15} />}
              title="Spend by Category"
              bodyStyle={{ padding: '0.9rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}
            >
              <CategorySegmentedBar data={categoryData} totalAmount={totalSpent} cSign={currency} />
              <div className="fold-hairline" />
              <CategoryProgressList
                data={categoryData}
                cSign={currency}
                onItemClick={(item) => item.id && setDrillCategoryId(item.id)}
              />
            </FoldWidget>
          </div>
        )}

        {/* Transactions on Account */}
        <div style={{ marginBottom: '0.9rem' }}>
          <FoldWidget
            icon={<Receipt size={15} />}
            title="Transactions"
            rightAction={
              <span className="fold-tag-pill tabular" style={{ background: 'var(--bg-card)' }}>
                {accountMonthlyExpenses.length}
              </span>
            }
          >
            {accountMonthlyExpenses.length === 0 ? (
              <div style={{ padding: '1.5rem 1rem', textAlign: 'center', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                No expenses recorded on this account in {monthLabel}.
              </div>
            ) : (
              <div style={{ padding: '0.1rem 0.95rem', overflow: 'hidden' }}>
                {accountMonthlyExpenses.map((exp, idx) => {
                  const cat = categories.find((c) => c.id === exp.category);
                  const resolvedIcon = resolveItemIcon(exp, cat?.icon || '💳');
                  return (
                    <div
                      key={exp.id}
                      onClick={() => {
                        triggerNativeHaptic('light');
                        setDetailExpenseId(exp.id);
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.7rem',
                        padding: '0.72rem 0',
                        borderTop: idx > 0 ? '1px solid var(--fold-divider)' : 'none',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0, flex: 1 }}>
                        <div className="fold-icon-squircle" style={{ width: '34px', height: '34px' }}>
                          <CategoryIcon icon={resolvedIcon} size={isBrandIconKey(resolvedIcon) ? 19 : 15} color="var(--text-primary)" />
                        </div>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {exp.title}
                          </div>
                          <div style={{ fontSize: '0.69rem', color: 'var(--text-muted)', fontWeight: 500, marginTop: '0.08rem' }}>
                            {formatDate(exp.date)} · {cat?.name || exp.category}
                            {!isSolo ? ` · ${exp.paidBy === currentUser ? 'You' : (exp.paidBy === 'A' ? household.nameA : household.nameB)}` : ''}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', flexShrink: 0 }}>
                        <FoldAmount value={exp.amount} sign="-" fontSize="0.92rem" color="var(--text-primary)" />
                        <ChevronRight size={13} style={{ color: 'var(--text-muted)' }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </FoldWidget>
        </div>

        {/* Sticky Thumb-Zone Actions */}
        <div className="fold-sheet-sticky-footer">
          <button
            type="button"
            className="fold-pill-navy"
            style={{ flex: 1, justifyContent: 'center', padding: '0.72rem 1rem', fontSize: '0.8rem' }}
            onClick={() => {
              onClose();
              onLogExpense(account);
            }}
          >
            <Plus size={14} />
            <span>Log Expense</span>
          </button>

          <button
            type="button"
            className="fold-pill-slate"
            style={{ justifyContent: 'center', padding: '0.72rem 1rem', fontSize: '0.8rem' }}
            onClick={() => {
              onClose();
              onEditAccount(account);
            }}
          >
            <Edit2 size={14} />
            <span>Edit</span>
          </button>
        </div>
      </div>

      {/* Inline Drill-Down into Single Transaction */}
      <TransactionDetailSheet
        expense={detailExpense}
        onClose={() => setDetailExpenseId(null)}
        hasPrev={detailIdx > 0}
        hasNext={detailIdx >= 0 && detailIdx < accountMonthlyExpenses.length - 1}
        onPrev={() => detailIdx > 0 && setDetailExpenseId(accountMonthlyExpenses[detailIdx - 1].id)}
        onNext={() =>
          detailIdx >= 0 &&
          detailIdx < accountMonthlyExpenses.length - 1 &&
          setDetailExpenseId(accountMonthlyExpenses[detailIdx + 1].id)
        }
        onEditExpense={(id) => {
          setDetailExpenseId(null);
          onClose();
          onEditExpense(id);
        }}
        onPreviewReceipt={(url, title) => {
          setPreviewReceiptUrl(url);
          setPreviewReceiptTitle(title);
        }}
      />

      <ReceiptPreviewModal
        imageUrl={previewReceiptUrl}
        onClose={() => setPreviewReceiptUrl(null)}
        title={previewReceiptTitle}
      />

      <CategoryDetailSheet
        categoryId={drillCategoryId}
        expenses={accountMonthlyExpenses}
        titleSuffix={monthLabel}
        onClose={() => setDrillCategoryId(null)}
        onEditExpense={(id) => {
          setDrillCategoryId(null);
          onClose();
          onEditExpense(id);
        }}
      />
    </>
  );

  return portalTarget ? createPortal(content, portalTarget) : content;
};
