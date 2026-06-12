import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { 
  ArrowUp, 
  ArrowDown, 
  ArrowRightLeft, 
  X, 
  PieChart 
} from 'lucide-react';
import { CategoryProgressList } from './CategoryProgressList';
import { BucketForm } from './BucketForm';

interface BucketDetailSheetProps {
  bucketId: string | null;
  onClose: () => void;
}

export const BucketDetailSheet: React.FC<BucketDetailSheetProps> = ({ bucketId, onClose }) => {
  const { 
    currentUser, 
    household, 
    expenses, 
    buckets, 
    savingsGoals,
    addExpense,
    getBalances, 
    toggleBucketStatus,
    categories
  } = useApp();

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
  const currentUserName = currentUser === 'A' ? household.nameA : household.nameB;

  // Selected month filter for breakdown within this bucket
  const [selectedMonth, setSelectedMonth] = useState<string>('all');

  // Editing state
  const [isEditing, setIsEditing] = useState(false);

  const handleStartEdit = () => {
    setIsEditing(true);
  };

  const detailBucket = bucketId ? buckets.find(b => b.id === bucketId) : null;
  const detailBalances = bucketId ? getBalances(bucketId) : null;
  const linkedGoal = (detailBucket && detailBucket.savingsGoalId)
    ? savingsGoals.find(g => g.id === detailBucket.savingsGoalId)
    : null;

  // Extract all unique months from expenses scoped to this bucket
  const uniqueMonths = Array.from(
    new Set(
      expenses
        .filter(e => e.bucketId === bucketId && e.date && e.visibility === 'shared')
        .map(e => e.date.substring(0, 7))
    )
  ).sort((a, b) => b.localeCompare(a));

  const formatMonth = (mStr: string) => {
    if (mStr === 'all') return 'All Time';
    const [year, month] = mStr.split('-');
    const date = new Date(parseInt(year), parseInt(month) - 1, 1);
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  };

  // Scoped expenses for this bucket
  const detailExpenses = bucketId 
    ? expenses.filter(e => e.bucketId === bucketId && (selectedMonth === 'all' || e.date.startsWith(selectedMonth)))
    : [];

  const totalDetailSpent = detailExpenses
    .filter(e => e.visibility === 'shared')
    .reduce((sum, e) => sum + e.amount, 0);

  const detailPaidByA = detailExpenses
    .filter(e => e.visibility === 'shared' && !e.isSettlement && e.paidBy === 'A')
    .reduce((sum, e) => sum + e.amount, 0);

  const detailPaidByB = detailExpenses
    .filter(e => e.visibility === 'shared' && !e.isSettlement && e.paidBy === 'B')
    .reduce((sum, e) => sum + e.amount, 0);

  // Scoped category breakdown chart calculation
  const getCategoryChartPoints = () => {
    const categorySpentMap: Record<string, number> = {};
    const categoryCountMap: Record<string, number> = {};
    const sharedExpenses = detailExpenses.filter(e => e.visibility === 'shared');
    
    sharedExpenses.forEach((e) => {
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

  const handleSettleBucket = () => {
    if (!bucketId || !detailBalances) return;
    const amountOwed = Math.round(Math.abs(detailBalances.totalOwed));
    if (amountOwed <= 0) {
      alert('This bucket is already settled!');
      return;
    }

    const debtor = detailBalances.totalOwed < 0 ? currentUser : (currentUser === 'A' ? 'B' : 'A');
    const creditor = debtor === 'A' ? 'B' : 'A';
    const debtorName = debtor === 'A' ? currentUserName : partnerName;
    const creditorName = creditor === 'A' ? currentUserName : partnerName;

    if (window.confirm(`Log a settlement of ${cSign}${amountOwed.toLocaleString()} paid by ${debtorName} to ${creditorName} for "${detailBucket?.name}"?`)) {
      addExpense({
        amount: amountOwed,
        title: `Settlement: ${debtorName} ➔ ${creditorName}`,
        category: 'Miscellaneous',
        date: new Date().toISOString().split('T')[0],
        paidBy: debtor,
        ownership: 'ours',
        visibility: 'shared',
        splitMethod: 'exact',
        splitDetails: {
          A: debtor === 'A' ? 0 : amountOwed,
          B: debtor === 'B' ? 0 : amountOwed
        },
        notes: `Bucket "${detailBucket?.name}" balance settlement on ${new Date().toLocaleDateString()}`,
        isSettlement: true,
        bucketId: bucketId
      });
    }
  };

  const show = !!bucketId;

  return (
    <>
      <div 
        className={`bottom-sheet-backdrop ${show ? 'show' : ''}`} 
        onClick={onClose} 
      />
      <div className={`bottom-sheet-panel ${show ? 'show' : ''}`} style={{ maxHeight: '90%' }}>
        <div className="bottom-sheet-grab" />
        
        {detailBucket && detailBalances && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <span style={{ fontSize: '2rem' }}>{detailBucket.icon}</span>
                <div>
                  <h3 style={{ fontSize: '1.15rem', fontWeight: 800 }}>{detailBucket.name}</h3>
                  <span className={`badge ${detailBucket.status === 'active' ? 'badge-ours' : 'badge-mine'}`} style={{ fontSize: '0.65rem', marginTop: '0.2rem' }}>
                    {detailBucket.status === 'active' ? 'Active Bucket' : 'Closed / Past'}
                  </span>
                </div>
              </div>
              
              <div style={{ display: 'flex', gap: '0.55rem', alignItems: 'center' }}>
                {!isEditing && (
                  <button
                    type="button"
                    onClick={handleStartEdit}
                    style={{
                      background: 'rgba(255, 255, 255, 0.03)',
                      border: '1px solid rgba(255, 255, 255, 0.08)',
                      color: 'var(--text-secondary)',
                      cursor: 'pointer',
                      padding: '0.25rem 0.5rem',
                      borderRadius: 'var(--radius-sm)',
                      fontSize: '0.75rem',
                      fontWeight: 700
                    }}
                  >
                    Edit
                  </button>
                )}
                <button 
                  type="button" 
                  onClick={() => {
                    setIsEditing(false);
                    onClose();
                  }} 
                  style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            {isEditing ? (
              <BucketForm bucketId={detailBucket.id} onClose={() => setIsEditing(false)} />
            ) : (
              <>

            {/* Description & Month Picker in one row */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Scoped breakdown & transactions</span>
              
              <select 
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="form-select"
                style={{ width: 'auto', padding: '0.25rem 0.5rem', fontSize: '0.7rem', borderRadius: 'var(--radius-md)', background: 'rgba(255,255,255,0.03)' }}
              >
                <option value="all">All Time</option>
                {uniqueMonths.map(m => (
                  <option key={m} value={m}>{formatMonth(m)}</option>
                ))}
              </select>
            </div>

            {detailBucket.description && (
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', background: 'rgba(255,255,255,0.02)', padding: '0.65rem 0.85rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)', marginTop: '-0.75rem' }}>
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
                  border: detailBucket.status === 'active' ? '1px solid rgba(244,63,94,0.15)' : '1px solid rgba(16,185,129,0.15)',
                  background: detailBucket.status === 'active' ? 'rgba(244,63,94,0.03)' : 'rgba(16,185,129,0.03)'
                }}
              >
                {detailBucket.status === 'active' ? 'Archive & Close Bucket' : 'Restore & Reopen Bucket'}
              </button>
            )}

            {/* Total Spent & Contributions Card */}
            <div className="net-total-card" style={{ padding: '1.25rem 1rem' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Total Spent ({formatMonth(selectedMonth)})</span>
              <h3 style={{ fontSize: '1.6rem', fontWeight: 850, color: 'var(--text-primary)', fontFamily: 'var(--font-title)', margin: '0.1rem 0' }}>
                {cSign}{totalDetailSpent.toLocaleString()}
              </h3>

              <div style={{ display: 'flex', justifyContent: 'center', gap: '2rem', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '0.5rem', marginTop: '0.2rem' }}>
                <div>
                  <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)', display: 'block', textTransform: 'uppercase', fontWeight: 700 }}>{household.nameA}</span>
                  <span style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--primary)' }}>
                    {cSign}{detailPaidByA.toLocaleString()}
                  </span>
                </div>
                <div>
                  <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)', display: 'block', textTransform: 'uppercase', fontWeight: 700 }}>{household.nameB}</span>
                  <span style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--accent)' }}>
                    {cSign}{detailPaidByB.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>

            {/* Settle Engine Cockpit */}
            <div className="glass-panel" style={{ 
              background: 'linear-gradient(135deg, var(--bg-card) 0%, var(--bg-card-hover) 100%)',
              border: '1px solid var(--border-color)',
              padding: '1rem 1.25rem'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem' }}>
                <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>Bucket Settle Engine</span>
                <span className="badge badge-shared" style={{ fontSize: '0.55rem' }}>Scoped</span>
              </div>
              
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  {detailBalances.totalOwed > 0 ? (
                    <div>
                      <h4 style={{ fontSize: '1.2rem', color: 'var(--primary)', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                        <ArrowUp size={16} />
                        <span>Owed {cSign}{Math.round(detailBalances.totalOwed).toLocaleString()}</span>
                      </h4>
                      <p style={{ fontSize: '0.65rem', color: 'var(--text-muted)', marginTop: '0.1rem' }}>
                        {partnerName} owes you for this project
                      </p>
                    </div>
                  ) : detailBalances.totalOwed < 0 ? (
                    <div>
                      <h4 style={{ fontSize: '1.2rem', color: 'var(--coral)', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                        <ArrowDown size={16} />
                        <span>You owe {cSign}{Math.round(Math.abs(detailBalances.totalOwed)).toLocaleString()}</span>
                      </h4>
                      <p style={{ fontSize: '0.65rem', color: 'var(--text-muted)', marginTop: '0.1rem' }}>
                        Pay {partnerName} to clear bucket balance
                      </p>
                    </div>
                  ) : (
                    <div>
                      <h4 style={{ fontSize: '1.2rem', color: 'var(--text-primary)', fontWeight: 800 }}>{cSign}0.00</h4>
                      <p style={{ fontSize: '0.65rem', color: 'var(--text-muted)', marginTop: '0.1rem' }}>Settled or no shared records</p>
                    </div>
                  )}
                </div>
                
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleSettleBucket}
                  disabled={Math.round(Math.abs(detailBalances.totalOwed)) <= 0}
                  style={{ padding: '0.45rem 0.85rem', fontSize: '0.75rem', borderRadius: 'var(--radius-full)' }}
                >
                  <ArrowRightLeft size={12} />
                  <span>Settle Up</span>
                </button>
              </div>
            </div>

            {/* Linked Savings Goal Progress Card */}
            {linkedGoal && (
              <div className="glass-panel" style={{ 
                background: 'rgba(255, 255, 255, 0.02)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                padding: '1rem',
                borderRadius: 'var(--radius-md)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.5rem',
                marginTop: '-0.25rem'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.75rem' }}>
                  <span style={{ fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                    🎯 Vacation Budget: {linkedGoal.name}
                  </span>
                  <span style={{ fontWeight: 800, color: 'var(--primary)' }}>
                    {Math.round((linkedGoal.currentAmount / linkedGoal.targetAmount) * 100)}% Saved
                  </span>
                </div>
                
                <div style={{ width: '100%', height: '6px', background: 'rgba(255, 255, 255, 0.05)', borderRadius: 'var(--radius-full)', overflow: 'hidden' }}>
                  <div style={{ 
                    width: `${Math.min(100, (linkedGoal.currentAmount / linkedGoal.targetAmount) * 100)}%`, 
                    height: '100%', 
                    background: 'var(--primary)',
                    borderRadius: 'var(--radius-full)'
                  }}></div>
                </div>
                
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.65rem', color: 'var(--text-muted)' }}>
                  <span>{cSign}{linkedGoal.currentAmount.toLocaleString()} saved</span>
                  <span>Target: {cSign}{linkedGoal.targetAmount.toLocaleString()}</span>
                </div>
              </div>
            )}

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
              <h4 style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 700 }}>
                Transactions ({formatMonth(selectedMonth)})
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
                      <div key={exp.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem 0.65rem', background: 'rgba(255,255,255,0.01)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)' }}>
                        <div>
                          <p style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)' }}>{exp.title}</p>
                          <p style={{ fontSize: '0.6rem', color: 'var(--text-muted)' }}>
                            Paid by {payer} • {exp.date}
                          </p>
                        </div>
                        <div style={{ textTransform: 'capitalize', textAlign: 'right' }}>
                          <span style={{ fontSize: '0.75rem', fontWeight: 800, color: exp.isSettlement ? 'var(--primary)' : 'var(--text-primary)' }}>
                            {cSign}{exp.amount.toLocaleString()}
                          </span>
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
            )}
          </div>
        )}
      </div>
    </>
  );
};
