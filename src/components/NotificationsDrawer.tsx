import React, { useState, useRef } from 'react';
import {
  Bell,
  Check,
  ChevronRight,
  CircleAlert,
  CreditCard,
  PiggyBank,
  Receipt,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import type { AppNotification, Expense } from '../types';
import type { HapticOptions, HapticType } from '../utils/nativeHaptics';

const parseNotificationMeta = (rawMeta: AppNotification['meta']): Record<string, any> | undefined => {
  if (!rawMeta) return undefined;
  if (typeof rawMeta === 'string') {
    try {
      return JSON.parse(rawMeta);
    } catch {
      return undefined;
    }
  }
  return rawMeta as Record<string, any>;
};

const hasNotificationAction = (n: AppNotification): boolean => {
  const meta = parseNotificationMeta(n.meta);
  if (!meta) return false;
  return Boolean(meta.expenseId || meta.goalId || meta.accountId || meta.url || meta.prefill || meta.amount);
};

const formatRelativeNotificationTime = (timestamp?: string): string => {
  if (!timestamp) return '';
  const d = new Date(timestamp);
  if (isNaN(d.getTime())) return '';

  const diffMs = Date.now() - d.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins >= 0 && diffMins < 1) return 'Just now';
  if (diffMins > 0 && diffMins < 60) return `${diffMins}m ago`;

  const diffHours = Math.floor(diffMins / 60);
  if (diffHours > 0 && diffHours < 24 && d.toDateString() === new Date().toDateString()) {
    return `${diffHours}h ago`;
  }

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) {
    return `Yesterday · ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  }

  const isSameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString([], isSameYear ? { month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', year: '2-digit' });
};

type NotificationDateGroup = 'Today' | 'Yesterday' | 'Earlier';

const getNotificationDateGroup = (timestamp?: string): NotificationDateGroup => {
  if (!timestamp) return 'Earlier';
  const d = new Date(timestamp);
  if (isNaN(d.getTime())) return 'Earlier';
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return 'Today';
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return 'Earlier';
};

interface SwipeableNotificationCardProps {
  notification: AppNotification;
  onClick: () => void;
  onDelete: (id: string) => void;
  onHaptic?: (type?: HapticType, options?: HapticOptions) => void;
  showDivider?: boolean;
  isActionable?: boolean;
}

const SwipeableNotificationCard: React.FC<SwipeableNotificationCardProps> = ({
  notification: n,
  onClick,
  onDelete,
  onHaptic,
  showDivider = false,
  isActionable = false,
}) => {
  const [translateX, setTranslateX] = useState(0);
  const [isSwiping, setIsSwiping] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const isDraggingRef = useRef(false);
  const isHorizontalSwipeRef = useRef<boolean | null>(null);
  const thresholdHapticFiredRef = useRef(false);

  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    startXRef.current = touch.clientX;
    startYRef.current = touch.clientY;
    isDraggingRef.current = true;
    isHorizontalSwipeRef.current = null;
    thresholdHapticFiredRef.current = false;
    setIsSwiping(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDraggingRef.current) return;
    const touch = e.touches[0];
    const deltaX = touch.clientX - startXRef.current;
    const deltaY = touch.clientY - startYRef.current;

    if (isHorizontalSwipeRef.current === null) {
      if (Math.abs(deltaX) > 8 || Math.abs(deltaY) > 8) {
        if (Math.abs(deltaY) > Math.abs(deltaX)) {
          isHorizontalSwipeRef.current = false;
          isDraggingRef.current = false;
          setIsSwiping(false);
          setTranslateX(0);
          return;
        } else {
          isHorizontalSwipeRef.current = true;
        }
      } else {
        return;
      }
    }

    if (!isHorizontalSwipeRef.current) return;

    if (deltaX < 0) {
      const clampedX = Math.max(deltaX, -100);
      if (clampedX < -60 && !thresholdHapticFiredRef.current) {
        thresholdHapticFiredRef.current = true;
        onHaptic?.('light');
      } else if (clampedX >= -60) {
        thresholdHapticFiredRef.current = false;
      }
      setTranslateX(clampedX);
    } else {
      setTranslateX(Math.min(deltaX * 0.15, 10));
    }
  };

  const handleTouchEnd = () => {
    if (!isDraggingRef.current && isHorizontalSwipeRef.current === null) {
      setTranslateX(0);
      return;
    }
    isDraggingRef.current = false;
    setIsSwiping(false);

    if (isHorizontalSwipeRef.current && translateX < -60) {
      onHaptic?.('medium');
      setTranslateX(-250);
      setIsDeleting(true);
      setTimeout(() => {
        onDelete(n.id);
      }, 200);
    } else {
      setTranslateX(0);
    }
    isHorizontalSwipeRef.current = null;
  };

  const isUnread = n.status === 'unread';
  const formattedTime = formatRelativeNotificationTime(n.timestamp);

  const renderNotifIcon = () => {
    const iconColor = isUnread ? 'var(--accent)' : 'var(--text-primary)';
    if (n.type === 'expense') return <Receipt size={16} style={{ color: iconColor }} />;
    if (n.type === 'budget_alert') return <CircleAlert size={16} style={{ color: 'var(--semantic-negative)' }} />;
    if (n.type === 'savings') return <PiggyBank size={16} style={{ color: iconColor }} />;
    if (n.type === 'recurring') return <RefreshCw size={16} style={{ color: iconColor }} />;
    if ((n.title || '').toLowerCase().includes('bank')) return <CreditCard size={16} style={{ color: iconColor }} />;
    return <Bell size={16} style={{ color: iconColor }} />;
  };

  return (
    <div
      style={{
        position: 'relative',
        overflow: 'hidden',
        flexShrink: 0,
        width: '100%',
        borderTop: showDivider ? '1px solid var(--fold-divider)' : 'none',
        minHeight: isDeleting ? 0 : '58px',
        maxHeight: isDeleting ? 0 : '160px',
        opacity: isDeleting ? 0 : 1,
        transition: 'min-height 0.25s ease, max-height 0.25s ease, opacity 0.2s ease',
        touchAction: 'pan-y',
      }}
    >
      {/* Background Red Action for Swipe-to-Delete */}
      <div
        onClick={(e) => {
          e.stopPropagation();
          onHaptic?.('medium');
          setIsDeleting(true);
          setTimeout(() => onDelete(n.id), 200);
        }}
        style={{
          position: 'absolute',
          inset: 0,
          background: 'var(--semantic-negative)',
          display: translateX < 0 || isDeleting ? 'flex' : 'none',
          alignItems: 'center',
          justifyContent: 'flex-end',
          paddingRight: '1.25rem',
          color: '#ffffff',
          fontWeight: 700,
          fontSize: '0.72rem',
          gap: '0.35rem',
          cursor: 'pointer',
          zIndex: 1,
        }}
      >
        <Trash2 size={16} />
        <span>Delete</span>
      </div>

      {/* Foreground Row */}
      <div
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onClick={() => {
          if (Math.abs(translateX) < 10) {
            onClick();
          }
        }}
        style={{
          transform: `translateX(${translateX}px)`,
          transition: isSwiping ? 'none' : 'transform 0.22s cubic-bezier(0.2, 0.8, 0.2, 1)',
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          padding: '0.82rem 0.95rem',
          minHeight: '56px',
          background: 'var(--bg-card)',
          cursor: 'pointer',
          position: 'relative',
          zIndex: 2,
          userSelect: 'none',
          WebkitUserSelect: 'none',
        }}
      >
        <div
          className="fold-icon-squircle"
          style={{
            width: '36px',
            height: '36px',
            flexShrink: 0,
            background: isUnread ? 'var(--accent-light)' : undefined,
            borderColor: isUnread ? 'var(--accent-border)' : undefined,
          }}
        >
          {renderNotifIcon()}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.18rem', flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.38rem', minWidth: 0, flex: 1 }}>
              {isUnread && (
                <span
                  style={{
                    width: '6px',
                    height: '6px',
                    borderRadius: '50%',
                    background: 'var(--accent)',
                    flexShrink: 0,
                  }}
                />
              )}
              <span
                style={{
                  fontSize: '0.84rem',
                  fontWeight: isUnread ? 700 : 600,
                  color: isUnread ? 'var(--text-primary)' : 'var(--text-secondary)',
                  textOverflow: 'ellipsis',
                  overflow: 'hidden',
                  whiteSpace: 'nowrap',
                }}
              >
                {n.title || 'Notification'}
              </span>
            </div>
            <span
              style={{
                fontSize: '0.68rem',
                color: 'var(--text-muted)',
                whiteSpace: 'nowrap',
                flexShrink: 0,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {formattedTime}
            </span>
          </div>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: 1.38 }}>
            {n.message || ''}
          </span>
        </div>

        {isActionable && (
          <ChevronRight size={15} style={{ color: 'var(--text-muted)', opacity: 0.65, flexShrink: 0 }} />
        )}
      </div>
    </div>
  );
};

export interface NotificationsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  userNotifications: AppNotification[];
  unreadCount: number;
  isSolo: boolean;
  expenses: Expense[];
  markNotificationAsRead: (id: string) => void;
  markAllNotificationsAsRead: () => void;
  clearAllNotifications: () => void;
  deleteNotification: (id: string) => void;
  showAlert: (title: string, message: string) => Promise<void>;
  showConfirm: (
    title: string,
    message: string,
    confirmText?: string,
    cancelText?: string,
    isDangerous?: boolean
  ) => Promise<boolean>;
  triggerHaptic: (type?: HapticType, options?: HapticOptions) => void;
  onOpenExpenseDetail: (expenseId: string) => void;
  onOpenGoal: (goalId: string) => void;
  onOpenAccount?: (accountId: string) => void;
  onOpenPrefillExpense: (data: any) => void;
}

export const NotificationsDrawer: React.FC<NotificationsDrawerProps> = ({
  isOpen,
  onClose,
  userNotifications,
  unreadCount,
  isSolo,
  expenses,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  clearAllNotifications,
  deleteNotification,
  showAlert,
  showConfirm,
  triggerHaptic,
  onOpenExpenseDetail,
  onOpenGoal,
  onOpenAccount,
  onOpenPrefillExpense,
}) => {
  const [notifFilter, setNotifFilter] = useState<'all' | 'unread'>('all');

  const closeDrawer = () => {
    setNotifFilter('all');
    onClose();
  };

  const filteredNotifications =
    notifFilter === 'unread'
      ? userNotifications.filter((n) => n.status === 'unread')
      : userNotifications;

  const dateGroups: { label: NotificationDateGroup; items: AppNotification[] }[] = (
    ['Today', 'Yesterday', 'Earlier'] as NotificationDateGroup[]
  )
    .map((label) => ({
      label,
      items: filteredNotifications.filter((n) => getNotificationDateGroup(n.timestamp) === label),
    }))
    .filter((g) => g.items.length > 0);

  const openLoggedExpenseDetail = async (targetId: string) => {
    const found = expenses.find((e) => e.id === targetId);
    closeDrawer();
    if (found) {
      onOpenExpenseDetail(found.id);
    } else {
      await showAlert('Transaction Unavailable', 'This transaction may have been deleted or archived.');
    }
  };

  const handleNotificationClick = async (n: AppNotification) => {
    triggerHaptic('light');
    markNotificationAsRead(n.id);
    const meta = parseNotificationMeta(n.meta);

    if (meta?.expenseId) {
      await openLoggedExpenseDetail(meta.expenseId);
      return;
    }

    if (meta?.goalId) {
      closeDrawer();
      onOpenGoal(meta.goalId);
      return;
    }

    if (meta?.accountId && !meta?.amount && !meta?.prefill) {
      closeDrawer();
      onOpenAccount?.(meta.accountId);
      return;
    }

    const openPrefill = (fields: {
      amount: number;
      title: string;
      category: string;
      date?: string;
      accountId?: string;
      tags?: string[];
      paidBy?: 'A' | 'B';
      ownership?: 'ours' | 'mine' | 'partner';
      bucketId?: string;
      notes?: string;
      idempotencyKey?: string;
      originalAmount?: number;
      originalCurrency?: string;
      exchangeRate?: number;
      recurringExpenseId?: string;
      rawMerchant?: string;
    }) => {
      let notifDate = fields.date;
      if (!notifDate && n.timestamp) {
        const d = new Date(n.timestamp);
        if (!isNaN(d.getTime())) {
          notifDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        }
      }
      onOpenPrefillExpense({
        amount: fields.amount,
        title: fields.title,
        category: fields.category,
        date: notifDate,
        accountId: fields.accountId,
        tags: fields.tags,
        paidBy: fields.paidBy,
        ownership: fields.ownership,
        bucketId: fields.bucketId,
        notes: fields.notes,
        idempotencyKey: fields.idempotencyKey,
        originalAmount: fields.originalAmount,
        originalCurrency: fields.originalCurrency,
        exchangeRate: fields.exchangeRate,
        recurringExpenseId: fields.recurringExpenseId,
        isRecurring: !!fields.recurringExpenseId,
        emailRawMerchant: fields.rawMerchant,
      });
      closeDrawer();
    };

    if (meta?.isExternalVerification || (typeof meta?.url === 'string' && meta.url.startsWith('https://mail.google.com/'))) {
      const verificationCode = meta?.verificationCode;
      if (meta?.url) {
        const shouldOpen = await showConfirm(
          'Gmail Forwarding Verification',
          verificationCode
            ? `Confirmation code: ${verificationCode}\n\nOpen the Gmail confirmation link to verify email forwarding?`
            : n.message,
          'Open Link',
          'Close'
        );
        if (shouldOpen) {
          window.open(meta.url, '_blank', 'noopener,noreferrer');
        }
      } else if (verificationCode) {
        await showAlert(
          'Gmail Verification Code',
          `Enter confirmation code ${verificationCode} in Gmail → Settings → Forwarding.`
        );
      } else {
        await showAlert(n.title, n.message);
      }
      return;
    }

    if (meta?.url) {
      const resolvedUrl = new URL(meta.url, window.location.href);
      const urlParams = resolvedUrl.searchParams;
      if (urlParams.get('prefill') === 'true') {
        const rawTags = urlParams.get('tags');
        const parsedTags = rawTags
          ? rawTags.split(',').map((t) => t.trim()).filter(Boolean)
          : (Array.isArray(meta?.tags) ? meta.tags : undefined);
        const urlPaidBy = urlParams.get('paidBy');
        const paidBy = urlPaidBy === 'A' || urlPaidBy === 'B' ? urlPaidBy : meta?.paidBy;
        const urlOwnership = urlParams.get('ownership');
        const ownership =
          urlOwnership === 'ours' || urlOwnership === 'mine' || urlOwnership === 'partner'
            ? urlOwnership
            : meta?.ownership;

        openPrefill({
          amount: parseFloat(urlParams.get('amount') || '0'),
          title: urlParams.get('title') || '',
          category: urlParams.get('category') || '',
          date: urlParams.get('date') || meta?.date,
          accountId: urlParams.get('accountId') || meta?.accountId,
          tags: parsedTags,
          paidBy,
          ownership,
          bucketId: urlParams.get('bucketId') || meta?.bucketId,
          notes: urlParams.get('notes') || meta?.notes,
          idempotencyKey: urlParams.get('idempotencyKey') || meta?.idempotencyKey,
          originalAmount: urlParams.get('originalAmount') ? parseFloat(urlParams.get('originalAmount') || '0') : undefined,
          originalCurrency: urlParams.get('originalCurrency') || undefined,
          exchangeRate: urlParams.get('exchangeRate') ? parseFloat(urlParams.get('exchangeRate') || '1') : undefined,
          recurringExpenseId: urlParams.get('recurringExpenseId') || undefined,
          rawMerchant: urlParams.get('rawMerchant') || meta?.rawMerchant || undefined,
        });
        return;
      }

      const editId = urlParams.get('editId');
      if (editId) {
        await openLoggedExpenseDetail(editId);
        return;
      }
    }

    if (meta?.prefill || meta?.amount) {
      openPrefill({
        amount: meta?.amount || 0,
        title: meta?.title || '',
        category: meta?.category || '',
        date: meta?.date,
        accountId: meta?.accountId,
        tags: Array.isArray(meta?.tags) ? meta.tags : undefined,
        paidBy: meta?.paidBy,
        ownership: meta?.ownership,
        bucketId: meta?.bucketId,
        notes: meta?.notes,
        idempotencyKey: meta?.idempotencyKey,
        originalAmount: meta?.originalAmount,
        originalCurrency: meta?.originalCurrency,
        exchangeRate: meta?.exchangeRate,
        recurringExpenseId: meta?.recurringExpenseId,
        rawMerchant: meta?.rawMerchant || undefined,
      });
      return;
    }

    closeDrawer();
  };

  return (
    <>
      <div
        className={`bottom-sheet-backdrop ${isOpen ? 'show' : ''}`}
        style={{ zIndex: 1300 }}
        onClick={() => {
          triggerHaptic('light');
          closeDrawer();
        }}
      />
      <div
        className={`bottom-sheet-panel ${isOpen ? 'show' : ''}`}
        style={{ height: '80vh', maxHeight: '90%', display: 'flex', flexDirection: 'column', zIndex: 1301 }}
      >
        <div className="bottom-sheet-grab" />
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, padding: '0.5rem 0.25rem', overflow: 'hidden' }}>
          {/* Header */}
          <div className="fold-sheet-header" style={{ marginBottom: '0.85rem', flexShrink: 0 }}>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                closeDrawer();
              }}
              aria-label="Close notifications"
              className="fold-circle-close-btn"
            >
              <X size={16} />
            </button>
            <div className="fold-sheet-title-wrap">
              <h3 className="fold-sheet-title">Notifications</h3>
              <p className="fold-sheet-subtitle">
                {unreadCount > 0
                  ? `${unreadCount} unread`
                  : isSolo
                    ? 'Expenses, bills & goal updates'
                    : 'Activity, bills & partner updates'}
              </p>
            </div>
            {unreadCount > 0 ? (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  markAllNotificationsAsRead();
                }}
                aria-label="Mark all notifications as read"
                title="Mark all as read"
                className="fold-circle-confirm-btn"
              >
                <Check size={16} />
              </button>
            ) : (
              <div style={{ width: '36px', height: '36px', flexShrink: 0 }} />
            )}
          </div>

          {/* Filter + Clear bar */}
          {userNotifications.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '0.85rem', flexShrink: 0 }}>
              <div className="segment-tabs" style={{ display: 'inline-flex', width: 'auto' }}>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setNotifFilter('all');
                  }}
                  className={`segment-tab ${notifFilter === 'all' ? 'active' : ''}`}
                  style={{ padding: '0.3rem 0.78rem', fontSize: '0.73rem', border: 'none', cursor: 'pointer' }}
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setNotifFilter('unread');
                  }}
                  className={`segment-tab ${notifFilter === 'unread' ? 'active' : ''}`}
                  style={{ padding: '0.3rem 0.78rem', fontSize: '0.73rem', border: 'none', cursor: 'pointer' }}
                >
                  Unread{unreadCount > 0 ? ` (${unreadCount})` : ''}
                </button>
              </div>

              <button
                type="button"
                onClick={async () => {
                  triggerHaptic('medium');
                  const confirmed = await showConfirm(
                    'Clear Notifications',
                    'Remove all notifications from your inbox? This cannot be undone.',
                    'Clear All',
                    'Cancel',
                    true
                  );
                  if (confirmed) {
                    triggerHaptic('medium');
                    clearAllNotifications();
                    setNotifFilter('all');
                  }
                }}
                style={{
                  padding: '0.38rem 0.78rem',
                  fontSize: '0.73rem',
                  fontWeight: 700,
                  borderRadius: 'var(--radius-full)',
                  background: 'var(--semantic-negative-bg)',
                  border: '1px solid var(--semantic-negative-border)',
                  color: 'var(--semantic-negative)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.3rem',
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                <Trash2 size={13} />
                <span>Clear all</span>
              </button>
            </div>
          )}

          {/* Notifications List */}
          <div className="no-scrollbar" style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.85rem', paddingBottom: '2.5rem' }}>
            {userNotifications.length === 0 ? (
              <div className="fold-inner-card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '2.5rem 1.5rem', gap: '0.55rem', marginTop: '0.5rem' }}>
                <div className="fold-icon-squircle" style={{ width: '44px', height: '44px' }}>
                  <Bell size={20} style={{ color: 'var(--text-secondary)' }} />
                </div>
                <span style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--text-primary)' }}>All caught up!</span>
                <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', textAlign: 'center' }}>
                  No new expenses, bills, or goal alerts.
                </span>
              </div>
            ) : filteredNotifications.length === 0 ? (
              <div className="fold-inner-card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '2.25rem 1.5rem', gap: '0.55rem', marginTop: '0.5rem' }}>
                <div className="fold-icon-squircle" style={{ width: '42px', height: '42px' }}>
                  <Check size={19} style={{ color: 'var(--semantic-positive)' }} />
                </div>
                <span style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--text-primary)' }}>No unread notifications</span>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setNotifFilter('all');
                  }}
                  className="fold-pill-slate"
                  style={{ marginTop: '0.25rem', padding: '0.4rem 0.9rem', fontSize: '0.74rem' }}
                >
                  Show all ({userNotifications.length})
                </button>
              </div>
            ) : (
              dateGroups.map((group) => (
                <div key={group.label} style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  <span
                    style={{
                      fontSize: '0.68rem',
                      fontWeight: 700,
                      color: 'var(--text-muted)',
                      textTransform: 'uppercase',
                      letterSpacing: '0.06em',
                      paddingLeft: '0.25rem',
                    }}
                  >
                    {group.label}
                  </span>
                  <div className="fold-inner-card" style={{ padding: 0, overflow: 'hidden' }}>
                    {group.items.map((n, idx) => (
                      <SwipeableNotificationCard
                        key={n.id}
                        notification={n}
                        showDivider={idx > 0}
                        isActionable={hasNotificationAction(n)}
                        onHaptic={triggerHaptic}
                        onDelete={deleteNotification}
                        onClick={() => {
                          handleNotificationClick(n);
                        }}
                      />
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </>
  );
};
