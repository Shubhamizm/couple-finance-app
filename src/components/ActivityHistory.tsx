import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { ArrowLeft, Trash2, Edit2, Plus, Settings, Activity } from 'lucide-react';
import type { ActivityLogEntry } from '../types';
import { triggerNativeHaptic, isHapticEnabled } from '../utils/nativeHaptics';

interface ActivityHistoryProps {
  onBack: () => void;
}

const ActionIcon: React.FC<{ action: string }> = ({ action }) => {
  switch (action) {
    case 'create':
      return <Plus size={11} style={{ marginRight: '3px' }} />;
    case 'update':
      return <Edit2 size={11} style={{ marginRight: '3px' }} />;
    case 'delete':
      return <Trash2 size={11} style={{ marginRight: '3px' }} />;
    case 'settings_change':
      return <Settings size={11} style={{ marginRight: '3px' }} />;
    default:
      return null;
  }
};

export const ActivityHistory: React.FC<ActivityHistoryProps> = ({ onBack }) => {
  const { activityLogs, household } = useApp();
  const nameA = household.nameA || 'Partner A';
  const nameB = household.nameB || 'Partner B';

  const [visibleCount, setVisibleCount] = useState(30);

  const getUserDetails = (userId: 'A' | 'B') => {
    if (userId === 'A') {
      return {
        name: nameA,
        initial: nameA[0]?.toUpperCase() || 'A',
        color: 'var(--fold-navy-btn-text)',
        bg: 'var(--fold-navy-btn)',
        border: '1px solid var(--fold-navy-btn)'
      };
    } else {
      return {
        name: nameB,
        initial: nameB[0]?.toUpperCase() || 'B',
        color: 'var(--accent)',
        bg: 'var(--accent-light)',
        border: '1px solid var(--accent-border)'
      };
    }
  };

  const formatDateHeader = (isoString: string) => {
    const d = new Date(isoString);
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);

    if (d.toDateString() === today.toDateString()) {
      return 'Today';
    } else if (d.toDateString() === yesterday.toDateString()) {
      return 'Yesterday';
    } else {
      return d.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' });
    }
  };

  // Sort logs by timestamp descending (most recent first)
  const sortedLogs = [...activityLogs].sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  
  // Slice for pagination
  const visibleLogs = sortedLogs.slice(0, visibleCount);
  const hasMore = sortedLogs.length > visibleCount;

  const loadMore = () => {
    triggerNativeHaptic('light', isHapticEnabled());
    setVisibleCount(prev => prev + 30);
  };

  // Group by formatted date headers
  const groups: Record<string, ActivityLogEntry[]> = {};
  visibleLogs.forEach(log => {
    const header = formatDateHeader(log.timestamp);
    if (!groups[header]) {
      groups[header] = [];
    }
    groups[header].push(log);
  });

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', paddingBottom: '2.5rem' }}>
      
      {/* Header */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <button 
            type="button"
            onClick={() => {
              triggerNativeHaptic('light', isHapticEnabled());
              onBack();
            }}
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
              transition: 'background-color 0.2s'
            }}
            className="hover-bg-opacity"
          >
            <ArrowLeft size={20} />
          </button>
          <h2 style={{ fontSize: '1.55rem', fontFamily: 'var(--font-title)', fontWeight: 800, letterSpacing: '-0.02em', margin: 0 }}>Activity History</h2>
        </div>
        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '0 0 0 2.5rem' }}>Automatic audit log of updates</p>
      </div>
      
      {/* List Container */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        {sortedLogs.length === 0 ? (
          <div className="fold-inner-card" style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '2.75rem 1.5rem',
            gap: '0.55rem',
            textAlign: 'center',
          }}>
            <div className="fold-icon-squircle" style={{ width: '44px', height: '44px' }}>
              <Activity size={20} style={{ color: 'var(--text-secondary)' }} />
            </div>
            <span style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-primary)' }}>No activity logged yet</span>
            <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Updates, edits, and deletions will appear here.</span>
          </div>
        ) : (
          Object.keys(groups).map(dateHeader => (
            <div key={dateHeader}>
              {/* Date Header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.55rem', padding: '0 0.2rem' }}>
                <span style={{
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  color: 'var(--text-secondary)',
                }}>
                  {dateHeader}
                </span>
                <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                  {groups[dateHeader].length} {groups[dateHeader].length === 1 ? 'update' : 'updates'}
                </span>
              </div>

              {/* Grouped Entries Card */}
              <div className="fold-inner-card" style={{ padding: 0, overflow: 'hidden' }}>
                {groups[dateHeader].map((log, idx) => {
                  const user = getUserDetails(log.userId);
                  const formattedTime = new Date(log.timestamp).toLocaleTimeString(undefined, {
                    hour: 'numeric',
                    minute: '2-digit',
                    hour12: true
                  });
                  const badgeTone =
                    log.action === 'create'
                      ? { bg: 'var(--semantic-positive-bg)', color: 'var(--semantic-positive)', border: 'var(--semantic-positive-border)' }
                      : log.action === 'update'
                        ? { bg: 'var(--accent-light)', color: 'var(--accent)', border: 'var(--accent-border)' }
                        : log.action === 'delete'
                          ? { bg: 'var(--semantic-negative-bg)', color: 'var(--semantic-negative)', border: 'var(--semantic-negative-border)' }
                          : { bg: 'var(--bg-well)', color: 'var(--text-secondary)', border: 'var(--border-color)' };

                  return (
                    <div
                      key={log.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.75rem',
                        padding: '0.85rem 1rem',
                        borderTop: idx > 0 ? '1px solid var(--fold-divider)' : 'none',
                      }}
                    >
                      {/* Left: Avatar & Action & Desc */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, minWidth: 0 }}>
                        {/* User Avatar */}
                        <div
                          style={{
                            width: '32px',
                            height: '32px',
                            borderRadius: '50%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 700,
                            fontSize: '0.78rem',
                            backgroundColor: user.bg,
                            color: user.color,
                            flexShrink: 0,
                            border: user.border
                          }}
                          title={user.name}
                        >
                          {user.initial}
                        </div>

                        {/* Action Details */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', minWidth: 0, flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                            {/* User Name Label */}
                            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                              {user.name}
                            </span>

                            {/* Action Badge */}
                            <span style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              fontSize: '0.6rem',
                              fontWeight: 700,
                              textTransform: 'uppercase',
                              letterSpacing: '0.03em',
                              padding: '0.12rem 0.45rem',
                              borderRadius: 'var(--radius-full)',
                              backgroundColor: badgeTone.bg,
                              color: badgeTone.color,
                              border: `1px solid ${badgeTone.border}`
                            }}>
                              <ActionIcon action={log.action} />
                              {log.action === 'settings_change' ? 'config' : log.action}
                            </span>
                          </div>

                          {/* Content Description */}
                          <span style={{
                            fontSize: '0.82rem',
                            color: 'var(--text-secondary)',
                            wordBreak: 'break-word',
                            lineHeight: 1.35
                          }}>
                            {log.description}
                          </span>
                        </div>
                      </div>

                      {/* Right: Amount & Time */}
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', justifyContent: 'center', flexShrink: 0 }}>
                        {log.amount !== undefined && (
                          <span className="tabular" style={{
                            fontSize: '0.85rem',
                            fontWeight: 700,
                            color: 'var(--text-primary)',
                            marginBottom: '0.1rem'
                          }}>
                            {household.currency}{log.amount.toLocaleString()}
                          </span>
                        )}
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                          {formattedTime}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>
      
      {/* Pagination Button */}
      {hasMore && (
        <button
          type="button"
          onClick={loadMore}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '0.75rem',
            width: '100%',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: 'var(--radius-full)',
            color: 'var(--text-primary)',
            fontSize: '0.84rem',
            fontWeight: 600,
            cursor: 'pointer',
            transition: 'background-color 0.2s',
            marginTop: '0.25rem'
          }}
          className="hover-bg-opacity"
        >
          Load More Activities
        </button>
      )}
    </div>
  );
};
