import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { ArrowLeft, Trash2, Edit2, Plus, Settings } from 'lucide-react';
import type { ActivityLogEntry } from '../types';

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
        color: '#10b981',
        bg: 'rgba(16, 185, 129, 0.12)'
      };
    } else {
      return {
        name: nameB,
        initial: nameB[0]?.toUpperCase() || 'B',
        color: '#8b5cf6',
        bg: 'rgba(139, 92, 246, 0.12)'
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
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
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
            transition: 'background-color 0.2s'
          }}
          className="hover-bg-opacity"
        >
          <ArrowLeft size={20} />
        </button>
        <div>
          <h2 style={{ fontSize: '1.25rem', fontFamily: 'var(--font-title)', fontWeight: 700, margin: 0 }}>Activity History</h2>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0 }}>Automatic audit log of updates</p>
        </div>
      </div>
      
      {/* List Container */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        {sortedLogs.length === 0 ? (
          <div style={{ 
            padding: '3rem 1.5rem', 
            textAlign: 'center', 
            background: 'var(--bg-card)', 
            border: 'var(--border-weight) solid var(--border-color)', 
            borderRadius: 'var(--radius-md)',
            color: 'var(--text-muted)',
            fontSize: '0.85rem'
          }}>
            No activity logged yet.
          </div>
        ) : (
          Object.keys(groups).map(dateHeader => (
            <div key={dateHeader} style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {/* Date Header */}
              <h3 style={{ 
                fontSize: '0.7rem', 
                fontWeight: 700, 
                textTransform: 'uppercase', 
                letterSpacing: '0.05em', 
                color: 'var(--text-secondary)',
                margin: '0.75rem 0 0.25rem 0.25rem'
              }}>
                {dateHeader}
              </h3>
              
              {/* Entries */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {groups[dateHeader].map(log => {
                  const user = getUserDetails(log.userId);
                  const formattedTime = new Date(log.timestamp).toLocaleTimeString(undefined, {
                    hour: 'numeric',
                    minute: '2-digit',
                    hour12: true
                  });
                  
                  return (
                    <div 
                      key={log.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.75rem',
                        padding: '0.85rem 1rem',
                        backgroundColor: 'var(--bg-card)',
                        border: 'var(--border-weight) solid var(--border-color)',
                        borderRadius: 'var(--radius-md)',
                        boxShadow: 'var(--shadow-sm)',
                        transition: 'background-color 0.2s, transform 0.2s',
                      }}
                      className="activity-row"
                    >
                      {/* Left: Avatar & Action & Desc */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, minWidth: 0 }}>
                        {/* User Avatar */}
                        <div 
                          style={{
                            width: '2rem',
                            height: '2rem',
                            borderRadius: '50%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 700,
                            fontSize: '0.8rem',
                            backgroundColor: user.bg,
                            color: user.color,
                            flexShrink: 0,
                            border: `1px solid ${user.color}22`
                          }}
                          title={user.name}
                        >
                          {user.initial}
                        </div>
                        
                        {/* Action Details */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', minWidth: 0, flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                            {/* User Name Label */}
                            <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                              {user.name}
                            </span>
                            
                            {/* Action Badge */}
                            <span style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              fontSize: '0.6rem',
                              fontWeight: 700,
                              textTransform: 'uppercase',
                              padding: '0.1rem 0.45rem',
                              borderRadius: 'var(--radius-full)',
                              backgroundColor: log.action === 'create' ? 'rgba(16, 185, 129, 0.08)' :
                                             log.action === 'update' ? 'rgba(245, 158, 11, 0.08)' :
                                             log.action === 'delete' ? 'rgba(239, 68, 68, 0.08)' :
                                             'rgba(139, 92, 246, 0.08)',
                              color: log.action === 'create' ? '#10b981' :
                                     log.action === 'update' ? '#f59e0b' :
                                     log.action === 'delete' ? '#ef4444' :
                                     '#8b5cf6',
                              border: log.action === 'create' ? '1px solid rgba(16, 185, 129, 0.15)' :
                                      log.action === 'update' ? '1px solid rgba(245, 158, 11, 0.15)' :
                                      log.action === 'delete' ? '1px solid rgba(239, 68, 68, 0.15)' :
                                      '1px solid rgba(139, 92, 246, 0.15)'
                            }}>
                              <ActionIcon action={log.action} />
                              {log.action === 'settings_change' ? 'config' : log.action}
                            </span>
                          </div>
                          
                          {/* Content Description */}
                          <span style={{ 
                            fontSize: '0.85rem', 
                            color: 'var(--text-primary)',
                            wordBreak: 'break-word',
                            lineHeight: '1.3'
                          }}>
                            {log.description}
                          </span>
                        </div>
                      </div>
                      
                      {/* Right: Amount & Time */}
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', justifyContent: 'center', flexShrink: 0 }}>
                        {log.amount !== undefined && (
                          <span style={{ 
                            fontSize: '0.85rem', 
                            fontWeight: 700, 
                            color: 'var(--text-primary)',
                            fontFamily: 'monospace',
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
            backgroundColor: 'var(--bg-opacity-03)',
            border: 'var(--border-weight) solid var(--border-color)',
            borderRadius: 'var(--radius-md)',
            color: 'var(--text-primary)',
            fontSize: '0.85rem',
            fontWeight: 600,
            cursor: 'pointer',
            transition: 'background-color 0.2s',
            marginTop: '0.5rem'
          }}
          className="hover-bg-opacity"
        >
          Load More Activities
        </button>
      )}
    </div>
  );
};
