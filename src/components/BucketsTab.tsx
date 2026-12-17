import React, { useState } from 'react';
import { useApp, CategoryIcon } from '../context/AppContext';
import { UI_TERMINOLOGY } from '../constants/appConfig';
import { FoldAmount } from './FoldAmount';
import { 
  Info,
  X,
  ArrowLeft,
  Users,
  User,
  Calendar,
  Clock,
  CheckCircle,
  MoreVertical,
  ChevronRight
} from 'lucide-react';

interface BucketsTabProps {
  onSelectBucket: (id: string) => void;
  onEditBucket?: (id: string) => void;
  setIsAdding: (val: boolean) => void;
  onBack?: () => void;
  onOpenSettings?: () => void;
}

export const BucketsTab: React.FC<BucketsTabProps> = ({ 
  onSelectBucket, 
  onBack,
  onOpenSettings
}) => {
  const { 
    currentUser,
    expenses, 
    buckets, 
    household,
    spaceArchiveRules,
    profile
  } = useApp();

  const isSolo = profile?.status === 'solo';

  // Switcher: 'active' | 'past' (matches status: active/closed)
  const [statusSegment, setStatusSegment] = useState<'active' | 'past'>('active');
  // Filter Chips: 'all' | 'shared' | 'personal'
  const [typeFilter, setTypeFilter] = useState<'all' | 'shared' | 'personal'>('all');
  
  // Selected month filter: 'all' or 'YYYY-MM'
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [showInfo, setShowInfo] = useState(() => localStorage.getItem('hide_buckets_info_toggle') === 'false');

  const visibleExpenses = expenses.filter((expense) => {
    if (expense.visibility === 'private') {
      return expense.paidBy === currentUser;
    }
    if (expense.visibility === 'gift') {
      return expense.paidBy === currentUser;
    }
    return true; // shared
  });

  // Extract all unique months from visible expenses that belong to a bucket (excluding settlements)
  const uniqueMonths = Array.from(
    new Set(
      visibleExpenses
         .filter(e => e.date && e.bucketId && !e.isSettlement)
         .map(e => e.date.substring(0, 7))
    )
  ).sort((a, b) => b.localeCompare(a)); // Sort descending (most recent first)

  // Map month string to a readable format
  const formatMonth = (mStr: string) => {
    if (mStr === 'all') return 'All Time';
    const [year, month] = mStr.split('-');
    const date = new Date(parseInt(year), parseInt(month) - 1, 1);
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  };

  const getSpaceInactiveDays = (bucketId: string): number => {
    const bucketExpenses = expenses.filter(e => e.bucketId === bucketId && !e.isSettlement);
    if (bucketExpenses.length === 0) return 0;
    
    const dates = bucketExpenses
      .map(e => new Date(e.date).getTime())
      .filter(t => !isNaN(t));
      
    if (dates.length === 0) return 0;
    const latestTime = Math.max(...dates);
    const diffTime = Date.now() - latestTime;
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  };

  // Filter buckets based on selected status (Active vs Past) & type (Shared vs Personal)
  // And ensure partner's personal buckets are hidden
  const filteredBuckets = buckets.filter(b => {
    const archiveThreshold = b.id === 'b-1' ? 0 : (spaceArchiveRules[b.id] || 0);
    const inactiveDays = getSpaceInactiveDays(b.id);
    const isAutoArchived = b.id !== 'b-1' && archiveThreshold > 0 && inactiveDays >= archiveThreshold;

    const isClosed = b.status === 'closed' || isAutoArchived;
    if (statusSegment === 'active' && isClosed) return false;
    if (statusSegment === 'past' && !isClosed) return false;

    if (typeFilter !== 'all') {
      const matchesType = (b.type || 'shared') === typeFilter;
      if (!matchesType) return false;
    }

    if (b.type === 'personal') {
      if (b.createdBy && b.createdBy !== currentUser) return false;
    }

    return true;
  });

  // Helper: calculate total spent in a bucket (optionally month-filtered, excluding settlements)
  const getBucketTotalSpent = (bucketId: string, month: string) => {
    const bucket = buckets.find(b => b.id === bucketId);
    const isPersonal = bucket?.type === 'personal';
    return visibleExpenses
      .filter(e => e.bucketId === bucketId && (isPersonal ? true : e.visibility === 'shared') && !e.isSettlement && (month === 'all' || e.date.startsWith(month)))
      .reduce((sum, e) => sum + e.amount, 0);
  };

  // Helper: calculate total transactions count in a bucket (optionally month-filtered, excluding settlements)
  const getBucketTransactionsCount = (bucketId: string, month: string) => {
    return visibleExpenses
      .filter(e => e.bucketId === bucketId && !e.isSettlement && (month === 'all' || e.date.startsWith(month)))
      .length;
  };

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <>
          {/* Consolidated Header (2-Row Layout) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '0.5rem' }}>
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
                <h2 style={{ fontSize: '1.55rem', fontFamily: 'var(--font-title)', fontWeight: 800, letterSpacing: '-0.02em', margin: 0, color: 'var(--text-primary)' }}>{UI_TERMINOLOGY.bucketPlural}</h2>
                <button
                  type="button"
                  onClick={() => {
                    const nextVal = !showInfo;
                    setShowInfo(nextVal);
                    localStorage.setItem('hide_buckets_info_toggle', nextVal ? 'false' : 'true');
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
                    transition: 'all 0.2s'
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

            {/* Row 2: Unified Filter & Switcher Bar */}
            <div style={{ 
              display: 'flex', 
              justifyContent: 'space-between', 
              alignItems: 'center', 
              gap: '0.5rem',
              width: '100%',
              marginBottom: '0.25rem'
            }}>
              {/* Segmented Controller (Active vs Past) */}
              <div className="segment-tabs" style={{ 
                display: 'flex', 
                width: 'auto', 
                padding: '3px', 
                background: 'var(--bg-well)', 
                border: 'var(--border-weight, 1px) solid var(--border-color)', 
                borderRadius: 'var(--radius-full)',
                alignItems: 'center',
                gap: '2px',
                height: '32px'
              }}>
                <button
                  type="button"
                  className={`segment-tab ${statusSegment === 'active' ? 'active' : ''}`}
                  onClick={() => setStatusSegment('active')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.35rem',
                    padding: '0.35rem 0.85rem',
                    fontSize: '0.72rem',
                    height: '26px',
                    lineHeight: 1,
                    fontWeight: statusSegment === 'active' ? 700 : 500,
                    background: statusSegment === 'active' ? 'var(--primary)' : 'none',
                    color: statusSegment === 'active' ? '#ffffff' : 'var(--text-muted)'
                  }}
                >
                  <Clock size={12} style={{ color: statusSegment === 'active' ? '#ffffff' : 'var(--text-muted)' }} />
                  <span>ACTIVE</span>
                </button>
                <button
                  type="button"
                  className={`segment-tab ${statusSegment === 'past' ? 'active' : ''}`}
                  onClick={() => setStatusSegment('past')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.35rem',
                    padding: '0.35rem 0.85rem',
                    fontSize: '0.72rem',
                    height: '26px',
                    lineHeight: 1,
                    fontWeight: statusSegment === 'past' ? 700 : 500,
                    background: statusSegment === 'past' ? 'var(--primary)' : 'none',
                    color: statusSegment === 'past' ? '#ffffff' : 'var(--text-muted)'
                  }}
                >
                  <CheckCircle size={12} style={{ color: statusSegment === 'past' ? '#ffffff' : 'var(--text-muted)' }} />
                  <span>PAST</span>
                </button>
              </div>

              {/* Month Select Dropdown on the right */}
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <Calendar 
                  size={12} 
                  style={{ 
                    position: 'absolute', 
                    left: '0.75rem', 
                    color: selectedMonth === 'all' ? 'var(--text-muted)' : 'var(--accent)', 
                    pointerEvents: 'none' 
                  }} 
                />
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="form-select"
                  style={{
                    appearance: 'none',
                    WebkitAppearance: 'none',
                    padding: '0 1.75rem 0 1.85rem',
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    borderRadius: 'var(--radius-full)',
                    background: 'var(--bg-well)',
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
                  <option value="all">All Time</option>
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

            {/* Row 3: Filter Chips for Personal & Shared */}
            {!isSolo && (
              <div style={{ 
                display: 'flex', 
                gap: '0.45rem', 
                alignItems: 'center', 
                marginTop: '0.15rem',
                marginBottom: '0.4rem'
              }}>
                <button
                  type="button"
                  onClick={() => setTypeFilter('all')}
                  className={`filter-chip-item ${typeFilter === 'all' ? 'active' : ''}`}
                  style={{
                    padding: '0 0.78rem',
                    fontSize: '0.7rem',
                    height: '28px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => setTypeFilter('shared')}
                  className={`filter-chip-item ${typeFilter === 'shared' ? 'active' : ''}`}
                  style={{
                    padding: '0 0.78rem',
                    fontSize: '0.7rem',
                    height: '28px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  <Users size={11} />
                  <span>Shared</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTypeFilter('personal')}
                  className={`filter-chip-item ${typeFilter === 'personal' ? 'active' : ''}`}
                  style={{
                    padding: '0 0.78rem',
                    fontSize: '0.7rem',
                    height: '28px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  <User size={11} />
                  <span>Personal</span>
                </button>
              </div>
            )}
          </div>

          {showInfo && (
            <div className="info-banner-card animate-fade-in" style={{ marginBottom: '1.25rem' }}>
              <div className="info-banner-header">
                <div className="info-banner-title">
                  <Info size={16} style={{ color: 'var(--accent)' }} />
                  <span>{UI_TERMINOLOGY.bucketPlural}</span>
                </div>
                <button 
                  type="button" 
                  className="info-banner-close"
                  onClick={() => {
                    localStorage.setItem('hide_buckets_info_toggle', 'true');
                    setShowInfo(false);
                  }}
                >
                  <X size={14} />
                </button>
              </div>
              <p className="info-banner-body">
                Use Spaces (formerly Buckets) as micro-ledgers to isolate and track expenses for specific short-term projects or events, such as a vacation, wedding preparation, or home renovation. Each Space can specify its own default ownership rules, split methods, and transaction currency, helping you manage project-specific budgets without cluttering your main ledger.
              </p>
            </div>
          )}

          {/* Fold Spaces Summary Header Card (matching Fold spaces-light.png) */}
          {filteredBuckets.length > 0 && (
            <div className="fold-well" style={{ marginBottom: '1rem' }}>
              <div className="fold-inner-card" style={{ overflow: 'hidden' }}>
                <div style={{ padding: '0.95rem 1.05rem', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center' }}>
                      <div style={{
                        width: '30px', height: '30px', borderRadius: '50%',
                        background: 'var(--fold-navy-btn)', color: '#ffffff',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: '0.74rem', fontWeight: 700, border: '2px solid var(--bg-card)'
                      }}>
                        {household.nameA ? household.nameA[0] : 'A'}
                      </div>
                      {!isSolo && (
                        <div style={{
                          width: '30px', height: '30px', borderRadius: '50%',
                          background: 'var(--fold-pill-bg)', color: 'var(--text-primary)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontSize: '0.74rem', fontWeight: 700, border: '2px solid var(--bg-card)',
                          marginLeft: '-9px'
                        }}>
                          {household.nameB ? household.nameB[0] : 'B'}
                        </div>
                      )}
                    </div>
                    <span style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                      {isSolo ? 'My Spaces' : `${household.nameA || 'Partner A'} & ${household.nameB || 'Partner B'}`}
                    </span>
                  </div>
                  <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.12rem' }}>
                    <FoldAmount
                      value={Math.round(filteredBuckets.reduce((acc, b) => acc + getBucketTotalSpent(b.id, selectedMonth), 0))}
                      sign=""
                      overridePrecision={0}
                      fontSize="1.5rem"
                      color="var(--text-primary)"
                    />
                    <div style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                      {formatMonth(selectedMonth)} Total
                    </div>
                  </div>
                </div>
                <div className="fold-hairline" />
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', padding: '0.75rem 1.05rem', gap: '0.5rem' }}>
                  <div>
                    <div className="tabular" style={{ fontSize: '0.84rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                      {filteredBuckets.length}
                    </div>
                    <div style={{ fontSize: '0.62rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      Active
                    </div>
                  </div>
                  <div>
                    <div className="tabular" style={{ fontSize: '0.84rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                      {filteredBuckets.filter(b => (b.type || 'shared') === 'shared').length}
                    </div>
                    <div style={{ fontSize: '0.62rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      Shared
                    </div>
                  </div>
                  <div>
                    <div className="tabular" style={{ fontSize: '0.84rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                      {filteredBuckets.reduce((acc, b) => acc + getBucketTransactionsCount(b.id, selectedMonth), 0)}
                    </div>
                    <div style={{ fontSize: '0.62rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      Txns
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Buckets List (Fold Well) */}
          <div className="fold-well" style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
            {filteredBuckets.length === 0 ? (
              <div className="fold-inner-card" style={{ padding: '2.5rem 1.25rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                No {typeFilter !== 'all' ? `${typeFilter} ` : ''}{statusSegment} {UI_TERMINOLOGY.bucketPluralLower} found. Create one above or modify filters.
              </div>
            ) : (
              [...filteredBuckets].sort((x, y) => {
                if (x.id === 'b-1') return -1;
                if (y.id === 'b-1') return 1;
                return x.name.localeCompare(y.name);
              }).map((b) => {
                const totalSpent = getBucketTotalSpent(b.id, selectedMonth);
                const txCount = getBucketTransactionsCount(b.id, selectedMonth);

                return (
                  <div
                    key={b.id}
                    onClick={() => onSelectBucket(b.id)}
                    className="fold-inner-card clickable"
                    style={{
                      padding: '0.95rem 1.05rem',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.7rem',
                    }}
                  >
                    {/* Header Row: Squircle Icon + Name & Badges */}
                    <div style={{ display: 'flex', gap: '0.8rem', alignItems: 'center' }}>
                      <div className="fold-icon-squircle" style={{ width: '42px', height: '42px' }}>
                        <CategoryIcon icon={b.icon || '📂'} size={19} color="var(--text-primary)" />
                      </div>

                      <div style={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                        <h3 style={{
                          fontSize: '0.98rem',
                          fontWeight: 700,
                          color: 'var(--text-primary)',
                          margin: 0,
                          fontFamily: 'var(--font-title)',
                          letterSpacing: '-0.01em',
                          lineHeight: 1.2,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}>
                          {b.name}
                        </h3>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                          {!isSolo && (
                            <span className="fold-tag-pill">
                              {(b.type || 'shared') === 'shared' ? 'Shared' : 'Personal'}
                            </span>
                          )}
                          {b.id === 'b-1' && (
                            <span className="fold-tag-pill" style={{ background: 'var(--fold-navy-btn)', borderColor: 'var(--fold-navy-btn)', color: '#ffffff' }}>
                              Default
                            </span>
                          )}
                          {spaceArchiveRules[b.id] > 0 && (
                            <span className="fold-tag-pill">
                              <Clock size={10} />
                              {getSpaceInactiveDays(b.id)}d / {spaceArchiveRules[b.id]}d
                            </span>
                          )}
                        </div>
                      </div>

                      <ChevronRight size={16} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                    </div>

                    {/* Description line */}
                    {(b.description || b.id === 'b-1') && (
                      <p style={{
                        fontSize: '0.76rem',
                        color: 'var(--text-secondary)',
                        margin: 0,
                        lineHeight: 1.4,
                      }}>
                        {b.id === 'b-1'
                          ? 'Primary household ledger handling default allocations.'
                          : b.description}
                      </p>
                    )}

                    {/* Hairline Metrics Footer */}
                    <div style={{
                      borderTop: '1px solid var(--fold-divider)',
                      paddingTop: '0.65rem',
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: '0.65rem',
                      alignItems: 'center',
                    }}>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.12rem' }}>
                        <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                          Spent ({selectedMonth === 'all' ? 'All Time' : formatMonth(selectedMonth)})
                        </span>
                        <FoldAmount
                          value={Math.round(totalSpent)}
                          sign=""
                          overridePrecision={0}
                          fontSize="1.02rem"
                          color="var(--text-primary)"
                        />
                      </div>

                      <div style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'flex-start',
                        gap: '0.12rem',
                        paddingLeft: '0.75rem',
                        borderLeft: '1px solid var(--fold-divider)',
                      }}>
                        <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                          Activity
                        </span>
                        <span style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                          {txCount} {txCount === 1 ? 'record' : 'records'}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </>
      </div>
  );
};
