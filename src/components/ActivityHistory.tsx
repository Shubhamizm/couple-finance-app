import React, { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  Activity,
  ArrowLeft,
  Check,
  ChevronRight,
  Folder,
  Pencil,
  Plus,
  Settings,
  Trash2,
} from 'lucide-react';
import type { ActivityLogEntry } from '../types';
import { IOS_HAPTIC_SWITCH_ID, triggerNativeHaptic, isHapticEnabled } from '../utils/nativeHaptics';

interface ActivityHistoryProps {
  onBack: () => void;
  onSelectExpense?: (expenseId: string) => void;
  onSelectActivity?: (log: ActivityLogEntry) => void;
}

type ActivityFilter = 'all' | 'yours' | 'partner';

const stripLogPrefix = (description: string): string => {
  const cleaned = description
    .replace(
      /^(?:Automatically\s+paid\s+recurring|Logged|Added|Created|Updated|Edited|Deleted|Removed|Archived|Restored|Closed|Reopened)\s+(?:expense|recurring\s+(?:bill|plan)|subscription|(?:shared|personal)?\s*budget(?:\s+for)?|savings\s+goal|goal|space|bucket|category\s+configurations|category|payment\s+account|household\s+settings?|journey\s+milestone|milestone)\s*:?\s*/i,
      ''
    )
    .trim();
  return cleaned;
};

const getActivityHeadline = (log: ActivityLogEntry, actorLabel: string): string => {
  const lowerDesc = log.description.toLowerCase();

  if (lowerDesc.includes('payment account')) {
    if (lowerDesc.startsWith('archived')) return `${actorLabel} archived a payment account`;
    if (lowerDesc.startsWith('restored')) return `${actorLabel} restored a payment account`;
    if (log.action === 'create') return `${actorLabel} added a payment account`;
    if (log.action === 'delete') return `${actorLabel} archived a payment account`;
    return `${actorLabel} updated a payment account`;
  }

  if (lowerDesc.includes('category')) {
    if (lowerDesc.startsWith('archived')) return `${actorLabel} archived a category`;
    if (lowerDesc.startsWith('restored')) return `${actorLabel} restored a category`;
    if (log.action === 'create') return `${actorLabel} added a category`;
    if (log.action === 'delete') return `${actorLabel} archived a category`;
    return `${actorLabel} updated categories`;
  }

  switch (log.entityType) {
    case 'expense':
      if (lowerDesc.startsWith('automatically paid recurring')) {
        return `${actorLabel} paid a recurring bill`;
      }
      if (lowerDesc.startsWith('bulk updated')) {
        return `${actorLabel} updated multiple expenses`;
      }
      if (lowerDesc.startsWith('bulk deleted')) {
        return `${actorLabel} deleted multiple expenses`;
      }
      if (log.action === 'create') return `${actorLabel} added an expense`;
      if (log.action === 'delete') return `${actorLabel} deleted an expense`;
      return `${actorLabel} updated an expense`;
    case 'recurring':
      if (log.action === 'create') return `${actorLabel} added a recurring bill`;
      if (log.action === 'delete') return `${actorLabel} deleted a recurring bill`;
      return `${actorLabel} updated a recurring bill`;
    case 'budget':
      if (log.action === 'create') return `${actorLabel} set a budget`;
      if (log.action === 'delete') return `${actorLabel} removed a budget`;
      return `${actorLabel} updated a budget`;
    case 'goal':
      if (log.action === 'create') return `${actorLabel} created a savings goal`;
      if (log.action === 'delete') return `${actorLabel} deleted a savings goal`;
      if (lowerDesc.includes('contribut') || lowerDesc.includes('milestone')) {
        return `${actorLabel} updated savings progress`;
      }
      return `${actorLabel} updated a savings goal`;
    case 'bucket':
      if (lowerDesc.startsWith('closed')) return `${actorLabel} archived a space`;
      if (lowerDesc.startsWith('reopened')) return `${actorLabel} reopened a space`;
      if (log.action === 'create') return `${actorLabel} created a space`;
      if (log.action === 'delete') return `${actorLabel} deleted a space`;
      return `${actorLabel} updated a space`;
    case 'milestone':
      if (log.action === 'create') return `${actorLabel} added a milestone`;
      if (log.action === 'delete') return `${actorLabel} deleted a milestone`;
      return `${actorLabel} updated a milestone`;
    case 'household':
    default:
      return `${actorLabel} updated settings`;
  }
};

const renderActivitySquircle = (log: ActivityLogEntry) => {
  if (log.action === 'delete') {
    return (
      <div
        className="fold-icon-squircle"
        style={{
          width: '38px',
          height: '38px',
          background: 'var(--semantic-negative-bg)',
          color: 'var(--semantic-negative)',
          borderColor: 'var(--semantic-negative-border)',
        }}
      >
        <Trash2 size={16} />
      </div>
    );
  }

  if (log.entityType === 'goal') {
    return (
      <div
        className="fold-icon-squircle"
        style={{
          width: '38px',
          height: '38px',
          background: 'var(--semantic-positive-bg)',
          color: 'var(--semantic-positive)',
          borderColor: 'var(--semantic-positive-border)',
        }}
      >
        <Check size={17} strokeWidth={2.4} />
      </div>
    );
  }

  if (log.entityType === 'bucket') {
    return (
      <div className="fold-icon-squircle" style={{ width: '38px', height: '38px', color: 'var(--text-primary)' }}>
        <Folder size={16} />
      </div>
    );
  }

  if (log.action === 'settings_change' || log.entityType === 'household') {
    return (
      <div className="fold-icon-squircle" style={{ width: '38px', height: '38px', color: 'var(--text-primary)' }}>
        {log.action === 'create' ? <Plus size={17} /> : <Settings size={16} />}
      </div>
    );
  }

  if (log.action === 'update') {
    return (
      <div className="fold-icon-squircle" style={{ width: '38px', height: '38px', color: 'var(--text-primary)' }}>
        <Pencil size={15} />
      </div>
    );
  }

  return (
    <div className="fold-icon-squircle" style={{ width: '38px', height: '38px', color: 'var(--text-primary)' }}>
      <Plus size={17} />
    </div>
  );
};

export const ActivityHistory: React.FC<ActivityHistoryProps> = ({
  onBack,
  onSelectExpense,
  onSelectActivity,
}) => {
  const {
    activityLogs,
    expenses,
    buckets,
    accounts,
    savingsGoals,
    recurringExpenses,
    categories,
    budgets,
    milestones,
    household,
    currentUser,
    profile,
  } = useApp();
  const isSolo = profile?.status === 'solo';
  const partnerUser: 'A' | 'B' = currentUser === 'A' ? 'B' : 'A';
  const partnerName =
    (partnerUser === 'A' ? household.nameA : household.nameB)?.trim() || 'Partner';

  const [filter, setFilter] = useState<ActivityFilter>('all');
  const [visibleCount, setVisibleCount] = useState(30);
  const hapticsEnabled = isHapticEnabled();

  const existingExpenseIds = useMemo(() => new Set(expenses.map((e) => e.id)), [expenses]);
  const existingBucketIds = useMemo(() => new Set(buckets.map((b) => b.id)), [buckets]);
  const existingAccountIds = useMemo(() => new Set(accounts.map((a) => a.id)), [accounts]);
  const existingGoalIds = useMemo(() => new Set(savingsGoals.map((g) => g.id)), [savingsGoals]);
  const existingRecurringIds = useMemo(
    () => new Set(recurringExpenses.map((r) => r.id)),
    [recurringExpenses]
  );
  const existingCategoryIds = useMemo(() => new Set(categories.map((c) => c.id)), [categories]);
  const existingBudgetCategoryIds = useMemo(
    () => new Set(budgets.map((b) => b.category)),
    [budgets]
  );
  const existingMilestoneIds = useMemo(() => new Set(milestones.map((m) => m.id)), [milestones]);

  const canOpenActivityEntity = (log: ActivityLogEntry): boolean => {
    const lowerDesc = log.description.toLowerCase();
    if (lowerDesc.includes('payment account')) {
      return existingAccountIds.has(log.entityId);
    }
    if (lowerDesc.includes('category')) {
      return existingCategoryIds.has(log.entityId) || log.action !== 'delete';
    }
    if (log.action === 'delete') return false;

    switch (log.entityType) {
      case 'expense':
        return existingExpenseIds.has(log.entityId);
      case 'bucket':
        return existingBucketIds.has(log.entityId);
      case 'goal':
        return existingGoalIds.has(log.entityId);
      case 'recurring':
        return existingRecurringIds.has(log.entityId);
      case 'budget':
        return (
          existingBudgetCategoryIds.has(log.entityId) || existingCategoryIds.has(log.entityId)
        );
      case 'milestone':
        return existingMilestoneIds.has(log.entityId);
      case 'household':
        return true;
      default:
        return false;
    }
  };

  const filteredLogs = useMemo(() => {
    const sorted = [...activityLogs].sort((a, b) => b.timestamp.localeCompare(a.timestamp));
    if (filter === 'yours') {
      return sorted.filter((l) => l.userId === currentUser);
    }
    if (filter === 'partner') {
      return sorted.filter((l) => l.userId === partnerUser);
    }
    return sorted;
  }, [activityLogs, filter, currentUser, partnerUser]);

  const visibleLogs = filteredLogs.slice(0, visibleCount);
  const hasMore = filteredLogs.length > visibleCount;

  const loadMore = () => {
    triggerNativeHaptic('light', hapticsEnabled);
    setVisibleCount((prev) => prev + 30);
  };

  const formatDateHeader = (isoString: string) => {
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return 'RECENT';
    return d
      .toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
      .toUpperCase();
  };

  const groups: Record<string, ActivityLogEntry[]> = {};
  visibleLogs.forEach((log) => {
    const header = formatDateHeader(log.timestamp);
    if (!groups[header]) {
      groups[header] = [];
    }
    groups[header].push(log);
  });

  return (
    <div
      className="animate-fade-in"
      style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem', paddingBottom: '2.5rem' }}
    >
      {/* App-Consistent Fold Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', minHeight: '36px', width: '100%' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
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
              touchAction: 'manipulation',
              userSelect: 'none',
              WebkitUserSelect: 'none',
            }}
          >
            <ArrowLeft size={20} />
          </label>
          <h2
            style={{
              fontSize: '1.55rem',
              fontFamily: 'var(--font-title)',
              fontWeight: 800,
              letterSpacing: '-0.02em',
              margin: 0,
              color: 'var(--text-primary)',
            }}
          >
            Activity History
          </h2>
        </div>
      </div>

      {/* Segmented Filter Tabs */}
      {!isSolo && (
        <div className="segment-tabs" role="tablist" aria-label="Filter activity by member">
          {(
            [
              { id: 'all', label: 'All activity' },
              { id: 'yours', label: 'Yours' },
              { id: 'partner', label: `${partnerName}'s` },
            ] as const
          ).map((tab) => {
            const isActive = filter === tab.id;
            return (
              <label
                key={tab.id}
                htmlFor={hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                role="tab"
                tabIndex={0}
                aria-selected={isActive}
                className={`segment-tab ${isActive ? 'active' : ''}`}
                onClick={() => {
                  triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                  setFilter(tab.id);
                  setVisibleCount(30);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    triggerNativeHaptic('light', hapticsEnabled);
                    setFilter(tab.id);
                    setVisibleCount(30);
                  }
                }}
                style={{
                  touchAction: 'manipulation',
                  userSelect: 'none',
                  WebkitUserSelect: 'none',
                }}
              >
                {tab.label}
              </label>
            );
          })}
        </div>
      )}

      {/* Date Sections */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
        {filteredLogs.length === 0 ? (
          <div
            className="fold-inner-card"
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '2.75rem 1.5rem',
              gap: '0.55rem',
              textAlign: 'center',
            }}
          >
            <div className="fold-icon-squircle" style={{ width: '44px', height: '44px' }}>
              <Activity size={20} style={{ color: 'var(--text-secondary)' }} />
            </div>
            <span style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              No activity logged yet
            </span>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              {filter === 'all'
                ? 'Updates, edits, and deletions will appear here.'
                : 'No recorded activity for this filter yet.'}
            </span>
          </div>
        ) : (
          Object.keys(groups).map((dateHeader) => (
            <div key={dateHeader}>
              {/* Uppercase Date Header */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '0.5rem',
                  padding: '0 0.25rem',
                }}
              >
                <span
                  style={{
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    color: 'var(--text-secondary)',
                  }}
                >
                  {dateHeader}
                </span>
              </div>

              {/* Grouped Card */}
              <div className="fold-inner-card" style={{ padding: 0, overflow: 'hidden' }}>
                {groups[dateHeader].map((log, idx) => {
                  const actorLabel = log.userId === currentUser ? 'You' : partnerName;
                  const headline = getActivityHeadline(log, actorLabel);
                  const cleanDetail = stripLogPrefix(log.description);
                  const formattedTime = new Date(log.timestamp).toLocaleTimeString(undefined, {
                    hour: 'numeric',
                    minute: '2-digit',
                    hour12: true,
                  });
                  const subtitle = cleanDetail
                    ? `${cleanDetail} · ${formattedTime}`
                    : formattedTime;

                  const canInspect = Boolean(
                    canOpenActivityEntity(log) &&
                      (onSelectActivity || (log.entityType === 'expense' && onSelectExpense))
                  );

                  const handleOpenRow = () => {
                    if (!canInspect) return;
                    if (onSelectActivity) {
                      onSelectActivity(log);
                    } else if (log.entityType === 'expense' && onSelectExpense) {
                      onSelectExpense(log.entityId);
                    }
                  };

                  return (
                    <label
                      key={log.id}
                      htmlFor={canInspect && hapticsEnabled ? IOS_HAPTIC_SWITCH_ID : undefined}
                      role={canInspect ? 'button' : undefined}
                      tabIndex={canInspect ? 0 : undefined}
                      className={canInspect ? 'clickable' : undefined}
                      onClick={() => {
                        if (!canInspect) return;
                        triggerNativeHaptic('light', hapticsEnabled, { skipIosSwitch: true });
                        handleOpenRow();
                      }}
                      onKeyDown={(e) => {
                        if (!canInspect) return;
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          triggerNativeHaptic('light', hapticsEnabled);
                          handleOpenRow();
                        }
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.8rem',
                        padding: '0.88rem 1rem',
                        borderTop: idx > 0 ? '1px solid var(--fold-divider)' : 'none',
                        cursor: canInspect ? 'pointer' : 'default',
                        touchAction: 'manipulation',
                        userSelect: 'none',
                        WebkitUserSelect: 'none',
                      }}
                    >
                      {/* Left: Squircle Icon + Headline & Secondary Detail */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', flex: 1, minWidth: 0 }}>
                        {renderActivitySquircle(log)}

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.16rem', minWidth: 0, flex: 1 }}>
                          <span
                            style={{
                              fontSize: '0.88rem',
                              fontWeight: 700,
                              color: 'var(--text-primary)',
                              lineHeight: 1.25,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {headline}
                          </span>
                          <span
                            style={{
                              fontSize: '0.74rem',
                              color: 'var(--text-muted)',
                              lineHeight: 1.3,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {subtitle}
                          </span>
                        </div>
                      </div>

                      {/* Right: Amount or Inspect Chevron */}
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.3rem',
                          flexShrink: 0,
                        }}
                      >
                        {log.amount !== undefined && (
                          <span
                            className="tabular"
                            style={{
                              fontSize: '0.88rem',
                              fontWeight: 700,
                              color: 'var(--text-primary)',
                            }}
                          >
                            {household.currency}
                            {log.amount.toLocaleString()}
                          </span>
                        )}
                        {canInspect && (
                          <ChevronRight size={15} style={{ color: 'var(--text-muted)' }} />
                        )}
                      </div>
                    </label>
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
          className="fold-pill-slate"
          style={{
            width: '100%',
            justifyContent: 'center',
            padding: '0.75rem 1rem',
            fontSize: '0.84rem',
          }}
        >
          Load More Activities
        </button>
      )}
    </div>
  );
};
