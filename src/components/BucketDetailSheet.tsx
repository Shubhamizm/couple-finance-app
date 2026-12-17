import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useApp, CategoryIcon } from '../context/AppContext';
import { UI_TERMINOLOGY, getCurrencySymbol } from '../constants/appConfig';
import { 
  PieChart,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  Edit2,
  Trash2,
  Plus,
  CheckCircle2,
  Paperclip
} from 'lucide-react';
import { CategoryProgressList } from './CategoryProgressList';
import { FoldAmount } from './FoldAmount';
import { ReceiptPreviewModal } from './ReceiptPreviewModal';

interface BucketDetailSheetProps {
  bucketId: string | null;
  onClose: () => void;
  onAddTransaction?: (bucketId: string) => void;
  onEditExpense?: (expenseId: string) => void;
}

export const BucketDetailSheet: React.FC<BucketDetailSheetProps> = ({ 
  bucketId, 
  onClose, 
  onAddTransaction,
  onEditExpense
}) => {
  const { 
    currentUser,
    household, 
    expenses, 
    buckets, 
    accounts,
    toggleBucketStatus,
    deleteExpense,
    showConfirm,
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
  const [showAllTransactions, setShowAllTransactions] = useState<boolean>(false);
  const [detailExpenseId, setDetailExpenseId] = useState<string | null>(null);
  const [isMounted, setIsMounted] = useState<boolean>(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    setShowAllTransactions(false);
    setDetailExpenseId(null);
  }, [bucketId, selectedMonth]);

  const shellElement = isMounted ? (document.querySelector('.mobile-shell') || document.body) : null;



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
  const isPersonal = detailBucket?.type === 'personal';

  const primaryCurrency = household.primaryCurrencyCode || 'INR';
  const bucketCurrency = detailBucket?.currency || primaryCurrency;
  const isMultiCurrency = bucketCurrency !== primaryCurrency;
  const bucketCurrencySymbol = getCurrencySymbol(bucketCurrency);

  // Extract all unique months from expenses scoped to this bucket (excluding settlements)
  const uniqueMonths = Array.from(
    new Set(
      visibleExpenses
        .filter(e => e.bucketId === bucketId && !e.isSettlement && e.date && (isPersonal ? true : e.visibility === 'shared'))
        .map(e => e.date.substring(0, 7))
    )
  ).sort((a, b) => b.localeCompare(a));

  const formatMonth = (mStr: string) => {
    if (mStr === 'all') return 'All Time';
    const [year, month] = mStr.split('-');
    const date = new Date(parseInt(year), parseInt(month) - 1, 1);
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  };

  // Scoped expenses for this bucket (excluding settlements), newest first
  const detailExpenses = (bucketId 
    ? visibleExpenses.filter(e => e.bucketId === bucketId && !e.isSettlement && (isPersonal ? true : e.visibility === 'shared') && (selectedMonth === 'all' || e.date.startsWith(selectedMonth)))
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

    if (e.splitMethod === 'equal') {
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
    } else if (e.splitMethod === 'none') {
      if (e.paidBy === 'A') {
        expShareRatioA = 1;
        expShareRatioB = 0;
      } else {
        expShareRatioA = 0;
        expShareRatioB = 1;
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

  // Scoped category breakdown chart calculation
  const getCategoryChartPoints = () => {
    const categorySpentMap: Record<string, number> = {};
    const categoryCountMap: Record<string, number> = {};
    
    detailExpenses.forEach((e) => {
      categorySpentMap[e.category] = (categorySpentMap[e.category] || 0) + e.amount;
      categoryCountMap[e.category] = (categoryCountMap[e.category] || 0) + 1;
    });

    return Object.entries(categorySpentMap)
      .map(([category, amount]) => ({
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
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }} className="animate-fade-in">
      {detailBucket && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
          
          {/* Header Card */}
          <div className="fold-well" style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
            <div className="fold-inner-card" style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '0.65rem',
              padding: '0.9rem 1rem',
            }}>
              <div style={{ display: 'flex', gap: '0.85rem', alignItems: 'center' }}>
                <div className="fold-icon-squircle" style={{ width: '44px', height: '44px' }}>
                  <CategoryIcon icon={detailBucket.icon || '📂'} size={20} color="var(--text-primary)" />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1 }}>
                  <h3 style={{
                    fontSize: '1.05rem',
                    fontWeight: 700,
                    color: 'var(--text-primary)',
                    margin: 0,
                    fontFamily: 'var(--font-title)',
                    letterSpacing: '-0.01em'
                  }}>
                    {detailBucket.name}
                  </h3>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginTop: '0.25rem', flexWrap: 'wrap' }}>
                    <span className="fold-tag-pill">
                      {detailBucket.status === 'active' ? `Active ${UI_TERMINOLOGY.bucket}` : 'Closed / Past'}
                    </span>
                    {(() => {
                      const totalCount = visibleExpenses.filter(e => e.bucketId === bucketId && !e.isSettlement && (isPersonal ? true : e.visibility === 'shared')).length;
                      return (
                        <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                          • {totalCount} {totalCount === 1 ? 'transaction' : 'transactions'}
                        </span>
                      );
                    })()}
                  </div>
                </div>
              </div>

              {detailBucket.description && (
                <p style={{
                  fontSize: '0.78rem',
                  color: 'var(--text-secondary)',
                  margin: 0,
                  paddingTop: '0.55rem',
                  borderTop: '1px solid var(--fold-divider)',
                  lineHeight: 1.4
                }}>
                  {detailBucket.description}
                </p>
              )}
            </div>

            {detailBucket.status === 'active' && (
              <button
                type="button"
                onClick={() => onAddTransaction?.(detailBucket.id)}
                className="fold-pill-navy"
                style={{
                  width: '100%',
                  padding: '0.72rem 1rem',
                  fontSize: '0.82rem',
                  justifyContent: 'center',
                  gap: '0.45rem',
                }}
              >
                <Plus size={15} />
                <span>Add Log in this Space</span>
              </button>
            )}
          </div>

            {/* Scoped Breakdown & Month Picker */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', padding: '0 0.2rem' }}>
              <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 600 }}>Scoped breakdown &amp; transactions</span>
              
              {/* Styled Month Selector Capsule */}
              <div style={{ 
                display: 'inline-flex', 
                alignItems: 'center', 
                gap: '0.35rem', 
                background: 'var(--bg-card)', 
                color: 'var(--text-primary)', 
                padding: '0.34rem 0.8rem', 
                borderRadius: '9999px', 
                fontSize: '0.72rem', 
                fontWeight: 700, 
                fontFamily: 'var(--font-sans)',
                position: 'relative', 
                border: '1px solid var(--border-color)',
                cursor: 'pointer',
              }}>
                <select 
                  value={selectedMonth} 
                  onChange={(e) => setSelectedMonth(e.target.value)} 
                  style={{ position: 'absolute', inset: 0, opacity: 0, width: '100%', height: '100%', cursor: 'pointer' }}
                >
                  <option value="all">All Time</option>
                  {uniqueMonths.map(m => (
                    <option key={m} value={m}>{formatMonth(m)}</option>
                  ))}
                </select>
                <span>{selectedMonth === 'all' ? 'All Time' : formatMonth(selectedMonth)}</span>
                <ChevronDown size={11} style={{ color: 'var(--text-secondary)' }} />
              </div>
            </div>

            {/* Close / Reopen Toggle Button */}
            {detailBucket.id !== 'b-1' && (
              <button
                type="button"
                className="fold-pill-slate"
                onClick={() => {
                  toggleBucketStatus(detailBucket.id);
                  onClose();
                }}
                style={{ 
                  width: '100%',
                  justifyContent: 'center',
                  fontSize: '0.75rem', 
                  padding: '0.52rem 0.9rem', 
                  color: detailBucket.status === 'active' ? 'var(--semantic-negative)' : 'var(--semantic-positive)',
                  border: detailBucket.status === 'active' ? '1px solid var(--semantic-negative-border)' : '1px solid var(--semantic-positive-border)',
                  background: detailBucket.status === 'active' ? 'var(--semantic-negative-bg)' : 'var(--semantic-positive-bg)'
                }}
              >
                {detailBucket.status === 'active' ? `Archive & Close ${UI_TERMINOLOGY.bucket}` : `Restore & Reopen ${UI_TERMINOLOGY.bucket}`}
              </button>
            )}

            {/* Total Spent & Contributions Card (Fold Nested Well) */}
            <div className="fold-well" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.1rem 0.35rem 0 0.35rem' }}>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Total Spent ({formatMonth(selectedMonth)})
                </span>
                <span className="fold-tag-pill">
                  {detailExpenses.length} {detailExpenses.length === 1 ? 'log' : 'logs'}
                </span>
              </div>
              <div className="fold-inner-card" style={{ padding: '1.05rem 1rem', textAlign: 'center' }}>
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
              </div>
            </div>

            {/* Category Breakdown */}
            {totalDetailSpent > 0 && (
              <div className="fold-well" style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                <div style={{ padding: '0.15rem 0.35rem 0 0.35rem' }}>
                  <h4 style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>
                    <PieChart size={14} style={{ color: 'var(--text-primary)' }} />
                    <span>Category Breakdown ({formatMonth(selectedMonth)})</span>
                  </h4>
                </div>
                <div className="fold-inner-card" style={{ padding: '0.95rem 1rem' }} onClick={(e) => e.stopPropagation()}>
                  <CategoryProgressList
                    key={`${selectedMonth}-${bucketId}`}
                    data={chartPoints}
                    cSign={cSign}
                  />
                </div>
              </div>
            )}

            {/* Scoped Transaction List (Fold Nested Well + Hairline Rows) */}
            <div className="fold-well" style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.15rem 0.35rem 0 0.35rem' }}>
                <h4 style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>
                  Transactions ({formatMonth(selectedMonth)})
                </h4>
                <span className="tabular" style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                  {detailExpenses.length} {detailExpenses.length === 1 ? 'item' : 'items'}
                </span>
              </div>

              {detailExpenses.length === 0 ? (
                <div className="fold-inner-card" style={{ padding: '1.5rem 1rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                  No transactions recorded in this period.
                </div>
              ) : (
                <>
                  <div className="fold-inner-card" style={{ overflow: 'hidden' }}>
                    {(showAllTransactions ? detailExpenses : detailExpenses.slice(0, 6)).map((exp, idx, arr) => {
                      const payer = exp.paidBy === currentUser ? 'You' : partnerName;
                      const isOurs = exp.ownership === 'ours';
                      const catIcon = getCategoryIcon(exp.category);
                      const acc = exp.accountId ? accounts.find(a => a.id === exp.accountId) : null;
                      const splitBadge = exp.splitMethod === 'income'
                        ? 'Income'
                        : exp.splitMethod === 'percentage' && exp.splitDetails
                          ? `${exp.splitDetails.A}/${exp.splitDetails.B}`
                          : exp.splitMethod === 'exact'
                            ? 'Exact'
                            : exp.ownership === 'mine'
                              ? 'Private'
                              : isOurs
                                ? '50/50'
                                : exp.ownership;
                      const isLast = idx === arr.length - 1;

                      return (
                        <div
                          key={exp.id}
                          onClick={() => setDetailExpenseId(exp.id)}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            padding: '0.8rem 0.9rem',
                            gap: '0.75rem',
                            borderBottom: isLast ? 'none' : '1px solid var(--fold-divider)',
                            cursor: 'pointer'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0, flex: 1 }}>
                            <div className="fold-icon-squircle" style={{ width: '40px', height: '40px' }}>
                              <CategoryIcon icon={catIcon} size={18} color="var(--text-primary)" />
                            </div>
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <p style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {exp.title}
                              </p>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginTop: '0.18rem', flexWrap: 'wrap' }}>
                                <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                                  {isSolo ? formatDate(exp.date) : `${payer} · ${formatDate(exp.date)}`}
                                </span>
                                {!isSolo && (
                                  <span className="fold-tag-pill">
                                    {splitBadge}
                                  </span>
                                )}
                                {acc && (
                                  <span className="fold-tag-pill">
                                    <CategoryIcon icon={acc.icon || '💳'} size={11} color="var(--text-secondary)" />
                                    <span>{acc.name}</span>
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div style={{ textAlign: 'right', flexShrink: 0 }}>
                            <FoldAmount
                              value={exp.amount}
                              sign="-"
                              fontSize="0.95rem"
                              color={exp.isSettlement ? 'var(--primary)' : 'var(--text-primary)'}
                            />
                            {exp.originalCurrency && exp.originalCurrency !== (household.primaryCurrencyCode || 'INR') && exp.originalAmount !== undefined && (
                              <span className="tabular" style={{ fontSize: '0.66rem', color: 'var(--text-muted)', display: 'block', marginTop: '0.05rem' }}>
                                {formatMoney(exp.originalAmount, undefined, getCurrencySymbol(exp.originalCurrency))}
                              </span>
                            )}
                            {!exp.originalCurrency && isMultiCurrency && (
                              <span style={{ fontSize: '0.62rem', color: 'var(--accent)', fontWeight: 600, display: 'block', marginTop: '0.05rem' }}>
                                {primaryCurrency} direct
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {detailExpenses.length > 6 && (
                    <button
                      type="button"
                      className="fold-pill-slate"
                      onClick={() => setShowAllTransactions(!showAllTransactions)}
                      style={{
                        width: '100%',
                        padding: '0.5rem 0.9rem',
                        fontSize: '0.74rem',
                        justifyContent: 'center',
                        gap: '0.3rem'
                      }}
                    >
                      {showAllTransactions ? (
                        <>
                          <ChevronUp size={13} />
                          <span>Show Fewer</span>
                        </>
                      ) : (
                        <>
                          <ChevronDown size={13} />
                          <span>Show All {detailExpenses.length} Transactions</span>
                        </>
                      )}
                    </button>
                  )}
                </>
              )}
            </div>

            {shellElement && detailExpenseId && (() => {
              const idx = detailExpenses.findIndex(e => e.id === detailExpenseId);
              const exp = idx >= 0 ? detailExpenses[idx] : null;
              if (!exp) return null;
              const payer = exp.paidBy === currentUser ? 'You' : partnerName;
              const hasPrev = idx > 0;
              const hasNext = idx < detailExpenses.length - 1;

              return createPortal(
                <>
                  <div className="bottom-sheet-backdrop show" onClick={() => setDetailExpenseId(null)} style={{ zIndex: 120 }} />
                  <div className="bottom-sheet-panel show" style={{ padding: '1rem 1.15rem 1.75rem 1.15rem', zIndex: 121 }} onClick={(e) => e.stopPropagation()}>
                    <div className="bottom-sheet-grab" />
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
                      <button
                        type="button"
                        onClick={() => setDetailExpenseId(null)}
                        style={{ background: 'none', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 700, fontSize: '0.82rem', padding: '0.2rem' }}
                      >
                        <ArrowLeft size={18} />
                        <span>Close</span>
                      </button>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <button
                          type="button"
                          disabled={!hasPrev}
                          onClick={() => hasPrev && setDetailExpenseId(detailExpenses[idx - 1].id)}
                          style={{ background: 'var(--bg-well)', border: '1px solid var(--border-color)', borderRadius: '10px', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-primary)', opacity: hasPrev ? 1 : 0.35, cursor: hasPrev ? 'pointer' : 'default' }}
                          aria-label="Previous transaction"
                        >
                          <ChevronLeft size={16} />
                        </button>
                        <button
                          type="button"
                          disabled={!hasNext}
                          onClick={() => hasNext && setDetailExpenseId(detailExpenses[idx + 1].id)}
                          style={{ background: 'var(--bg-well)', border: '1px solid var(--border-color)', borderRadius: '10px', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-primary)', opacity: hasNext ? 1 : 0.35, cursor: hasNext ? 'pointer' : 'default' }}
                          aria-label="Next transaction"
                        >
                          <ChevronRight size={16} />
                        </button>
                      </div>
                    </div>

                    <div className="fold-well" style={{ marginBottom: '0.9rem' }}>
                      <div className="fold-inner-card" style={{ overflow: 'hidden' }}>
                        <div style={{ padding: '1.25rem 1rem 1.05rem 1rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
                          <FoldAmount
                            value={exp.amount}
                            sign="-"
                            fontSize="2.05rem"
                            color="var(--text-primary)"
                          />
                          <div className="fold-tag-pill" style={{ padding: '0.28rem 0.72rem', fontSize: '0.72rem' }}>
                            <CategoryIcon icon={getCategoryIcon(exp.category)} size={13} color="var(--text-secondary)" />
                            <span>{getCategoryName(exp.category)}</span>
                          </div>
                          <div style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)' }}>{exp.title}</div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap', justifyContent: 'center' }}>
                            <span>{formatDate(exp.date)}</span>
                            <span>·</span>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.22rem' }}>
                              <CategoryIcon icon={detailBucket.icon || '📂'} size={11} color="var(--text-muted)" />
                              <span>{detailBucket.name}</span>
                            </span>
                          </div>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', borderTop: '1px solid var(--fold-divider)' }}>
                          <div style={{ padding: '0.7rem 0.95rem', borderRight: '1px solid var(--fold-divider)' }}>
                            <div style={{ fontSize: '0.6rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)' }}>Paid By</div>
                            <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)', marginTop: '0.1rem' }}>{payer}</div>
                          </div>
                          <div style={{ padding: '0.7rem 0.95rem' }}>
                            <div style={{ fontSize: '0.6rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)' }}>Split</div>
                            <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)', marginTop: '0.1rem', textTransform: 'capitalize' }}>
                              {exp.splitMethod === 'percentage' && exp.splitDetails ? `${exp.splitDetails.A}/${exp.splitDetails.B}` : exp.splitMethod}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {exp.notes && (
                      <div style={{ padding: '0.65rem 0.85rem', borderRadius: '14px', background: 'var(--bg-well)', border: '1px solid var(--border-color)', fontSize: '0.76rem', color: 'var(--text-secondary)', marginBottom: '0.85rem' }}>
                        {exp.notes}
                      </div>
                    )}

                    <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
                      {onEditExpense && (
                        <button
                          type="button"
                          className="fold-pill-navy"
                          style={{ flex: 1, justifyContent: 'center', padding: '0.7rem 1rem', fontSize: '0.8rem' }}
                          onClick={() => {
                            const id = exp.id;
                            setDetailExpenseId(null);
                            onEditExpense(id);
                          }}
                        >
                          <Edit2 size={14} />
                          <span>Edit Expense</span>
                        </button>
                      )}
                      {exp.receipt && (
                        <button
                          type="button"
                          className="fold-pill-slate"
                          style={{ padding: '0.7rem 0.9rem', fontSize: '0.8rem' }}
                          onClick={() => {
                            setPreviewReceiptUrl(exp.receipt || null);
                            setPreviewReceiptTitle(exp.title);
                          }}
                        >
                          <Paperclip size={14} />
                          <span>Receipt</span>
                        </button>
                      )}
                      <button
                        type="button"
                        className="fold-pill-slate"
                        style={{ padding: '0.7rem 0.9rem', color: 'var(--semantic-negative)', border: '1px solid var(--semantic-negative-border)', background: 'var(--semantic-negative-bg)' }}
                        onClick={async () => {
                          const ok = await showConfirm('Delete Transaction?', `Remove "${exp.title}" (${formatMoney(exp.amount)})?`, 'Delete', 'Cancel', true);
                          if (ok) {
                            deleteExpense(exp.id);
                            setDetailExpenseId(null);
                          }
                        }}
                        aria-label="Delete transaction"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </>,
                shellElement
              );
            })()}
          </div>
        )}

        <ReceiptPreviewModal
          imageUrl={previewReceiptUrl}
          onClose={() => setPreviewReceiptUrl(null)}
          title={previewReceiptTitle}
        />
    </div>
  );
};
