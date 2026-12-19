import React, { useState } from 'react';
import { useApp, CategoryIcon } from '../context/AppContext';
import { UI_TERMINOLOGY } from '../constants/appConfig';
import { FoldAmount } from './FoldAmount';
import { FoldWidget } from './FoldWidget';
import { IOS_HAPTIC_SWITCH_ID, isHapticEnabled, triggerNativeHaptic } from '../utils/nativeHaptics';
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
  ChevronRight,
  ChevronDown,
  Layers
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
    spaceArchiveRules,
    profile
  } = useApp();

  const isSolo = profile?.status === 'solo';
  const hapticsEnabled = isHapticEnabled();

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

  // Helper: get latest activity timestamps for a space (for descending activity sort)
  const getBucketLatestActivity = (bucketId: string) => {
    let latestDateMs = 0;
    let latestCreatedMs = 0;
    for (const e of visibleExpenses) {
      if (e.bucketId !== bucketId || e.isSettlement) continue;
      const dMs = e.date ? new Date(e.date).getTime() : 0;
      const cMs = e.createdAt ? new Date(e.createdAt).getTime() : 0;
      if (!isNaN(dMs) && dMs > latestDateMs) latestDateMs = dMs;
      if (!isNaN(cMs) && cMs > latestCreatedMs) latestCreatedMs = cMs;
    }
    return { latestDateMs, latestCreatedMs };
  };

  // Helper: calculate total transactions count in a bucket (optionally month-filtered, excluding settlements)
  const getBucketTransactionsCount = (bucketId: string, month: string) => {
    return visibleExpenses
      .filter(e => e.bucketId === bucketId && !e.isSettlement && (month === 'all' || e.date.startsWith(month)))
      .length;
  };

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem', fontFamily: 'var(--font-sans)' }}>
      <>
          {/* Consolidated Header (2-Row Layout) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            {/* Row 1: Title and Settings */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', minHeight: '36px', width: '100%' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                {onBack && (
                  <label
                    htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                    role="button"
                    tabIndex={0}
                    aria-label="Go back"
                    onClick={() => {
                      triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                      onBack();
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        triggerNativeHaptic('light', hapticsEnabled);
                        onBack();
                      }
                    }}
                    style={{ 
                      color: 'var(--text-primary)', 
                      cursor: 'pointer', 
                      padding: '0.25rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: '50%',
                      transition: 'background-color 0.2s',
                      touchAction: 'manipulation',
                      userSelect: 'none',
                      WebkitUserSelect: 'none',
                    }}
                  >
                    <ArrowLeft size={20} />
                  </label>
                )}
                <h2 style={{ fontSize: '1.55rem', fontFamily: 'var(--font-title)', fontWeight: 800, letterSpacing: '-0.02em', margin: 0, color: 'var(--text-primary)' }}>{UI_TERMINOLOGY.bucketPlural}</h2>
                <label
                  htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                    const nextVal = !showInfo;
                    setShowInfo(nextVal);
                    localStorage.setItem('hide_buckets_info_toggle', nextVal ? 'false' : 'true');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      triggerNativeHaptic('light', hapticsEnabled);
                      const nextVal = !showInfo;
                      setShowInfo(nextVal);
                      localStorage.setItem('hide_buckets_info_toggle', nextVal ? 'false' : 'true');
                    }
                  }}
                  style={{
                    color: showInfo ? 'var(--accent)' : 'var(--text-muted)',
                    cursor: 'pointer',
                    padding: '4px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: '50%',
                    transition: 'all 0.2s',
                    touchAction: 'manipulation',
                    userSelect: 'none',
                    WebkitUserSelect: 'none',
                  }}
                  title="Toggle help information"
                >
                  <Info size={14} />
                </label>
              </div>

              <label
                htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                role="button"
                tabIndex={0}
                aria-label="Page settings"
                onClick={() => {
                  if (!onOpenSettings) return;
                  triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                  onOpenSettings();
                }}
                onKeyDown={(e) => {
                  if (onOpenSettings && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    triggerNativeHaptic('light', hapticsEnabled);
                    onOpenSettings();
                  }
                }}
                style={{
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  padding: '4px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: '50%',
                  transition: 'all 0.2s',
                  touchAction: 'manipulation',
                  userSelect: 'none',
                  WebkitUserSelect: 'none',
                }}
                title="Page settings"
              >
                <MoreVertical size={20} />
              </label>
            </div>

            {/* Row 2: Unified Filter & Switcher Bar */}
            <div style={{ 
              display: 'flex', 
              justifyContent: 'space-between', 
              alignItems: 'center', 
              gap: '0.5rem',
              width: '100%',
            }}>
              {/* Segmented Controller (Active vs Past) */}
              <div className="segment-tabs" style={{ marginBottom: 0, width: 'auto', flex: '0 1 auto' }}>
                <label
                  htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                  role="button"
                  tabIndex={0}
                  className={`segment-tab ${statusSegment === 'active' ? 'active' : ''}`}
                  onClick={() => {
                    triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                    setStatusSegment('active');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      triggerNativeHaptic('light', hapticsEnabled);
                      setStatusSegment('active');
                    }
                  }}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.32rem', touchAction: 'manipulation', userSelect: 'none', WebkitUserSelect: 'none' }}
                >
                  <Clock size={12} style={{ flexShrink: 0 }} />
                  <span>Active</span>
                </label>
                <label
                  htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                  role="button"
                  tabIndex={0}
                  className={`segment-tab ${statusSegment === 'past' ? 'active' : ''}`}
                  onClick={() => {
                    triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                    setStatusSegment('past');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      triggerNativeHaptic('light', hapticsEnabled);
                      setStatusSegment('past');
                    }
                  }}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.32rem', touchAction: 'manipulation', userSelect: 'none', WebkitUserSelect: 'none' }}
                >
                  <CheckCircle size={12} style={{ flexShrink: 0 }} />
                  <span>Past</span>
                </label>
              </div>

              {/* Unified Fold Period Pill Dropdown */}
              <div
                style={{
                  position: 'relative',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  background: selectedMonth !== 'all' ? 'var(--accent-light)' : 'var(--fold-slate-btn)',
                  color: selectedMonth !== 'all' ? 'var(--accent)' : 'var(--text-primary)',
                  padding: '0 0.72rem',
                  height: '32px',
                  borderRadius: 'var(--radius-full)',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  fontFamily: 'var(--font-sans)',
                  flexShrink: 0,
                }}
              >
                <Calendar size={12} style={{ opacity: 0.85, flexShrink: 0 }} />
                <span className="tabular" style={{ whiteSpace: 'nowrap' }}>
                  {selectedMonth === 'all'
                    ? 'All Time'
                    : (() => {
                        const [year, month] = selectedMonth.split('-');
                        const date = new Date(parseInt(year, 10), parseInt(month, 10) - 1, 1);
                        return date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
                      })()}
                </span>
                <ChevronDown size={13} strokeWidth={2.2} style={{ opacity: 0.8, flexShrink: 0 }} />
                <select
                  value={selectedMonth}
                  onChange={(e) => {
                    triggerNativeHaptic('light', hapticsEnabled);
                    setSelectedMonth(e.target.value);
                  }}
                  aria-label="Filter spaces by month"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    opacity: 0,
                    width: '100%',
                    height: '100%',
                    cursor: 'pointer',
                  }}
                >
                  <option value="all">All Time</option>
                  {uniqueMonths.map(m => {
                    const [year, month] = m.split('-');
                    const date = new Date(parseInt(year, 10), parseInt(month, 10) - 1, 1);
                    const shortLabel = date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
                    return (
                      <option key={m} value={m}>{shortLabel}</option>
                    );
                  })}
                </select>
              </div>
            </div>

            {/* Row 3: Fold Filter Pills for Personal & Shared */}
            {!isSolo && (
              <div className="fold-filter-pill-row" role="tablist" aria-label="Space type filter">
                <label
                  htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                  role="tab"
                  tabIndex={0}
                  aria-selected={typeFilter === 'all'}
                  onClick={() => {
                    triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                    setTypeFilter('all');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      triggerNativeHaptic('light', hapticsEnabled);
                      setTypeFilter('all');
                    }
                  }}
                  className={`fold-filter-pill ${typeFilter === 'all' ? 'active' : ''}`}
                  style={{ touchAction: 'manipulation', userSelect: 'none', WebkitUserSelect: 'none' }}
                >
                  All
                </label>
                <label
                  htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                  role="tab"
                  tabIndex={0}
                  aria-selected={typeFilter === 'shared'}
                  onClick={() => {
                    triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                    setTypeFilter('shared');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      triggerNativeHaptic('light', hapticsEnabled);
                      setTypeFilter('shared');
                    }
                  }}
                  className={`fold-filter-pill ${typeFilter === 'shared' ? 'active' : ''}`}
                  style={{ touchAction: 'manipulation', userSelect: 'none', WebkitUserSelect: 'none' }}
                >
                  <Users size={12} />
                  <span>Shared</span>
                </label>
                <label
                  htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                  role="tab"
                  tabIndex={0}
                  aria-selected={typeFilter === 'personal'}
                  onClick={() => {
                    triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                    setTypeFilter('personal');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      triggerNativeHaptic('light', hapticsEnabled);
                      setTypeFilter('personal');
                    }
                  }}
                  className={`fold-filter-pill ${typeFilter === 'personal' ? 'active' : ''}`}
                  style={{ touchAction: 'manipulation', userSelect: 'none', WebkitUserSelect: 'none' }}
                >
                  <User size={12} />
                  <span>Personal</span>
                </label>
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

          {/* Fold Spaces Total Summary Widget */}
          {filteredBuckets.length > 0 && (() => {
            const totalSpentAllSpaces = Math.round(
              filteredBuckets.reduce((acc, b) => acc + getBucketTotalSpent(b.id, selectedMonth), 0)
            );
            const totalTxAllSpaces = filteredBuckets.reduce(
              (acc, b) => acc + getBucketTransactionsCount(b.id, selectedMonth),
              0
            );
            const sharedCount = filteredBuckets.filter(b => (b.type || 'shared') === 'shared').length;

            return (
              <FoldWidget
                icon={<Layers size={15} />}
                title={`${formatMonth(selectedMonth)} Total`}
                rightAction={
                  <span className="fold-tag-pill tabular" style={{ background: 'var(--bg-card)' }}>
                    {filteredBuckets.length} {filteredBuckets.length === 1 ? UI_TERMINOLOGY.bucketLower : UI_TERMINOLOGY.bucketPluralLower}
                  </span>
                }
                bodyStyle={{
                  padding: '0.9rem 1rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                    {statusSegment === 'active' ? 'Active Spaces Spend' : 'Past Spaces Spend'}
                  </div>
                  <div className="tabular" style={{ fontSize: '0.72rem', fontWeight: 500, color: 'var(--text-muted)', marginTop: '0.18rem' }}>
                    {!isSolo && typeFilter === 'all' ? `${sharedCount} shared · ` : ''}
                    {totalTxAllSpaces} {totalTxAllSpaces === 1 ? 'tx' : 'txs'}
                  </div>
                </div>

                <FoldAmount
                  value={totalSpentAllSpaces}
                  sign=""
                  overridePrecision={0}
                  fontSize="1.42rem"
                  color="var(--text-primary)"
                />
              </FoldWidget>
            );
          })()}

          {/* Individual Floating Space Cards */}
          {(() => {
            const sortedBuckets = [...filteredBuckets].sort((x, y) => {
              if (x.id === 'b-1') return -1;
              if (y.id === 'b-1') return 1;
              const actX = getBucketLatestActivity(x.id);
              const actY = getBucketLatestActivity(y.id);
              if (actY.latestDateMs !== actX.latestDateMs) {
                return actY.latestDateMs - actX.latestDateMs;
              }
              if (actY.latestCreatedMs !== actX.latestCreatedMs) {
                return actY.latestCreatedMs - actX.latestCreatedMs;
              }
              return x.name.localeCompare(y.name);
            });

            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                {sortedBuckets.length === 0 ? (
                  <div className="fold-inner-card" style={{ padding: '2.5rem 1.25rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                    No {typeFilter !== 'all' ? `${typeFilter} ` : ''}{statusSegment} {UI_TERMINOLOGY.bucketPluralLower} found. Create one above or modify filters.
                  </div>
                ) : (
                  sortedBuckets.map((b) => {
                    const totalSpent = getBucketTotalSpent(b.id, selectedMonth);
                    const txCount = getBucketTransactionsCount(b.id, selectedMonth);

                    return (
                      <label
                        key={b.id}
                        htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                        role="button"
                        tabIndex={0}
                        className="fold-inner-card clickable"
                        onClick={() => {
                          triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                          onSelectBucket(b.id);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            triggerNativeHaptic('light', hapticsEnabled);
                            onSelectBucket(b.id);
                          }
                        }}
                        style={{
                          padding: '0.95rem 1.05rem',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.7rem',
                          touchAction: 'manipulation',
                          userSelect: 'none',
                          WebkitUserSelect: 'none',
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

                        {/* Hairline Metrics Footer with Matched Title/Tabular Typography */}
                        <div style={{
                          borderTop: '1px solid var(--fold-divider)',
                          paddingTop: '0.65rem',
                          display: 'grid',
                          gridTemplateColumns: '1fr 1fr',
                          gap: '0.65rem',
                          alignItems: 'center',
                        }}>
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.14rem' }}>
                            <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                              Spent ({selectedMonth === 'all' ? 'All Time' : formatMonth(selectedMonth)})
                            </span>
                            <FoldAmount
                              value={Math.round(totalSpent)}
                              sign=""
                              overridePrecision={0}
                              fontSize="1.04rem"
                              color="var(--text-primary)"
                            />
                          </div>

                          <div style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'flex-start',
                            gap: '0.14rem',
                            paddingLeft: '0.75rem',
                            borderLeft: '1px solid var(--fold-divider)',
                          }}>
                            <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                              Activity
                            </span>
                            <div style={{ display: 'inline-flex', alignItems: 'baseline', gap: '0.28rem' }}>
                              <span
                                className="tabular"
                                style={{
                                  fontSize: '1.04rem',
                                  fontWeight: 800,
                                  fontFamily: 'var(--font-title)',
                                  color: 'var(--text-primary)',
                                  letterSpacing: '-0.015em',
                                  lineHeight: 1.15,
                                }}
                              >
                                {txCount}
                              </span>
                              <span style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                                {txCount === 1 ? 'record' : 'records'}
                              </span>
                            </div>
                          </div>
                        </div>
                      </label>
                    );
                  })
                )}
              </div>
            );
          })()}
        </>
      </div>
  );
};
