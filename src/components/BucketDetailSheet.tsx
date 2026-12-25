import React, { useState, useEffect, useRef } from 'react';
import { useApp, CategoryIcon, resolveItemIcon, isBrandIconKey } from '../context/AppContext';
import { UI_TERMINOLOGY, getCurrencySymbol } from '../constants/appConfig';
import { 
  PieChart,
  ChevronDown,
  ChevronUp,
  Plus,
  CheckCircle2,
  Receipt
} from 'lucide-react';
import { CategoryProgressList } from './CategoryProgressList';
import { CategoryDetailSheet } from './CategoryDetailSheet';
import { getRootCategoryId } from '../utils/categoryHelpers';
import { FoldAmount } from './FoldAmount';
import { FoldWidget } from './FoldWidget';
import { ReceiptPreviewModal } from './ReceiptPreviewModal';
import { TransactionDetailSheet } from './TransactionDetailSheet';
import { triggerNativeHaptic, isHapticEnabled } from '../utils/nativeHaptics';

interface BucketDetailSheetProps {
  bucketId: string | null;
  onClose: () => void;
  onAddTransaction?: (bucketId: string) => void;
  onEditExpense?: (expenseId: string) => void;
}

const INITIAL_SPACE_TX_COUNT = 10;
const SPACE_TX_PAGE_SIZE = 25;

export const BucketDetailSheet: React.FC<BucketDetailSheetProps> = ({ 
  bucketId, 
  onClose: _onClose, 
  onAddTransaction,
  onEditExpense
}) => {
  const { 
    currentUser,
    household, 
    expenses, 
    buckets, 
    categories,
    formatMoney,
    formatDate,
    profile
  } = useApp();

  const isSolo = profile?.status === 'solo';

  const getCategoryColor = (catId: string) => {
    return categories.find(c => c.id === catId)?.color || '#6b7280';
  };
  const getCategoryIcon = (catId: string) => {
    return categories.find(c => c.id === catId)?.icon || '🏷️';
  };
  const getCategoryName = (catId: string) => {
    return categories.find(c => c.id === catId)?.name || catId;
  };

  const cSign = household.currency || '₹';
  const partnerName = currentUser === 'A' ? household.nameB : household.nameA;

  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [visibleCount, setVisibleCount] = useState<number>(INITIAL_SPACE_TX_COUNT);
  const [detailExpenseId, setDetailExpenseId] = useState<string | null>(null);
  const [drillCategoryId, setDrillCategoryId] = useState<string | null>(null);
  const [isMounted, setIsMounted] = useState<boolean>(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const visibleExpenses = expenses.filter((expense) => {
    if (expense.visibility === 'private') {
      return expense.paidBy === currentUser;
    }
    if (expense.visibility === 'gift') {
      return expense.paidBy === currentUser;
    }
    return true; // shared
  });

  const detailBucket = bucketId ? buckets.find(b => b.id === bucketId) : null;

  // Extract all unique months from expenses scoped to this bucket (excluding settlements)
  // visibleExpenses already hides partner's private/gift transactions while preserving user's own
  const uniqueMonths = Array.from(
    new Set(
      visibleExpenses
        .filter(e => e.bucketId === bucketId && !e.isSettlement && e.date)
        .map(e => e.date.substring(0, 7))
    )
  ).sort((a, b) => b.localeCompare(a));

  const latestSpaceMonthsRef = useRef<string[]>([]);
  latestSpaceMonthsRef.current = uniqueMonths;

  // Default main household space ('b-1') to its latest active month; custom/trip spaces stay 'all'
  useEffect(() => {
    if (bucketId === 'b-1') {
      setSelectedMonth(latestSpaceMonthsRef.current[0] || 'all');
    } else {
      setSelectedMonth('all');
    }
  }, [bucketId]);

  useEffect(() => {
    setVisibleCount(INITIAL_SPACE_TX_COUNT);
    setDetailExpenseId(null);
  }, [bucketId, selectedMonth]);

  const shellElement = isMounted ? (document.querySelector('.mobile-shell') || document.body) : null;

  const primaryCurrency = household.primaryCurrencyCode || 'INR';
  const bucketCurrency = detailBucket?.currency || primaryCurrency;
  const isMultiCurrency = bucketCurrency !== primaryCurrency;
  const bucketCurrencySymbol = getCurrencySymbol(bucketCurrency);

  const formatMonth = (mStr: string) => {
    if (mStr === 'all') return 'All Time';
    const [year, month] = mStr.split('-');
    const date = new Date(parseInt(year), parseInt(month) - 1, 1);
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  };

  // Scoped expenses for this bucket (excluding settlements), newest first
  const detailExpenses = (bucketId 
    ? visibleExpenses.filter(e => e.bucketId === bucketId && !e.isSettlement && (selectedMonth === 'all' || e.date.startsWith(selectedMonth)))
    : [])
    .slice()
    .sort((a, b) => {
      const dateCmp = (b.date || '').localeCompare(a.date || '');
      if (dateCmp !== 0) return dateCmp;
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });

  const totalDetailSpent = detailExpenses
    .reduce((sum, e) => sum + e.amount, 0);

  // Foreign currency spends (e.g. THB)
  const foreignExpenses = detailExpenses
    .filter(e => e.originalCurrency && e.originalCurrency === bucketCurrency && e.originalAmount !== undefined);
  const totalForeignSpent = foreignExpenses
    .reduce((sum, e) => sum + (e.originalAmount || 0), 0);

  // Domestic spends (in primary currency INR)
  const domesticExpenses = detailExpenses
    .filter(e => !e.originalCurrency || e.originalCurrency === primaryCurrency);
  const totalDomesticSpent = domesticExpenses
    .reduce((sum, e) => sum + e.amount, 0);

  const detailPaidByA = detailExpenses
    .filter(e => e.paidBy === 'A')
    .reduce((sum, e) => sum + e.amount, 0);

  const totalForeignPaidByA = foreignExpenses
    .filter(e => e.paidBy === 'A')
    .reduce((sum, e) => sum + (e.originalAmount || 0), 0);

  const detailPaidByB = detailExpenses
    .filter(e => e.paidBy === 'B')
    .reduce((sum, e) => sum + e.amount, 0);

  const totalForeignPaidByB = foreignExpenses
    .filter(e => e.paidBy === 'B')
    .reduce((sum, e) => sum + (e.originalAmount || 0), 0);

  // Calculate split shares for each partner
  let detailShareA = 0;
  let detailShareB = 0;
  let totalForeignShareA = 0;
  let totalForeignShareB = 0;

  detailExpenses.forEach((e) => {
    const amount = e.amount;
    const isForeign = e.originalCurrency && e.originalCurrency === bucketCurrency && e.originalAmount !== undefined;
    const origAmount = isForeign ? (e.originalAmount || 0) : 0;

    const totalIncome = household.incomeA + household.incomeB;
    const shareRatioA = totalIncome > 0 ? household.incomeA / totalIncome : 0.5;
    const shareRatioB = totalIncome > 0 ? household.incomeB / totalIncome : 0.5;

    let expShareRatioA = 0.5;
    let expShareRatioB = 0.5;

    if (e.ownership === 'mine' || e.splitMethod === 'none') {
      expShareRatioA = e.paidBy === 'A' ? 1 : 0;
      expShareRatioB = e.paidBy === 'B' ? 1 : 0;
    } else if (e.splitMethod === 'equal') {
      expShareRatioA = 0.5;
      expShareRatioB = 0.5;
    } else if (e.splitMethod === 'income') {
      const extA = e.splitDetails?.A;
      const extB = e.splitDetails?.B;
      const totalDetails = (extA !== undefined && extB !== undefined) ? (extA + extB) : 0;
      if (totalDetails > 0) {
        expShareRatioA = extA / totalDetails;
        expShareRatioB = extB / totalDetails;
      } else {
        const totalIncome = household.incomeA + household.incomeB;
        expShareRatioA = totalIncome > 0 ? household.incomeA / totalIncome : 0.5;
        expShareRatioB = totalIncome > 0 ? household.incomeB / totalIncome : 0.5;
      }
    } else if (e.splitMethod === 'percentage') {
      expShareRatioA = e.splitDetails ? (e.splitDetails.A / 100) : 0.5;
      expShareRatioB = e.splitDetails ? (e.splitDetails.B / 100) : 0.5;
    } else if (e.splitMethod === 'exact') {
      const totalExact = e.splitDetails ? (e.splitDetails.A + e.splitDetails.B) : 0;
      if (totalExact > 0) {
        expShareRatioA = e.splitDetails.A / totalExact;
        expShareRatioB = e.splitDetails.B / totalExact;
      } else {
        expShareRatioA = 0.5;
        expShareRatioB = 0.5;
      }
    } else {
      if (household.mode === 'fully-shared') {
        expShareRatioA = 0.5;
        expShareRatioB = 0.5;
      } else if (household.mode === 'income-based') {
        expShareRatioA = shareRatioA;
        expShareRatioB = shareRatioB;
      } else {
        expShareRatioA = 0.5;
        expShareRatioB = 0.5;
      }
    }

    detailShareA += amount * expShareRatioA;
    detailShareB += amount * expShareRatioB;
    if (isForeign) {
      totalForeignShareA += origAmount * expShareRatioA;
      totalForeignShareB += origAmount * expShareRatioB;
    }
  });

  // Scoped category breakdown chart calculation (rolled up to parent categories)
  const getCategoryChartPoints = () => {
    const categorySpentMap: Record<string, number> = {};
    const categoryCountMap: Record<string, number> = {};
    
    detailExpenses.forEach((e) => {
      const rootId = getRootCategoryId(e.category, categories);
      categorySpentMap[rootId] = (categorySpentMap[rootId] || 0) + e.amount;
      categoryCountMap[rootId] = (categoryCountMap[rootId] || 0) + 1;
    });

    return Object.entries(categorySpentMap)
      .map(([category, amount]) => ({
        id: category,
        category: getCategoryName(category),
        amount,
        percentage: totalDetailSpent > 0 ? (amount / totalDetailSpent) * 100 : 0,
        count: categoryCountMap[category] || 0,
        color: getCategoryColor(category),
        emoji: getCategoryIcon(category)
      }))
      .sort((a, b) => b.amount - a.amount);
  };

  const chartPoints = getCategoryChartPoints();

  const formatAmount = (baseAmt: number, foreignAmt?: number) => {
    const baseFormatted = formatMoney(baseAmt);
    if (isMultiCurrency && foreignAmt !== undefined && foreignAmt > 0) {
      const origFormatted = formatMoney(foreignAmt, undefined, bucketCurrencySymbol);
      return `${baseFormatted} (${origFormatted})`;
    }
    return baseFormatted;
  };

  const partnerAColor = 'var(--fold-navy-btn)';
  const partnerBColor = '#8b94b0';
  const [previewReceiptUrl, setPreviewReceiptUrl] = useState<string | null>(null);
  const [previewReceiptTitle, setPreviewReceiptTitle] = useState<string>('');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem', fontFamily: 'var(--font-sans)' }} className="animate-fade-in">
      {detailBucket && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
          
          {/* Compact Fold Space Identity Card + Inline + Log Action */}
          <div className="fold-inner-card" style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.6rem',
            padding: '0.88rem 1rem',
          }}>
            <div style={{ display: 'flex', gap: '0.78rem', alignItems: 'center' }}>
              <div className="fold-icon-squircle" style={{ width: '42px', height: '42px', flexShrink: 0 }}>
                <CategoryIcon icon={detailBucket.icon || '📂'} size={20} color="var(--text-primary)" />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1 }}>
                <h3 style={{
                  fontSize: '1.02rem',
                  fontWeight: 700,
                  color: 'var(--text-primary)',
                  margin: 0,
                  fontFamily: 'var(--font-sans)',
                  letterSpacing: '-0.01em',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}>
                  {detailBucket.name}
                </h3>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.2rem', flexWrap: 'wrap' }}>
                  <span className="fold-tag-pill" style={{ fontSize: '0.66rem', padding: '0.12rem 0.5rem' }}>
                    {detailBucket.status === 'active' ? `Active ${UI_TERMINOLOGY.bucket}` : 'Closed'}
                  </span>
                  {(() => {
                    const totalCount = visibleExpenses.filter(e => e.bucketId === bucketId && !e.isSettlement).length;
                    return (
                      <span className="tabular" style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                        {totalCount} {totalCount === 1 ? 'tx' : 'txs'}
                      </span>
                    );
                  })()}
                </div>
              </div>

              {detailBucket.status === 'active' && (
                <button
                  type="button"
                  onClick={() => {
                    triggerNativeHaptic('light', isHapticEnabled());
                    onAddTransaction?.(detailBucket.id);
                  }}
                  className="fold-pill-navy"
                  style={{
                    padding: '0.44rem 0.85rem',
                    fontSize: '0.76rem',
                    gap: '0.3rem',
                    flexShrink: 0,
                  }}
                >
                  <Plus size={14} />
                  <span>Log</span>
                </button>
              )}
            </div>

            {detailBucket.description && (
              <p style={{
                fontSize: '0.76rem',
                color: 'var(--text-secondary)',
                margin: 0,
                paddingTop: '0.52rem',
                borderTop: '1px solid var(--fold-divider)',
                lineHeight: 1.4
              }}>
                {detailBucket.description}
              </p>
            )}
          </div>

          {/* Total Spent & Contributions Card (Period Picker lives cleanly inside header) */}
          <FoldWidget
            icon={<Receipt size={15} />}
            title="Total Spent"
            rightAction={
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.38rem' }}>
                <div style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.28rem',
                  background: 'var(--bg-card)',
                  color: 'var(--text-primary)',
                  padding: '0.24rem 0.62rem',
                  borderRadius: '9999px',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  fontFamily: 'var(--font-sans)',
                  position: 'relative',
                  border: '1px solid var(--border-color)',
                  cursor: 'pointer',
                }}>
                  <select
                    value={selectedMonth}
                    onChange={(e) => {
                      triggerNativeHaptic('light', isHapticEnabled());
                      setSelectedMonth(e.target.value);
                    }}
                    style={{ position: 'absolute', inset: 0, opacity: 0, width: '100%', height: '100%', cursor: 'pointer' }}
                    aria-label="Filter space by month"
                  >
                    <option value="all">All Time</option>
                    {uniqueMonths.map(m => (
                      <option key={m} value={m}>{formatMonth(m)}</option>
                    ))}
                  </select>
                  <span>{selectedMonth === 'all' ? 'All Time' : formatMonth(selectedMonth)}</span>
                  <ChevronDown size={11} style={{ color: 'var(--text-secondary)' }} />
                </div>
                <span className="fold-tag-pill tabular" style={{ background: 'var(--bg-card)' }}>
                  {detailExpenses.length} {detailExpenses.length === 1 ? 'log' : 'logs'}
                </span>
              </div>
            }
            bodyStyle={{ padding: '1.05rem 1rem', textAlign: 'center' }}
          >
              <div style={{ margin: '0 0 0.2rem 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.25rem' }}>
                <FoldAmount value={Math.round(totalDetailSpent)} sign="" overridePrecision={0} fontSize="1.8rem" color="var(--text-primary)" />
                {isMultiCurrency && (totalForeignSpent > 0 || totalDomesticSpent > 0) && (
                  <span style={{ fontSize: '0.76rem', fontWeight: 500, color: 'var(--text-secondary)' }}>
                    {totalForeignSpent > 0 && totalDomesticSpent > 0 ? (
                      <span>{formatMoney(totalForeignSpent, undefined, bucketCurrencySymbol)} in local + {formatMoney(totalDomesticSpent)} domestic</span>
                    ) : totalForeignSpent > 0 ? (
                      <span>{formatMoney(totalForeignSpent, undefined, bucketCurrencySymbol)} in local spends</span>
                    ) : (
                      <span>All in {primaryCurrency}</span>
                    )}
                  </span>
                )}
              </div>

              {detailBucket?.type !== 'personal' && !isSolo && (() => {
                const totalPaid = detailPaidByA + detailPaidByB;
                const pctPaidA = totalPaid > 0 ? Math.round((detailPaidByA / totalPaid) * 100) : 50;
                const pctPaidB = totalPaid > 0 ? 100 - pctPaidA : 50;

                const totalShare = detailShareA + detailShareB;
                const pctShareA = totalShare > 0 ? Math.round((detailShareA / totalShare) * 100) : 50;
                const pctShareB = totalShare > 0 ? 100 - pctShareA : 50;

                const netA = detailPaidByA - detailShareA;
                const isSpaceSettled = Math.abs(netA) < 0.5;
                const foreignNetA = isMultiCurrency && totalForeignSpent > 0 ? totalForeignPaidByA - totalForeignShareA : 0;

                const partnerRows = [
                  {
                    key: 'A' as const,
                    name: household.nameA,
                    paid: detailPaidByA,
                    foreignPaid: totalForeignPaidByA,
                    share: detailShareA,
                    foreignShare: totalForeignShareA,
                    targetPct: pctShareA,
                  },
                  {
                    key: 'B' as const,
                    name: household.nameB,
                    paid: detailPaidByB,
                    foreignPaid: totalForeignPaidByB,
                    share: detailShareB,
                    foreignShare: totalForeignShareB,
                    targetPct: pctShareB,
                  },
                ];

                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem', borderTop: '1px solid var(--fold-divider)', paddingTop: '0.9rem', marginTop: '0.7rem', textAlign: 'left' }}>
                    {/* Space Balance Headline + Dual Avatars */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.12rem', minWidth: 0 }}>
                        <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                          {isSpaceSettled ? 'Space Balance' : netA > 0 ? `${household.nameB} owes ${household.nameA}` : `${household.nameA} owes ${household.nameB}`}
                        </span>
                        {isSpaceSettled ? (
                          <span style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--semantic-positive)', fontFamily: 'var(--font-title)', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                            <CheckCircle2 size={15} /> All settled
                          </span>
                        ) : (
                          <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.45rem', flexWrap: 'wrap' }}>
                            <FoldAmount value={Math.round(Math.abs(netA))} sign="" overridePrecision={0} fontSize="1.25rem" color="var(--text-primary)" />
                            {Math.abs(foreignNetA) > 0.5 && (
                              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                                (≈ {formatMoney(Math.abs(foreignNetA), undefined, bucketCurrencySymbol)})
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                        <div style={{
                          width: '28px', height: '28px', borderRadius: '50%',
                          background: partnerAColor, color: '#ffffff',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontWeight: 700, fontSize: '0.72rem', border: '2px solid var(--bg-card)'
                        }}>
                          {household.nameA ? household.nameA[0] : 'A'}
                        </div>
                        <div style={{
                          width: '28px', height: '28px', borderRadius: '50%',
                          background: 'var(--bg-well)', color: 'var(--text-primary)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontWeight: 700, fontSize: '0.72rem', border: '2px solid var(--bg-card)',
                          marginLeft: '-8px', position: 'relative', zIndex: 1
                        }}>
                          {household.nameB ? household.nameB[0] : 'B'}
                        </div>
                      </div>
                    </div>

                    {/* Fold Proportional Split Tray */}
                    <div
                      style={{
                        background: 'var(--bg-well)',
                        border: '1px solid var(--border-color)',
                        borderRadius: '14px',
                        padding: '0.38rem',
                        display: 'flex',
                        gap: '0.35rem',
                        width: '100%',
                      }}
                    >
                      {[
                        { key: 'A', name: household.nameA, pct: pctPaidA, highlight: detailPaidByA >= detailPaidByB },
                        { key: 'B', name: household.nameB, pct: pctPaidB, highlight: detailPaidByB > detailPaidByA },
                      ].map((seg) => (
                        <div key={seg.key} style={{ flex: `${Math.max(seg.pct, 18)} 1 0%`, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                          <span style={{
                            alignSelf: 'flex-start',
                            maxWidth: '100%',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                            padding: '0.1rem 0.42rem',
                            borderRadius: '6px 6px 0 0',
                            background: seg.highlight ? partnerAColor : 'var(--border-color)',
                            color: seg.highlight ? '#ffffff' : 'var(--text-primary)',
                            fontSize: '0.58rem',
                            fontWeight: 700,
                            lineHeight: 1.2,
                          }}>
                            {seg.name}
                          </span>
                          <div style={{
                            width: '100%',
                            borderRadius: '0 8px 8px 8px',
                            padding: '0.3rem 0.25rem',
                            background: seg.highlight ? partnerAColor : partnerBColor,
                            color: '#ffffff',
                            textAlign: 'center',
                            fontSize: '0.72rem',
                            fontWeight: 800,
                            fontVariantNumeric: 'tabular-nums',
                            lineHeight: 1.15,
                          }}>
                            {seg.pct}% paid
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Hairline 2-Row Partner Comparison */}
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      {partnerRows.map((partner, idx) => (
                        <div
                          key={partner.key}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '0.65rem',
                            paddingTop: idx === 0 ? '0.1rem' : '0.6rem',
                            paddingBottom: idx === 0 ? '0.6rem' : '0.05rem',
                            borderTop: idx > 0 ? '1px solid var(--fold-divider)' : 'none',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 }}>
                            <div style={{
                              width: '24px', height: '24px', borderRadius: '50%',
                              background: partner.key === 'A' ? partnerAColor : 'var(--bg-well)',
                              color: partner.key === 'A' ? '#ffffff' : 'var(--text-primary)',
                              border: partner.key === 'A' ? 'none' : '1px solid var(--border-color)',
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                              fontSize: '0.66rem', fontWeight: 700, flexShrink: 0,
                            }}>
                              {partner.name ? partner.name[0] : partner.key}
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.06rem', minWidth: 0 }}>
                              <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {partner.name}
                              </span>
                              <span style={{ fontSize: '0.64rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                                Share {formatAmount(partner.share, partner.foreignShare > 0 ? partner.foreignShare : undefined)} ({partner.targetPct}%)
                              </span>
                            </div>
                          </div>

                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.06rem', flexShrink: 0 }}>
                            <FoldAmount value={Math.round(partner.paid)} sign="" overridePrecision={0} fontSize="0.92rem" color="var(--text-primary)" />
                            {isMultiCurrency && partner.foreignPaid > 0 && (
                              <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                                {formatMoney(partner.foreignPaid, undefined, bucketCurrencySymbol)}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </FoldWidget>

            {/* Category Breakdown */}
            {totalDetailSpent > 0 && (
              <FoldWidget
                icon={<PieChart size={15} />}
                title={`Category Breakdown (${formatMonth(selectedMonth)})`}
                bodyStyle={{ padding: '0.95rem 1rem' }}
              >
                <div onClick={(e) => e.stopPropagation()}>
                  <CategoryProgressList
                    key={`${selectedMonth}-${bucketId}`}
                    data={chartPoints}
                    cSign={cSign}
                    onItemClick={(item) => item.id && setDrillCategoryId(item.id)}
                  />
                </div>
              </FoldWidget>
            )}

            {/* Scoped Transaction List */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              <FoldWidget
                icon={<Receipt size={15} />}
                title={`Transactions (${formatMonth(selectedMonth)})`}
                rightAction={
                  <span className="fold-tag-pill tabular" style={{ background: 'var(--bg-card)' }}>
                    {detailExpenses.length} {detailExpenses.length === 1 ? 'item' : 'items'}
                  </span>
                }
              >
                {detailExpenses.length === 0 ? (
                  <div style={{ padding: '1.5rem 1rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                    No transactions recorded in this period.
                  </div>
                ) : (
                  <div>
                    {detailExpenses.slice(0, visibleCount).map((exp, idx, arr) => {
                      const payer = exp.paidBy === currentUser ? 'You' : partnerName;
                      const isOurs = exp.ownership === 'ours';
                      const catIcon = getCategoryIcon(exp.category);
                      const catName = getCategoryName(exp.category);
                      const splitBadge = exp.splitMethod === 'income'
                        ? 'Income'
                        : exp.splitMethod === 'percentage' && exp.splitDetails
                          ? `${exp.splitDetails.A}/${exp.splitDetails.B}`
                          : exp.splitMethod === 'exact'
                            ? 'Exact'
                            : exp.ownership === 'mine'
                              ? 'Personal'
                              : isOurs
                                ? '50/50'
                                : exp.ownership === 'partner'
                                  ? 'Gift'
                                  : exp.ownership;
                      const isLast = idx === arr.length - 1;

                      return (
                        <div
                          key={exp.id}
                          onClick={() => {
                            triggerNativeHaptic('light', isHapticEnabled());
                            setDetailExpenseId(exp.id);
                          }}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            padding: '0.8rem 0.9rem',
                            gap: '0.75rem',
                            borderBottom: isLast ? 'none' : '1px solid var(--fold-divider)',
                            cursor: 'pointer'
                          }}
                        >
                          <div className="fold-icon-squircle" style={{ width: '40px', height: '40px', flexShrink: 0 }}>
                            {(() => {
                              const resolved = !exp.isSettlement ? resolveItemIcon(exp, catIcon) : catIcon;
                              return <CategoryIcon icon={resolved} size={isBrandIconKey(resolved) ? 22 : 18} color="var(--text-primary)" />;
                            })()}
                          </div>

                          {/* Fold 2-Tier Row Body */}
                          <div style={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', gap: '0.32rem' }}>
                            {/* Tier 1: Title left + Payer · Date right */}
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', minWidth: 0 }}>
                              <p style={{
                                fontSize: '0.92rem',
                                fontWeight: 600,
                                color: 'var(--text-primary)',
                                margin: 0,
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                letterSpacing: '-0.01em'
                              }}>
                                {exp.title}
                              </p>
                              <span className="tabular" style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 500, whiteSpace: 'nowrap', flexShrink: 0 }}>
                                {isSolo ? formatDate(exp.date) : `${payer} · ${formatDate(exp.date)}`}
                              </span>
                            </div>

                            {/* Tier 2: Hero Amount left + Category & Split pills right */}
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.55rem', minWidth: 0 }}>
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', flexShrink: 0 }}>
                                <FoldAmount
                                  value={exp.amount}
                                  sign="-"
                                  fontSize="1.15rem"
                                  color={exp.isSettlement ? 'var(--primary)' : 'var(--text-primary)'}
                                />
                                {exp.originalCurrency && exp.originalCurrency !== primaryCurrency && exp.originalAmount !== undefined && (
                                  <span className="tabular" style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: '0.06rem' }}>
                                    Total: {formatMoney(exp.originalAmount, undefined, getCurrencySymbol(exp.originalCurrency))}
                                  </span>
                                )}
                              </div>

                              {!exp.isSettlement && (
                                <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', minWidth: 0 }}>
                                  <span className="fold-tag-pill" style={{ color: 'var(--text-primary)' }}>
                                    {catName}
                                  </span>
                                  {!isSolo && (
                                    <span className="fold-tag-pill">
                                      {splitBadge}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </FoldWidget>

              {detailExpenses.length > INITIAL_SPACE_TX_COUNT && (() => {
                const remaining = detailExpenses.length - visibleCount;
                const nextBatch = Math.min(SPACE_TX_PAGE_SIZE, remaining);
                const isExpanded = visibleCount > INITIAL_SPACE_TX_COUNT;

                return (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    {remaining > 0 ? (
                      <button
                        type="button"
                        className="fold-pill-slate"
                        onClick={() => {
                          triggerNativeHaptic('light', isHapticEnabled());
                          setVisibleCount(prev => prev + SPACE_TX_PAGE_SIZE);
                        }}
                        style={{
                          flex: 1,
                          padding: '0.5rem 0.9rem',
                          fontSize: '0.74rem',
                          justifyContent: 'center',
                          gap: '0.3rem',
                        }}
                      >
                        <ChevronDown size={13} />
                        <span>
                          Load {nextBatch} More ({Math.min(visibleCount, detailExpenses.length)} of {detailExpenses.length})
                        </span>
                      </button>
                    ) : null}

                    {isExpanded && (
                      <button
                        type="button"
                        className="fold-pill-slate"
                        onClick={() => {
                          triggerNativeHaptic('light', isHapticEnabled());
                          setVisibleCount(INITIAL_SPACE_TX_COUNT);
                        }}
                        style={{
                          flex: remaining > 0 ? '0 0 auto' : 1,
                          padding: '0.5rem 0.9rem',
                          fontSize: '0.74rem',
                          justifyContent: 'center',
                          gap: '0.3rem',
                        }}
                      >
                        <ChevronUp size={13} />
                        <span>{remaining > 0 ? 'Collapse' : 'Show Fewer'}</span>
                      </button>
                    )}
                  </div>
                );
              })()}
            </div>

            {shellElement && detailExpenseId && (() => {
              const idx = detailExpenses.findIndex(e => e.id === detailExpenseId);
              const exp = idx >= 0 ? detailExpenses[idx] : null;
              const hasPrev = idx > 0;
              const hasNext = idx >= 0 && idx < detailExpenses.length - 1;

              return (
                <TransactionDetailSheet
                  expense={exp}
                  prevExpense={hasPrev ? detailExpenses[idx - 1] : null}
                  nextExpense={hasNext ? detailExpenses[idx + 1] : null}
                  onClose={() => setDetailExpenseId(null)}
                  hasPrev={hasPrev}
                  hasNext={hasNext}
                  onPrev={() => hasPrev && setDetailExpenseId(detailExpenses[idx - 1].id)}
                  onNext={() => hasNext && setDetailExpenseId(detailExpenses[idx + 1].id)}
                  onEditExpense={onEditExpense}
                  onPreviewReceipt={(url, title) => {
                    setPreviewReceiptUrl(url);
                    setPreviewReceiptTitle(title);
                  }}
                  portalTarget={shellElement}
                />
              );
            })()}
          </div>
        )}

        <ReceiptPreviewModal
          imageUrl={previewReceiptUrl}
          onClose={() => setPreviewReceiptUrl(null)}
          title={previewReceiptTitle}
        />

        <CategoryDetailSheet
          categoryId={drillCategoryId}
          expenses={detailExpenses}
          titleSuffix={formatMonth(selectedMonth)}
          onClose={() => setDrillCategoryId(null)}
          onEditExpense={onEditExpense}
        />
    </div>
  );
};
