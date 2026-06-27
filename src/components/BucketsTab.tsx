import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { UI_TERMINOLOGY } from '../constants/appConfig';
import { 
  Info,
  X,
  ArrowLeft,
  Users,
  User,
  Calendar,
  Clock,
  CheckCircle,
  MoreVertical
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

  const cSign = household.currency || '₹';

  // Switcher: 'active' | 'past' (matches status: active/closed)
  const [statusSegment, setStatusSegment] = useState<'active' | 'past'>('active');
  // Filter Chips: 'all' | 'shared' | 'personal'
  const [typeFilter, setTypeFilter] = useState<'all' | 'shared' | 'personal'>('all');
  
  // Selected month filter: 'all' or 'YYYY-MM'
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [showInfo, setShowInfo] = useState(() => localStorage.getItem('hide_buckets_info_toggle') !== 'true');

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
                <h2 style={{ fontSize: '1.45rem', fontFamily: 'var(--font-title)', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>{UI_TERMINOLOGY.bucketPlural}</h2>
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
                background: 'rgba(255, 255, 255, 0.03)', 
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
                    background: 'rgba(255,255,255,0.03)',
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
                  style={{
                    padding: '0 0.75rem',
                    fontSize: '0.7rem',
                    borderRadius: 'var(--radius-full)',
                    background: typeFilter === 'all' ? 'rgba(255, 255, 255, 0.08)' : 'rgba(255, 255, 255, 0.02)',
                    border: 'var(--border-weight, 1px) solid ' + (typeFilter === 'all' ? 'var(--text-secondary)' : 'var(--border-color)'),
                    color: typeFilter === 'all' ? 'var(--text-primary)' : 'var(--text-secondary)',
                    cursor: 'pointer',
                    fontWeight: 600,
                    height: '26px',
                    display: 'flex',
                    alignItems: 'center',
                    transition: 'all 0.2s ease'
                  }}
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => setTypeFilter('shared')}
                  style={{
                    padding: '0 0.75rem',
                    fontSize: '0.7rem',
                    borderRadius: 'var(--radius-full)',
                    background: typeFilter === 'shared' ? 'var(--primary-light)' : 'rgba(255, 255, 255, 0.02)',
                    border: 'var(--border-weight, 1px) solid ' + (typeFilter === 'shared' ? 'var(--primary)' : 'var(--border-color)'),
                    color: typeFilter === 'shared' ? 'var(--primary-hover)' : 'var(--text-secondary)',
                    cursor: 'pointer',
                    fontWeight: 600,
                    height: '26px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <Users size={11} />
                  <span>Shared</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTypeFilter('personal')}
                  style={{
                    padding: '0 0.75rem',
                    fontSize: '0.7rem',
                    borderRadius: 'var(--radius-full)',
                    background: typeFilter === 'personal' ? 'var(--accent-light)' : 'rgba(255, 255, 255, 0.02)',
                    border: 'var(--border-weight, 1px) solid ' + (typeFilter === 'personal' ? 'var(--accent)' : 'var(--border-color)'),
                    color: typeFilter === 'personal' ? 'var(--badge-accent-text-color, #a78bfa)' : 'var(--text-secondary)',
                    cursor: 'pointer',
                    fontWeight: 600,
                    height: '26px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    transition: 'all 0.2s ease'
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

          {/* Buckets List Grid */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
            {filteredBuckets.length === 0 ? (
              <div className="glass-panel" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                No {typeFilter !== 'all' ? `${typeFilter} ` : ''}{statusSegment} {UI_TERMINOLOGY.bucketPluralLower} found. Create one above or modify filters.
              </div>
            ) : (
              filteredBuckets.map((b) => {
                const totalSpent = getBucketTotalSpent(b.id, selectedMonth);
                const txCount = getBucketTransactionsCount(b.id, selectedMonth);

                return (
                  <div 
                    key={b.id} 
                    onClick={() => onSelectBucket(b.id)}
                    className="glass-panel"
                    style={{ 
                      padding: '1.25rem 1.25rem 1.25rem 1.75rem',
                      borderRadius: 'var(--radius-lg)',
                      background: 'var(--bg-card)',
                      border: 'var(--border-weight, 1.5px) solid var(--border-color)',
                      position: 'relative',
                      overflow: 'hidden',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '1rem',
                      transition: 'all 0.2s ease',
                      boxShadow: 'var(--shadow-sm)'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = 'var(--bg-card-hover)';
                      e.currentTarget.style.transform = 'translateY(-2px)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = 'var(--bg-card)';
                      e.currentTarget.style.transform = 'translateY(0)';
                    }}
                  >
                    {/* Left vertical color bar */}
                    <div style={{
                      position: 'absolute',
                      left: 0,
                      top: 0,
                      bottom: 0,
                      width: '6px',
                      backgroundColor: b.color
                    }} />

                    {/* Top Section: Icon + Title & Description */}
                    <div style={{ display: 'flex', gap: '0.85rem', alignItems: 'center' }}>
                      {/* Rounded Square Icon Container */}
                      <div style={{
                        width: '56px',
                        height: '56px',
                        borderRadius: 'var(--radius-md)',
                        backgroundColor: `${b.color}15`,
                        border: `1.5px solid ${b.color}25`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '1.75rem',
                        flexShrink: 0
                      }}>
                        {b.icon || '📂'}
                      </div>
                      
                      {/* Title and Description */}
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                          <h3 style={{ 
                            fontSize: '0.95rem', 
                            fontWeight: 700, 
                            color: 'var(--text-primary)', 
                            margin: 0,
                            fontFamily: 'var(--font-title)',
                            letterSpacing: '-0.01em'
                          }}>
                            {b.name}
                          </h3>
                          {!isSolo && (
                            <span className={`badge badge-${(b.type || 'shared') === 'shared' ? 'ours' : 'mine'}`} style={{ fontSize: '0.55rem', padding: '0.12rem 0.45rem', borderRadius: 'var(--radius-full)', fontWeight: 700 }}>
                              {(b.type || 'shared') === 'shared' ? 'Shared' : 'Personal'}
                            </span>
                          )}
                          {spaceArchiveRules[b.id] > 0 && (
                            <span style={{ fontSize: '0.55rem', padding: '0.12rem 0.45rem', borderRadius: 'var(--radius-full)', fontWeight: 700, background: 'rgba(255,255,255,0.05)', color: 'var(--text-muted)' }}>
                              ⏳ {getSpaceInactiveDays(b.id)}d inactive / {spaceArchiveRules[b.id]}d max
                            </span>
                          )}
                        </div>
                        {b.description && (
                          <p style={{ 
                            fontSize: '0.78rem', 
                            color: 'var(--text-secondary)', 
                            marginTop: '0.2rem', 
                            margin: 0,
                            lineHeight: '1.4'
                          }}>
                            {b.description}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Bottom Status Block */}
                    <div style={{
                      background: `${b.color}08`,
                      border: `var(--border-weight, 1.5px) solid ${b.color}15`,
                      borderRadius: 'var(--radius-md)',
                      padding: '0.65rem 1.25rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '1rem'
                    }}>
                      {/* Left: Spent */}
                      <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                        <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', display: 'block', textTransform: 'uppercase', letterSpacing: '0.02em', marginBottom: '0.15rem' }}>
                          Spent ({selectedMonth === 'all' ? 'All Time' : formatMonth(selectedMonth)})
                        </span>
                        <strong style={{ fontSize: '1.02rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                          {cSign}{totalSpent.toLocaleString()}
                        </strong>
                      </div>

                      {/* Thin Vertical Separator */}
                      <div style={{ 
                        width: '1px', 
                        height: '24px', 
                        backgroundColor: `${b.color}25` 
                      }} />

                      {/* Right: Transactions */}
                      <div style={{ flex: 1, paddingLeft: '1rem', display: 'flex', flexDirection: 'column' }}>
                        <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', display: 'block', textTransform: 'uppercase', letterSpacing: '0.02em', marginBottom: '0.15rem' }}>
                          Transactions
                        </span>
                        <strong style={{ fontSize: '1.02rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                          {txCount} {txCount === 1 ? 'record' : 'records'}
                        </strong>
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
