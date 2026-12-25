import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  CategoryIcon,
  isBrandIconKey,
  resolveAccountIcon,
  useApp,
} from '../context/AppContext';
import type { Expense } from '../types';
import {
  buildCashFlowSeries,
  buildCategoryBuckets,
  buildLabelBuckets,
  buildSubcategoryBuckets,
  createDefaultCashFlowPeriod,
  filterCashFlowContributions,
  filterCashFlowExpenses,
  formatCompactCurrency,
  formatPeriodLabel,
  getAvailableYears,
  getExpenseEffectiveAmount,
  getMonthlyIncoming,
  getMonthSpanForPeriod,
  type CashFlowBucket,
  type CashFlowPeriodFilter,
  type CashFlowScope,
  type CashFlowType,
} from '../utils/cashFlowHelpers';
import { getRootCategoryId } from '../utils/categoryHelpers';
import { isHapticEnabled, triggerNativeHaptic } from '../utils/nativeHaptics';
import { CashFlowChart } from './CashFlowChart';
import { CashFlowFilterSheet } from './CashFlowFilterSheet';
import { FoldSwitch } from './FoldSwitch';
import { TransactionDetailSheet } from './TransactionDetailSheet';

interface CashFlowPageProps {
  open: boolean;
  initialScope?: CashFlowScope;
  initialPeriod?: CashFlowPeriodFilter;
  selectedMonth?: string;
  onEditExpense?: (id: string) => void;
  onClose: () => void;
}

type DrillView =
  | { kind: 'overview' }
  | { kind: 'detail'; flow: CashFlowType }
  | {
      kind: 'entity';
      entityType: 'category' | 'subcategory' | 'label';
      entityId: string;
      parentCategoryId?: string;
      title: string;
      subtitle?: string;
    };

type CashFlowSortOption = 'amount_desc' | 'amount_asc' | 'date_desc' | 'date_asc';

const SORT_OPTIONS: { id: CashFlowSortOption; label: string; pillLabel: string }[] = [
  { id: 'amount_desc', label: 'Amount: High to low', pillLabel: 'Sort' },
  { id: 'amount_asc', label: 'Amount: Low to high', pillLabel: 'Amount ↑' },
  { id: 'date_desc', label: 'Date: Newest first', pillLabel: 'Newest' },
  { id: 'date_asc', label: 'Date: Oldest first', pillLabel: 'Oldest' },
];

const OVERVIEW_VIEW: DrillView = { kind: 'overview' };

const RingMetric: React.FC<{
  bucket: CashFlowBucket;
  currency: string;
  onClick: () => void;
  compact?: boolean;
}> = ({ bucket, currency, onClick, compact = false }) => {
  const size = compact ? 54 : 62;
  const stroke = 5;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, bucket.percentage));
  const dashOffset = circ - (pct / 100) * circ;

  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        display: 'flex',
        flexDirection: compact ? 'row' : 'column',
        alignItems: 'center',
        gap: compact ? '0.55rem' : '0.35rem',
        background: 'transparent',
        border: 'none',
        padding: compact ? '0.2rem 0.35rem' : '0.45rem 0.25rem',
        cursor: 'pointer',
        textAlign: compact ? 'left' : 'center',
        flexShrink: 0,
      }}
    >
      <div
        style={{
          position: 'relative',
          width: `${size}px`,
          height: `${size}px`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="var(--bg-card)"
            stroke="var(--bg-well)"
            strokeWidth={stroke}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="#94a3b8"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={dashOffset}
          />
        </svg>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--text-primary)',
          }}
        >
          <CategoryIcon icon={bucket.icon} size={compact ? 18 : 20} color="var(--text-primary)" />
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.08rem', minWidth: 0 }}>
        {!compact && (
          <span
            className="tabular"
            style={{ fontSize: '0.88rem', fontWeight: 800, color: 'var(--text-primary)' }}
          >
            -{formatCompactCurrency(bucket.amount, currency)}
          </span>
        )}
        <span
          style={{
            fontSize: '0.8rem',
            fontWeight: 600,
            color: compact ? 'var(--text-muted)' : 'var(--text-primary)',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            maxWidth: compact ? '84px' : '96px',
          }}
        >
          {bucket.label}
        </span>
        {compact && (
          <span
            className="tabular"
            style={{ fontSize: '0.84rem', fontWeight: 800, color: 'var(--text-primary)' }}
          >
            {formatCompactCurrency(bucket.amount, currency)}
          </span>
        )}
        {!compact && bucket.subtitle && (
          <span style={{ fontSize: '0.68rem', fontWeight: 600, color: 'var(--text-muted)' }}>
            {bucket.subtitle}
          </span>
        )}
      </div>
    </button>
  );
};

export const CashFlowPage: React.FC<CashFlowPageProps> = ({
  open,
  initialScope = 'together',
  initialPeriod,
  selectedMonth,
  onEditExpense,
  onClose,
}) => {
  const {
    expenses,
    categories,
    accounts,
    savingsGoals,
    household,
    currentUser,
  } = useApp();
  const currency = household.currency || '₹';

  const [scope, setScope] = useState<CashFlowScope>(initialScope);
  const [period, setPeriod] = useState<CashFlowPeriodFilter>(() =>
    initialPeriod || createDefaultCashFlowPeriod(selectedMonth)
  );
  const [selectedAccountIds, setSelectedAccountIds] = useState<string[]>([]);
  const [filterOpen, setFilterOpen] = useState(false);
  const [accountPickerOpen, setAccountPickerOpen] = useState(false);
  const [graphOpen, setGraphOpen] = useState(false);
  const [graphRange, setGraphRange] = useState<'monthly' | 'yearly'>('monthly');
  const [graphYear, setGraphYear] = useState<number>(() =>
    selectedMonth ? parseInt(selectedMonth.split('-')[0], 10) || new Date().getFullYear() : new Date().getFullYear()
  );
  const [graphIndex, setGraphIndex] = useState<number>(999);
  const [visibleLines, setVisibleLines] = useState({
    incoming: true,
    invested: true,
    outgoing: true,
  });
  const [mergeOutAndInv, setMergeOutAndInv] = useState(false);
  const [graphSheetExpanded, setGraphSheetExpanded] = useState(false);
  const [graphSheetDragY, setGraphSheetDragY] = useState(0);
  const [isDraggingSheet, setIsDraggingSheet] = useState(false);
  const graphSheetDragStartRef = React.useRef<{ y: number; moved: boolean } | null>(null);
  const graphSheetScrollRef = React.useRef<HTMLDivElement | null>(null);
  const graphSheetContainerRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (!graphSheetExpanded && graphSheetScrollRef.current) {
      graphSheetScrollRef.current.scrollTop = 0;
    }
  }, [graphSheetExpanded]);

  const [stack, setStack] = useState<DrillView[]>([{ kind: 'overview' }]);
  const [navDir, setNavDir] = useState<'forward' | 'back' | 'none'>('none');
  const [detailTab, setDetailTab] = useState<'categories' | 'transactions' | 'labels'>('categories');
  const [sortBy, setSortBy] = useState<CashFlowSortOption>('amount_desc');
  const [sortOpen, setSortOpen] = useState(false);
  const [entityRange, setEntityRange] = useState<'monthly' | 'yearly'>('monthly');
  const [entityYear, setEntityYear] = useState<number>(() =>
    selectedMonth ? parseInt(selectedMonth.split('-')[0], 10) || new Date().getFullYear() : new Date().getFullYear()
  );
  const [entityIndex, setEntityIndex] = useState<number>(999);
  const [selectedTx, setSelectedTx] = useState<Expense | null>(null);
  const [showExcluded, setShowExcluded] = useState(false);
  const stackScrollRef = React.useRef<HTMLDivElement | null>(null);
  const pullStartYRef = React.useRef<number | null>(null);
  const [pullOffset, setPullOffset] = useState(0);

  const currentView = stack[stack.length - 1] || OVERVIEW_VIEW;
  const viewKey =
    currentView.kind === 'overview'
      ? `ov-${stack.length}`
      : currentView.kind === 'detail'
        ? `dt-${currentView.flow}-${stack.length}`
        : `en-${currentView.entityType}-${currentView.entityId}-${stack.length}`;

  const pushView = (view: DrillView) => {
    triggerNativeHaptic('light', isHapticEnabled());
    setNavDir('forward');
    if (stackScrollRef.current) stackScrollRef.current.scrollTop = 0;
    setStack((prev) => [...prev, view]);
  };
  const popView = () => {
    triggerNativeHaptic('light', isHapticEnabled());
    setNavDir('back');
    if (stackScrollRef.current) stackScrollRef.current.scrollTop = 0;
    setStack((prev) => {
      if (prev.length <= 1) {
        onClose();
        return [{ kind: 'overview' }];
      }
      return prev.slice(0, -1);
    });
  };

  const activeAccounts = useMemo(
    () => accounts.filter((a) => a.status !== 'archived'),
    [accounts]
  );
  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const availableYears = useMemo(
    () => getAvailableYears(expenses, savingsGoals),
    [expenses, savingsGoals]
  );

  const { included: outgoingExpenses, excluded: excludedExpenses } = useMemo(
    () => filterCashFlowExpenses(expenses, period, scope, currentUser, selectedAccountIds),
    [expenses, period, scope, currentUser, selectedAccountIds]
  );

  const contributions = useMemo(
    () => filterCashFlowContributions(savingsGoals, period, scope, currentUser),
    [savingsGoals, period, scope, currentUser]
  );

  const totalOutgoing = useMemo(
    () => outgoingExpenses.reduce((sum, e) => sum + getExpenseEffectiveAmount(e, scope, currentUser, household), 0),
    [outgoingExpenses, scope, currentUser, household]
  );

  const totalInvested = useMemo(
    () => contributions.reduce((sum, c) => sum + c.amount, 0),
    [contributions]
  );

  const earliestDate = useMemo(() => {
    let min: string | undefined;
    for (const e of expenses) {
      if (!e.date) continue;
      const d = e.date.slice(0, 10);
      if (!min || d < min) min = d;
    }
    for (const g of savingsGoals) {
      for (const c of g.contributions || []) {
        if (!c.date) continue;
        const d = c.date.slice(0, 10);
        if (!min || d < min) min = d;
      }
    }
    return min;
  }, [expenses, savingsGoals]);

  const totalIncoming = useMemo(() => {
    const monthly = getMonthlyIncoming(household, scope, currentUser);
    return monthly * getMonthSpanForPeriod(period, new Date(), earliestDate);
  }, [household, scope, currentUser, period, earliestDate]);

  const categoryBuckets = useMemo(
    () => buildCategoryBuckets(outgoingExpenses, categories, scope, currentUser, household),
    [outgoingExpenses, categories, scope, currentUser, household]
  );

  const labelBuckets = useMemo(
    () => buildLabelBuckets(outgoingExpenses, scope, currentUser, household),
    [outgoingExpenses, scope, currentUser, household]
  );

  const graphPoints = useMemo(() => {
    const raw = buildCashFlowSeries({
      mode: graphRange,
      year: graphYear,
      expenses,
      savingsGoals,
      household,
      scope,
      currentUser,
      selectedAccountIds,
    });
    if (!mergeOutAndInv) return raw;
    return raw.map((pt) => ({
      ...pt,
      outgoing: pt.outgoing + pt.invested,
    }));
  }, [graphRange, graphYear, expenses, savingsGoals, household, scope, currentUser, selectedAccountIds, mergeOutAndInv]);

  const entityPredicate = useMemo(() => {
    if (currentView.kind !== 'entity') return undefined;
    if (currentView.entityType === 'category') {
      return (e: Expense) =>
        (e.category ? getRootCategoryId(e.category, categories) : '__untagged__') ===
        currentView.entityId;
    }
    if (currentView.entityType === 'subcategory') {
      return (e: Expense) => (e.category || '') === currentView.entityId;
    }
    return (e: Expense) => {
      const tags = (e.tags || []).map((t) => t.trim()).filter(Boolean);
      if (currentView.entityId === '__untagged__') return tags.length === 0;
      return tags.includes(currentView.entityId);
    };
  }, [currentView, categories]);

  const entitySeries = useMemo(() => {
    if (currentView.kind !== 'entity') return [];
    return buildCashFlowSeries({
      mode: entityRange,
      year: entityYear,
      expenses,
      savingsGoals,
      household,
      scope,
      currentUser,
      selectedAccountIds,
      predicate: entityPredicate,
    });
  }, [
    currentView,
    entityRange,
    entityYear,
    expenses,
    savingsGoals,
    household,
    scope,
    currentUser,
    selectedAccountIds,
    entityPredicate,
  ]);

  const safeGraphIdx = Math.max(0, Math.min(graphPoints.length - 1, graphIndex));
  const activeGraphPoint = graphPoints[safeGraphIdx];

  const safeEntityIdx = Math.max(0, Math.min(entitySeries.length - 1, entityIndex));
  const activeEntityPoint = entitySeries[safeEntityIdx];

  const entityTransactions = useMemo(() => {
    if (currentView.kind !== 'entity' || !entityPredicate) return [];
    const key = activeEntityPoint?.key || '';
    return expenses
      .filter((e) => {
        if (!e.date || e.isSettlement) return false;
        if (key && !e.date.startsWith(key)) return false;
        if (selectedAccountIds.length > 0 && (!e.accountId || !selectedAccountIds.includes(e.accountId))) {
          return false;
        }
        if (scope === 'together' && (e.visibility === 'private' || e.ownership !== 'ours')) return false;
        if (scope === 'personal' && e.ownership !== 'ours' && e.paidBy !== currentUser) return false;
        return entityPredicate(e);
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [currentView, entityPredicate, activeEntityPoint, expenses, selectedAccountIds, scope, currentUser]);

  const entitySubcategoryRings = useMemo(() => {
    if (currentView.kind !== 'entity' || currentView.entityType !== 'category') return [];
    return buildSubcategoryBuckets(
      entityTransactions,
      categories,
      currentView.entityId,
      scope,
      currentUser,
      household
    );
  }, [currentView, entityTransactions, categories, scope, currentUser, household]);

  const groupTransactionsByDate = (txs: Expense[], dir: 'asc' | 'desc' = 'desc') => {
    const map = new Map<string, Expense[]>();
    for (const tx of txs) {
      const k = (tx.date || '').slice(0, 10);
      const list = map.get(k) || [];
      list.push(tx);
      map.set(k, list);
    }
    return Array.from(map.entries()).sort((a, b) =>
      dir === 'asc' ? a[0].localeCompare(b[0]) : b[0].localeCompare(a[0])
    );
  };

  const renderTxRow = (tx: Expense) => {
    const cat = categoryMap.get(tx.category);
    const acc = tx.accountId ? accountMap.get(tx.accountId) : undefined;
    const accIcon = acc ? resolveAccountIcon(acc) : null;
    const amt = getExpenseEffectiveAmount(tx, scope, currentUser, household);
    return (
      <button
        key={tx.id}
        type="button"
        onClick={() => setSelectedTx(tx)}
        style={{
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.45rem',
          padding: '0.85rem 0.95rem',
          borderRadius: '18px',
          border: '1px solid var(--border-color)',
          background: 'var(--bg-card)',
          textAlign: 'left',
          cursor: 'pointer',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
          <span
            style={{
              fontSize: '0.84rem',
              fontWeight: 600,
              color: 'var(--text-muted)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {tx.title}
          </span>
          <span style={{ fontSize: '0.76rem', fontWeight: 500, color: 'var(--text-muted)', flexShrink: 0 }}>
            {new Date(`${tx.date.slice(0, 10)}T00:00:00`).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
            })}
          </span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
          <span className="tabular" style={{ fontSize: '1.08rem', fontWeight: 800, color: 'var(--text-primary)' }}>
            -{formatCompactCurrency(amt, currency)}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            {cat && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  padding: '0.28rem 0.55rem',
                  borderRadius: '8px',
                  background: 'var(--bg-well)',
                  fontSize: '0.68rem',
                  fontWeight: 800,
                  color: 'var(--text-primary)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.03em',
                }}
              >
                <CategoryIcon icon={cat.icon} size={12} color="var(--text-primary)" />
                {cat.name}
              </span>
            )}
            {accIcon && (
              <span
                style={{
                  width: '28px',
                  height: '20px',
                  borderRadius: '5px',
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-well)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <CategoryIcon icon={accIcon} size={isBrandIconKey(accIcon) ? 14 : 12} color="var(--text-primary)" />
              </span>
            )}
          </div>
        </div>
      </button>
    );
  };

  const renderAmount = (amount: number, prefix: string, fontSize: string, fontWeight: number, color: string) => {
    const abs = Math.abs(Math.round(amount));
    return (
      <span className="tabular" style={{ fontSize, fontWeight, color, letterSpacing: '-0.02em', lineHeight: 1.1, display: 'inline-flex', alignItems: 'flex-start' }}>
        {prefix && (
          <span style={{ fontSize: '0.68em', fontWeight: Math.max(400, fontWeight - 200), marginRight: '0.08em', opacity: 0.72, transform: 'translateY(0.18em)' }}>
            {prefix}
          </span>
        )}
        <span style={{ fontSize: '0.58em', fontWeight: Math.max(500, fontWeight - 100), marginRight: '0.06em', opacity: 0.78, transform: 'translateY(0.12em)' }}>
          {currency}
        </span>
        <span>{abs.toLocaleString('en-IN')}</span>
      </span>
    );
  };

  const renderFilterPills = () => {
    const shownAccounts =
      selectedAccountIds.length > 0
        ? activeAccounts.filter((a) => selectedAccountIds.includes(a.id))
        : activeAccounts;
    const prioritized = [...shownAccounts].sort((a, b) => {
      const aBrand = isBrandIconKey(resolveAccountIcon(a)) ? 1 : 0;
      const bBrand = isBrandIconKey(resolveAccountIcon(b)) ? 1 : 0;
      return bBrand - aBrand;
    });
    const preview = prioritized.slice(0, 2);
    const extraCount = Math.max(0, shownAccounts.length - preview.length);

    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.28rem',
            padding: '4px',
            borderRadius: '999px',
            background: 'var(--bg-card)',
            boxShadow: '0 2px 12px rgba(15, 23, 42, 0.055)',
          }}
        >
          <button
            type="button"
            onClick={() => setFilterOpen(true)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0.38rem 0.72rem',
              borderRadius: '999px',
              border: 'none',
              background: 'var(--bg-well)',
              color: 'var(--text-primary)',
              fontSize: '0.8rem',
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            <Calendar size={13} />
            {formatPeriodLabel(period)}
          </button>

          <button
            type="button"
            onClick={() => setAccountPickerOpen(true)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.28rem',
              padding: '0.34rem 0.65rem',
              borderRadius: '999px',
              border: 'none',
              background: 'var(--bg-well)',
              color: 'var(--text-primary)',
              fontSize: '0.78rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {preview.map((acc) => {
              const icon = resolveAccountIcon(acc);
              return (
                <CategoryIcon
                  key={acc.id}
                  icon={icon}
                  size={isBrandIconKey(icon) ? 15 : 13}
                  color="var(--text-primary)"
                />
              );
            })}
            {extraCount > 0 && <span>+{extraCount}</span>}
            {shownAccounts.length === 0 && <span>All</span>}
          </button>
        </div>

        {/* Scope Toggle: Together | Personal */}
        <div
          style={{
            display: 'inline-flex',
            padding: '0.18rem',
            borderRadius: '999px',
            background: 'var(--bg-well)',
            border: '1px solid var(--border-color)',
          }}
        >
          {(['together', 'personal'] as const).map((s) => {
            const active = scope === s;
            return (
              <button
                key={s}
                type="button"
                onClick={() => {
                  triggerNativeHaptic('light', isHapticEnabled());
                  setScope(s);
                }}
                style={{
                  border: 'none',
                  borderRadius: '999px',
                  padding: '0.28rem 0.62rem',
                  background: active ? 'var(--bg-card)' : 'transparent',
                  color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  textTransform: 'capitalize',
                }}
              >
                {s}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  if (!open) return null;

  const isDateSort = sortBy === 'date_desc' || sortBy === 'date_asc';
  const displayedOutgoingList = [...outgoingExpenses].sort((a, b) => {
    if (sortBy === 'amount_desc') {
      return (
        getExpenseEffectiveAmount(b, scope, currentUser, household) -
        getExpenseEffectiveAmount(a, scope, currentUser, household)
      );
    }
    if (sortBy === 'amount_asc') {
      return (
        getExpenseEffectiveAmount(a, scope, currentUser, household) -
        getExpenseEffectiveAmount(b, scope, currentUser, household)
      );
    }
    if (sortBy === 'date_asc') {
      return (a.date || '').localeCompare(b.date || '');
    }
    return (b.date || '').localeCompare(a.date || '');
  });

  const categoryDateBounds = (() => {
    const map = new Map<string, { min: string; max: string }>();
    for (const e of outgoingExpenses) {
      const rootId = getRootCategoryId(e.category, categories);
      const d = (e.date || '').slice(0, 10);
      if (!d) continue;
      const cur = map.get(rootId);
      if (!cur) {
        map.set(rootId, { min: d, max: d });
      } else {
        if (d < cur.min) cur.min = d;
        if (d > cur.max) cur.max = d;
      }
    }
    return map;
  })();

  const displayedBuckets = [...categoryBuckets].sort((a, b) => {
    if (sortBy === 'amount_asc') return a.amount - b.amount;
    if (sortBy === 'date_desc') {
      const da = categoryDateBounds.get(a.id)?.max || '';
      const db = categoryDateBounds.get(b.id)?.max || '';
      return db.localeCompare(da) || b.amount - a.amount;
    }
    if (sortBy === 'date_asc') {
      const da = categoryDateBounds.get(a.id)?.min || '9999-99-99';
      const db = categoryDateBounds.get(b.id)?.min || '9999-99-99';
      return da.localeCompare(db) || b.amount - a.amount;
    }
    return b.amount - a.amount;
  });

  const labelDateBounds = (() => {
    const map = new Map<string, { min: string; max: string }>();
    for (const e of outgoingExpenses) {
      const d = (e.date || '').slice(0, 10);
      if (!d) continue;
      for (const rawTag of e.tags || []) {
        const key = rawTag.trim().toLowerCase();
        if (!key) continue;
        const cur = map.get(key);
        if (!cur) {
          map.set(key, { min: d, max: d });
        } else {
          if (d < cur.min) cur.min = d;
          if (d > cur.max) cur.max = d;
        }
      }
    }
    return map;
  })();

  const displayedLabelBuckets = [...labelBuckets].sort((a, b) => {
    if (sortBy === 'amount_asc') return a.amount - b.amount;
    if (sortBy === 'date_desc') {
      const da = labelDateBounds.get(a.id.toLowerCase())?.max || '';
      const db = labelDateBounds.get(b.id.toLowerCase())?.max || '';
      return db.localeCompare(da) || b.amount - a.amount;
    }
    if (sortBy === 'date_asc') {
      const da = labelDateBounds.get(a.id.toLowerCase())?.min || '9999-99-99';
      const db = labelDateBounds.get(b.id.toLowerCase())?.min || '9999-99-99';
      return da.localeCompare(db) || b.amount - a.amount;
    }
    return b.amount - a.amount;
  });

  const activeSortOption = SORT_OPTIONS.find((o) => o.id === sortBy) || SORT_OPTIONS[0];

  return createPortal(
    <div
      className="cf-root-enter"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1180,
        background: 'var(--bg-app)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      {/* Top Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: 'calc(0.85rem + env(safe-area-inset-top, 0px)) 1rem 0.6rem',
          flexShrink: 0,
        }}
      >
        <button
          type="button"
          onClick={popView}
          aria-label="Back"
          style={{
            width: '36px',
            height: '36px',
            borderRadius: '999px',
            border: 'none',
            background: 'transparent',
            color: 'var(--text-primary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          {currentView.kind === 'detail' ? (
            <ChevronDown size={22} strokeWidth={2.4} />
          ) : (
            <ChevronLeft size={22} strokeWidth={2.4} />
          )}
        </button>

        {currentView.kind !== 'entity' ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <span
              style={{
                fontFamily: 'var(--font-title)',
                fontSize: '1.08rem',
                fontWeight: 800,
                color: 'var(--text-primary)',
              }}
            >
              {currentView.kind === 'overview'
                ? 'Cash flow'
                : currentView.flow === 'outgoing'
                  ? 'Outgoing'
                  : currentView.flow === 'incoming'
                    ? 'Incoming'
                    : 'Invested'}
            </span>
          </div>
        ) : (
          <div />
        )}

        {currentView.kind === 'overview' ? (
          <button
            type="button"
            onClick={() => {
              setGraphYear(period.year);
              setGraphIndex(999);
              setGraphOpen(true);
            }}
            aria-label="Open cash flow graph"
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '999px',
              border: 'none',
              background: 'transparent',
              color: 'var(--text-primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <TrendingUp size={20} strokeWidth={2.2} />
          </button>
        ) : currentView.kind === 'detail' ? (
          <button
            type="button"
            onClick={() => {
              triggerNativeHaptic('light', isHapticEnabled());
              setSortOpen(true);
            }}
            style={{
              padding: '0.42rem 0.9rem',
              borderRadius: '999px',
              border: 'none',
              background: 'var(--bg-card)',
              color: 'var(--text-primary)',
              fontSize: '0.82rem',
              fontWeight: 700,
              cursor: 'pointer',
              boxShadow: '0 2px 10px rgba(15, 23, 42, 0.06)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.28rem',
            }}
          >
            <span>{activeSortOption.pillLabel}</span>
            <ChevronDown size={14} strokeWidth={2.4} style={{ opacity: 0.7 }} />
          </button>
        ) : (
          <div style={{ width: '36px' }} />
        )}
      </div>

      {/* Scrollable Content */}
      <div
        key={viewKey}
        ref={stackScrollRef}
        className={navDir === 'forward' ? 'cf-view-forward' : navDir === 'back' ? 'cf-view-back' : undefined}
        onTouchStart={(e) => {
          if (currentView.kind !== 'overview') return;
          if ((stackScrollRef.current?.scrollTop || 0) <= 0) {
            pullStartYRef.current = e.touches[0].clientY;
          }
        }}
        onTouchMove={(e) => {
          if (currentView.kind !== 'overview' || pullStartYRef.current === null) return;
          const dy = e.touches[0].clientY - pullStartYRef.current;
          if (dy > 0 && (stackScrollRef.current?.scrollTop || 0) <= 0) {
            setPullOffset(Math.min(90, dy * 0.65));
          } else {
            setPullOffset(0);
          }
        }}
        onTouchEnd={() => {
          if (pullOffset >= 48) {
            triggerNativeHaptic('medium', isHapticEnabled());
            setGraphYear(period.year);
            setGraphIndex(999);
            setGraphOpen(true);
          }
          pullStartYRef.current = null;
          setPullOffset(0);
        }}
        style={{
          flex: 1,
          overflowY: 'auto',
          WebkitOverflowScrolling: 'touch',
          padding: '0.35rem 1rem calc(2.2rem + env(safe-area-inset-bottom, 0px))',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.9rem',
        }}
      >
        {/* OVERVIEW SCREEN */}
        {currentView.kind === 'overview' && (
          <>
            {renderFilterPills()}

            {/* Full-bleed Fold-style tick ruler touching top of Invested */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-end',
                margin: '0 -1rem -0.95rem',
                padding: '0 1rem',
                height: '24px',
                opacity: 0.42,
                flexShrink: 0,
              }}
            >
              {Array.from({ length: 7 }).map((_, i) => (
                <span
                  key={i}
                  style={{
                    width: '1.5px',
                    height: i % 2 === 0 ? '20px' : '15px',
                    background: '#94a3b8',
                    borderRadius: '2px',
                  }}
                />
              ))}
            </div>

            {/* Grouped Overlapping Stack (Swipe down to reveal graph) */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                transform: pullOffset > 0 ? `translateY(${pullOffset}px)` : undefined,
                transition: pullOffset > 0 ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
                flexShrink: 0,
              }}
            >
              {/* Invested Card */}
              <button
                type="button"
                className="cf-stack-card"
                onClick={() => {
                  setDetailTab('transactions');
                  pushView({ kind: 'detail', flow: 'invested' });
                }}
                style={{
                  position: 'relative',
                  zIndex: 1,
                  width: '100%',
                  textAlign: 'left',
                  padding: '1.1rem 1.25rem 2.35rem',
                  borderRadius: '28px 28px 0 0',
                  border: '1px solid rgba(148, 163, 184, 0.16)',
                  borderBottom: 'none',
                  background: 'var(--bg-card)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.28rem',
                  cursor: 'pointer',
                  boxShadow: '0 -2px 12px rgba(15, 23, 42, 0.025)',
                }}
              >
                <span style={{ fontSize: '0.92rem', fontWeight: 500, color: 'var(--text-muted)' }}>
                  Invested
                </span>
                {renderAmount(totalInvested, '', '1.78rem', 500, 'var(--text-muted)')}
              </button>

              {/* Incoming Card */}
              <button
                type="button"
                className="cf-stack-card"
                onClick={() => {
                  setDetailTab('transactions');
                  pushView({ kind: 'detail', flow: 'incoming' });
                }}
                style={{
                  position: 'relative',
                  zIndex: 2,
                  marginTop: '-22px',
                  width: '100%',
                  textAlign: 'left',
                  padding: '1.1rem 1.25rem 2.35rem',
                  borderRadius: '28px 28px 0 0',
                  border: '1px solid rgba(148, 163, 184, 0.16)',
                  borderBottom: 'none',
                  background: 'var(--bg-card)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.28rem',
                  cursor: 'pointer',
                  boxShadow: '0 -4px 14px rgba(15, 23, 42, 0.03)',
                }}
              >
                <span style={{ fontSize: '0.92rem', fontWeight: 500, color: 'var(--text-muted)' }}>
                  Incoming
                </span>
                {renderAmount(totalIncoming, '+', '1.78rem', 500, 'var(--text-muted)')}
              </button>

              {/* Outgoing Card with Inline Top Category Progress Bars */}
              <div
                style={{
                  position: 'relative',
                  zIndex: 3,
                  marginTop: '-22px',
                  width: '100%',
                  padding: '1.2rem 1rem 1.15rem',
                  borderRadius: '28px',
                  border: '1px solid rgba(148, 163, 184, 0.16)',
                  background: 'var(--bg-card)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.9rem',
                  boxShadow: '0 -6px 18px rgba(15, 23, 42, 0.04)',
                  overflow: 'hidden',
                }}
              >
                <button
                  type="button"
                  className="cf-stack-card"
                  onClick={() => {
                    setDetailTab('categories');
                    pushView({ kind: 'detail', flow: 'outgoing' });
                  }}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    border: 'none',
                    background: 'transparent',
                    padding: '0 0.25rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.28rem',
                    cursor: 'pointer',
                  }}
                >
                  <span style={{ fontSize: '0.92rem', fontWeight: 500, color: 'var(--text-muted)' }}>
                    Outgoing
                  </span>
                  {renderAmount(totalOutgoing, '-', '1.98rem', 800, 'var(--text-primary)')}
                </button>

                <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: '0.58rem' }}>
                  {categoryBuckets.slice(0, 6).map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => {
                        setEntityYear(period.year);
                        setEntityRange(period.mode === 'year' ? 'monthly' : 'monthly');
                        setEntityIndex(999);
                        pushView({
                          kind: 'entity',
                          entityType: 'category',
                          entityId: b.id,
                          title: b.label,
                        });
                      }}
                      style={{
                        position: 'relative',
                        width: '100%',
                        overflow: 'hidden',
                        borderRadius: '16px',
                        border: 'none',
                        background: 'var(--fold-pill-bg)',
                        padding: '0.82rem 0.95rem',
                        display: 'flex',
                        alignItems: 'flex-end',
                        justifyContent: 'space-between',
                        textAlign: 'left',
                        cursor: 'pointer',
                      }}
                    >
                      <div
                        style={{
                          position: 'absolute',
                          top: '2px',
                          bottom: '2px',
                          left: '2px',
                          width: `calc(${Math.max(4, Math.min(99, b.percentage))}% - 2px)`,
                          borderRadius: '14px',
                          background: 'var(--bg-card)',
                          pointerEvents: 'none',
                        }}
                      />
                      <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', gap: '0.16rem' }}>
                        <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                          {b.label}
                        </span>
                        {renderAmount(b.amount, '-', '1.18rem', 800, 'var(--text-primary)')}
                      </div>
                      <span
                        className="tabular"
                        style={{ position: 'relative', zIndex: 1, fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)', paddingBottom: '0.08rem' }}
                      >
                        {b.percentage >= 10 ? `${Math.round(b.percentage)}%` : `${b.percentage.toFixed(1)}%`}
                      </span>
                    </button>
                  ))}
                  {categoryBuckets.length === 0 && (
                    <div style={{ padding: '1rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.84rem' }}>
                      No outgoing expenses for this period.
                    </div>
                  )}
                  {categoryBuckets.length > 3 && (
                    <div
                      style={{
                        position: 'absolute',
                        left: 0,
                        right: 0,
                        bottom: 0,
                        height: '46px',
                        background: 'linear-gradient(to bottom, transparent, var(--bg-card))',
                        pointerEvents: 'none',
                        zIndex: 2,
                      }}
                    />
                  )}
                </div>
              </div>
            </div>
          </>
        )}

        {/* DETAIL SCREEN (Outgoing / Incoming / Invested) */}
        {currentView.kind === 'detail' && (
          <>
            {/* Full-bleed white rounded sheet header (Filter Pill + Hero Total + Tabs) */}
            <div
              style={{
                margin: '-0.35rem -1rem 0',
                padding: '1.05rem 1rem 0',
                background: 'var(--bg-card)',
                borderTopLeftRadius: '28px',
                borderTopRightRadius: '28px',
                borderBottom: '1px solid var(--border-color)',
                boxShadow: '0 -4px 18px rgba(15, 23, 42, 0.03)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.85rem',
                flexShrink: 0,
              }}
            >
              {renderFilterPills()}

              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: '0.15rem 0 0.2rem' }}>
                {renderAmount(
                  currentView.flow === 'outgoing'
                    ? totalOutgoing
                    : currentView.flow === 'incoming'
                      ? totalIncoming
                      : totalInvested,
                  currentView.flow === 'outgoing' ? '-' : currentView.flow === 'incoming' ? '+' : '',
                  '2.25rem',
                  800,
                  'var(--text-primary)'
                )}
                {currentView.flow === 'outgoing' && excludedExpenses.length > 0 && (
                  <span style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--text-primary)', marginLeft: '0.06em', lineHeight: 1.05 }}>
                    *
                  </span>
                )}
              </div>

              {currentView.flow === 'outgoing' && (
                /* 3 Tabs: Categories | Transactions | Labels with compact word-width underline */
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, 1fr)',
                    paddingTop: '0.1rem',
                  }}
                >
                  {(
                    [
                      { id: 'categories', label: 'Categories' },
                      { id: 'transactions', label: 'Transactions' },
                      { id: 'labels', label: 'Labels' },
                    ] as const
                  ).map((t) => {
                    const active = detailTab === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          triggerNativeHaptic('light', isHapticEnabled());
                          setDetailTab(t.id);
                        }}
                        style={{
                          padding: '0.45rem 0.25rem 0',
                          border: 'none',
                          background: 'transparent',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: '0.52rem',
                          cursor: 'pointer',
                        }}
                      >
                        <span
                          style={{
                            color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                            fontSize: '0.9rem',
                            fontWeight: active ? 800 : 600,
                          }}
                        >
                          {t.label}
                        </span>
                        <span
                          style={{
                            width: active ? '46px' : '0px',
                            height: '3px',
                            borderRadius: '999px',
                            background: 'var(--fold-navy-btn)',
                            transition: 'width 200ms cubic-bezier(0.22, 1, 0.36, 1)',
                          }}
                        />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {currentView.flow === 'outgoing' && (
              <>
                {/* Categories Tab (consistent borderless progress rows) */}
                {detailTab === 'categories' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.62rem' }}>
                    {displayedBuckets.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => {
                          setEntityYear(period.year);
                          setEntityRange('monthly');
                          setEntityIndex(999);
                          pushView({
                            kind: 'entity',
                            entityType: 'category',
                            entityId: b.id,
                            title: b.label,
                          });
                        }}
                        style={{
                          position: 'relative',
                          width: '100%',
                          overflow: 'hidden',
                          borderRadius: '16px',
                          border: 'none',
                          background: 'var(--fold-pill-bg)',
                          padding: '0.88rem 0.98rem',
                          display: 'flex',
                          alignItems: 'flex-end',
                          justifyContent: 'space-between',
                          textAlign: 'left',
                          cursor: 'pointer',
                        }}
                      >
                        <div
                          style={{
                            position: 'absolute',
                            top: '2px',
                            bottom: '2px',
                            left: '2px',
                            width: `calc(${Math.max(4, Math.min(99, b.percentage))}% - 2px)`,
                            borderRadius: '14px',
                            background: 'var(--bg-card)',
                            pointerEvents: 'none',
                          }}
                        />
                        <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', gap: '0.16rem' }}>
                          <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                            {b.label}
                          </span>
                          {renderAmount(b.amount, '-', '1.22rem', 800, 'var(--text-primary)')}
                        </div>
                        <span
                          className="tabular"
                          style={{ position: 'relative', zIndex: 1, fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-muted)', paddingBottom: '0.08rem' }}
                        >
                          {b.percentage >= 10 ? `${Math.round(b.percentage)}%` : `${b.percentage.toFixed(1)}%`}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Transactions Tab */}
                {detailTab === 'transactions' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
                    {excludedExpenses.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowExcluded((prev) => !prev)}
                        style={{
                          width: '100%',
                          padding: '0.78rem 1rem',
                          borderRadius: '14px',
                          border: '1px solid var(--border-color)',
                          background: 'var(--bg-card)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          color: 'var(--text-primary)',
                          fontSize: '0.86rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        <span>*{excludedExpenses.length} excluded {excludedExpenses.length === 1 ? 'transaction' : 'transactions'} (settlements)</span>
                        <ChevronRight size={16} />
                      </button>
                    )}

                    {showExcluded && excludedExpenses.length > 0 && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                        {excludedExpenses.map(renderTxRow)}
                      </div>
                    )}

                    {isDateSort
                      ? groupTransactionsByDate(
                          displayedOutgoingList,
                          sortBy === 'date_asc' ? 'asc' : 'desc'
                        ).map(([dateKey, items]) => (
                          <div key={dateKey} style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0 0.25rem' }}>
                              <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                                {new Date(`${dateKey}T00:00:00`).toLocaleDateString('en-GB', {
                                  day: 'numeric',
                                  month: 'long',
                                })}
                              </span>
                              <span style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                                {items.length} {items.length === 1 ? 'transaction' : 'transactions'}
                              </span>
                            </div>
                            {items.map(renderTxRow)}
                          </div>
                        ))
                      : displayedOutgoingList.map(renderTxRow)}
                  </div>
                )}

                {/* Labels Tab (3-Column Ring Grid) */}
                {detailTab === 'labels' && (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                      gap: '1rem 0.5rem',
                      paddingTop: '0.4rem',
                    }}
                  >
                    {displayedLabelBuckets.map((b) => (
                      <RingMetric
                        key={b.id}
                        bucket={b}
                        currency={currency}
                        onClick={() => {
                          setEntityYear(period.year);
                          setEntityRange('monthly');
                          setEntityIndex(999);
                          pushView({
                            kind: 'entity',
                            entityType: 'label',
                            entityId: b.id,
                            title: b.label,
                            subtitle: 'Label',
                          });
                        }}
                      />
                    ))}
                  </div>
                )}
              </>
            )}

            {/* Incoming Detail */}
            {currentView.flow === 'incoming' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                <div
                  style={{
                    padding: '1rem',
                    borderRadius: '18px',
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-card)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.4rem',
                  }}
                >
                  <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                    Monthly salary baseline ({scope === 'together' ? 'Combined' : 'Yours'})
                  </span>
                  <span className="tabular" style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--semantic-positive)' }}>
                    +{formatCompactCurrency(getMonthlyIncoming(household, scope, currentUser), currency)} / mo
                  </span>
                </div>
              </div>
            )}

            {/* Invested Detail */}
            {currentView.flow === 'invested' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                {contributions.map((c) => (
                  <div
                    key={c.id}
                    style={{
                      padding: '0.85rem 1rem',
                      borderRadius: '16px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-card)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                      <span style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                        {c.goalName}
                      </span>
                      <span style={{ fontSize: '0.74rem', fontWeight: 500, color: 'var(--text-muted)' }}>
                        {new Date(`${c.date}T00:00:00`).toLocaleDateString('en-GB', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </div>
                    <span className="tabular" style={{ fontSize: '1.05rem', fontWeight: 800, color: '#3b82f6' }}>
                      {formatCompactCurrency(c.amount, currency)}
                    </span>
                  </div>
                ))}
                {contributions.length === 0 && (
                  <div style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--text-muted)', fontSize: '0.86rem' }}>
                    No savings contributions in this period.
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* ENTITY DRILL-DOWN SCREEN (Category / Subcategory / Label Chart — Fold Shopping parity) */}
        {currentView.kind === 'entity' && (
          <>
            {/* Bold Left-Aligned Heading under '<' */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.12rem', padding: '0 0.1rem', flexShrink: 0 }}>
              <span
                style={{
                  fontFamily: 'var(--font-title)',
                  fontSize: '1.65rem',
                  fontWeight: 800,
                  color: 'var(--text-primary)',
                  letterSpacing: '-0.02em',
                  lineHeight: 1.15,
                }}
              >
                {currentView.title}
              </span>
              {currentView.subtitle && (
                <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                  {currentView.subtitle}
                </span>
              )}
            </div>

            {/* Monthly (Year) | Yearly Toggle (fixed minHeight prevents hero chip jump) */}
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem', minHeight: '78px', flexShrink: 0 }}>
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  background: entityRange === 'monthly' ? 'rgba(186, 198, 222, 0.45)' : 'transparent',
                  borderRadius: '20px',
                  padding: '3px 3px 6px',
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    triggerNativeHaptic('light', isHapticEnabled());
                    setEntityRange('monthly');
                    setEntityIndex(999);
                  }}
                  style={{
                    border: 'none',
                    borderRadius: '17px',
                    padding: '0.46rem 1rem',
                    background: entityRange === 'monthly' ? 'var(--bg-card)' : 'transparent',
                    color: entityRange === 'monthly' ? 'var(--text-primary)' : 'var(--text-muted)',
                    fontSize: '0.88rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                    boxShadow: entityRange === 'monthly' ? '0 2px 6px rgba(15, 23, 42, 0.06)' : 'none',
                  }}
                >
                  Monthly
                </button>
                {entityRange === 'monthly' && (
                  <label style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', padding: '0.28rem 0.45rem 0.08rem' }}>
                    <select
                      value={entityYear}
                      onChange={(e) => {
                        setEntityYear(Number(e.target.value));
                        setEntityIndex(999);
                      }}
                      style={{
                        appearance: 'none',
                        border: 'none',
                        background: 'transparent',
                        color: 'var(--text-primary)',
                        fontSize: '0.78rem',
                        fontWeight: 800,
                        paddingRight: '1.05rem',
                        cursor: 'pointer',
                      }}
                    >
                      {availableYears.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={13} style={{ position: 'absolute', right: '0.22rem', pointerEvents: 'none', opacity: 0.75 }} />
                  </label>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  triggerNativeHaptic('light', isHapticEnabled());
                  setEntityRange('yearly');
                  setEntityIndex(999);
                }}
                style={{
                  marginTop: '3px',
                  border: 'none',
                  borderRadius: '17px',
                  padding: '0.46rem 1rem',
                  background: entityRange === 'yearly' ? 'var(--bg-card)' : 'transparent',
                  color: entityRange === 'yearly' ? 'var(--text-primary)' : 'var(--text-muted)',
                  fontSize: '0.88rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  boxShadow: entityRange === 'yearly' ? '0 2px 6px rgba(15, 23, 42, 0.06)' : 'none',
                }}
              >
                Yearly
              </button>
            </div>

            {/* Tight Pill + Chart Group (zero parent gap so anchor dot kisses pill border) */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 0, flexShrink: 0 }}>
              {/* Floating Blue Pill */}
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '-2px', position: 'relative', zIndex: 5 }}>
                <div
                  style={{
                    padding: '0.52rem 1.25rem',
                    borderRadius: '15px',
                    border: '4px solid var(--fold-tray-bg)',
                    background: '#4396f7',
                    color: '#ffffff',
                    fontSize: '1.3rem',
                    fontWeight: 800,
                    boxShadow: '0 6px 18px rgba(67, 150, 247, 0.22)',
                  }}
                  className="tabular"
                >
                  -{formatCompactCurrency(activeEntityPoint?.outgoing || 0, currency)}
                </div>
              </div>

              <CashFlowChart
                points={entitySeries}
                series={[{ key: 'outgoing', label: currentView.title, color: '#4396f7', visible: true }]}
                selectedIndex={safeEntityIdx}
                onSelectIndex={setEntityIndex}
                height={330}
                cssHeight="clamp(300px, 43dvh, 410px)"
                showGrid={false}
                showAxisSubLabel={entityRange === 'monthly'}
                padTopOverride={30}
                trailingHint={
                  entityRange === 'monthly'
                    ? { title: 'Chosen range', subtitle: String(entityYear) }
                    : undefined
                }
              />
            </div>

            {/* Full-Bleed White Subcategory Rings Band */}
            {entitySubcategoryRings.length > 0 && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.95rem',
                  overflowX: 'auto',
                  WebkitOverflowScrolling: 'touch',
                  scrollbarWidth: 'none',
                  flexShrink: 0,
                  minHeight: '80px',
                  margin: '0 -1rem',
                  padding: '0.8rem 1rem',
                  background: 'var(--bg-card)',
                  borderBottom: '1px solid var(--border-color)',
                }}
              >
                {entitySubcategoryRings.map((sub) => (
                  <RingMetric
                    key={sub.id}
                    bucket={sub}
                    currency={currency}
                    compact
                    onClick={() => {
                      setEntityIndex(999);
                      pushView({
                        kind: 'entity',
                        entityType: 'subcategory',
                        entityId: sub.id,
                        parentCategoryId: currentView.entityId,
                        title: sub.label,
                        subtitle: currentView.title,
                      });
                    }}
                  />
                ))}
              </div>
            )}

            {/* Filtered Transactions for Scrubbed Month/Year */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {groupTransactionsByDate(entityTransactions).map(([dateKey, items]) => (
                <div key={dateKey} style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0 0.25rem' }}>
                    <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                      {new Date(`${dateKey}T00:00:00`).toLocaleDateString('en-GB', {
                        day: 'numeric',
                        month: 'long',
                      })}
                    </span>
                    <span style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                      {items.length} {items.length === 1 ? 'transaction' : 'transactions'}
                    </span>
                  </div>
                  {items.map(renderTxRow)}
                </div>
              ))}
              {entityTransactions.length === 0 && (
                <div style={{ textAlign: 'center', padding: '1rem', color: 'var(--text-muted)', fontSize: '0.84rem' }}>
                  No transactions in {activeEntityPoint?.label || 'this period'}.
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Period Filter Sheet */}
      <CashFlowFilterSheet
        open={filterOpen}
        period={period}
        availableYears={availableYears}
        onClose={() => setFilterOpen(false)}
        onApply={(next) => {
          setPeriod(next);
          setEntityYear(next.year);
          setGraphYear(next.year);
        }}
      />

      {/* Account Picker Sheet */}
      {accountPickerOpen && (
        <div
          onClick={() => setAccountPickerOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1300,
            background: 'rgba(15, 23, 42, 0.36)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'flex-end',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'var(--bg-card)',
              borderTopLeftRadius: '26px',
              borderTopRightRadius: '26px',
              padding: '1rem 1.1rem calc(1.35rem + env(safe-area-inset-bottom, 0px))',
              maxHeight: '72dvh',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.65rem',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.96rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                Filter accounts
              </span>
              <button
                type="button"
                onClick={() => setSelectedAccountIds([])}
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: 'var(--accent)',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                All accounts
              </button>
            </div>
            {activeAccounts.map((acc) => {
              const selected = selectedAccountIds.includes(acc.id);
              const icon = resolveAccountIcon(acc);
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() =>
                    setSelectedAccountIds((prev) =>
                      prev.includes(acc.id) ? prev.filter((id) => id !== acc.id) : [...prev, acc.id]
                    )
                  }
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0.75rem 0.85rem',
                    borderRadius: '14px',
                    border: selected ? '1.5px solid var(--fold-navy-btn)' : '1px solid var(--border-color)',
                    background: selected ? 'var(--bg-well)' : 'var(--bg-card)',
                    color: 'var(--text-primary)',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                    <CategoryIcon icon={icon} size={isBrandIconKey(icon) ? 18 : 16} color="var(--text-primary)" />
                    <span style={{ fontSize: '0.88rem', fontWeight: 700 }}>{acc.name}</span>
                  </div>
                  <span style={{ fontSize: '0.74rem', fontWeight: 700, color: selected ? 'var(--fold-navy-btn)' : 'var(--text-muted)' }}>
                    {selected ? 'Selected' : acc.last4 ? `**${acc.last4}` : ''}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Sort Options Sheet */}
      {sortOpen && (
        <div
          onClick={() => setSortOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1290,
            background: 'rgba(15, 23, 42, 0.4)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '480px',
              background: 'var(--bg-sheet)',
              borderRadius: '24px 24px 0 0',
              padding: '1rem 1rem calc(1.5rem + env(safe-area-inset-bottom, 0px))',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.5rem',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 0.25rem 0.25rem' }}>
              <span style={{ fontSize: '0.96rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                Sort by
              </span>
              <button
                type="button"
                onClick={() => setSortOpen(false)}
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: 'var(--text-muted)',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Close
              </button>
            </div>
            {SORT_OPTIONS.map((opt) => {
              const selected = sortBy === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    triggerNativeHaptic('light', isHapticEnabled());
                    setSortBy(opt.id);
                    setSortOpen(false);
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0.82rem 0.9rem',
                    borderRadius: '14px',
                    border: selected ? '1.5px solid var(--fold-navy-btn)' : '1px solid var(--border-color)',
                    background: selected ? 'var(--bg-well)' : 'var(--bg-card)',
                    color: 'var(--text-primary)',
                    fontSize: '0.9rem',
                    fontWeight: selected ? 700 : 600,
                    cursor: 'pointer',
                  }}
                >
                  <span>{opt.label}</span>
                  {selected && <Check size={16} strokeWidth={2.6} style={{ color: 'var(--fold-navy-btn)' }} />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Cash Flow Graph Modal (Fold v2.60 style with draggable bottom sheet) */}
      {graphOpen && (
        <div
          className="cf-graph-enter"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1260,
            background: 'var(--bg-app)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          {/* Header */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: 'calc(0.9rem + env(safe-area-inset-top, 0px)) 1rem 0.5rem',
              flexShrink: 0,
            }}
          >
            <div style={{ width: '34px' }} />
            <span style={{ fontFamily: 'var(--font-title)', fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)' }}>
              Cash flow graph
            </span>
            <button
              type="button"
              onClick={() => {
                setGraphSheetExpanded(false);
                setGraphOpen(false);
              }}
              aria-label="Close graph"
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '999px',
                border: 'none',
                background: 'var(--fold-navy-btn)',
                color: 'var(--fold-navy-btn-text)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <X size={18} strokeWidth={2.5} />
            </button>
          </div>

          {/* Account Filter Pill (Fold double-ring style, prioritizing brand icons) */}
          <div style={{ display: 'flex', justifyContent: 'center', padding: '0.55rem 1rem 1.35rem', flexShrink: 0 }}>
            {(() => {
              const shownAccounts =
                selectedAccountIds.length > 0
                  ? activeAccounts.filter((a) => selectedAccountIds.includes(a.id))
                  : activeAccounts;
              const prioritized = [...shownAccounts].sort((a, b) => {
                const aBrand = isBrandIconKey(resolveAccountIcon(a)) ? 1 : 0;
                const bBrand = isBrandIconKey(resolveAccountIcon(b)) ? 1 : 0;
                return bBrand - aBrand;
              });
              const preview = prioritized.slice(0, 2);
              const extraCount = Math.max(0, shownAccounts.length - preview.length);
              return (
                <button
                  type="button"
                  onClick={() => setAccountPickerOpen(true)}
                  style={{
                    padding: '4px',
                    borderRadius: '999px',
                    border: 'none',
                    background: 'var(--bg-card)',
                    boxShadow: '0 2px 10px rgba(15, 23, 42, 0.06)',
                    cursor: 'pointer',
                  }}
                >
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      padding: '0.36rem 0.78rem',
                      borderRadius: '999px',
                      background: 'var(--bg-well)',
                      color: 'var(--text-primary)',
                      fontSize: '0.82rem',
                      fontWeight: 800,
                    }}
                  >
                    {preview.map((acc) => {
                      const icon = resolveAccountIcon(acc);
                      return (
                        <CategoryIcon
                          key={acc.id}
                          icon={icon}
                          size={isBrandIconKey(icon) ? 18 : 14}
                          color="var(--text-primary)"
                        />
                      );
                    })}
                    {extraCount > 0 && <span>+{extraCount}</span>}
                    {shownAccounts.length === 0 && <span>All</span>}
                  </span>
                </button>
              );
            })()}
          </div>

          {/* Main Area: Tabbed KPI Capsule + Tall Grid Chart */}
          <div style={{ flex: 1, position: 'relative', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            {/* 3 Tabbed KPI Pills */}
            <div style={{ padding: '0.5rem 1.25rem 0', flexShrink: 0, zIndex: 3, position: 'relative', display: 'flex', justifyContent: 'center' }}>
              <div
                style={{
                  width: '100%',
                  maxWidth: '336px',
                  display: 'grid',
                  gridTemplateColumns: mergeOutAndInv ? 'repeat(2, minmax(0, 1fr))' : 'repeat(3, minmax(0, 1fr))',
                  gap: '0.48rem',
                  padding: '0.38rem',
                  borderRadius: '16px',
                  background: 'var(--fold-tray-bg)',
                }}
              >
                {(
                  [
                    { key: 'incoming', label: 'Incoming', color: '#22c55e', capColor: '#86efac', prefix: '+ ', value: activeGraphPoint?.incoming || 0 },
                    { key: 'invested', label: 'Invested', color: '#4396f7', capColor: '#93c5fd', prefix: '', value: activeGraphPoint?.invested || 0 },
                    {
                      key: 'outgoing',
                      label: mergeOutAndInv ? 'Out + Inv' : 'Outgoing',
                      color: '#f86b58',
                      capColor: '#d6c1be',
                      prefix: '- ',
                      value: activeGraphPoint?.outgoing || 0,
                    },
                  ] as const
                )
                  .filter((item) => !(mergeOutAndInv && item.key === 'invested'))
                  .map((item) => {
                    const active = visibleLines[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() =>
                          setVisibleLines((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                        }
                        style={{
                          position: 'relative',
                          border: 'none',
                          background: 'transparent',
                          padding: 0,
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          cursor: 'pointer',
                          opacity: active ? 1 : 0.45,
                        }}
                      >
                        <span
                          style={{
                            marginTop: '-0.88rem',
                            padding: '0.14rem 0.6rem 0.12rem',
                            borderRadius: '8px 8px 0 0',
                            background: item.capColor,
                            color: '#0f172a',
                            fontSize: '0.66rem',
                            fontWeight: 700,
                            lineHeight: 1.15,
                          }}
                        >
                          {item.label}
                        </span>
                        <span
                          className="tabular"
                          style={{
                            width: '100%',
                            padding: '0.44rem 0.2rem',
                            borderRadius: '10px',
                            background: item.color,
                            color: '#ffffff',
                            fontSize: '0.8rem',
                            fontWeight: 800,
                            whiteSpace: 'nowrap',
                            boxShadow: '0 2px 6px rgba(15, 23, 42, 0.08)',
                          }}
                        >
                          {item.prefix}
                          {formatCompactCurrency(item.value, currency)}
                        </span>
                      </button>
                    );
                  })}
              </div>
            </div>

            {/* Chart fills available space directly between KPI capsule and peek sheet */}
            <div style={{ flex: 1, minHeight: 0, marginTop: '0', paddingBottom: '214px', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
              <CashFlowChart
                points={graphPoints}
                series={[
                  { key: 'incoming', label: 'Incoming', color: '#1eb854', visible: visibleLines.incoming },
                  {
                    key: 'invested',
                    label: 'Invested',
                    color: '#3e93f2',
                    visible: !mergeOutAndInv && visibleLines.invested,
                  },
                  { key: 'outgoing', label: 'Outgoing', color: '#f26055', visible: visibleLines.outgoing },
                ]}
                selectedIndex={safeGraphIdx}
                onSelectIndex={setGraphIndex}
                height={380}
                cssHeight="100%"
                showGrid
              />
            </div>

            {/* Draggable Partially-Open Graph Settings Bottom Sheet (inset floating Fold card) */}
            {(() => {
              const expandedH = graphSheetContainerRef.current?.parentElement?.clientHeight
                ? graphSheetContainerRef.current.parentElement.clientHeight - 10
                : 620;
              const collapsedH = 202;
              const baseH = graphSheetExpanded ? expandedH : collapsedH;
              const liveH = isDraggingSheet
                ? Math.max(collapsedH - 28, Math.min(expandedH, baseH - graphSheetDragY))
                : baseH;
              const dragProgress = Math.max(0, Math.min(1, (liveH - collapsedH) / Math.max(1, expandedH - collapsedH)));

              const beginSheetDrag = (e: React.PointerEvent<HTMLDivElement>, forceHandle = false) => {
                if (!forceHandle) {
                  const target = e.target as HTMLElement | null;
                  if (target?.closest('button, select, input, label, a')) return;
                  if (graphSheetExpanded && (graphSheetScrollRef.current?.scrollTop || 0) > 2) return;
                }
                graphSheetDragStartRef.current = { y: e.clientY, moved: false };
                setIsDraggingSheet(true);
                setGraphSheetDragY(0);
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // ignore capture failures on synthetic events
                }
              };

              const moveSheetDrag = (e: React.PointerEvent<HTMLDivElement>) => {
                if (!graphSheetDragStartRef.current) return;
                const dy = e.clientY - graphSheetDragStartRef.current.y;
                if (Math.abs(dy) > 5) graphSheetDragStartRef.current.moved = true;
                // When expanded at top, only drag downward smoothly
                if (graphSheetExpanded && dy < 0) {
                  setGraphSheetDragY(dy * 0.2);
                } else {
                  setGraphSheetDragY(dy);
                }
              };

              const collapseSheet = () => {
                if (graphSheetScrollRef.current) {
                  graphSheetScrollRef.current.scrollTop = 0;
                }
                setGraphSheetExpanded(false);
              };

              const endSheetDrag = (e: React.PointerEvent<HTMLDivElement>, toggleOnTap = false) => {
                if (!graphSheetDragStartRef.current) return;
                const dy = e.clientY - graphSheetDragStartRef.current.y;
                const moved = graphSheetDragStartRef.current.moved;
                graphSheetDragStartRef.current = null;
                setIsDraggingSheet(false);
                setGraphSheetDragY(0);

                if (!moved && toggleOnTap) {
                  triggerNativeHaptic('light', isHapticEnabled());
                  if (graphSheetExpanded) {
                    collapseSheet();
                  } else {
                    setGraphSheetExpanded(true);
                  }
                  return;
                }

                if (!graphSheetExpanded && dy < -44) {
                  triggerNativeHaptic('light', isHapticEnabled());
                  setGraphSheetExpanded(true);
                } else if (graphSheetExpanded && dy > 44) {
                  triggerNativeHaptic('light', isHapticEnabled());
                  collapseSheet();
                }
              };

              const insetPx = Math.round((1 - dragProgress) * 8);

              return (
                <div
                  ref={graphSheetContainerRef}
                  onPointerDown={(e) => beginSheetDrag(e, false)}
                  onPointerMove={moveSheetDrag}
                  onPointerUp={(e) => endSheetDrag(e, false)}
                  onPointerCancel={(e) => endSheetDrag(e, false)}
                  style={{
                    position: 'absolute',
                    left: `${insetPx}px`,
                    right: `${insetPx}px`,
                    bottom: `${insetPx}px`,
                    zIndex: 10,
                    height: isDraggingSheet ? `${liveH}px` : graphSheetExpanded ? 'calc(100% - 10px)' : '202px',
                    background: 'var(--bg-card)',
                    borderRadius: dragProgress > 0.8 ? '28px 28px 0 0' : '28px',
                    border: '1px solid var(--border-color)',
                    boxShadow: '0 -8px 28px rgba(15, 23, 42, 0.08)',
                    transition: isDraggingSheet ? 'none' : 'all 260ms cubic-bezier(0.22, 1, 0.36, 1)',
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden',
                    touchAction: graphSheetExpanded ? 'pan-y' : 'none',
                  }}
                >
                  {/* Drag Handle (drag 1:1 up/down or tap to toggle) */}
                  <div
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      beginSheetDrag(e, true);
                    }}
                    onPointerMove={(e) => {
                      e.stopPropagation();
                      moveSheetDrag(e);
                    }}
                    onPointerUp={(e) => {
                      e.stopPropagation();
                      endSheetDrag(e, true);
                    }}
                    onPointerCancel={(e) => {
                      e.stopPropagation();
                      endSheetDrag(e, false);
                    }}
                    style={{
                      padding: '0.75rem 0 0.6rem',
                      display: 'flex',
                      justifyContent: 'center',
                      cursor: isDraggingSheet ? 'grabbing' : 'grab',
                      flexShrink: 0,
                      touchAction: 'none',
                    }}
                  >
                    <span
                      style={{
                        width: '40px',
                        height: '5px',
                        borderRadius: '999px',
                        background: 'var(--border-color)',
                      }}
                    />
                  </div>

                  <div
                    ref={graphSheetScrollRef}
                    style={{
                      flex: 1,
                      overflowY: graphSheetExpanded && !isDraggingSheet ? 'auto' : 'hidden',
                      WebkitOverflowScrolling: 'touch',
                      padding: '0.15rem 1.1rem calc(1.5rem + env(safe-area-inset-bottom, 0px))',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.75rem',
                    }}
                  >
                {/* Grouped Range + For year */}
                <div
                  style={{
                    borderRadius: '18px',
                    background: 'var(--bg-well)',
                    overflow: 'hidden',
                    flexShrink: 0,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.65rem 0.9rem',
                      borderBottom: graphRange === 'monthly' ? '2px solid var(--bg-card)' : 'none',
                    }}
                  >
                    <span style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                      Range
                    </span>
                    <div style={{ display: 'flex', gap: '0.35rem' }}>
                      {(['monthly', 'yearly'] as const).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => {
                            setGraphRange(r);
                            setGraphIndex(999);
                          }}
                          style={{
                            border: 'none',
                            borderRadius: '10px',
                            padding: '0.42rem 0.9rem',
                            background: graphRange === r ? 'var(--fold-navy-btn)' : 'var(--bg-card)',
                            color: graphRange === r ? 'var(--fold-navy-btn-text)' : 'var(--text-primary)',
                            fontSize: '0.84rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            textTransform: 'capitalize',
                          }}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>

                  {graphRange === 'monthly' && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '0.65rem 0.9rem',
                      }}
                    >
                      <span style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                        For year
                      </span>
                      <label
                        style={{
                          position: 'relative',
                          display: 'inline-flex',
                          alignItems: 'center',
                          padding: '0.38rem 1.7rem 0.38rem 0.78rem',
                          borderRadius: '10px',
                          background: 'rgba(148, 163, 184, 0.22)',
                          color: 'var(--text-primary)',
                          fontSize: '0.86rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        <select
                          value={graphYear}
                          onChange={(e) => {
                            setGraphYear(Number(e.target.value));
                            setGraphIndex(999);
                          }}
                          style={{
                            appearance: 'none',
                            border: 'none',
                            background: 'transparent',
                            color: 'inherit',
                            fontSize: 'inherit',
                            fontWeight: 'inherit',
                            cursor: 'pointer',
                          }}
                        >
                          {availableYears.map((y) => (
                            <option key={y} value={y}>
                              {y}
                            </option>
                          ))}
                        </select>
                        <ChevronsUpDown
                          size={14}
                          style={{ position: 'absolute', right: '0.5rem', pointerEvents: 'none', opacity: 0.75 }}
                        />
                      </label>
                    </div>
                  )}
                </div>

                {/* Variables Section */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.1rem', flexShrink: 0 }}>
                  <span
                    onClick={() => setGraphSheetExpanded((prev) => !prev)}
                    style={{
                      fontSize: '0.86rem',
                      fontWeight: 600,
                      color: 'var(--text-muted)',
                      paddingLeft: '0.2rem',
                      cursor: 'pointer',
                    }}
                  >
                    Variables
                  </span>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                    {(
                      [
                        { key: 'incoming', label: 'Incoming' },
                        { key: 'outgoing', label: 'Outgoing' },
                        { key: 'invested', label: 'Invested' },
                      ] as const
                    ).map((v) => (
                      <div
                        key={v.key}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '0.8rem 0.95rem',
                          borderRadius: '14px',
                          background: 'var(--bg-well)',
                        }}
                      >
                        <span style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                          {v.label}
                        </span>
                        <FoldSwitch
                          checked={visibleLines[v.key]}
                          onChange={(checked) =>
                            setVisibleLines((prev) => ({ ...prev, [v.key]: checked }))
                          }
                          ariaLabel={`Toggle ${v.label}`}
                        />
                      </div>
                    ))}
                  </div>

                  <p style={{ margin: '0.15rem 0.2rem 0.45rem', fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
                    Savings goal contributions are counted as invested amount.
                  </p>

                  {/* Merge outgoing & invested */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.85rem 0.95rem',
                      borderRadius: '14px',
                      background: 'var(--bg-well)',
                    }}
                  >
                    <span style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                      Merge outgoing &amp; invested
                    </span>
                    <FoldSwitch
                      checked={mergeOutAndInv}
                      onChange={setMergeOutAndInv}
                      ariaLabel="Merge outgoing and invested"
                    />
                  </div>
                  <p style={{ margin: '0.1rem 0.2rem 0', fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
                    Combine and see Invested and Outgoing graphs as a single graph.
                  </p>
                </div>
              </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* Transaction Detail Page (full-screen with 1 of N browsing) */}
      {selectedTx && (() => {
        const list = currentView.kind === 'entity' ? entityTransactions : displayedOutgoingList;
        const idx = list.findIndex((t) => t.id === selectedTx.id);
        const hasPrev = idx > 0;
        const hasNext = idx >= 0 && idx < list.length - 1;
        return (
          <TransactionDetailSheet
            expense={selectedTx}
            prevExpense={hasPrev ? list[idx - 1] : null}
            nextExpense={hasNext ? list[idx + 1] : null}
            positionLabel={idx >= 0 ? `${idx + 1} of ${list.length}` : undefined}
            hasPrev={hasPrev}
            hasNext={hasNext}
            onPrev={hasPrev ? () => setSelectedTx(list[idx - 1]) : undefined}
            onNext={hasNext ? () => setSelectedTx(list[idx + 1]) : undefined}
            onEditExpense={
              onEditExpense
                ? (id) => {
                    setSelectedTx(null);
                    onClose();
                    onEditExpense(id);
                  }
                : undefined
            }
            onClose={() => setSelectedTx(null)}
          />
        );
      })()}
    </div>,
    document.body
  );
};
