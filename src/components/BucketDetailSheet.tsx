import React, { useState } from 'react';
import { useApp, CategoryIcon } from '../context/AppContext';
import { UI_TERMINOLOGY, getCurrencySymbol } from '../constants/appConfig';
import { 
  PieChart,
  ChevronDown,
  Plus
} from 'lucide-react';
import { CategoryProgressList } from './CategoryProgressList';

interface BucketDetailSheetProps {
  bucketId: string | null;
  onClose: () => void;
  onAddTransaction?: (bucketId: string) => void;
}

export const BucketDetailSheet: React.FC<BucketDetailSheetProps> = ({ 
  bucketId, 
  onClose, 
  onAddTransaction
}) => {
  const { 
    currentUser,
    household, 
    expenses, 
    buckets, 
    toggleBucketStatus,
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

  // Scoped expenses for this bucket (excluding settlements)
  const detailExpenses = bucketId 
    ? visibleExpenses.filter(e => e.bucketId === bucketId && !e.isSettlement && (isPersonal ? true : e.visibility === 'shared') && (selectedMonth === 'all' || e.date.startsWith(selectedMonth)))
    : [];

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

  const partnerAColor = 'var(--accent)';
  const partnerBColor = 'var(--text-primary)';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }} className="animate-fade-in">
      {detailBucket && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          
          {/* Header Card */}
          <div className="glass-panel" style={{ 
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'center', 
            padding: '0.85rem 1rem', 
            background: 'var(--bg-card)',
            border: 'var(--border-weight, 1px) solid var(--border-color)',
            borderRadius: 'var(--radius-lg)'
          }}>
            <div style={{ display: 'flex', gap: '0.85rem', alignItems: 'center' }}>
              {/* Rounded Square Icon Container */}
              <div style={{
                width: '52px',
                height: '52px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: `${detailBucket.color}15`,
                border: `1.5px solid ${detailBucket.color}25`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.65rem',
                flexShrink: 0
              }}>
                <CategoryIcon icon={detailBucket.icon || '📂'} size={28} />
              </div>
              
              <div style={{ display: 'flex', flexDirection: 'column' }}>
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
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginTop: '0.25rem' }}>
                  <span 
                    className={`badge ${detailBucket.status === 'active' ? 'badge-ours' : 'badge-mine'}`} 
                    style={{ 
                      fontSize: '0.62rem', 
                      padding: '0.1rem 0.4rem',
                      borderRadius: 'var(--radius-sm)',
                      margin: 0
                    }}
                  >
                    {detailBucket.status === 'active' ? `Active ${UI_TERMINOLOGY.bucket}` : 'Closed / Past'}
                  </span>
                  {(() => {
                    const totalCount = visibleExpenses.filter(e => e.bucketId === bucketId && !e.isSettlement && (isPersonal ? true : e.visibility === 'shared')).length;
                    return (
                      <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                        • {totalCount} {totalCount === 1 ? 'transaction' : 'transactions'}
                      </span>
                    );
                  })()}
                </div>
              </div>
            </div>
          </div>

            <>
            {detailBucket.status === 'active' && (
              <button
                type="button"
                onClick={() => onAddTransaction?.(detailBucket.id)}
                className="btn btn-primary hover-scale"
                style={{
                  width: '100%',
                  padding: '0.75rem',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  background: 'var(--accent)',
                  color: '#faf7f2',
                  border: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.45rem',
                  cursor: 'pointer',
                  boxShadow: 'var(--shadow-sm)',
                  fontFamily: 'var(--font-sans)',
                  letterSpacing: '0.01em',
                  marginTop: '0.1rem',
                  marginBottom: '0.2rem'
                }}
              >
                <Plus size={15} style={{ color: '#faf7f2' }} />
                <span>Add Log in this Space</span>
              </button>
            )}

            {/* Description & Month Picker in one row */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Scoped breakdown & transactions</span>
              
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
                  <option value="all">All Time</option>
                  {uniqueMonths.map(m => (
                    <option key={m} value={m}>{formatMonth(m)}</option>
                  ))}
                </select>
                <span>{selectedMonth === 'all' ? 'All Time' : formatMonth(selectedMonth)}</span>
                <ChevronDown size={11} style={{ color: 'var(--text-secondary)', opacity: 0.8 }} />
              </div>
            </div>

            {detailBucket.description && (
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', background: 'rgba(255,255,255,0.02)', padding: '0.65rem 0.85rem', borderRadius: 'var(--radius-md)', border: 'var(--border-weight, 1px) solid var(--border-color)', marginTop: '-0.75rem' }}>
                {detailBucket.description}
              </p>
            )}

            {/* Close / Reopen Toggle Button */}
            {detailBucket.id !== 'b-1' && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  toggleBucketStatus(detailBucket.id);
                  onClose();
                }}
                style={{ 
                  fontSize: '0.75rem', 
                  padding: '0.5rem', 
                  borderRadius: 'var(--radius-full)', 
                  color: detailBucket.status === 'active' ? 'var(--coral)' : 'var(--primary)',
                  border: detailBucket.status === 'active' ? 'var(--border-weight, 1px) solid rgba(244,63,94,0.15)' : 'var(--border-weight, 1px) solid rgba(16,185,129,0.15)',
                  background: detailBucket.status === 'active' ? 'rgba(244,63,94,0.03)' : 'rgba(16,185,129,0.03)'
                }}
              >
                {detailBucket.status === 'active' ? `Archive & Close ${UI_TERMINOLOGY.bucket}` : `Restore & Reopen ${UI_TERMINOLOGY.bucket}`}
              </button>
            )}

            {/* Total Spent & Contributions Card */}
            <div className="net-total-card" style={{ padding: '1.25rem 1rem' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Total Spent ({formatMonth(selectedMonth)})</span>
              <h3 style={{ fontSize: '1.6rem', fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'var(--font-sans)', margin: '0.1rem 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.2rem' }}>
                <span>{formatMoney(totalDetailSpent)}</span>
                {isMultiCurrency && (totalForeignSpent > 0 || totalDomesticSpent > 0) && (
                  <span style={{ fontSize: '0.8rem', fontWeight: 500, color: 'var(--text-secondary)' }}>
                    {totalForeignSpent > 0 && totalDomesticSpent > 0 ? (
                      <span>{formatMoney(totalForeignSpent, undefined, bucketCurrencySymbol)} in local + {formatMoney(totalDomesticSpent)} domestic</span>
                    ) : totalForeignSpent > 0 ? (
                      <span>{formatMoney(totalForeignSpent, undefined, bucketCurrencySymbol)} in local spends</span>
                    ) : (
                      <span>All in {primaryCurrency}</span>
                    )}
                  </span>
                )}
              </h3>

              {detailBucket?.type !== 'personal' && !isSolo && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', borderTop: 'var(--border-weight, 1px) solid rgba(255,255,255,0.06)', paddingTop: '1rem', marginTop: '0.4rem' }}>
                  {/* Payments Made Section */}
                  {(() => {
                    const totalPaid = detailPaidByA + detailPaidByB;
                    const pctPaidA = totalPaid > 0 ? (detailPaidByA / totalPaid) * 100 : 0;
                    const pctPaidB = totalPaid > 0 ? (detailPaidByB / totalPaid) * 100 : 0;

                    return (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 700 }}>Payments Made</span>
                          <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>Total: {formatAmount(totalPaid, totalForeignSpent > 0 ? totalForeignSpent : undefined)}</span>
                        </div>
                        
                        {/* Horizontal Bar */}
                        <div style={{ width: '100%', height: '8px', background: 'var(--bg-opacity-08)', borderRadius: 'var(--radius-full)', overflow: 'hidden', display: 'flex' }}>
                          {pctPaidA > 0 && (
                            <div style={{ 
                              width: `${pctPaidA}%`, 
                              height: '100%', 
                              background: partnerAColor, 
                              transition: 'width 0.3s ease',
                              borderRight: pctPaidB > 0 ? '1.5px solid var(--bg-card)' : 'none'
                            }} />
                          )}
                          {pctPaidB > 0 && (
                            <div style={{ 
                              width: `${pctPaidB}%`, 
                              height: '100%', 
                              background: partnerBColor, 
                              transition: 'width 0.3s ease' 
                            }} />
                          )}
                          {totalPaid === 0 && (
                            <div style={{ width: '100%', height: '100%', background: 'var(--bg-opacity-08)' }} />
                          )}
                        </div>

                        {/* Labels & Values */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', fontSize: '0.65rem', marginTop: '0.1rem' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                            <span style={{ fontWeight: 700, color: partnerAColor }}>{household.nameA}</span>
                            <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{formatAmount(detailPaidByA, totalForeignPaidByA > 0 ? totalForeignPaidByA : undefined)}</span>
                            <span style={{ fontSize: '0.55rem', color: 'var(--text-muted)' }}>{pctPaidA.toFixed(0)}% paid</span>
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                            <span style={{ fontWeight: 700, color: partnerBColor }}>{household.nameB}</span>
                            <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{formatAmount(detailPaidByB, totalForeignPaidByB > 0 ? totalForeignPaidByB : undefined)}</span>
                            <span style={{ fontSize: '0.55rem', color: 'var(--text-muted)' }}>{pctPaidB.toFixed(0)}% paid</span>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Divider line */}
                  <div style={{ borderTop: 'var(--border-weight, 1px) dashed var(--border-color)', margin: '0.1rem 0' }} />

                  {/* Split Share Section */}
                  {(() => {
                    const totalShare = detailShareA + detailShareB;
                    const pctShareA = totalShare > 0 ? (detailShareA / totalShare) * 100 : 0;
                    const pctShareB = totalShare > 0 ? (detailShareB / totalShare) * 100 : 0;

                    return (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 700 }}>Split Share (Responsibility)</span>
                          <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>Total: {formatAmount(totalShare, totalForeignSpent > 0 ? totalForeignSpent : undefined)}</span>
                        </div>
                        
                        {/* Horizontal Bar */}
                        <div style={{ width: '100%', height: '8px', background: 'var(--bg-opacity-08)', borderRadius: 'var(--radius-full)', overflow: 'hidden', display: 'flex' }}>
                          {pctShareA > 0 && (
                            <div style={{ 
                              width: `${pctShareA}%`, 
                              height: '100%', 
                              background: partnerAColor, 
                              opacity: 0.85,
                              transition: 'width 0.3s ease',
                              borderRight: pctShareB > 0 ? '1.5px solid var(--bg-card)' : 'none'
                            }} />
                          )}
                          {pctShareB > 0 && (
                            <div style={{ 
                              width: `${pctShareB}%`, 
                              height: '100%', 
                              background: partnerBColor, 
                              opacity: 0.85,
                              transition: 'width 0.3s ease' 
                            }} />
                          )}
                          {totalShare === 0 && (
                            <div style={{ width: '100%', height: '100%', background: 'var(--bg-opacity-08)' }} />
                          )}
                        </div>

                        {/* Labels & Values */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', fontSize: '0.65rem', marginTop: '0.1rem' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                            <span style={{ fontWeight: 700, color: partnerAColor }}>{household.nameA}</span>
                            <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{formatAmount(detailShareA, totalForeignShareA > 0 ? totalForeignShareA : undefined)}</span>
                            <span style={{ fontSize: '0.55rem', color: 'var(--text-muted)' }}>{pctShareA.toFixed(0)}% share</span>
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                            <span style={{ fontWeight: 700, color: partnerBColor }}>{household.nameB}</span>
                            <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{formatAmount(detailShareB, totalForeignShareB > 0 ? totalForeignShareB : undefined)}</span>
                            <span style={{ fontSize: '0.55rem', color: 'var(--text-muted)' }}>{pctShareB.toFixed(0)}% share</span>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Divider line */}
                  <div style={{ borderTop: 'var(--border-weight, 1px) dashed var(--border-color)', margin: '0.1rem 0' }} />

                  {/* Who Owes Whom Section */}
                  {(() => {
                    const netA = detailPaidByA - detailShareA;
                    const tolerance = 0.01;
                    
                    let valueText = '';
                    let subValueText = '';
                    let textColor = 'var(--text-primary)';

                    if (Math.abs(netA) < tolerance) {
                      valueText = 'Settled Up ✓';
                      textColor = '#10b981';
                    } else if (netA > 0) {
                      valueText = `${household.nameB} owes ${household.nameA} ${formatMoney(netA)}`;
                      textColor = partnerAColor;
                      if (isMultiCurrency && totalForeignSpent > 0) {
                        const foreignNetA = totalForeignPaidByA - totalForeignShareA;
                        if (Math.abs(foreignNetA) > 0.5) {
                          subValueText = `≈ ${formatMoney(Math.abs(foreignNetA), undefined, bucketCurrencySymbol)}`;
                        }
                      }
                    } else {
                      valueText = `${household.nameA} owes ${household.nameB} ${formatMoney(Math.abs(netA))}`;
                      textColor = partnerBColor;
                      if (isMultiCurrency && totalForeignSpent > 0) {
                        const foreignNetA = totalForeignPaidByA - totalForeignShareA;
                        if (Math.abs(foreignNetA) > 0.5) {
                          subValueText = `≈ ${formatMoney(Math.abs(foreignNetA), undefined, bucketCurrencySymbol)}`;
                        }
                      }
                    }

                    return (
                      <div style={{ 
                        display: 'flex', 
                        justifyContent: 'space-between', 
                        alignItems: 'center', 
                        fontSize: '0.72rem', 
                        fontWeight: 700,
                        marginTop: '0.2rem'
                      }}>
                        <span style={{ color: 'var(--text-secondary)' }}>Space Balance</span>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.1rem' }}>
                          <span style={{ color: textColor, fontWeight: 700 }}>
                            {valueText}
                          </span>
                          {subValueText && (
                            <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                              ({subValueText})
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>





            {/* Category Breakdown (Donut Chart) */}
            {totalDetailSpent > 0 && (
              <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                <h4 style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 700 }}>
                  <PieChart size={14} style={{ color: 'var(--primary)' }} />
                  <span>Category Breakdown ({formatMonth(selectedMonth)})</span>
                </h4>
                
                <div onClick={(e) => e.stopPropagation()}>
                  <CategoryProgressList
                    key={`${selectedMonth}-${bucketId}`}
                    data={chartPoints}
                    cSign={cSign}
                  />
                </div>
              </div>
            )}

            {/* Scoped Transaction List */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <h4 style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 700, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Transactions ({formatMonth(selectedMonth)})</span>
                <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                  {detailExpenses.length} {detailExpenses.length === 1 ? 'item' : 'items'}
                </span>
              </h4>
              
              {detailExpenses.length === 0 ? (
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textAlign: 'center', padding: '1rem' }}>
                  No transactions recorded in this period.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', maxHeight: '180px', overflowY: 'auto' }}>
                  {detailExpenses.map(exp => {
                    const payer = exp.paidBy === currentUser ? 'You' : partnerName;
                    const isOurs = exp.ownership === 'ours';
                    
                    return (
                      <div key={exp.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.6rem 0.25rem', borderBottom: 'var(--border-weight, 1px) solid var(--border-color)' }}>
                        <div>
                          <p style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)' }}>{exp.title}</p>
                          <p style={{ fontSize: '0.6rem', color: 'var(--text-muted)' }}>
                            Paid by {payer} • {formatDate(exp.date)}
                          </p>
                        </div>
                        <div style={{ textTransform: 'capitalize', textAlign: 'right' }}>
                          <span style={{ fontSize: '0.75rem', fontWeight: 700, color: exp.isSettlement ? 'var(--primary)' : 'var(--text-primary)', display: 'block' }}>
                            {formatMoney(exp.amount)}
                          </span>
                          {exp.originalCurrency && exp.originalCurrency !== (household.primaryCurrencyCode || 'INR') && exp.originalAmount !== undefined && (
                            <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', display: 'block', marginTop: '0.05rem' }}>
                              {formatMoney(exp.originalAmount, undefined, getCurrencySymbol(exp.originalCurrency))}
                              {exp.exchangeRate && (
                                <span style={{ fontSize: '0.55rem', marginLeft: '0.2rem', opacity: 0.75 }}>
                                  (≈ {household.currency || '₹'}{(1 / exp.exchangeRate).toFixed(2)})
                                </span>
                              )}
                            </span>
                          )}
                          {!exp.originalCurrency && isMultiCurrency && (
                            <span style={{ fontSize: '0.58rem', color: 'var(--accent)', fontWeight: 600, display: 'block', marginTop: '0.05rem' }}>
                              {primaryCurrency} direct
                            </span>
                          )}
                          <span style={{ display: 'block', fontSize: '0.55rem', color: 'var(--text-muted)' }}>
                            {isOurs ? 'shared' : exp.ownership}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            </>
          </div>
        )}
    </div>
  );
};
