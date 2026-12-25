import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  Clock,
  Edit2,
  FileText,
  Info,
  PieChart,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { CategoryIcon, resolveItemIcon, isBrandIconKey, resolveAccountIcon, useApp } from '../context/AppContext';
import { calculateMonthlyAccountRewards, resolveRewardConfig } from '../utils/cardRewardEngine';
import { resolveCardNetwork } from '../utils/cardRewardPresets';
import { getRootCategoryId } from '../utils/categoryHelpers';
import { triggerNativeHaptic, isHapticEnabled } from '../utils/nativeHaptics';
import { useSwipeToDismiss } from '../utils/useSwipeToDismiss';
import type { Account, CardStatement, Expense } from '../types';
import { CategoryProgressList } from './CategoryProgressList';
import { CategorySegmentedBar } from './CategorySegmentedBar';
import { CategoryDetailSheet } from './CategoryDetailSheet';
import { FoldAmount } from './FoldAmount';
import { FoldWidget } from './FoldWidget';
import { CardNetworkLogo } from './CardNetworkLogo';
import { ReceiptPreviewModal } from './ReceiptPreviewModal';
import { StatementPdfModal } from './StatementPdfModal';
import { StatementTimelineSheet } from './StatementTimelineSheet';
import { TransactionDetailSheet } from './TransactionDetailSheet';

export interface AccountDetailSheetProps {
  account: Account | null;
  month: string;
  onChangeMonth: (month: string) => void;
  availableMonths: string[];
  onClose: () => void;
  onEditAccount: (account: Account) => void;
  onLogExpense: (account: Account) => void;
  onEditExpense: (expenseId: string) => void;
  portalTarget: Element | null;
}

/**
 * Fold-style dedicated full-page Account/Card view with a docked bottom
 * Search & Transactions drawer supporting cycle switching and search.
 */
export const AccountDetailSheet: React.FC<AccountDetailSheetProps> = ({
  account,
  month,
  onChangeMonth: _onChangeMonth,
  availableMonths,
  onClose,
  onEditAccount,
  onLogExpense,
  onEditExpense,
  portalTarget,
}) => {
  const {
    household,
    expenses,
    categories,
    cardStatements,
    markStatementPaid,
    accountsWarningThreshold,
    formatDate,
  } = useApp();

  const hapticsEnabled = isHapticEnabled();
  const [detailExpenseId, setDetailExpenseId] = useState<string | null>(null);
  const [drillCategoryId, setDrillCategoryId] = useState<string | null>(null);
  const [showStatementTimeline, setShowStatementTimeline] = useState(false);
  const [showLimitInfoSheet, setShowLimitInfoSheet] = useState(false);
  const [viewingStatement, setViewingStatement] = useState<CardStatement | null>(null);
  const [previewReceiptUrl, setPreviewReceiptUrl] = useState<string | null>(null);
  const [previewReceiptTitle, setPreviewReceiptTitle] = useState<string>('');

  // Docked Transactions Drawer states
  const [showTxDrawer, setShowTxDrawer] = useState(false);
  const [trayPullY, setTrayPullY] = useState(0);
  const trayTouchStartYRef = useRef<number | null>(null);
  const trayTriggeredRef = useRef(false);
  const [txSearch, setTxSearch] = useState('');
  const [drawerCycle, setDrawerCycle] = useState<string>('current'); // 'current' | 'all' | YYYY-MM
  const drawerSwipe = useSwipeToDismiss({ isOpen: showTxDrawer, onClose: () => setShowTxDrawer(false) });
  const limitInfoSwipe = useSwipeToDismiss({ isOpen: showLimitInfoSheet, onClose: () => setShowLimitInfoSheet(false) });

  useEffect(() => {
    setShowTxDrawer(false);
    setShowLimitInfoSheet(false);
    setTxSearch('');
    setDrawerCycle('current');
    setDetailExpenseId(null);
    setDrillCategoryId(null);
  }, [account?.id]);

  const currency = household.currency || '₹';

  const accountAllExpenses = useMemo(
    () =>
      account
        ? expenses
            .filter((e) => e.accountId === account.id && !e.isSettlement)
            .sort((a, b) => {
              const d = (b.date || '').localeCompare(a.date || '');
              if (d !== 0) return d;
              return (b.createdAt || '').localeCompare(a.createdAt || '');
            })
        : [],
    [expenses, account]
  );

  const accountMonthlyExpenses = useMemo(
    () => accountAllExpenses.filter((e) => e.date && e.date.startsWith(month)),
    [accountAllExpenses, month]
  );

  if (!account) return null;

  const totalSpent = accountMonthlyExpenses.reduce((sum, e) => sum + e.amount, 0);
  const limit = account.limit || 0;
  const hasLimit = limit > 0;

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

  const accountStmts = cardStatements
    .filter((s) => s.accountId === account.id)
    .sort((a, b) => b.statementMonth.localeCompare(a.statementMonth));
  const latestStmt = accountStmts[0] || null;

  // Billed vs Unbilled calculation (for Fold-style Outstanding & Limit Info sheet)
  const billedDue = latestStmt && latestStmt.status !== 'paid' ? Math.max(0, latestStmt.totalDue - latestStmt.paidAmount) : 0;
  const unbilledSpent = latestStmt?.statementDate
    ? accountAllExpenses
        .filter((e) => (e.date || '') > latestStmt.statementDate!)
        .reduce((sum, e) => sum + e.amount, 0)
    : totalSpent;
  const outstandingAmount = billedDue > 0 ? billedDue + unbilledSpent : totalSpent;
  const effectiveUtilPct = hasLimit ? Math.min(Math.round((outstandingAmount / limit) * 10000) / 100, 100) : 0;
  const effectiveIsHighUtil = hasLimit && effectiveUtilPct >= accountsWarningThreshold;

  const formatShortMonth = (ym: string) => {
    const [y, m] = ym.split('-');
    return new Date(parseInt(y, 10), parseInt(m, 10) - 1, 1).toLocaleDateString('en-US', {
      month: 'short',
      year: 'numeric',
    });
  };
  const formatLongMonth = (ym: string) => {
    const [y, m] = ym.split('-');
    return new Date(parseInt(y, 10), parseInt(m, 10) - 1, 1).toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });
  };
  const monthLabel = formatShortMonth(month);

  const resolvedAccIcon = resolveAccountIcon(account, '💳');

  // Drawer filtered transactions
  const effectiveDrawerMonth = drawerCycle === 'current' ? month : drawerCycle;
  const drawerQuery = txSearch.trim().toLowerCase();
  const drawerExpenses = accountAllExpenses.filter((exp) => {
    if (effectiveDrawerMonth !== 'all' && !(exp.date || '').startsWith(effectiveDrawerMonth)) {
      return false;
    }
    if (drawerQuery) {
      const catName = (categories.find((c) => c.id === exp.category)?.name || '').toLowerCase();
      const hay = `${exp.title || ''} ${exp.notes || ''} ${catName}`.toLowerCase();
      if (!hay.includes(drawerQuery)) return false;
    }
    return true;
  });

  const detailIdx = detailExpenseId
    ? drawerExpenses.findIndex((e) => e.id === detailExpenseId)
    : -1;
  const detailExpense: Expense | null = detailIdx >= 0 ? drawerExpenses[detailIdx] : null;

  const content = (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 110,
        background: 'var(--bg-app)',
        display: 'flex',
        flexDirection: 'column',
        fontFamily: 'var(--font-sans)',
      }}
      className="animate-fade-in"
    >
      {/* Dedicated Top App Bar */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '72px 1fr 72px',
          alignItems: 'center',
          padding: 'calc(0.65rem + env(safe-area-inset-top, 0px)) 0.9rem 0.65rem 0.9rem',
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
          <button
            type="button"
            onClick={() => {
              triggerNativeHaptic('light', hapticsEnabled);
              onClose();
            }}
            aria-label="Back to accounts"
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '9999px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              color: 'var(--text-primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <ChevronLeft size={18} />
          </button>
        </div>

        <h2
          style={{
            margin: 0,
            textAlign: 'center',
            fontSize: '1.05rem',
            fontWeight: 700,
            fontFamily: 'var(--font-title)',
            color: 'var(--text-primary)',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {account.name}
        </h2>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.4rem' }}>
          {account.type === 'credit' && (
            <button
              type="button"
              onClick={() => {
                triggerNativeHaptic('light', hapticsEnabled);
                setShowStatementTimeline(true);
              }}
              aria-label="Statement Timeline"
              title="Statement Timeline"
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '9999px',
                background: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                color: 'var(--accent)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <Clock size={16} />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              triggerNativeHaptic('light', hapticsEnabled);
              onEditAccount(account);
            }}
            aria-label="Edit account"
            title="Edit account"
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '9999px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              color: 'var(--text-primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <Edit2 size={14} />
          </button>
        </div>
      </div>

      {/* Scrollable Main Content */}
      <div
        className="no-scrollbar"
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          WebkitOverflowScrolling: 'touch',
          padding: '0.35rem 1rem calc(7.5rem + env(safe-area-inset-bottom, 0px)) 1rem',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
        {/* Fold-Style Hero Card */}
        <div className="fold-inner-card" style={{ padding: '0.85rem', display: 'flex', flexDirection: 'column', gap: '0.78rem' }}>
          {/* Inner Credit Card Visual */}
          <div
            style={{
              borderRadius: '16px',
              border: '1px solid var(--border-color)',
              background: 'var(--bg-well)',
              padding: '0.95rem 1rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.15rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.6rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <CategoryIcon icon={resolvedAccIcon} size={isBrandIconKey(resolvedAccIcon) ? 20 : 17} color="var(--text-primary)" />
                {account.type === 'credit' ? (
                  <CardNetworkLogo network={resolveCardNetwork(account)} height={16} />
                ) : (
                  <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)', letterSpacing: '0.02em' }}>
                    {account.type.toUpperCase()}
                  </span>
                )}
              </div>
              {account.last4 && (
                <span className="tabular" style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                  **{account.last4}
                </span>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: '0.75rem' }}>
              <div>
                <FoldAmount value={Math.round(outstandingAmount)} sign="" overridePrecision={0} fontSize="2.05rem" />
                <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)', marginTop: '0.12rem' }}>
                  {account.type === 'credit' ? 'Outstanding' : `Spent in ${monthLabel}`}
                </div>
              </div>
              <svg
                width="34"
                height="24"
                viewBox="0 0 34 24"
                fill="none"
                aria-hidden="true"
                style={{ color: 'var(--text-muted)', opacity: 0.45, flexShrink: 0 }}
              >
                <rect x="1" y="1" width="32" height="22" rx="4" stroke="currentColor" strokeWidth="1.25" />
                <rect x="11" y="6.5" width="12" height="11" rx="2" stroke="currentColor" strokeWidth="1.15" />
                <line x1="1" y1="9" x2="11" y2="9" stroke="currentColor" strokeWidth="1.15" />
                <line x1="1" y1="15" x2="11" y2="15" stroke="currentColor" strokeWidth="1.15" />
                <line x1="23" y1="9" x2="33" y2="9" stroke="currentColor" strokeWidth="1.15" />
                <line x1="23" y1="15" x2="33" y2="15" stroke="currentColor" strokeWidth="1.15" />
                <line x1="17" y1="1" x2="17" y2="6.5" stroke="currentColor" strokeWidth="1.15" />
                <line x1="17" y1="17.5" x2="17" y2="23" stroke="currentColor" strokeWidth="1.15" />
              </svg>
            </div>
          </div>

          {/* % Utilised + (i) Button */}
          {hasLimit && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 0.25rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', fontWeight: 600, color: effectiveIsHighUtil ? 'var(--semantic-negative)' : 'var(--text-secondary)' }}>
                <span className="tabular" style={{ fontWeight: 700 }}>{effectiveUtilPct}%</span>
                <span>utilised</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  triggerNativeHaptic('light', hapticsEnabled);
                  setShowLimitInfoSheet(true);
                }}
                aria-label="Utilization and limit details"
                style={{
                  background: 'none',
                  border: 'none',
                  padding: '0.15rem',
                  color: 'var(--accent)',
                  display: 'flex',
                  alignItems: 'center',
                  cursor: 'pointer',
                }}
              >
                <Info size={17} />
              </button>
            </div>
          )}

          {/* Rewards Earned (always shows actual statement-credited rewards when statement exists, even if 0) */}
          {(Boolean(latestStmt) || (reward && effectiveCfg)) && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0.55rem 0.25rem 0 0.25rem',
                borderTop: '1px solid var(--fold-divider)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <Sparkles size={13} style={{ color: 'var(--accent)' }} />
                <span style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                  {latestStmt
                    ? `${latestStmt.rewardsUnit || effectiveCfg?.unitName || 'Cashback'} Credited (${formatShortMonth(latestStmt.statementMonth)})`
                    : `${effectiveCfg?.unitName} Earned (${monthLabel})`}
                </span>
              </div>
              {latestStmt ? (
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.3rem' }}>
                  <span
                    className="tabular"
                    style={{
                      fontSize: '0.86rem',
                      fontWeight: 800,
                      color: (latestStmt.rewardsCredited || 0) > 0 ? 'var(--semantic-positive)' : 'var(--text-muted)',
                    }}
                  >
                    {(!latestStmt.rewardsUnit && (!effectiveCfg || effectiveCfg.unitName === 'Cashback')) ||
                    latestStmt.rewardsUnit === 'Cashback'
                      ? `${currency}${(latestStmt.rewardsCredited || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
                      : `${(latestStmt.rewardsCredited || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })} ${latestStmt.rewardsUnit || effectiveCfg?.unitName || 'Points'}`}
                  </span>
                  {reward && reward.totalPoints > 0 && (
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                      (Est. {reward.totalPoints.toLocaleString()})
                    </span>
                  )}
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.3rem' }}>
                  <span className="tabular" style={{ fontSize: '0.86rem', fontWeight: 800, color: 'var(--semantic-positive)' }}>
                    {reward!.totalPoints.toLocaleString()} {effectiveCfg!.unitName}
                  </span>
                  {effectiveCfg!.pointValueInInr !== 1 && reward!.totalValueInInr > 0 && (
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                      (~{currency}{reward!.totalValueInInr.toLocaleString()})
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Statement Strip (Fold dashed divider + Total due / Due by + View PDF / Mark as paid) */}
          {account.type === 'credit' && latestStmt && (
            <div
              style={{
                borderTop: '1px dashed var(--border-color)',
                paddingTop: '0.8rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.75rem',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', padding: '0 0.2rem' }}>
                <div>
                  <div style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                    Total due
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.1rem' }}>
                    {latestStmt.totalDue > 0 ? (
                      <FoldAmount value={Math.round(latestStmt.totalDue)} sign="" overridePrecision={0} fontSize="1.3rem" />
                    ) : (
                      <span style={{ fontSize: '0.96rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                        Statement Ready
                      </span>
                    )}
                    {latestStmt.status === 'paid' && latestStmt.totalDue > 0 && (
                      <span
                        className="fold-tag-pill"
                        style={{
                          background: 'var(--semantic-positive-bg)',
                          color: 'var(--semantic-positive)',
                          border: '1px solid var(--semantic-positive-border)',
                          fontSize: '0.64rem',
                          fontWeight: 700,
                        }}
                      >
                        <CheckCircle2 size={10} /> Paid
                      </span>
                    )}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                    {latestStmt.dueDate ? 'Due by' : 'Statement'}
                  </div>
                  <div style={{ fontSize: '1.12rem', fontWeight: 800, color: 'var(--text-primary)', fontFamily: 'var(--font-title)', marginTop: '0.1rem' }}>
                    {latestStmt.dueDate
                      ? new Date(`${latestStmt.dueDate}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
                      : formatShortMonth(latestStmt.statementMonth)}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.55rem' }}>
                {latestStmt.pdfPath && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerNativeHaptic('light', hapticsEnabled);
                      setViewingStatement(latestStmt);
                    }}
                    className="fold-pill-navy"
                    style={{
                      flex: 1,
                      padding: '0.68rem 0.85rem',
                      borderRadius: '14px',
                      fontSize: '0.84rem',
                      fontWeight: 700,
                      justifyContent: 'center',
                      gap: '0.38rem',
                    }}
                  >
                    <FileText size={14} />
                    <span>View PDF</span>
                  </button>
                )}

                {latestStmt.status !== 'paid' && latestStmt.totalDue > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerNativeHaptic('medium', hapticsEnabled);
                      void markStatementPaid(latestStmt.id);
                    }}
                    style={{
                      flex: 1,
                      padding: '0.68rem 0.85rem',
                      borderRadius: '14px',
                      background: 'var(--bg-well)',
                      border: '1px solid var(--border-color)',
                      color: 'var(--text-primary)',
                      fontSize: '0.84rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Mark as paid
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Spend by Category */}
        {categoryData.length > 0 && (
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
        )}

        {/* Quick Log Expense Action */}
        <button
          type="button"
          onClick={() => {
            triggerNativeHaptic('light', hapticsEnabled);
            onClose();
            onLogExpense(account);
          }}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.4rem',
            padding: '0.72rem 1rem',
            borderRadius: '14px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            color: 'var(--text-primary)',
            fontSize: '0.84rem',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          <Plus size={15} />
          <span>Log expense on {account.name}</span>
        </button>
        </div>
      </div>

      {/* Docked Fold Search & Transactions Tray */}
      <div
        onClick={() => {
          triggerNativeHaptic('light', hapticsEnabled);
          setShowTxDrawer(true);
        }}
        onTouchStart={(e) => {
          if (e.touches.length !== 1) return;
          trayTouchStartYRef.current = e.touches[0].clientY;
          trayTriggeredRef.current = false;
        }}
        onTouchMove={(e) => {
          if (trayTouchStartYRef.current === null || trayTriggeredRef.current) return;
          const dy = e.touches[0].clientY - trayTouchStartYRef.current;
          if (dy < 0) {
            const pull = Math.max(-72, dy);
            setTrayPullY(pull);
            if (dy <= -36) {
              trayTriggeredRef.current = true;
              trayTouchStartYRef.current = null;
              setTrayPullY(0);
              triggerNativeHaptic('light', hapticsEnabled);
              setShowTxDrawer(true);
            }
          }
        }}
        onTouchEnd={() => {
          if (!trayTriggeredRef.current && trayPullY <= -20) {
            triggerNativeHaptic('light', hapticsEnabled);
            setShowTxDrawer(true);
          }
          trayTouchStartYRef.current = null;
          trayTriggeredRef.current = false;
          setTrayPullY(0);
        }}
        onTouchCancel={() => {
          trayTouchStartYRef.current = null;
          trayTriggeredRef.current = false;
          setTrayPullY(0);
        }}
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          background: 'var(--bg-card)',
          borderTop: '1px solid var(--border-color)',
          borderTopLeftRadius: '22px',
          borderTopRightRadius: '22px',
          padding: '0.55rem 1rem calc(0.85rem + env(safe-area-inset-bottom, 0px)) 1rem',
          boxShadow: '0 -8px 28px rgba(0, 0, 0, 0.28)',
          cursor: 'pointer',
          touchAction: 'none',
          transform: trayPullY < 0 ? `translateY(${trayPullY}px)` : undefined,
          transition: trayPullY === 0 ? 'transform 0.2s ease' : 'none',
        }}
      >
        <div
          style={{
            width: '36px',
            height: '4px',
            borderRadius: '999px',
            background: 'var(--border-color)',
            margin: '0 auto 0.55rem auto',
          }}
        />
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.6rem',
            padding: '0.65rem 0.9rem',
            borderRadius: '14px',
            background: 'var(--bg-well)',
            border: '1px solid var(--border-color)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', color: 'var(--text-muted)' }}>
            <Search size={16} />
            <span style={{ fontSize: '0.86rem', fontWeight: 500 }}>Search transactions</span>
          </div>
          <span className="fold-tag-pill tabular" style={{ background: 'var(--bg-card)', fontSize: '0.72rem', fontWeight: 700 }}>
            {accountMonthlyExpenses.length} txs
          </span>
        </div>
      </div>

      {/* Expanded Transactions Bottom-Up Drawer (Cycle Switcher + Search) */}
      {showTxDrawer && (
        <>
          <div
            className="bottom-sheet-backdrop show"
            onClick={() => setShowTxDrawer(false)}
            style={{ zIndex: 114 }}
          />
          <div
            className="bottom-sheet-panel show"
            onClick={(e) => e.stopPropagation()}
            style={{
              zIndex: 115,
              height: '88dvh',
              maxHeight: '92dvh',
              padding: '0.75rem 1rem 1.4rem 1rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.78rem',
              ...drawerSwipe.dragStyle,
            }}
          >
            <div className="bottom-sheet-grab" {...drawerSwipe.dragHandlers} />

            {/* Drawer Header */}
            <div className="fold-sheet-header">
              <button
                type="button"
                onClick={() => {
                  triggerNativeHaptic('light', hapticsEnabled);
                  setShowTxDrawer(false);
                }}
                className="fold-circle-close-btn"
                aria-label="Collapse transactions"
              >
                <ChevronDown size={17} />
              </button>
              <div className="fold-sheet-title-wrap">
                <h3 className="fold-sheet-title">{account.name}</h3>
              </div>
              {account.type === 'credit' ? (
                <button
                  type="button"
                  onClick={() => {
                    triggerNativeHaptic('light', hapticsEnabled);
                    setShowStatementTimeline(true);
                  }}
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '9999px',
                    background: 'var(--bg-well)',
                    border: '1px solid var(--border-color)',
                    color: 'var(--accent)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                  aria-label="Statement Timeline"
                >
                  <Clock size={15} />
                </button>
              ) : (
                <span style={{ width: '36px' }} />
              )}
            </div>

            {/* Search Input */}
            <div className="fold-search-box">
              <Search size={15} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
              <input
                type="text"
                placeholder="Search transactions"
                value={txSearch}
                onChange={(e) => setTxSearch(e.target.value)}
                style={{
                  background: 'none',
                  border: 'none',
                  outline: 'none',
                  color: 'var(--text-primary)',
                  fontSize: '0.88rem',
                  width: '100%',
                  fontFamily: 'var(--font-sans)',
                }}
              />
              {txSearch && (
                <button
                  type="button"
                  onClick={() => setTxSearch('')}
                  style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 0, display: 'flex' }}
                >
                  <X size={15} />
                </button>
              )}
            </div>

            {/* Cycle Switcher + Quick Actions */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <div
                style={{
                  position: 'relative',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.32rem',
                  padding: '0.38rem 0.78rem',
                  borderRadius: '9999px',
                  background: 'var(--accent-light)',
                  border: '1px solid var(--accent)',
                  color: 'var(--accent)',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                }}
              >
                <span>
                  {drawerCycle === 'current'
                    ? 'Current cycle'
                    : drawerCycle === 'all'
                      ? 'All cycles'
                      : formatShortMonth(drawerCycle)}
                </span>
                <ChevronDown size={13} />
                <select
                  value={drawerCycle}
                  onChange={(e) => {
                    triggerNativeHaptic('light', hapticsEnabled);
                    setDrawerCycle(e.target.value);
                  }}
                  style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }}
                  aria-label="Select billing cycle"
                >
                  <option value="current">Current cycle ({monthLabel})</option>
                  <option value="all">All cycles</option>
                  {availableMonths.map((m) => (
                    <option key={m} value={m}>
                      {formatLongMonth(m)}
                    </option>
                  ))}
                </select>
              </div>

              {account.type === 'credit' && latestStmt && latestStmt.status !== 'paid' && latestStmt.totalDue > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    triggerNativeHaptic('medium', hapticsEnabled);
                    void markStatementPaid(latestStmt.id);
                  }}
                  style={{
                    padding: '0.38rem 0.78rem',
                    borderRadius: '9999px',
                    background: 'var(--bg-well)',
                    border: '1px solid var(--border-color)',
                    color: 'var(--text-primary)',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Mark paid
                </button>
              )}
            </div>

            {/* Section Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>
              <span>
                {effectiveDrawerMonth === 'all' ? 'All Cycles' : formatLongMonth(effectiveDrawerMonth)}
              </span>
              <span className="tabular">
                {drawerExpenses.length} {drawerExpenses.length === 1 ? 'transaction' : 'transactions'}
              </span>
            </div>

            {/* Transaction Rows */}
            <div className="no-scrollbar" style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.6rem', paddingBottom: '0.5rem' }}>
              {drawerExpenses.length === 0 ? (
                <div className="fold-inner-card" style={{ padding: '2rem 1rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                  No transactions match this cycle or search.
                </div>
              ) : (
                drawerExpenses.map((exp) => {
                  const cat = categories.find((c) => c.id === exp.category);
                  const resolvedIcon = resolveItemIcon(exp, cat?.icon || '💳');
                  return (
                    <div
                      key={exp.id}
                      onClick={() => {
                        triggerNativeHaptic('light', hapticsEnabled);
                        setDetailExpenseId(exp.id);
                      }}
                      className="fold-inner-card clickable"
                      style={{
                        padding: '0.82rem 0.95rem',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.45rem',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.6rem' }}>
                        <span style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {exp.title || 'Expense'}
                        </span>
                        <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 500, flexShrink: 0 }}>
                          {formatDate(exp.date)}
                        </span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.6rem' }}>
                        <FoldAmount value={exp.amount} sign="-" overridePrecision={0} fontSize="1.08rem" />
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                          {cat && (
                            <span
                              className="fold-tag-pill"
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.3rem',
                                fontSize: '0.68rem',
                                fontWeight: 700,
                                textTransform: 'uppercase',
                                letterSpacing: '0.04em',
                              }}
                            >
                              <CategoryIcon icon={resolvedIcon} size={12} color="var(--text-primary)" />
                              <span>{cat.name}</span>
                            </span>
                          )}
                          <CategoryIcon icon={resolvedAccIcon} size={16} color="var(--text-secondary)" />
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </>
      )}

      <TransactionDetailSheet
        expense={detailExpense}
        prevExpense={detailIdx > 0 ? drawerExpenses[detailIdx - 1] : null}
        nextExpense={detailIdx >= 0 && detailIdx < drawerExpenses.length - 1 ? drawerExpenses[detailIdx + 1] : null}
        onClose={() => setDetailExpenseId(null)}
        hasPrev={detailIdx > 0}
        hasNext={detailIdx >= 0 && detailIdx < drawerExpenses.length - 1}
        onPrev={() => detailIdx > 0 && setDetailExpenseId(drawerExpenses[detailIdx - 1].id)}
        onNext={() =>
          detailIdx >= 0 &&
          detailIdx < drawerExpenses.length - 1 &&
          setDetailExpenseId(drawerExpenses[detailIdx + 1].id)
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

      {/* Fold Utilization & Limit Breakdown Sheet (opened via ⓘ) */}
      {showLimitInfoSheet && hasLimit && (
        <>
          <div
            className="bottom-sheet-backdrop show"
            onClick={() => setShowLimitInfoSheet(false)}
            style={{ zIndex: 118 }}
          />
          <div
            className="bottom-sheet-panel show"
            onClick={(e) => e.stopPropagation()}
            style={{
              zIndex: 119,
              padding: '0.85rem 1.15rem 1.85rem 1.15rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.95rem',
              ...limitInfoSwipe.dragStyle,
            }}
          >
            <div className="bottom-sheet-grab" {...limitInfoSwipe.dragHandlers} />

            {/* % Used / % Left Bar */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.04em', color: 'var(--text-muted)' }}>
                <span>{effectiveUtilPct}% USED</span>
                <span>{Math.max(0, Math.round((100 - effectiveUtilPct) * 10) / 10)}% LEFT</span>
              </div>
              <div
                style={{
                  height: '26px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-well)',
                  overflow: 'hidden',
                  display: 'flex',
                }}
              >
                <div
                  style={{
                    width: `${Math.max(effectiveUtilPct, effectiveUtilPct > 0 ? 1.5 : 0)}%`,
                    height: '100%',
                    background: effectiveIsHighUtil
                      ? 'var(--semantic-negative)'
                      : 'repeating-linear-gradient(135deg, var(--text-muted), var(--text-muted) 2px, transparent 2px, transparent 5px)',
                  }}
                />
              </div>
              <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.84rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                Keep credit usage below 30% for a strong credit score.
              </p>
            </div>

            {/* Breakdown Rows */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', paddingTop: '0.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.05em', color: 'var(--text-muted)' }}>
                  CARD LIMIT
                </span>
                <FoldAmount value={Math.round(limit)} sign="" overridePrecision={0} fontSize="1.35rem" />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ borderLeft: '3px solid var(--text-muted)', paddingLeft: '0.6rem' }}>
                  <div style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.04em', color: 'var(--text-primary)' }}>
                    UNBILLED
                  </div>
                  <div style={{ fontSize: '0.68rem', fontWeight: 600, color: 'var(--text-muted)', marginTop: '0.08rem' }}>
                    {latestStmt?.statementDate
                      ? `SINCE ${new Date(`${latestStmt.statementDate}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase()}`
                      : monthLabel.toUpperCase()}
                  </div>
                </div>
                <FoldAmount value={Math.round(unbilledSpent)} sign="" overridePrecision={0} fontSize="1.25rem" />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ borderLeft: '3px solid var(--accent)', paddingLeft: '0.6rem' }}>
                  <div style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.04em', color: 'var(--text-primary)' }}>
                    BILLED
                  </div>
                  <div style={{ fontSize: '0.68rem', fontWeight: 600, color: 'var(--text-muted)', marginTop: '0.08rem' }}>
                    {latestStmt?.dueDate
                      ? `DUE BY ${new Date(`${latestStmt.dueDate}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase()}`
                      : 'NO UNPAID BILL'}
                  </div>
                </div>
                <FoldAmount value={Math.round(billedDue)} sign="" overridePrecision={0} fontSize="1.25rem" />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.04em', color: 'var(--text-primary)' }}>
                    OUTSTANDING
                  </div>
                  <div style={{ fontSize: '0.68rem', fontWeight: 600, color: 'var(--text-muted)', marginTop: '0.08rem' }}>
                    BILLED + UNBILLED
                  </div>
                </div>
                <FoldAmount value={Math.round(outstandingAmount)} sign="" overridePrecision={0} fontSize="1.25rem" />
              </div>

              <div style={{ borderTop: '1px solid var(--fold-divider)', paddingTop: '0.85rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ borderLeft: '3px solid var(--semantic-positive)', paddingLeft: '0.6rem' }}>
                  <div style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.04em', color: 'var(--text-primary)' }}>
                    LEFT
                  </div>
                  <div style={{ fontSize: '0.68rem', fontWeight: 600, color: 'var(--text-muted)', marginTop: '0.08rem' }}>
                    A.K.A BALANCE
                  </div>
                </div>
                <FoldAmount value={Math.max(0, Math.round(limit - outstandingAmount))} sign="" overridePrecision={0} fontSize="1.3rem" />
              </div>
            </div>
          </div>
        </>
      )}

      <StatementTimelineSheet
        isOpen={showStatementTimeline}
        account={account}
        onClose={() => setShowStatementTimeline(false)}
      />

      <StatementPdfModal
        statement={viewingStatement}
        account={account}
        onClose={() => setViewingStatement(null)}
      />
    </div>
  );

  return portalTarget ? createPortal(content, portalTarget) : content;
};
