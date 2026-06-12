import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { 
  Heart, 
  Clock, 
  CheckCircle,
  Plus,
  Info,
  X,
  ArrowLeft
} from 'lucide-react';
import { BucketForm } from './BucketForm';

interface BucketsTabProps {
  onSelectBucket: (id: string) => void;
  isAdding: boolean;
  setIsAdding: (val: boolean) => void;
  onBack?: () => void;
}

export const BucketsTab: React.FC<BucketsTabProps> = ({ onSelectBucket, isAdding, setIsAdding, onBack }) => {
  const { 
    expenses, 
    buckets, 
    getBalances,
    household
  } = useApp();

  const cSign = household.currency || '₹';

  // Active status tab: 'active' | 'closed'
  const [activeSegment, setActiveSegment] = useState<'active' | 'closed'>('active');
  
  // Selected month filter: 'all' or 'YYYY-MM'
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [showInfo, setShowInfo] = useState(() => localStorage.getItem('hide_buckets_info_toggle') !== 'true');

  // Extract all unique months from expenses that have shared visibility
  const uniqueMonths = Array.from(
    new Set(
      expenses
        .filter(e => e.date && e.visibility === 'shared')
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

  // Filter buckets based on active tab segment
  const filteredBuckets = buckets.filter(b => b.status === activeSegment);

  // Helper: calculate total spent in a bucket (optionally month-filtered)
  const getBucketTotalSpent = (bucketId: string, month: string) => {
    return expenses
      .filter(e => e.bucketId === bucketId && e.visibility === 'shared' && (month === 'all' || e.date.startsWith(month)))
      .reduce((sum, e) => sum + e.amount, 0);
  };

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {isAdding ? (
        <BucketForm onClose={() => setIsAdding(false)} />
      ) : (
        <>
          {/* Consolidated Header (2-Row Layout) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '0.5rem' }}>
            {/* Row 1: Title and Add Button */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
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
                      borderRadius: '50%'
                    }}
                  >
                    <ArrowLeft size={20} />
                  </button>
                )}
                <h2 style={{ fontSize: '1.25rem', fontFamily: 'var(--font-title)', fontWeight: 700, margin: 0 }}>Finance Buckets</h2>
                <span className="badge badge-ours" style={{ fontSize: '0.62rem', padding: '0.12rem 0.45rem', borderRadius: 'var(--radius-full)', fontWeight: 700 }}>
                  {filteredBuckets.length}
                </span>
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
                    padding: '2px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: '4px',
                    transition: 'all 0.2s'
                  }}
                  title="Toggle help information"
                >
                  <Info size={13} />
                </button>
              </div>

              {/* Space-efficient New Bucket Button */}
              <button 
                type="button"
                className="btn btn-primary"
                onClick={() => setIsAdding(true)}
                style={{ padding: '0.4rem 0.85rem', fontSize: '0.75rem', borderRadius: 'var(--radius-full)', display: 'flex', alignItems: 'center', gap: '0.3rem', fontWeight: 700 }}
              >
                <Plus size={13} /><span>New Bucket</span>
              </button>
            </div>

            {/* Row 2: Unified Filter & Switcher Bar */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
              {/* Segmented Controller (Active vs Past) */}
              <div style={{ display: 'flex', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-full)', padding: '2px' }}>
                <button
                  type="button"
                  onClick={() => setActiveSegment('active')}
                  style={{
                    padding: '0.3rem 0.65rem',
                    borderRadius: 'var(--radius-full)',
                    fontSize: '0.7rem',
                    fontWeight: 750,
                    background: activeSegment === 'active' ? 'rgba(255,255,255,0.07)' : 'transparent',
                    color: activeSegment === 'active' ? 'var(--text-primary)' : 'var(--text-secondary)',
                    border: 'none',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.2rem',
                    transition: 'all 0.2s'
                  }}
                >
                  <Clock size={11} />
                  <span>Active</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSegment('closed')}
                  style={{
                    padding: '0.3rem 0.65rem',
                    borderRadius: 'var(--radius-full)',
                    fontSize: '0.7rem',
                    fontWeight: 750,
                    background: activeSegment === 'closed' ? 'rgba(255,255,255,0.07)' : 'transparent',
                    color: activeSegment === 'closed' ? 'var(--text-primary)' : 'var(--text-secondary)',
                    border: 'none',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.2rem',
                    transition: 'all 0.2s'
                  }}
                >
                  <CheckCircle size={11} />
                  <span>Past</span>
                </button>
              </div>

              {/* Glassmorphic native-select Month Dropdown */}
              <div style={{ position: 'relative', display: 'inline-block' }}>
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="form-select"
                  style={{
                    appearance: 'none',
                    WebkitAppearance: 'none',
                    padding: '0.3rem 1.6rem 0.3rem 0.75rem',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    borderRadius: 'var(--radius-full)',
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid var(--border-color)',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer',
                    height: '28px',
                    margin: 0,
                    lineHeight: 1.2
                  }}
                >
                  <option value="all">📅 All Time</option>
                  {uniqueMonths.map(m => {
                    const [year, month] = m.split('-');
                    const date = new Date(parseInt(year), parseInt(month) - 1, 1);
                    const shortLabel = date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
                    return (
                      <option key={m} value={m}>📅 {shortLabel}</option>
                    );
                  })}
                </select>
                <div style={{ position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', display: 'flex', alignItems: 'center', color: 'var(--text-muted)' }}>
                  <span style={{ fontSize: '0.55rem' }}>▼</span>
                </div>
              </div>
            </div>
          </div>

          {showInfo && (
            <div className="info-banner-card animate-fade-in" style={{ marginBottom: '1.25rem' }}>
              <div className="info-banner-header">
                <div className="info-banner-title">
                  <Info size={16} style={{ color: 'var(--accent)' }} />
                  <span>Buckets</span>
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
                A finance bucket helps you group and track expenses for specific events or lifecycles (e.g. Wedding Prep, Goa Trip, Balcony Renovation). You can link it to a savings goal and define custom ownership and split rules.
              </p>
            </div>
          )}

          {/* Buckets List Grid */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
            {filteredBuckets.length === 0 ? (
              <div className="glass-panel" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                No {activeSegment} buckets found. Create one above or modify filters.
              </div>
            ) : (
              filteredBuckets.map((b) => {
                const totalSpent = getBucketTotalSpent(b.id, selectedMonth);
                const bal = getBalances(b.id);

                return (
                  <div 
                    key={b.id} 
                    onClick={() => onSelectBucket(b.id)}
                    className="premium-card"
                    style={{ 
                      borderLeft: `4px solid ${b.color}`,
                      borderTopColor: `${b.color}20`,
                      borderRightColor: `${b.color}20`,
                      borderBottomColor: `${b.color}20`,
                      '--card-tint': `${b.color}12`,
                      '--card-border-hover': `${b.color}60`,
                      '--card-shadow-hover': `${b.color}15`,
                    } as React.CSSProperties}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                      <div style={{ display: 'flex', gap: '0.8rem', alignItems: 'center', minWidth: 0 }}>
                        <div style={{
                          width: '42px',
                          height: '42px',
                          borderRadius: 'var(--radius-md)',
                          background: `${b.color}15`,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '1.5rem',
                          border: `1px solid ${b.color}30`,
                          flexShrink: 0
                        }}>
                          {b.icon || '📂'}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                            <h3 style={{ fontSize: '0.98rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>{b.name}</h3>
                            {b.savingsGoalId && (
                              <span className="badge badge-ours" style={{ fontSize: '0.58rem', padding: '0.1rem 0.4rem', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                                <Heart size={8} fill="currentColor" /> Linked Goal
                              </span>
                            )}
                          </div>
                          {b.description && (
                            <p style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '0.25rem', margin: 0, textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                              {b.description}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="premium-card-well">
                      <div>
                        <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', display: 'block', textTransform: 'uppercase', letterSpacing: '0.02em', marginBottom: '0.15rem' }}>
                          Spent ({selectedMonth === 'all' ? 'All Time' : formatMonth(selectedMonth)})
                        </span>
                        <strong style={{ fontSize: '1.02rem', fontWeight: 700, color: 'var(--text-primary)' }}>{cSign}{totalSpent.toLocaleString()}</strong>
                      </div>
                      
                      <div style={{ textAlign: 'right' }}>
                        <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', display: 'block', textTransform: 'uppercase', letterSpacing: '0.02em', marginBottom: '0.15rem' }}>
                          Balance Status
                        </span>
                        {bal.totalOwed > 0 ? (
                          <span style={{ color: 'var(--primary)', fontWeight: 700, fontSize: '0.95rem' }}>
                            Owed {cSign}{Math.round(bal.totalOwed).toLocaleString()}
                          </span>
                        ) : bal.totalOwed < 0 ? (
                          <span style={{ color: 'var(--coral)', fontWeight: 700, fontSize: '0.95rem' }}>
                            Owe {cSign}{Math.round(Math.abs(bal.totalOwed)).toLocaleString()}
                          </span>
                        ) : (
                          <span style={{ color: 'var(--text-muted)', fontWeight: 750, fontSize: '0.92rem' }}>Settled</span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </>
      )}
    </div>
  );
};
