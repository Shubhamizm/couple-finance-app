import React, { useState, useEffect, useRef, Suspense, lazy } from 'react';
import { useApp, CategoryIcon, getMappedLucideIconName, resolveItemIcon, isBrandIconKey } from './context/AppContext';
import { Dashboard } from './components/Dashboard';
import { BucketsTab } from './components/BucketsTab';
import { MoreTab } from './components/MoreTab';
import { ConfettiCelebration } from './components/ConfettiCelebration';
import { BucketForm } from './components/BucketForm';
import { BudgetForm } from './components/BudgetForm';
import { CustomDialog } from './components/CustomDialog';
import { DatePickerSheet } from './components/DatePickerSheet';
import { FoldAmount } from './components/FoldAmount';
import { FoldPickerSheet, type FoldPickerItem } from './components/FoldPickerSheet';
import { HoneylyLogo } from './components/HoneylyLogo';
import { buildFrequencyMap, getQuickPickSlice, sortByFrequency } from './utils/pickerHelpers';

const Ledger = lazy(() => import('./components/Ledger').then(m => ({ default: m.Ledger })));
const Budgets = lazy(() => import('./components/Budgets').then(m => ({ default: m.Budgets })));
const Savings = lazy(() => import('./components/Savings').then(m => ({ default: m.Savings })));
const Timeline = lazy(() => import('./components/Timeline').then(m => ({ default: m.Timeline })));
const ActivityHistory = lazy(() => import('./components/ActivityHistory').then(m => ({ default: m.ActivityHistory })));
const Reports = lazy(() => import('./components/Reports').then(m => ({ default: m.Reports })));
const ExpenseForm = lazy(() => import('./components/ExpenseForm').then(m => ({ default: m.ExpenseForm })));
const BucketDetailSheet = lazy(() => import('./components/BucketDetailSheet').then(m => ({ default: m.BucketDetailSheet })));
const AccountDetailSheet = lazy(() => import('./components/AccountDetailSheet').then(m => ({ default: m.AccountDetailSheet })));
import type { RecurringExpense, Account, AppNotification, CardRewardConfig } from './types';
import { CARD_REWARD_PRESETS_LIST, getCardRewardPreset } from './utils/cardRewardPresets';
import { calculateMonthlyAccountRewards } from './utils/cardRewardEngine';
import { triggerNativeHaptic, type HapticType } from './utils/nativeHaptics';
import { initNativeCapabilities } from './utils/nativeInit';
import {
  PiggyBank,
  Compass,
  RotateCcw,
  Plus,
  Target,
  LineChart,
  FolderHeart,
  Trash2,
  Edit2,
  ArrowLeft,
  ChevronRight,
  MoreHorizontal,
  Tag,
  MoreVertical,
  Check,
  Calendar,
  RefreshCw,
  X,
  GitFork,
  CircleAlert,
  Archive,
  ChevronDown,
  ChevronUp,
  Search,
  Smile,
  Palette,
  Info,
  Receipt,
  CreditCard,
  Type,
  Users,
  Share2,
  Settings,
  Globe,
  Database,
  FileDown,
  Bell,
  Bookmark,
  CalendarDays,
  Percent,
  Wallet,
  Fingerprint,
  Moon,
  Sparkles,
  Split,
  User,
  Activity,
  FileUp,
  Lock,
  Link,
  LogOut,
  Copy,
  Unlink,
  Wifi,
  Zap,
  Banknote,
  Landmark,
  Star,
  Heart,
  Clock,
  Flag
} from 'lucide-react';



import { EMOJI_CATEGORIES, EMOJI_LIST_WITH_TAGS, OTT_BRAND_ICONS } from './constants/emojis';
import { CURATED_COLORS, DASHBOARD_WIDGETS_CONFIG, tabMetadata, UI_TERMINOLOGY, AVAILABLE_CURRENCIES } from './constants/appConfig';
import { getFormattedDueDateOnly, getDaysRemainingOnly, getLocalDateString, getNextMonthStr } from './utils/dateHelpers';
import { formatNumberString, handleNumberInputChange } from './utils/numberHelpers';

// WebAuthn buffer conversion helpers
const bufferToBase64 = (buf: ArrayBuffer): string => {
  return btoa(String.fromCharCode(...new Uint8Array(buf)));
};

const base64ToBuffer = (base64: string): ArrayBuffer => {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
};

const ReactSplash: React.FC = () => {
  return (
    <div className="react-splash" style={{
      position: 'fixed',
      inset: 0,
      backgroundColor: 'var(--bg-app, #f8f9fc)',
      backgroundImage: 'radial-gradient(var(--dot-grid-color, rgba(108, 118, 150, 0.16)) 1px, transparent 1px)',
      backgroundSize: '16px 16px',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 99999,
    }}>
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '1.25rem',
        animation: 'fade-pulse 2s infinite ease-in-out',
      }}>
        <HoneylyLogo size={80} />
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.25rem' }}>
          <h1 style={{
            margin: 0,
            fontFamily: "var(--font-title)",
            fontSize: '1.85rem',
            fontWeight: 800,
            color: 'var(--text-primary, #17224b)',
            letterSpacing: '-0.03em'
          }}>honeyly</h1>
          <p style={{
            margin: 0,
            fontSize: '0.78rem',
            color: 'var(--text-secondary, #525d80)',
            fontFamily: "var(--font-sans)",
            fontWeight: 500
          }}>Shared Finances, Together</p>
        </div>
      </div>

      <div className="loader-bg" style={{
        width: '80px',
        height: '3px',
        background: 'var(--bg-opacity-08, rgba(23, 34, 75, 0.08))',
        borderRadius: '99px',
        marginTop: '2rem',
        overflow: 'hidden',
        position: 'relative',
      }}>
        <div style={{
          position: 'absolute',
          height: '100%',
          width: '45%',
          background: 'var(--accent, #2e8cff)',
          borderRadius: '99px',
          animation: 'loading-bar 1.5s infinite linear',
        }}></div>
      </div>
    </div>
  );
};

interface SwipeableNotificationCardProps {
  notification: AppNotification;
  onClick: () => void;
  onDelete: (id: string) => void;
  showDivider?: boolean;
}

const SwipeableNotificationCard: React.FC<SwipeableNotificationCardProps> = ({
  notification: n,
  onClick,
  onDelete,
  showDivider = false
}) => {
  const [translateX, setTranslateX] = useState(0);
  const [isSwiping, setIsSwiping] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const isDraggingRef = useRef(false);
  const isHorizontalSwipeRef = useRef<boolean | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    startXRef.current = touch.clientX;
    startYRef.current = touch.clientY;
    isDraggingRef.current = true;
    isHorizontalSwipeRef.current = null;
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
      setTranslateX(Math.max(deltaX, -100));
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

  let formattedTime = '';
  if (n.timestamp) {
    try {
      const d = new Date(n.timestamp);
      if (!isNaN(d.getTime())) {
        formattedTime = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' · ' + d.toLocaleDateString([], { month: 'short', day: 'numeric' });
      }
    } catch (err) {
      console.error("Error formatting notification timestamp:", err);
    }
  }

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
        touchAction: 'pan-y'
      }}
    >
      {/* Background Red Action for Swipe-to-Delete */}
      <div
        onClick={(e) => {
          e.stopPropagation();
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
          zIndex: 1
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
          padding: '0.85rem 0.9rem',
          minHeight: '54px',
          background: 'var(--bg-card, #ffffff)',
          cursor: 'pointer',
          position: 'relative',
          zIndex: 2,
          userSelect: 'none',
          WebkitUserSelect: 'none'
        }}
      >
        <div
          className="fold-icon-squircle"
          style={{
            width: '36px',
            height: '36px',
            flexShrink: 0,
            background: isUnread ? 'var(--accent-light)' : undefined,
            borderColor: isUnread ? 'var(--accent-border)' : undefined
          }}
        >
          {renderNotifIcon()}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.18rem', flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.38rem', minWidth: 0, flex: 1 }}>
              {isUnread && (
                <span style={{
                  width: '6px',
                  height: '6px',
                  borderRadius: '50%',
                  background: 'var(--accent)',
                  flexShrink: 0
                }} />
              )}
              <span style={{
                fontSize: '0.82rem',
                fontWeight: isUnread ? 700 : 600,
                color: isUnread ? 'var(--text-primary)' : 'var(--text-secondary)',
                textOverflow: 'ellipsis',
                overflow: 'hidden',
                whiteSpace: 'nowrap'
              }}>
                {n.title || 'Notification'}
              </span>
            </div>
            <span style={{ fontSize: '0.64rem', color: 'var(--text-muted)', whiteSpace: 'nowrap', flexShrink: 0 }}>
              {formattedTime}
            </span>
          </div>
          <span style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', lineHeight: 1.35 }}>
            {n.message || ''}
          </span>
        </div>

        {/* Delete trash button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setIsDeleting(true);
            setTimeout(() => onDelete(n.id), 200);
          }}
          style={{
            background: 'none',
            border: 'none',
            color: 'var(--text-muted)',
            opacity: 0.65,
            cursor: 'pointer',
            padding: '0.35rem',
            borderRadius: 'var(--radius-sm)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            transition: 'all 0.18s'
          }}
          title="Delete notification"
        >
          <Trash2 size={14} />
        </button>
      </div>
    </div>
  );
};

const App: React.FC = () => {
  const {
    currentUser,
    household,
    updateHousehold,
    categories,
    addCategory,
    editCategory,
    toggleArchiveCategory,
    recurringExpenses,
    addRecurringExpense,
    deleteRecurringExpense,
    editRecurringExpense,
    expenses,
    partnerInvited,
    setPartnerInvited,
    connectPartnerWithCode,
    savingsGoals,
    contributeToGoal,
    deleteSavingsGoal,
    buckets,
    notifications,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    clearAllNotifications,
    deleteNotification,
    fetchAndApplyExchangeRates,
    updateExchangeRate,
    dateFormat,
    setDateFormat,
    firstWeekday,
    setFirstWeekday,
    numberFormatStyle,
    setNumberFormatStyle,
    decimalPrecision,
    setDecimalPrecision,
    percentagePrecision,
    setPercentagePrecision,
    autoPayRecurring,
    setAutoPayRecurring,
    recurringPaidDateType,
    setRecurringPaidDateType,
    session,
    profile,
    householdMembers,
    signUp,
    signIn,
    signInWithGoogle,
    signOut,
    importLocalData,
    startSoloMode,
    loading: authLoading,
    isLocalMode,
    setIsLocalMode,
    isDemoMode,
    loadDemoData,
    clearAllLocalData,
    showAlert,
    showConfirm,
    showDatePicker,
    accounts,
    addAccount,
    editAccount,
    archiveAccount,
    accountsWarningThreshold,
    setAccountsWarningThreshold,
    accountsAutoSelect,
    setAccountsAutoSelect,
    spaceArchiveRules,
    setSpaceArchiveRule,
    autoSplitContributions,
    setAutoSplitContributions,
    focusGoalId,
    setFocusGoalId,
    budgetWarningThreshold,
    setBudgetWarningThreshold,
    budgetRolloverEnabled,
    setBudgetRolloverEnabled,
    deduplicateCloudData,
    isPushSubscribed,
    notificationPreferences,
    subscribeToPushNotifications,
    unsubscribeFromPushNotifications,
    updateNotificationPreference,
    deleteBucket
  } = useApp();

  const isSolo = profile?.status === 'solo';

  const userNotifications = notifications.filter(n => n.recipientId === currentUser);
  const unreadCount = userNotifications.filter(n => n.status === 'unread').length;

  const getCategoryIcon = (catId: string, size = 16, color?: string) => {
    const cat = categories.find(c => c.id === catId);
    return <CategoryIcon icon={cat?.icon || '🏷️'} size={size} color={color || 'var(--text-primary)'} />;
  };
  const getCategoryName = (catId?: string) => {
    if (!catId) return '';
    return categories.find(c => c.id === catId)?.name || catId;
  };

  // Navigation tab: dashboard, ledger, budgets, savings, timeline, buckets
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [selectedSavingsGoalId, setSelectedSavingsGoalId] = useState<string | null>(null);
  const [triggerCelebration, setTriggerCelebration] = useState(false);
  const [triggerMiniCelebration, setTriggerMiniCelebration] = useState(false);
  const [simulatedMonthlySavings, setSimulatedMonthlySavings] = useState<number | null>(null);
  const [activeSubScreen, setActiveSubScreen] = useState<string | null>(null);

  // Account Form states
  const [showAccountForm, setShowAccountForm] = useState(false);
  const [showAccountsSettingsSheet, setShowAccountsSettingsSheet] = useState(false);
  const [showSpacesSettingsSheet, setShowSpacesSettingsSheet] = useState(false);
  const [showSavingsSettingsSheet, setShowSavingsSettingsSheet] = useState(false);
  const [showBudgetsSettingsSheet, setShowBudgetsSettingsSheet] = useState(false);
  const [editingAccountId, setEditingAccountId] = useState<string | null>(null);
  const [detailAccountId, setDetailAccountId] = useState<string | null>(null);
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState<'credit' | 'debit' | 'cash' | 'upi' | 'other'>('debit');
  const [accOwner, setAccOwner] = useState<'A' | 'B' | 'joint'>('A');
  const [accLimit, setAccLimit] = useState('');
  const [accColor, setAccColor] = useState('#4f46e5');
  const [accIcon, setAccIcon] = useState('🏦');
  const [accDefaultForPayer, setAccDefaultForPayer] = useState<'A' | 'B' | null>(null);
  const [accEnableRewards, setAccEnableRewards] = useState<boolean>(false);
  const [accRewardPreset, setAccRewardPreset] = useState<string>('custom');
  const [accRewardConfig, setAccRewardConfig] = useState<CardRewardConfig | undefined>(undefined);
  const [accountTypeFilter, setAccountTypeFilter] = useState<string>('all');
  const [accountOwnerFilter, setAccountOwnerFilter] = useState<string>('all');
  const [accountMonthFilter, setAccountMonthFilter] = useState<string>(() => new Date().toISOString().substring(0, 7));

  const [pinnedTabs, setPinnedTabs] = useState<string[]>(() => {
    const saved = localStorage.getItem('us_finance_pinned_tabs');
    return saved ? JSON.parse(saved) : ['dashboard', 'ledger', 'subscriptions'];
  });

  const [visibleWidgets, setVisibleWidgets] = useState<string[]>(() => {
    const foldCalmDefaults = [
      'netBalances',
      'monthlyCashflow',
      'circularRingBudget',
      'recentSharedExpenses',
      'topBuckets',
      'upcomingRecurringBills'
    ];
    if (localStorage.getItem('us_finance_fold_widgets_v1') !== 'true') {
      localStorage.setItem('us_finance_fold_widgets_v1', 'true');
      localStorage.setItem('us_finance_fold_widgets_v2', 'true');
      localStorage.setItem('us_finance_dashboard_widgets', JSON.stringify(foldCalmDefaults));
      return foldCalmDefaults;
    }
    const saved = localStorage.getItem('us_finance_dashboard_widgets');
    if (saved) {
      let parsed = JSON.parse(saved) as string[];
      let needsMigration = false;
      if (parsed.includes('spentSavedStats') || parsed.includes('budgetAlerts')) {
        parsed = parsed.filter(id => id !== 'spentSavedStats' && id !== 'budgetAlerts');
        needsMigration = true;
      }
      if (localStorage.getItem('us_finance_fold_widgets_v2') !== 'true') {
        localStorage.setItem('us_finance_fold_widgets_v2', 'true');
        if (!parsed.includes('monthlyCashflow')) {
          const nbIdx = parsed.indexOf('netBalances');
          if (nbIdx >= 0) {
            parsed = [...parsed.slice(0, nbIdx + 1), 'monthlyCashflow', ...parsed.slice(nbIdx + 1)];
          } else {
            parsed = ['monthlyCashflow', ...parsed];
          }
          needsMigration = true;
        }
      }
      if (needsMigration) {
        localStorage.setItem('us_finance_dashboard_widgets', JSON.stringify(parsed));
      }
      return parsed;
    }
    return foldCalmDefaults;
  });

  const [themeMode, setThemeMode] = useState<'system' | 'light' | 'dark'>(() => {
    return (localStorage.getItem('us_finance_theme_mode') as 'system' | 'light' | 'dark') || 'system';
  });

  const [unpaidExpanded, setUnpaidExpanded] = useState<boolean>(true);

  const [showDashboardCustomizer, setShowDashboardCustomizer] = useState(false);
  const [showNotificationsDrawer, setShowNotificationsDrawer] = useState(false);
  const [partnerCodeInput, setPartnerCodeInput] = useState('');

  const [rateSearchQuery, setRateSearchQuery] = useState('');
  const [editingRateCode, setEditingRateCode] = useState<string | null>(null);
  const [editingRateValue, setEditingRateValue] = useState<string>('');
  const [isAddingCustomRate, setIsAddingCustomRate] = useState(false);
  const [newRateCode, setNewRateCode] = useState('');
  const [newRateValue, setNewRateValue] = useState('');

  const [showCategoriesInfo, setShowCategoriesInfo] = useState<boolean>(() => localStorage.getItem('hide_categories_info_toggle') === 'false');
  const [showSubscriptionsInfo, setShowSubscriptionsInfo] = useState<boolean>(() => localStorage.getItem('hide_subscriptions_info_toggle') === 'false');
  const [showIncomesInfo, setShowIncomesInfo] = useState<boolean>(() => localStorage.getItem('hide_incomes_info_toggle') === 'false');
  const [showAccountsInfo, setShowAccountsInfo] = useState<boolean>(() => localStorage.getItem('hide_accounts_info_toggle') === 'false');
  const [showPartnerLinkInfo, setShowPartnerLinkInfo] = useState<boolean>(() => localStorage.getItem('hide_partnerLink_info_toggle') === 'false');

  // Unified Fold pill styling in settings and recurring forms
  const appChipStyle = (isSelected: boolean, _colorOverride?: string) => ({
    flexShrink: 0 as const,
    padding: '0.4rem 0.78rem',
    borderRadius: '20px',
    border: isSelected
      ? '1.5px solid var(--accent)'
      : '1px solid var(--border-color)',
    background: isSelected
      ? 'var(--accent-light)'
      : 'var(--bg-card)',
    color: isSelected
      ? 'var(--accent)'
      : 'var(--text-secondary)',
    fontSize: '0.75rem',
    fontWeight: isSelected ? 700 : 500,
    cursor: 'pointer',
    display: 'flex' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: '0.32rem',
    transition: 'all 0.16s ease',
    whiteSpace: 'nowrap' as const,
    boxShadow: 'none'
  });

  const toggleCategoriesInfo = () => {
    const nextVal = !showCategoriesInfo;
    setShowCategoriesInfo(nextVal);
    localStorage.setItem('hide_categories_info_toggle', nextVal ? 'false' : 'true');
  };
  const toggleSubscriptionsInfo = () => {
    const nextVal = !showSubscriptionsInfo;
    setShowSubscriptionsInfo(nextVal);
    localStorage.setItem('hide_subscriptions_info_toggle', nextVal ? 'false' : 'true');
  };
  const toggleIncomesInfo = () => {
    const nextVal = !showIncomesInfo;
    setShowIncomesInfo(nextVal);
    localStorage.setItem('hide_incomes_info_toggle', nextVal ? 'false' : 'true');
  };
  const toggleAccountsInfo = () => {
    const nextVal = !showAccountsInfo;
    setShowAccountsInfo(nextVal);
    localStorage.setItem('hide_accounts_info_toggle', nextVal ? 'false' : 'true');
  };
  const togglePartnerLinkInfo = () => {
    const nextVal = !showPartnerLinkInfo;
    setShowPartnerLinkInfo(nextVal);
    localStorage.setItem('hide_partnerLink_info_toggle', nextVal ? 'false' : 'true');
  };

  const [scrollTop, setScrollTop] = useState(0);
  const [isFabScrollHidden, setIsFabScrollHidden] = useState(false);
  const lastScrollTopRef = useRef(0);
  const scrollIdleTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const currentTop = e.currentTarget.scrollTop;
    setScrollTop(currentTop);

    if (currentTop <= 16) {
      setIsFabScrollHidden(false);
      lastScrollTopRef.current = currentTop;
      if (scrollIdleTimeoutRef.current) {
        clearTimeout(scrollIdleTimeoutRef.current);
        scrollIdleTimeoutRef.current = null;
      }
      return;
    }

    const delta = currentTop - lastScrollTopRef.current;
    lastScrollTopRef.current = currentTop;

    if (delta > 4 && currentTop > 24) {
      setIsFabScrollHidden(true);
    } else if (delta < -4) {
      setIsFabScrollHidden(false);
    }

    if (scrollIdleTimeoutRef.current) {
      clearTimeout(scrollIdleTimeoutRef.current);
    }
    scrollIdleTimeoutRef.current = setTimeout(() => {
      setIsFabScrollHidden(false);
    }, 650);
  };

  const getActiveTitle = (): string => {
    if (showSettings) {
      if (settingsSubScreen === 'general') return 'General Settings';
      if (settingsSubScreen === 'theme') return 'Theme & Style';
      if (settingsSubScreen === 'transactions') return 'Transactions';
      if (settingsSubScreen === 'localization') return 'Localization';
      if (settingsSubScreen === 'exchangeRates') return 'Exchange Rates';
      if (settingsSubScreen === 'importExport') return 'Import & Export';
      if (settingsSubScreen === 'notifications') return 'Notifications';
      return 'Settings';
    }
    if (showReportsSheet) return 'Reports';
    if (showExpenseForm) return editExpenseId ? 'Edit Expense' : 'New Expense';
    if (showAddRecForm) return editingRecId ? 'Configure Recurring Item' : 'New Recurring Item';
    if (isAddingBucket || editingBucketId !== null) return editingBucketId ? `Edit ${UI_TERMINOLOGY.bucket}` : `Configure ${UI_TERMINOLOGY.bucket}`;
    if (selectedDetailBucketId !== null) return `${UI_TERMINOLOGY.bucket} Details`;

    const screen = activeSubScreen || activeTab;
    switch (screen) {
      case 'dashboard': return 'honeyly';
      case 'ledger': return 'Summary';
      case 'subscriptions': return 'Recurring';
      case 'categories': return 'Categories';
      case 'budgets': return 'Budgets';
      case 'savings': return 'Savings';
      case 'timeline': return 'Journey Map';
      case 'buckets': return `Finance ${UI_TERMINOLOGY.bucketPlural}`;
      case 'incomes': return 'Partner Incomes';
      case 'partnerLink': return 'Link Partner';
      case 'more': return 'More';
      default: return 'honeyly';
    }
  };

  const hasBackAction = (): boolean => {
    return showSettings || showExpenseForm || showAddRecForm || isAddingBucket || editingBucketId !== null || selectedDetailBucketId !== null || activeSubScreen !== null;
  };

  const handleFloatingBackClick = () => {
    if (showSettings) {
      if (settingsSubScreen === 'exchangeRates') {
        setSettingsSubScreen('localization');
      } else if (settingsSubScreen !== null) {
        setSettingsSubScreen(null);
      } else {
        setShowSettings(false);
      }
    } else if (showExpenseForm) {
      setShowExpenseForm(false);
      setPrefilledExpenseData(undefined);
    } else if (showAddRecForm) {
      handleCancelEditRecurring();
    } else if (editingBucketId !== null) {
      setEditingBucketId(null);
    } else if (isAddingBucket) {
      setIsAddingBucket(false);
    } else if (selectedDetailBucketId !== null) {
      setSelectedDetailBucketId(null);
    } else if (activeSubScreen !== null) {
      setActiveSubScreen(null);
    }
  };

  const renderFloatingHeaderAction = () => {
    if (showSettings || showExpenseForm || showAddRecForm || isAddingBucket || editingBucketId !== null || selectedDetailBucketId !== null) return null;
    if (activeTab === 'dashboard' && !activeSubScreen) {
      return (
        <button
          onClick={() => setShowDashboardCustomizer(true)}
          style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '0.25rem' }}
        >
          <MoreVertical size={20} />
        </button>
      );
    }
    if ((activeTab === 'subscriptions' || activeSubScreen === 'subscriptions') && !showAddRecForm) {
      return (
        <button
          type="button"
          onClick={() => setShowRecConfigSheet(true)}
          style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '0.25rem' }}
          aria-label="Recurring settings"
        >
          <MoreVertical size={20} />
        </button>
      );
    }
    return null;
  };

  useEffect(() => {
    localStorage.setItem('us_finance_pinned_tabs', JSON.stringify(pinnedTabs));
  }, [pinnedTabs]);

  useEffect(() => {
    localStorage.setItem('us_finance_dashboard_widgets', JSON.stringify(visibleWidgets));
  }, [visibleWidgets]);

  useEffect(() => {
    setActiveTab('dashboard');
  }, [session?.user?.id, isLocalMode]);

  useEffect(() => {
    const doc = document.documentElement;

    // Apply Fold Money Theme class and ensure tokens are governed by fold-theme.css
    doc.classList.remove('notebook-theme', 'reduced-motion');
    doc.classList.add('fold-theme');

    // Clear any stale inline token overrides left from legacy theme customizers
    [
      '--accent',
      '--primary',
      '--primary-hover',
      '--radius-sm',
      '--radius-md',
      '--radius-lg',
      '--border-weight',
      '--text-secondary',
      '--text-muted'
    ].forEach((prop) => doc.style.removeProperty(prop));

    // Handle light, dark, or system preferences dynamically
    const applyThemeClasses = (isDark: boolean) => {
      if (isDark) {
        doc.classList.add('dark-mode');
        doc.classList.remove('light-mode');
      } else {
        doc.classList.add('light-mode');
        doc.classList.remove('dark-mode');
      }
      initNativeCapabilities(isDark);
    };

    let cleanupListener: (() => void) | undefined;

    if (themeMode === 'system') {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      applyThemeClasses(mediaQuery.matches);

      const handleSystemThemeChange = (e: MediaQueryListEvent) => {
        applyThemeClasses(e.matches);
      };
      mediaQuery.addEventListener('change', handleSystemThemeChange);
      cleanupListener = () => {
        mediaQuery.removeEventListener('change', handleSystemThemeChange);
      };
    } else {
      applyThemeClasses(themeMode === 'dark');
    }

    localStorage.setItem('us_finance_theme_mode', themeMode);

    return () => {
      if (cleanupListener) cleanupListener();
    };
  }, [themeMode]);

  const [showSettings, setShowSettings] = useState(false);
  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    return `${year}-${month}`;
  });
  const todayStr = new Date().toLocaleDateString('en-CA');
  const currentCalendarMonth = todayStr.substring(0, 7);
  const [showReportsSheet, setShowReportsSheet] = useState(false);
  const [showRecConfigSheet, setShowRecConfigSheet] = useState(false);
  const [editExpenseId, setEditExpenseId] = useState<string | undefined>(undefined);

  // Quick Actions and Savings Deposit form states
  const [showFabActionsSheet, setShowFabActionsSheet] = useState(false);
  const [showSavingsDepositForm, setShowSavingsDepositForm] = useState(false);
  const [depositGoalId, setDepositGoalId] = useState('');
  const [depositAmount, setDepositAmount] = useState('');
  const [depositContributor, setDepositContributor] = useState<'A' | 'B'>('A');
  const [depositDate, setDepositDate] = useState(() => new Date().toISOString().split('T')[0]);

  // Long press gesture tracking refs for FAB
  const [isFabPressed, setIsFabPressed] = useState(false);
  const longPressTimeoutRef = useRef<any>(null);
  const isLongPressRef = useRef<boolean>(false);
  const touchStartPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Savings Goal details bottom sheet states
  const [isGoalDetailContributing, setIsGoalDetailContributing] = useState(false);
  const [goalDetailContribAmount, setGoalDetailContribAmount] = useState('');
  const [goalDetailContributor, setGoalDetailContributor] = useState<'A' | 'B'>('A');

  const handleGoalDetailAddContribution = async (e: React.FormEvent, goalId: string) => {
    e.preventDefault();
    const amount = parseFloat(goalDetailContribAmount.replace(/,/g, ''));
    if (isNaN(amount) || amount <= 0) {
      await showAlert('Invalid Amount', 'Please enter a valid amount');
      return;
    }
    const goal = savingsGoals.find(g => g.id === goalId);
    const oldAmount = goal ? goal.currentAmount : 0;
    const target = goal ? goal.targetAmount : 0;

    const finalContributor = (goal?.type === 'personal') ? currentUser : goalDetailContributor;
    contributeToGoal(goalId, amount, finalContributor);

    if (goal && target > 0) {
      const oldPercent = (oldAmount / target) * 100;
      const newPercent = ((oldAmount + amount) / target) * 100;

      if (oldAmount < target && (oldAmount + amount) >= target) {
        setTriggerCelebration(true);
      } else {
        const crossed25 = oldPercent < 25 && newPercent >= 25;
        const crossed50 = oldPercent < 50 && newPercent >= 50;
        const crossed75 = oldPercent < 75 && newPercent >= 75;
        if (crossed25 || crossed50 || crossed75) {
          setTriggerMiniCelebration(true);
        }
      }
    }

    setGoalDetailContribAmount('');
    setIsGoalDetailContributing(false);
  };

  const handleSavingsDepositSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(depositAmount.replace(/,/g, ''));
    if (!depositGoalId) {
      await showAlert('Selection Required', 'Please select a savings goal');
      return;
    }
    if (isNaN(amount) || amount <= 0) {
      await showAlert('Invalid Amount', 'Please enter a valid amount');
      return;
    }
    const goal = savingsGoals.find(g => g.id === depositGoalId);
    if (!goal) {
      await showAlert('Goal Not Found', 'Savings goal not found');
      return;
    }
    const oldAmount = goal.currentAmount;
    const target = goal.targetAmount;

    const finalContributor = (goal.type === 'personal') ? currentUser : depositContributor;
    contributeToGoal(depositGoalId, amount, finalContributor);

    if (target > 0) {
      const oldPercent = (oldAmount / target) * 100;
      const newPercent = ((oldAmount + amount) / target) * 100;

      if (oldAmount < target && (oldAmount + amount) >= target) {
        setTriggerCelebration(true);
      } else {
        const crossed25 = oldPercent < 25 && newPercent >= 25;
        const crossed50 = oldPercent < 50 && newPercent >= 50;
        const crossed75 = oldPercent < 75 && newPercent >= 75;
        if (crossed25 || crossed50 || crossed75) {
          setTriggerMiniCelebration(true);
        }
      }
    }

    setDepositAmount('');
    setDepositGoalId('');
    setShowSavingsDepositForm(false);
  };

  const cSign = household.currency || '₹';
  const selectedGoal = selectedSavingsGoalId ? savingsGoals.find(g => g.id === selectedSavingsGoalId) : null;

  let selectedGoalPercent = 0;
  let selectedGoalRemaining = 0;
  let selectedGoalTotalA = 0;
  let selectedGoalTotalB = 0;
  let selectedGoalMonthsLeft = 0;
  let selectedGoalRequiredPerMonth = 0;

  if (selectedGoal) {
    selectedGoalPercent = selectedGoal.targetAmount > 0 ? (selectedGoal.currentAmount / selectedGoal.targetAmount) * 100 : 0;
    selectedGoalRemaining = selectedGoal.targetAmount - selectedGoal.currentAmount;
    selectedGoalTotalA = selectedGoal.contributions.filter(c => c.contributor === 'A').reduce((sum, c) => sum + c.amount, 0);
    selectedGoalTotalB = selectedGoal.contributions.filter(c => c.contributor === 'B').reduce((sum, c) => sum + c.amount, 0);

    const targetDateObj = new Date(selectedGoal.targetDate);
    const today = new Date();
    const timeDiff = targetDateObj.getTime() - today.getTime();
    const daysLeft = Math.ceil(timeDiff / (1000 * 3600 * 24));
    selectedGoalMonthsLeft = daysLeft > 0 ? Math.max(1, Math.round(daysLeft / 30)) : 0;
    selectedGoalRequiredPerMonth = selectedGoalRemaining > 0 && selectedGoalMonthsLeft > 0 ? Math.round(selectedGoalRemaining / selectedGoalMonthsLeft) : 0;
  }
  const [selectedDetailBucketId, setSelectedDetailBucketId] = useState<string | null>(null);

  // Bucket Icon Picker states
  const [showIconPicker, setShowIconPicker] = useState(false);
  const [pickerIcon, setPickerIcon] = useState('🏠');
  const [onSelectIcon, setOnSelectIcon] = useState<((emoji: string) => void) | null>(null);
  const [onResetIcon, setOnResetIcon] = useState<(() => void) | null>(null);
  const [showIconPickerBrands, setShowIconPickerBrands] = useState(false);
  const [emojiSearchQuery, setEmojiSearchQuery] = useState('');
  const [emojiCategoryBucket, setEmojiCategoryBucket] = useState<'smileys' | 'food' | 'travel' | 'activities' | 'objects' | 'finance' | 'lifestyle'>('finance');

  const [showCalendarModal, setShowCalendarModal] = useState(false);
  const [selectedCalendarDay, setSelectedCalendarDay] = useState<number | null>(new Date().getDate());

  // Settings inputs
  const [nameA, setNameA] = useState(household.nameA);
  const [nameB, setNameB] = useState(household.nameB);
  const [incomeA, setIncomeA] = useState(formatNumberString(household.incomeA.toString()));
  const [incomeB, setIncomeB] = useState(formatNumberString(household.incomeB.toString()));
  const [mode, setMode] = useState(household.mode);
  const [currency, setCurrency] = useState(household.currency || '₹');

  // Settings sub-screen view routing
  const [settingsSubScreen, setSettingsSubScreen] = useState<'general' | 'theme' | 'transactions' | 'localization' | 'exchangeRates' | 'importExport' | 'notifications' | null>(null);

  // Pinned tabs customizer inline state
  const [showSettingsCustomizer, setShowSettingsCustomizer] = useState(false);
  const [tempPinnedTabs, setTempPinnedTabs] = useState<string[]>([]);

  // Simulated preferences state variables
  const [biometricLock, setBiometricLock] = useState<boolean>(() => {
    return localStorage.getItem('us_finance_biometric_lock') === 'true';
  });
  const [isAppLocked, setIsAppLocked] = useState<boolean>(() => {
    return localStorage.getItem('us_finance_biometric_lock') === 'true';
  });
  const [hapticFeedback, setHapticFeedback] = useState<boolean>(() => {
    return localStorage.getItem('us_finance_haptic_feedback') !== 'false';
  });

  const triggerHaptic = (type: HapticType = 'light') => {
    triggerNativeHaptic(type, hapticFeedback);
  };

  // Interactive iOS Edge-Swipe Back Gesture
  const [edgeSwipeX, setEdgeSwipeX] = useState(0);
  const edgeSwipeActiveRef = useRef(false);
  const edgeSwipeStartRef = useRef<{ x: number; y: number; time: number }>({ x: 0, y: 0, time: 0 });

  const handleTouchStartEdge = (e: React.TouchEvent) => {
    if (!hasBackAction()) return;
    const touch = e.touches[0];
    if (touch && touch.clientX <= 32) {
      edgeSwipeActiveRef.current = true;
      edgeSwipeStartRef.current = { x: touch.clientX, y: touch.clientY, time: Date.now() };
    }
  };

  const handleTouchMoveEdge = (e: React.TouchEvent) => {
    if (!edgeSwipeActiveRef.current) return;
    const touch = e.touches[0];
    if (!touch) return;
    const dx = touch.clientX - edgeSwipeStartRef.current.x;
    const dy = Math.abs(touch.clientY - edgeSwipeStartRef.current.y);
    if (dx > 0 && dx > dy) {
      setEdgeSwipeX(Math.min(dx, 140));
    }
  };

  const handleTouchEndEdge = () => {
    if (!edgeSwipeActiveRef.current) return;
    const elapsed = Date.now() - edgeSwipeStartRef.current.time;
    const velocity = edgeSwipeX / Math.max(elapsed, 1);
    if (edgeSwipeX > 65 || (velocity > 0.35 && edgeSwipeX > 25)) {
      triggerHaptic('light');
      handleFloatingBackClick();
    }
    setEdgeSwipeX(0);
    edgeSwipeActiveRef.current = false;
  };

  const [defaultSplitMethod, setDefaultSplitMethod] = useState<string>(() => {
    return localStorage.getItem('us_finance_default_split') || 'equal';
  });
  const [defaultPayer, setDefaultPayer] = useState<string>(() => {
    return localStorage.getItem('us_finance_default_payer') || 'A';
  });
  const [autoSuggestTags, setAutoSuggestTags] = useState<boolean>(() => {
    return localStorage.getItem('us_finance_auto_suggest_tags') !== 'false';
  });

  // LocalStorage synchronizers for settings
  useEffect(() => {
    localStorage.setItem('us_finance_biometric_lock', biometricLock.toString());
  }, [biometricLock]);

  const handleToggleBiometricLock = async () => {
    if (biometricLock) {
      setBiometricLock(false);
      localStorage.removeItem('us_finance_biometric_cred_id');
      triggerHaptic('medium');
    } else {
      const isAvailable = window.PublicKeyCredential &&
        (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());

      if (!isAvailable) {
        const proceedMock = await showConfirm(
          'Biometrics Unavailable',
          'WebAuthn local biometric verification is not available or supported in this browser environment. ' +
          'Would you like to enable a simulated biometric lock instead?',
          'Enable Simulation',
          'Cancel'
        );
        if (proceedMock) {
          setBiometricLock(true);
        }
        return;
      }

      try {
        const challenge = new Uint8Array(32);
        window.crypto.getRandomValues(challenge);
        const rpId = window.location.hostname;

        const credential = await navigator.credentials.create({
          publicKey: {
            challenge,
            rp: { name: "Couples Finance", id: rpId },
            user: {
              id: new Uint8Array([1]),
              name: "user@couplesfinance.local",
              displayName: "Couples Finance User"
            },
            pubKeyCredParams: [
              { type: "public-key", alg: -7 },
              { type: "public-key", alg: -257 }
            ],
            authenticatorSelection: {
              authenticatorAttachment: "platform",
              userVerification: "required",
              residentKey: "required"
            },
            timeout: 60000
          }
        }) as PublicKeyCredential;

        if (credential) {
          const credIdBase64 = bufferToBase64(credential.rawId);
          localStorage.setItem('us_finance_biometric_cred_id', credIdBase64);
          setBiometricLock(true);
          triggerHaptic('medium');
          await showAlert('Biometrics Enabled', 'Biometric lock enabled! Native FaceID/TouchID will be required to unlock this device on startup.');
        }
      } catch (err) {
        console.error('WebAuthn registration failed:', err);
        await showAlert('Registration Failed', 'Biometric registration was cancelled or failed: ' + (err as Error).message);
      }
    }
  };

  const handleWebAuthnUnlock = async () => {
    const credIdBase64 = localStorage.getItem('us_finance_biometric_cred_id');
    if (!credIdBase64) {
      triggerHaptic('heavy');
      setIsAppLocked(false);
      return;
    }

    try {
      const credId = base64ToBuffer(credIdBase64);
      const challenge = new Uint8Array(32);
      window.crypto.getRandomValues(challenge);
      const rpId = window.location.hostname;

      const assertion = await navigator.credentials.get({
        publicKey: {
          challenge,
          rpId,
          allowCredentials: [{
            id: credId,
            type: "public-key"
          }],
          userVerification: "required",
          timeout: 60000
        }
      });

      if (assertion) {
        triggerHaptic('heavy');
        setIsAppLocked(false);
      }
    } catch (err) {
      console.error('WebAuthn login failed:', err);
      await showAlert('Authentication Failed', 'Authentication failed: ' + (err as Error).message);
    }
  };

  useEffect(() => {
    localStorage.setItem('us_finance_haptic_feedback', hapticFeedback.toString());
  }, [hapticFeedback]);

  useEffect(() => {
    localStorage.setItem('us_finance_default_split', defaultSplitMethod);
  }, [defaultSplitMethod]);

  useEffect(() => {
    localStorage.setItem('us_finance_default_payer', defaultPayer);
  }, [defaultPayer]);

  useEffect(() => {
    localStorage.setItem('us_finance_auto_suggest_tags', autoSuggestTags.toString());
  }, [autoSuggestTags]);


  // Sync state whenever household settings change
  useEffect(() => {
    console.log("[App.tsx] syncing household into form state:", household);
    setNameA(household.nameA);
    setNameB(household.nameB);
    setIncomeA(formatNumberString(household.incomeA.toString()));
    setIncomeB(formatNumberString(household.incomeB.toString()));
    setMode(household.mode);
    setCurrency(household.currency || '₹');
  }, [household]);

  // Auto-fallback settings split mode to fully-shared if income is zero while editing
  useEffect(() => {
    const incA = parseFloat(incomeA.replace(/,/g, '')) || 0;
    const incB = parseFloat(incomeB.replace(/,/g, '')) || 0;
    if ((incA === 0 || incB === 0) && mode === 'income-based') {
      setMode('fully-shared');
    }
  }, [incomeA, incomeB, mode]);

  // Trigger celebration confetti when opening a completed goal and reset simulator
  useEffect(() => {
    setSimulatedMonthlySavings(null);
    if (selectedSavingsGoalId) {
      const goal = savingsGoals.find(g => g.id === selectedSavingsGoalId);
      if (goal && goal.currentAmount >= goal.targetAmount) {
        setTriggerCelebration(true);
      }
    } else {
      setTriggerCelebration(false);
    }
  }, [selectedSavingsGoalId, savingsGoals]);

  // Global drag-to-close gesture handler for all bottom sheet panels
  useEffect(() => {
    let startY = 0;
    let currentY = 0;
    let activePanel: HTMLElement | null = null;
    let activeBackdrop: HTMLElement | null = null;
    let isDragging = false;

    const getClientY = (e: TouchEvent | MouseEvent) => {
      return 'touches' in e && e.touches && e.touches.length > 0 ? e.touches[0].clientY : (e as MouseEvent).clientY;
    };

    const onStart = (e: TouchEvent | MouseEvent) => {
      const target = e.target as HTMLElement;
      if (['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(target.tagName) || target.closest('button') || target.closest('input')) {
        return;
      }
      const panel = target.closest('.bottom-sheet-panel') as HTMLElement;
      if (!panel || !panel.classList.contains('show')) return;

      const isGrab = target.classList.contains('bottom-sheet-grab') || !!target.closest('.bottom-sheet-grab');
      if (isGrab || panel.scrollTop <= 0) {
        startY = getClientY(e);
        currentY = startY;
        activePanel = panel;
        isDragging = false;

        const prev = panel.previousElementSibling as HTMLElement;
        if (prev && prev.classList.contains('bottom-sheet-backdrop')) {
          activeBackdrop = prev;
        } else {
          const backdrops = document.querySelectorAll('.bottom-sheet-backdrop.show');
          activeBackdrop = backdrops.length > 0 ? (backdrops[backdrops.length - 1] as HTMLElement) : null;
        }
      }
    };

    const onMove = (e: TouchEvent | MouseEvent) => {
      if (!activePanel) return;
      const clientY = getClientY(e);
      const deltaY = clientY - startY;

      if (deltaY > 0 && activePanel.scrollTop <= 0) {
        isDragging = true;
        currentY = clientY;
        activePanel.style.transform = `translateY(${deltaY}px)`;
        activePanel.style.transition = 'none';
        if (activeBackdrop) {
          const opacity = Math.max(0, 1 - deltaY / 350);
          activeBackdrop.style.opacity = opacity.toString();
          activeBackdrop.style.transition = 'none';
        }
        if (e.cancelable) e.preventDefault();
      }
    };

    const onEnd = () => {
      if (!activePanel) return;
      const deltaY = currentY - startY;

      if (isDragging && deltaY > 70) {
        triggerHaptic('light');
        if (activeBackdrop) {
          activeBackdrop.click();
        }
        const panelRef = activePanel;
        const backdropRef = activeBackdrop;
        setTimeout(() => {
          if (panelRef) {
            panelRef.style.transform = '';
            panelRef.style.transition = '';
          }
          if (backdropRef) {
            backdropRef.style.opacity = '';
            backdropRef.style.transition = '';
          }
        }, 300);
      } else {
        activePanel.style.transition = 'transform 0.25s cubic-bezier(0.16, 1, 0.3, 1)';
        activePanel.style.transform = '';
        if (activeBackdrop) {
          activeBackdrop.style.transition = 'opacity 0.25s cubic-bezier(0.16, 1, 0.3, 1)';
          activeBackdrop.style.opacity = '';
        }
        const panelRef = activePanel;
        const backdropRef = activeBackdrop;
        setTimeout(() => {
          if (panelRef) panelRef.style.transition = '';
          if (backdropRef) backdropRef.style.transition = '';
        }, 250);
      }

      activePanel = null;
      activeBackdrop = null;
      isDragging = false;
      startY = 0;
      currentY = 0;
    };

    document.addEventListener('touchstart', onStart, { passive: true });
    document.addEventListener('touchmove', onMove, { passive: false });
    document.addEventListener('touchend', onEnd, { passive: true });
    document.addEventListener('touchcancel', onEnd, { passive: true });

    document.addEventListener('mousedown', onStart);
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onEnd);

    return () => {
      document.removeEventListener('touchstart', onStart);
      document.removeEventListener('touchmove', onMove);
      document.removeEventListener('touchend', onEnd);
      document.removeEventListener('touchcancel', onEnd);

      document.removeEventListener('mousedown', onStart);
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onEnd);
    };
  }, []);



  // Custom Category input
  // Dynamic Category Editor State
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [editName, setEditName] = useState('');
  const [editIcon, setEditIcon] = useState('🏠');
  const [editColor, setEditColor] = useState('#10b981');
  const [categorySearchQuery, setCategorySearchQuery] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showFullColorGrid, setShowFullColorGrid] = useState(false);
  const [archiveWarningCategoryId, setArchiveWarningCategoryId] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [emojiCategory, setEmojiCategory] = useState<'smileys' | 'food' | 'travel' | 'activities' | 'objects' | 'finance' | 'lifestyle'>('smileys');

  // Subscriptions & Recurring manager states
  const [showAddRecForm, setShowAddRecForm] = useState(false);
  const [recTitle, setRecTitle] = useState('');
  const [recAmount, setRecAmount] = useState('');
  const [recCategory, setRecCategory] = useState(() => {
    const defaultCat = categories.find(c => !c.isArchived && c.name.toLowerCase() === 'rent & housing')
      || categories.find(c => !c.isArchived)
      || categories[0];
    return defaultCat ? defaultCat.id : 'cat-rent';
  });
  const [recDueDate, setRecDueDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [recPaidBy, setRecPaidBy] = useState<'A' | 'B'>('A');
  const [recSplitMethod, setRecSplitMethod] = useState<'equal' | 'income' | 'percentage'>('equal');
  const [editingRecId, setEditingRecId] = useState<string | null>(null);
  const [recPeriod, setRecPeriod] = useState<'monthly' | 'yearly'>('monthly');
  const [recTypeFilter, setRecTypeFilter] = useState<'all' | 'bills' | 'subs'>('all');
  const [recFrequency, setRecFrequency] = useState<'daily' | 'weekly' | 'biweekly' | 'monthly' | 'quarterly' | 'yearly'>('monthly');
  const [recType, setRecType] = useState<'Recurring' | 'Subscription'>('Subscription');
  const [recTags, setRecTags] = useState<string[]>([]);
  const [recTagInput, setRecTagInput] = useState('');
  const [recAccountId, setRecAccountId] = useState('');
  const [recIcon, setRecIcon] = useState<string | undefined>(undefined);
  const [recPickerMode, setRecPickerMode] = useState<'category' | 'account' | null>(null);
  const recAmountInputRef = useRef<HTMLInputElement>(null);
  const [selectedDetailRec, setSelectedDetailRec] = useState<RecurringExpense | null>(null);

  const [isAddingBudget, setIsAddingBudget] = useState(false);
  const [isAddingSavingsGoal, setIsAddingSavingsGoal] = useState(false);
  const [isAddingBucket, setIsAddingBucket] = useState(false);
  const [editingBucketId, setEditingBucketId] = useState<string | null>(null);
  const [isAddingMilestone, setIsAddingMilestone] = useState(false);
  const [openSettlementLedgerDirectly, setOpenSettlementLedgerDirectly] = useState<boolean>(false);
  const [budgetFormConfig, setBudgetFormConfig] = useState<{ category?: string; type?: 'shared' | 'personal'; limit?: string } | null>(null);
  const [budgetFormMonth, setBudgetFormMonth] = useState(() => getLocalDateString().substring(0, 7));

  // Fade out and remove index.html splash screen once ready
  useEffect(() => {
    if (!authLoading) {
      const splash = document.getElementById('pwa-splash');
      if (splash) {
        splash.classList.add('fade-out');
        const timer = setTimeout(() => {
          splash.remove();
        }, 400);
        return () => clearTimeout(timer);
      }
    }
  }, [authLoading]);

  // Preselect category on opening new recurring expense form
  useEffect(() => {
    if (showAddRecForm && !editingRecId && categories.length > 0) {
      const defaultCat = categories.find(c => !c.isArchived && c.name.toLowerCase() === 'rent & housing')
        || categories.find(c => !c.isArchived)
        || categories[0];
      if (defaultCat) {
        setRecCategory(defaultCat.id);
      }
    }
  }, [showAddRecForm, editingRecId, categories]);

  useEffect(() => {
    // Scroll the main content viewport container back to the top
    const scrollToTop = () => {
      const container = document.querySelector('.scroll-content');
      if (container) {
        container.scrollTop = 0;
      }
      lastScrollTopRef.current = 0;
      setIsFabScrollHidden(false);
    };
    scrollToTop();
    // Use a small timeout to ensure DOM layout calculation has finished
    const timer = setTimeout(scrollToTop, 20);
    return () => clearTimeout(timer);
  }, [
    activeTab,
    activeSubScreen,
    isAddingCategory,
    editingCategoryId,
    isAddingBudget,
    isAddingSavingsGoal,
    isAddingBucket,
    showAddRecForm,
    showSettings
  ]);

  useEffect(() => {
    // Reset edit/creation states when navigating away from sub-screens or changing bottom tabs
    if (activeSubScreen !== 'categories') {
      setIsAddingCategory(false);
      setEditingCategoryId(null);
      setShowEmojiPicker(false);
    }
    if (activeSubScreen !== 'budgets') {
      setIsAddingBudget(false);
    }
    if (activeSubScreen !== 'savings') {
      setIsAddingSavingsGoal(false);
    }
    if (activeSubScreen !== 'buckets' && activeTab !== 'buckets') {
      setIsAddingBucket(false);
      setEditingBucketId(null);
      setSelectedDetailBucketId(null);
    }
    if (activeSubScreen !== 'accounts') {
      setDetailAccountId(null);
    }
    setShowAddRecForm(false);
    setShowSettings(false);
    setShowReportsSheet(false);
  }, [activeSubScreen, activeTab]);

  const buildUniqueIconGrid = (searchText: string, categoryEmojis: string[], selectedChar: string): { iconStr: string; type: 'emoji' }[] => {
    let candidates: string[];
    if (searchText.trim()) {
      const q = searchText.toLowerCase();
      const seenChars = new Set<string>();
      const matches: string[] = [];
      EMOJI_LIST_WITH_TAGS.forEach(item => {
        const iconName = getMappedLucideIconName(item.char).toLowerCase();
        if (item.char.includes(q) || iconName.includes(q) || item.tags.some(t => t.includes(q))) {
          if (!seenChars.has(item.char)) {
            seenChars.add(item.char);
            matches.push(item.char);
          }
        }
      });
      Object.values(EMOJI_CATEGORIES).flat().forEach(emoji => {
        const iconName = getMappedLucideIconName(emoji).toLowerCase();
        if (emoji.includes(q) || iconName.includes(q)) {
          if (!seenChars.has(emoji)) {
            seenChars.add(emoji);
            matches.push(emoji);
          }
        }
      });
      candidates = matches;
    } else {
      candidates = categoryEmojis;
    }

    const seenIcons = new Set<string>();
    const deduped: string[] = [];
    // Ensure selectedChar stays first if it appears in candidates
    if (candidates.includes(selectedChar)) {
      seenIcons.add(getMappedLucideIconName(selectedChar));
      deduped.push(selectedChar);
    }
    for (const ch of candidates) {
      const lucideName = getMappedLucideIconName(ch);
      if (!seenIcons.has(lucideName)) {
        seenIcons.add(lucideName);
        deduped.push(ch);
      }
    }
    return deduped.map(char => ({ iconStr: char, type: 'emoji' }));
  };

  // Calculate bucket icon picker grid items
  const activeBucketEmojis = EMOJI_CATEGORIES[emojiCategoryBucket] || [];
  const bucketGridItems = buildUniqueIconGrid(emojiSearchQuery, activeBucketEmojis, pickerIcon);

  const handleOpenIconPicker = (
    currentIcon: string,
    _color: string,
    callback: (emoji: string) => void,
    onReset?: () => void,
    showBrands = false
  ) => {
    setPickerIcon(currentIcon);
    setOnSelectIcon(() => callback);
    setOnResetIcon(() => (onReset || null));
    setShowIconPickerBrands(showBrands);
    setShowIconPicker(true);
    setEmojiSearchQuery('');
    setEmojiCategoryBucket('finance');
  };

  // Prefilled expense states
  const [prefilledExpenseData, setPrefilledExpenseData] = useState<any>(undefined);

  // Listen for query parameters to prefill or edit transactions from deep links
  useEffect(() => {
    // Only parse parameters if the app has finished loading authentication and database context
    if (authLoading || (!session && !isLocalMode)) {
      return;
    }

    const applyParams = (params: URLSearchParams) => {
      if (params.get('prefill') === 'true') {
        const amount = parseFloat(params.get('amount') || '0');
        const title = params.get('title') || '';
        const category = params.get('category') || '';
        const originalAmount = params.get('originalAmount') ? parseFloat(params.get('originalAmount') || '0') : undefined;
        const originalCurrency = params.get('originalCurrency') || undefined;
        const exchangeRate = params.get('exchangeRate') ? parseFloat(params.get('exchangeRate') || '1') : undefined;
        const recurringExpenseId = params.get('recurringExpenseId') || undefined;
        const date = params.get('date') || undefined;

        setPrefilledExpenseData({
          amount,
          title,
          category,
          date,
          originalAmount,
          originalCurrency,
          exchangeRate,
          recurringExpenseId,
          isRecurring: !!recurringExpenseId
        });
        setEditExpenseId(undefined);
        setShowExpenseForm(true);

        // Clean up the URL query parameters so reloading doesn't prompt again
        const newUrl = window.location.pathname + window.location.hash;
        window.history.replaceState({}, document.title, newUrl);
      } else if (params.get('editId')) {
        const editId = params.get('editId');
        if (editId) {
          setEditExpenseId(editId);
          setPrefilledExpenseData(undefined);
          setShowExpenseForm(true);

          // Clean up URL query parameters
          const newUrl = window.location.pathname + window.location.hash;
          window.history.replaceState({}, document.title, newUrl);
        }
      }
    };

    const checkQueryParams = () => {
      // 1. Check browser Cache Storage first (bypasses PWA cold-start URL stripping)
      if (typeof caches !== 'undefined') {
        caches.open('honeyly-pending-redirect').then((cache) => {
          cache.match('/pending-redirect').then((res) => {
            if (res) {
              res.text().then((url) => {
                const resolvedUrl = new URL(url, window.location.href);
                const urlParams = resolvedUrl.searchParams;
                applyParams(urlParams);
                // Clear the cache
                cache.delete('/pending-redirect');
              });
            } else {
              // 2. Fallback to direct URL search parameters
              const params = new URLSearchParams(window.location.search);
              applyParams(params);
            }
          });
        });
      } else {
        const params = new URLSearchParams(window.location.search);
        applyParams(params);
      }
    };

    // Check immediately on mount/session change
    checkQueryParams();

    // Check whenever the PWA is brought to the foreground from a notification tap
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkQueryParams();
      }
    };

    // Listen for direct messages from the service worker (postMessage)
    const handleSWMessage = (event: MessageEvent) => {
      if (event.data && event.data.type === 'honeyly-redirect') {
        const resolvedUrl = new URL(event.data.url, window.location.href);
        applyParams(resolvedUrl.searchParams);
        // Clear cache just in case to avoid double trigger
        if (typeof caches !== 'undefined') {
          caches.open('honeyly-pending-redirect').then((cache) => {
            cache.delete('/pending-redirect');
          });
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleSWMessage);
    }

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleSWMessage);
      }
    };
  }, [session, authLoading, isLocalMode]);





  const handleSaveRecurring = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(recAmount.replace(/,/g, ''));
    if (!recDueDate) {
      await showAlert('Validation Error', 'Please select a valid due date.');
      return;
    }
    const parts = recDueDate.split('-');
    const day = parseInt(parts[2]);
    if (!recTitle.trim() || isNaN(amount) || amount <= 0 || isNaN(day) || day < 1 || day > 31) {
      await showAlert('Validation Error', 'Please fill out all fields with valid values.');
      return;
    }

    let splitDetails = { A: 50, B: 50 };
    if (isSolo) {
      splitDetails = { A: 100, B: 0 };
    } else if (recSplitMethod === 'income') {
      const totalIncome = household.incomeA + household.incomeB;
      const pctA = totalIncome > 0 ? Math.round((household.incomeA / totalIncome) * 100) : 50;
      splitDetails = { A: pctA, B: 100 - pctA };
    } else if (recSplitMethod === 'percentage') {
      splitDetails = recPaidBy === 'A' ? { A: 100, B: 0 } : { A: 0, B: 100 };
    }

    const payload = {
      title: recTitle.trim(),
      amount,
      category: recCategory,
      frequency: recFrequency,
      dueDateDay: day,
      paidBy: isSolo ? 'A' : recPaidBy,
      ownership: isSolo ? ('mine' as const) : ('ours' as const),
      splitMethod: isSolo ? 'percentage' : recSplitMethod,
      splitDetails,
      bucketId: 'b-1', // Default General Household
      type: recType,
      tags: recTags.length > 0 ? recTags : undefined,
      accountId: recAccountId || undefined,
      icon: recIcon || undefined
    };

    if (editingRecId) {
      editRecurringExpense(editingRecId, payload);
      setEditingRecId(null);
    } else {
      addRecurringExpense(payload);
    }

    setRecTitle('');
    setRecAmount('');
    setRecDueDate(new Date().toISOString().split('T')[0]);
    setRecPaidBy(currentUser);
    setRecSplitMethod('equal');
    setRecFrequency('monthly');
    setRecType('Subscription');
    setRecTags([]);
    setRecTagInput('');
    setRecAccountId('');
    setRecIcon(undefined);
    setShowAddRecForm(false);
  };

  const handleStartEditRecurring = (re: any) => {
    setEditingRecId(re.id);
    setRecTitle(re.title);
    setRecIcon(re.icon || undefined);
    setRecDueDate(re.dueDateDay ? re.dueDateDay.toString() : '');
    setRecAmount(formatNumberString(re.amount.toString()));
    setRecCategory(re.category);
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(re.dueDateDay).padStart(2, '0');
    setRecDueDate(`${year}-${month}-${day}`);
    setRecPaidBy(re.paidBy);
    let method = re.splitMethod;
    if (method === 'income' && (household.incomeA === 0 || household.incomeB === 0)) {
      method = 'equal';
    }
    setRecSplitMethod(method);
    setRecFrequency(re.frequency);
    setRecType(re.type || 'Subscription');
    setRecTags(re.tags || []);
    setRecTagInput('');
    setRecAccountId(re.accountId || '');
    setShowAddRecForm(true);
  };

  const handleCancelEditRecurring = () => {
    setEditingRecId(null);
    setRecTitle('');
    setRecAmount('');
    setRecDueDate(new Date().toISOString().split('T')[0]);
    setRecPaidBy(currentUser);
    setRecSplitMethod('equal');
    setRecFrequency('monthly');
    setRecType('Subscription');
    setRecTags([]);
    setRecTagInput('');
    setRecAccountId('');
    setRecIcon(undefined);
    setShowAddRecForm(false);
  };

  const handleRecTagInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ' ' || e.key === ',') {
      e.preventDefault();
      const cleaned = recTagInput.trim().toLowerCase().replace(/,/g, '');
      if (cleaned) {
        if (!recTags.includes(cleaned)) {
          setRecTags(prev => [...prev, cleaned]);
        }
        setRecTagInput('');
      }
    }
  };

  const handleAddRecTag = (tag: string) => {
    const cleaned = tag.trim().toLowerCase();
    if (cleaned && !recTags.includes(cleaned)) {
      setRecTags(prev => [...prev, cleaned]);
    }
  };

  const handleRemoveRecTag = (tagToRemove: string) => {
    setRecTags(prev => prev.filter(t => t !== tagToRemove));
  };

  // Get dynamic suggestions of recent tags for recurring form
  const recUniqueTags = Array.from(
    new Set(
      expenses.flatMap(e => e.tags || []).filter(Boolean)
    )
  );
  const suggestedRecTags = recUniqueTags.filter(t => !recTags.includes(t)).slice(0, 5);

  const triggerPrefilledExpense = (data: any) => {
    setEditExpenseId(undefined);
    setPrefilledExpenseData(data);
    setShowExpenseForm(true);
  };

  const handleNavigateToScreen = (screenName: string) => {
    setShowSettings(false);
    setShowReportsSheet(false);
    setShowExpenseForm(false);
    setShowAddRecForm(false);
    setIsAddingBudget(false);
    setIsAddingSavingsGoal(false);
    setIsAddingBucket(false);
    setIsAddingMilestone(false);
    setIsAddingCategory(false);

    if (screenName === 'settle_ledger' || screenName === 'settlement_ledger') {
      setActiveTab('ledger');
      setActiveSubScreen(null);
      setOpenSettlementLedgerDirectly(true);
      return;
    }

    setOpenSettlementLedgerDirectly(false);

    if (pinnedTabs.includes(screenName)) {
      setActiveTab(screenName);
      setActiveSubScreen(null);
    } else {
      setActiveTab('more');
      setActiveSubScreen(screenName);
    }
  };

  const handleNavigateToGoal = (goalId: string) => {
    setSelectedSavingsGoalId(goalId);
    handleNavigateToScreen('savings');
  };

  const renderCalendarGrid = () => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonthIdx = now.getMonth(); // 0-indexed
    const currentMonthStr = `${currentYear}-${String(currentMonthIdx + 1).padStart(2, '0')}`;
    const firstDayIndex = new Date(currentYear, currentMonthIdx, 1).getDay();
    const totalDays = new Date(currentYear, currentMonthIdx + 1, 0).getDate();

    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];
    const monthName = monthNames[currentMonthIdx];

    const isMondayFirst = firstWeekday === 'Monday';
    const weekdayHeaders = isMondayFirst
      ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
      : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const offset = isMondayFirst ? (firstDayIndex + 6) % 7 : firstDayIndex;

    const blankDays = Array(offset).fill(null);
    const monthDays = Array.from({ length: totalDays }, (_, i) => i + 1);
    const gridDays = [...blankDays, ...monthDays];

    const getBillsForDay = (day: number) => {
      return recurringExpenses.filter(re => re.isActive && re.dueDateDay === day && !re.skippedMonths?.includes(currentMonthStr));
    };

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
        <div style={{ textAlign: 'center', fontWeight: 800, fontSize: '0.95rem', color: 'var(--text-primary)', fontFamily: 'var(--font-title)' }}>
          {monthName} {currentYear}
        </div>

        {/* Days of the week header */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '0.25rem', textAlign: 'center', fontSize: '0.66rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
          {weekdayHeaders.map(d => (
            <div key={d} style={{ padding: '0.25rem' }}>{d}</div>
          ))}
        </div>

        {/* Days Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '0.35rem' }}>
          {gridDays.map((day, idx) => {
            if (day === null) {
              return <div key={`blank-${idx}`} style={{ aspectRatio: '1', padding: '0.25rem' }} />;
            }

            const dayBills = getBillsForDay(day);
            const hasBills = dayBills.length > 0;
            const isToday = new Date().getDate() === day;
            const isSelected = selectedCalendarDay === day;

            return (
              <div
                key={`day-${day}`}
                onClick={() => setSelectedCalendarDay(isSelected ? null : day)}
                style={{
                  aspectRatio: '1',
                  borderRadius: '12px',
                  background: isSelected
                    ? 'var(--fold-navy-btn)'
                    : isToday
                      ? 'var(--accent-light)'
                      : 'var(--bg-card)',
                  border: isSelected
                    ? '1px solid var(--fold-navy-btn)'
                    : isToday
                      ? '1.5px solid var(--accent)'
                      : '1px solid var(--border-color)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  position: 'relative',
                  padding: '0.2rem',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
                title={hasBills ? dayBills.map(b => `${b.title} (${currency}${b.amount})`).join(', ') : undefined}
              >
                {/* Day Number */}
                <span className="tabular" style={{
                  fontSize: '0.76rem',
                  fontWeight: isToday || isSelected ? 800 : 600,
                  color: isSelected ? '#ffffff' : isToday ? 'var(--accent)' : 'var(--text-primary)'
                }}>
                  {day}
                </span>

                {/* Dot indicators for bills */}
                {hasBills && (
                  <div style={{ display: 'flex', gap: '0.15rem', marginTop: '0.15rem', flexWrap: 'wrap', justifyContent: 'center' }}>
                    {dayBills.slice(0, 3).map(b => (
                      <div
                        key={b.id}
                        style={{
                          width: '5px',
                          height: '5px',
                          borderRadius: '50%',
                          backgroundColor: isSelected ? '#ffffff' : 'var(--accent)'
                        }}
                      />
                    ))}
                    {dayBills.length > 3 && (
                      <span style={{ fontSize: '0.5rem', color: isSelected ? '#ffffff' : 'var(--text-muted)', lineHeight: 1 }}>+</span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* List of bills due this month */}
        <div style={{ marginTop: '0.5rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h4 style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 700 }}>
              {selectedCalendarDay !== null
                ? `Obligations due on ${monthName} ${selectedCalendarDay}`
                : 'List of Obligations this Month'}
            </h4>
            {selectedCalendarDay !== null && (
              <button
                type="button"
                onClick={() => setSelectedCalendarDay(null)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--accent)',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  padding: 0
                }}
              >
                Show All
              </button>
            )}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', maxHeight: '180px', overflowY: 'auto', paddingRight: '0.25rem' }}>
            {recurringExpenses.filter(re => re.isActive).length === 0 ? (
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', padding: '1rem', textAlign: 'center' }}>
                No active repeating obligations.
              </div>
            ) : (() => {
              const filteredList = [...recurringExpenses]
                .filter(re => re.isActive && !re.skippedMonths?.includes(currentMonthStr) && (selectedCalendarDay === null || re.dueDateDay === selectedCalendarDay))
                .sort((a, b) => a.dueDateDay - b.dueDateDay);

              if (filteredList.length === 0) {
                return (
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', padding: '1.25rem', textAlign: 'center', background: 'var(--bg-opacity-01)', border: 'var(--border-weight, 1px) solid var(--border-color)', borderRadius: 'var(--radius-md)' }}>
                    No recurring bills or subscriptions due on this day.
                  </div>
                );
              }

              return filteredList.map(re => {
                const isToday = new Date().getDate() === re.dueDateDay;
                const isPaid = expenses.some(e =>
                  e.date.startsWith(currentMonthStr) &&
                  (e.title.toLowerCase().includes(re.title.toLowerCase()) ||
                    re.title.toLowerCase().includes(e.title.toLowerCase()))
                );
                const targetMonth = isPaid ? getNextMonthStr(currentMonthStr) : currentMonthStr;
                return (
                  <div
                    key={re.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.55rem 0.75rem',
                      background: 'var(--bg-opacity-01)',
                      border: isToday ? 'var(--border-weight, 1px) solid var(--primary)' : 'var(--border-weight, 1px) solid var(--border-color)',
                      borderRadius: 'var(--radius-md)'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                      <div style={{
                        width: '24px',
                        height: '24px',
                        borderRadius: '50%',
                        background: 'var(--bg-opacity-02)',
                        border: 'var(--border-weight, 1px) solid var(--border-color)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '0.75rem'
                      }}>
                        {(() => {
                          const catIcon = categories.find(c => c.id === re.category)?.icon;
                          const resolved = resolveItemIcon(re, catIcon);
                          return isBrandIconKey(resolved) || re.icon
                            ? <CategoryIcon icon={resolved} size={isBrandIconKey(resolved) ? 16 : 14} />
                            : getCategoryIcon(re.category);
                        })()}
                      </div>
                      <div>
                        <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)' }}>{re.title}</div>
                        <div style={{ fontSize: '0.62rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.25rem', flexWrap: 'wrap' }}>
                          <span>Due on {getFormattedDueDateOnly(re.dueDateDay, targetMonth)}</span>
                          <span>•</span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.15rem' }}>
                            {re.type === 'Subscription' ? <CreditCard size={10} /> : <Receipt size={10} />}
                            {re.type === 'Subscription' ? 'Subscription' : 'Bill'}
                          </span>
                          {!isSolo && (
                            <>
                              <span>•</span>
                              <span>{re.paidBy === 'A' ? household.nameA : household.nameB} pays</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                    <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                      {currency}{re.amount.toLocaleString()}
                    </span>
                  </div>
                );
              });
            })()}
          </div>
        </div>
      </div>
    );
  };

  const renderSubscriptionsManager = () => {


    const getNormalizedAmount = (amount: number, frequency: 'daily' | 'weekly' | 'biweekly' | 'monthly' | 'quarterly' | 'yearly') => {
      if (recPeriod === 'monthly') {
        if (frequency === 'daily') return amount * (365 / 12);
        if (frequency === 'weekly') return amount * (52 / 12);
        if (frequency === 'biweekly') return amount * (26 / 12);
        if (frequency === 'quarterly') return amount / 3;
        if (frequency === 'yearly') return amount / 12;
        return amount; // monthly
      } else {
        if (frequency === 'daily') return amount * 365;
        if (frequency === 'weekly') return amount * 52;
        if (frequency === 'biweekly') return amount * 26;
        if (frequency === 'monthly') return amount * 12;
        if (frequency === 'quarterly') return amount * 4;
        return amount; // yearly
      }
    };

    // Calculate committed totals and splits
    let totalRecAmount = 0;
    let recShareA = 0;
    let recShareB = 0;

    const categorySpentMap: Record<string, number> = {};
    const categoryCountMap: Record<string, number> = {};

    const activeRecs = recurringExpenses.filter(re => re.isActive);
    const activeBills = activeRecs.filter(re => re.type && re.type !== 'Subscription');
    const activeSubs = activeRecs.filter(re => !re.type || re.type === 'Subscription');

    const nowCalc = new Date();
    const currentMonthStrCalc = `${nowCalc.getFullYear()}-${String(nowCalc.getMonth() + 1).padStart(2, '0')}`;
    const activeRecsForCalculations = recurringExpenses.filter(re => {
      if (re.isActive) return true;
      if (!re.pausedAt) return false;
      if (re.pausedAt.startsWith(currentMonthStrCalc)) {
        const pauseDay = parseInt(re.pausedAt.substring(8, 10));
        return pauseDay > re.dueDateDay;
      }
      return false;
    });

    activeRecsForCalculations.forEach(re => {

      const normAmount = getNormalizedAmount(re.amount, re.frequency);
      totalRecAmount += normAmount;

      let sharePctA = 50;
      let sharePctB = 50;

      if (re.splitMethod === 'income') {
        const totalIncome = household.incomeA + household.incomeB;
        if (totalIncome > 0) {
          sharePctA = (household.incomeA / totalIncome) * 100;
          sharePctB = (household.incomeB / totalIncome) * 100;
        }
      } else if (re.splitMethod === 'percentage' && re.splitDetails) {
        sharePctA = re.splitDetails.A;
        sharePctB = re.splitDetails.B;
      }

      recShareA += (normAmount * sharePctA) / 100;
      recShareB += (normAmount * sharePctB) / 100;

      categorySpentMap[re.category] = (categorySpentMap[re.category] || 0) + normAmount;
      categoryCountMap[re.category] = (categoryCountMap[re.category] || 0) + 1;
    });

    const recSharePctA = totalRecAmount > 0 ? Math.round((recShareA / totalRecAmount) * 100) : 50;
    const recSharePctB = totalRecAmount > 0 ? 100 - recSharePctA : 50;




    // Calculate next due subscription
    const now = new Date();
    const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const pendingRecs = recurringExpenses.filter(re => {
      if (!re.isActive) return false;
      if (re.skippedMonths?.includes(currentMonthStr)) return false;
      const isPaid = expenses.some(e =>
        e.date.startsWith(currentMonthStr) &&
        (e.title.toLowerCase().includes(re.title.toLowerCase()) ||
          re.title.toLowerCase().includes(e.title.toLowerCase()))
      );
      return !isPaid;
    });
    const getTargetMonthForSub = (re: RecurringExpense) => {
      const isPending = pendingRecs.some(pr => pr.id === re.id);
      return isPending ? currentMonthStr : getNextMonthStr(currentMonthStr);
    };
    const currentDay = now.getDate(); // e.g., 9

    const formatDaysUntil = (days: number) => {
      if (days === 0) return 'Today';
      if (days === 1) return 'Tomorrow';
      if (days < 0) return `Overdue by ${Math.abs(days)} days`;
      return `Due in ${days} days`;
    };


    const periodLabel = recPeriod === 'monthly' ? 'Monthly Commitments' : 'Yearly Commitments';
    const periodSuffix = recPeriod === 'monthly' ? '/mo' : '/yr';
    const pausedRecs = recurringExpenses.filter(re => !re.isActive);

    const matchesTypeFilter = (re: RecurringExpense) => {
      if (recTypeFilter === 'all') return true;
      const isBill = Boolean(re.type && re.type !== 'Subscription');
      return recTypeFilter === 'bills' ? isBill : !isBill;
    };

    const filteredBills = activeBills.filter(matchesTypeFilter);
    const filteredSubs = activeSubs.filter(matchesTypeFilter);
    const filteredPaused = pausedRecs.filter(matchesTypeFilter);

    const renderCommitmentRow = (re: RecurringExpense, isLast: boolean, isPaused = false) => {
      const isSplit =
        re.splitMethod === 'equal' ||
        re.splitMethod === 'income' ||
        (re.splitMethod === 'percentage' && re.splitDetails && re.splitDetails.A !== 100 && re.splitDetails.B !== 100);
      const dueLabel = getFormattedDueDateOnly(re.dueDateDay, getTargetMonthForSub(re));
      const freqLabel = re.frequency.charAt(0).toUpperCase() + re.frequency.slice(1);
      const splitLabel =
        re.splitMethod === 'equal' ? '50/50' :
        re.splitMethod === 'income' ? 'Income' :
        re.splitMethod === 'none' ? 'No Split' : 'Custom';
      const payerName = re.paidBy === 'A' ? household.nameA : household.nameB;

      return (
        <div
          key={re.id}
          onClick={() => setSelectedDetailRec(re)}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0.8rem 0',
            borderBottom: isLast ? 'none' : '1px solid var(--fold-divider)',
            gap: '0.75rem',
            cursor: 'pointer',
            opacity: isPaused ? 0.68 : 1,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, minWidth: 0 }}>
            <div className="fold-icon-squircle" style={{ width: '40px', height: '40px', flexShrink: 0 }}>
              {(() => {
                const catIcon = categories.find(c => c.id === re.category)?.icon;
                const resolved = resolveItemIcon(re, catIcon);
                return resolved && (isBrandIconKey(resolved) || re.icon)
                  ? <CategoryIcon icon={resolved} size={isBrandIconKey(resolved) ? 22 : 18} color={isPaused ? 'var(--text-muted)' : 'var(--text-primary)'} />
                  : getCategoryIcon(re.category, 18, isPaused ? 'var(--text-muted)' : 'var(--text-primary)');
              })()}
            </div>

            <div style={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', gap: '0.18rem' }}>
              <p
                style={{
                  fontSize: '0.9rem',
                  fontWeight: 600,
                  color: isPaused ? 'var(--text-muted)' : 'var(--text-primary)',
                  margin: 0,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  lineHeight: 1.25,
                  textDecoration: isPaused ? 'line-through' : 'none',
                  letterSpacing: '-0.01em'
                }}
                title={re.title}
              >
                {re.title}
              </p>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.38rem', minWidth: 0 }}>
                <span style={{ fontSize: '0.72rem', fontWeight: 500, color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {dueLabel} · {freqLabel}
                </span>
                {isPaused && (
                  <span
                    className="fold-tag-pill"
                    style={{
                      color: 'var(--semantic-negative)',
                      background: 'var(--semantic-negative-bg)',
                      borderColor: 'var(--semantic-negative-border)',
                      fontSize: '0.62rem',
                      padding: '1px 6px'
                    }}
                  >
                    Paused
                  </span>
                )}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.12rem', flexShrink: 0 }}>
            <FoldAmount
              value={re.amount}
              sign=""
              overridePrecision={0}
              fontSize="0.98rem"
              color={isPaused ? 'var(--text-muted)' : 'var(--text-primary)'}
            />
            {!isSolo && (
              <span style={{ fontSize: '0.68rem', fontWeight: 600, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                {payerName}{isSplit ? ` · ${splitLabel}` : ''}
              </span>
            )}
          </div>
        </div>
      );
    };

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
        {/* Top Period Switcher + Calendar Button + Filter Pills */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', width: '100%' }}>
            <div className="segment-tabs" style={{ marginBottom: 0, width: 'auto', flex: '0 1 auto' }}>
              {(['monthly', 'yearly'] as const).map(p => (
                <button
                  key={p}
                  type="button"
                  className={`segment-tab ${recPeriod === p ? 'active' : ''}`}
                  onClick={() => setRecPeriod(p)}
                  style={{ textTransform: 'capitalize' }}
                >
                  {p}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowCalendarModal(true)}
              className="fold-tag-pill"
              style={{
                cursor: 'pointer',
                background: 'var(--bg-well)',
                color: 'var(--text-primary)',
                padding: '0.32rem 0.72rem',
                fontSize: '0.73rem'
              }}
            >
              <Calendar size={13} />
              <span>Calendar</span>
            </button>
          </div>

          {recurringExpenses.length > 0 && (
            <div className="fold-filter-pill-row" role="tablist" aria-label="Recurring type filter">
              {([
                { id: 'all', label: `All (${activeRecs.length})` },
                { id: 'bills', label: `Bills (${activeBills.length})` },
                { id: 'subs', label: `Subscriptions (${activeSubs.length})` },
              ] as const).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  role="tab"
                  aria-selected={recTypeFilter === pill.id}
                  onClick={() => setRecTypeFilter(pill.id)}
                  className={`fold-filter-pill ${recTypeFilter === pill.id ? 'active' : ''}`}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Compact Commitments Summary Card (no truncation on partner shares) */}
        {recurringExpenses.length > 0 && (
          <div className="fold-inner-card" style={{ overflow: 'hidden' }}>
            <div style={{ padding: '0.82rem 1rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  {periodLabel}
                </div>
                <div style={{ fontSize: '0.71rem', color: 'var(--text-muted)', fontWeight: 500, marginTop: '0.12rem' }}>
                  {activeRecs.length} active · {activeBills.length} bills · {activeSubs.length} subs
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.18rem', flexShrink: 0 }}>
                <FoldAmount value={Math.round(totalRecAmount)} sign="" overridePrecision={0} fontSize="1.38rem" color="var(--text-primary)" />
                <span style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-muted)' }}>{periodSuffix}</span>
              </div>
            </div>

            {!isSolo && (
              <div
                className="tabular"
                style={{
                  borderTop: '1px solid var(--fold-divider)',
                  padding: '0.62rem 1rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                  fontSize: '0.72rem',
                  color: 'var(--text-secondary)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', minWidth: 0 }}>
                  <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: 'var(--fold-navy-btn)', flexShrink: 0 }} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {household.nameA} <strong style={{ color: 'var(--text-primary)' }}>{currency}{Math.round(recShareA).toLocaleString()}</strong> ({recSharePctA}%)
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', minWidth: 0 }}>
                  <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: 'var(--accent)', flexShrink: 0 }} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {household.nameB} <strong style={{ color: 'var(--text-primary)' }}>{currency}{Math.round(recShareB).toLocaleString()}</strong> ({recSharePctB}%)
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* NEXT DUE & OVERDUE OBLIGATIONS */}
        {pendingRecs.length > 0 && (
          <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            <div
              style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', padding: '0.1rem 0.25rem 0 0.25rem' }}
              onClick={() => setUnpaidExpanded(!unpaidExpanded)}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <CircleAlert size={14} style={{ color: 'var(--coral)', flexShrink: 0 }} />
                <h4 style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>
                  Unpaid Due ({pendingRecs.length})
                </h4>
              </div>
              <ChevronDown
                size={15}
                style={{
                  color: 'var(--text-muted)',
                  transform: unpaidExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
                  transition: 'transform 0.2s ease',
                }}
              />
            </div>

            {unpaidExpanded && (
              <div className="fold-inner-card" style={{ padding: '0.15rem 0.9rem', display: 'flex', flexDirection: 'column' }}>
                {[...pendingRecs]
                  .sort((a, b) => a.dueDateDay - b.dueDateDay)
                  .map((re, index, arr) => {
                    const itemDaysUntil = re.dueDateDay - currentDay;
                    const isOverdue = itemDaysUntil < 0;
                    const isLast = index === arr.length - 1;
                    const monthShort = new Date(currentMonthStr + '-01T00:00:00').toLocaleDateString('en-US', { month: 'short' });
                    return (
                      <div
                        key={re.id}
                        onClick={() => setSelectedDetailRec(re)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '0.78rem 0',
                          borderBottom: isLast ? 'none' : '1px solid var(--fold-divider)',
                          cursor: 'pointer',
                          gap: '0.75rem'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, minWidth: 0 }}>
                          <div className="fold-date-badge">
                            <span className="tabular" style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                              {String(re.dueDateDay).padStart(2, '0')}
                            </span>
                            <span style={{ fontSize: '0.54rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                              {monthShort}
                            </span>
                          </div>

                          <div style={{ minWidth: 0, flex: 1 }}>
                            <p style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-primary)', margin: 0, display: 'flex', alignItems: 'center', gap: '0.38rem' }}>
                              {(() => {
                                const catIcon = categories.find(c => c.id === re.category)?.icon;
                                const resolved = resolveItemIcon(re, catIcon);
                                return resolved && (isBrandIconKey(resolved) || re.icon)
                                  ? <CategoryIcon icon={resolved} size={isBrandIconKey(resolved) ? 16 : 14} color="var(--text-secondary)" />
                                  : getCategoryIcon(re.category, 14, 'var(--text-secondary)');
                              })()}
                              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{re.title}</span>
                            </p>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginTop: '0.2rem', flexWrap: 'wrap' }}>
                              <span
                                className="fold-tag-pill"
                                style={{
                                  color: isOverdue ? 'var(--semantic-negative)' : 'var(--text-secondary)',
                                  background: isOverdue ? 'var(--semantic-negative-bg)' : 'var(--bg-well)',
                                  borderColor: isOverdue ? 'var(--semantic-negative-border)' : 'var(--border-color)',
                                }}
                              >
                                {formatDaysUntil(itemDaysUntil)}
                              </span>
                              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                                {getFormattedDueDateOnly(re.dueDateDay, currentMonthStr)}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div style={{ flexShrink: 0 }}>
                          <FoldAmount value={re.amount} sign="" overridePrecision={0} fontSize="0.98rem" />
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        )}

        {/* ACTIVE COMMITMENTS - Bills & Subscriptions */}
        {activeRecs.length === 0 ? (
          <div className="fold-inner-card" style={{ padding: '2rem 1.25rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.85rem' }}>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              No active commitments yet. Tap + below to track bills or subscriptions.
            </div>
            <button
              type="button"
              className="fold-pill-navy"
              onClick={() => {
                setEditingRecId(null);
                setRecTitle('');
                setRecAmount('');
                setRecDueDate(new Date().toISOString().split('T')[0]);
                setRecPaidBy(currentUser);
                setRecSplitMethod('equal');
                setRecFrequency('monthly');
                setRecIcon(undefined);
                setShowAddRecForm(true);
              }}
              style={{ padding: '0.58rem 1.15rem', fontSize: '0.78rem' }}
            >
              <Plus size={14} />
              <span>Add Recurring Commitment</span>
            </button>
          </div>
        ) : (
          <>
            {filteredBills.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.1rem 0.25rem 0 0.25rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <Receipt size={13} style={{ color: 'var(--text-secondary)' }} />
                    <h4 style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>
                      Recurring Bills
                    </h4>
                  </div>
                  <span className="tabular" style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                    {filteredBills.length}
                  </span>
                </div>
                <div className="fold-inner-card" style={{ padding: '0.15rem 0.9rem', display: 'flex', flexDirection: 'column' }}>
                  {filteredBills.map((re, idx) => renderCommitmentRow(re, idx === filteredBills.length - 1))}
                </div>
              </div>
            )}

            {filteredSubs.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.1rem 0.25rem 0 0.25rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <CreditCard size={13} style={{ color: 'var(--text-secondary)' }} />
                    <h4 style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>
                      Subscriptions
                    </h4>
                  </div>
                  <span className="tabular" style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                    {filteredSubs.length}
                  </span>
                </div>
                <div className="fold-inner-card" style={{ padding: '0.15rem 0.9rem', display: 'flex', flexDirection: 'column' }}>
                  {filteredSubs.map((re, idx) => renderCommitmentRow(re, idx === filteredSubs.length - 1))}
                </div>
              </div>
            )}

            {filteredBills.length === 0 && filteredSubs.length === 0 && (
              <div className="fold-inner-card" style={{ padding: '1.5rem 1rem', textAlign: 'center', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                No {recTypeFilter === 'bills' ? 'recurring bills' : 'subscriptions'} found.
              </div>
            )}
          </>
        )}

        {/* PAUSED ITEMS */}
        {filteredPaused.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.1rem 0.25rem 0 0.25rem' }}>
              <h4 style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>
                Paused Items
              </h4>
              <span className="tabular" style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                {filteredPaused.length}
              </span>
            </div>
            <div className="fold-inner-card" style={{ padding: '0.15rem 0.9rem', display: 'flex', flexDirection: 'column' }}>
              {filteredPaused.map((re, idx) => renderCommitmentRow(re, idx === filteredPaused.length - 1, true))}
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderCreateCategoryScreen = () => {
    const isEditMode = editingCategoryId !== null;

    const activeCategoryEmojis = EMOJI_CATEGORIES[emojiCategory] || [];
    const gridItems = buildUniqueIconGrid(categorySearchQuery, activeCategoryEmojis, editIcon);

    const handleSaveCategory = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!editName.trim()) {
        await showAlert('Validation Error', 'Please enter a category name');
        return;
      }

      if (isEditMode) {
        editCategory(editingCategoryId!, {
          name: editName.trim(),
          icon: editIcon,
          color: editColor
        });
      } else {
        addCategory({
          name: editName.trim(),
          icon: editIcon,
          color: editColor
        });
      }

      // Reset state and exit editor
      setEditName('');
      setEditIcon('🏠');
      setEditColor('#10b981');
      setEditingCategoryId(null);
      setIsAddingCategory(false);
      setCategorySearchQuery('');
      setShowFullColorGrid(false);
      setShowEmojiPicker(false);
    };

    // Calm chart/badge palette matching Fold tokens
    const QUICK_COLORS = ['#0a2d67', '#2e8cff', '#16a34a', '#d99326', '#ef5350'];

    return (
      <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        {/* Bottom sheet header: centered title, right close X button */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: 'var(--border-weight, 1px) solid var(--border-color)', paddingBottom: '0.75rem' }}>
          <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, fontFamily: 'var(--font-title)' }}>
            {isEditMode ? 'Edit Category' : 'Create Category'}
          </h3>
          <button
            type="button"
            className="info-banner-close"
            onClick={() => {
              setEditName('');
              setEditIcon('🏠');
              setEditColor('#10b981');
              setEditingCategoryId(null);
              setIsAddingCategory(false);
              setCategorySearchQuery('');
              setShowFullColorGrid(false);
              setShowEmojiPicker(false);
            }}
            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 0 }}
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSaveCategory} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* Icon Preview + Name Input Row */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            {/* Icon Preview Box */}
            <div
              onClick={() => {
                setShowEmojiPicker(!showEmojiPicker);
                setCategorySearchQuery('');
                setTimeout(() => {
                  const searchEl = document.getElementById('emoji-search-input');
                  if (searchEl) searchEl.focus();
                }, 50);
              }}
              className="fold-icon-squircle hover-scale"
              style={{
                width: '56px',
                height: '56px',
                cursor: 'pointer',
                transition: 'all 0.25s ease',
              }}
              title="Click to select icon"
            >
              <CategoryIcon icon={editIcon} size={24} color="var(--text-primary)" />
            </div>

            {/* Flat Text Input for Name */}
            <div style={{
              flex: 1,
              background: 'var(--bg-card)',
              border: 'var(--border-weight, 1px) solid var(--border-color)',
              borderRadius: 'var(--radius-md)',
              padding: '0.15rem 0.85rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem'
            }}>
              <input
                type="text"
                placeholder="Category Name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                style={{
                  flex: 1,
                  background: 'none',
                  border: 'none',
                  outline: 'none',
                  color: 'var(--text-primary)',
                  fontSize: '1rem',
                  fontWeight: 700,
                  padding: '0.65rem 0',
                  fontFamily: 'var(--font-title)'
                }}
                required
              />
              <Type size={18} style={{ color: 'var(--text-muted)', flexShrink: 0, opacity: 0.5 }} />
            </div>
          </div>

          {/* Color Selection Row */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              {/* Palette Button */}
              <button
                type="button"
                onClick={() => setShowFullColorGrid(!showFullColorGrid)}
                style={{
                  width: '34px',
                  height: '34px',
                  borderRadius: '50%',
                  background: showFullColorGrid ? 'var(--accent-light)' : 'var(--bg-well)',
                  border: `1.5px solid ${showFullColorGrid ? 'var(--accent)' : 'var(--border-color)'}`,
                  color: showFullColorGrid ? 'var(--accent)' : 'var(--text-secondary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  padding: 0,
                  outline: 'none'
                }}
                title="Custom chart color palette"
              >
                <Palette size={15} />
              </button>

              {/* Quick Colors */}
              {QUICK_COLORS.map(color => {
                const isSelected = editColor === color;
                return (
                  <button
                    key={color}
                    type="button"
                    onClick={() => {
                      setEditColor(color);
                      setShowFullColorGrid(false);
                    }}
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '50%',
                      backgroundColor: color,
                      border: isSelected ? '2.5px solid var(--text-primary)' : '1px solid var(--border-color)',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                      padding: 0,
                      outline: 'none',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: 'none'
                    }}
                  >
                    {isSelected && <Check size={14} style={{ color: '#ffffff', strokeWidth: 3 }} />}
                  </button>
                );
              })}
            </div>

            {/* Collapsible Full Color Selection Grid */}
            {showFullColorGrid && (
              <div
                className="glass-panel animate-fade-in"
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(10, 1fr)',
                  gap: '0.5rem',
                  padding: '0.85rem',
                  background: 'var(--bg-well)',
                  border: 'var(--border-weight, 1px) solid var(--border-color)',
                  borderRadius: 'var(--radius-sm)',
                  marginTop: '0.25rem'
                }}
              >
                {CURATED_COLORS.map(color => {
                  const isSelected = editColor === color;
                  return (
                    <button
                      key={color}
                      type="button"
                      onClick={() => {
                        setEditColor(color);
                        setShowFullColorGrid(false);
                      }}
                      style={{
                        width: '24px',
                        height: '24px',
                        borderRadius: '50%',
                        backgroundColor: color,
                        border: isSelected ? '2px solid white' : '2px solid transparent',
                        cursor: 'pointer',
                        outline: 'none',
                        padding: 0
                      }}
                    />
                  );
                })}
              </div>
            )}
          </div>

          {/* Select Icon Sheet/Card (Inspired by Screenshot) */}
          {showEmojiPicker && (
            <div
              className="glass-panel"
              style={{
                background: 'var(--bg-card)',
                border: 'var(--border-weight, 1px) solid var(--border-color)',
                borderRadius: '24px',
                padding: '1.25rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '1rem',
                boxShadow: 'var(--shadow-md)'
              }}
            >
              {/* Title */}
              <h3 style={{ fontSize: '1rem', fontWeight: 700, margin: 0, textAlign: 'center', letterSpacing: '0.05em', color: 'var(--text-primary)' }}>
                Select Icon
              </h3>

              {/* Search Bar Container */}
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <div
                  style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    background: 'var(--bg-well)',
                    border: 'var(--border-weight, 1px) solid var(--border-color)',
                    borderRadius: '12px',
                    padding: '0.5rem 0.75rem'
                  }}
                >
                  <Search size={16} style={{ color: 'var(--text-muted)' }} />
                  <input
                    id="emoji-search-input"
                    type="text"
                    placeholder="Search..."
                    value={categorySearchQuery}
                    onChange={(e) => setCategorySearchQuery(e.target.value)}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-primary)',
                      fontSize: '0.85rem',
                      outline: 'none',
                      width: '100%',
                      padding: 0
                    }}
                  />
                  {categorySearchQuery && (
                    <button
                      type="button"
                      onClick={() => setCategorySearchQuery('')}
                      style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 0 }}
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                {/* Smiley Button (clears search query and displays categories board) */}
                <button
                  type="button"
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '12px',
                    background: 'var(--bg-well)',
                    border: 'var(--border-weight, 1px) solid var(--border-color)',
                    color: 'var(--text-secondary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    padding: 0,
                    outline: 'none',
                    transition: 'all 0.2s ease'
                  }}
                  onClick={() => {
                    setCategorySearchQuery('');
                    const searchEl = document.getElementById('emoji-search-input');
                    if (searchEl) searchEl.focus();
                  }}
                  title="Reset search and show emoji board categories"
                >
                  <Smile size={18} />
                </button>
              </div>

              {/* Emoji Category Tabs (visible when no active search query) */}
              {!categorySearchQuery.trim() && (
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    background: 'var(--bg-well)',
                    padding: '0.25rem',
                    borderRadius: '10px',
                    border: 'var(--border-weight, 1px) solid var(--border-color)'
                  }}
                >
                  {[
                    { id: 'smileys', char: '😀' },
                    { id: 'food', char: '🍔' },
                    { id: 'travel', char: '🚗' },
                    { id: 'activities', char: '⚽' },
                    { id: 'objects', char: '💡' },
                    { id: 'finance', char: '💰' },
                    { id: 'lifestyle', char: '🏠' }
                  ].map(cat => {
                    const isActive = emojiCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setEmojiCategory(cat.id as any)}
                        style={{
                          flex: 1,
                          background: isActive ? 'var(--bg-card)' : 'none',
                          border: isActive ? '1px solid var(--border-color)' : '1px solid transparent',
                          borderRadius: '8px',
                          padding: '0.35rem 0',
                          cursor: 'pointer',
                          outline: 'none',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <CategoryIcon icon={cat.char} size={17} color={isActive ? 'var(--text-primary)' : 'var(--text-muted)'} />
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Icon Picker Grid */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(5, 1fr)',
                  gap: '0.6rem',
                  maxHeight: '220px',
                  overflowY: 'auto',
                  padding: '0.25rem',
                  scrollbarWidth: 'thin'
                }}
              >
                {gridItems.length === 0 ? (
                  <div style={{ gridColumn: 'span 5', textAlign: 'center', padding: '1.5rem', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                    No matching icons found.
                  </div>
                ) : (
                  gridItems.map(item => {
                    const isSelected = editIcon === item.iconStr;
                    return (
                      <button
                        key={item.iconStr}
                        type="button"
                        onClick={() => setEditIcon(item.iconStr)}
                        className="fold-icon-squircle hover-scale"
                        style={{
                          background: isSelected ? 'var(--accent-light)' : undefined,
                          border: isSelected ? '2px solid var(--accent)' : undefined,
                          height: '52px',
                          cursor: 'pointer',
                          outline: 'none',
                          transition: 'all 0.15s ease',
                          padding: 0,
                        }}
                      >
                        <CategoryIcon icon={item.iconStr} size={21} color="var(--text-primary)" />
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary"
            style={{
              padding: '0.65rem',
              width: '100%',
              borderRadius: 'var(--radius-full)',
              fontWeight: 700
            }}
          >
            {isEditMode ? 'Save Changes' : 'Create Category'}
          </button>

          {isEditMode && (
            <button
              type="button"
              onClick={() => setArchiveWarningCategoryId(editingCategoryId)}
              style={{
                padding: '0.65rem',
                width: '100%',
                borderRadius: 'var(--radius-full)',
                fontWeight: 700,
                background: 'var(--semantic-negative-bg)',
                border: 'var(--border-weight, 1px) solid var(--semantic-negative-border)',
                color: 'var(--semantic-negative)',
                cursor: 'pointer',
                transition: 'all 0.25s ease',
                marginTop: '0.5rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem'
              }}
            >
              <Archive size={16} />
              <span>Archive Category</span>
            </button>
          )}
        </form>
      </div>
    );
  };

  const renderCategoriesScreen = () => {

    const activeCats = [...categories.filter(c => !c.isArchived)].sort((x, y) => x.name.localeCompare(y.name));
    const archivedCats = [...categories.filter(c => c.isArchived)].sort((x, y) => x.name.localeCompare(y.name));

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }} className="animate-fade-in">
        <button
          type="button"
          onClick={() => {
            setEditingCategoryId(null);
            setEditName('');
            setEditIcon('🏠');
            setEditColor('#10b981');
            setIsAddingCategory(true);
            setCategorySearchQuery('');
            setShowFullColorGrid(false);
          }}
          className="btn btn-primary"
          style={{
            width: '100%',
            padding: '0.65rem',
            borderRadius: 'var(--radius-full)',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.5rem'
          }}
        >
          <Plus size={18} />
          <span>Create New Category</span>
        </button>

        {/* Active Categories List */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Active Categories ({activeCats.length})
          </span>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '0.65rem' }}>
            {activeCats.map(cat => (
              <div
                key={cat.id}
                onClick={() => {
                  setEditingCategoryId(cat.id);
                  setEditName(cat.name);
                  setEditIcon(cat.icon);
                  setEditColor(cat.color);
                  setIsAddingCategory(true);
                  setCategorySearchQuery('');
                  setShowFullColorGrid(false);
                }}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '0.75rem 1rem',
                  background: 'var(--bg-card)',
                  border: 'var(--border-weight, 1px) solid var(--border-color)',
                  borderLeft: `4px solid ${cat.color}`,
                  borderRadius: '16px',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease'
                }}
                className="hover-scale"
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <div className="fold-icon-squircle" style={{ width: '40px', height: '40px' }}>
                    <CategoryIcon icon={cat.icon} size={18} color="var(--text-primary)" />
                  </div>
                  <span style={{ fontSize: '0.9rem', fontWeight: 750, color: 'var(--text-primary)' }}>{cat.name}</span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', color: 'var(--text-muted)' }}>
                  <ChevronRight size={16} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Collapsible Archived Categories Section */}
        <div style={{ marginTop: '0.5rem' }}>
          <button
            type="button"
            onClick={() => setShowArchived(!showArchived)}
            style={{
              width: '100%',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              background: 'var(--bg-opacity-01)',
              border: '1px dashed var(--border-color)',
              borderRadius: 'var(--radius-md)',
              color: 'var(--text-muted)',
              fontSize: '0.75rem',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              cursor: 'pointer',
              padding: '0.5rem 0',
              outline: 'none'
            }}
          >
            <span>Archived Categories ({archivedCats.length})</span>
            {showArchived ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>

          {showArchived && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', marginTop: '0.5rem' }} className="animate-fade-in">
              {archivedCats.length === 0 ? (
                <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textAlign: 'center', margin: 0, padding: '1rem', border: '1px dashed var(--border-color)', borderRadius: 'var(--radius-sm)' }}>
                  No archived categories.
                </p>
              ) : (
                archivedCats.map(cat => (
                  <div
                    key={cat.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '0.65rem 0.85rem',
                      background: 'var(--bg-opacity-02)',
                      border: '1px dashed var(--border-color)',
                      borderRadius: '12px',
                      opacity: 0.65
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                      <CategoryIcon icon={cat.icon} size={18} color="var(--text-muted)" />
                      <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-muted)' }}>{cat.name}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleArchiveCategory(cat.id)}
                      className="btn-icon"
                      style={{
                        background: 'var(--primary-light)',
                        border: 'var(--border-weight, 1px) solid var(--primary-glow)',
                        color: 'var(--primary)',
                        width: '28px',
                        height: '28px',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                      title="Restore Category"
                    >
                      <RotateCcw size={12} />
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    );
  };


  const renderIncomesScreen = () => {
    const parsedIncA = parseFloat(incomeA.replace(/,/g, '')) || 0;
    const parsedIncB = parseFloat(incomeB.replace(/,/g, '')) || 0;

    const handleSubmitIncomes = async (e: React.FormEvent) => {
      e.preventDefault();
      const incA = parsedIncA;
      const incB = isSolo ? 0 : parsedIncB;
      let targetMode = mode;

      if (!isSolo && (incA === 0 || incB === 0) && mode === 'income-based') {
        targetMode = 'fully-shared';
        setMode('fully-shared');
        await showAlert('Configuration Notice', 'Since one or both partners configured 0 income, Default Split Mode has been reverted to 50/50.');
      }

      updateHousehold({
        nameA: nameA.trim() || (isSolo ? 'User' : 'Partner A'),
        nameB: isSolo ? '' : (nameB.trim() || 'Partner B'),
        incomeA: incA,
        incomeB: incB,
        mode: isSolo ? 'fully-shared' : targetMode,
        currency
      });
      
      await showAlert(
        isSolo ? 'Profile Saved' : 'Profiles Saved',
        isSolo ? 'Profile and income saved successfully! 💖' : 'Partner profiles and incomes saved successfully! 💖'
      );
      setActiveSubScreen(null);
    };

    if (isSolo) {
      return (
        <form onSubmit={handleSubmitIncomes} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <div className="fold-inner-card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
                <div style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '50%',
                  background: 'var(--fold-navy-btn)',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 800,
                  fontSize: '0.9rem',
                  flexShrink: 0
                }}>
                  {(nameA || 'U').trim().charAt(0).toUpperCase()}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <span style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    {nameA.trim() || 'Your Profile'}
                  </span>
                  <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    Personal monthly income baseline
                  </span>
                </div>
              </div>

              <div>
                <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase', display: 'block', marginBottom: '0.35rem' }}>
                  Your Name
                </label>
                <input
                  type="text"
                  value={nameA}
                  onChange={(e) => setNameA(e.target.value)}
                  className="form-input"
                  placeholder="Your Name"
                  required
                />
              </div>

              <div>
                <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase', display: 'block', marginBottom: '0.35rem' }}>
                  Monthly Income ({currency})
                </label>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <span style={{ position: 'absolute', left: '0.9rem', fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-muted)', pointerEvents: 'none' }}>{currency}</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={incomeA}
                    onChange={(e) => handleNumberInputChange(e, setIncomeA)}
                    className="form-input"
                    placeholder="0"
                    style={{ paddingLeft: '2rem', fontWeight: 700 }}
                    required
                  />
                </div>
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="fold-pill-navy"
            style={{
              width: '100%',
              padding: '0.88rem',
              fontSize: '0.9rem',
              fontWeight: 700,
              justifyContent: 'center',
              gap: '0.45rem',
              marginTop: '0.2rem'
            }}
          >
            <Check size={16} />
            <span>Save Profile &amp; Income</span>
          </button>
        </form>
      );
    }

    const totalCombinedIncome = parsedIncA + parsedIncB;
    const sharePctA = totalCombinedIncome > 0 ? Math.round((parsedIncA / totalCombinedIncome) * 100) : 50;
    const sharePctB = 100 - sharePctA;

    return (
      <form onSubmit={handleSubmitIncomes} style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
        {/* Partner Profiles */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
          <div style={{ padding: '0.15rem 0.35rem 0 0.35rem' }}>
            <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Partner Profiles
            </span>
          </div>

          {/* Partner A */}
          <div className="fold-inner-card" style={{ padding: '0.95rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                <div style={{
                  width: '28px',
                  height: '28px',
                  borderRadius: '50%',
                  background: 'var(--fold-navy-btn)',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '0.74rem',
                  fontWeight: 800
                }}>
                  {(nameA || 'A').trim().charAt(0).toUpperCase()}
                </div>
                <span style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  {nameA.trim() || 'Partner A'}
                </span>
              </div>
              {currentUser === 'A' && (
                <span className="fold-tag-pill" style={{ background: 'var(--fold-navy-btn)', borderColor: 'var(--fold-navy-btn)', color: '#ffffff' }}>
                  You
                </span>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1.15fr 1fr', gap: '0.75rem' }}>
              <div>
                <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600, display: 'block', marginBottom: '0.3rem' }}>
                  Name
                </label>
                <input
                  type="text"
                  value={nameA}
                  onChange={(e) => setNameA(e.target.value)}
                  className="form-input"
                  placeholder="Name"
                  required
                />
              </div>
              <div>
                <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600, display: 'block', marginBottom: '0.3rem' }}>
                  Income ({currency})
                </label>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <span style={{ position: 'absolute', left: '0.75rem', fontSize: '0.86rem', fontWeight: 600, color: 'var(--text-muted)', pointerEvents: 'none' }}>{currency}</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={incomeA}
                    onChange={(e) => handleNumberInputChange(e, setIncomeA)}
                    className="form-input"
                    placeholder="0"
                    style={{ paddingLeft: '1.75rem', fontWeight: 700 }}
                    required
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Partner B */}
          <div className="fold-inner-card" style={{ padding: '0.95rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                <div style={{
                  width: '28px',
                  height: '28px',
                  borderRadius: '50%',
                  background: '#6e7694',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '0.74rem',
                  fontWeight: 800
                }}>
                  {(nameB || 'B').trim().charAt(0).toUpperCase()}
                </div>
                <span style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  {nameB.trim() || 'Partner B'}
                </span>
              </div>
              {currentUser === 'B' && (
                <span className="fold-tag-pill" style={{ background: 'var(--fold-navy-btn)', borderColor: 'var(--fold-navy-btn)', color: '#ffffff' }}>
                  You
                </span>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1.15fr 1fr', gap: '0.75rem' }}>
              <div>
                <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600, display: 'block', marginBottom: '0.3rem' }}>
                  Name
                </label>
                <input
                  type="text"
                  value={nameB}
                  onChange={(e) => setNameB(e.target.value)}
                  className="form-input"
                  placeholder="Name"
                  required
                />
              </div>
              <div>
                <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600, display: 'block', marginBottom: '0.3rem' }}>
                  Income ({currency})
                </label>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <span style={{ position: 'absolute', left: '0.75rem', fontSize: '0.86rem', fontWeight: 600, color: 'var(--text-muted)', pointerEvents: 'none' }}>{currency}</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={incomeB}
                    onChange={(e) => handleNumberInputChange(e, setIncomeB)}
                    className="form-input"
                    placeholder="0"
                    style={{ paddingLeft: '1.75rem', fontWeight: 700 }}
                    required
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Default Split Mode */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <div style={{ padding: '0.15rem 0.35rem 0 0.35rem' }}>
            <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Default Split Mode
            </span>
          </div>

          <div className="fold-inner-card" style={{ padding: '0.95rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.48rem' }}>
              {[
                { id: 'fully-shared', label: '50/50 Shared', disabled: false },
                { id: 'income-based', label: 'Income Proportional', disabled: parsedIncA === 0 || parsedIncB === 0 },
                { id: 'shared-only', label: 'Shared Only', disabled: false },
                { id: 'fixed-contribution', label: 'Fixed Ratio', disabled: false }
              ].map((opt) => {
                const isSelected = mode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={opt.disabled}
                    onClick={() => setMode(opt.id as typeof mode)}
                    style={{
                      ...appChipStyle(isSelected),
                      borderRadius: '12px',
                      padding: '0.62rem 0.65rem',
                      fontSize: '0.78rem',
                      justifyContent: 'center',
                      gap: '0.35rem',
                      opacity: opt.disabled ? 0.42 : 1,
                      cursor: opt.disabled ? 'not-allowed' : 'pointer'
                    }}
                  >
                    {isSelected && <Check size={13} />}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Live Proportional Split Bar */}
            <div style={{
              background: 'var(--bg-well)',
              border: '1px solid var(--border-color)',
              borderRadius: '14px',
              padding: '0.55rem 0.65rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.45rem'
            }}>
              <div style={{ display: 'flex', gap: '0.35rem', width: '100%' }}>
                {[
                  { key: 'a', name: nameA.trim() || 'Partner A', pct: mode === 'income-based' ? sharePctA : 50, dark: true },
                  { key: 'b', name: nameB.trim() || 'Partner B', pct: mode === 'income-based' ? sharePctB : 50, dark: false }
                ].map(seg => (
                  <div
                    key={seg.key}
                    style={{
                      flex: `${Math.max(seg.pct, 25)} 1 0%`,
                      minWidth: 0,
                      display: 'flex',
                      flexDirection: 'column'
                    }}
                  >
                    <span style={{
                      alignSelf: 'flex-start',
                      maxWidth: '100%',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      padding: '0.1rem 0.45rem',
                      borderRadius: '6px 6px 0 0',
                      background: seg.dark ? 'var(--fold-navy-btn)' : 'var(--border-color)',
                      color: seg.dark ? '#ffffff' : 'var(--text-primary)',
                      fontSize: '0.68rem',
                      fontWeight: 700,
                      lineHeight: 1.2
                    }}>
                      {seg.name}
                    </span>
                    <div style={{
                      width: '100%',
                      borderRadius: '0 8px 8px 8px',
                      padding: '0.28rem 0.25rem',
                      background: seg.dark ? 'var(--fold-navy-btn)' : '#8b94b0',
                      color: '#ffffff',
                      textAlign: 'center',
                      fontSize: '0.76rem',
                      fontWeight: 800,
                      fontVariantNumeric: 'tabular-nums'
                    }}>
                      {seg.pct}%
                    </div>
                  </div>
                ))}
              </div>
              <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: 0, lineHeight: 1.35 }}>
                {mode === 'income-based'
                  ? 'Shared expenses split automatically in proportion to your monthly incomes.'
                  : mode === 'shared-only'
                    ? 'Only explicitly shared expenses are split equally between both partners.'
                    : mode === 'fixed-contribution'
                      ? 'Uses your configured fixed ratio on new shared expenses.'
                      : 'All shared expenses split 50/50 by default.'}
              </p>
            </div>
          </div>
        </div>

        <button
          type="submit"
          className="fold-pill-navy"
          style={{
            width: '100%',
            padding: '0.88rem',
            fontSize: '0.9rem',
            fontWeight: 700,
            justifyContent: 'center',
            gap: '0.45rem',
            marginTop: '0.2rem'
          }}
        >
          <Check size={16} />
          <span>Save Profiles &amp; Incomes</span>
        </button>
      </form>
    );
  };

  const renderPartnerLinkScreen = () => {
    if (isLocalMode) {
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', padding: '0.2rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '1rem' }}>
            <div style={{
              width: '40px',
              height: '40px',
              borderRadius: '50%',
              background: 'rgba(239, 68, 68, 0.1)',
              border: '1.5px solid var(--coral)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.25rem',
              flexShrink: 0
            }}>
              🔌
            </div>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
              <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--coral)', margin: 0, fontFamily: 'var(--font-title)' }}>
                Partner Linking Unavailable
              </h4>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0, lineHeight: 1.4, fontFamily: 'var(--font-sans)' }}>
                Device-Only Offline Mode stores data locally on your device. Switch to Cloud Sync Mode to generate invitation codes and pair devices.
              </p>
            </div>
          </div>

          <div style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '1rem',
            border: '1.5px dashed var(--accent)',
            borderRadius: 'var(--radius-md)',
            padding: '1.25rem 1.15rem',
            background: 'var(--accent-light)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <Sparkles size={18} style={{ color: 'var(--accent)' }} />
              <h4 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 700, color: 'var(--accent)', fontFamily: 'var(--font-title)' }}>
                Enable Real-Time Partner Sync
              </h4>
            </div>
            <p style={{ margin: 0, fontSize: '0.72rem', color: 'var(--text-secondary)', lineHeight: 1.45, fontFamily: 'var(--font-sans)' }}>
              Upgrade to Cloud Sync Mode to generate your unique invite code, pair databases with your partner, and keep your joint budgets, expenses, and milestones in sync in real-time.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={async () => {
                const proceed = await showConfirm(
                  'Cloud Sync Setup',
                  'This will redirect you to the login screen. You can sign up or log in to enable cloud synchronization. Continue?',
                  'Continue',
                  'Cancel'
                );
                if (proceed) {
                  setIsLocalMode(false);
                }
              }}
              style={{
                alignSelf: 'flex-start',
                padding: '0.6rem 1.2rem',
                fontSize: '0.78rem',
                fontWeight: 700,
                borderRadius: 'var(--radius-full)',
                fontFamily: 'var(--font-sans)',
                letterSpacing: '0.01em'
              }}
            >
              Sign Up or Log In
            </button>
          </div>
        </div>
      );
    }

    const myInviteCode = profile?.invite_code || (currentUser === 'A' ? 'US-A-72349' : 'US-B-98152');

    const handleCopyCode = async () => {
      navigator.clipboard.writeText(myInviteCode);
      await showAlert('Code Copied', 'Invite code copied to clipboard! Share it with your partner. 💖');
    };

    const handleConnectAction = async () => {
      if (!partnerCodeInput.trim()) return;
      const success = await connectPartnerWithCode(partnerCodeInput);
      if (success) {
        await showAlert('Success', 'Partner connected successfully! 🎉');
        setPartnerCodeInput('');
      } else {
        await showAlert('Connection Error', 'Invalid partner code. Code must start with "US-" (e.g. US-A-72349).');
      }
    };

    const handleUnlink = async () => {
      const confirm = await showConfirm(
        'Disconnect Partner',
        'Are you sure you want to disconnect from your partner? This will unlink your shared timeline and budgets.',
        'Disconnect',
        'Keep Connected',
        true
      );
      if (confirm) {
        setPartnerInvited(false);
        await showAlert('Disconnected', 'Partner disconnected.');
      }
    };

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem', padding: '0.2rem' }}>
        {/* CONNECTION STATUS */}
        {partnerInvited ? (
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '1.25rem'
          }}>
            {/* Visual connection */}
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '1.5rem', margin: '0.5rem 0' }}>
              <div style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '0.45rem'
              }}>
                <div style={{
                  width: '52px',
                  height: '52px',
                  borderRadius: '50%',
                  background: 'var(--fold-navy-btn)',
                  border: '1.5px solid var(--fold-navy-btn)',
                  color: 'var(--fold-navy-btn-text)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  <User size={22} />
                </div>
                <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)' }}>{nameA || 'You'}</span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', position: 'relative', width: '64px', height: '24px' }}>
                <div style={{
                  position: 'absolute',
                  width: '100%',
                  height: '1.5px',
                  background: 'var(--border-color)',
                  borderRadius: '10px'
                }} />
                <div style={{
                  position: 'absolute',
                  left: '50%',
                  top: '50%',
                  transform: 'translate(-50%, -50%)',
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '50%',
                  width: '26px',
                  height: '26px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  zIndex: 2
                }}>
                  <Heart size={13} style={{ color: 'var(--coral)', fill: 'var(--coral)' }} />
                </div>
              </div>

              <div style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '0.45rem'
              }}>
                <div style={{
                  width: '52px',
                  height: '52px',
                  borderRadius: '50%',
                  background: 'var(--accent-light)',
                  border: '1.5px solid var(--accent-border)',
                  color: 'var(--accent)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  <User size={22} />
                </div>
                <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)' }}>{nameB || 'Partner'}</span>
              </div>
            </div>

            <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem' }}>
                <span style={{ color: 'var(--text-muted)' }}>Connection Status</span>
                <span style={{ color: '#10b981', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981', display: 'inline-block' }} className="animate-pulse" />
                  Connected
                </span>
              </div>
              
              {householdMembers && householdMembers.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', marginTop: '0.25rem', borderTop: '1px dashed var(--border-color)', paddingTop: '0.55rem' }}>
                  {householdMembers.map((member) => {
                    const isMe = member.id === profile?.id;
                    const roleLabel = isMe ? 'You' : 'Partner';
                    return (
                      <div key={member.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.72rem', fontFamily: 'var(--font-sans)' }}>
                        <span style={{ color: isMe ? 'var(--accent)' : 'var(--text-primary)', fontWeight: 600 }}>
                          {member.display_name} ({roleLabel})
                        </span>
                        {member.email && (
                          <span style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-sans)', fontSize: '0.68rem' }}>
                            {member.email}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleUnlink}
              style={{
                color: 'var(--coral)',
                borderColor: 'var(--semantic-negative-border)',
                background: 'var(--semantic-negative-bg)',
                padding: '0.55rem 1rem',
                fontSize: '0.75rem',
                fontWeight: 700,
                alignSelf: 'center',
                borderRadius: 'var(--radius-full)',
                fontFamily: 'var(--font-sans)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                marginTop: '0.4rem'
              }}
            >
              <Unlink size={14} />
              <span>Disconnect Partner</span>
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '1rem' }}>
            <div style={{
              width: '40px',
              height: '40px',
              borderRadius: '50%',
              background: 'var(--bg-opacity-06)',
              border: 'var(--border-weight, 1px) solid var(--border-color)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.2rem',
              flexShrink: 0
            }}>
              🔌
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
              <h4 style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0, fontFamily: 'var(--font-title)' }}>
                Not Connected
              </h4>
              <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: 0, fontFamily: 'var(--font-sans)' }}>
                Timeline, budgets, and ledger are currently stored on your device.
              </p>
            </div>
          </div>
        )}

        {/* YOUR INVITE CODE */}
        {!partnerInvited && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            <div>
              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700, fontFamily: 'var(--font-sans)', letterSpacing: '0.04em', textTransform: 'uppercase', display: 'block', marginBottom: '0.2rem' }}>
                Your Invite Code
              </span>
              <p style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', margin: 0, fontFamily: 'var(--font-sans)', lineHeight: 1.35 }}>
                Share this unique code with your partner. They can enter it to pair devices.
              </p>
            </div>

            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', marginTop: '0.2rem' }}>
              <div style={{
                flex: 1,
                fontFamily: 'var(--font-mono)',
                fontSize: '1.25rem',
                fontWeight: 700,
                color: 'var(--accent)',
                letterSpacing: '0.08em',
                padding: '0.35rem 0',
                borderBottom: '2px solid var(--border-color)'
              }}>
                {myInviteCode}
              </div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleCopyCode}
                style={{
                  padding: '0.6rem 1.2rem',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  fontFamily: 'var(--font-sans)',
                  borderRadius: 'var(--radius-md)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  flexShrink: 0
                }}
              >
                <Copy size={13} />
                <span>Copy</span>
              </button>
            </div>
          </div>
        )}

        {/* ENTER PARTNER INVITE CODE */}
        {!partnerInvited && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700, fontFamily: 'var(--font-sans)', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
              Enter Partner's Invite Code
            </span>
            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-end' }}>
              <div style={{ flex: 1 }}>
                <input
                  type="text"
                  placeholder="e.g. US-A-72349"
                  value={partnerCodeInput}
                  onChange={(e) => setPartnerCodeInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleConnectAction();
                    }
                  }}
                  className="form-input"
                  style={{
                    fontFamily: 'var(--font-mono)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    fontWeight: 700
                  }}
                  required
                />
              </div>
              <button
                type="button"
                onClick={handleConnectAction}
                className="btn btn-primary"
                style={{
                  padding: '0.65rem 1.2rem',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  fontFamily: 'var(--font-sans)',
                  borderRadius: 'var(--radius-md)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  height: '38px',
                  boxSizing: 'border-box'
                }}
              >
                <Sparkles size={13} />
                <span>Connect</span>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderAccountsScreen = () => {
    const isEditMode = editingAccountId !== null;

    const handleSaveAccountForm = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!accName.trim()) {
        await showAlert('Validation Error', 'Please enter a name for the account.');
        return;
      }

      const limitVal = parseFloat(accLimit.replace(/,/g, ''));
      const parsedLimit = isNaN(limitVal) || limitVal <= 0 ? undefined : limitVal;

      const payload = {
        name: accName.trim(),
        type: accType,
        owner: isSolo ? 'A' : accOwner,
        limit: parsedLimit,
        color: accColor,
        icon: accIcon,
        status: 'active' as const,
        defaultForPayer: accDefaultForPayer,
        rewardConfig: (accType === 'credit' && accEnableRewards && accRewardConfig) ? accRewardConfig : undefined
      };

      if (isEditMode && editingAccountId) {
        await editAccount(editingAccountId, payload);
      } else {
        await addAccount(payload);
      }

      await showAlert('Account Saved', `Account "${payload.name}" saved successfully!`);
      setShowAccountForm(false);
      setEditingAccountId(null);
      setAccName('');
      setAccType('debit');
      setAccOwner('A');
      setAccLimit('');
      setAccColor('#0a2d67');
      setAccIcon('🏦');
      setAccDefaultForPayer(null);
      setAccEnableRewards(false);
      setAccRewardPreset('custom');
      setAccRewardConfig(undefined);
    };

    const triggerEditAccount = (acc: Account) => {
      setEditingAccountId(acc.id);
      setAccName(acc.name);
      setAccType(acc.type);
      setAccOwner(acc.owner);
      setAccLimit(acc.limit ? acc.limit.toLocaleString() : '');
      setAccColor(acc.color);
      setAccIcon(acc.icon || '🏦');
      setAccDefaultForPayer(acc.defaultForPayer || null);
      if (acc.rewardConfig) {
        setAccEnableRewards(true);
        setAccRewardPreset(acc.rewardConfig.presetId || 'custom');
        setAccRewardConfig(acc.rewardConfig);
      } else {
        setAccEnableRewards(false);
        setAccRewardPreset('custom');
        setAccRewardConfig(undefined);
      }
      setShowAccountForm(true);
    };

    const triggerArchiveAccount = async (accId: string, accName: string) => {
      const confirm = await showConfirm(
        'Archive Account',
        `Are you sure you want to archive "${accName}"? It will no longer be selectable for new transactions, but history will be preserved.`,
        'Archive',
        'Cancel'
      );
      if (confirm) {
        await archiveAccount(accId);
        await showAlert('Account Archived', `Account "${accName}" archived successfully.`);
        setShowAccountForm(false);
        setEditingAccountId(null);
      }
    };

    return (
      <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
            <button
              type="button"
              onClick={() => {
                if (showAccountForm) {
                  setShowAccountForm(false);
                  setEditingAccountId(null);
                } else {
                  setActiveSubScreen(null);
                }
              }}
              style={{
                background: 'none', border: 'none', color: 'var(--text-primary)',
                cursor: 'pointer', padding: '0.25rem', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%',
                marginTop: '0.15rem'
              }}
            >
              <ArrowLeft size={20} />
            </button>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
              <h2 style={{ fontSize: '1.55rem', fontFamily: 'var(--font-title)', fontWeight: 800, letterSpacing: '-0.02em', margin: 0 }}>
                {showAccountForm ? (isEditMode ? 'Edit Account' : 'New Account') : 'Payment Accounts'}
              </h2>
              {!showAccountForm && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    Cards, checking accounts, and monthly limits
                  </span>
                  <button
                    type="button"
                    onClick={toggleAccountsInfo}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: showAccountsInfo ? 'var(--accent)' : 'var(--text-muted)',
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
              )}
            </div>
          </div>
          {!showAccountForm && (
            <button
              type="button"
              onClick={() => {
                setShowAccountsSettingsSheet(true);
              }}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--text-primary)',
                cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                padding: '0.35rem',
                marginTop: '0.15rem',
                transition: 'opacity 0.2s ease'
              }}
              title="Accounts Settings"
            >
              <MoreVertical size={18} />
            </button>
          )}
        </div>

        {!showAccountForm && showAccountsInfo && (
          <div className="info-banner-card animate-fade-in" style={{ marginTop: '-0.25rem' }}>
            <div className="info-banner-header">
              <div className="info-banner-title">
                <Info size={16} style={{ color: 'var(--accent)' }} />
                <span>Payment Accounts</span>
              </div>
              <button
                type="button"
                className="info-banner-close"
                onClick={toggleAccountsInfo}
              >
                <X size={14} />
              </button>
            </div>
            <p className="info-banner-body">
              Configure your credit cards, checking/debit accounts, and cash wallets. You can associate expenses with specific accounts to track balances, enforce credit card limits, and set auto-selection options so transactions assign to the right payment method automatically.
            </p>
          </div>
        )}

        {showAccountForm ? (
          <form onSubmit={handleSaveAccountForm} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              <div className="fold-inner-card" style={{ padding: '0.95rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
                {/* Icon + Account Name */}
                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                  <div className="fold-icon-squircle" style={{ width: '50px', height: '50px' }}>
                    <CategoryIcon icon={accIcon || '🏦'} size={22} color="var(--text-primary)" />
                  </div>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Account Name (e.g. Amex Gold, Checking)"
                    value={accName}
                    onChange={(e) => setAccName(e.target.value)}
                    style={{
                      flex: 1,
                      fontSize: '0.92rem',
                      fontWeight: 600,
                      color: 'var(--text-primary)',
                    }}
                    required
                  />
                </div>

                {/* Account Type */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  <label style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                    Account Type
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.4rem' }}>
                    {(['credit', 'debit', 'cash', 'upi', 'other'] as const).map((t) => {
                      const isSelected = accType === t;
                      const icon = t === 'credit' ? '💳' : t === 'debit' ? '🏦' : t === 'cash' ? '💵' : t === 'upi' ? '📱' : '🪙';
                      const label = t === 'upi' ? 'UPI' : t === 'debit' ? 'Bank' : t.charAt(0).toUpperCase() + t.slice(1);
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => {
                            setAccType(t);
                            if (t === 'credit' && accIcon === '🏦') setAccIcon('💳');
                            else if (t === 'cash' && accIcon === '🏦') setAccIcon('💵');
                            else if (t === 'upi' && accIcon === '🏦') setAccIcon('📱');
                            else if (t === 'other' && accIcon === '🏦') setAccIcon('🪙');
                            else if (t === 'debit' && (accIcon === '💳' || accIcon === '💵' || accIcon === '📱' || accIcon === '🪙')) setAccIcon('🏦');
                          }}
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.32rem',
                            padding: '0.6rem 0.25rem',
                            fontSize: '0.7rem',
                            borderRadius: '14px',
                            border: isSelected ? '1.5px solid var(--fold-navy-btn)' : '1px solid var(--border-color)',
                            background: isSelected ? 'var(--fold-navy-btn)' : 'var(--bg-well)',
                            color: isSelected ? '#ffffff' : 'var(--text-secondary)',
                            fontWeight: 700,
                            cursor: 'pointer',
                            transition: 'all 0.15s ease',
                            outline: 'none'
                          }}
                        >
                          <CategoryIcon icon={icon} size={17} color={isSelected ? '#ffffff' : 'var(--text-primary)'} />
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Account Owner */}
                {!isSolo && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                    <label style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                      Account Owner
                    </label>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.4rem' }}>
                      {(['joint', 'A', 'B'] as const).map((owner) => {
                        const isSelected = accOwner === owner;
                        const label = owner === 'joint' ? 'Joint' : owner === 'A' ? household.nameA : household.nameB;
                        return (
                          <button
                            key={owner}
                            type="button"
                            onClick={() => setAccOwner(owner)}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '0.4rem',
                              padding: '0.58rem 0.45rem',
                              fontSize: '0.76rem',
                              borderRadius: '12px',
                              border: isSelected ? '1.5px solid var(--fold-navy-btn)' : '1px solid var(--border-color)',
                              background: isSelected ? 'var(--fold-navy-btn)' : 'var(--bg-well)',
                              color: isSelected ? '#ffffff' : 'var(--text-secondary)',
                              fontWeight: 700,
                              cursor: 'pointer',
                              transition: 'all 0.15s ease',
                              outline: 'none'
                            }}
                          >
                            {owner === 'joint' ? <Users size={13} /> : <User size={13} />}
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Monthly Spending Limit */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  <label style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                    Monthly Spending Limit (Optional)
                  </label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <span style={{ position: 'absolute', left: '0.9rem', fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-muted)', pointerEvents: 'none' }}>{currency}</span>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="No limit"
                      value={accLimit}
                      onChange={(e) => setAccLimit(formatNumberString(e.target.value))}
                      style={{
                        paddingLeft: '2rem',
                        fontSize: '0.92rem',
                        fontWeight: 600,
                        width: '100%',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </div>
                </div>

                {/* Card Icon Picker */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  <label style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                    Card Icon
                  </label>
                  <div style={{ display: 'flex', gap: '0.5rem', overflowX: 'auto', padding: '0.1rem 0', scrollbarWidth: 'none' }}>
                    {['💳', '🏦', '💵', '👛', '🪙', '🛍️', '🐷', '💼'].map((emo) => {
                      const isSelected = accIcon === emo;
                      return (
                        <button
                          key={emo}
                          type="button"
                          onClick={() => setAccIcon(emo)}
                          className="fold-icon-squircle"
                          style={{
                            width: '40px',
                            height: '40px',
                            cursor: 'pointer',
                            padding: 0,
                            border: isSelected ? '2px solid var(--fold-navy-btn)' : '1px solid var(--border-color)',
                            background: isSelected ? 'var(--fold-navy-btn)' : undefined,
                            transition: 'all 0.15s ease',
                            outline: 'none'
                          }}
                        >
                          <CategoryIcon icon={emo} size={18} color={isSelected ? '#ffffff' : 'var(--text-primary)'} />
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Calm Accent Shade Picker */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  <label style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                    Card Shade
                  </label>
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    {['#0a2d67', '#2e8cff', '#545875', '#16a34a', '#0ea5e9', '#64748b', '#788dba', '#979db5'].map((c) => {
                      const isSelected = accColor === c;
                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setAccColor(c)}
                          style={{
                            width: '28px',
                            height: '28px',
                            borderRadius: '50%',
                            background: c,
                            border: isSelected ? '2px solid var(--bg-card)' : 'none',
                            outline: isSelected ? '2px solid var(--fold-navy-btn)' : 'none',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            padding: 0,
                          }}
                        >
                          {isSelected && <Check size={13} style={{ color: '#ffffff', strokeWidth: 3 }} />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Payer Default Selection */}
                <div style={{ borderTop: '1px solid var(--fold-divider)', paddingTop: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {isSolo ? (
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontSize: '0.82rem', fontWeight: 600, cursor: 'pointer', color: 'var(--text-primary)' }}>
                      <div
                        onClick={() => setAccDefaultForPayer(accDefaultForPayer === 'A' ? null : 'A')}
                        style={{
                          width: '18px',
                          height: '18px',
                          borderRadius: '6px',
                          border: accDefaultForPayer === 'A' ? '1.5px solid var(--fold-navy-btn)' : '1.5px solid var(--border-color)',
                          background: accDefaultForPayer === 'A' ? 'var(--fold-navy-btn)' : 'var(--bg-well)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          transition: 'all 0.15s ease',
                          flexShrink: 0
                        }}
                      >
                        {accDefaultForPayer === 'A' && <Check size={12} style={{ color: '#fff', strokeWidth: 3 }} />}
                      </div>
                      <span>Set as default payment account</span>
                    </label>
                  ) : (
                    <>
                      <label style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                        Payer Auto-Select Defaults
                      </label>
                      {(['A', 'B'] as const).map((payerKey) => {
                        const checked = accDefaultForPayer === payerKey;
                        const pName = payerKey === 'A' ? household.nameA : household.nameB;
                        return (
                          <label key={payerKey} style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontSize: '0.82rem', fontWeight: 600, cursor: 'pointer', color: 'var(--text-primary)' }}>
                            <div
                              onClick={() => setAccDefaultForPayer(checked ? null : payerKey)}
                              style={{
                                width: '18px',
                                height: '18px',
                                borderRadius: '6px',
                                border: checked ? '1.5px solid var(--fold-navy-btn)' : '1.5px solid var(--border-color)',
                                background: checked ? 'var(--fold-navy-btn)' : 'var(--bg-well)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                transition: 'all 0.15s ease',
                                flexShrink: 0
                              }}
                            >
                              {checked && <Check size={12} style={{ color: '#fff', strokeWidth: 3 }} />}
                            </div>
                            <span>Set as default card for {pName}</span>
                          </label>
                        );
                      })}
                    </>
                  )}
                </div>
              </div>

              {/* Card Reward Points & Cashback Settings (Credit Cards Only) */}
              {accType === 'credit' && (
                <div className="fold-inner-card" style={{ padding: '0.95rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                      <Sparkles size={15} style={{ color: 'var(--text-primary)' }} />
                      <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                        Track Rewards &amp; Cashback
                      </span>
                    </div>
                    <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={accEnableRewards}
                        onChange={(e) => {
                          const enabled = e.target.checked;
                          setAccEnableRewards(enabled);
                          if (enabled && !accRewardConfig) {
                            const preset = getCardRewardPreset(accRewardPreset);
                            if (preset) {
                              setAccRewardConfig(preset.config);
                            } else {
                              const swiggy = getCardRewardPreset('swiggy_hdfc');
                              setAccRewardPreset('swiggy_hdfc');
                              setAccRewardConfig(swiggy?.config);
                            }
                          }
                        }}
                        style={{ width: '16px', height: '16px', accentColor: 'var(--fold-navy-btn)', cursor: 'pointer' }}
                      />
                    </label>
                  </div>

                  {accEnableRewards && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', borderTop: '1px solid var(--fold-divider)', paddingTop: '0.75rem' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                        <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                          Card Template
                        </span>
                        <div style={{ display: 'flex', gap: '0.4rem', overflowX: 'auto', paddingBottom: '0.25rem', scrollbarWidth: 'none' }}>
                          {CARD_REWARD_PRESETS_LIST.map((preset) => {
                            const isSelected = accRewardPreset === preset.id;
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                onClick={() => {
                                  setAccRewardPreset(preset.id);
                                  setAccRewardConfig(preset.config);
                                  if (!accName.trim() || CARD_REWARD_PRESETS_LIST.some(p => p.name === accName.trim())) {
                                    setAccName(preset.name);
                                  }
                                  if (preset.icon) setAccIcon(preset.icon);
                                  if (preset.color) setAccColor(preset.color);
                                }}
                                className={`fold-filter-pill ${isSelected ? 'active' : ''}`}
                                style={{
                                  flexShrink: 0,
                                  padding: '0.35rem 0.72rem',
                                  fontSize: '0.72rem',
                                }}
                              >
                                <CategoryIcon icon={preset.icon} size={13} color="currentColor" />
                                <span>{preset.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {(() => {
                        const activePreset = getCardRewardPreset(accRewardPreset);
                        if (!activePreset) return null;
                        return (
                          <div style={{
                            padding: '0.65rem 0.8rem',
                            borderRadius: '12px',
                            background: 'var(--bg-well)',
                            border: '1px solid var(--border-color)',
                            fontSize: '0.72rem',
                            color: 'var(--text-secondary)'
                          }}>
                            <div style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.25rem' }}>
                              {activePreset.name} Perks:
                            </div>
                            <ul style={{ margin: 0, paddingLeft: '1.1rem', display: 'flex', flexDirection: 'column', gap: '0.18rem' }}>
                              {activePreset.highlights.map((h, i) => (
                                <li key={i}>{h}</li>
                              ))}
                            </ul>
                          </div>
                        );
                      })()}

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                          <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                            Reward Unit Name
                          </span>
                          <input
                            type="text"
                            className="form-input"
                            placeholder="e.g. Cashback, NeuCoins"
                            value={accRewardConfig?.unitName || ''}
                            onChange={(e) => {
                              const unitName = e.target.value;
                              setAccRewardConfig(prev => prev ? { ...prev, unitName } : {
                                rewardType: 'cashback',
                                unitName,
                                pointValueInInr: 1.0,
                                baseRatePercent: 1.0,
                                rules: []
                              });
                            }}
                            style={{ fontSize: '0.8rem', color: 'var(--text-primary)' }}
                          />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                          <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                            Base Rate (%)
                          </span>
                          <input
                            type="number"
                            step="0.1"
                            className="form-input"
                            placeholder="e.g. 1.0"
                            value={accRewardConfig?.baseRatePercent ?? 1.0}
                            onChange={(e) => {
                              const baseRatePercent = parseFloat(e.target.value) || 0;
                              setAccRewardConfig(prev => prev ? { ...prev, baseRatePercent } : {
                                rewardType: 'cashback',
                                unitName: 'Cashback',
                                pointValueInInr: 1.0,
                                baseRatePercent,
                                rules: []
                              });
                            }}
                            style={{ fontSize: '0.8rem', color: 'var(--text-primary)' }}
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              <button
                type="submit"
                className="fold-pill-navy"
                style={{
                  width: '100%',
                  padding: '0.75rem 1rem',
                  fontSize: '0.82rem',
                  justifyContent: 'center',
                }}
              >
                {isEditMode ? 'Save Changes' : 'Create Account'}
              </button>

              <div style={{ display: 'grid', gridTemplateColumns: isEditMode ? '1fr 1fr' : '1fr', gap: '0.55rem' }}>
                <button
                  type="button"
                  onClick={() => {
                    setShowAccountForm(false);
                    setEditingAccountId(null);
                  }}
                  className="fold-pill-slate"
                  style={{
                    width: '100%',
                    padding: '0.68rem 1rem',
                    fontSize: '0.78rem',
                    justifyContent: 'center',
                  }}
                >
                  Cancel
                </button>
                {isEditMode && (
                  <button
                    type="button"
                    onClick={() => {
                      if (editingAccountId) {
                        triggerArchiveAccount(editingAccountId, accName);
                      }
                    }}
                    className="fold-pill-slate"
                    style={{
                      width: '100%',
                      padding: '0.68rem 1rem',
                      fontSize: '0.78rem',
                      justifyContent: 'center',
                      color: 'var(--semantic-negative)',
                      border: '1px solid var(--semantic-negative-border)',
                      background: 'var(--semantic-negative-bg)'
                    }}
                  >
                    Archive
                  </button>
                )}
              </div>
            </div>
          </form>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {accounts.filter(a => a.status !== 'archived').length === 0 ? (
              <div>
                <div className="fold-inner-card" style={{ padding: '2.25rem 1.25rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                  No payment accounts configured yet. Tap + to add one.
                </div>
              </div>
            ) : (() => {
              const todayStr = new Date().toISOString().split('T')[0];
              const currentCalendarMonth = todayStr.substring(0, 7);
              const accountMonths = Array.from(
                new Set([
                  currentCalendarMonth,
                  ...expenses
                    .filter(e => e.accountId && e.date)
                    .map(e => e.date.substring(0, 7))
                ])
              ).sort((a, b) => b.localeCompare(a));

              const filteredAccounts = accounts
                .filter(a => a.status !== 'archived')
                .filter(a => accountTypeFilter === 'all' || a.type === accountTypeFilter)
                .filter(a => accountOwnerFilter === 'all' || a.owner === accountOwnerFilter);

              const categoryNameMap = Object.fromEntries(categories.map(c => [c.id, c.name]));
              const monthlyExpensesForSelectedMonth = expenses.filter(e => e.date && e.date.startsWith(accountMonthFilter) && !e.isSettlement);
              const filteredAccountIds = new Set(filteredAccounts.map(a => a.id));
              const totalFilteredSpent = monthlyExpensesForSelectedMonth
                .filter(e => e.accountId && filteredAccountIds.has(e.accountId))
                .reduce((sum, e) => sum + e.amount, 0);
              const limitsCount = filteredAccounts.filter(a => (a.limit || 0) > 0).length;
              const totalRewardsThisMonthInr = filteredAccounts
                .filter(a => a.type === 'credit' && a.rewardConfig)
                .reduce((sum, a) => {
                  const res = calculateMonthlyAccountRewards(a, monthlyExpensesForSelectedMonth, categoryNameMap);
                  return sum + res.totalValueInInr;
                }, 0);
              const creditAccounts = [...filteredAccounts]
                .filter(a => a.type === 'credit')
                .sort((x, y) => x.name.localeCompare(y.name));
              const bankAndWalletAccounts = [...filteredAccounts]
                .filter(a => a.type !== 'credit')
                .sort((x, y) => x.name.localeCompare(y.name));
              const detailAccount = detailAccountId ? accounts.find(a => a.id === detailAccountId) || null : null;
              const shellEl = typeof document !== 'undefined' ? (document.querySelector('.mobile-shell') || document.body) : null;

              const renderAccountCard = (acc: Account) => {
                const limit = acc.limit || 0;
                const hasLimit = limit > 0;
                const accExpenses = monthlyExpensesForSelectedMonth.filter(e => e.accountId === acc.id);
                const spent = accExpenses.reduce((sum, e) => sum + e.amount, 0);
                const pct = hasLimit ? Math.min(Math.round((spent / limit) * 100), 100) : 0;
                const isHighUtil = hasLimit && pct >= accountsWarningThreshold;

                const ownerName = acc.owner === 'joint' ? 'Joint' : acc.owner === 'A' ? household.nameA : household.nameB;
                const typeLabel = (acc.type || '').toLowerCase() === 'upi'
                  ? 'UPI'
                  : (acc.type || '').toLowerCase() === 'debit'
                    ? 'Bank'
                    : (acc.type || '').charAt(0).toUpperCase() + (acc.type || '').slice(1);
                const typeLower = (acc.type || '').toLowerCase();

                return (
                  <div
                    key={acc.id}
                    className="fold-inner-card clickable"
                    onClick={() => {
                      triggerHaptic('light');
                      setDetailAccountId(acc.id);
                    }}
                    style={{
                      padding: '0.95rem 1rem',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.7rem',
                      cursor: 'pointer',
                    }}
                  >
                    {/* Card Header */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', minWidth: 0, flex: 1 }}>
                        <div className="fold-icon-squircle" style={{ width: '42px', height: '42px' }}>
                          <CategoryIcon icon={acc.icon || '🏦'} size={19} color="var(--text-primary)" />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', minWidth: 0 }}>
                          <h4 style={{
                            fontSize: '0.96rem',
                            fontWeight: 700,
                            color: 'var(--text-primary)',
                            margin: 0,
                            fontFamily: 'var(--font-title)',
                            letterSpacing: '-0.01em',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}>
                            {acc.name}
                          </h4>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                            <span className="fold-tag-pill">{typeLabel}</span>
                            {!isSolo && (
                              <span className="fold-tag-pill">{ownerName}</span>
                            )}
                            {acc.defaultForPayer && (
                              <span
                                className="fold-tag-pill"
                                style={{
                                  background: 'var(--fold-navy-btn)',
                                  borderColor: 'var(--fold-navy-btn)',
                                  color: '#ffffff',
                                }}
                              >
                                <Star size={10} fill="#ffffff" />
                                {isSolo ? 'Default' : `${acc.defaultForPayer === 'A' ? household.nameA : household.nameB} default`}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Account Type Emblem + Tx Count Chevron */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: 'var(--text-muted)', flexShrink: 0, marginTop: '0.15rem' }}>
                        <span className="tabular" style={{ fontSize: '0.68rem', fontWeight: 600 }}>
                          {accExpenses.length} {accExpenses.length === 1 ? 'tx' : 'txs'}
                        </span>
                        {typeLower.includes('upi') || typeLower.includes('qr') ? (
                          <Zap size={14} />
                        ) : typeLower.includes('cash') || typeLower.includes('wallet') ? (
                          <Banknote size={15} />
                        ) : typeLower.includes('savings') || typeLower.includes('bank') || typeLower.includes('debit') ? (
                          <Landmark size={14} />
                        ) : (
                          <Wifi size={14} style={{ transform: 'rotate(90deg)' }} />
                        )}
                        <ChevronRight size={14} />
                      </div>
                    </div>

                    {/* Hairline Spent & Limit Metrics */}
                    <div style={{
                      borderTop: '1px solid var(--fold-divider)',
                      paddingTop: '0.65rem',
                      display: 'grid',
                      gridTemplateColumns: hasLimit ? '1fr 1fr' : '1fr',
                      gap: '0.65rem',
                      alignItems: 'center',
                    }}>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.12rem' }}>
                        <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                          {hasLimit ? 'Monthly Spent' : 'Spent This Month'}
                        </span>
                        <FoldAmount value={Math.round(spent)} sign="" overridePrecision={0} fontSize="1.05rem" color="var(--text-primary)" />
                      </div>

                      {hasLimit && (
                        <div style={{
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'flex-start',
                          gap: '0.12rem',
                          paddingLeft: '0.75rem',
                          borderLeft: '1px solid var(--fold-divider)',
                        }}>
                          <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                            Limit {currency}{limit.toLocaleString()}
                          </span>
                          <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.28rem' }}>
                            <FoldAmount
                              value={Math.round(Math.abs(limit - spent))}
                              sign={limit - spent < 0 ? '-' : ''}
                              overridePrecision={0}
                              fontSize="0.96rem"
                              color={isHighUtil ? 'var(--semantic-negative)' : 'var(--text-primary)'}
                            />
                            <span style={{ fontSize: '0.66rem', fontWeight: 600, color: isHighUtil ? 'var(--semantic-negative)' : 'var(--text-muted)' }}>
                              {limit - spent < 0 ? 'over' : 'left'}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Utilization Gauge */}
                    {hasLimit && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.64rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                          <span>Utilization</span>
                          <span className="tabular" style={{ fontWeight: 700, color: isHighUtil ? 'var(--semantic-negative)' : 'var(--text-secondary)' }}>
                            {pct}%
                          </span>
                        </div>
                        <div className="progress-container" style={{ width: '100%', height: '5px' }}>
                          <div
                            className="progress-bar"
                            style={{
                              width: `${pct}%`,
                              background: isHighUtil ? 'var(--semantic-negative)' : 'var(--fold-navy-btn)',
                            }}
                          />
                        </div>
                      </div>
                    )}

                    {/* Card Rewards Row (if configured) */}
                    {acc.rewardConfig && (() => {
                      const reward = calculateMonthlyAccountRewards(acc, monthlyExpensesForSelectedMonth, categoryNameMap);
                      return (
                        <div style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          paddingTop: '0.55rem',
                          borderTop: '1px solid var(--fold-divider)',
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.38rem' }}>
                            <Sparkles size={12} style={{ color: 'var(--text-secondary)' }} />
                            <span style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                              {acc.rewardConfig.unitName} Earned
                            </span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.3rem' }}>
                            <span className="tabular" style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--semantic-positive)' }}>
                              {reward.totalPoints.toLocaleString()} {acc.rewardConfig.unitName}
                            </span>
                            {acc.rewardConfig.pointValueInInr !== 1 && reward.totalValueInInr > 0 && (
                              <span style={{ fontSize: '0.64rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                                (~{currency}{reward.totalValueInInr.toLocaleString()})
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                );
              };

              return (
                <>
                  {/* Compact Single-Row Fold Accounts Summary Card */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.15rem 0.25rem 0 0.25rem' }}>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                        Monthly Spend
                      </span>
                      <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '9999px', padding: '0.24rem 0.65rem', fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                        <select
                          value={accountMonthFilter}
                          onChange={(e) => setAccountMonthFilter(e.target.value)}
                          style={{ position: 'absolute', inset: 0, opacity: 0, width: '100%', height: '100%', cursor: 'pointer' }}
                        >
                          {accountMonths.map(month => {
                            const [year, monthNum] = month.split('-');
                            const label = new Date(parseInt(year, 10), parseInt(monthNum, 10) - 1, 1).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
                            return (
                              <option key={month} value={month}>
                                {label}
                              </option>
                            );
                          })}
                        </select>
                        <span>
                          {(() => {
                            const [y, m] = accountMonthFilter.split('-');
                            return new Date(parseInt(y, 10), parseInt(m, 10) - 1, 1).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
                          })()}
                        </span>
                        <ChevronDown size={11} style={{ color: 'var(--text-secondary)' }} />
                      </div>
                    </div>

                    <div
                      className="fold-inner-card"
                      style={{
                        padding: '0.82rem 1rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.75rem',
                      }}
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                          {filteredAccounts.length} {filteredAccounts.length === 1 ? 'account' : 'accounts'}
                          {limitsCount > 0 ? ` · ${limitsCount} with limits` : ''}
                        </div>
                        <div style={{ fontSize: '0.7rem', fontWeight: 600, color: totalRewardsThisMonthInr > 0 ? 'var(--semantic-positive)' : 'var(--text-muted)', marginTop: '0.12rem' }}>
                          {totalRewardsThisMonthInr > 0
                            ? `+${currency}${Math.round(totalRewardsThisMonthInr).toLocaleString()} card rewards earned`
                            : 'Tap any account to view spend & txs'}
                        </div>
                      </div>

                      <FoldAmount value={Math.round(totalFilteredSpent)} sign="" overridePrecision={0} fontSize="1.38rem" color="var(--text-primary)" />
                    </div>
                  </div>

                  {/* Unified Fold Filter Pills */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                    <div className="fold-filter-pill-row" role="tablist" aria-label="Account type filter">
                      {(['all', 'credit', 'debit', 'upi', 'cash', 'other'] as const).map((t) => {
                        const isSelected = accountTypeFilter === t;
                        const label = t === 'all' ? 'All' : t === 'upi' ? 'UPI' : t === 'debit' ? 'Bank' : t.charAt(0).toUpperCase() + t.slice(1);
                        return (
                          <button
                            key={t}
                            type="button"
                            role="tab"
                            aria-selected={isSelected}
                            onClick={() => setAccountTypeFilter(t)}
                            className={`fold-filter-pill ${isSelected ? 'active' : ''}`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>

                    {!isSolo && (
                      <div className="fold-filter-pill-row" role="tablist" aria-label="Account owner filter">
                        {(['all', 'joint', 'A', 'B'] as const).map((owner) => {
                          const isSelected = accountOwnerFilter === owner;
                          const label = owner === 'all' ? 'All Owners' : owner === 'joint' ? 'Joint' : owner === 'A' ? household.nameA : household.nameB;
                          return (
                            <button
                              key={owner}
                              type="button"
                              role="tab"
                              aria-selected={isSelected}
                              onClick={() => setAccountOwnerFilter(owner)}
                              className={`fold-filter-pill ${isSelected ? 'active' : ''}`}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Grouped Accounts List (Credit Cards vs Bank, UPI & Wallets) */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                    {filteredAccounts.length === 0 ? (
                      <div className="fold-inner-card" style={{ padding: '2.25rem 1.25rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                        No accounts match the selected filters.
                      </div>
                    ) : accountTypeFilter === 'all' ? (
                      <>
                        {creditAccounts.length > 0 && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                            <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', paddingLeft: '0.2rem' }}>
                              Credit Cards ({creditAccounts.length})
                            </span>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                              {creditAccounts.map(renderAccountCard)}
                            </div>
                          </div>
                        )}

                        {bankAndWalletAccounts.length > 0 && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                            <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', paddingLeft: '0.2rem' }}>
                              Banks, UPI &amp; Wallets ({bankAndWalletAccounts.length})
                            </span>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                              {bankAndWalletAccounts.map(renderAccountCard)}
                            </div>
                          </div>
                        )}
                      </>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                        {[...filteredAccounts].sort((x, y) => x.name.localeCompare(y.name)).map(renderAccountCard)}
                      </div>
                    )}
                  </div>

                  {/* Read-First Account Detail Sheet */}
                  {detailAccount && (
                    <AccountDetailSheet
                      account={detailAccount}
                      month={accountMonthFilter}
                      onChangeMonth={setAccountMonthFilter}
                      availableMonths={accountMonths}
                      onClose={() => setDetailAccountId(null)}
                      onEditAccount={(acc) => triggerEditAccount(acc)}
                      onLogExpense={(acc) => {
                        setEditExpenseId(undefined);
                        setPrefilledExpenseData({
                          accountId: acc.id,
                          paidBy: acc.owner === 'B' ? 'B' : currentUser,
                        } as any);
                        setShowExpenseForm(true);
                      }}
                      onEditExpense={(id) => triggerEditExpense(id)}
                      portalTarget={shellEl}
                    />
                  )}
                </>
              );
            })()}
          </div>
        )}
      </div>
    );
  };

  const triggerAddExpense = () => {
    setEditExpenseId(undefined);
    setPrefilledExpenseData(undefined);
    setShowExpenseForm(true);
  };

  // FAB Button Gestures: Click (context-appropriate form) vs. Long Press (Quick Actions Sheet)
  const handleFabClick = () => {
    triggerHaptic('light');
    if (selectedDetailBucketId !== null) {
      setEditExpenseId(undefined);
      setPrefilledExpenseData({ bucketId: selectedDetailBucketId } as any);
      setShowExpenseForm(true);
      return;
    }
    const currentScreen = activeSubScreen || activeTab;
    if (currentScreen === 'subscriptions') {
      setEditingRecId(null);
      setRecTitle('');
      setRecAmount('');
      setRecDueDate(new Date().toISOString().split('T')[0]);
      setRecPaidBy(currentUser);
      setRecSplitMethod('equal');
      setRecFrequency('monthly');
      setRecType('Subscription');
      setShowAddRecForm(true);
    } else if (currentScreen === 'savings') {
      setIsAddingSavingsGoal(true);
    } else if (currentScreen === 'budgets') {
      setIsAddingBudget(true);
    } else if (currentScreen === 'buckets') {
      setIsAddingBucket(true);
    } else if (currentScreen === 'timeline') {
      setIsAddingMilestone(true);
    } else if (currentScreen === 'categories') {
      setEditingCategoryId(null);
      setEditName('');
      setEditIcon('🏠');
      setEditColor('#10b981');
      setIsAddingCategory(true);
      setCategorySearchQuery('');
      setShowFullColorGrid(false);
    } else if (currentScreen === 'accounts') {
      setEditingAccountId(null);
      setAccName('');
      setAccType('debit');
      setAccOwner('A');
      setAccLimit('');
      setAccColor('#0a2d67');
      setAccIcon('🏦');
      setAccDefaultForPayer(null);
      setShowAccountForm(true);
    } else {
      triggerAddExpense();
    }
  };

  const startPress = (isTouch: boolean, clientX?: number, clientY?: number) => {
    if (longPressTimeoutRef.current) clearTimeout(longPressTimeoutRef.current);
    isLongPressRef.current = false;
    setIsFabPressed(true);
    if (isTouch && clientX !== undefined && clientY !== undefined) {
      touchStartPosRef.current = { x: clientX, y: clientY };
    }
    longPressTimeoutRef.current = setTimeout(() => {
      isLongPressRef.current = true;
      setIsFabPressed(false);
      setShowFabActionsSheet(true);
      triggerHaptic('medium');
    }, 500);
  };

  const endPress = () => {
    setIsFabPressed(false);
    if (longPressTimeoutRef.current) {
      clearTimeout(longPressTimeoutRef.current);
      longPressTimeoutRef.current = null;
    }
    if (!isLongPressRef.current) {
      handleFabClick();
    }
    isLongPressRef.current = false;
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    e.preventDefault();
    const touch = e.touches[0];
    startPress(true, touch.clientX, touch.clientY);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!touchStartPosRef.current) return;
    const touch = e.touches[0];
    const dx = touch.clientX - touchStartPosRef.current.x;
    const dy = touch.clientY - touchStartPosRef.current.y;
    if (Math.sqrt(dx * dx + dy * dy) > 10) {
      setIsFabPressed(false);
      if (longPressTimeoutRef.current) {
        clearTimeout(longPressTimeoutRef.current);
        longPressTimeoutRef.current = null;
      }
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    e.preventDefault();
    endPress();
  };

  const handleTouchCancel = () => {
    setIsFabPressed(false);
    if (longPressTimeoutRef.current) {
      clearTimeout(longPressTimeoutRef.current);
      longPressTimeoutRef.current = null;
    }
    isLongPressRef.current = false;
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    startPress(false);
  };

  const handleMouseUp = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    endPress();
  };

  const handleMouseLeave = () => {
    setIsFabPressed(false);
    if (longPressTimeoutRef.current) {
      clearTimeout(longPressTimeoutRef.current);
      longPressTimeoutRef.current = null;
    }
    isLongPressRef.current = false;
  };

  const triggerEditExpense = (id: string) => {
    setEditExpenseId(id);
    setShowExpenseForm(true);
  };

  const shouldShowFloatingHeaderAtTop = (): boolean => {
    return false;
  };
  const isHeaderVisible = scrollTop > 25 || shouldShowFloatingHeaderAtTop();

  const isAppLoading = authLoading || (session && !profile && !isLocalMode);
  if (isAppLoading) {
    if (document.getElementById('pwa-splash')) {
      return null;
    }
    return <ReactSplash />;
  }

  if (!session && !isLocalMode) {
    return (
      <AuthScreen
        signUp={signUp}
        signIn={signIn}
        signInWithGoogle={signInWithGoogle}
        setIsLocalMode={setIsLocalMode}
        loadDemoData={loadDemoData}
      />
    );
  }

  if (profile && profile.status === 'unlinked') {
    return (
      <LinkingScreen
        profile={profile}
        connectPartnerWithCode={connectPartnerWithCode}
        signOut={signOut}
        importLocalData={importLocalData}
        startSoloMode={startSoloMode}
      />
    );
  }

  return (
    <div 
      className="mobile-shell"
      onTouchStart={handleTouchStartEdge}
      onTouchMove={handleTouchMoveEdge}
      onTouchEnd={handleTouchEndEdge}
      onTouchCancel={handleTouchEndEdge}
    >
      {isAppLocked && (
        <div style={{
          position: 'absolute',
          inset: 0,
          background: 'var(--bg-card)',
          backdropFilter: 'blur(30px)',
          WebkitBackdropFilter: 'blur(30px)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 10000,
          padding: '2rem',
          textAlign: 'center',
          animation: 'fade-in 0.3s ease'
        }}>
          {/* Pulsing ring around fingerprint */}
          <div style={{
            position: 'relative',
            width: '100px',
            height: '100px',
            borderRadius: '50%',
            background: 'var(--bg-opacity-08)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: '1rem',
            border: '2px solid var(--primary-glow)'
          }}>
            {/* Animated Ring */}
            <div style={{
              position: 'absolute',
              inset: '-6px',
              borderRadius: '50%',
              border: '2px solid var(--primary)',
              opacity: 0.5,
              animation: 'pulse-ring 2s infinite ease-in-out'
            }} />
            <style>{`
              @keyframes pulse-ring {
                0% { transform: scale(0.95); opacity: 0.3; }
                50% { transform: scale(1.08); opacity: 0.8; }
                100% { transform: scale(0.95); opacity: 0.3; }
              }
            `}</style>
            <Fingerprint size={42} style={{ color: 'var(--primary)' }} />
          </div>

          <h2 style={{ fontSize: '1.45rem', fontWeight: 800, fontFamily: 'var(--font-title)', color: 'var(--text-primary)', margin: '0 0 0.4rem 0' }}>
            Honeyly
          </h2>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '0 0 2rem 0', maxWidth: '240px', lineHeight: 1.4, fontWeight: 500 }}>
            Biometric Lock is active. Confirm fingerprint to access your shared ledger.
          </p>

          <button
            type="button"
            className="btn btn-primary"
            onClick={handleWebAuthnUnlock}
            style={{
              padding: '0.75rem 2rem',
              borderRadius: 'var(--radius-full)',
              fontWeight: 700,
              fontSize: '0.85rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              boxShadow: 'var(--shadow-sm)'
            }}
          >
            <span>Unlock App</span>
          </button>
        </div>
      )}
       <ConfettiCelebration active={triggerCelebration} onComplete={() => setTriggerCelebration(false)} intensity="full" />
       <ConfettiCelebration active={triggerMiniCelebration} onComplete={() => setTriggerMiniCelebration(false)} intensity="mini" />
      {/* FLOATING HEADER SECTION (collapsible on scroll, always visible on sub-screens) */}
      <div
        className="floating-header"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 'calc(env(safe-area-inset-top, 0px) + 50px)',
          padding: 'calc(env(safe-area-inset-top, 0px) + 0.5rem) 1.25rem 0.5rem 1.25rem',
          borderBottom: 'var(--border-weight, 1px) solid var(--border-color)',
          background: 'var(--bg-nav)',
          backdropFilter: 'blur(10px)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          zIndex: 95,
          opacity: isHeaderVisible ? 1 : 0,
          transform: isHeaderVisible ? 'translateY(0)' : 'translateY(-10px)',
          pointerEvents: isHeaderVisible ? 'auto' : 'none',
          transition: 'opacity 0.25s cubic-bezier(0.16, 1, 0.3, 1), transform 0.25s cubic-bezier(0.16, 1, 0.3, 1)'
        }}
      >
        {/* Back Button */}
        {hasBackAction() ? (
          <button
            type="button"
            onClick={handleFloatingBackClick}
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
        ) : (
          <div style={{ width: '32px' }} />
        )}

        {/* Centered Page Title */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
          {activeTab === 'dashboard' && !activeSubScreen && (
            <HoneylyLogo size={22} />
          )}
          <span style={{ fontSize: '0.92rem', fontWeight: 700, fontFamily: 'var(--font-title)', color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>
            {getActiveTitle()}
          </span>
        </div>

        {/* Right Actions Container */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          {/* Notification Bell Button */}
          <button
            onClick={() => setShowNotificationsDrawer(true)}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '0.25rem',
              position: 'relative'
            }}
            aria-label="Open notifications"
          >
            <Bell size={20} />
            {unreadCount > 0 && (
              <span style={{
                position: 'absolute',
                top: '-2px',
                right: '-2px',
                background: 'var(--coral, #ef4444)',
                color: 'white',
                fontSize: '0.62rem',
                fontWeight: 700,
                borderRadius: '50%',
                minWidth: '15px',
                height: '15px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '0 2px',
                boxShadow: '0 0 0 2px var(--bg-nav)'
              }}>
                {unreadCount}
              </span>
            )}
          </button>

          {renderFloatingHeaderAction() || <div style={{ width: '20px' }} />}
        </div>
      </div>

      {/* iOS Edge-Swipe Back Gesture Pill Indicator */}
      {edgeSwipeX > 0 && (
        <div
          className="ios-edge-swipe-pill animate-fade-in"
          style={{
            position: 'absolute',
            left: `${Math.min(edgeSwipeX * 0.35 + 8, 48)}px`,
            top: '50%',
            transform: 'translateY(-50%)',
            zIndex: 99999,
            width: '40px',
            height: '40px',
            borderRadius: '50%',
            background: 'var(--accent)',
            color: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 4px 18px rgba(0,0,0,0.35)',
            opacity: Math.min(edgeSwipeX / 40, 1),
            pointerEvents: 'none',
            transition: 'opacity 0.1s ease'
          }}
        >
          <ArrowLeft size={20} />
        </div>
      )}

      {/* MAIN SCROLLABLE CONTENT */}
      <div 
        className="scroll-content" 
        onScroll={handleScroll}
        style={edgeSwipeX > 0 ? {
          transform: `translateX(${edgeSwipeX * 0.38}px)`,
          transition: 'none'
        } : undefined}
      >
        <Suspense fallback={null}>
        {showExpenseForm ? (
          <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <ExpenseForm
              expenseId={editExpenseId}
              prefilledData={prefilledExpenseData}
              triggerHaptic={triggerHaptic}
              onOpenIconPicker={(curr, color, cb, onReset) => handleOpenIconPicker(curr, color, cb, onReset, true)}
              onClose={() => {
                setShowExpenseForm(false);
                setPrefilledExpenseData(undefined);
              }}
            />
          </div>
        ) : isAddingBucket || editingBucketId !== null ? (
          <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', paddingTop: '0.4rem' }}>
            {/* Local Header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.85rem', marginBottom: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', minWidth: 0 }}>
                <button
                  type="button"
                  onClick={handleFloatingBackClick}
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
                    transition: 'background 0.2s',
                    flexShrink: 0
                  }}
                >
                  <ArrowLeft size={20} />
                </button>
                <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                  <h2 style={{ fontSize: '1.55rem', fontFamily: 'var(--font-title)', fontWeight: 800, letterSpacing: '-0.02em', margin: 0, color: 'var(--text-primary)' }}>
                    {editingBucketId ? `Edit ${UI_TERMINOLOGY.bucket}` : `New ${UI_TERMINOLOGY.bucket}`}
                  </h2>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0, marginTop: '0.1rem' }}>
                    {editingBucketId ? `Modify ${UI_TERMINOLOGY.bucket.toLowerCase()} details and split defaults` : `Create a new shared or personal ${UI_TERMINOLOGY.bucket.toLowerCase()}`}
                  </p>
                </div>
              </div>
              {editingBucketId && editingBucketId !== 'b-1' && (
                <button
                  type="button"
                  aria-label={`Archive ${UI_TERMINOLOGY.bucket.toLowerCase()}`}
                  title={`Archive ${UI_TERMINOLOGY.bucket}`}
                  onClick={async () => {
                    const confirm = await showConfirm(
                      `Archive ${UI_TERMINOLOGY.bucket}`,
                      `Are you sure you want to archive this ${UI_TERMINOLOGY.bucketLower}? All linked expenses will retain their category history but lose their ${UI_TERMINOLOGY.bucketLower} link.`,
                      'Archive',
                      'Cancel',
                      true
                    );
                    if (confirm) {
                      deleteBucket(editingBucketId);
                      setIsAddingBucket(false);
                      setEditingBucketId(null);
                      setSelectedDetailBucketId(null);
                    }
                  }}
                  style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '50%',
                    background: 'var(--semantic-negative-bg)',
                    border: '1px solid var(--semantic-negative-border)',
                    color: 'var(--semantic-negative)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    flexShrink: 0,
                    padding: 0,
                  }}
                >
                  <Archive size={16} />
                </button>
              )}
            </div>
            <BucketForm
              bucketId={editingBucketId || undefined}
              onClose={() => {
                setIsAddingBucket(false);
                setEditingBucketId(null);
                if (editingBucketId && !buckets.some(b => b.id === editingBucketId)) {
                  setSelectedDetailBucketId(null);
                }
              }}
              onOpenIconPicker={handleOpenIconPicker}
            />
          </div>
        ) : selectedDetailBucketId !== null ? (
          <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', paddingTop: '0.4rem' }}>
            {/* Local Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.85rem', marginBottom: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', minWidth: 0 }}>
                <button
                  type="button"
                  onClick={handleFloatingBackClick}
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
                    transition: 'background 0.2s',
                    flexShrink: 0
                  }}
                >
                  <ArrowLeft size={20} />
                </button>
                <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                  <h2 style={{ fontSize: '1.2rem', fontFamily: 'var(--font-title)', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
                    {`${UI_TERMINOLOGY.bucket} Details`}
                  </h2>
                  <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: 0, marginTop: '0.1rem' }}>
                    View transactions and contribution split details
                  </p>
                </div>
              </div>

              {/* Edit button in page header */}
              <button
                type="button"
                onClick={() => {
                  if (selectedDetailBucketId) {
                    setEditingBucketId(selectedDetailBucketId);
                    setSelectedDetailBucketId(null);
                  }
                }}
                className="bucket-edit-btn hover-scale"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: '0.4rem 0.8rem',
                  borderRadius: 'var(--radius-full)',
                  background: 'var(--bg-card)',
                  border: 'var(--border-weight, 1px) solid var(--border-color)',
                  color: 'var(--accent)',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  boxShadow: 'var(--shadow-sm)',
                  flexShrink: 0
                }}
              >
                <Edit2 size={13} />
                <span>Edit</span>
              </button>
            </div>
            <BucketDetailSheet
              bucketId={selectedDetailBucketId}
              onClose={() => setSelectedDetailBucketId(null)}
              onAddTransaction={(id) => {
                setEditExpenseId(undefined);
                setPrefilledExpenseData({ bucketId: id } as any);
                setShowExpenseForm(true);
              }}
              onEditExpense={(expenseId) => {
                setEditExpenseId(expenseId);
                setShowExpenseForm(true);
              }}
            />
          </div>
        ) : showSavingsDepositForm ? (
          /* DEDICATED SAVINGS GOAL DEPOSIT FORM (full screen layout) */
          <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', paddingTop: '0.4rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', marginBottom: '0.5rem' }}>
              <button
                type="button"
                onClick={() => setShowSavingsDepositForm(false)}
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
                  transition: 'background 0.2s',
                  flexShrink: 0
                }}
              >
                <ArrowLeft size={20} />
              </button>
              <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                <h2 style={{ fontSize: '1.2rem', fontFamily: 'var(--font-title)', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>Log Savings Goal Deposit</h2>
                <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: 0, marginTop: '0.1rem' }}>Contribute saved money to an active savings target</p>
              </div>
            </div>

            <form onSubmit={handleSavingsDepositSubmit} className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
              {/* Savings Goal Selection */}
              <div className="form-group">
                <label className="form-label" style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Savings Goal</label>
                {savingsGoals.length === 0 ? (
                  <div style={{ fontSize: '0.75rem', color: 'var(--coral)', fontWeight: 600, padding: '0.5rem 0' }}>
                    No active savings goals found. Create a savings target first!
                  </div>
                ) : (
                  <select
                    value={depositGoalId}
                    onChange={(e) => setDepositGoalId(e.target.value)}
                    required
                    style={{
                      width: '100%',
                      padding: '0.65rem 0.85rem',
                      borderRadius: 'var(--radius-md)',
                      background: 'var(--bg-card)',
                      border: 'var(--border-weight, 1px) solid var(--border-color)',
                      color: 'var(--text-primary)',
                      fontSize: '0.82rem',
                      fontWeight: 500,
                      outline: 'none',
                      marginTop: '0.25rem'
                    }}
                  >
                    <option value="" disabled>Select a savings goal...</option>
                    {savingsGoals.map(goal => (
                      <option key={goal.id} value={goal.id}>
                        {goal.type === 'personal' ? '👤 [Personal] ' : '👥 [Shared] '} {goal.name} ({cSign}{goal.currentAmount.toLocaleString()} / {cSign}{goal.targetAmount.toLocaleString()})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Deposit Amount Input */}
              <div className="form-group">
                <label className="form-label" style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600, marginBottom: '0.25rem', display: 'block' }}>Deposit Amount</label>
                <div style={{
                  background: 'var(--bg-card)',
                  border: 'var(--border-weight, 1px) solid var(--border-color)',
                  borderRadius: 'var(--radius-md)',
                  padding: '0.15rem 0.85rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem'
                }}>
                  <span style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--accent)' }}>{cSign}</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="0.00"
                    value={depositAmount}
                    onChange={(e) => handleNumberInputChange(e, setDepositAmount)}
                    style={{
                      flex: 1,
                      background: 'none',
                      border: 'none',
                      outline: 'none',
                      color: 'var(--text-primary)',
                      fontSize: '1.25rem',
                      fontWeight: 700,
                      padding: '0.65rem 0',
                      fontFamily: 'var(--font-sans)'
                    }}
                    required
                    disabled={savingsGoals.length === 0}
                  />
                  <PiggyBank size={20} style={{ color: 'var(--text-muted)', flexShrink: 0, opacity: 0.5 }} />
                </div>
              </div>

              {/* Contributor Selector (only if not a personal goal) */}
              {(() => {
                const targetGoal = savingsGoals.find(g => g.id === depositGoalId);
                const isPersonalGoal = targetGoal?.type === 'personal';
                if (isPersonalGoal) {
                  return (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', padding: '0.25rem 0' }}>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600 }}>Contributor:</span>
                      <span style={{ fontSize: '0.72rem', color: 'var(--accent)', fontWeight: 700 }}>
                        {currentUser === 'A' ? household.nameA : household.nameB} (Personal Goal)
                      </span>
                    </div>
                  );
                }
                return (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                    <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600, minWidth: '52px', flexShrink: 0 }}>
                      Saved by
                    </span>
                    <div style={{ display: 'flex', gap: '0.4rem', flex: 1 }}>
                      <button
                        type="button"
                        onClick={() => setDepositContributor('A')}
                        disabled={savingsGoals.length === 0}
                        style={{
                          ...appChipStyle(depositContributor === 'A', 'var(--primary)'),
                          flex: 1,
                          textAlign: 'center'
                        }}
                      >
                        {depositContributor === 'A' && <Check size={12} />}
                        <span>{household.nameA}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDepositContributor('B')}
                        disabled={savingsGoals.length === 0}
                        style={{
                          ...appChipStyle(depositContributor === 'B', 'var(--accent)'),
                          flex: 1,
                          textAlign: 'center'
                        }}
                      >
                        {depositContributor === 'B' && <Check size={12} />}
                        <span>{household.nameB}</span>
                      </button>
                    </div>
                  </div>
                );
              })()}

              {/* Date Input */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600, minWidth: '52px', flexShrink: 0 }}>
                  Date
                </span>
                <div style={{
                  position: 'relative',
                  flex: 1,
                  background: 'var(--bg-card)',
                  border: 'var(--border-weight, 1px) solid var(--border-color)',
                  borderRadius: 'var(--radius-md)',
                  padding: '0.4rem 0.75rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  cursor: 'pointer'
                }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-primary)' }}>
                    {depositDate}
                  </span>
                  <Calendar size={14} style={{ color: 'var(--text-muted)' }} />
                  <input
                    type="date"
                    value={depositDate}
                    onChange={(e) => setDepositDate(e.target.value)}
                    onClick={(e) => {
                      try {
                        e.currentTarget.showPicker();
                      } catch (err) {
                        console.error(err);
                      }
                    }}
                    required
                    disabled={savingsGoals.length === 0}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      opacity: 0,
                      cursor: 'pointer',
                      width: '100%',
                      height: '100%',
                      zIndex: 10
                    }}
                  />
                </div>
              </div>

              {/* Submit button */}
              <button
                type="submit"
                className="btn btn-primary"
                disabled={savingsGoals.length === 0}
                style={{
                  padding: '0.65rem',
                  borderRadius: 'var(--radius-full)',
                  fontWeight: 700,
                  marginTop: '0.5rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.35rem'
                }}
              >
                <Check size={14} />
                <span>Confirm Deposit</span>
              </button>
            </form>
          </div>
        ) : showAddRecForm ? (
          /* DEDICATED SUBSCRIPTION SETUP FORM (Fold style matching Add Transaction) */
          (() => {
            const selectedRecCategoryObj = categories.find(c => c.id === recCategory);
            const activeRecCats = categories.filter(c => !c.isArchived || c.id === recCategory);
            const recCatFreq = buildFrequencyMap(expenses, e => e.category);
            const { quickItems: quickRecCategories, hasMore: hasMoreRecCategories } = getQuickPickSlice(
              activeRecCats,
              recCategory,
              recCatFreq,
              4,
            );
            const recCatPickerItems: FoldPickerItem[] = sortByFrequency(
              activeRecCats,
              recCategory,
              recCatFreq,
            ).map(cat => ({
              id: cat.id,
              label: cat.name,
              icon: cat.icon,
              keywords: cat.name,
            }));

            const activeRecAccounts = accounts.filter(a => a.status !== 'archived');
            const filteredRecAccounts = activeRecAccounts.filter(a => isSolo || !a.owner || a.owner === 'joint' || a.owner === recPaidBy);
            const recAccountsPool = filteredRecAccounts.length > 0 ? filteredRecAccounts : activeRecAccounts;
            const recAccFreq = buildFrequencyMap(expenses, e => e.accountId);
            const { quickItems: quickRecAccounts, hasMore: hasMoreRecAccounts } = getQuickPickSlice(
              recAccountsPool,
              recAccountId,
              recAccFreq,
              4,
            );
            const recAccPickerItems: FoldPickerItem[] = sortByFrequency(
              recAccountsPool,
              recAccountId,
              recAccFreq,
            ).map(acc => {
              const ownerLabel = acc.owner === 'joint' ? 'Joint' : acc.owner === 'A' ? household.nameA : household.nameB;
              return {
                id: acc.id,
                label: acc.name,
                icon: acc.icon,
                subtitle: `${ownerLabel} · ${acc.type.toUpperCase()}`,
                keywords: `${acc.name} ${ownerLabel} ${acc.type}`,
              };
            });

            const formatRecDateLabel = (dateStr: string) => {
              if (!dateStr) return 'Select Due Date';
              const todayStr = getLocalDateString();
              if (dateStr === todayStr) return 'Today';
              const d = new Date(dateStr + 'T00:00:00');
              return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
            };

            return (
              <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                {/* Circular Back Header */}
                <div style={{ display: 'grid', gridTemplateColumns: '36px 1fr 36px', alignItems: 'center', gap: '0.6rem' }}>
                  <button
                    type="button"
                    onClick={handleCancelEditRecurring}
                    aria-label="Go back"
                    className="fold-circle-close-btn"
                  >
                    <ArrowLeft size={16} />
                  </button>
                  <h2 style={{ fontSize: '1.1rem', fontFamily: 'var(--font-title)', fontWeight: 800, margin: 0, textAlign: 'center', letterSpacing: '-0.02em', color: 'var(--text-primary)' }}>
                    {editingRecId ? 'Configure Recurring' : 'New Recurring'}
                  </h2>
                  <span style={{ width: '36px' }} />
                </div>

                <form onSubmit={handleSaveRecurring} className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>

                  {/* Hero Card: Category Squircle + Flush ₹ Amount + Category Trigger */}
                  <div style={{
                    background: 'var(--bg-card)',
                    borderRadius: '20px',
                    padding: '1.35rem 1.15rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '1rem',
                    border: '1px solid var(--border-color)',
                    boxShadow: 'var(--shadow-sm)',
                    position: 'relative',
                    overflow: 'hidden'
                  }}>
                    {(() => {
                      const displayRecIcon = resolveItemIcon({ icon: recIcon, title: recTitle }, selectedRecCategoryObj?.icon);
                      const isRecBrand = isBrandIconKey(displayRecIcon);
                      return (
                        <button
                          type="button"
                          onClick={() => handleOpenIconPicker(
                            displayRecIcon,
                            'var(--accent)',
                            (chosen) => setRecIcon(chosen),
                            recIcon ? () => setRecIcon(undefined) : undefined,
                            true
                          )}
                          className="fold-icon-squircle"
                          style={{
                            width: '52px',
                            height: '52px',
                            position: 'relative',
                            cursor: 'pointer',
                            padding: 0,
                            flexShrink: 0,
                            borderColor: recIcon ? 'var(--accent)' : undefined
                          }}
                          title={recIcon ? 'Custom icon (tap to change or reset)' : 'Tap to customize icon'}
                        >
                          <CategoryIcon icon={displayRecIcon} size={isRecBrand ? 26 : 24} color="var(--text-primary)" />
                          <span
                            style={{
                              position: 'absolute',
                              bottom: '-4px',
                              right: '-4px',
                              width: '18px',
                              height: '18px',
                              borderRadius: '50%',
                              background: recIcon ? 'var(--accent)' : 'var(--bg-card)',
                              border: '1px solid var(--border-color)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              color: recIcon ? '#ffffff' : 'var(--text-secondary)',
                            }}
                          >
                            <Smile size={10} />
                          </span>
                        </button>
                      );
                    })()}

                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', minWidth: 0 }}>
                      <div
                        onClick={() => recAmountInputRef.current?.focus()}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'baseline',
                          justifyContent: 'flex-end',
                          gap: '0.2rem',
                          maxWidth: '100%',
                          cursor: 'text'
                        }}
                      >
                        <span style={{
                          fontSize: '1.25rem',
                          fontWeight: 700,
                          color: 'var(--text-secondary)',
                          lineHeight: 1,
                          flexShrink: 0
                        }}>
                          {currency}
                        </span>
                        <div style={{ position: 'relative', display: 'inline-block', maxWidth: '100%' }}>
                          <span
                            aria-hidden="true"
                            style={{
                              display: 'inline-block',
                              visibility: 'hidden',
                              whiteSpace: 'pre',
                              fontSize: '2.25rem',
                              fontWeight: 800,
                              fontFamily: 'var(--font-sans)',
                              fontVariantNumeric: 'tabular-nums',
                              letterSpacing: '-0.03em',
                              lineHeight: 1.1,
                              padding: 0,
                              minWidth: '1ch'
                            }}
                          >
                            {recAmount || '0'}
                          </span>
                          <input
                            ref={recAmountInputRef}
                            type="text"
                            inputMode="decimal"
                            size={1}
                            className="hero-amount-input"
                            placeholder="0"
                            value={recAmount}
                            onChange={(e) => handleNumberInputChange(e, setRecAmount)}
                            style={{
                              position: 'absolute',
                              inset: 0,
                              fontSize: '2.25rem',
                              fontWeight: 800,
                              fontFamily: 'var(--font-sans)',
                              fontVariantNumeric: 'tabular-nums',
                              letterSpacing: '-0.03em',
                              color: 'var(--text-primary)',
                              background: 'none',
                              border: 'none',
                              outline: 'none',
                              textAlign: 'right',
                              width: '100%',
                              height: '100%',
                              minWidth: 0,
                              padding: 0,
                              margin: 0,
                              lineHeight: 1.1
                            }}
                            required
                            autoFocus
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setRecPickerMode('category')}
                        style={{
                          fontSize: '0.78rem',
                          color: 'var(--accent)',
                          fontWeight: 600,
                          marginTop: '0.2rem',
                          background: 'transparent',
                          border: 'none',
                          padding: 0,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.2rem',
                        }}
                      >
                        <span>{selectedRecCategoryObj?.name || 'Select category'}</span>
                        <ChevronDown size={12} />
                      </button>
                    </div>
                  </div>

                  {/* Core Schedule Card (Title, Category, Frequency, Type) */}
                  <div className="fold-inner-card" style={{ overflow: 'hidden' }}>
                    {/* Title Input Row */}
                    <div className="fold-form-row" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', paddingTop: '0.35rem', paddingBottom: '0.35rem' }}>
                      <input
                        type="text"
                        placeholder="Title (e.g. Spotify, WiFi)"
                        value={recTitle}
                        onChange={(e) => setRecTitle(e.target.value)}
                        style={{
                          flex: 1,
                          background: 'none',
                          border: 'none',
                          outline: 'none',
                          color: 'var(--text-primary)',
                          fontSize: '0.9rem',
                          fontWeight: 600,
                          padding: '0.55rem 0',
                          fontFamily: 'var(--font-sans)'
                        }}
                        required
                      />
                      <Type size={16} style={{ color: 'var(--text-muted)', flexShrink: 0, opacity: 0.6 }} />
                    </div>

                    {/* Category Quick-Pick + All Picker Row */}
                    <div className="fold-form-row" style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600, minWidth: '58px', flexShrink: 0 }}>
                        Category
                      </span>
                      <div className="no-scrollbar" style={{
                        display: 'flex',
                        gap: '0.4rem',
                        overflowX: 'auto',
                        paddingBottom: '0.1rem',
                        scrollbarWidth: 'none',
                        WebkitOverflowScrolling: 'touch',
                        flex: 1
                      }}>
                        {quickRecCategories.map(cat => {
                          const isSelected = recCategory === cat.id;
                          return (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => setRecCategory(cat.id)}
                              style={appChipStyle(isSelected)}
                            >
                              {isSelected && <Check size={12} />}
                              <CategoryIcon icon={cat.icon} size={14} />
                              <span>{cat.name}</span>
                            </button>
                          );
                        })}
                        {hasMoreRecCategories && (
                          <button
                            type="button"
                            onClick={() => setRecPickerMode('category')}
                            style={{
                              flexShrink: 0,
                              padding: '0.38rem 0.7rem',
                              borderRadius: '20px',
                              border: '1px solid var(--border-color)',
                              background: 'var(--bg-well)',
                              color: 'var(--text-primary)',
                              fontSize: '0.73rem',
                              fontWeight: 600,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.22rem',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            <span>All</span>
                            <ChevronDown size={12} />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Frequency Row */}
                    <div className="fold-form-row" style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600, minWidth: '58px', flexShrink: 0 }}>
                        Freq
                      </span>
                      <div className="no-scrollbar" style={{
                        display: 'flex',
                        gap: '0.4rem',
                        overflowX: 'auto',
                        paddingBottom: '0.1rem',
                        scrollbarWidth: 'none',
                        WebkitOverflowScrolling: 'touch',
                        flex: 1
                      }}>
                        {([
                          { id: 'daily', label: 'Daily' },
                          { id: 'weekly', label: 'Weekly' },
                          { id: 'biweekly', label: 'Biweekly' },
                          { id: 'monthly', label: 'Monthly' },
                          { id: 'quarterly', label: 'Quarterly' },
                          { id: 'yearly', label: 'Yearly' }
                        ] as const).slice().sort((x, y) => (recFrequency === x.id ? -1 : recFrequency === y.id ? 1 : 0)).map(f => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setRecFrequency(f.id)}
                            style={appChipStyle(recFrequency === f.id)}
                          >
                            {recFrequency === f.id && <Check size={12} />}
                            <span>{f.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Type Row */}
                    <div className="fold-form-row" style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600, minWidth: '58px', flexShrink: 0 }}>
                        Type
                      </span>
                      <div style={{ display: 'flex', gap: '0.4rem', flex: 1 }}>
                        {([
                          { id: 'Subscription', label: 'Subscription' },
                          { id: 'Recurring', label: 'Bill' }
                        ] as const).slice().sort((x, y) => (recType === x.id ? -1 : recType === y.id ? 1 : 0)).map(t => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setRecType(t.id)}
                            style={{ ...appChipStyle(recType === t.id), flex: 1 }}
                          >
                            {recType === t.id && <Check size={12} />}
                            {t.id === 'Subscription' ? <RefreshCw size={12} /> : <Receipt size={12} />}
                            <span>{t.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Billing, Payment & Labels Card */}
                  <div className="fold-inner-card" style={{ overflow: 'hidden' }}>
                    {/* Due Date Row */}
                    <div
                      className="fold-form-row"
                      onClick={async () => {
                        const selected = await showDatePicker(recDueDate, 'Due Date', 'Choose next billing date');
                        if (selected) setRecDueDate(selected);
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600, minWidth: '58px', flexShrink: 0 }}>
                          Due Date
                        </span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                          <Calendar size={16} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                          <span style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                            {formatRecDateLabel(recDueDate)}
                          </span>
                        </div>
                      </div>
                      <span className="tabular" style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                        {recDueDate ? new Date(recDueDate + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : ''}
                      </span>
                    </div>

                    {/* Paid By Row */}
                    {!isSolo && (
                      <div className="fold-form-row" style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600, minWidth: '58px', flexShrink: 0 }}>
                          Paid by
                        </span>
                        <div style={{ display: 'flex', gap: '0.4rem', flex: 1 }}>
                          {([
                            { id: 'A', label: household.nameA },
                            { id: 'B', label: household.nameB }
                          ] as const).slice().sort((x, y) => (recPaidBy === x.id ? -1 : recPaidBy === y.id ? 1 : 0)).map(p => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => setRecPaidBy(p.id)}
                              style={{ ...appChipStyle(recPaidBy === p.id), flex: 1 }}
                            >
                              {recPaidBy === p.id && <Check size={12} />}
                              <span>{p.label}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Account Row */}
                    <div className="fold-form-row" style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600, minWidth: '58px', flexShrink: 0 }}>
                        Account
                      </span>
                      {accounts.length === 0 ? (
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontStyle: 'italic', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          <span>No accounts created yet.</span>
                          <button
                            type="button"
                            onClick={() => {
                              setShowAddRecForm(false);
                              setActiveSubScreen('accounts');
                            }}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: 'var(--accent)',
                              fontSize: '0.72rem',
                              fontWeight: 600,
                              textDecoration: 'underline',
                              cursor: 'pointer',
                              padding: 0
                            }}
                          >
                            + Add Account
                          </button>
                        </div>
                      ) : (
                        <div className="no-scrollbar" style={{ display: 'flex', gap: '0.4rem', overflowX: 'auto', flex: 1, paddingBottom: '0.1rem', scrollbarWidth: 'none' }}>
                          {quickRecAccounts.map(acc => {
                            const isSelected = recAccountId === acc.id;
                            return (
                              <button
                                key={acc.id}
                                type="button"
                                onClick={() => setRecAccountId(isSelected ? '' : acc.id)}
                                style={appChipStyle(isSelected)}
                              >
                                {isSelected && <Check size={12} />}
                                <CategoryIcon icon={acc.icon} size={14} />
                                <span>{acc.name}</span>
                              </button>
                            );
                          })}
                          {hasMoreRecAccounts && (
                            <button
                              type="button"
                              onClick={() => setRecPickerMode('account')}
                              style={{
                                flexShrink: 0,
                                padding: '0.38rem 0.7rem',
                                borderRadius: '20px',
                                border: '1px solid var(--border-color)',
                                background: 'var(--bg-well)',
                                color: 'var(--text-primary)',
                                fontSize: '0.73rem',
                                fontWeight: 600,
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.22rem',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              <span>All</span>
                              <ChevronDown size={12} />
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Split Method Row */}
                    {!isSolo && (
                      <div className="fold-form-row" style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600, minWidth: '58px', flexShrink: 0 }}>
                          Split
                        </span>
                        <div className="no-scrollbar" style={{
                          display: 'flex',
                          gap: '0.4rem',
                          overflowX: 'auto',
                          paddingBottom: '0.1rem',
                          scrollbarWidth: 'none',
                          WebkitOverflowScrolling: 'touch',
                          flex: 1
                        }}>
                          {([
                            { id: 'equal', label: '50/50', disabled: false },
                            { id: 'income', label: 'Income Share', disabled: household.incomeA === 0 || household.incomeB === 0 },
                            { id: 'percentage', label: 'No Split (100% Payer)', disabled: false }
                          ] as const).slice().sort((x, y) => (recSplitMethod === x.id ? -1 : recSplitMethod === y.id ? 1 : 0)).map(s => (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => setRecSplitMethod(s.id)}
                              disabled={s.disabled}
                              style={{
                                ...appChipStyle(recSplitMethod === s.id),
                                flexShrink: 0,
                                opacity: s.disabled ? 0.4 : 1
                              }}
                            >
                              {recSplitMethod === s.id && <Check size={12} />}
                              {s.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Labels Input Row */}
                    <div className="fold-form-row" style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <input
                          type="text"
                          value={recTagInput}
                          onChange={(e) => setRecTagInput(e.target.value)}
                          onKeyDown={handleRecTagInputKeyDown}
                          placeholder="Add labels (press Enter, Space or Comma)"
                          style={{
                            flex: 1,
                            background: 'none',
                            border: 'none',
                            outline: 'none',
                            color: 'var(--text-primary)',
                            fontSize: '0.86rem',
                            fontWeight: 500,
                            padding: '0.2rem 0',
                            fontFamily: 'var(--font-sans)'
                          }}
                        />
                        <Tag size={16} style={{ color: 'var(--text-muted)', flexShrink: 0, opacity: 0.55 }} />
                      </div>

                      {/* Selected Tags Pills */}
                      {recTags.length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                          {recTags.map((tag) => (
                            <span
                              key={tag}
                              className="tag-pill"
                              style={{
                                background: 'var(--accent-light)',
                                color: 'var(--accent)',
                                fontSize: '0.7rem',
                                fontWeight: 700,
                                padding: '4px 10px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.28rem',
                                cursor: 'pointer',
                                border: '1px solid var(--accent-border)'
                              }}
                              onClick={() => handleRemoveRecTag(tag)}
                            >
                              #{tag}
                              <X size={11} style={{ color: 'var(--accent)' }} />
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Tag Suggestions */}
                      {suggestedRecTags.length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', paddingTop: '0.2rem' }}>
                          <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', alignSelf: 'center', marginRight: '0.15rem' }}>Recent:</span>
                          {suggestedRecTags.map((tag) => (
                            <span
                              key={tag}
                              className="fold-tag-pill"
                              style={{
                                fontSize: '0.68rem',
                                padding: '3px 8px',
                                cursor: 'pointer',
                              }}
                              onClick={() => handleAddRecTag(tag)}
                            >
                              +{tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Full Searchable Category / Account FoldPickerSheet */}
                  <FoldPickerSheet
                    isOpen={recPickerMode !== null}
                    onClose={() => setRecPickerMode(null)}
                    mode={recPickerMode === 'category' ? 'grid' : 'list'}
                    title={recPickerMode === 'category' ? 'Select Category' : 'Select Account'}
                    searchPlaceholder={recPickerMode === 'category' ? 'Search categories...' : 'Search accounts...'}
                    items={recPickerMode === 'category' ? recCatPickerItems : recAccPickerItems}
                    selectedId={recPickerMode === 'category' ? recCategory : recAccountId}
                    allowClear={recPickerMode === 'account'}
                    clearLabel="No account"
                    onSelect={(id) => {
                      if (recPickerMode === 'category') {
                        setRecCategory(id);
                      } else if (recPickerMode === 'account') {
                        setRecAccountId(id);
                      }
                    }}
                  />

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginTop: '0.75rem' }}>
                    <button
                      type="submit"
                      className="btn btn-primary"
                      style={{
                        width: '100%',
                        padding: '0.78rem',
                        borderRadius: 'var(--radius-full)',
                        background: 'var(--fold-navy-btn)',
                        border: 'none',
                        color: 'var(--fold-navy-btn-text)',
                        fontSize: '0.88rem',
                        fontWeight: 700,
                        boxShadow: 'var(--shadow-sm)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.35rem'
                      }}
                    >
                      <Check size={14} />
                      <span>{editingRecId ? 'Save Changes' : 'Save Recurring'}</span>
                    </button>

                    <div style={{ display: 'grid', gridTemplateColumns: editingRecId ? '1fr 1fr' : '1fr', gap: '0.65rem' }}>
                      <button
                        type="button"
                        onClick={handleCancelEditRecurring}
                        className="btn btn-secondary"
                        style={{
                          padding: '0.75rem',
                          borderRadius: 'var(--radius-full)',
                          fontSize: '0.84rem',
                          fontWeight: 600,
                          width: '100%',
                          background: 'var(--bg-well)',
                          border: '1px solid var(--border-color)',
                          color: 'var(--text-secondary)'
                        }}
                      >
                        Cancel
                      </button>
                      {editingRecId && (
                        <button
                          type="button"
                          onClick={async () => {
                            const confirm = await showConfirm(
                              'Archive Recurring Item',
                              `Are you sure you want to archive "${recTitle || 'this item'}"? It will no longer generate upcoming bills, but past transactions will be preserved.`,
                              'Archive',
                              'Cancel',
                              true
                            );
                            if (confirm) {
                              await deleteRecurringExpense(editingRecId);
                              handleCancelEditRecurring();
                              await showAlert('Item Archived', 'Recurring item archived successfully.');
                            }
                          }}
                          className="btn btn-secondary"
                          style={{
                            padding: '0.75rem',
                            borderRadius: 'var(--radius-full)',
                            fontFamily: 'var(--font-sans)',
                            fontSize: '0.82rem',
                            fontWeight: 700,
                            width: '100%',
                            color: 'var(--coral)',
                            border: 'var(--border-weight, 1px) solid var(--semantic-negative-border)',
                            background: 'var(--semantic-negative-bg)'
                          }}
                        >
                          Archive
                        </button>
                      )}
                    </div>
                  </div>
                </form>
              </div>
            );
          })()
        ) : showSettings ? (
          /* SETTINGS PANEL (full screen menu-driven layout) */
          <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {/* Header: Back arrow & Title */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: 'var(--border-weight, 1px) solid var(--border-color)', paddingBottom: '0.75rem' }}>
              <button
                type="button"
                onClick={handleFloatingBackClick}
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
                  transition: 'background 0.2s'
                }}
              >
                <ArrowLeft size={20} />
              </button>
              <h3 style={{ fontSize: '1.15rem', fontFamily: 'var(--font-title)', fontWeight: 700, margin: 0, textAlign: 'center', flex: 1 }}>
                {settingsSubScreen === 'general' && 'General Settings'}
                {settingsSubScreen === 'theme' && 'Theme & Style'}
                {settingsSubScreen === 'transactions' && 'Transactions'}
                {settingsSubScreen === 'localization' && 'Localization'}
                {settingsSubScreen === 'exchangeRates' && 'Exchange Rates'}
                {settingsSubScreen === 'importExport' && 'Import & Export'}
                {settingsSubScreen === 'notifications' && 'Notifications'}
                {settingsSubScreen === null && 'Settings'}
              </h3>
              {settingsSubScreen === 'exchangeRates' ? (
                <button
                  type="button"
                  onClick={async () => { await showAlert('Exchange Rates', 'Set custom conversion factors or sync real-time rates relative to your primary currency.'); }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-primary)',
                    cursor: 'pointer',
                    padding: '0.25rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <Info size={20} />
                </button>
              ) : (
                <div style={{ width: '28px' }} />
              )}
            </div>

            {(() => {
              const renderPillSelect = <T extends string | number>(
                value: T,
                onChange: (val: T) => void,
                options: { value: T; label: string }[]
              ) => {
                return (
                  <div style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    background: 'var(--bg-well)',
                    color: 'var(--text-primary)',
                    padding: '0.34rem 0.78rem',
                    borderRadius: 'var(--radius-full)',
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    position: 'relative',
                    border: '1px solid var(--border-color)',
                    flexShrink: 0
                  }}>
                    <select
                      value={value}
                      onChange={(e) => {
                        const val = typeof value === 'number' ? parseInt(e.target.value, 10) : e.target.value;
                        onChange(val as T);
                      }}
                      style={{ position: 'absolute', inset: 0, opacity: 0, width: '100%', height: '100%', cursor: 'pointer' }}
                    >
                      {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                    <span>{options.find(o => o.value === value)?.label || value}</span>
                    <ChevronDown size={12} style={{ color: 'var(--text-secondary)', opacity: 0.8 }} />
                  </div>
                );
              };

              const renderSettingsRow = (
                icon: React.ReactNode,
                label: string,
                control: React.ReactNode,
                onClick?: () => void,
                description?: string
              ) => {
                return (
                  <div
                    onClick={onClick}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.75rem',
                      padding: '0.8rem 0.95rem',
                      cursor: onClick ? 'pointer' : 'default',
                      transition: 'background 0.15s ease',
                    }}
                    className={onClick ? "settings-hover-row" : undefined}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0, flex: 1 }}>
                      <div className="fold-icon-squircle" style={{ width: '34px', height: '34px', flexShrink: 0 }}>
                        {icon}
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.1rem', minWidth: 0 }}>
                        <span style={{ fontSize: '0.86rem', color: 'var(--text-primary)', fontWeight: 700, lineHeight: 1.25 }}>{label}</span>
                        {description && <span style={{ fontSize: '0.71rem', color: 'var(--text-muted)', lineHeight: 1.35 }}>{description}</span>}
                      </div>
                    </div>
                    <div style={{ flexShrink: 0, display: 'flex', alignItems: 'center' }}>
                      {control}
                    </div>
                  </div>
                );
              };

              const renderSettingsSection = (title: string, rows: React.ReactNode[]) => {
                const validRows = rows.filter(Boolean);
                if (validRows.length === 0) return null;
                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', marginBottom: '1.15rem' }}>
                    <h4 style={{
                      color: 'var(--text-secondary)',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      letterSpacing: '0.05em',
                      textTransform: 'uppercase',
                      margin: 0,
                      paddingLeft: '0.2rem'
                    }}>
                      {title}
                    </h4>
                    <div className="fold-inner-card" style={{ overflow: 'hidden' }}>
                      {validRows.map((row, idx) => (
                        <div
                          key={idx}
                          style={{
                            borderTop: idx > 0 ? '1px solid var(--fold-divider)' : 'none',
                          }}
                        >
                          {row}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              };

              const renderToggle = (checked: boolean, onToggle: () => void) => {
                return (
                  <button
                    type="button"
                    onClick={onToggle}
                    aria-pressed={checked}
                    style={{
                      width: '44px',
                      height: '24px',
                      borderRadius: '9999px',
                      background: checked ? 'var(--fold-navy-btn)' : 'var(--bg-well)',
                      border: `1px solid ${checked ? 'transparent' : 'var(--border-color)'}`,
                      cursor: 'pointer',
                      position: 'relative',
                      transition: 'background 0.2s ease, border-color 0.2s ease',
                      padding: 0,
                      flexShrink: 0
                    }}
                  >
                    <div style={{
                      width: '18px',
                      height: '18px',
                      borderRadius: '50%',
                      background: '#ffffff',
                      position: 'absolute',
                      top: '2px',
                      left: checked ? '22px' : '2px',
                      transition: 'left 0.2s cubic-bezier(0.32, 0.72, 0, 1)',
                      boxShadow: '0 1px 3px rgba(10, 45, 103, 0.22)'
                    }} />
                  </button>
                );
              };

              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                  <style>{`
                    .settings-hover-row {
                      transition: background 0.15s ease;
                    }
                    .settings-hover-row:hover {
                      background: var(--bg-well) !important;
                    }
                  `}</style>

                  {settingsSubScreen === null ? (
                    /* MAIN MENU LIST */
                    renderSettingsSection("Preferences & Options", [
                      renderSettingsRow(
                        <Settings size={18} style={{ color: 'var(--primary)' }} />,
                        "General Settings",
                        <ChevronRight size={18} style={{ color: 'var(--text-secondary)' }} />,
                        () => setSettingsSubScreen('general'),
                        "Biometric lock, haptic feedback, data reset options"
                      ),
                      renderSettingsRow(
                        <Palette size={18} style={{ color: 'var(--primary)' }} />,
                        "Theme & Style",
                        <ChevronRight size={18} style={{ color: 'var(--text-secondary)' }} />,
                        () => setSettingsSubScreen('theme'),
                        "Light/dark mode and bottom navigation"
                      ),
                      renderSettingsRow(
                        <Receipt size={18} style={{ color: 'var(--primary)' }} />,
                        "Transactions",
                        <ChevronRight size={18} style={{ color: 'var(--text-secondary)' }} />,
                        () => setSettingsSubScreen('transactions'),
                        isSolo ? "Tag auto-suggest, quick actions, analytics" : "Default splits, default payer, quick actions, analytics"
                      ),
                      renderSettingsRow(
                        <Globe size={18} style={{ color: 'var(--primary)' }} />,
                        "Localization & Formatting",
                        <ChevronRight size={18} style={{ color: 'var(--text-secondary)' }} />,
                        () => setSettingsSubScreen('localization'),
                        "Currency symbol, date formats, app language"
                      ),
                      !isLocalMode && renderSettingsRow(
                        <Bell size={18} style={{ color: 'var(--primary)' }} />,
                        "Notifications & Push",
                        <ChevronRight size={18} style={{ color: 'var(--text-secondary)' }} />,
                        () => setSettingsSubScreen('notifications'),
                        "Push notifications setup and preferences"
                      ),
                      renderSettingsRow(
                        <Database size={18} style={{ color: 'var(--primary)' }} />,
                        "Import & Export Data",
                        <ChevronRight size={18} style={{ color: 'var(--text-secondary)' }} />,
                        () => setSettingsSubScreen('importExport'),
                        "Download CSV, backup/restore full household state"
                      ),
                      isLocalMode ? renderSettingsRow(
                        <Share2 size={18} style={{ color: 'var(--primary)' }} />,
                        "Upgrade to Cloud Sync Mode",
                        <ChevronRight size={18} style={{ color: 'var(--text-secondary)' }} />,
                        async () => {
                          const proceed = await showConfirm(
                            'Upgrade to Cloud Sync',
                            'This will switch you to Cloud Mode and redirect you to the login screen. You can log in or create an account to start pairing databases. Continue?',
                            'Upgrade',
                            'Cancel'
                          );
                          if (proceed) {
                            setIsLocalMode(false);
                            setShowSettings(false);
                          }
                        },
                        "Enable real-time pairing with a partner's device"
                      ) : renderSettingsRow(
                        <Lock size={18} style={{ color: 'var(--coral)' }} />,
                        "Switch to Device-Only Offline Mode",
                        <ChevronRight size={18} style={{ color: 'var(--text-secondary)' }} />,
                        async () => {
                          const proceed = await showConfirm(
                            'Switch to Offline Mode',
                            'WARNING: Switching to Device-Only Offline Mode will sign you out and disconnect cloud sync. Your data will remain stored in local storage on this device, but will no longer sync with your partner. Continue?',
                            'Switch Offline',
                            'Cancel',
                            true
                          );
                          if (proceed) {
                            clearAllLocalData();
                            setIsLocalMode(true);
                            setShowSettings(false);
                            signOut();
                          }
                        },
                        "Disconnect from cloud sync and go 100% offline & private"
                      )
                    ])
                  ) : (
                    /* SUBSCREENS */
                    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                      {settingsSubScreen === 'general' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                          {renderSettingsSection("Security & Maintenance", [
                            renderSettingsRow(
                              <Lock size={18} style={{ color: 'var(--primary)' }} />,
                              "Biometric Lock",
                              renderToggle(biometricLock, handleToggleBiometricLock),
                              undefined,
                              "Require FaceID / Fingerprint on startup"
                            ),
                            renderSettingsRow(
                              <Activity size={18} style={{ color: 'var(--primary)' }} />,
                              "Haptic Feedback",
                              renderToggle(hapticFeedback, () => {
                                const next = !hapticFeedback;
                                setHapticFeedback(next);
                                if (next) triggerNativeHaptic('medium', true);
                              }),
                              undefined,
                              "Vibrate on button taps & sliders"
                            ),
                            !isLocalMode && renderSettingsRow(
                              <RefreshCw size={18} style={{ color: 'var(--accent)' }} />,
                              "Deduplicate Cloud Data",
                              <ChevronRight size={18} style={{ color: 'var(--text-secondary)' }} />,
                              async () => {
                                const proceed = await showConfirm(
                                  'Deduplicate Cloud Data',
                                  'This will scan your shared cloud database and safely purge duplicate transactions, milestones, and notifications that were created accidentally. Continue?',
                                  'Deduplicate',
                                  'Cancel'
                                );
                                if (proceed) {
                                  try {
                                    const cleanedCount = await deduplicateCloudData();
                                    await showAlert('Clean Up Complete', `Successfully cleaned up ${cleanedCount} duplicate items from your cloud database!`);
                                  } catch (err: any) {
                                    await showAlert('Clean Up Failed', err.message || 'An error occurred during deduplication.');
                                  }
                                }
                              },
                              "Safely scan and remove any duplicate transactions or notifications in your cloud sync ledger"
                            )
                          ].filter(Boolean) as React.ReactNode[])}

                          {renderSettingsSection("Dangerous Actions", [
                            renderSettingsRow(
                              <Trash2 size={18} style={{ color: 'var(--coral)' }} />,
                              isDemoMode ? "Reset Demo Data" : "Delete Data & Reset App",
                              <ChevronRight size={18} style={{ color: 'var(--text-secondary)' }} />,
                              async () => {
                                if (isDemoMode) {
                                  const proceed = await showConfirm(
                                    'Reset Demo Data',
                                    'Restore all demo records & budgets to their initial state?',
                                    'Reset Demo',
                                    'Cancel'
                                  );
                                  if (proceed) {
                                    loadDemoData();
                                    setShowSettings(false);
                                    setActiveTab('dashboard');
                                    setActiveSubScreen(null);
                                    await showAlert('Demo Reset', 'Demo data has been reset to its initial state.');
                                  }
                                } else {
                                  const proceed = await showConfirm(
                                    'Reset Application',
                                    'WARNING: This will permanently delete all transactions, budgets, custom spaces, recurring obligations, and settings, reverting the application to default configurations. This action cannot be undone. Continue?',
                                    'Delete Everything',
                                    'Cancel',
                                    true
                                  );
                                  if (proceed) {
                                    clearAllLocalData();
                                    setNameA('');
                                    setNameB('');
                                    setIncomeA('0');
                                    setIncomeB('0');
                                    setMode('fully-shared');
                                    setCurrency('$');
                                    setDateFormat('MM/DD/YYYY');
                                    setShowSettings(false);
                                    setActiveTab('dashboard');
                                    setActiveSubScreen(null);
                                    await showAlert('Application Reset', 'All application data has been deleted and configurations reset to defaults.');
                                  }
                                }
                              },
                              isDemoMode ? "Restore all demo records & budgets to their initial state" : "Permanently delete all transactions, budgets, and configurations to start fresh"
                            )
                          ])}
                        </div>
                      )}

                      {settingsSubScreen === 'theme' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                          {renderSettingsSection("Appearance", [
                            renderSettingsRow(
                              <Moon size={18} style={{ color: 'var(--primary)' }} />,
                              "Theme Mode",
                              renderPillSelect(themeMode, setThemeMode, [
                                { value: 'system', label: 'System Default' },
                                { value: 'light', label: 'Light Mode' },
                                { value: 'dark', label: 'Dark Mode' }
                              ]),
                              undefined,
                              "Switch between Light Mode, Dark Mode, or device default"
                            )
                          ])}

                          {renderSettingsSection("Navigation", [
                            renderSettingsRow(
                              <Bookmark size={18} style={{ color: 'var(--primary)' }} />,
                              "Customize Bottom Bar",
                              <ChevronRight size={18} style={{ color: 'var(--text-secondary)' }} />,
                              () => {
                                setTempPinnedTabs(pinnedTabs);
                                setShowSettingsCustomizer(true);
                              },
                              `${pinnedTabs.length} tabs pinned to bottom navigation`
                            )
                          ])}
                        </div>
                      )}

                      {settingsSubScreen === 'transactions' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                          {!isSolo && renderSettingsSection("Defaults", [
                            renderSettingsRow(
                              <Split size={18} style={{ color: 'var(--primary)' }} />,
                              "Default Split Method",
                              renderPillSelect(defaultSplitMethod, setDefaultSplitMethod, [
                                { value: 'equal', label: 'Equal 50/50' },
                                { value: 'income', label: 'Income Proportional' },
                                { value: 'percentage', label: 'Custom %' },
                                { value: 'exact', label: 'Exact Split' }
                              ])
                            ),
                            renderSettingsRow(
                              <User size={18} style={{ color: 'var(--primary)' }} />,
                              "Default Paid By",
                              renderPillSelect(defaultPayer, setDefaultPayer, [
                                { value: 'A', label: household.nameA || 'Partner A' },
                                { value: 'B', label: household.nameB || 'Partner B' },
                                { value: 'last', label: 'Last Used Payer' }
                              ])
                            )
                          ])}

                          {renderSettingsSection("Preferences", [
                            renderSettingsRow(
                              <Tag size={18} style={{ color: 'var(--primary)' }} />,
                              "Auto-suggest Tags",
                              renderToggle(autoSuggestTags, () => setAutoSuggestTags(!autoSuggestTags)),
                              undefined,
                              "Show labels history inside forms"
                            )
                          ])}

                          {renderSettingsSection("Analytics", [
                            renderSettingsRow(
                              <Activity size={18} style={{ color: 'var(--primary)' }} />,
                              "Reports & Analytics",
                              <ChevronRight size={18} style={{ color: 'var(--text-secondary)' }} />,
                              () => {
                                setShowSettings(false);
                                setShowReportsSheet(true);
                              },
                              "View historical category statistics and monthly cashflow reports"
                            )
                          ])}
                        </div>
                      )}

                      {settingsSubScreen === 'localization' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                          {renderSettingsSection("Currency", [
                            renderSettingsRow(
                              <Wallet size={18} style={{ color: 'var(--primary)' }} />,
                              "Exchange Rates",
                              <ChevronRight size={18} style={{ color: 'var(--text-secondary)' }} />,
                              () => setSettingsSubScreen('exchangeRates')
                            ),
                            renderSettingsRow(
                              <Bookmark size={18} style={{ color: 'var(--primary)' }} />,
                              "Primary Currency",
                              <div style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.35rem',
                                background: 'var(--bg-opacity-04)',
                                color: 'var(--text-primary)',
                                padding: '0.35rem 0.85rem',
                                borderRadius: 'var(--radius-full)',
                                fontSize: '0.78rem',
                                fontWeight: 600,
                                position: 'relative',
                                border: 'var(--border-weight, 1px) solid var(--border-color)'
                              }}>
                                <select
                                  value={household.primaryCurrencyCode || 'INR'}
                                  onChange={(e) => {
                                    const match = AVAILABLE_CURRENCIES.find(c => c.code === e.target.value);
                                    if (match) {
                                      setCurrency(match.symbol);
                                      updateHousehold({
                                        currency: match.symbol,
                                        primaryCurrencyCode: match.code
                                      });
                                      fetchAndApplyExchangeRates(match.code);
                                    }
                                  }}
                                  style={{ position: 'absolute', inset: 0, opacity: 0, width: '100%', height: '100%', cursor: 'pointer' }}
                                >
                                  {AVAILABLE_CURRENCIES.map(c => <option key={c.code} value={c.code}>{c.label}</option>)}
                                </select>
                                <span>{household.primaryCurrencyCode || 'INR'}</span>
                                <ChevronRight size={12} style={{ color: 'var(--text-secondary)', marginLeft: '0.15rem' }} />
                              </div>
                            )
                          ])}

                          {renderSettingsSection("Calendar Format", [
                            renderSettingsRow(
                              <Calendar size={18} style={{ color: 'var(--primary)' }} />,
                              "Date Format",
                              renderPillSelect(dateFormat, setDateFormat, [
                                { value: 'MM/DD/YYYY', label: 'Today, June 20' },
                                { value: 'DD/MM/YYYY', label: '20 June, 2026' },
                                { value: 'YYYY-MM-DD', label: '2026-06-20' }
                              ])
                            ),
                            renderSettingsRow(
                              <CalendarDays size={18} style={{ color: 'var(--primary)' }} />,
                              "First Weekday",
                              renderPillSelect(firstWeekday, setFirstWeekday, [
                                { value: 'Default', label: 'Default' },
                                { value: 'Sunday', label: 'Sunday' },
                                { value: 'Monday', label: 'Monday' }
                              ])
                            )
                          ])}

                          {renderSettingsSection("Number Format", [
                            renderSettingsRow(
                              <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 'bold', fontSize: '0.85rem', color: 'var(--primary)', width: '24px', display: 'flex', justifyContent: 'center' }}>1X</span>,
                              "Number Format",
                              renderPillSelect(numberFormatStyle, setNumberFormatStyle, [
                                { value: 'Prefix', label: `${cSign}1,234.56` },
                                { value: 'Suffix', label: `1,234.56 ${cSign}` }
                              ])
                            ),
                            renderSettingsRow(
                              <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 'bold', fontSize: '0.85rem', color: 'var(--primary)', width: '24px', display: 'flex', justifyContent: 'center' }}>.00</span>,
                              "Transaction Amount Decimal Precision",
                              <div style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.35rem',
                                background: 'var(--bg-opacity-04)',
                                color: 'var(--text-primary)',
                                padding: '0.35rem 0.85rem',
                                borderRadius: 'var(--radius-full)',
                                fontSize: '0.78rem',
                                fontWeight: 600,
                                position: 'relative',
                                border: 'var(--border-weight, 1px) solid var(--border-color)'
                              }}>
                                <select
                                  value={decimalPrecision}
                                  onChange={(e) => setDecimalPrecision(parseInt(e.target.value, 10))}
                                  style={{ position: 'absolute', inset: 0, opacity: 0, width: '100%', height: '100%', cursor: 'pointer' }}
                                >
                                  <option value={2}>2 Decimals</option>
                                  <option value={0}>0 Decimals</option>
                                  <option value={3}>3 Decimals</option>
                                  <option value={4}>4 Decimals</option>
                                </select>
                                <span>{decimalPrecision} Decimals</span>
                                <ChevronRight size={12} style={{ color: 'var(--text-secondary)', marginLeft: '0.15rem' }} />
                              </div>
                            ),
                            renderSettingsRow(
                              <Percent size={18} style={{ color: 'var(--primary)' }} />,
                              "Percentage Precision",
                              renderPillSelect(percentagePrecision, setPercentagePrecision, [
                                { value: 0, label: '0 Decimals' },
                                { value: 1, label: '1 Decimal' },
                                { value: 2, label: '2 Decimals' }
                              ])
                            )
                          ])}
                        </div>
                      )}

                      {settingsSubScreen === 'exchangeRates' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                          <style>{`
                            .settings-hover-row-api {
                              transition: background 0.15s ease;
                              border-radius: 8px;
                            }
                            .settings-hover-row-api:hover {
                              background: var(--bg-opacity-04) !important;
                            }
                            .search-rate-input::placeholder {
                              color: var(--text-muted);
                            }
                          `}</style>

                          {renderSettingsSection("Database & Sync", [
                            renderSettingsRow(
                              <span style={{ fontSize: '1.2rem', color: 'var(--primary)', fontWeight: 'bold', width: '24px', display: 'flex', justifyContent: 'center' }}>+</span>,
                              "Add Custom Currency",
                              <ChevronRight size={18} style={{ color: 'var(--text-secondary)' }} />,
                              () => {
                                setNewRateCode('');
                                setNewRateValue('');
                                setIsAddingCustomRate(true);
                              },
                              "Add custom currency code and set its relative exchange rate"
                            ),
                            renderSettingsRow(
                              <Database size={18} style={{ color: 'var(--primary)' }} />,
                              "Sync with Exchange Rates API",
                              <RefreshCw size={16} style={{ color: 'var(--text-secondary)' }} />,
                              async () => {
                                const ok = await fetchAndApplyExchangeRates(household.primaryCurrencyCode || 'INR');
                                await showAlert('Rates Sync', ok ? 'Exchange rates successfully synchronized!' : 'Rates sync failed. Using fallback rates.');
                              },
                              "Fetch latest rates relative to your primary currency"
                            )
                          ])}

                          {/* Search Bar */}
                          <div style={{ position: 'relative', width: '100%' }}>
                            <input
                              type="text"
                              placeholder="Search currencies..."
                              value={rateSearchQuery}
                              onChange={(e) => setRateSearchQuery(e.target.value)}
                              className="search-rate-input"
                              style={{
                                width: '100%',
                                padding: '0.65rem 2.5rem 0.65rem 1rem',
                                background: 'var(--bg-card)',
                                border: '1px solid var(--border-color)',
                                borderRadius: '12px',
                                color: 'var(--text-primary)',
                                fontSize: '0.85rem',
                                outline: 'none',
                                boxSizing: 'border-box'
                              }}
                            />
                            <Search
                              size={16}
                              style={{
                                position: 'absolute',
                                right: '0.85rem',
                                top: '50%',
                                transform: 'translateY(-50%)',
                                color: 'var(--text-secondary)',
                                opacity: 0.8
                              }}
                            />
                          </div>

                          {/* Large Base Currency Header */}
                          <div style={{ marginTop: '0.75rem', marginBottom: '0.25rem' }}>
                            <h1 style={{
                              margin: 0,
                              fontSize: '2.25rem',
                              fontWeight: 800,
                              fontFamily: 'var(--font-title)',
                              fontVariantNumeric: 'tabular-nums',
                              color: 'var(--text-primary)',
                              letterSpacing: '-0.02em'
                            }}>
                              1 {household.primaryCurrencyCode || 'INR'}
                            </h1>
                          </div>

                          {/* Monospace List */}
                          <div style={{ display: 'flex', flexDirection: 'column', background: 'transparent', maxHeight: '420px', overflowY: 'auto' }}>
                            {Object.entries(household.exchangeRates || {})
                              .filter(([code]) => code !== (household.primaryCurrencyCode || 'INR'))
                              .filter(([code]) => {
                                if (!rateSearchQuery.trim()) return true;
                                return code.toLowerCase().includes(rateSearchQuery.trim().toLowerCase());
                              })
                              .sort((a, b) => a[0].localeCompare(b[0]))
                              .map(([code, rate]) => {
                                return (
                                  <div
                                    key={code}
                                    onClick={() => {
                                      setEditingRateCode(code);
                                      setEditingRateValue(rate.toString());
                                    }}
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'space-between',
                                      padding: '0.55rem 0.25rem',
                                      cursor: 'pointer',
                                      fontFamily: 'var(--font-sans)',
                                      fontVariantNumeric: 'tabular-nums',
                                      fontSize: '0.92rem',
                                      borderRadius: '6px',
                                      transition: 'background 0.15s ease'
                                    }}
                                    className="settings-hover-row-api"
                                  >
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                      <span style={{ color: 'var(--text-secondary)', opacity: 0.65 }}>=</span>
                                      <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>
                                        {(() => {
                                          let s = rate.toFixed(12);
                                          while (s.endsWith('0') && s.includes('.')) {
                                            s = s.slice(0, -1);
                                          }
                                          if (s.endsWith('.')) {
                                            s = s.slice(0, -1);
                                          }
                                          return s;
                                        })()}
                                      </span>
                                    </div>
                                    <span style={{ color: 'var(--text-primary)', fontWeight: 700 }}>{code}</span>
                                  </div>
                                );
                              })}
                            {Object.entries(household.exchangeRates || {})
                              .filter(([code]) => code !== (household.primaryCurrencyCode || 'INR'))
                              .filter(([code]) => {
                                if (!rateSearchQuery.trim()) return true;
                                return code.toLowerCase().includes(rateSearchQuery.trim().toLowerCase());
                              }).length === 0 && (
                                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textAlign: 'center', padding: '1.5rem' }}>
                                  No currencies found matching query.
                                </p>
                              )}
                          </div>


                        </div>
                      )}

                      {settingsSubScreen === 'importExport' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                          {renderSettingsSection("Backup & Export", [
                            renderSettingsRow(
                              <FileDown size={18} style={{ color: 'var(--primary)' }} />,
                              "Export Expenses (CSV)",
                              <ChevronRight size={18} style={{ color: 'var(--text-secondary)' }} />,
                              () => {
                                const headers = ['Date', 'Title', 'Amount', 'Category', 'Paid By', 'Split Method', 'Tags'];
                                const rows = expenses.map(e => [
                                  e.date,
                                  `"${e.title.replace(/"/g, '""')}"`,
                                  e.amount,
                                  e.category,
                                  e.paidBy,
                                  e.splitMethod,
                                  `"${(e.tags || []).join(', ')}"`
                                ]);
                                const csvContent = "data:text/csv;charset=utf-8,"
                                  + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
                                const encodedUri = encodeURI(csvContent);
                                const link = document.createElement("a");
                                link.setAttribute("href", encodedUri);
                                link.setAttribute("download", `couples_finance_expenses_${new Date().toISOString().split('T')[0]}.csv`);
                                document.body.appendChild(link);
                                link.click();
                                document.body.removeChild(link);
                              },
                              "Download your ledger as a CSV spreadsheet"
                            ),
                            renderSettingsRow(
                              <Database size={18} style={{ color: 'var(--primary)' }} />,
                              "Download Full Backup (JSON)",
                              <ChevronRight size={18} style={{ color: 'var(--text-secondary)' }} />,
                              () => {
                                const backupData = {
                                  household,
                                  expenses,
                                  recurringExpenses,
                                  categories,
                                  savingsGoals,
                                  version: '1.0.0',
                                  exportedAt: new Date().toISOString()
                                };
                                const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(backupData, null, 2));
                                const link = document.createElement("a");
                                link.setAttribute("href", dataStr);
                                link.setAttribute("download", `couples_finance_backup_${new Date().toISOString().split('T')[0]}.json`);
                                document.body.appendChild(link);
                                link.click();
                                document.body.removeChild(link);
                              },
                              "Backup your categories, spaces, and full history"
                            )
                          ])}

                          {renderSettingsSection("Import Backup", [
                            renderSettingsRow(
                              <FileUp size={18} style={{ color: 'var(--primary)' }} />,
                              "Upload Backup JSON File",
                              <ChevronRight size={18} style={{ color: 'var(--text-secondary)' }} />,
                              () => {
                                const fileInput = document.createElement('input');
                                fileInput.type = 'file';
                                fileInput.accept = '.json';
                                fileInput.onchange = (e) => {
                                  const file = (e.target as HTMLInputElement).files?.[0];
                                  if (!file) return;
                                  const reader = new FileReader();
                                  reader.onload = async (event) => {
                                    try {
                                      const imported = JSON.parse(event.target?.result as string);
                                      if (imported.expenses && imported.categories && imported.household) {
                                        localStorage.setItem('us_finance_household', JSON.stringify(imported.household));
                                        localStorage.setItem('us_finance_expenses', JSON.stringify(imported.expenses));
                                        localStorage.setItem('us_finance_categories', JSON.stringify(imported.categories));
                                        if (imported.recurringExpenses) localStorage.setItem('us_finance_recurring', JSON.stringify(imported.recurringExpenses));
                                        if (imported.savingsGoals) localStorage.setItem('us_finance_savings_goals', JSON.stringify(imported.savingsGoals));

                                        await showAlert('Backup Imported', 'Backup imported successfully! The page will now reload.');
                                        window.location.reload();
                                      } else {
                                        await showAlert('Backup Error', 'Invalid backup file structure!');
                                      }
                                    } catch (err) {
                                      await showAlert('Backup Error', 'Error parsing backup file: ' + err);
                                    }
                                  };
                                  reader.readAsText(file);
                                };
                                fileInput.click();
                              },
                              "Imports will overwrite existing local data"
                            )
                          ])}
                        </div>
                      )}

                      {settingsSubScreen === 'notifications' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                          {renderSettingsSection("Push Notifications", [
                            renderSettingsRow(
                              <Bell size={18} style={{ color: 'var(--primary)' }} />,
                              "Push Notifications",
                              renderToggle(isPushSubscribed, async () => {
                                if (isPushSubscribed) {
                                  await unsubscribeFromPushNotifications();
                                } else {
                                  await subscribeToPushNotifications();
                                }
                              }),
                              undefined,
                              "Enable push notifications on this device"
                            )
                          ])}

                          {isPushSubscribed && renderSettingsSection("Preferences", [
                            renderSettingsRow(
                              <Receipt size={18} style={{ color: 'var(--primary)' }} />,
                              "Shared Expenses",
                              renderToggle(notificationPreferences?.expense !== false, () =>
                                updateNotificationPreference('expense', !notificationPreferences?.expense)
                              ),
                              undefined,
                              "Notify when partner adds/updates transactions"
                            ),
                            renderSettingsRow(
                              <PiggyBank size={18} style={{ color: 'var(--primary)' }} />,
                              "Savings Goals",
                              renderToggle(notificationPreferences?.goal !== false, () =>
                                updateNotificationPreference('goal', !notificationPreferences?.goal)
                              ),
                              undefined,
                              "Notify when savings milestones are reached"
                            ),
                            renderSettingsRow(
                              <Bell size={18} style={{ color: 'var(--primary)' }} />,
                              "General Activity",
                              renderToggle(notificationPreferences?.activity !== false, () =>
                                updateNotificationPreference('activity', !notificationPreferences?.activity)
                              ),
                              undefined,
                              "Notify when budgets are updated or partner logs in"
                            )
                          ])}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        ) : (
          /* CORE TABS ROUTING */
          <>
            {activeTab === 'dashboard' && (
              <Dashboard
                onNavigate={(tab) => handleNavigateToScreen(tab)}
                onNavigateToGoal={handleNavigateToGoal}
                onAddExpense={triggerAddExpense}
                visibleWidgets={visibleWidgets}
                onEditExpense={triggerEditExpense}
                onOpenCustomizer={() => setShowDashboardCustomizer(true)}
                onAddRecurring={() => setShowAddRecForm(true)}
                onLogUpcomingPrefilled={triggerPrefilledExpense}
                onOpenNotifications={() => setShowNotificationsDrawer(true)}
                unreadCount={unreadCount}
                selectedMonth={selectedMonth}
                onSelectMonth={setSelectedMonth}
              />
            )}
            {activeTab === 'ledger' && (
              <Ledger
                onEditExpense={triggerEditExpense}
                onLogUpcomingPrefilled={triggerPrefilledExpense}
                selectedMonth={selectedMonth}
                onSelectMonth={setSelectedMonth}
                initialShowSettlementLedger={openSettlementLedgerDirectly}
              />
            )}

            {activeTab === 'subscriptions' && (
              <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                    <h2 style={{ fontSize: '1.55rem', fontFamily: 'var(--font-title)', fontWeight: 800, letterSpacing: '-0.02em', margin: 0 }}>Recurring</h2>
                    <button
                      type="button"
                      onClick={() => setShowRecConfigSheet(true)}
                      style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '0.25rem' }}
                      aria-label="Recurring settings"
                    >
                      <MoreVertical size={20} />
                    </button>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0 }}>Recurring bills and subscriptions</p>
                    <button
                      type="button"
                      onClick={toggleSubscriptionsInfo}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: showSubscriptionsInfo ? 'var(--accent)' : 'var(--text-muted)',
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
                      <Info size={14} />
                    </button>
                  </div>
                </div>
                {showSubscriptionsInfo && (
                  <div className="info-banner-card animate-fade-in">
                    <div className="info-banner-header">
                      <div className="info-banner-title">
                        <Info size={16} style={{ color: 'var(--accent)' }} />
                        <span>Recurring</span>
                      </div>
                      <button
                        type="button"
                        className="info-banner-close"
                        onClick={toggleSubscriptionsInfo}
                      >
                        <X size={14} />
                      </button>
                    </div>
                    <p className="info-banner-body">
                      Manage your repeating commitments like rent, streaming subscriptions, and utility bills. When you select 'Mark Paid' on a due item, Honeyly automatically generates a new ledger transaction using your default settings and advances the due date to the next cycle. You can configure custom billing frequencies (monthly, weekly, yearly), choose multi-currency payments, or customize how the bill splits (50/50, paid by one, or proportional to income).
                    </p>
                  </div>
                )}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  {renderSubscriptionsManager()}
                </div>
              </div>
            )}
            {activeTab === 'categories' && (
              <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                  <h2 style={{ fontSize: '1.25rem', fontFamily: 'var(--font-title)', fontWeight: 700, margin: 0 }}>Categories</h2>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0 }}>Manage custom expense categories</p>
                    <button
                      type="button"
                      onClick={toggleCategoriesInfo}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: showCategoriesInfo ? 'var(--accent)' : 'var(--text-muted)',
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
                      <Info size={14} />
                    </button>
                  </div>
                </div>
                {showCategoriesInfo && (
                  <div className="info-banner-card animate-fade-in">
                    <div className="info-banner-header">
                      <div className="info-banner-title">
                        <Info size={16} style={{ color: 'var(--accent)' }} />
                        <span>Categories</span>
                      </div>
                      <button
                        type="button"
                        className="info-banner-close"
                        onClick={toggleCategoriesInfo}
                      >
                        <X size={14} />
                      </button>
                    </div>
                    <p className="info-banner-body">
                      Group your expenses and budgets with custom categories. Assign each category a unique color code and emoji to visually track spending patterns in your charts. If you want to retire a category, you can safely archive it: this hides it from transaction creation lists but preserves the category's name, emoji, and color tag on all historical transactions in your ledger.
                    </p>
                  </div>
                )}
                {renderCategoriesScreen()}
              </div>
            )}
            {activeTab === 'budgets' && (
              <Budgets
                onOpenBudgetForm={(category, type, limit, month) => {
                  setBudgetFormConfig({ category, type, limit });
                  setBudgetFormMonth(month);
                  setIsAddingBudget(true);
                }}
                onOpenSettings={() => setShowBudgetsSettingsSheet(true)}
              />
            )}
            {activeTab === 'savings' && (
              <Savings
                onGoalClick={(goalId) => setSelectedSavingsGoalId(goalId)}
                isAddingGoal={isAddingSavingsGoal}
                setIsAddingGoal={setIsAddingSavingsGoal}
                onOpenSettings={() => setShowSavingsSettingsSheet(true)}
              />
            )}
            {activeTab === 'timeline' && (
              <Timeline
                isAdding={isAddingMilestone}
                setIsAdding={setIsAddingMilestone}
              />
            )}
            {activeTab === 'buckets' && (
              <BucketsTab
                onSelectBucket={(id) => {
                  setSelectedDetailBucketId(id);
                }}
                setIsAdding={setIsAddingBucket}
                onOpenSettings={() => setShowSpacesSettingsSheet(true)}
              />
            )}
            {activeTab === 'more' && (
              <>
                {activeSubScreen === null ? (
                  <MoreTab
                    pinnedTabs={pinnedTabs}
                    onNavigateSubScreen={handleNavigateToScreen}
                    onOpenSettings={() => setShowSettings(true)}
                    onOpenReports={() => {
                      setActiveTab('ledger');
                      setActiveSubScreen(null);
                      setShowSettings(false);
                      setShowReportsSheet(false);
                      setShowExpenseForm(false);
                      setShowAddRecForm(false);
                      setIsAddingBudget(false);
                      setIsAddingSavingsGoal(false);
                      setIsAddingBucket(false);
                      setIsAddingMilestone(false);
                      setIsAddingCategory(false);
                    }}
                    onOpenSubscriptions={() => {
                      if (pinnedTabs.includes('subscriptions')) {
                        setActiveTab('subscriptions');
                        setActiveSubScreen(null);
                      } else {
                        setActiveSubScreen('subscriptions');
                      }
                    }}
                  />
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                    {activeSubScreen === 'dashboard' && (
                      <Dashboard
                        onNavigate={(tab) => handleNavigateToScreen(tab)}
                        onNavigateToGoal={handleNavigateToGoal}
                        onAddExpense={triggerAddExpense}
                        visibleWidgets={visibleWidgets}
                        onEditExpense={triggerEditExpense}
                        onBack={() => setActiveSubScreen(null)}
                        onOpenCustomizer={() => setShowDashboardCustomizer(true)}
                        onAddRecurring={() => setShowAddRecForm(true)}
                        onLogUpcomingPrefilled={triggerPrefilledExpense}
                        onOpenNotifications={() => setShowNotificationsDrawer(true)}
                        unreadCount={unreadCount}
                      />
                    )}
                    {activeSubScreen === 'ledger' && (
                      <Ledger
                        onEditExpense={triggerEditExpense}
                        onLogUpcomingPrefilled={triggerPrefilledExpense}
                        onBack={() => setActiveSubScreen(null)}
                      />
                    )}
                    {activeSubScreen === 'subscriptions' && (
                      <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                              <button
                                type="button"
                                onClick={() => setActiveSubScreen(null)}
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
                              <h2 style={{ fontSize: '1.55rem', fontFamily: 'var(--font-title)', fontWeight: 800, letterSpacing: '-0.02em', margin: 0 }}>Recurring</h2>
                            </div>
                            <button
                              type="button"
                              onClick={() => setShowRecConfigSheet(true)}
                              style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '0.25rem' }}
                              aria-label="Recurring settings"
                            >
                              <MoreVertical size={20} />
                            </button>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginLeft: '2.5rem' }}>
                            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0 }}>Recurring bills and subscriptions</p>
                            <button
                              type="button"
                              onClick={toggleSubscriptionsInfo}
                              style={{
                                background: 'none',
                                border: 'none',
                                color: showSubscriptionsInfo ? 'var(--accent)' : 'var(--text-muted)',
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
                              <Info size={14} />
                            </button>
                          </div>
                        </div>
                        {showSubscriptionsInfo && (
                          <div className="info-banner-card animate-fade-in">
                            <div className="info-banner-header">
                              <div className="info-banner-title">
                                <Info size={16} style={{ color: 'var(--accent)' }} />
                                <span>Recurring</span>
                              </div>
                              <button
                                type="button"
                                className="info-banner-close"
                                onClick={toggleSubscriptionsInfo}
                              >
                                <X size={14} />
                              </button>
                            </div>
                            <p className="info-banner-body">
                              Manage your repeating commitments like rent, streaming subscriptions, and utility bills. When you select 'Mark Paid' on a due item, Honeyly automatically generates a new ledger transaction using your default settings and advances the due date to the next cycle. You can configure custom billing frequencies (monthly, weekly, yearly), choose multi-currency payments, or customize how the bill splits (50/50, paid by one, or proportional to income).
                            </p>
                          </div>
                        )}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                          {renderSubscriptionsManager()}
                        </div>
                      </div>
                    )}
                    {activeSubScreen === 'categories' && (
                      <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                            <button
                              type="button"
                              onClick={() => setActiveSubScreen(null)}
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
                            <h2 style={{ fontSize: '1.55rem', fontFamily: 'var(--font-title)', fontWeight: 800, letterSpacing: '-0.02em', margin: 0 }}>Categories</h2>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginLeft: '2.5rem' }}>
                            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>Manage custom expense categories</p>
                            <button
                              type="button"
                              onClick={toggleCategoriesInfo}
                              style={{
                                background: 'none',
                                border: 'none',
                                color: showCategoriesInfo ? 'var(--accent)' : 'var(--text-muted)',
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
                              <Info size={14} />
                            </button>
                          </div>
                        </div>
                        {showCategoriesInfo && (
                          <div className="info-banner-card animate-fade-in">
                            <div className="info-banner-header">
                              <div className="info-banner-title">
                                <Info size={16} style={{ color: 'var(--accent)' }} />
                                <span>Categories</span>
                              </div>
                              <button
                                type="button"
                                className="info-banner-close"
                                onClick={toggleCategoriesInfo}
                              >
                                <X size={14} />
                              </button>
                            </div>
                            <p className="info-banner-body">
                              Group your expenses and budgets with custom categories. Assign each category a unique color code and emoji to visually track spending patterns in your charts. If you want to retire a category, you can safely archive it: this hides it from transaction creation lists but preserves the category's name, emoji, and color tag on all historical transactions in your ledger.
                            </p>
                          </div>
                        )}
                        {renderCategoriesScreen()}
                      </div>
                    )}
                    {activeSubScreen === 'budgets' && (
                      <Budgets
                        onOpenBudgetForm={(category, type, limit, month) => {
                          setBudgetFormConfig({ category, type, limit });
                          setBudgetFormMonth(month);
                          setIsAddingBudget(true);
                        }}
                        onBack={() => setActiveSubScreen(null)}
                        onOpenSettings={() => setShowBudgetsSettingsSheet(true)}
                      />
                    )}
                    {activeSubScreen === 'savings' && (
                      <Savings
                        onGoalClick={(goalId) => setSelectedSavingsGoalId(goalId)}
                        isAddingGoal={isAddingSavingsGoal}
                        setIsAddingGoal={setIsAddingSavingsGoal}
                        onBack={() => setActiveSubScreen(null)}
                        onOpenSettings={() => setShowSavingsSettingsSheet(true)}
                      />
                    )}
                    {activeSubScreen === 'timeline' && (
                      <Timeline
                        onBack={() => setActiveSubScreen(null)}
                        isAdding={isAddingMilestone}
                        setIsAdding={setIsAddingMilestone}
                      />
                    )}
                    {activeSubScreen === 'activityLog' && (
                      <ActivityHistory
                        onBack={() => setActiveSubScreen(null)}
                      />
                    )}
                    {activeSubScreen === 'buckets' && (
                      <BucketsTab
                        onSelectBucket={setSelectedDetailBucketId}
                        setIsAdding={setIsAddingBucket}
                        onBack={() => setActiveSubScreen(null)}
                        onOpenSettings={() => setShowSpacesSettingsSheet(true)}
                      />
                    )}
                    {activeSubScreen === 'accounts' && (
                      renderAccountsScreen()
                    )}
                    {activeSubScreen === 'incomes' && (
                      <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                            <button
                              type="button"
                              onClick={() => setActiveSubScreen(null)}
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
                            <h2 style={{ fontSize: '1.55rem', fontFamily: 'var(--font-title)', fontWeight: 800, letterSpacing: '-0.02em', margin: 0 }}>
                              {isSolo ? 'Profile & Income' : 'Partner Incomes'}
                            </h2>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginLeft: '2.5rem' }}>
                            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>
                              {isSolo ? 'Update your name, monthly income, and default currency' : 'Profiles, incomes, and money sharing modes'}
                            </p>
                            {!isSolo && (
                              <button
                                type="button"
                                onClick={toggleIncomesInfo}
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  color: showIncomesInfo ? 'var(--accent)' : 'var(--text-muted)',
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
                                <Info size={14} />
                              </button>
                            )}
                          </div>
                        </div>
                        {!isSolo && showIncomesInfo && (
                          <div className="info-banner-card animate-fade-in">
                            <div className="info-banner-header">
                              <div className="info-banner-title">
                                <Info size={16} style={{ color: 'var(--accent)' }} />
                                <span>Partner Incomes & Split Modes</span>
                              </div>
                              <button
                                type="button"
                                className="info-banner-close"
                                onClick={toggleIncomesInfo}
                              >
                                <X size={14} />
                              </button>
                            </div>
                            <p className="info-banner-body">
                              Set your money management style and individual monthly incomes to align on financial contributions. Honeyly supports multiple allocation modes: Equal 50/50 split, Custom Percentages, Exact Amount splits, and Proportional (Income-based) split. Income-based split automatically adjusts your shared transaction contribution rates proportionally to your earnings, offering a fair and transparent system for shared household expenses.
                            </p>
                          </div>
                        )}
                        {renderIncomesScreen()}
                      </div>
                    )}
                    {activeSubScreen === 'partnerLink' && (
                      <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                            <button
                              type="button"
                              onClick={() => setActiveSubScreen(null)}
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
                            <h2 style={{ fontSize: '1.25rem', fontFamily: 'var(--font-title)', fontWeight: 700, margin: 0 }}>Link Partner</h2>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginLeft: '2.5rem' }}>
                            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0 }}>Generate invite code or sync timelines</p>
                            <button
                              type="button"
                              onClick={togglePartnerLinkInfo}
                              style={{
                                background: 'none',
                                border: 'none',
                                color: showPartnerLinkInfo ? 'var(--accent)' : 'var(--text-muted)',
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
                              <Info size={14} />
                            </button>
                          </div>
                        </div>
                        {showPartnerLinkInfo && (
                          <div className="info-banner-card animate-fade-in">
                            <div className="info-banner-header">
                              <div className="info-banner-title">
                                <Info size={16} style={{ color: 'var(--accent)' }} />
                                <span>Link Partner</span>
                              </div>
                              <button
                                type="button"
                                className="info-banner-close"
                                onClick={togglePartnerLinkInfo}
                              >
                                <X size={14} />
                              </button>
                            </div>
                            <p className="info-banner-body">
                              Sync your financial world in real-time by linking profiles. Enter your partner's invite code or share yours to connect databases instantly. Once connected, your shared expenses, customized category budgets, joint savings goals, and relationship milestones will sync instantly across both devices, keeping you both updated with real-time push notifications.
                            </p>
                          </div>
                        )}
                        {renderPartnerLinkScreen()}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </>
        )}
        </Suspense>
      </div>

      {/* FLOATING ACTION BUTTON */}
      {!showSettings && !showExpenseForm && !showAccountForm && !showAddRecForm && !isAddingBudget && !isAddingSavingsGoal && !isAddingBucket && editingBucketId === null && !isAddingCategory && !isAddingMilestone && !showReportsSheet && !showDashboardCustomizer && !showNotificationsDrawer && !showFabActionsSheet && !showRecConfigSheet && !showSettingsCustomizer && !selectedGoal && !selectedDetailRec && !showAccountsSettingsSheet && !showSpacesSettingsSheet && !showSavingsSettingsSheet && !showBudgetsSettingsSheet && ['dashboard', 'ledger', 'subscriptions', 'savings', 'budgets', 'buckets', 'timeline', 'categories', 'activityLog', 'accounts'].includes(activeSubScreen || activeTab) && (
        <div
          className={`fab-container ${isFabScrollHidden ? 'is-scroll-hidden' : ''}`}
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-end',
            gap: '0.65rem',
            zIndex: 85
          }}
        >
          <button
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onTouchCancel={handleTouchCancel}
            onMouseDown={handleMouseDown}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseLeave}
            title="Quick Actions (Hold for Options)"
            aria-label="Quick Actions"
            className={`btn btn-primary btn-icon fold-fab-btn animate-fade-in ${isFabPressed ? 'is-pressed' : ''}`}
          >
            <svg className="fold-fab-hold-ring" viewBox="0 0 56 56" aria-hidden="true">
              <circle cx="28" cy="28" r="26" />
            </svg>
            <Plus size={22} strokeWidth={2.4} style={{ color: '#ffffff' }} />
          </button>
        </div>
      )}


      {/* CASHEW SLIDING BOTTOM SHEET FOR REPORTS */}
      <div
        className={`bottom-sheet-backdrop ${showReportsSheet ? 'show' : ''}`}
        onClick={() => setShowReportsSheet(false)}
      />
      <div className={`bottom-sheet-panel ${showReportsSheet ? 'show' : ''}`} style={{ maxHeight: '90%' }}>
        <div className="bottom-sheet-grab" />
        {showReportsSheet && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '-0.5rem', marginBottom: '0.25rem' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowReportsSheet(false)}
                style={{ padding: '0.25rem 0.65rem', fontSize: '0.7rem', borderRadius: 'var(--radius-full)' }}
              >
                Close Analytics
              </button>
            </div>
            <Suspense fallback={null}>
              <Reports />
            </Suspense>
          </div>
        )}
      </div>

      {/* ACCOUNTS SETTINGS BOTTOM SHEET */}
      <div
        className={`bottom-sheet-backdrop ${showAccountsSettingsSheet ? 'show' : ''}`}
        onClick={() => setShowAccountsSettingsSheet(false)}
        style={{ zIndex: 990 }}
      />
      <div className={`bottom-sheet-panel ${showAccountsSettingsSheet ? 'show' : ''}`} style={{ maxHeight: '85%', zIndex: 991 }}>
        <div className="bottom-sheet-grab" />
        {showAccountsSettingsSheet && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>

            <div className="fold-sheet-header" style={{ marginBottom: '0.35rem' }}>
              <button
                type="button"
                onClick={() => setShowAccountsSettingsSheet(false)}
                aria-label="Close accounts settings"
                className="fold-circle-close-btn"
              >
                <X size={16} />
              </button>
              <div className="fold-sheet-title-wrap">
                <h3 className="fold-sheet-title">Accounts Settings</h3>
                <p className="fold-sheet-subtitle">Configure warning limits and card preferences</p>
              </div>
              <button
                type="button"
                onClick={() => setShowAccountsSettingsSheet(false)}
                aria-label="Done accounts settings"
                className="fold-circle-confirm-btn"
              >
                <Check size={16} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              <div className="fold-inner-card" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', padding: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', maxWidth: '80%' }}>
                    <h4 style={{ fontSize: '0.88rem', fontWeight: 700, fontFamily: 'var(--font-title)', color: 'var(--text-primary)', margin: 0 }}>
                      Global Warning Threshold
                    </h4>
                    <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', fontFamily: 'var(--font-sans)', lineHeight: 1.35 }}>
                      Warn when account spending exceeds this limit percentage
                    </span>
                  </div>
                  <span className="fold-tag-pill" style={{ color: 'var(--semantic-negative)', background: 'var(--semantic-negative-bg)', borderColor: 'var(--semantic-negative-border)', fontWeight: 800 }}>
                    {accountsWarningThreshold}%
                  </span>
                </div>

                <div style={{ position: 'relative', marginTop: '0.25rem' }}>
                  <input
                    type="range"
                    min="50"
                    max="95"
                    step="5"
                    value={accountsWarningThreshold}
                    onChange={(e) => setAccountsWarningThreshold(parseInt(e.target.value, 10))}
                    style={{
                      width: '100%',
                      accentColor: 'var(--fold-navy-btn)',
                      cursor: 'pointer',
                      height: '6px',
                      borderRadius: '99px',
                      outline: 'none'
                    }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.66rem', color: 'var(--text-muted)', fontWeight: 600, marginTop: '0.3rem', padding: '0 0.1rem' }}>
                    <span>50%</span>
                    <span>75%</span>
                    <span>95%</span>
                  </div>
                </div>
              </div>

              <div className="fold-inner-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', maxWidth: '80%' }}>
                  <h4 style={{ fontSize: '0.88rem', fontWeight: 700, fontFamily: 'var(--font-title)', color: 'var(--text-primary)', margin: 0 }}>
                    Auto-Select Default Accounts
                  </h4>
                  <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', fontFamily: 'var(--font-sans)', lineHeight: 1.35 }}>
                    Pre-select payer's default account when recording new transactions
                  </span>
                </div>
                <label style={{
                  position: 'relative',
                  display: 'inline-block',
                  width: '42px',
                  height: '24px',
                  cursor: 'pointer',
                  flexShrink: 0
                }}>
                  <input
                    type="checkbox"
                    checked={accountsAutoSelect}
                    onChange={() => setAccountsAutoSelect(!accountsAutoSelect)}
                    style={{ opacity: 0, width: 0, height: 0 }}
                  />
                  <span style={{
                    position: 'absolute',
                    cursor: 'pointer',
                    top: 0, left: 0, right: 0, bottom: 0,
                    backgroundColor: accountsAutoSelect ? 'var(--fold-navy-btn)' : 'var(--border-color)',
                    transition: '.25s ease',
                    borderRadius: '24px',
                    border: 'var(--border-weight, 1.5px) solid var(--border-color)'
                  }}>
                    <span style={{
                      position: 'absolute',
                      content: '""',
                      height: '14px',
                      width: '14px',
                      left: accountsAutoSelect ? '22px' : '4px',
                      bottom: '3px',
                      backgroundColor: '#fff',
                      transition: '.25s ease',
                      borderRadius: '50%',
                      boxShadow: '0 1px 3px rgba(0,0,0,0.4)'
                    }} />
                  </span>
                </label>
              </div>
            </div>

          </div>
        )}
      </div>

      {/* SPACES SETTINGS BOTTOM SHEET */}
      <div
        className={`bottom-sheet-backdrop ${showSpacesSettingsSheet ? 'show' : ''}`}
        onClick={() => setShowSpacesSettingsSheet(false)}
        style={{ zIndex: 990 }}
      />
      <div className={`bottom-sheet-panel ${showSpacesSettingsSheet ? 'show' : ''}`} style={{ maxHeight: '85%', zIndex: 991 }}>
        <div className="bottom-sheet-grab" />
        {showSpacesSettingsSheet && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
            <div className="fold-sheet-header" style={{ marginBottom: '0.35rem' }}>
              <button
                type="button"
                onClick={() => setShowSpacesSettingsSheet(false)}
                aria-label="Close spaces settings"
                className="fold-circle-close-btn"
              >
                <X size={16} />
              </button>
              <div className="fold-sheet-title-wrap">
                <h3 className="fold-sheet-title">Spaces Settings</h3>
                <p className="fold-sheet-subtitle">Configure auto-archive rules for spaces</p>
              </div>
              <button
                type="button"
                onClick={() => setShowSpacesSettingsSheet(false)}
                aria-label="Done spaces settings"
                className="fold-circle-confirm-btn"
              >
                <Check size={16} />
              </button>
            </div>

            <label style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase' }}>
              Auto-Archive Inactive Spaces
            </label>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              {(() => {
                const configurableSpaces = buckets.filter(b => b.id !== 'b-1' && !b.name.toLowerCase().includes('general'));
                if (configurableSpaces.length === 0) {
                  return <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontStyle: 'italic', margin: 0, padding: '0.4rem' }}>No custom spaces created yet. (General space is default and cannot be archived)</p>;
                }
                return configurableSpaces.map((b) => {
                  const currentRule = spaceArchiveRules[b.id] || 0;
                  return (
                    <div key={b.id} className="fold-inner-card" style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem', padding: '0.95rem 1rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <h4 style={{ fontSize: '0.9rem', fontWeight: 700, fontFamily: 'var(--font-title)', color: 'var(--text-primary)', margin: 0 }}>
                          {b.name}
                        </h4>
                        {!isSolo && (
                          <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                            {b.type === 'personal' ? 'Personal Space' : 'Shared Space'}
                          </span>
                        )}
                      </div>
                      <div className="segment-tabs" style={{ width: '100%' }}>
                        {[
                          { label: 'Never', value: 0 },
                          { label: '30 Days', value: 30 },
                          { label: '60 Days', value: 60 },
                          { label: '90 Days', value: 90 },
                        ].map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            className={`segment-tab ${currentRule === opt.value ? 'active' : ''}`}
                            onClick={() => setSpaceArchiveRule(b.id, opt.value)}
                            style={{ fontSize: '0.72rem', padding: '0.35rem' }}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
          </div>
        )}
      </div>

      {/* SAVINGS SETTINGS BOTTOM SHEET */}
      <div
        className={`bottom-sheet-backdrop ${showSavingsSettingsSheet ? 'show' : ''}`}
        onClick={() => setShowSavingsSettingsSheet(false)}
        style={{ zIndex: 990 }}
      />
      <div className={`bottom-sheet-panel ${showSavingsSettingsSheet ? 'show' : ''}`} style={{ maxHeight: '85%', zIndex: 991 }}>
        <div className="bottom-sheet-grab" />
        {showSavingsSettingsSheet && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
            <div className="fold-sheet-header" style={{ marginBottom: '0.35rem' }}>
              <button
                type="button"
                onClick={() => setShowSavingsSettingsSheet(false)}
                aria-label="Close savings settings"
                className="fold-circle-close-btn"
              >
                <X size={16} />
              </button>
              <div className="fold-sheet-title-wrap">
                <h3 className="fold-sheet-title">Savings Settings</h3>
                <p className="fold-sheet-subtitle">Configure goals preferences</p>
              </div>
              <button
                type="button"
                onClick={() => setShowSavingsSettingsSheet(false)}
                aria-label="Done savings settings"
                className="fold-circle-confirm-btn"
              >
                <Check size={16} />
              </button>
            </div>

            {!isSolo && (
              <div>
                <div className="fold-inner-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', maxWidth: '78%' }}>
                    <h4 style={{ fontSize: '0.88rem', fontWeight: 700, fontFamily: 'var(--font-title)', color: 'var(--text-primary)', margin: 0 }}>
                      Auto-Split Deposits
                    </h4>
                    <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', fontFamily: 'var(--font-sans)', lineHeight: 1.35 }}>
                      Automatically split deposits to joint goals based on income ratio
                    </span>
                  </div>
                  <label style={{ position: 'relative', display: 'inline-block', width: '48px', height: '28px', cursor: 'pointer', flexShrink: 0 }}>
                    <input
                      type="checkbox"
                      checked={autoSplitContributions}
                      onChange={() => setAutoSplitContributions(!autoSplitContributions)}
                      style={{ opacity: 0, width: 0, height: 0 }}
                    />
                    <span style={{
                      position: 'absolute', cursor: 'pointer', top: 0, left: 0, right: 0, bottom: 0,
                      backgroundColor: autoSplitContributions ? 'var(--fold-navy-btn)' : 'var(--fold-tray-bg)',
                      transition: '.22s ease', borderRadius: '9999px'
                    }}>
                      <span style={{
                        position: 'absolute', height: '22px', width: '22px',
                        left: autoSplitContributions ? '23px' : '3px', bottom: '3px',
                        backgroundColor: '#fff', transition: '.22s ease', borderRadius: '50%', boxShadow: '0 1px 3px rgba(0,0,0,0.2)'
                      }} />
                    </span>
                  </label>
                </div>
              </div>
            )}

            <label style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase' }}>
              Pin Focus Goal (Show on Home & Dashboard)
            </label>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {savingsGoals.length === 0 ? (
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontStyle: 'italic', margin: 0, padding: '0.5rem' }}>No savings goals created yet.</p>
              ) : (
                savingsGoals.map((g) => {
                  const isPinned = focusGoalId === g.id;
                  return (
                    <div
                      key={g.id}
                      className="fold-inner-card"
                      onClick={() => setFocusGoalId(isPinned ? null : g.id)}
                      style={{
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.85rem 1rem',
                        cursor: 'pointer',
                        border: isPinned ? '1.5px solid var(--accent)' : '1px solid var(--border-color)',
                        background: isPinned ? 'var(--accent-light)' : 'var(--bg-card)'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        <div className="fold-icon-squircle" style={{ width: '32px', height: '32px' }}>
                          <Target size={15} style={{ color: 'var(--text-primary)' }} />
                        </div>
                        <span style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-primary)' }}>{g.name}</span>
                      </div>
                      <div style={{
                        width: '20px', height: '20px', borderRadius: '50%',
                        border: isPinned ? '1.5px solid var(--accent)' : '1.5px solid var(--border-color)',
                        background: isPinned ? 'var(--accent)' : 'none',
                        display: 'flex', alignItems: 'center', justifyContent: 'center'
                      }}>
                        {isPinned && <Check size={12} style={{ color: '#fff', strokeWidth: 3 }} />}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      {/* BUDGETS SETTINGS BOTTOM SHEET */}
      <div
        className={`bottom-sheet-backdrop ${showBudgetsSettingsSheet ? 'show' : ''}`}
        onClick={() => setShowBudgetsSettingsSheet(false)}
        style={{ zIndex: 990 }}
      />
      <div className={`bottom-sheet-panel ${showBudgetsSettingsSheet ? 'show' : ''}`} style={{ maxHeight: '85%', zIndex: 991 }}>
        <div className="bottom-sheet-grab" />
        {showBudgetsSettingsSheet && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
            <div className="fold-sheet-header" style={{ marginBottom: '0.35rem' }}>
              <button
                type="button"
                onClick={() => setShowBudgetsSettingsSheet(false)}
                aria-label="Close budgets settings"
                className="fold-circle-close-btn"
              >
                <X size={16} />
              </button>
              <div className="fold-sheet-title-wrap">
                <h3 className="fold-sheet-title">Budgets Settings</h3>
                <p className="fold-sheet-subtitle">Configure budget rollover &amp; warning limits</p>
              </div>
              <button
                type="button"
                onClick={() => setShowBudgetsSettingsSheet(false)}
                aria-label="Done budgets settings"
                className="fold-circle-confirm-btn"
              >
                <Check size={16} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              <div className="fold-inner-card" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', padding: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', maxWidth: '78%' }}>
                    <h4 style={{ fontSize: '0.88rem', fontWeight: 700, fontFamily: 'var(--font-title)', color: 'var(--text-primary)', margin: 0 }}>
                      Budget Warning Threshold
                    </h4>
                    <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', fontFamily: 'var(--font-sans)', lineHeight: 1.35 }}>
                      Warn when budget category spending reaches this percentage
                    </span>
                  </div>
                  <span className="fold-tag-pill" style={{ color: 'var(--semantic-negative)', background: 'var(--semantic-negative-bg)', borderColor: 'var(--semantic-negative-border)', fontWeight: 800 }}>
                    {budgetWarningThreshold}%
                  </span>
                </div>

                <div style={{ position: 'relative', marginTop: '0.25rem' }}>
                  <input
                    type="range"
                    min="50"
                    max="95"
                    step="5"
                    value={budgetWarningThreshold}
                    onChange={(e) => setBudgetWarningThreshold(parseInt(e.target.value, 10))}
                    style={{ width: '100%', accentColor: 'var(--fold-navy-btn)', cursor: 'pointer', height: '6px', borderRadius: '99px', outline: 'none' }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.66rem', color: 'var(--text-muted)', fontWeight: 600, marginTop: '0.3rem', padding: '0 0.1rem' }}>
                    <span>50%</span>
                    <span>75%</span>
                    <span>95%</span>
                  </div>
                </div>
              </div>

              <div className="fold-inner-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', maxWidth: '78%' }}>
                  <h4 style={{ fontSize: '0.88rem', fontWeight: 700, fontFamily: 'var(--font-title)', color: 'var(--text-primary)', margin: 0 }}>
                    Budget Rollover
                  </h4>
                  <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', fontFamily: 'var(--font-sans)', lineHeight: 1.35 }}>
                    Automatically roll over unspent monthly budget balances to next month
                  </span>
                </div>
                <label style={{ position: 'relative', display: 'inline-block', width: '48px', height: '28px', cursor: 'pointer', flexShrink: 0 }}>
                  <input
                    type="checkbox"
                    checked={budgetRolloverEnabled}
                    onChange={() => setBudgetRolloverEnabled(!budgetRolloverEnabled)}
                    style={{ opacity: 0, width: 0, height: 0 }}
                  />
                  <span style={{
                    position: 'absolute', cursor: 'pointer', top: 0, left: 0, right: 0, bottom: 0,
                    backgroundColor: budgetRolloverEnabled ? 'var(--fold-navy-btn)' : 'var(--fold-tray-bg)',
                    transition: '.22s ease', borderRadius: '9999px'
                  }}>
                    <span style={{
                      position: 'absolute', height: '22px', width: '22px',
                      left: budgetRolloverEnabled ? '23px' : '3px', bottom: '3px',
                      backgroundColor: '#fff', transition: '.22s ease', borderRadius: '50%', boxShadow: '0 1px 3px rgba(0,0,0,0.2)'
                    }} />
                  </span>
                </label>
              </div>
            </div>

          </div>
        )}
      </div>

      {/* Bucket Details are now rendered inline as a dedicated screen */}

      {/* SAVINGS GOAL DETAILS BOTTOM SHEET */}
      <div
        className={`bottom-sheet-backdrop ${selectedGoal ? 'show' : ''}`}
        onClick={() => {
          setSelectedSavingsGoalId(null);
          setIsGoalDetailContributing(false);
        }}
        style={{ zIndex: 110 }}
      />
      <div
        className={`bottom-sheet-panel ${selectedGoal ? 'show' : ''}`}
        style={{
          padding: '1.5rem 1.25rem 2.5rem 1.25rem',
          zIndex: 111,
          maxHeight: '90%',
          background: 'var(--bg-sheet)',
          borderTop: 'var(--border-weight, 1px) solid var(--border-color)',
          borderRadius: 'var(--radius-lg) var(--radius-lg) 0 0'
        }}
      >
        <div className="bottom-sheet-grab" />

        {selectedGoal && (() => {
          const today = new Date();
          const targetDate = new Date(selectedGoal.targetDate);
          const msRemaining = targetDate.getTime() - today.getTime();
          const daysRemaining = Math.max(0, Math.ceil(msRemaining / (1000 * 60 * 60 * 24)));

          let velocity = 0;
          if (selectedGoal.contributions && selectedGoal.contributions.length > 0) {
            const sortedContribs = [...selectedGoal.contributions].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
            const firstDate = new Date(sortedContribs[0].date);
            const msElapsed = today.getTime() - firstDate.getTime();
            const daysElapsed = Math.ceil(msElapsed / (1000 * 60 * 60 * 24));
            if (daysElapsed > 0) {
              velocity = selectedGoal.currentAmount / daysElapsed;
            } else {
              velocity = selectedGoal.currentAmount;
            }
          }
          const requiredVelocityPerDay = selectedGoalRemaining > 0 && selectedGoalMonthsLeft > 0 ? (selectedGoalRemaining / (selectedGoalMonthsLeft * 30)) : 0;
          const baselineVelocityPerDay = velocity > 0 ? velocity : requiredVelocityPerDay;
          const currentSavedRate = baselineVelocityPerDay * 30;

          const activeMonthlyRate = simulatedMonthlySavings !== null ? simulatedMonthlySavings : Math.round(currentSavedRate);
          const activeDailyRate = activeMonthlyRate / 30;
          const simulatedDaysToComplete = activeDailyRate > 0 ? selectedGoalRemaining / activeDailyRate : Infinity;

          let projectedDateStr = 'Never';
          if (simulatedDaysToComplete !== Infinity) {
            const projectedDate = new Date(today.getTime() + simulatedDaysToComplete * 24 * 60 * 60 * 1000);
            projectedDateStr = projectedDate.toISOString().split('T')[0];
          }

          const sliderMax = Math.max(10000, selectedGoalRequiredPerMonth * 3);
          const sliderStep = Math.max(50, Math.round(sliderMax / 100));
          const isSimulatorOnTrack = simulatedDaysToComplete <= daysRemaining;

          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
              {/* Header */}
              <div className="fold-sheet-header" style={{ marginBottom: '0.15rem' }}>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSavingsGoalId(null);
                    setIsGoalDetailContributing(false);
                  }}
                  aria-label="Close goal detail"
                  className="fold-circle-close-btn"
                >
                  <X size={16} />
                </button>
                <div className="fold-sheet-title-wrap">
                  <h3 className="fold-sheet-title">{selectedGoal.name}</h3>
                  {selectedGoal.description && (
                    <p className="fold-sheet-subtitle">{selectedGoal.description}</p>
                  )}
                </div>
                <span style={{ width: '36px' }} />
              </div>

              {/* Target and Saved Amounts */}
              <div>
                <div className="fold-inner-card" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', padding: 0, overflow: 'hidden' }}>
                  <div style={{ padding: '0.85rem 1rem' }}>
                    <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.05em', display: 'block', marginBottom: '0.15rem' }}>Saved So Far</span>
                    <FoldAmount value={Math.round(selectedGoal.currentAmount)} sign="" overridePrecision={0} fontSize="1.25rem" color="var(--accent)" />
                  </div>
                  <div style={{ padding: '0.85rem 1rem', borderLeft: '1px solid var(--fold-divider)' }}>
                    <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.05em', display: 'block', marginBottom: '0.15rem' }}>Target Goal</span>
                    <FoldAmount value={Math.round(selectedGoal.targetAmount)} sign="" overridePrecision={0} fontSize="1.25rem" color="var(--text-primary)" />
                  </div>
                </div>
              </div>

              {/* Progress Bar (Fold Clean Track) */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', fontWeight: 700 }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Overall Progress</span>
                  <span className="tabular" style={{ color: 'var(--accent)' }}>{Math.round(selectedGoalPercent)}%</span>
                </div>
                <div className="progress-container" style={{ height: '7px' }}>
                  <div
                    className="progress-bar"
                    style={{
                      width: `${Math.min(selectedGoalPercent, 100)}%`,
                      background: 'var(--accent)'
                    }}
                  />
                </div>
              </div>

              {/* Visual Trajectory Timeline */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Savings Timeline Projection</span>
                <div>
                  <div className="fold-inner-card" style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.85rem',
                    padding: '0.85rem 0.95rem',
                    position: 'relative'
                  }}>
                    {/* Vertical Line track down the left */}
                    <div style={{
                      position: 'absolute',
                      left: '23px',
                      top: '18px',
                      bottom: '18px',
                      width: '2px',
                      background: 'var(--fold-divider)',
                      zIndex: 1
                    }} />

                    {/* Node 1: Start */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', zIndex: 2 }}>
                      <div style={{
                        width: '20px',
                        height: '20px',
                        borderRadius: '50%',
                        background: 'var(--semantic-positive)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#ffffff',
                        flexShrink: 0
                      }}>
                        <Check size={11} strokeWidth={3} />
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Goal Started</span>
                        <span style={{ fontSize: '0.64rem', color: 'var(--text-muted)' }}>Initial target defined</span>
                      </div>
                    </div>

                    {/* Node 2: Today (Progress) */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', zIndex: 2 }}>
                      <div style={{
                        width: '20px',
                        height: '20px',
                        borderRadius: '50%',
                        background: 'var(--fold-navy-btn)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#ffffff',
                        flexShrink: 0
                      }}>
                        <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#ffffff' }} />
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ fontSize: '0.74rem', color: 'var(--text-primary)', fontWeight: 700 }}>Today ({Math.round(selectedGoalPercent)}%)</span>
                        <span style={{ fontSize: '0.64rem', color: 'var(--text-muted)' }}>
                          Saved {cSign}{selectedGoal.currentAmount.toLocaleString()} of {cSign}{selectedGoal.targetAmount.toLocaleString()}
                        </span>
                      </div>
                    </div>

                    {/* Node 3: Projected Completion */}
                    {selectedGoalRemaining > 0 && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', zIndex: 2 }}>
                        <div style={{
                          width: '20px',
                          height: '20px',
                          borderRadius: '50%',
                          background: projectedDateStr === 'Never' ? 'var(--text-muted)' : (isSimulatorOnTrack ? 'var(--semantic-positive)' : 'var(--semantic-negative)'),
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#ffffff',
                          flexShrink: 0
                        }}>
                          <Clock size={11} strokeWidth={2.5} />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          <span style={{
                            fontSize: '0.74rem',
                            color: projectedDateStr === 'Never' ? 'var(--text-secondary)' : (isSimulatorOnTrack ? 'var(--semantic-positive)' : 'var(--semantic-negative)'),
                            fontWeight: 700
                          }}>
                            Projected Finish: {projectedDateStr}
                          </span>
                          <span style={{ fontSize: '0.64rem', color: 'var(--text-muted)' }}>
                            {projectedDateStr === 'Never' ? 'No savings velocity active' : `At simulated velocity (${cSign}{Math.round(activeMonthlyRate).toLocaleString()}/mo)`}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Node 4: Target Date */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', zIndex: 2 }}>
                      <div style={{
                        width: '20px',
                        height: '20px',
                        borderRadius: '50%',
                        background: 'var(--accent)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#ffffff',
                        flexShrink: 0
                      }}>
                        <Flag size={10} strokeWidth={2.5} />
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ fontSize: '0.74rem', color: 'var(--text-primary)', fontWeight: 700 }}>Target Completion: {selectedGoal.targetDate}</span>
                        <span style={{ fontSize: '0.64rem', color: 'var(--text-muted)' }}>
                          Requires {cSign}{selectedGoalRequiredPerMonth.toLocaleString()}/mo baseline
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Monthly Savings Velocity Simulator Slider */}
              {selectedGoalRemaining > 0 ? (
                <div>
                  <div className="fold-inner-card" style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', padding: '0.9rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', fontWeight: 700 }}>Savings Velocity Simulator</span>
                      <span className="tabular" style={{ fontSize: '0.82rem', color: 'var(--accent)', fontWeight: 800 }}>
                        {cSign}{Math.round(activeMonthlyRate).toLocaleString()}/mo
                      </span>
                    </div>

                    <input
                      type="range"
                      min="0"
                      max={sliderMax}
                      step={sliderStep}
                      value={activeMonthlyRate}
                      onChange={(e) => setSimulatedMonthlySavings(parseFloat(e.target.value))}
                      style={{
                        width: '100%',
                        accentColor: 'var(--fold-navy-btn)',
                        cursor: 'pointer',
                        height: '6px',
                        borderRadius: '99px',
                        outline: 'none'
                      }}
                    />

                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.62rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                      <span>Slow ({cSign}0)</span>
                      <span>Target ({cSign}{selectedGoalRequiredPerMonth.toLocaleString()})</span>
                      <span>Fast ({cSign}{sliderMax.toLocaleString()})</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', background: 'var(--semantic-positive-bg)', padding: '0.7rem 0.9rem', borderRadius: '14px', border: '1px solid var(--semantic-positive-border)', fontSize: '0.78rem', fontWeight: 700, color: 'var(--semantic-positive)' }}>
                  <Check size={15} />
                  <span>Target fully achieved!</span>
                </div>
              )}

              {/* Share contribution analysis */}
              {!isSolo && selectedGoal.type !== 'personal' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Contributions Split</span>
                  <div>
                    <div className="fold-inner-card" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', padding: 0, overflow: 'hidden' }}>
                      <div style={{ padding: '0.75rem 0.95rem' }}>
                        <span style={{ fontSize: '0.64rem', color: 'var(--text-muted)', display: 'block', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>{household.nameA}</span>
                        <FoldAmount value={Math.round(selectedGoalTotalA)} sign="" overridePrecision={0} fontSize="1rem" color="var(--text-primary)" />
                      </div>
                      <div style={{ padding: '0.75rem 0.95rem', borderLeft: '1px solid var(--fold-divider)' }}>
                        <span style={{ fontSize: '0.64rem', color: 'var(--text-muted)', display: 'block', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>{household.nameB}</span>
                        <FoldAmount value={Math.round(selectedGoalTotalB)} sign="" overridePrecision={0} fontSize="1rem" color="var(--accent)" />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Inline Contribution Form when active */}
              {isGoalDetailContributing && (
                <div style={{ borderTop: '1px solid var(--fold-divider)', paddingTop: '1rem', marginTop: '0.15rem' }}>
                  <form onSubmit={(e) => handleGoalDetailAddContribution(e, selectedGoal.id)} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)' }}>New Contribution</span>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                      {/* Amount Input Card */}
                      <div style={{
                        background: 'var(--bg-card)',
                        border: '1px solid var(--border-color)',
                        borderRadius: 'var(--radius-md)',
                        padding: '0.15rem 0.85rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem'
                      }}>
                        <input
                          type="number"
                          placeholder={`Amount (${currency})`}
                          value={goalDetailContribAmount}
                          onChange={(e) => setGoalDetailContribAmount(e.target.value)}
                          style={{
                            flex: 1,
                            background: 'none',
                            border: 'none',
                            outline: 'none',
                            color: 'var(--text-primary)',
                            fontSize: '0.88rem',
                            fontWeight: 600,
                            padding: '0.65rem 0',
                            fontFamily: 'var(--font-sans)'
                          }}
                          required
                        />
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem', fontWeight: 700 }}>{currency}</span>
                      </div>

                      {/* Contributor Chip Row */}
                      {!isSolo && selectedGoal.type !== 'personal' && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                          <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600, minWidth: '64px', flexShrink: 0 }}>
                            By Partner
                          </span>
                          <div style={{ display: 'flex', gap: '0.4rem', flex: 1 }}>
                            {(['A', 'B'] as const).map((key) => {
                              const active = goalDetailContributor === key;
                              return (
                                <button
                                  key={key}
                                  type="button"
                                  onClick={() => setGoalDetailContributor(key)}
                                  style={{ ...appChipStyle(active), flex: 1 }}
                                >
                                  {active && <Check size={12} />}
                                  <span>{key === 'A' ? household.nameA : household.nameB}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.25rem' }}>
                      <button type="submit" className="fold-pill-navy" style={{ flex: 1.5, padding: '0.68rem', fontSize: '0.82rem', justifyContent: 'center' }}>
                        Save
                      </button>
                      <button type="button" className="fold-pill-slate" onClick={() => setIsGoalDetailContributing(false)} style={{ flex: 1, padding: '0.68rem', fontSize: '0.82rem', justifyContent: 'center' }}>
                        Cancel
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* Contribution History list */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Contribution History</span>
                {selectedGoal.contributions.length === 0 ? (
                  <p style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontStyle: 'italic', margin: 0 }}>No contributions recorded yet.</p>
                ) : (
                  <div>
                    <div className="fold-inner-card" style={{ padding: '0 0.85rem', maxHeight: '140px', overflowY: 'auto' }}>
                      {selectedGoal.contributions.map((c, idx) => (
                        <div
                          key={c.id}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            fontSize: '0.76rem',
                            borderTop: idx > 0 ? '1px solid var(--fold-divider)' : 'none',
                            padding: '0.55rem 0',
                            alignItems: 'center'
                          }}
                        >
                          <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{c.contributor === 'A' ? household.nameA : household.nameB}</span>
                          <span style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>{c.date}</span>
                          <span className="tabular" style={{ fontWeight: 700, color: 'var(--semantic-positive)' }}>+{cSign}{c.amount.toLocaleString()}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Sticky Thumb-Zone Actions (Add Contribution + Delete Goal) */}
              {!isGoalDetailContributing && (
                <div className="fold-sheet-sticky-footer">
                  <button
                    type="button"
                    className="fold-pill-navy"
                    onClick={() => {
                      setIsGoalDetailContributing(true);
                      setGoalDetailContributor(currentUser);
                    }}
                    style={{ flex: 1, padding: '0.74rem 1rem', fontSize: '0.84rem', justifyContent: 'center', gap: '0.35rem' }}
                  >
                    <Plus size={15} />
                    <span>Add Contribution</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const confirm = await showConfirm(
                        'Delete Savings Goal',
                        `Are you sure you want to delete the savings goal "${selectedGoal.name}"? This action is permanent and will delete all associated contribution history.`,
                        'Delete',
                        'Cancel',
                        true
                      );
                      if (confirm) {
                        deleteSavingsGoal(selectedGoal.id);
                        setSelectedSavingsGoalId(null);
                        setIsGoalDetailContributing(false);
                      }
                    }}
                    style={{
                      width: '42px',
                      height: '42px',
                      padding: 0,
                      flexShrink: 0,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: '50%',
                      color: 'var(--semantic-negative)',
                      border: '1px solid var(--semantic-negative-border)',
                      background: 'var(--semantic-negative-bg)',
                      cursor: 'pointer'
                    }}
                    aria-label="Delete Goal"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              )}
            </div>
          );
        })()}
      </div>

      {/* SUBSCRIPTION DETAIL BOTTOM SHEET */}
      <div
        className={`bottom-sheet-backdrop ${selectedDetailRec ? 'show' : ''}`}
        onClick={() => setSelectedDetailRec(null)}
      />
      <div className={`bottom-sheet-panel ${selectedDetailRec ? 'show' : ''}`} style={{ maxHeight: '90%', paddingBottom: '2.5rem' }}>
        <div className="bottom-sheet-grab" />
        {selectedDetailRec && (() => {
          const isDetailRecPaid = expenses.some(e =>
            e.date.startsWith(currentCalendarMonth) &&
            (e.title.toLowerCase().includes(selectedDetailRec.title.toLowerCase()) ||
              selectedDetailRec.title.toLowerCase().includes(e.title.toLowerCase()))
          );
          const targetDetailMonth = isDetailRecPaid ? getNextMonthStr(currentCalendarMonth) : currentCalendarMonth;
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem', padding: '0.35rem 0.15rem' }}>
            <div className="fold-sheet-header" style={{ marginBottom: '0.15rem' }}>
              <button
                type="button"
                onClick={() => setSelectedDetailRec(null)}
                aria-label="Close recurring detail"
                className="fold-circle-close-btn"
              >
                <X size={16} />
              </button>
              <div className="fold-sheet-title-wrap" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.28rem' }}>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                  {(() => {
                    const detailCatIcon = categories.find(c => c.id === selectedDetailRec.category)?.icon;
                    const resolvedDetailIcon = resolveItemIcon(selectedDetailRec, detailCatIcon);
                    if (isBrandIconKey(resolvedDetailIcon) || selectedDetailRec.icon) {
                      return <CategoryIcon icon={resolvedDetailIcon} size={18} color="var(--text-primary)" />;
                    }
                    return null;
                  })()}
                  <h3 className="fold-sheet-title">{selectedDetailRec.title}</h3>
                </div>
                <span className="fold-tag-pill" style={{
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  padding: '0.14rem 0.52rem',
                  background: selectedDetailRec.isActive ? 'var(--semantic-positive-bg)' : 'var(--semantic-negative-bg)',
                  borderColor: selectedDetailRec.isActive ? 'var(--semantic-positive-border)' : 'var(--semantic-negative-border)',
                  color: selectedDetailRec.isActive ? 'var(--semantic-positive)' : 'var(--semantic-negative)'
                }}>
                  {selectedDetailRec.isActive ? 'Active' : 'Paused'}
                </span>
              </div>
              <span style={{ width: '36px' }} />
            </div>

            {/* Details Grid */}
            <div>
              <div className="fold-inner-card" style={{ padding: '0 0.95rem', display: 'flex', flexDirection: 'column' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem', padding: '0.75rem 0' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Type</span>
                  <span style={{ fontWeight: 700, color: 'var(--text-primary)', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                    {selectedDetailRec.type === 'Subscription' ? <CreditCard size={13} /> : <Receipt size={13} />}
                    {selectedDetailRec.type || 'Subscription'}
                  </span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem', padding: '0.75rem 0', borderTop: '1px solid var(--fold-divider)' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Category</span>
                  <span style={{ fontWeight: 700, color: 'var(--text-primary)', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    {getCategoryIcon(selectedDetailRec.category, 14, 'var(--text-primary)')}
                    <span>{getCategoryName(selectedDetailRec.category)}</span>
                  </span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem', padding: '0.75rem 0', borderTop: '1px solid var(--fold-divider)' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Commitment Amount</span>
                  <FoldAmount value={selectedDetailRec.amount} sign="" overridePrecision={0} fontSize="0.92rem" color="var(--text-primary)" />
                </div>

                {!isSolo && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem', padding: '0.75rem 0', borderTop: '1px solid var(--fold-divider)' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Split Method</span>
                    <span style={{ fontWeight: 700, color: 'var(--accent)', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                      <GitFork size={12} />
                      {selectedDetailRec.splitMethod === 'equal' ? 'Equal' :
                        selectedDetailRec.splitMethod === 'income' ? 'Income-Based' :
                        selectedDetailRec.splitMethod === 'none' ? 'No Split' : 'Custom'}
                    </span>
                  </div>
                )}

                {!isSolo && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem', padding: '0.75rem 0', borderTop: '1px solid var(--fold-divider)' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Who Pays</span>
                    <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                      {selectedDetailRec.paidBy === 'A' ? household.nameA : household.nameB} Pays
                    </span>
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem', padding: '0.75rem 0', borderTop: '1px solid var(--fold-divider)' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Next Due Date</span>
                  <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                    {getFormattedDueDateOnly(selectedDetailRec.dueDateDay, targetDetailMonth)}
                  </span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem', padding: '0.75rem 0', borderTop: '1px solid var(--fold-divider)' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Remaining Days</span>
                  <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                    {getDaysRemainingOnly(selectedDetailRec.dueDateDay, targetDetailMonth)}
                  </span>
                </div>
              </div>
            </div>

            {/* Sticky Thumb-Zone Actions Row */}
            <div className="fold-sheet-sticky-footer">
              {/* Edit button */}
              <button
                type="button"
                className="fold-pill-navy"
                onClick={() => {
                  handleStartEditRecurring(selectedDetailRec);
                  setSelectedDetailRec(null);
                }}
                style={{ flex: 1, padding: '0.74rem 1rem', fontSize: '0.82rem', justifyContent: 'center', gap: '0.4rem' }}
              >
                <Edit2 size={14} />
                <span>Edit Item</span>
              </button>

              {/* Pause/Resume button */}
              {selectedDetailRec.type === 'Subscription' && (
                <button
                  type="button"
                  className="fold-pill-slate"
                  onClick={() => {
                    const isNewActive = !selectedDetailRec.isActive;
                    const pausedAt = isNewActive ? undefined : new Date().toISOString().split('T')[0];
                    editRecurringExpense(selectedDetailRec.id, { isActive: isNewActive, pausedAt });
                    setSelectedDetailRec(prev => prev ? { ...prev, isActive: isNewActive, pausedAt } : null);
                  }}
                  style={{ padding: '0.74rem 0.9rem', fontSize: '0.8rem', justifyContent: 'center', gap: '0.35rem' }}
                >
                  <RefreshCw size={14} />
                  <span>{selectedDetailRec.isActive ? 'Pause' : 'Resume'}</span>
                </button>
              )}

              {/* Delete button */}
              <button
                type="button"
                onClick={async () => {
                  const confirm = await showConfirm(
                    'Delete Recurring Expense',
                    `Delete the recurring item "${selectedDetailRec.title}"?`,
                    'Delete',
                    'Cancel'
                  );
                  if (confirm) {
                    deleteRecurringExpense(selectedDetailRec.id);
                    setSelectedDetailRec(null);
                  }
                }}
                style={{
                  width: '42px',
                  height: '42px',
                  padding: 0,
                  flexShrink: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: '50%',
                  background: 'var(--semantic-negative-bg)',
                  border: '1px solid var(--semantic-negative-border)',
                  color: 'var(--semantic-negative)',
                  cursor: 'pointer'
                }}
                aria-label={selectedDetailRec.type === 'Subscription' ? 'Delete Subscription' : 'Delete Item'}
              >
                <Trash2 size={15} />
              </button>
            </div>
          </div>
        );
      })()}
    </div>

      {/* BILLS CALENDAR BOTTOM SHEET */}
      <div
        className={`bottom-sheet-backdrop ${showCalendarModal ? 'show' : ''}`}
        onClick={() => setShowCalendarModal(false)}
      />
      <div className={`bottom-sheet-panel ${showCalendarModal ? 'show' : ''}`} style={{ maxHeight: '90%', paddingBottom: '2rem' }}>
        <div className="bottom-sheet-grab" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', padding: '0.5rem 0.25rem' }}>
          <div className="fold-sheet-header" style={{ marginBottom: '0.15rem' }}>
            <button
              type="button"
              onClick={() => setShowCalendarModal(false)}
              aria-label="Close bills calendar"
              className="fold-circle-close-btn"
            >
              <X size={16} />
            </button>
            <div className="fold-sheet-title-wrap">
              <h3 className="fold-sheet-title">Bills Calendar</h3>
              <p className="fold-sheet-subtitle">Due dates for active commitments</p>
            </div>
            <span style={{ width: '36px' }} />
          </div>

          {/* Calendar Grid */}
          {renderCalendarGrid()}
        </div>
      </div>

      {/* CASHEW SLIDING BOTTOM SHEET FOR DASHBOARD CUSTOMIZER */}
      <div
        className={`bottom-sheet-backdrop ${showDashboardCustomizer ? 'show' : ''}`}
        onClick={() => setShowDashboardCustomizer(false)}
      />
      <div className={`bottom-sheet-panel ${showDashboardCustomizer ? 'show' : ''}`} style={{ maxHeight: '90%' }}>
        <div className="bottom-sheet-grab" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', padding: '0.5rem 0.25rem' }}>
          <div className="fold-sheet-header" style={{ marginBottom: '0.15rem' }}>
            <button
              type="button"
              onClick={() => setShowDashboardCustomizer(false)}
              aria-label="Close customize home"
              className="fold-circle-close-btn"
            >
              <X size={16} />
            </button>
            <div className="fold-sheet-title-wrap">
              <h3 className="fold-sheet-title">Customize Home</h3>
              <p className="fold-sheet-subtitle">Toggle and reorder widgets on your home screen</p>
            </div>
            <button
              type="button"
              onClick={() => setShowDashboardCustomizer(false)}
              aria-label="Done customizing home"
              className="fold-circle-confirm-btn"
            >
              <Check size={16} />
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem', marginTop: '0.15rem' }}>
            {/* Active Widgets Section */}
            {(() => {
              const isCoupleWidget = (id: string) => id === 'spendingSplit' || id === 'monthlyHighlights' || id === 'netBalances';
              const filteredActiveWidgets = visibleWidgets.filter(wId => !(isSolo && isCoupleWidget(wId)));
              const filteredHiddenWidgets = DASHBOARD_WIDGETS_CONFIG.filter(
                w => !visibleWidgets.includes(w.id) || (isSolo && isCoupleWidget(w.id))
              );

              return (
                <>
                  <div>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', display: 'block', marginBottom: '0.45rem' }}>
                      Active Widgets ({filteredActiveWidgets.length})
                    </span>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      {filteredActiveWidgets.length === 0 ? (
                        <div style={{ padding: '1rem', fontSize: '0.76rem', color: 'var(--text-muted)', textAlign: 'center' }}>
                          No active widgets
                        </div>
                      ) : (
                        filteredActiveWidgets.map((widgetId, index) => {
                          const widget = DASHBOARD_WIDGETS_CONFIG.find(w => w.id === widgetId);
                          if (!widget) return null;
                          return (
                            <div
                              key={widget.id}
                              className="fold-inner-card"
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                padding: '0.75rem 0.85rem',
                                transition: 'all 0.2s ease'
                              }}
                            >
                              <div
                                onClick={() => {
                                  setVisibleWidgets(prev => prev.filter(id => id !== widget.id));
                                }}
                                style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flex: 1, cursor: 'pointer', paddingRight: '0.5rem' }}
                              >
                                <div style={{
                                  width: '18px',
                                  height: '18px',
                                  borderRadius: '6px',
                                  border: '1.5px solid var(--accent)',
                                  background: 'var(--accent)',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  flexShrink: 0
                                }}>
                                  <Check size={11} style={{ color: '#ffffff', strokeWidth: 3.5 }} />
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.1rem' }}>
                                  <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                                    {widget.label}
                                  </span>
                                  <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)' }}>
                                    {widget.desc}
                                  </span>
                                </div>
                              </div>

                              {/* Rearrange buttons */}
                              <div style={{ display: 'flex', gap: '0.25rem', alignItems: 'center', borderLeft: '1px solid var(--fold-divider)', paddingLeft: '0.5rem' }}>
                                <button
                                  type="button"
                                  disabled={index === 0}
                                  onClick={() => {
                                    setVisibleWidgets(prev => {
                                      const next = [...prev];
                                      const actualIdx = next.indexOf(widget.id);
                                      const visualPrevId = filteredActiveWidgets[index - 1];
                                      const actualPrevIdx = next.indexOf(visualPrevId);
                                      if (actualIdx !== -1 && actualPrevIdx !== -1) {
                                        const temp = next[actualIdx];
                                        next[actualIdx] = next[actualPrevIdx];
                                        next[actualPrevIdx] = temp;
                                      }
                                      return next;
                                    });
                                  }}
                                  style={{
                                    background: 'none',
                                    border: 'none',
                                    color: index === 0 ? 'var(--text-muted)' : 'var(--text-secondary)',
                                    opacity: index === 0 ? 0.3 : 1,
                                    cursor: index === 0 ? 'default' : 'pointer',
                                    padding: '0.25rem',
                                    display: 'flex',
                                    alignItems: 'center'
                                  }}
                                >
                                  <ChevronUp size={16} />
                                </button>
                                <button
                                  type="button"
                                  disabled={index === filteredActiveWidgets.length - 1}
                                  onClick={() => {
                                    setVisibleWidgets(prev => {
                                      const next = [...prev];
                                      const actualIdx = next.indexOf(widget.id);
                                      const visualNextId = filteredActiveWidgets[index + 1];
                                      const actualNextIdx = next.indexOf(visualNextId);
                                      if (actualIdx !== -1 && actualNextIdx !== -1) {
                                        const temp = next[actualIdx];
                                        next[actualIdx] = next[actualNextIdx];
                                        next[actualNextIdx] = temp;
                                      }
                                      return next;
                                    });
                                  }}
                                  style={{
                                    background: 'none',
                                    border: 'none',
                                    color: index === filteredActiveWidgets.length - 1 ? 'var(--text-muted)' : 'var(--text-secondary)',
                                    opacity: index === filteredActiveWidgets.length - 1 ? 0.3 : 1,
                                    cursor: index === filteredActiveWidgets.length - 1 ? 'default' : 'pointer',
                                    padding: '0.25rem',
                                    display: 'flex',
                                    alignItems: 'center'
                                  }}
                                >
                                  <ChevronDown size={16} />
                                </button>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>

                  {/* Hidden Widgets Section */}
                  {filteredHiddenWidgets.length > 0 && (
                    <div style={{ marginTop: '0.25rem' }}>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', display: 'block', marginBottom: '0.45rem' }}>
                        Hidden Widgets (Tap to Enable)
                      </span>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                        {filteredHiddenWidgets.map(widget => {
                          const isLocked = isSolo && isCoupleWidget(widget.id);
                          return (
                            <div
                              key={widget.id}
                              className="fold-inner-card"
                              onClick={() => {
                                if (isLocked) return;
                                setVisibleWidgets(prev => {
                                  if (prev.includes(widget.id)) return prev;
                                  return [...prev, widget.id];
                                });
                              }}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                padding: '0.75rem 0.85rem',
                                cursor: isLocked ? 'not-allowed' : 'pointer',
                                transition: 'all 0.2s ease',
                                opacity: isLocked ? 0.5 : 0.85
                              }}
                            >
                              <div style={{
                                width: '18px',
                                height: '18px',
                                borderRadius: '6px',
                                border: '1.5px solid var(--border-color)',
                                background: 'none',
                                marginRight: '0.6rem',
                                flexShrink: 0,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                              }}>
                                {isLocked && <Lock size={10} style={{ color: 'var(--text-muted)' }} />}
                              </div>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.1rem' }}>
                                  <span style={{ fontSize: '0.82rem', fontWeight: 700, color: isLocked ? 'var(--text-muted)' : 'var(--text-primary)' }}>
                                    {widget.label}
                                  </span>
                                  <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)' }}>
                                    {widget.desc} {isLocked && '(Couples only)'}
                                  </span>
                                </div>
                                {isLocked && (
                                  <span className="fold-tag-pill" style={{ marginLeft: '0.5rem', flexShrink: 0 }}>
                                    Couples Only
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        </div>
      </div>

      {/* BOTTOM TAB FLOATING BAR */}
      {!showSettings && !showExpenseForm && !showReportsSheet && !showAddRecForm && !isAddingBucket && editingBucketId === null && selectedDetailBucketId === null && !activeSubScreen && (
        <nav className="bottom-nav">
          {pinnedTabs.map((tabId) => {
            const meta = tabMetadata[tabId];
            if (!meta) return null;
            const IconComp = meta.icon;
            const isActive = activeTab === tabId;
            return (
              <button
                key={tabId}
                className={`nav-item ${isActive ? 'active' : ''}`}
                onClick={() => {
                  triggerHaptic('light');
                  setActiveTab(tabId);
                  setActiveSubScreen(null);
                  setShowSettings(false);
                  setShowReportsSheet(false);
                  setShowExpenseForm(false);
                  setShowAddRecForm(false);
                  setIsAddingBudget(false);
                  setIsAddingSavingsGoal(false);
                  setIsAddingBucket(false);
                  setIsAddingMilestone(false);
                  setIsAddingCategory(false);
                }}
              >
                <IconComp className="nav-icon" />
                <span>{meta.label}</span>
              </button>
            );
          })}

          <button
            className={`nav-item ${activeTab === 'more' ? 'active' : ''}`}
            onClick={() => {
              triggerHaptic('light');
              setActiveTab('more');
              setActiveSubScreen(null);
              setShowSettings(false);
              setShowReportsSheet(false);
              setShowExpenseForm(false);
              setShowAddRecForm(false);
              setIsAddingBudget(false);
              setIsAddingSavingsGoal(false);
              setIsAddingBucket(false);
              setIsAddingMilestone(false);
              setIsAddingCategory(false);
            }}
          >
            <MoreHorizontal className="nav-icon" />
            <span>More</span>
          </button>
        </nav>
      )}

      {/* Archive Warning Modal */}
      {archiveWarningCategoryId && (
        <div
          className="date-picker-overlay show"
          style={{ zIndex: 2000 }}
          onClick={() => setArchiveWarningCategoryId(null)}
        >
          <div
            className="date-picker-modal animate-fade-in"
            style={{
              maxWidth: '380px',
              padding: '1.5rem',
              background: 'var(--bg-sheet)',
              border: 'var(--border-weight, 1px) solid var(--border-color)',
              boxShadow: 'var(--shadow-lg)',
              borderRadius: 'var(--radius-lg)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.65rem', fontFamily: 'var(--font-title)', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <CircleAlert size={18} style={{ color: 'var(--amber)' }} /> Archive Category?
            </h3>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: '1.45', margin: '0.50rem 0' }}>
              Archiving <strong>{getCategoryName(archiveWarningCategoryId)}</strong> will hide it from selection menus when recording new expenses, bills, or budgets.
            </p>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: '1.45', margin: '0.50rem 0' }}>
              All past transactions will still show up with this category name, icon, and color, and will continue to display correctly in your Ledger and Reports.
            </p>
            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1.25rem' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setArchiveWarningCategoryId(null)}
                style={{ flex: 1, padding: '0.55rem', borderRadius: 'var(--radius-full)', fontSize: '0.8rem', fontWeight: 700 }}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  toggleArchiveCategory(archiveWarningCategoryId);
                  if (editingCategoryId === archiveWarningCategoryId) {
                    // Reset editor state and exit editor
                    setEditName('');
                    setEditIcon('🏠');
                    setEditColor('#10b981');
                    setEditingCategoryId(null);
                    setIsAddingCategory(false);
                    setCategorySearchQuery('');
                    setShowFullColorGrid(false);
                  }
                  setArchiveWarningCategoryId(null);
                }}
                style={{ flex: 1, padding: '0.55rem', borderRadius: 'var(--radius-full)', fontSize: '0.8rem', fontWeight: 700, background: 'var(--coral)', border: 'none' }}
              >
                Archive
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Category Editor Bottom Sheet */}
      <div
        className={`bottom-sheet-backdrop ${(isAddingCategory || editingCategoryId !== null) ? 'show' : ''}`}
        style={{ zIndex: 1100 }}
        onClick={() => {
          setEditName('');
          setEditIcon('🏠');
          setEditColor('#10b981');
          setEditingCategoryId(null);
          setIsAddingCategory(false);
          setCategorySearchQuery('');
          setShowFullColorGrid(false);
        }}
      />
      <div
        className={`bottom-sheet-panel ${(isAddingCategory || editingCategoryId !== null) ? 'show' : ''}`}
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '1.25rem',
          paddingBottom: '2.5rem',
          zIndex: 1101,
          maxHeight: '85vh',
          overflowY: 'auto'
        }}
      >
        <div className="bottom-sheet-grab" />
        {renderCreateCategoryScreen()}
      </div>

      {/* Bucket Icon Picker Bottom Sheet */}
      <div
        className={`bottom-sheet-backdrop ${showIconPicker ? 'show' : ''}`}
        style={{ zIndex: 1200 }}
        onClick={() => {
          setShowIconPicker(false);
          setOnSelectIcon(null);
          setOnResetIcon(null);
          setShowIconPickerBrands(false);
          setEmojiSearchQuery('');
        }}
      />
      <div
        className={`bottom-sheet-panel ${showIconPicker ? 'show' : ''}`}
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem',
          paddingBottom: '2.5rem',
          zIndex: 1201,
          maxHeight: '85vh',
          overflowY: 'auto'
        }}
      >
        <div className="bottom-sheet-grab" />

        {/* Select Icon Header */}
        <div className="fold-sheet-header" style={{ marginBottom: 0 }}>
          <button
            type="button"
            className="fold-circle-close-btn"
            aria-label="Close icon picker"
            onClick={() => {
              setShowIconPicker(false);
              setOnSelectIcon(null);
              setOnResetIcon(null);
              setShowIconPickerBrands(false);
              setEmojiSearchQuery('');
            }}
          >
            <X size={16} />
          </button>
          <div className="fold-sheet-title-wrap">
            <h3 className="fold-sheet-title">Select Icon</h3>
          </div>
          {onResetIcon ? (
            <button
              type="button"
              onClick={() => {
                onResetIcon();
                setShowIconPicker(false);
                setOnSelectIcon(null);
                setOnResetIcon(null);
                setShowIconPickerBrands(false);
                setEmojiSearchQuery('');
              }}
              className="fold-pill-slate"
              style={{ padding: '0.28rem 0.62rem', fontSize: '0.7rem', justifySelf: 'end' }}
              title="Reset to automatic icon"
            >
              Auto
            </button>
          ) : (
            <span />
          )}
        </div>

        {/* Streaming & Apps Quick Strip (when customizing an expense or recurring item) */}
        {showIconPickerBrands && !emojiSearchQuery.trim() && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            <span style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Streaming & Apps
            </span>
            <div className="no-scrollbar" style={{ display: 'flex', gap: '0.5rem', overflowX: 'auto', paddingBottom: '0.15rem', scrollbarWidth: 'none' }}>
              {OTT_BRAND_ICONS.map((brand) => {
                const isSelected = pickerIcon === brand;
                return (
                  <button
                    key={brand}
                    type="button"
                    onClick={() => {
                      if (onSelectIcon) {
                        onSelectIcon(brand);
                      }
                      setShowIconPicker(false);
                      setOnSelectIcon(null);
                      setOnResetIcon(null);
                      setShowIconPickerBrands(false);
                      setEmojiSearchQuery('');
                    }}
                    className="fold-icon-squircle hover-scale"
                    style={{
                      width: '44px',
                      height: '44px',
                      cursor: 'pointer',
                      padding: 0,
                      background: isSelected ? 'var(--accent-light)' : undefined,
                      border: isSelected ? '2px solid var(--accent)' : undefined,
                    }}
                    title={brand}
                  >
                    <CategoryIcon icon={brand} size={23} />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Search Bar Container */}
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <div
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              background: 'var(--bg-well)',
              border: 'var(--border-weight, 1px) solid var(--border-color)',
              borderRadius: '12px',
              padding: '0.5rem 0.75rem'
            }}
          >
            <Search size={16} style={{ color: 'var(--text-muted)' }} />
            <input
              id="bucket-emoji-search-input"
              type="text"
              placeholder="Search..."
              value={emojiSearchQuery}
              onChange={(e) => setEmojiSearchQuery(e.target.value)}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--text-primary)',
                fontSize: '0.85rem',
                outline: 'none',
                width: '100%',
                padding: 0
              }}
            />
            {emojiSearchQuery && (
              <button
                type="button"
                onClick={() => setEmojiSearchQuery('')}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 0 }}
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Smiley Button (clears search query and displays categories board) */}
          <button
            type="button"
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '12px',
              background: 'var(--bg-well)',
              border: 'var(--border-weight, 1px) solid var(--border-color)',
              color: 'var(--text-secondary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              padding: 0,
              outline: 'none',
              transition: 'all 0.2s ease'
            }}
            onClick={() => {
              setEmojiSearchQuery('');
              const searchEl = document.getElementById('bucket-emoji-search-input');
              if (searchEl) searchEl.focus();
            }}
            title="Reset search and show emoji board categories"
          >
            <Smile size={18} />
          </button>
        </div>

        {/* Emoji Category Tabs (visible when no active search query) */}
        {!emojiSearchQuery.trim() && (
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              background: 'var(--bg-well)',
              padding: '0.25rem',
              borderRadius: '10px',
              border: 'var(--border-weight, 1px) solid var(--border-color)'
            }}
          >
            {[
              { id: 'smileys', char: '😀' },
              { id: 'food', char: '🍔' },
              { id: 'travel', char: '🚗' },
              { id: 'activities', char: '⚽' },
              { id: 'objects', char: '💡' },
              { id: 'finance', char: '💰' },
              { id: 'lifestyle', char: '🏠' }
            ].map(cat => {
              const isActive = emojiCategoryBucket === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setEmojiCategoryBucket(cat.id as any)}
                  style={{
                    flex: 1,
                    background: isActive ? 'var(--bg-card)' : 'none',
                    border: isActive ? '1px solid var(--border-color)' : '1px solid transparent',
                    borderRadius: '8px',
                    padding: '0.35rem 0',
                    cursor: 'pointer',
                    outline: 'none',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <CategoryIcon icon={cat.char} size={17} color={isActive ? 'var(--text-primary)' : 'var(--text-muted)'} />
                </button>
              );
            })}
          </div>
        )}

        {/* Icon Picker Grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(5, 1fr)',
            gap: '0.6rem',
            maxHeight: '220px',
            overflowY: 'auto',
            padding: '0.25rem',
            scrollbarWidth: 'thin'
          }}
        >
          {bucketGridItems.length === 0 ? (
            <div style={{ gridColumn: 'span 5', textAlign: 'center', padding: '1.5rem', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
              No matching icons found.
            </div>
          ) : (
            bucketGridItems.map(item => {
              const isSelected = pickerIcon === item.iconStr;
              return (
                <button
                  key={item.iconStr}
                  type="button"
                  onClick={() => {
                    if (onSelectIcon) {
                      onSelectIcon(item.iconStr);
                    }
                    setShowIconPicker(false);
                    setOnSelectIcon(null);
                    setOnResetIcon(null);
                    setShowIconPickerBrands(false);
                    setEmojiSearchQuery('');
                  }}
                  className="fold-icon-squircle hover-scale"
                  style={{
                    background: isSelected ? 'var(--accent-light)' : undefined,
                    border: isSelected ? '2px solid var(--accent)' : undefined,
                    height: '52px',
                    cursor: 'pointer',
                    outline: 'none',
                    transition: 'all 0.15s ease',
                    padding: 0,
                  }}
                >
                  <CategoryIcon icon={item.iconStr} size={21} color="var(--text-primary)" />
                </button>
              );
            })
          )}
        </div>
      </div>


      {/* Budget Editor Bottom Sheet */}
      <div
        className={`bottom-sheet-backdrop ${isAddingBudget ? 'show' : ''}`}
        style={{ zIndex: 1100 }}
        onClick={() => {
          setIsAddingBudget(false);
          setBudgetFormConfig(null);
        }}
      />
      <div
        className={`bottom-sheet-panel ${isAddingBudget ? 'show' : ''}`}
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '1.25rem',
          paddingBottom: '2.5rem',
          zIndex: 1101,
          maxHeight: '85vh',
          overflowY: 'auto'
        }}
      >
        <div className="bottom-sheet-grab" />
        {isAddingBudget && (
          <BudgetForm
            selectedMonth={budgetFormMonth}
            config={budgetFormConfig}
            onClose={() => {
              setIsAddingBudget(false);
              setBudgetFormConfig(null);
            }}
          />
        )}
      </div>



      {/* Pinned Tabs Customizer Bottom Sheet */}
      <div
        className={`bottom-sheet-backdrop ${showSettingsCustomizer ? 'show' : ''}`}
        style={{ zIndex: 1100 }}
        onClick={() => setShowSettingsCustomizer(false)}
      />
      <div
        className={`bottom-sheet-panel ${showSettingsCustomizer ? 'show' : ''}`}
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '1.25rem',
          paddingBottom: '2.5rem',
          zIndex: 1101
        }}
      >
        <div className="bottom-sheet-grab" />

        <div className="fold-sheet-header" style={{ marginBottom: '0.15rem' }}>
          <button
            type="button"
            onClick={() => setShowSettingsCustomizer(false)}
            aria-label="Close configure bottom bar"
            className="fold-circle-close-btn"
          >
            <X size={16} />
          </button>
          <div className="fold-sheet-title-wrap">
            <h3 className="fold-sheet-title">Configure Bottom Bar</h3>
          </div>
          <button
            type="button"
            onClick={() => {
              if (tempPinnedTabs.length >= 1 && tempPinnedTabs.length <= 4) {
                setPinnedTabs(tempPinnedTabs);
                setShowSettingsCustomizer(false);
              }
            }}
            disabled={tempPinnedTabs.length < 1 || tempPinnedTabs.length > 4}
            aria-label="Apply pinned tabs"
            className="fold-circle-confirm-btn"
            style={{ opacity: tempPinnedTabs.length < 1 || tempPinnedTabs.length > 4 ? 0.45 : 1 }}
          >
            <Check size={16} />
          </button>
        </div>

        <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.4 }}>
          Select up to 4 screens to pin directly to the bottom navigation bar. Unpinned screens will remain accessible under the More tab.
        </p>

        <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          Select Pinned Screens ({tempPinnedTabs.length}/4)
        </span>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', overflowY: 'auto', maxHeight: '400px' }}>
          {[
            { id: 'dashboard', label: 'Home', desc: 'Financial overview & widgets cockpit' },
            { id: 'ledger', label: 'Summary', desc: 'Complete shared transaction ledger' },
            { id: 'subscriptions', label: 'Recurring', desc: 'Subscriptions obligations calendar' },
            { id: 'savings', label: 'Goals', desc: 'Shared savings targets & milestones' },
            { id: 'budgets', label: 'Budgets', desc: 'Category-wise monthly spending caps' },
            { id: 'buckets', label: UI_TERMINOLOGY.bucketPlural, desc: `Custom group and split sub-${UI_TERMINOLOGY.bucketPluralLower}` },
            { id: 'timeline', label: 'Journey', desc: 'Life milestones & trip logs' },
            { id: 'categories', label: 'Categories', desc: 'Configure custom transaction labels' }
          ].map(tab => {
            const isSelected = tempPinnedTabs.includes(tab.id);
            return (
              <div
                key={tab.id}
                className={`customizer-item ${isSelected ? 'selected' : ''}`}
                onClick={async () => {
                  if (isSelected) {
                    setTempPinnedTabs(prev => prev.filter(id => id !== tab.id));
                  } else {
                    if (tempPinnedTabs.length >= 4) {
                      await showAlert('Limit Reached', 'You can select up to 4 items. Please unselect another item first.');
                      return;
                    }
                    setTempPinnedTabs(prev => [...prev, tab.id]);
                  }
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '0.65rem 0.85rem',
                  borderRadius: '12px',
                  background: isSelected ? 'var(--accent-light)' : 'var(--bg-card)',
                  border: isSelected ? '1.5px solid var(--accent)' : '1px solid var(--border-color)',
                  cursor: 'pointer',
                  transition: 'all 0.2s'
                }}
              >
                <div>
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: isSelected ? 'var(--text-primary)' : 'var(--text-secondary)' }}>{tab.label}</span>
                  <span style={{ display: 'block', fontSize: '0.62rem', color: 'var(--text-muted)' }}>{tab.desc}</span>
                </div>
                <div style={{
                  width: '18px',
                  height: '18px',
                  borderRadius: '6px',
                  border: `1.5px solid ${isSelected ? 'var(--accent)' : 'var(--border-color)'}`,
                  background: isSelected ? 'var(--accent)' : 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  {isSelected && <Check size={11} style={{ color: '#ffffff', strokeWidth: 3.5 }} />}
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setPinnedTabs(tempPinnedTabs);
            setShowSettingsCustomizer(false);
          }}
          disabled={tempPinnedTabs.length < 1 || tempPinnedTabs.length > 4}
          style={{ padding: '0.65rem', fontSize: '0.8rem', borderRadius: 'var(--radius-full)', fontWeight: 700, marginTop: '0.5rem' }}
        >
          Apply Pinned Tabs
        </button>
      </div>

      {/* Recurring Config Bottom Sheet */}
      <div
        className={`bottom-sheet-backdrop ${showRecConfigSheet ? 'show' : ''}`}
        style={{ zIndex: 1100 }}
        onClick={() => setShowRecConfigSheet(false)}
      />
      <div
        className={`bottom-sheet-panel ${showRecConfigSheet ? 'show' : ''}`}
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '1.25rem',
          paddingBottom: '2.5rem',
          zIndex: 1101
        }}
      >
        <div className="bottom-sheet-grab" />

        <div className="fold-sheet-header" style={{ marginBottom: '0.15rem' }}>
          <button
            type="button"
            onClick={() => setShowRecConfigSheet(false)}
            aria-label="Close recurring settings"
            className="fold-circle-close-btn"
          >
            <X size={16} />
          </button>
          <div className="fold-sheet-title-wrap">
            <h3 className="fold-sheet-title">Recurring Settings</h3>
          </div>
          <button
            type="button"
            onClick={() => setShowRecConfigSheet(false)}
            aria-label="Done recurring settings"
            className="fold-circle-confirm-btn"
          >
            <Check size={16} />
          </button>
        </div>

        <div>
          <div className="fold-inner-card" style={{ padding: 0, overflow: 'hidden' }}>
            {/* Toggle: Automatically Pay */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', padding: '0.9rem 1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
                <span style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  Automatically Pay Recurring
                </span>
                <label style={{ position: 'relative', display: 'inline-block', width: '48px', height: '28px', cursor: 'pointer', flexShrink: 0 }}>
                  <input
                    type="checkbox"
                    checked={autoPayRecurring}
                    onChange={(e) => setAutoPayRecurring(e.target.checked)}
                    style={{ opacity: 0, width: 0, height: 0 }}
                  />
                  <span style={{
                    position: 'absolute',
                    cursor: 'pointer',
                    top: 0, left: 0, right: 0, bottom: 0,
                    backgroundColor: autoPayRecurring ? 'var(--fold-navy-btn)' : 'var(--fold-tray-bg)',
                    transition: '0.22s ease',
                    borderRadius: '9999px'
                  }}>
                    <span style={{
                      position: 'absolute',
                      height: '22px',
                      width: '22px',
                      left: autoPayRecurring ? '23px' : '3px',
                      bottom: '3px',
                      backgroundColor: '#ffffff',
                      transition: '0.22s ease',
                      borderRadius: '50%',
                      boxShadow: '0 1px 3px rgba(0,0,0,0.2)'
                    }} />
                  </span>
                </label>
              </div>
              <p style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.35 }}>
                Automatically log recurring payments to the ledger on or after their due date.
              </p>
            </div>

            {/* Dropdown: Paid Date Selector */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', padding: '0.9rem 1rem', borderTop: '1px solid var(--fold-divider)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
                <span style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  Paid Date Selection
                </span>

                <div style={{
                  position: 'relative',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  background: 'var(--fold-slate-btn)',
                  color: 'var(--text-primary)',
                  padding: '0.38rem 0.78rem',
                  borderRadius: '10px',
                  fontSize: '0.76rem',
                  fontWeight: 700
                }}>
                  <select
                    value={recurringPaidDateType}
                    onChange={(e) => setRecurringPaidDateType(e.target.value as 'current' | 'due')}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      opacity: 0,
                      width: '100%',
                      height: '100%',
                      cursor: 'pointer',
                      fontFamily: 'inherit'
                    }}
                  >
                    <option value="current">Current Date</option>
                    <option value="due">Due Date</option>
                  </select>
                  <span>{recurringPaidDateType === 'due' ? 'Due Date' : 'Current Date'}</span>
                  <ChevronDown size={13} />
                </div>
              </div>
              <p style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.35 }}>
                Choose which date is recorded in the ledger when recurring bills are paid.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* FAB Quick Actions Bottom Sheet */}
      <div
        className={`bottom-sheet-backdrop ${showFabActionsSheet ? 'show' : ''}`}
        style={{ zIndex: 1100 }}
        onClick={() => setShowFabActionsSheet(false)}
      />
      <div
        className={`bottom-sheet-panel ${showFabActionsSheet ? 'show' : ''}`}
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '1.25rem',
          paddingBottom: '2.5rem',
          zIndex: 1101
        }}
      >
        <div className="bottom-sheet-grab" />

        <div className="fold-sheet-header" style={{ marginBottom: '0.15rem' }}>
          <button
            type="button"
            onClick={() => setShowFabActionsSheet(false)}
            aria-label="Close quick actions"
            className="fold-circle-close-btn"
          >
            <X size={16} />
          </button>
          <div className="fold-sheet-title-wrap">
            <h3 className="fold-sheet-title">Quick Actions</h3>
            <p className="fold-sheet-subtitle">Log transactions, savings, budgets, and more</p>
          </div>
          <span style={{ width: '36px' }} />
        </div>

        <div style={{ maxHeight: '62vh', overflowY: 'auto' }}>
          <div className="fold-inner-card" style={{ padding: 0, overflow: 'hidden' }}>
            {[
              {
                label: 'Add Expense',
                desc: 'Log a new shared or personal transaction',
                icon: <Receipt size={17} style={{ color: 'var(--text-primary)' }} />,
                onClick: () => {
                  setShowFabActionsSheet(false);
                  if (selectedDetailBucketId !== null) {
                    setEditExpenseId(undefined);
                    setPrefilledExpenseData({ bucketId: selectedDetailBucketId } as any);
                    setShowExpenseForm(true);
                  } else {
                    triggerAddExpense();
                  }
                }
              },
              {
                label: 'Log Savings Deposit',
                desc: 'Add funds to an active savings target',
                icon: <PiggyBank size={17} style={{ color: 'var(--text-primary)' }} />,
                onClick: () => {
                  setShowFabActionsSheet(false);
                  setDepositGoalId(savingsGoals[0]?.id || '');
                  setDepositAmount('');
                  setDepositContributor(currentUser);
                  setDepositDate(new Date().toISOString().split('T')[0]);
                  setShowSavingsDepositForm(true);
                }
              },
              {
                label: 'New Savings Target',
                desc: 'Set up a new savings target or goal',
                icon: <Compass size={17} style={{ color: 'var(--text-primary)' }} />,
                onClick: () => {
                  setShowFabActionsSheet(false);
                  setIsAddingSavingsGoal(true);
                }
              },
              {
                label: 'Add Category Budget',
                desc: 'Configure spending limits for a category',
                icon: <LineChart size={17} style={{ color: 'var(--text-primary)' }} />,
                onClick: () => {
                  setShowFabActionsSheet(false);
                  setIsAddingBudget(true);
                }
              },
              {
                label: 'Create Space',
                desc: 'Organize trips or shared spending categories',
                icon: <FolderHeart size={17} style={{ color: 'var(--text-primary)' }} />,
                onClick: () => {
                  setShowFabActionsSheet(false);
                  setIsAddingBucket(true);
                }
              },
              {
                label: 'Add Recurring Bill',
                desc: 'Set up a recurring utility, rent, or service bill',
                icon: <RefreshCw size={17} style={{ color: 'var(--text-primary)' }} />,
                onClick: () => {
                  setShowFabActionsSheet(false);
                  setEditingRecId(null);
                  setRecTitle('');
                  setRecAmount('');
                  setRecDueDate(new Date().toISOString().split('T')[0]);
                  setRecPaidBy(currentUser);
                  setRecSplitMethod('equal');
                  setRecFrequency('monthly');
                  setRecType('Subscription');
                  setShowAddRecForm(true);
                }
              },
              {
                label: 'Add Milestone',
                desc: 'Log key events or financial goals on timeline',
                icon: <Calendar size={17} style={{ color: 'var(--text-primary)' }} />,
                onClick: () => {
                  setShowFabActionsSheet(false);
                  setIsAddingMilestone(true);
                }
              },
              {
                label: 'Add Category',
                desc: 'Create a custom category with icon and label',
                icon: <Tag size={17} style={{ color: 'var(--text-primary)' }} />,
                onClick: () => {
                  setShowFabActionsSheet(false);
                  setEditingCategoryId(null);
                  setEditName('');
                  setEditIcon('🏠');
                  setEditColor('#2e8cff');
                  setIsAddingCategory(true);
                  setCategorySearchQuery('');
                  setShowFullColorGrid(false);
                }
              }
            ].map((action, idx) => (
              <div
                key={action.label}
                onClick={action.onClick}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '0.78rem 0.9rem',
                  borderTop: idx > 0 ? '1px solid var(--fold-divider)' : 'none',
                  cursor: 'pointer',
                  transition: 'background 0.15s ease',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <div className="fold-icon-squircle" style={{ width: '36px', height: '36px', flexShrink: 0 }}>
                    {action.icon}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.08rem' }}>
                    <span style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--text-primary)' }}>{action.label}</span>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>{action.desc}</span>
                  </div>
                </div>
                <ChevronRight size={16} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ACTIVITY NOTIFICATIONS DRAWER BOTTOM SHEET */}
      <div
        className={`bottom-sheet-backdrop ${showNotificationsDrawer ? 'show' : ''}`}
        style={{ zIndex: 1300 }}
        onClick={() => setShowNotificationsDrawer(false)}
      />
      <div className={`bottom-sheet-panel ${showNotificationsDrawer ? 'show' : ''}`} style={{ height: '80vh', maxHeight: '90%', display: 'flex', flexDirection: 'column', zIndex: 1301 }}>
        <div className="bottom-sheet-grab" />
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, padding: '0.5rem 0.25rem', overflow: 'hidden' }}>
          {/* Header */}
          <div className="fold-sheet-header" style={{ marginBottom: '1rem', flexShrink: 0 }}>
            <button
              type="button"
              onClick={() => setShowNotificationsDrawer(false)}
              aria-label="Close notifications"
              className="fold-circle-close-btn"
            >
              <X size={16} />
            </button>
            <div className="fold-sheet-title-wrap">
              <h3 className="fold-sheet-title">Activity Notifications</h3>
              <p className="fold-sheet-subtitle">Real-time updates from your partner</p>
            </div>
            <button
              type="button"
              onClick={() => setShowNotificationsDrawer(false)}
              aria-label="Done notifications"
              className="fold-circle-confirm-btn"
            >
              <Check size={16} />
            </button>
          </div>

          {/* Action buttons (Mark all read, Clear) */}
          {userNotifications.length > 0 && (
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem', flexShrink: 0 }}>
              <button
                type="button"
                onClick={markAllNotificationsAsRead}
                className="fold-pill-slate"
                style={{ flex: 1, padding: '0.48rem', fontSize: '0.74rem', justifyContent: 'center', gap: '0.3rem' }}
              >
                <Check size={14} />
                <span>Mark all read</span>
              </button>
              <button
                type="button"
                onClick={clearAllNotifications}
                style={{
                  flex: 1,
                  padding: '0.48rem',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  borderRadius: 'var(--radius-full)',
                  background: 'var(--semantic-negative-bg)',
                  border: '1px solid var(--semantic-negative-border)',
                  color: 'var(--semantic-negative)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.3rem',
                  cursor: 'pointer'
                }}
              >
                <Trash2 size={14} />
                <span>Clear all</span>
              </button>
            </div>
          )}

          {/* Notifications List */}
          <div className="no-scrollbar" style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.65rem', paddingBottom: '2.5rem' }}>
            {userNotifications.length === 0 ? (
              <div className="fold-inner-card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '2.5rem 1.5rem', gap: '0.55rem', marginTop: '0.5rem' }}>
                <div className="fold-icon-squircle" style={{ width: '44px', height: '44px' }}>
                  <Bell size={20} style={{ color: 'var(--text-secondary)' }} />
                </div>
                <span style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--text-primary)' }}>All caught up!</span>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textAlign: 'center' }}>No new activity notifications from your partner.</span>
              </div>
            ) : (
              <div>
                <div className="fold-inner-card" style={{ padding: 0, overflow: 'hidden' }}>
                  {userNotifications.map((n, idx) => (
                    <SwipeableNotificationCard
                      key={n.id}
                      notification={n}
                      showDivider={idx > 0}
                      onDelete={deleteNotification}
                      onClick={() => {
                    markNotificationAsRead(n.id);
                    let meta = n.meta;
                    if (typeof meta === 'string') {
                      try {
                        meta = JSON.parse(meta);
                      } catch (err) {
                        console.error("Failed to parse metadata JSON string:", err);
                      }
                    }

                    if (meta?.expenseId) {
                      setEditExpenseId(meta.expenseId);
                      setPrefilledExpenseData(undefined);
                      setShowExpenseForm(true);
                      setActiveTab('ledger');
                      setActiveSubScreen(null);
                    } else if (meta?.goalId) {
                      setActiveTab('savings');
                      setActiveSubScreen(null);
                      setSelectedSavingsGoalId(meta.goalId);
                    } else if (meta?.url) {
                      const resolvedUrl = new URL(meta.url, window.location.href);
                      const urlParams = resolvedUrl.searchParams;
                      if (urlParams.get('prefill') === 'true') {
                        const amount = parseFloat(urlParams.get('amount') || '0');
                        const title = urlParams.get('title') || '';
                        const category = urlParams.get('category') || '';
                        const originalAmount = urlParams.get('originalAmount') ? parseFloat(urlParams.get('originalAmount') || '0') : undefined;
                        const originalCurrency = urlParams.get('originalCurrency') || undefined;
                        const exchangeRate = urlParams.get('exchangeRate') ? parseFloat(urlParams.get('exchangeRate') || '1') : undefined;
                        const recurringExpenseId = urlParams.get('recurringExpenseId') || undefined;

                        let notifDate: string | undefined = urlParams.get('date') || (meta as any)?.date;
                        if (!notifDate && n.timestamp) {
                          const d = new Date(n.timestamp);
                          if (!isNaN(d.getTime())) {
                            const year = d.getFullYear();
                            const month = String(d.getMonth() + 1).padStart(2, '0');
                            const day = String(d.getDate()).padStart(2, '0');
                            notifDate = `${year}-${month}-${day}`;
                          }
                        }

                        setPrefilledExpenseData({
                          amount,
                          title,
                          category,
                          date: notifDate,
                          originalAmount,
                          originalCurrency,
                          exchangeRate,
                          recurringExpenseId,
                          isRecurring: !!recurringExpenseId
                        });
                        setEditExpenseId(undefined);
                        setShowExpenseForm(true);
                      } else if (urlParams.get('editId')) {
                        const editId = urlParams.get('editId');
                        if (editId) {
                          setEditExpenseId(editId);
                          setPrefilledExpenseData(undefined);
                          setShowExpenseForm(true);
                        }
                      }
                    } else if ((meta as any)?.prefill || (meta as any)?.amount) {
                      let notifDate: string | undefined = (meta as any)?.date;
                      if (!notifDate && n.timestamp) {
                        const d = new Date(n.timestamp);
                        if (!isNaN(d.getTime())) {
                          const year = d.getFullYear();
                          const month = String(d.getMonth() + 1).padStart(2, '0');
                          const day = String(d.getDate()).padStart(2, '0');
                          notifDate = `${year}-${month}-${day}`;
                        }
                      }
                      setPrefilledExpenseData({
                        amount: (meta as any)?.amount || 0,
                        title: (meta as any)?.title || '',
                        category: (meta as any)?.category || '',
                        date: notifDate,
                        originalAmount: (meta as any)?.originalAmount,
                        originalCurrency: (meta as any)?.originalCurrency,
                        exchangeRate: (meta as any)?.exchangeRate,
                        recurringExpenseId: (meta as any)?.recurringExpenseId,
                        isRecurring: !!(meta as any)?.recurringExpenseId
                      });
                      setEditExpenseId(undefined);
                      setShowExpenseForm(true);
                    }
                    setShowNotificationsDrawer(false);
                  }}
                />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      {/* Custom Global overlays */}
      {/* Manual Exchange Rate Override Dialog */}
      {editingRateCode && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(12, 13, 18, 0.6)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000 }}>
          <div style={{ background: 'var(--bg-sheet)', width: '90%', maxWidth: '340px', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem', borderRadius: 'var(--radius-lg)', border: 'var(--border-weight, 1.5px) solid var(--border-color)', boxShadow: 'var(--shadow-lg)', animation: 'dialogReveal 0.22s cubic-bezier(0.34, 1.56, 0.64, 1) forwards' }}>
            <h4 style={{ fontSize: '1.15rem', fontWeight: 700, margin: 0, color: 'var(--text-primary)', fontFamily: 'var(--font-title)' }}>Override Exchange Rate</h4>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.4 }}>
              Set exchange rate for 1 {household.primaryCurrencyCode || 'INR'}:
            </p>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', background: 'var(--bg-well)', padding: '0.65rem 0.85rem', borderRadius: 'var(--radius-md)', border: 'var(--border-weight, 1px) solid var(--border-color)' }}>
              <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>1 {household.primaryCurrencyCode || 'INR'} =</span>
              <input
                type="number"
                step="any"
                value={editingRateValue}
                onChange={(e) => setEditingRateValue(e.target.value)}
                style={{ flex: 1, background: 'none', border: 'none', outline: 'none', color: 'var(--text-primary)', fontSize: '0.95rem', fontFamily: 'var(--font-sans)', fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}
                autoFocus
              />
              <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--accent)' }}>{editingRateCode}</span>
            </div>
            <div style={{ display: 'flex', gap: '0.65rem', justifyContent: 'flex-end', marginTop: '0.25rem' }}>
              <button
                type="button"
                onClick={() => setEditingRateCode(null)}
                className="btn btn-secondary"
                style={{ padding: '0.6rem 1.25rem', fontSize: '0.82rem', borderRadius: 'var(--radius-md)', fontWeight: 600 }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const val = parseFloat(editingRateValue);
                  if (!isNaN(val) && val > 0) {
                    updateExchangeRate(editingRateCode, val);
                    setEditingRateCode(null);
                  } else {
                    await showAlert('Validation Error', 'Please enter a valid rate greater than 0');
                  }
                }}
                className="btn btn-primary"
                style={{ padding: '0.6rem 1.25rem', fontSize: '0.82rem', borderRadius: 'var(--radius-md)', background: 'var(--accent)', fontWeight: 600 }}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Custom Currency Dialog */}
      {isAddingCustomRate && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(12, 13, 18, 0.6)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000 }}>
          <div style={{ background: 'var(--bg-sheet)', width: '90%', maxWidth: '340px', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem', borderRadius: 'var(--radius-lg)', border: 'var(--border-weight, 1.5px) solid var(--border-color)', boxShadow: 'var(--shadow-lg)', animation: 'dialogReveal 0.22s cubic-bezier(0.34, 1.56, 0.64, 1) forwards' }}>
            <h4 style={{ fontSize: '1.15rem', fontWeight: 700, margin: 0, color: 'var(--text-primary)', fontFamily: 'var(--font-title)' }}>Add Custom Currency</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              <label style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Currency Code (3 letter ISO)</label>
              <input
                type="text"
                placeholder="e.g. THB"
                value={newRateCode}
                onChange={(e) => setNewRateCode(e.target.value.toUpperCase().slice(0, 3))}
                style={{ background: 'var(--bg-well)', border: 'var(--border-weight, 1px) solid var(--border-color)', borderRadius: 'var(--radius-md)', padding: '0.65rem 0.85rem', color: 'var(--text-primary)', fontSize: '0.9rem', outline: 'none' }}
                autoFocus
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              <label style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Exchange Rate (relative to 1 {household.primaryCurrencyCode || 'INR'})</label>
              <input
                type="number"
                step="any"
                placeholder="e.g. 0.44"
                value={newRateValue}
                onChange={(e) => setNewRateValue(e.target.value)}
                style={{ background: 'var(--bg-well)', border: 'var(--border-weight, 1px) solid var(--border-color)', borderRadius: 'var(--radius-md)', padding: '0.65rem 0.85rem', color: 'var(--text-primary)', fontSize: '0.9rem', outline: 'none', fontFamily: 'var(--font-sans)', fontVariantNumeric: 'tabular-nums' }}
              />
            </div>
            <div style={{ display: 'flex', gap: '0.65rem', justifyContent: 'flex-end', marginTop: '0.25rem' }}>
              <button
                type="button"
                onClick={() => setIsAddingCustomRate(false)}
                className="btn btn-secondary"
                style={{ padding: '0.6rem 1.25rem', fontSize: '0.82rem', borderRadius: 'var(--radius-md)', fontWeight: 600 }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (newRateCode.length !== 3) {
                    await showAlert('Validation Error', 'Currency code must be exactly 3 characters.');
                    return;
                  }
                  const val = parseFloat(newRateValue);
                  if (isNaN(val) || val <= 0) {
                    await showAlert('Validation Error', 'Please enter a valid rate greater than 0.');
                    return;
                  }
                  updateExchangeRate(newRateCode, val);
                  setIsAddingCustomRate(false);
                  setNewRateCode('');
                  setNewRateValue('');
                }}
                className="btn btn-primary"
                style={{ padding: '0.6rem 1.25rem', fontSize: '0.82rem', borderRadius: 'var(--radius-md)', background: 'var(--accent)', fontWeight: 600 }}
              >
                Add
              </button>
            </div>
          </div>
        </div>
      )}
      <CustomDialog />
      <DatePickerSheet />
    </div>
  );
};

// ==========================================
// 1. PREMIUM AUTHENTICATION SCREEN
// ==========================================

interface AuthScreenProps {
  signUp: (email: string, password: string, displayName: string) => Promise<{ data: any; error: any }>;
  signIn: (email: string, password: string) => Promise<{ error: any }>;
  signInWithGoogle: () => Promise<{ error: any }>;
  setIsLocalMode: (val: boolean) => void;
  loadDemoData: () => void;
}

const AuthScreen: React.FC<AuthScreenProps> = ({ signUp, signIn, signInWithGoogle, setIsLocalMode, loadDemoData }) => {
  const { showAlert } = useApp();
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!email || !password || (isSignUp && !displayName)) {
      const msg = 'Please fill in all required fields.';
      setErrorMsg(msg);
      await showAlert('Validation Error', msg);
      return;
    }
    setLoading(true);
    try {
      if (isSignUp) {
        const { data, error } = await signUp(email, password, displayName);
        if (error) {
          setErrorMsg(error.message);
          await showAlert('Registration Failed', error.message || 'An error occurred during registration.');
        } else if (data?.user && !data?.session) {
          await showAlert('Registration Successful', 'Please check your email inbox and click the verification link to activate your account before logging in. ✉️');
          setIsSignUp(false); // Switch to login view
        }
      } else {
        const { error } = await signIn(email, password);
        if (error) {
          setErrorMsg(error.message);
          await showAlert('Login Failed', error.message || 'Invalid credentials or connection error.');
        }
      }
    } catch (err: any) {
      const errMsg = err.message || 'Authentication failed.';
      setErrorMsg(errMsg);
      await showAlert('Error', errMsg);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const { error } = await signInWithGoogle();
      if (error) {
        setErrorMsg(error.message);
        await showAlert('Google Login Failed', error.message || 'An error occurred during Google authentication.');
      }
    } catch (err: any) {
      const errMsg = err.message || 'Google login failed.';
      setErrorMsg(errMsg);
      await showAlert('Error', errMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mobile-shell" style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '1.5rem 1.1rem',
      backgroundColor: 'var(--bg-app)',
      height: '100dvh',
      position: 'relative',
      overflowY: 'auto',
      WebkitOverflowScrolling: 'touch',
      scrollbarWidth: 'none'
    }}>
      <style>{`
        .auth-input {
          background: none;
          border: none;
          border-bottom: var(--border-weight, 1px) solid var(--border-color);
          color: var(--text-primary);
          font-size: 0.85rem;
          padding: 0.35rem 0;
          outline: none;
          width: 100%;
          transition: border-color 0.25s ease;
        }
        .auth-input:focus {
          border-bottom-color: var(--accent) !important;
        }
        .google-btn {
          background: var(--bg-card);
          border: var(--border-weight, 1px) solid var(--border-color);
          color: var(--text-primary);
          padding: 0.55rem;
          border-radius: var(--radius-full);
          font-size: 0.75rem;
          font-weight: 700;
          width: 100%;
          display: flex;
          alignItems: center;
          justifyContent: center;
          gap: 0.65rem;
          cursor: pointer;
          transition: all 0.2s ease;
        }
        .google-btn:hover {
          background: var(--bg-opacity-04);
          border-color: var(--text-muted);
        }
        .privacy-card {
          transition: all 0.25s ease;
        }
        .privacy-card:hover {
          transform: translateY(-1px);
          border-color: var(--primary) !important;
          background: linear-gradient(135deg, rgba(212, 149, 39, 0.12) 0%, rgba(212, 149, 39, 0.05) 100%) !important;
          box-shadow: 0 4px 12px rgba(212, 149, 39, 0.06);
        }
      `}</style>

      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '0.35rem',
        marginTop: '0.25rem',
        marginBottom: '0.85rem',
        textAlign: 'center',
        flexShrink: 0
      }}>
        <HoneylyLogo size={56} />
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.1rem' }}>
          <h1 style={{ margin: 0, fontFamily: "var(--font-title)", fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.03em' }}>honeyly</h1>
          <p style={{ margin: 0, fontSize: '0.72rem', color: 'var(--text-muted)', fontFamily: "var(--font-sans)", fontWeight: 500 }}>Shared Finances, Together</p>
        </div>
      </div>

      {/* Log In / Sign Up Card (Primary Focus, Above the Fold) */}
      <div className="glass-panel" style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '1rem', padding: '1rem 1.1rem', marginBottom: '1.25rem', flexShrink: 0 }}>
        <div style={{ display: 'flex', borderBottom: 'var(--border-weight, 1px) solid var(--border-color)', paddingBottom: '0.4rem' }}>
          <button
            type="button"
            onClick={() => { setIsSignUp(false); setErrorMsg(null); }}
            style={{
              flex: 1,
              background: 'none',
              border: 'none',
              fontFamily: 'var(--font-sans)',
              fontSize: '0.82rem',
              fontWeight: 700,
              color: !isSignUp ? 'var(--accent)' : 'var(--text-muted)',
              padding: '0.4rem 0',
              cursor: 'pointer',
              letterSpacing: '0.01em',
              borderBottom: !isSignUp ? '2px solid var(--accent)' : '2px solid transparent',
              marginBottom: '-0.45rem',
              transition: 'all 0.2s ease'
            }}
          >
            Log In
          </button>
          <button
            type="button"
            onClick={() => { setIsSignUp(true); setErrorMsg(null); }}
            style={{
              flex: 1,
              background: 'none',
              border: 'none',
              fontFamily: 'var(--font-sans)',
              fontSize: '0.82rem',
              fontWeight: 700,
              color: isSignUp ? 'var(--accent)' : 'var(--text-muted)',
              padding: '0.4rem 0',
              cursor: 'pointer',
              letterSpacing: '0.01em',
              borderBottom: isSignUp ? '2px solid var(--accent)' : '2px solid transparent',
              marginBottom: '-0.45rem',
              transition: 'all 0.2s ease'
            }}
          >
            Sign Up
          </button>
        </div>

        {errorMsg && (
          <div style={{
            backgroundColor: 'rgba(239, 68, 68, 0.08)',
            border: 'var(--border-weight, 1px) solid rgba(239, 68, 68, 0.2)',
            borderRadius: 'var(--radius-sm)',
            padding: '0.6rem',
            fontSize: '0.7rem',
            color: '#fda4af',
            textAlign: 'left'
          }}>
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          {isSignUp && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
              <label style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Your Name</label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Partner A"
                className="auth-input"
              />
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
            <label style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Email Address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@email.com"
              className="auth-input"
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
            <label style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="auth-input"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary"
            style={{
              padding: '0.6rem',
              borderRadius: 'var(--radius-full)',
              fontSize: '0.78rem',
              fontWeight: 700,
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem',
              cursor: 'pointer',
              border: 'none',
              marginTop: '0.15rem'
            }}
          >
            {loading ? 'Processing...' : (isSignUp ? 'Create Account' : 'Log In')}
          </button>
        </form>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '0.05rem 0' }}>
          <div style={{ flex: 1, height: '1px', backgroundColor: 'var(--border-color)' }}></div>
          <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>or</span>
          <div style={{ flex: 1, height: '1px', backgroundColor: 'var(--border-color)' }}></div>
        </div>

        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={loading}
          className="google-btn"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
            <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.56-2.77c-.98.66-2.23 1.06-3.72 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
            <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.85z" fill="#FBBC05" />
            <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.85c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
          </svg>
          <span>Continue with Google</span>
        </button>
      </div>



      {/* Lowkey Demo Sandbox Button */}
      <button
        type="button"
        onClick={() => {
          loadDemoData();
          setIsLocalMode(true);
        }}
        style={{
          background: 'none',
          border: 'none',
          color: 'var(--text-muted)',
          fontSize: '0.72rem',
          cursor: 'pointer',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.35rem',
          marginTop: '1.25rem',
          padding: '0.35rem 0.75rem',
          borderRadius: 'var(--radius-full)',
          transition: 'all 0.2s ease',
          opacity: 0.85
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.opacity = '1';
          e.currentTarget.style.color = 'var(--primary)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.opacity = '0.85';
          e.currentTarget.style.color = 'var(--text-muted)';
        }}
      >
        <span>Want to test drive first? <strong>Explore Demo Sandbox</strong></span>
        <ChevronRight size={12} />
      </button>
      {/* Custom Global overlays */}
      <CustomDialog />
      <DatePickerSheet />
    </div>
  );
};

// ==========================================
// 2. PARTNER LINKING GATE SCREEN
// ==========================================

interface LinkingScreenProps {
  profile: any;
  connectPartnerWithCode: (code: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  importLocalData: () => Promise<void>;
  startSoloMode: () => Promise<boolean>;
}

const LinkingScreen: React.FC<LinkingScreenProps> = ({ profile, connectPartnerWithCode, signOut, importLocalData, startSoloMode }) => {
  const { showAlert, showConfirm } = useApp();
  const [partnerCode, setPartnerCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [linking, setLinking] = useState(false);
  const [onboardingSubScreen, setOnboardingSubScreen] = useState<'gate' | 'connect'>('gate');
  const [loading, setLoading] = useState(false);
  const [hasImported, setHasImported] = useState(false);
  const [hasLocalData, setHasLocalData] = useState(() => {
    return !!(
      localStorage.getItem('us_finance_expenses') ||
      localStorage.getItem('us_finance_buckets') ||
      localStorage.getItem('us_finance_goals')
    );
  });

  const handleCopy = () => {
    navigator.clipboard.writeText(profile.invite_code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!partnerCode.trim()) return;
    setLinking(true);
    const success = await connectPartnerWithCode(partnerCode.trim().toUpperCase());
    setLinking(false);
    if (success) {
      await showAlert('Accounts Connected', 'Accounts connected successfully!');
    }
  };

  const handleStartSolo = async () => {
    setLoading(true);
    const success = await startSoloMode();
    setLoading(false);
    if (success) {
      await showAlert('Solo Mode Activated', 'Welcome to Honeyly! You are using the app in solo cloud mode.');
    }
  };

  const handleImport = async () => {
    const confirm = await showConfirm(
      'Import Local Data',
      'This will copy your local spaces and transactions into Supabase. Proceed?',
      'Import',
      'Cancel'
    );
    if (confirm) {
      await importLocalData();
      setHasImported(true);
      setHasLocalData(false);
      await showAlert('Import Successful', 'Local data imported successfully!');
    }
  };

  if (onboardingSubScreen === 'gate') {
    return (
      <div className="mobile-shell" style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '1.5rem 1.5rem 2.5rem 1.5rem',
        backgroundColor: 'var(--bg-app)',
        minHeight: '100dvh'
      }}>
        {/* Header */}
        <div style={{ display: 'flex', width: '100%', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <HoneylyLogo size={28} />
            <span style={{ fontFamily: "var(--font-title)", fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.03em' }}>
              Honeyly
            </span>
          </div>
          <button
            type="button"
            onClick={async () => {
              setLoading(true);
              await signOut();
              setLoading(false);
            }}
            disabled={loading}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--text-muted)',
              fontSize: '0.78rem',
              fontFamily: "var(--font-sans)",
              fontWeight: 500,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.35rem',
              outline: 'none',
              transition: 'color 0.15s ease'
            }}
            className="hover-bright"
          >
            <LogOut size={14} />
            <span>Log out</span>
          </button>
        </div>

        {/* Illustration */}
        <div style={{
          width: '100%',
          height: '220px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          margin: '1rem 0'
        }}>
          <svg width="280" viewBox="0 0 280 200" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ maxHeight: '200px', width: '100%' }}>
            <defs>
              <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#d97706" />
              </linearGradient>
              <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="6" result="blur" />
                <feComposite in="SourceGraphic" in2="blur" operator="over" />
              </filter>
            </defs>

            {/* Glowing background aura */}
            <circle cx="140" cy="100" r="50" fill="url(#goldGrad)" opacity="0.15" filter="url(#glow)" />

            {/* Dotted Connection swoop lines */}
            <path d="M 30,120 C 70,160 100,160 130,140" stroke="var(--border-color)" strokeWidth="2" strokeDasharray="4 4" strokeLinecap="round" />
            <path d="M 250,120 C 210,160 180,160 150,140" stroke="var(--border-color)" strokeWidth="2" strokeDasharray="4 4" strokeLinecap="round" />

            {/* Floating Sparkles */}
            <path d="M 60,50 L 63,57 L 70,60 L 63,63 L 60,70 L 57,63 L 50,60 L 57,57 Z" fill="#fbbf24" opacity="0.8" />
            <path d="M 220,60 L 222,65 L 227,67 L 222,69 L 220,74 L 218,69 L 213,67 L 218,65 Z" fill="#fbbf24" opacity="0.8" />
            <path d="M 95,120 L 97,123 L 100,124 L 97,125 L 95,128 L 93,125 L 90,124 L 93,123 Z" fill="#f59e0b" opacity="0.9" />
            <path d="M 185,90 L 187,93 L 190,94 L 187,95 L 185,98 L 183,95 L 180,94 L 183,93 Z" fill="#f59e0b" opacity="0.9" />

            {/* Partner A (Man on Left) */}
            {/* Torso */}
            <path d="M 75,120 C 75,98 90,95 105,95 C 112,98 112,118 108,140 L 78,140 Z" fill="#334155" />
            {/* Head */}
            <circle cx="94" cy="78" r="9" fill="#fdb374" />
            {/* Hair */}
            <path d="M 86,75 Q 94,66 102,74 Q 98,77 94,75 Z" fill="#0f172a" />
            {/* Arm holding coin */}
            <path d="M 98,105 C 112,108 122,105 130,102" stroke="#fdb374" strokeWidth="4.5" strokeLinecap="round" fill="none" />
            {/* Pants */}
            <path d="M 78,140 L 108,140 L 105,175 L 85,175 Z" fill="#475569" />

            {/* Partner B (Woman on Right) */}
            {/* Torso */}
            <path d="M 175,120 C 175,98 190,95 205,95 C 212,98 212,118 208,140 L 178,140 Z" fill="#f59e0b" />
            {/* Head */}
            <circle cx="186" cy="78" r="9" fill="#ffedd5" />
            {/* Hair */}
            <circle cx="186" cy="74" r="12" fill="#78350f" />
            <circle cx="194" cy="80" r="8" fill="#78350f" />
            {/* Arm holding coin */}
            <path d="M 182,105 C 168,108 158,105 150,102" stroke="#ffedd5" strokeWidth="4.5" strokeLinecap="round" fill="none" />
            {/* Pants */}
            <path d="M 178,140 L 208,140 L 202,175 L 182,175 Z" fill="#1e3a8a" />

            {/* Golden Honeycomb Coin (Center) */}
            <circle cx="140" cy="100" r="26" fill="url(#goldGrad)" stroke="#92400e" strokeWidth="3" filter="drop-shadow(0px 4px 10px rgba(245, 158, 11, 0.3))" />
            <circle cx="140" cy="100" r="22" fill="none" stroke="#fef08a" strokeWidth="1" strokeDasharray="3 1.5" />
            <path d="M 140,88 L 150,94 L 150,106 L 140,112 L 130,106 L 130,94 Z" fill="none" stroke="#fef08a" strokeWidth="2.5" strokeLinejoin="round" />
            <circle cx="140" cy="100" r="3" fill="#fef08a" />
          </svg>
        </div>

        {/* Text Content */}
        <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '0.65rem', padding: '0 0.5rem' }}>
          <h2 style={{
            margin: 0,
            fontFamily: "var(--font-title)",
            fontSize: '1.85rem',
            fontWeight: 800,
            color: 'var(--text-primary)',
            lineHeight: 1.2
          }}>
            Honeyly is better together
          </h2>
          <p style={{
            margin: 0,
            fontSize: '0.82rem',
            color: 'var(--text-muted)',
            lineHeight: 1.5,
            fontFamily: "var(--font-sans)"
          }}>
            Share budgets, split bills, and sync savings with your partner in real-time. Or start solo and invite them later.
          </p>
        </div>

        {/* Action Buttons */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', width: '100%', marginTop: '1.5rem' }}>
          <button
            type="button"
            onClick={() => setOnboardingSubScreen('connect')}
            disabled={loading}
            className="btn btn-primary"
            style={{
              width: '100%',
              padding: '0.85rem',
              borderRadius: 'var(--radius-full)',
              background: 'var(--accent)',
              border: 'none',
              color: '#ffffff',
              fontSize: '0.88rem',
              fontWeight: 700,
              fontFamily: 'var(--font-sans)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.45rem',
              boxShadow: 'none',
              cursor: 'pointer'
            }}
          >
            <Link size={15} />
            <span>Connect Partner</span>
          </button>

          <button
            type="button"
            onClick={handleStartSolo}
            disabled={loading}
            style={{
              width: '100%',
              padding: '0.85rem',
              borderRadius: 'var(--radius-full)',
              background: 'none',
              border: '1.5px solid var(--border-color)',
              color: 'var(--text-primary)',
              fontSize: '0.88rem',
              fontWeight: 700,
              fontFamily: 'var(--font-sans)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: 'none',
              cursor: 'pointer',
              transition: 'all 0.15s ease'
            }}
          >
            {loading ? 'Initializing...' : 'Use Solo for Now'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mobile-shell" style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'flex-start',
      padding: '1.5rem 1.5rem 2.5rem 1.5rem',
      backgroundColor: 'var(--bg-app)',
      minHeight: '100dvh'
    }}>
      {/* Header with Back button */}
      <div style={{ display: 'flex', width: '100%', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <button
          type="button"
          onClick={() => setOnboardingSubScreen('gate')}
          style={{
            background: 'none',
            border: 'none',
            color: 'var(--text-muted)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '0.25rem',
            borderRadius: '50%',
            outline: 'none'
          }}
        >
          <ArrowLeft size={20} />
        </button>
        <span style={{ fontSize: '0.75rem', fontFamily: 'var(--font-sans)', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          Link Partner
        </span>
        <div style={{ width: '20px' }}></div> {/* Spacer */}
      </div>

      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '0.5rem',
        marginBottom: '2rem',
        textAlign: 'center'
      }}>
        <h1 style={{ margin: 0, fontFamily: "var(--font-title)", fontSize: '1.65rem', fontWeight: 800, color: 'var(--text-primary)' }}>Connect Partners</h1>
        <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-muted)' }}>Link your account with your partner to start sharing</p>
      </div>

      <div className="glass-panel" style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        {/* Invite Code Block */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Your Invite Code</span>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'var(--bg-well)',
            border: 'var(--border-weight, 1px) solid var(--border-color)',
            borderRadius: 'var(--radius-sm)',
            padding: '0.65rem 1rem',
            fontFamily: 'var(--font-mono)'
          }}>
            <span style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--accent)', letterSpacing: '0.05em' }}>{profile.invite_code}</span>
            <button
              type="button"
              onClick={handleCopy}
              style={{
                background: 'none',
                border: 'none',
                color: copied ? 'var(--primary)' : 'var(--text-muted)',
                cursor: 'pointer',
                fontSize: '0.7rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.25rem',
                fontWeight: 700
              }}
            >
              {copied ? 'COPIED!' : 'COPY'}
            </button>
          </div>
          <p style={{ margin: 0, fontSize: '0.62rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>Share this code with your partner. Once they enter it on their device, your household ledger will connect automatically.</p>
        </div>

        <div style={{ height: '1px', backgroundColor: 'var(--border-color)' }}></div>

        {/* Enter Partner's Code Block */}
        <form onSubmit={handleConnect} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Enter Partner's Code</span>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <input
              type="text"
              value={partnerCode}
              onChange={(e) => setPartnerCode(e.target.value)}
              placeholder="e.g. US-XXXXXX"
              style={{
                flex: 1,
                background: 'var(--bg-well)',
                border: 'var(--border-weight, 1px) solid var(--border-color)',
                borderRadius: 'var(--radius-sm)',
                padding: '0.5rem 0.85rem',
                color: 'var(--text-primary)',
                fontSize: '0.85rem',
                fontFamily: 'var(--font-mono)',
                outline: 'none'
              }}
            />
            <button
              type="submit"
              disabled={linking}
              className="btn btn-primary"
              style={{
                padding: '0 1rem',
                borderRadius: 'var(--radius-sm)',
                fontSize: '0.75rem',
                fontWeight: 700,
                cursor: 'pointer',
                border: 'none'
              }}
            >
              {linking ? 'Linking...' : 'Connect'}
            </button>
          </div>
        </form>

        {/* Import Local Data wizard */}
        {hasLocalData && !hasImported && (
          <>
            <div style={{ height: '1px', backgroundColor: 'var(--border-color)' }}></div>
            <div style={{
              backgroundColor: 'var(--accent-light)',
              border: 'var(--border-weight, 1px) dashed var(--accent)',
              borderRadius: 'var(--radius-sm)',
              padding: '1rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.5rem'
            }}>
              <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-primary)' }}>Import Offline Data? 🍯</span>
              <p style={{ margin: 0, fontSize: '0.65rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>We found existing spaces, budgets, and transactions saved locally on this browser. Click below to import them into your new Supabase cloud account.</p>
              <button
                type="button"
                onClick={handleImport}
                style={{
                  marginTop: '0.25rem',
                  alignSelf: 'flex-start',
                  background: 'var(--accent)',
                  border: 'none',
                  color: 'white',
                  padding: '0.35rem 0.75rem',
                  borderRadius: 'var(--radius-full)',
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                Import Local Data
              </button>
            </div>
          </>
        )}
      </div>

      <button
        type="button"
        onClick={signOut}
        style={{
          marginTop: '2rem',
          background: 'none',
          border: 'none',
          color: 'var(--text-muted)',
          fontSize: '0.7rem',
          fontWeight: 700,
          cursor: 'pointer',
          textTransform: 'uppercase',
          letterSpacing: '0.05em'
        }}
      >
        Sign Out / Cancel
      </button>
      {/* Custom Global overlays */}
      <CustomDialog />
      <DatePickerSheet />
    </div>
  );
};

export default App;
