import React, { useState, useEffect, useRef, Suspense, lazy } from 'react';
import { useApp, CategoryIcon, getMappedLucideIconName, resolveItemIcon, isBrandIconKey, BANK_ICON_OPTIONS, getBankIconForName, resolveAccountIcon } from './context/AppContext';
import { Dashboard } from './components/Dashboard';
import { BucketsTab } from './components/BucketsTab';
import { MoreTab } from './components/MoreTab';
import { ConfettiCelebration } from './components/ConfettiCelebration';
import { BucketForm } from './components/BucketForm';
import { BudgetForm } from './components/BudgetForm';
import { CustomDialog } from './components/CustomDialog';
import { DatePickerSheet } from './components/DatePickerSheet';
import { FoldSwitch } from './components/FoldSwitch';
import { FoldAmount } from './components/FoldAmount';
import { FoldWidget } from './components/FoldWidget';
import { CashFlowPage } from './components/CashFlowPage';
import type { CashFlowPeriodFilter } from './utils/cashFlowHelpers';
import { FoldPickerSheet, type FoldPickerItem } from './components/FoldPickerSheet';
import { HoneylyLogo } from './components/HoneylyLogo';
import { buildFrequencyMap, getQuickPickSlice, sortByFrequency } from './utils/pickerHelpers';
import { useSwipeToDismiss } from './utils/useSwipeToDismiss';

const Ledger = lazy(() => import('./components/Ledger').then(m => ({ default: m.Ledger })));
const Budgets = lazy(() => import('./components/Budgets').then(m => ({ default: m.Budgets })));
const Savings = lazy(() => import('./components/Savings').then(m => ({ default: m.Savings })));
const Timeline = lazy(() => import('./components/Timeline').then(m => ({ default: m.Timeline })));
const ActivityHistory = lazy(() => import('./components/ActivityHistory').then(m => ({ default: m.ActivityHistory })));
const ExpenseForm = lazy(() => import('./components/ExpenseForm').then(m => ({ default: m.ExpenseForm })));
const BucketDetailSheet = lazy(() => import('./components/BucketDetailSheet').then(m => ({ default: m.BucketDetailSheet })));
const AccountDetailSheet = lazy(() => import('./components/AccountDetailSheet').then(m => ({ default: m.AccountDetailSheet })));
const TransactionDetailSheet = lazy(() => import('./components/TransactionDetailSheet').then(m => ({ default: m.TransactionDetailSheet })));
const NotificationsDrawer = lazy(() => import('./components/NotificationsDrawer').then(m => ({ default: m.NotificationsDrawer })));
const EmailIngestSettings = lazy(() => import('./components/EmailIngestSettings').then(m => ({ default: m.EmailIngestSettings })));
const AuthScreen = lazy(() => import('./components/AuthOnboardingScreens').then(m => ({ default: m.AuthScreen })));
const LinkingScreen = lazy(() => import('./components/AuthOnboardingScreens').then(m => ({ default: m.LinkingScreen })));
import type { RecurringExpense, Account, CardNetwork, CardRewardConfig } from './types';
import { CARD_REWARD_PRESETS_LIST, getCardRewardPreset } from './utils/cardRewardPresets';
import { calculateMonthlyAccountRewards, resolveRewardConfig } from './utils/cardRewardEngine';
import { getParentCategories, getSubcategories } from './utils/categoryHelpers';
import { triggerNativeHaptic, IOS_HAPTIC_SWITCH_ID, type HapticType, type HapticOptions } from './utils/nativeHaptics';
import { initNativeCapabilities } from './utils/nativeInit';
import {
  PiggyBank,
  Compass,
  RotateCcw,
  Plus,
  Minus,
  Target,
  LineChart,
  FolderHeart,
  Trash2,
  Edit2,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Hash,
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
  User,
  Activity,
  Lock,
  Eye,
  EyeOff,
  Copy,
  Unlink,
  Landmark,
  Star,
  Heart,
  Clock,
  Flag,
  Gauge,
  Layers,
  Mail
} from 'lucide-react';



import { EMOJI_CATEGORIES, EMOJI_LIST_WITH_TAGS, OTT_BRAND_ICONS } from './constants/emojis';
import { CURATED_COLORS, DASHBOARD_WIDGETS_CONFIG, tabMetadata, UI_TERMINOLOGY, AVAILABLE_CURRENCIES } from './constants/appConfig';
import { getLocalDateString, getNextRecurringDueInfo, isPersonalRecurring, isRecurringDueInMonth, isRecurringPaidForMonth, isRecurringVisibleToUser } from './utils/dateHelpers';
import { formatNumberString, handleNumberInputChange } from './utils/numberHelpers';
import { REMINDER_DAY_OPTIONS, formatReminderDayLabel, toggleReminderDay } from './utils/notificationPreferences';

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
      backgroundColor: 'var(--bg-app, #f4f6fb)',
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
    showAlert,
    showConfirm,
    showDatePicker,
    accounts,
    addAccount,
    editAccount,
    archiveAccount,
    cardStatements,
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
    isPushSubscribed,
    notificationPreferences,
    subscribeToPushNotifications,
    unsubscribeFromPushNotifications,
    updateNotificationPreference,
    refreshHouseholdData,
    deleteBucket,
    toggleBucketStatus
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
  const [accLast4, setAccLast4] = useState('');
  const [accCardNetwork, setAccCardNetwork] = useState<CardNetwork | ''>('');
  const [accFormError, setAccFormError] = useState('');
  const [accStatementPdfPassword, setAccStatementPdfPassword] = useState('');
  const [showAccPdfPassword, setShowAccPdfPassword] = useState(false);
  const [accColor, setAccColor] = useState('#4f46e5');
  const [accIcon, setAccIcon] = useState('🏦');
  const [accDefaultForPayer, setAccDefaultForPayer] = useState<'A' | 'B' | null>(null);
  const [accEnableRewards, setAccEnableRewards] = useState<boolean>(false);
  const [accRewardPreset, setAccRewardPreset] = useState<string>('custom');
  const [accRewardConfig, setAccRewardConfig] = useState<CardRewardConfig | undefined>(undefined);
  const [accountOwnerFilter, setAccountOwnerFilter] = useState<string>('all');
  const [creditSummaryFilter, setCreditSummaryFilter] = useState<'all' | 'due' | 'unbilled' | 'overdue'>('all');
  const [bankSummaryFilter, setBankSummaryFilter] = useState<'all' | 'upi' | 'bank' | 'cash'>('all');
  const [accountsPagerIndex, setAccountsPagerIndex] = useState<0 | 1>(0);
  const accountsPagerRef = useRef<HTMLDivElement | null>(null);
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
      if (parsed.includes('spentSavedStats') || parsed.includes('budgetAlerts') || parsed.includes('donutBreakdown')) {
        parsed = parsed.filter(id => id !== 'spentSavedStats' && id !== 'budgetAlerts' && id !== 'donutBreakdown');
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
  const [darkStyle, setDarkStyle] = useState<'navy' | 'black'>(() => {
    return (localStorage.getItem('us_finance_dark_style') as 'navy' | 'black') || 'navy';
  });

  const [recViewMode, setRecViewMode] = useState<'calendar' | 'passbook'>('calendar');
  const [recCalendarMonth, setRecCalendarMonth] = useState<string>(() => new Date().toISOString().substring(0, 7));
  const [recStatusTab, setRecStatusTab] = useState<'upcoming' | 'overdue' | 'paid'>('upcoming');
  const [passbookTab, setPassbookTab] = useState<'active' | 'paused'>('active');

  const [showDashboardCustomizer, setShowDashboardCustomizer] = useState(false);
  const [showNotificationsDrawer, setShowNotificationsDrawer] = useState(false);
  const [notifDetailExpenseId, setNotifDetailExpenseId] = useState<string | null>(null);
  const [pendingDeepLinkEditId, setPendingDeepLinkEditId] = useState<string | null>(null);
  const expensesRef = useRef(expenses);
  expensesRef.current = expenses;
  const refreshHouseholdDataRef = useRef(refreshHouseholdData);
  refreshHouseholdDataRef.current = refreshHouseholdData;
  const [partnerCodeInput, setPartnerCodeInput] = useState('');

  useEffect(() => {
    if (!pendingDeepLinkEditId) return;
    const found = expenses.find((e) => e.id === pendingDeepLinkEditId);
    if (found) {
      setNotifDetailExpenseId(found.id);
      setPendingDeepLinkEditId(null);
    }
  }, [expenses, pendingDeepLinkEditId]);

  const [rateSearchQuery, setRateSearchQuery] = useState('');
  const [editingRateCode, setEditingRateCode] = useState<string | null>(null);
  const [editingRateValue, setEditingRateValue] = useState<string>('');
  const [isAddingCustomRate, setIsAddingCustomRate] = useState(false);
  const [newRateCode, setNewRateCode] = useState('');
  const [newRateValue, setNewRateValue] = useState('');

  // Unified Fold pill styling in settings and recurring forms
  const appChipStyle = (isSelected: boolean, _colorOverride?: string) => ({
    flexShrink: 0 as const,
    padding: '0.38rem 0.82rem',
    borderRadius: '9999px',
    border: 'none',
    background: isSelected
      ? 'var(--fold-navy-btn)'
      : 'var(--fold-slate-btn)',
    color: isSelected
      ? 'var(--fold-navy-btn-text)'
      : 'var(--text-primary)',
    fontSize: '0.75rem',
    fontWeight: isSelected ? 700 : 600,
    fontFamily: 'var(--font-sans)',
    cursor: 'pointer',
    display: 'flex' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: '0.32rem',
    transition: 'background 0.16s ease, color 0.16s ease',
    whiteSpace: 'nowrap' as const,
    boxShadow: 'none',
    touchAction: 'manipulation' as const,
  });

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
      if (settingsSubScreen === 'localization') return 'Localization';
      if (settingsSubScreen === 'exchangeRates') return 'Exchange Rates';
      if (settingsSubScreen === 'importExport') return 'Import & Export';
      if (settingsSubScreen === 'notifications') return 'Notifications';
      if (settingsSubScreen === 'emailIngest') return 'Email Auto-Logging';
      if (settingsSubScreen === 'emailRules') return 'Auto-Tagging Rules';
      if (settingsSubScreen === 'emailActivity') return 'Recent Email Activity';
      return 'Settings';
    }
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
      } else if (settingsSubScreen === 'emailRules' || settingsSubScreen === 'emailActivity') {
        setSettingsSubScreen('emailIngest');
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
      const activeBg = isDark
        ? (darkStyle === 'black' ? '#000000' : '#09121c')
        : '#f4f6fb';

      if (isDark) {
        doc.classList.add('dark-mode');
        doc.classList.remove('light-mode');
        if (darkStyle === 'black') {
          doc.classList.add('dark-black');
        } else {
          doc.classList.remove('dark-black');
        }
      } else {
        doc.classList.add('light-mode');
        doc.classList.remove('dark-mode', 'dark-black');
      }

      doc.style.backgroundColor = activeBg;
      if (document.body) {
        document.body.style.backgroundColor = activeBg;
      }

      // Replace meta[name="theme-color"] so iOS Safari / PWA immediately repaints the status bar area
      document.querySelectorAll('meta[name="theme-color"]').forEach((el) => el.remove());
      const freshMeta = document.createElement('meta');
      freshMeta.id = 'app-theme-color';
      freshMeta.name = 'theme-color';
      freshMeta.content = activeBg;
      document.head.appendChild(freshMeta);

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
    localStorage.setItem('us_finance_dark_style', darkStyle);

    return () => {
      if (cleanupListener) cleanupListener();
    };
  }, [themeMode, darkStyle]);

  const [showSettings, setShowSettings] = useState(false);
  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    return `${year}-${month}`;
  });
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
  const fabTouchMovedRef = useRef<boolean>(false);
  const fabLastTouchTimeRef = useRef<number>(0);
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

  const [selectedCalendarDay, setSelectedCalendarDay] = useState<number | null>(null);

  // Settings inputs
  const [nameA, setNameA] = useState(household.nameA);
  const [nameB, setNameB] = useState(household.nameB);
  const [incomeA, setIncomeA] = useState(formatNumberString(household.incomeA.toString()));
  const [incomeB, setIncomeB] = useState(formatNumberString(household.incomeB.toString()));
  const [mode, setMode] = useState(household.mode);
  const [currency, setCurrency] = useState(household.currency || '₹');

  // Settings sub-screen view routing
  const [settingsSubScreen, setSettingsSubScreen] = useState<'general' | 'theme' | 'localization' | 'exchangeRates' | 'importExport' | 'notifications' | 'emailIngest' | 'emailRules' | 'emailActivity' | null>(null);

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

  const triggerHaptic = (type: HapticType = 'light', options?: HapticOptions) => {
    triggerNativeHaptic(type, hapticFeedback, options);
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
  const triggerHapticRef = useRef(triggerHaptic);
  triggerHapticRef.current = triggerHaptic;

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
        triggerHapticRef.current('light');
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
  const [editParentId, setEditParentId] = useState<string>('');
  const [categorySearchQuery, setCategorySearchQuery] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [archiveWarningCategoryId, setArchiveWarningCategoryId] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [emojiCategory, setEmojiCategory] = useState<'smileys' | 'food' | 'travel' | 'activities' | 'objects' | 'finance' | 'lifestyle'>('smileys');

  const closeCategorySheet = () => {
    setEditName('');
    setEditIcon('🏠');
    setEditColor('#10b981');
    setEditParentId('');
    setEditingCategoryId(null);
    setIsAddingCategory(false);
    setCategorySearchQuery('');
    setShowEmojiPicker(false);
  };

  const categorySheetSwipe = useSwipeToDismiss({
    isOpen: isAddingCategory || editingCategoryId !== null,
    onClose: closeCategorySheet,
  });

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
  const [recOwnership, setRecOwnership] = useState<'ours' | 'mine'>('ours');
  const [recOwnershipFilter, setRecOwnershipFilter] = useState<'all' | 'shared' | 'personal'>('all');
  const [recSplitMethod, setRecSplitMethod] = useState<'equal' | 'income' | 'percentage' | 'none'>('equal');
  const [editingRecId, setEditingRecId] = useState<string | null>(null);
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
  const [showCashFlowPage, setShowCashFlowPage] = useState<boolean>(false);
  const [cashFlowInitialPeriod, setCashFlowInitialPeriod] = useState<CashFlowPeriodFilter | undefined>(undefined);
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
    if (activeSubScreen !== 'accounts' && activeTab !== 'accounts') {
      setDetailAccountId(null);
    }
    setShowAddRecForm(false);
    setShowSettings(false);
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
        const accountId = params.get('accountId') || undefined;
        const rawTags = params.get('tags');
        const tags = rawTags
          ? rawTags.split(',').map((t) => t.trim()).filter(Boolean)
          : undefined;
        const paidByParam = params.get('paidBy');
        const paidBy = paidByParam === 'A' || paidByParam === 'B' ? paidByParam : undefined;
        const ownershipParam = params.get('ownership');
        const ownership =
          ownershipParam === 'ours' || ownershipParam === 'mine' || ownershipParam === 'partner'
            ? ownershipParam
            : undefined;
        const bucketId = params.get('bucketId') || undefined;
        const notes = params.get('notes') || undefined;
        const idempotencyKey = params.get('idempotencyKey') || undefined;
        const rawMerchant = params.get('rawMerchant') || undefined;

        setPrefilledExpenseData({
          amount,
          title,
          category,
          date,
          accountId,
          tags,
          paidBy,
          ownership,
          bucketId,
          notes,
          idempotencyKey,
          emailRawMerchant: rawMerchant,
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
          void refreshHouseholdDataRef.current();
          const alreadyLoaded = expensesRef.current.some((e) => e.id === editId);
          if (alreadyLoaded) {
            setNotifDetailExpenseId(editId);
            setPendingDeepLinkEditId(null);
          } else {
            setPendingDeepLinkEditId(editId);
          }

          // Clean up URL query parameters
          const newUrl = window.location.pathname + window.location.hash;
          window.history.replaceState({}, document.title, newUrl);
        }
      } else if (params.get('accountId')) {
        const accountId = params.get('accountId');
        if (accountId) {
          void refreshHouseholdDataRef.current();
          setActiveTab('more');
          setActiveSubScreen('accounts');
          setDetailAccountId(accountId);

          const newUrl = window.location.pathname + window.location.hash;
          window.history.replaceState({}, document.title, newUrl);
        }
      } else if (params.get('openNotifications') === 'true') {
        void refreshHouseholdDataRef.current();
        setShowNotificationsDrawer(true);
        const newUrl = window.location.pathname + window.location.hash;
        window.history.replaceState({}, document.title, newUrl);
      }
    };

    const checkQueryParams = () => {
      // 1. Check browser Cache Storage first (bypasses PWA cold-start URL stripping)
      if (typeof caches !== 'undefined') {
        caches.open('honeyly-pending-redirect').then((cache) => {
          cache.match('/pending-redirect').then((res) => {
            if (res) {
              res.text().then((url) => {
                if (!url) return;
                cache.delete('/pending-redirect');
                const resolvedUrl = new URL(url, window.location.href);
                applyParams(resolvedUrl.searchParams);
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

    const handleWindowWake = () => {
      checkQueryParams();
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
    window.addEventListener('focus', handleWindowWake);
    window.addEventListener('pageshow', handleWindowWake);
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleSWMessage);
    }

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleWindowWake);
      window.removeEventListener('pageshow', handleWindowWake);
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

    const isPersonal = isSolo || recOwnership === 'mine';
    let splitDetails = { A: 50, B: 50 };
    if (isPersonal) {
      splitDetails = (isSolo || currentUser === 'A') ? { A: 100, B: 0 } : { A: 0, B: 100 };
    } else if (recSplitMethod === 'income') {
      const totalIncome = household.incomeA + household.incomeB;
      const pctA = totalIncome > 0 ? Math.round((household.incomeA / totalIncome) * 100) : 50;
      splitDetails = { A: pctA, B: 100 - pctA };
    } else if (recSplitMethod === 'percentage' || recSplitMethod === 'none') {
      splitDetails = recPaidBy === 'A' ? { A: 100, B: 0 } : { A: 0, B: 100 };
    }

    const payload = {
      title: recTitle.trim(),
      amount,
      category: recCategory,
      frequency: recFrequency,
      dueDateDay: day,
      dueDate: recDueDate,
      paidBy: isSolo ? 'A' : isPersonal ? currentUser : recPaidBy,
      ownership: isPersonal ? ('mine' as const) : ('ours' as const),
      splitMethod: isPersonal ? ('none' as const) : recSplitMethod,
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
    setRecOwnership(isSolo ? 'mine' : 'ours');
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
    setRecAmount(formatNumberString(re.amount.toString()));
    setRecCategory(re.category);
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(re.dueDateDay).padStart(2, '0');
    setRecDueDate(re.dueDate || `${year}-${month}-${day}`);
    setRecPaidBy(re.paidBy);
    setRecOwnership(isSolo || isPersonalRecurring(re) ? 'mine' : 'ours');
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
    setRecOwnership(isSolo ? 'mine' : 'ours');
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
    setShowExpenseForm(false);
    setShowAddRecForm(false);
    setIsAddingBudget(false);
    setIsAddingSavingsGoal(false);
    setIsAddingBucket(false);
    setIsAddingMilestone(false);
    setIsAddingCategory(false);

    if (screenName === 'settle_ledger' || screenName === 'settlement_ledger') {
      if (pinnedTabs.includes('ledger')) {
        setActiveTab('ledger');
        setActiveSubScreen(null);
      } else {
        setActiveTab('more');
        setActiveSubScreen('ledger');
      }
      setOpenSettlementLedgerDirectly(true);
      return;
    }

    if (screenName === 'ledger_trends' || screenName === 'trends' || screenName === 'reports' || screenName === 'spending_detail') {
      setOpenSettlementLedgerDirectly(false);
      setCashFlowInitialPeriod(undefined);
      setShowCashFlowPage(true);
      return;
    }

    setOpenSettlementLedgerDirectly(false);

    if (screenName === 'subscriptions') {
      setRecViewMode('calendar');
      setSelectedCalendarDay(null);
    }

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

  const getRecurringSplitRatioLabel = (re: RecurringExpense): string => {
    if (re.splitMethod === 'equal') return '50/50';
    if (re.splitMethod === 'none') return 'No split';
    if (re.splitMethod === 'income') {
      const totalInc = household.incomeA + household.incomeB;
      const pctA = totalInc > 0
        ? Math.round((household.incomeA / totalInc) * 100)
        : Math.round(re.splitDetails?.A ?? 50);
      const myPct = currentUser === 'A' ? pctA : 100 - pctA;
      return `${myPct}/${100 - myPct}`;
    }
    const total = (re.splitDetails?.A ?? 0) + (re.splitDetails?.B ?? 0);
    if (total > 0) {
      const pctA = Math.round(((re.splitDetails?.A ?? 0) / total) * 100);
      if (pctA === 100 || pctA === 0) return 'No split';
      const myPct = currentUser === 'A' ? pctA : 100 - pctA;
      return `${myPct}/${100 - myPct}`;
    }
    return '50/50';
  };

  const renderSubscriptionsManager = () => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonthIdx = now.getMonth();
    const currentMonthStr = `${currentYear}-${String(currentMonthIdx + 1).padStart(2, '0')}`;
    const currentDay = now.getDate();

    const visibleRecs = recurringExpenses.filter(re => isRecurringVisibleToUser(re, currentUser));
    const scopeFilteredRecs = isSolo || recOwnershipFilter === 'all'
      ? visibleRecs
      : visibleRecs.filter(re =>
          recOwnershipFilter === 'personal' ? isPersonalRecurring(re) : !isPersonalRecurring(re)
        );

    const activeRecs = scopeFilteredRecs.filter(re => re.isActive);
    const pausedRecs = scopeFilteredRecs.filter(re => !re.isActive);

    const renderRecScopeFilterBar = () => {
      if (isSolo || visibleRecs.length === 0) return null;
      return (
        <div className="fold-filter-pill-row" role="tablist" aria-label="Recurring scope filter">
          {([
            { id: 'all', label: 'All' },
            { id: 'shared', label: 'Shared' },
            { id: 'personal', label: 'Personal' },
          ] as const).map((pill) => (
            <label
              key={pill.id}
              htmlFor={hapticFeedback ? IOS_HAPTIC_SWITCH_ID : undefined}
              role="tab"
              tabIndex={0}
              aria-selected={recOwnershipFilter === pill.id}
              onClick={() => {
                triggerHaptic('light', { skipIosSwitch: true });
                setRecOwnershipFilter(pill.id);
                setSelectedCalendarDay(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  triggerHaptic('light');
                  setRecOwnershipFilter(pill.id);
                  setSelectedCalendarDay(null);
                }
              }}
              className={`fold-filter-pill ${recOwnershipFilter === pill.id ? 'active' : ''}`}
              style={{
                touchAction: 'manipulation',
                userSelect: 'none',
                WebkitUserSelect: 'none',
                WebkitTouchCallout: 'none',
              }}
            >
              {pill.label}
            </label>
          ))}
        </div>
      );
    };

    const openNewRecurringModal = () => {
      triggerHaptic('light');
      setEditingRecId(null);
      setRecTitle('');
      setRecAmount('');
      setRecDueDate(new Date().toISOString().split('T')[0]);
      setRecPaidBy(currentUser);
      setRecOwnership(isSolo ? 'mine' : recOwnershipFilter === 'personal' ? 'mine' : 'ours');
      setRecSplitMethod('equal');
      setRecFrequency('monthly');
      setRecIcon(undefined);
      setShowAddRecForm(true);
    };

    const formatCountdown = (days: number) => {
      if (days === 0) return 'Due today';
      if (days === 1) return 'Due tomorrow';
      if (days < 0) return `Overdue by ${Math.abs(days)}d`;
      return `Due in ${days} days`;
    };

    // Manage view (Active | Paused, frequency-grouped with exact cycle totals)
    if (recViewMode === 'passbook') {
      const passbookItems = passbookTab === 'active' ? activeRecs : pausedRecs;
      const frequencyOrder: Array<{ key: RecurringExpense['frequency']; label: string }> = [
        { key: 'monthly', label: 'Every month' },
        { key: 'yearly', label: 'Every year' },
        { key: 'quarterly', label: 'Every quarter' },
        { key: 'biweekly', label: 'Every 2 weeks' },
        { key: 'weekly', label: 'Every week' },
        { key: 'daily', label: 'Every day' },
      ];

      return (
        <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.05rem', fontFamily: 'var(--font-sans)' }}>
          {renderRecScopeFilterBar()}

          {/* Active | Paused Segment Tabs */}
          <div className="segment-tabs" style={{ marginBottom: 0 }}>
            {([
              { id: 'active', label: `Active (${activeRecs.length})` },
              { id: 'paused', label: `Paused (${pausedRecs.length})` },
            ] as const).map((tab) => {
              const isSelected = passbookTab === tab.id;
              return (
                <label
                  key={tab.id}
                  htmlFor={hapticFeedback ? IOS_HAPTIC_SWITCH_ID : undefined}
                  role="tab"
                  tabIndex={0}
                  aria-selected={isSelected}
                  className={`segment-tab ${isSelected ? 'active' : ''}`}
                  onClick={() => {
                    triggerHaptic('light', { skipIosSwitch: true });
                    setPassbookTab(tab.id);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      triggerHaptic('light');
                      setPassbookTab(tab.id);
                    }
                  }}
                  style={{
                    cursor: 'pointer',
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

          {/* Primary Add CTA */}
          <button
            type="button"
            className="fold-pill-navy"
            onClick={openNewRecurringModal}
            style={{
              width: '100%',
              justifyContent: 'center',
              borderRadius: '14px',
              padding: '0.86rem 1rem',
              fontSize: '0.92rem',
              gap: '0.45rem',
            }}
          >
            <Plus size={17} />
            <span>Add a new recurring commitment</span>
          </button>

          {/* Frequency-Grouped Lists with Exact Cycle Totals */}
          {passbookItems.length === 0 ? (
            <div className="fold-inner-card" style={{ padding: '2rem 1.25rem', textAlign: 'center', fontSize: '0.86rem', color: 'var(--text-muted)' }}>
              {passbookTab === 'active'
                ? 'No active recurring commitments yet.'
                : 'No paused commitments.'}
            </div>
          ) : (
            frequencyOrder.map((freqGroup) => {
              const items = passbookItems
                .filter(re => re.frequency === freqGroup.key)
                .sort((a, b) => a.dueDateDay - b.dueDateDay);
              if (items.length === 0) return null;
              const groupTotal = items.reduce((sum, r) => sum + r.amount, 0);

              let groupShareA = 0;
              let groupShareB = 0;
              items.forEach((re) => {
                let pctA = 50;
                if (isPersonalRecurring(re) || re.splitMethod === 'none') {
                  pctA = re.paidBy === 'A' ? 100 : 0;
                } else if (re.splitMethod === 'income') {
                  const totalInc = household.incomeA + household.incomeB;
                  pctA = totalInc > 0
                    ? (household.incomeA / totalInc) * 100
                    : (re.splitDetails?.A ?? 50);
                } else if (re.splitMethod !== 'equal') {
                  const totalDet = (re.splitDetails?.A ?? 0) + (re.splitDetails?.B ?? 0);
                  pctA = totalDet > 0 ? ((re.splitDetails?.A ?? 0) / totalDet) * 100 : 50;
                }
                groupShareA += (re.amount * pctA) / 100;
                groupShareB += (re.amount * (100 - pctA)) / 100;
              });
              const groupPctA = groupTotal > 0 ? Math.round((groupShareA / groupTotal) * 100) : 50;
              const groupPctB = 100 - groupPctA;
              const showPartnerSplitStrip = !isSolo && passbookTab === 'active' && recOwnershipFilter !== 'personal';

              return (
                <div key={freqGroup.key} style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.5rem',
                    padding: '0 0.25rem 0.35rem 0.25rem',
                    borderBottom: '1px solid var(--fold-divider)',
                  }}>
                    <span style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                      {freqGroup.label}{' '}
                      <span className="tabular" style={{ color: 'var(--text-muted)', fontWeight: 500 }}>
                        ({items.length})
                      </span>
                    </span>
                    <FoldAmount value={Math.round(groupTotal)} sign="" overridePrecision={0} fontSize="0.96rem" color="var(--text-primary)" />
                  </div>

                  {showPartnerSplitStrip && (
                    <div
                      className="fold-inner-card"
                      style={{
                        background: 'var(--bg-well)',
                        padding: '0.78rem 1rem',
                        borderRadius: '16px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.45rem',
                      }}
                    >
                      <div style={{
                        height: '4px',
                        borderRadius: '9999px',
                        background: 'var(--fold-tray-bg)',
                        overflow: 'hidden',
                        width: '100%',
                      }}>
                        <div style={{
                          width: `${groupPctA}%`,
                          height: '100%',
                          background: 'var(--fold-navy-btn)',
                          borderRadius: '9999px',
                          transition: 'width 0.3s ease',
                        }} />
                      </div>
                      <div className="tabular" style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.6rem',
                        fontSize: '0.78rem',
                        color: 'var(--text-secondary)',
                      }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.32rem', minWidth: 0 }}>
                          <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: 'var(--fold-navy-btn)', flexShrink: 0 }} />
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {household.nameA} <strong style={{ color: 'var(--text-primary)', fontWeight: 700 }}>{currency}{Math.round(groupShareA).toLocaleString('en-IN')}</strong>{' '}
                            <span style={{ color: 'var(--text-muted)' }}>({groupPctA}%)</span>
                          </span>
                        </span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.32rem', minWidth: 0 }}>
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {household.nameB} <strong style={{ color: 'var(--text-primary)', fontWeight: 700 }}>{currency}{Math.round(groupShareB).toLocaleString('en-IN')}</strong>{' '}
                            <span style={{ color: 'var(--text-muted)' }}>({groupPctB}%)</span>
                          </span>
                          <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: 'var(--text-muted)', flexShrink: 0 }} />
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Fold Passbook-style individual card per recurring item */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.68rem' }}>
                    {items.map((re) => {
                      const dueInfo = getNextRecurringDueInfo(re, expenses, now);
                      const catName = categories.find(c => c.id === re.category)?.name || 'Recurring';
                      const catIcon = categories.find(c => c.id === re.category)?.icon;
                      const resolved = resolveItemIcon(re, catIcon);
                      const payerLabel = re.paidBy === currentUser ? 'You' : (re.paidBy === 'A' ? household.nameA : household.nameB);
                      const linkedAcc = re.accountId ? accounts.find(a => a.id === re.accountId) : undefined;
                      const linkedAccIcon = linkedAcc ? resolveAccountIcon(linkedAcc) : null;
                      const isOverdue = re.isActive && dueInfo.daysUntil < 0;
                      const isDueSoon = re.isActive && dueInfo.daysUntil >= 0 && dueInfo.daysUntil <= 2;
                      const statusColor = !re.isActive
                        ? 'var(--text-muted)'
                        : isOverdue
                          ? 'var(--semantic-negative)'
                          : isDueSoon
                            ? 'var(--fold-navy-btn)'
                            : 'var(--text-muted)';
                      const nextDateStr = dueInfo.dueDate
                        ? dueInfo.dueDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
                        : `Day ${re.dueDateDay}`;

                      return (
                        <div
                          key={re.id}
                          onClick={() => {
                            triggerHaptic('light');
                            setSelectedDetailRec(re);
                          }}
                          style={{
                            background: 'var(--bg-card)',
                            border: '1px solid var(--border-color)',
                            borderRadius: '20px',
                            boxShadow: '0 2px 10px rgba(15, 23, 42, 0.04)',
                            padding: '0.95rem 1rem 0.78rem',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.72rem',
                            cursor: 'pointer',
                            opacity: re.isActive ? 1 : 0.72,
                            transition: 'transform 0.14s ease',
                          }}
                        >
                          {/* Top Row: Brand Squircle + Title/Category | Amount + Countdown */}
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.78rem', minWidth: 0, flex: 1 }}>
                              <div className="fold-icon-squircle" style={{ width: '44px', height: '44px', borderRadius: '14px', flexShrink: 0 }}>
                                {resolved && (isBrandIconKey(resolved) || re.icon)
                                  ? <CategoryIcon icon={resolved} size={isBrandIconKey(resolved) ? 24 : 20} color="var(--text-primary)" />
                                  : getCategoryIcon(re.category, 20, 'var(--text-primary)')}
                              </div>

                              <div style={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', gap: '0.16rem' }}>
                                <span style={{
                                  fontFamily: 'var(--font-title)',
                                  fontSize: '0.98rem',
                                  fontWeight: 700,
                                  letterSpacing: '-0.01em',
                                  color: 'var(--text-primary)',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                }}>
                                  {re.title}
                                </span>
                                <span style={{
                                  fontSize: '0.76rem',
                                  color: 'var(--text-muted)',
                                  fontWeight: 500,
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                }}>
                                  {catName}
                                </span>
                              </div>
                            </div>

                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.14rem', flexShrink: 0 }}>
                              <FoldAmount value={Math.round(re.amount)} sign="" overridePrecision={0} fontSize="1.14rem" color="var(--text-primary)" />
                              <span
                                className="tabular"
                                style={{
                                  fontSize: '0.72rem',
                                  fontWeight: isOverdue || isDueSoon ? 700 : 600,
                                  color: statusColor,
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {re.isActive ? formatCountdown(dueInfo.daysUntil) : 'Paused'}
                              </span>
                            </div>
                          </div>

                          {/* Passbook Footer Strip: Ownership/Account | Next Date + Chevron */}
                          <div style={{
                            borderTop: '1px solid var(--fold-divider)',
                            paddingTop: '0.58rem',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '0.5rem',
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', minWidth: 0, flex: 1 }}>
                              {!isSolo && (
                                <span
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    padding: '0.18rem 0.55rem',
                                    borderRadius: '999px',
                                    background: 'var(--bg-well)',
                                    color: 'var(--text-secondary)',
                                    fontSize: '0.7rem',
                                    fontWeight: 600,
                                    whiteSpace: 'nowrap',
                                  }}
                                >
                                  {isPersonalRecurring(re) ? 'Personal' : payerLabel}
                                </span>
                              )}
                              {linkedAcc && (
                                <span
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.28rem',
                                    fontSize: '0.72rem',
                                    fontWeight: 500,
                                    color: 'var(--text-muted)',
                                    minWidth: 0,
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap',
                                  }}
                                >
                                  {linkedAccIcon && (
                                    <CategoryIcon
                                      icon={linkedAccIcon}
                                      size={isBrandIconKey(linkedAccIcon) ? 14 : 12}
                                      color="var(--text-secondary)"
                                    />
                                  )}
                                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    {linkedAcc.name}
                                  </span>
                                </span>
                              )}
                            </div>

                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', flexShrink: 0, color: 'var(--text-muted)' }}>
                              <span className="tabular" style={{ fontSize: '0.73rem', fontWeight: 600 }}>
                                {re.isActive ? `Next: ${nextDateStr}` : `Day ${re.dueDateDay}`}
                              </span>
                              <ChevronRight size={14} />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      );
    }

    // Main View: Calendar-First Bills & Commitments Screen
    const [calYear, calMonth1] = recCalendarMonth.split('-').map(Number);
    const calMonth0 = calMonth1 - 1;
    const firstDayIndex = new Date(calYear, calMonth0, 1).getDay();
    const totalDays = new Date(calYear, calMonth0 + 1, 0).getDate();
    const isCurrentMonthSelected = recCalendarMonth === currentMonthStr;
    const isPastMonthSelected = recCalendarMonth < currentMonthStr;

    const monthOptions: Array<{ value: string; label: string }> = [];
    for (let offset = -5; offset <= 4; offset++) {
      const d = new Date(currentYear, currentMonthIdx + offset, 1);
      const val = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const lbl = d.toLocaleDateString('en-US', { month: 'long', year: '2-digit' }).replace(' ', " '");
      monthOptions.push({ value: val, label: lbl });
    }
    const selectedCalMonthLabel = monthOptions.find(o => o.value === recCalendarMonth)?.label ||
      new Date(calYear, calMonth0, 1).toLocaleDateString('en-US', { month: 'long', year: '2-digit' }).replace(' ', " '");
    const monthBadgeShort = new Date(calYear, calMonth0, 1).toLocaleDateString('en-US', { month: 'short' }).toUpperCase();

    const isMondayFirst = firstWeekday === 'Monday';
    const weekdayHeaders = isMondayFirst
      ? ['M', 'T', 'W', 'T', 'F', 'S', 'S']
      : ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
    const gridOffset = isMondayFirst ? (firstDayIndex + 6) % 7 : firstDayIndex;
    const gridCells: Array<number | null> = [
      ...Array(gridOffset).fill(null),
      ...Array.from({ length: totalDays }, (_, i) => i + 1),
    ];

    const monthScheduledRecs = scopeFilteredRecs.filter(
      re => re.isActive && isRecurringDueInMonth(re, recCalendarMonth, expenses, now) && !re.skippedMonths?.includes(recCalendarMonth)
    );

    const getEffectiveDayInMonth = (dueDay: number) => Math.max(1, Math.min(dueDay || 1, totalDays));

    const classifyItemStatus = (re: RecurringExpense): 'paid' | 'overdue' | 'upcoming' => {
      if (isRecurringPaidForMonth(re, expenses, recCalendarMonth)) return 'paid';
      const effDay = getEffectiveDayInMonth(re.dueDateDay);
      if (isPastMonthSelected || (isCurrentMonthSelected && effDay < currentDay)) {
        return 'overdue';
      }
      return 'upcoming';
    };

    const upcomingItems = monthScheduledRecs.filter(re => classifyItemStatus(re) === 'upcoming').sort((a, b) => a.dueDateDay - b.dueDateDay);
    const overdueItems = monthScheduledRecs.filter(re => classifyItemStatus(re) === 'overdue').sort((a, b) => a.dueDateDay - b.dueDateDay);
    const paidItems = monthScheduledRecs.filter(re => classifyItemStatus(re) === 'paid').sort((a, b) => a.dueDateDay - b.dueDateDay);

    const upcomingTotal = upcomingItems.reduce((s, r) => s + r.amount, 0);
    const overdueTotal = overdueItems.reduce((s, r) => s + r.amount, 0);
    const paidTotal = paidItems.reduce((s, r) => s + r.amount, 0);

    const clearedCount = paidItems.length;
    const totalDueCount = monthScheduledRecs.length;
    const clearedPct = totalDueCount > 0 ? Math.min(100, (clearedCount / totalDueCount) * 100) : 0;

    const activeStatusList =
      recStatusTab === 'upcoming'
        ? upcomingItems
        : recStatusTab === 'overdue'
          ? overdueItems
          : paidItems;

    const displayedStatusList = selectedCalendarDay !== null
      ? activeStatusList.filter(re => getEffectiveDayInMonth(re.dueDateDay) === selectedCalendarDay)
      : activeStatusList;

    return (
      <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.05rem', fontFamily: 'var(--font-sans)' }}>
        {renderRecScopeFilterBar()}

        {/* HERO CALENDAR CARD */}
        <div className="fold-inner-card" style={{ overflow: 'hidden' }}>
          {/* Month Selector + Cleared Progress */}
          <div style={{
            padding: '1rem 1.05rem 0.7rem 1.05rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.65rem',
          }}>
            <div style={{
              position: 'relative',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              cursor: 'pointer',
            }}>
              <span style={{
                fontFamily: 'var(--font-title)',
                fontSize: '1.04rem',
                fontWeight: 700,
                color: 'var(--text-primary)',
                letterSpacing: '-0.015em',
              }}>
                {selectedCalMonthLabel}
              </span>
              <ChevronDown size={15} style={{ color: 'var(--text-secondary)' }} />
              <select
                value={recCalendarMonth}
                onChange={(e) => {
                  triggerHaptic('light');
                  setRecCalendarMonth(e.target.value);
                  setSelectedCalendarDay(null);
                }}
                aria-label="Select bills month"
                style={{
                  position: 'absolute',
                  inset: 0,
                  opacity: 0,
                  width: '100%',
                  height: '100%',
                  cursor: 'pointer',
                }}
              >
                {monthOptions.map(opt => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>

            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" style={{ transform: 'rotate(-90deg)', flexShrink: 0 }}>
                <circle cx="12" cy="12" r="9" fill="none" stroke="var(--bg-well)" strokeWidth="3" />
                <circle
                  cx="12"
                  cy="12"
                  r="9"
                  fill="none"
                  stroke={clearedPct >= 100 && totalDueCount > 0 ? 'var(--semantic-positive)' : 'var(--accent)'}
                  strokeWidth="3"
                  strokeDasharray={2 * Math.PI * 9}
                  strokeDashoffset={(2 * Math.PI * 9) * (1 - clearedPct / 100)}
                  strokeLinecap="round"
                />
              </svg>
              <span className="tabular" style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                Cleared {clearedCount} / {totalDueCount}
              </span>
            </div>
          </div>

          {/* Weekday Headers */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(7, 1fr)',
            gap: '0.22rem',
            padding: '0 0.75rem 0.25rem 0.75rem',
            textAlign: 'center',
          }}>
            {weekdayHeaders.map((wd, idx) => (
              <span key={`${wd}-${idx}`} style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', padding: '0.2rem 0' }}>
                {wd}
              </span>
            ))}
          </div>

          {/* Calendar Day Grid with Inline Bill Icons + Status Dots */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(7, 1fr)',
            gap: '0.28rem 0.22rem',
            padding: '0.15rem 0.75rem 0.9rem 0.75rem',
          }}>
            {gridCells.map((day, idx) => {
              if (day === null) {
                return <div key={`empty-${idx}`} style={{ height: '42px' }} />;
              }

              const dayItems = monthScheduledRecs.filter(re => getEffectiveDayInMonth(re.dueDateDay) === day);
              const isToday = isCurrentMonthSelected && currentDay === day;
              const isSelected = selectedCalendarDay === day;

              if (dayItems.length > 0) {
                const firstItem = dayItems[0];
                const hasOverdue = dayItems.some(i => classifyItemStatus(i) === 'overdue');
                const hasUpcoming = dayItems.some(i => classifyItemStatus(i) === 'upcoming');
                const dotColor = hasOverdue
                  ? 'var(--semantic-negative)'
                  : hasUpcoming
                    ? 'var(--accent)'
                    : 'var(--semantic-positive)';
                const catIcon = categories.find(c => c.id === firstItem.category)?.icon;
                const resolved = resolveItemIcon(firstItem, catIcon);

                return (
                  <div
                    key={`day-${day}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      triggerHaptic('light');
                      const nextDay = isSelected ? null : day;
                      setSelectedCalendarDay(nextDay);
                      if (nextDay !== null) {
                        const statuses = dayItems.map(classifyItemStatus);
                        if (!statuses.includes(recStatusTab)) {
                          setRecStatusTab(statuses[0]);
                        }
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        triggerHaptic('light');
                        setSelectedCalendarDay(isSelected ? null : day);
                      }
                    }}
                    style={{
                      height: '42px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      position: 'relative',
                      cursor: 'pointer',
                    }}
                    title={dayItems.map(i => `${i.title} (${currency}${i.amount})`).join(', ')}
                  >
                    <div
                      className="fold-icon-squircle"
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '11px',
                        borderColor: isSelected ? 'var(--fold-focus-border)' : isToday ? 'var(--accent)' : 'var(--border-color)',
                        borderWidth: isSelected || isToday ? '2px' : '1px',
                        background: isSelected ? 'var(--accent-light)' : undefined,
                      }}
                    >
                      {resolved && (isBrandIconKey(resolved) || firstItem.icon)
                        ? <CategoryIcon icon={resolved} size={isBrandIconKey(resolved) ? 19 : 16} color="var(--text-primary)" />
                        : getCategoryIcon(firstItem.category, 16, 'var(--text-primary)')}
                    </div>

                    <span
                      style={{
                        position: 'absolute',
                        bottom: '0px',
                        width: '7px',
                        height: '7px',
                        borderRadius: '50%',
                        background: dotColor,
                        border: '1.5px solid var(--bg-card)',
                      }}
                    />

                    {dayItems.length > 1 && (
                      <span
                        className="tabular"
                        style={{
                          position: 'absolute',
                          top: '-1px',
                          right: '2px',
                          minWidth: '14px',
                          height: '14px',
                          borderRadius: '9999px',
                          background: 'var(--fold-navy-btn)',
                          color: 'var(--fold-navy-btn-text)',
                          fontSize: '0.58rem',
                          fontWeight: 800,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          padding: '0 3px',
                        }}
                      >
                        {dayItems.length}
                      </span>
                    )}
                  </div>
                );
              }

              return (
                <div
                  key={`day-${day}`}
                  onClick={() => {
                    if (selectedCalendarDay !== null) {
                      triggerHaptic('light');
                      setSelectedCalendarDay(null);
                    }
                  }}
                  style={{
                    height: '42px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: selectedCalendarDay !== null ? 'pointer' : 'default',
                  }}
                >
                  <span
                    className="tabular"
                    style={{
                      width: '34px',
                      height: '34px',
                      borderRadius: '10px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '0.88rem',
                      fontWeight: isToday ? 800 : 600,
                      color: isToday ? 'var(--text-primary)' : 'var(--text-secondary)',
                      border: isToday ? '1.5px solid var(--fold-focus-border)' : '1px solid transparent',
                      background: isToday ? 'var(--bg-well)' : 'transparent',
                    }}
                  >
                    {day}
                  </span>
                </div>
              );
            })}
          </div>

          {/* 3-Column Upcoming / Overdue / Paid Strip */}
          <div style={{
            borderTop: '1px solid var(--fold-divider)',
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            padding: '0.88rem 0.9rem',
            gap: '0.45rem',
          }}>
            {([
              { key: 'upcoming', label: 'Upcoming', total: upcomingTotal, dot: 'var(--accent)', amtColor: 'var(--text-primary)' },
              { key: 'overdue', label: 'Overdue', total: overdueTotal, dot: 'var(--semantic-negative)', amtColor: overdueTotal > 0 ? 'var(--semantic-negative)' : 'var(--text-primary)' },
              { key: 'paid', label: 'Paid', total: paidTotal, dot: 'var(--semantic-positive)', amtColor: paidTotal > 0 ? 'var(--semantic-positive)' : 'var(--text-primary)' },
            ] as const).map((col) => (
              <div
                key={col.key}
                role="button"
                tabIndex={0}
                onClick={() => {
                  triggerHaptic('light');
                  setRecStatusTab(col.key);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    triggerHaptic('light');
                    setRecStatusTab(col.key);
                  }
                }}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.2rem',
                  cursor: 'pointer',
                  padding: '0.2rem 0.25rem',
                  borderRadius: '10px',
                  background: recStatusTab === col.key ? 'var(--bg-well)' : 'transparent',
                  transition: 'background 0.15s ease',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.32rem', fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                  <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: col.dot, flexShrink: 0 }} />
                  <span>{col.label}</span>
                </span>
                <div style={{ paddingLeft: '0.62rem' }}>
                  <FoldAmount value={Math.round(col.total)} sign="" overridePrecision={0} fontSize="1.05rem" color={col.amtColor} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* UPCOMING | OVERDUE | PAID SEGMENT TABS */}
        <div className="segment-tabs" style={{ marginBottom: 0 }}>
          {([
            { id: 'upcoming', label: `Upcoming${upcomingItems.length > 0 ? ` (${upcomingItems.length})` : ''}` },
            { id: 'overdue', label: `Overdue${overdueItems.length > 0 ? ` (${overdueItems.length})` : ''}` },
            { id: 'paid', label: `Paid${paidItems.length > 0 ? ` (${paidItems.length})` : ''}` },
          ] as const).map((tab) => {
            const isSelected = recStatusTab === tab.id;
            return (
              <label
                key={tab.id}
                htmlFor={hapticFeedback ? IOS_HAPTIC_SWITCH_ID : undefined}
                role="tab"
                tabIndex={0}
                aria-selected={isSelected}
                className={`segment-tab ${isSelected ? 'active' : ''}`}
                onClick={() => {
                  triggerHaptic('light', { skipIosSwitch: true });
                  setRecStatusTab(tab.id);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    triggerHaptic('light');
                    setRecStatusTab(tab.id);
                  }
                }}
                style={{
                  cursor: 'pointer',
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

        {/* Day filter chip when tapped on calendar */}
        {selectedCalendarDay !== null && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 0.2rem' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
              Showing {monthBadgeShort} {selectedCalendarDay}
            </span>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setSelectedCalendarDay(null);
              }}
              className="fold-tag-pill"
              style={{ cursor: 'pointer' }}
            >
              Show all days
            </button>
          </div>
        )}

        {/* COMMITMENT CARDS FOR SELECTED STATUS TAB */}
        {activeRecs.length === 0 ? (
          <div className="fold-inner-card" style={{ padding: '1.85rem 1.25rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.85rem' }}>
            <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)', fontWeight: 500 }}>
              No recurring bills or subscriptions tracked yet.
            </div>
            <button
              type="button"
              className="fold-pill-navy"
              onClick={openNewRecurringModal}
              style={{ padding: '0.62rem 1.2rem', fontSize: '0.84rem' }}
            >
              <Plus size={15} />
              <span>Add Recurring Commitment</span>
            </button>
          </div>
        ) : displayedStatusList.length === 0 ? (
          <div className="fold-inner-card" style={{ padding: '1.65rem 1.25rem', textAlign: 'center', fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            {selectedCalendarDay !== null
              ? `No ${recStatusTab} items on ${monthBadgeShort} ${selectedCalendarDay}.`
              : recStatusTab === 'overdue'
                ? 'All caught up — no overdue bills this month.'
                : recStatusTab === 'paid'
                  ? 'No bills or subscriptions marked paid yet this month.'
                  : 'No upcoming items remaining for this month.'}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            {displayedStatusList.map((re) => {
              const effDay = getEffectiveDayInMonth(re.dueDateDay);
              const dueDateObj = new Date(calYear, calMonth0, effDay);
              const startToday = new Date(currentYear, currentMonthIdx, currentDay);
              const diffDays = Math.ceil((dueDateObj.getTime() - startToday.getTime()) / (1000 * 60 * 60 * 24));
              const catIcon = categories.find(c => c.id === re.category)?.icon;
              const resolved = resolveItemIcon(re, catIcon);
              const payerLabel = re.paidBy === currentUser ? 'You' : (re.paidBy === 'A' ? household.nameA : household.nameB);
              const statusSubtext =
                recStatusTab === 'paid'
                  ? `Paid · ${currency}${re.amount.toLocaleString()}`
                  : `${formatCountdown(diffDays)} · ${currency}${re.amount.toLocaleString()}`;
              const badgeHeaderColor = recStatusTab === 'paid' ? 'var(--semantic-positive)' : 'var(--semantic-negative)';

              return (
                <div
                  key={re.id}
                  onClick={() => {
                    triggerHaptic('light');
                    setSelectedDetailRec(re);
                  }}
                  className="fold-inner-card clickable"
                  style={{
                    padding: '0.92rem 1rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.8rem',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', minWidth: 0, flex: 1 }}>
                    <div className="fold-icon-squircle" style={{ width: '42px', height: '42px', flexShrink: 0 }}>
                      {resolved && (isBrandIconKey(resolved) || re.icon)
                        ? <CategoryIcon icon={resolved} size={isBrandIconKey(resolved) ? 23 : 19} color="var(--text-primary)" />
                        : getCategoryIcon(re.category, 19, 'var(--text-primary)')}
                    </div>

                    <div style={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', gap: '0.18rem' }}>
                      <span style={{
                        fontFamily: 'var(--font-title)',
                        fontSize: '0.96rem',
                        fontWeight: 600,
                        color: 'var(--text-primary)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}>
                        {re.title}
                      </span>
                      <span
                        className="tabular"
                        style={{
                          fontSize: '0.8rem',
                          fontWeight: recStatusTab === 'overdue' ? 600 : 500,
                          color: recStatusTab === 'overdue' ? 'var(--semantic-negative)' : 'var(--text-muted)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {statusSubtext}{!isSolo ? (isPersonalRecurring(re) ? ' · Personal' : ` · ${payerLabel}`) : ''}
                      </span>
                    </div>
                  </div>

                  {/* Fold Calendar Date Badge (Red/Green top strip + Day + Month) */}
                  <div
                    style={{
                      width: '44px',
                      height: '44px',
                      borderRadius: '11px',
                      overflow: 'hidden',
                      background: 'var(--bg-app)',
                      border: '1px solid var(--border-color)',
                      display: 'flex',
                      flexDirection: 'column',
                      flexShrink: 0,
                    }}
                  >
                    <div style={{ height: '8px', background: badgeHeaderColor, flexShrink: 0 }} />
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', lineHeight: 1.05 }}>
                      <span className="tabular" style={{ fontFamily: 'var(--font-title)', fontSize: '0.88rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                        {String(effDay).padStart(2, '0')}
                      </span>
                      <span style={{ fontSize: '0.56rem', fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.03em' }}>
                        {monthBadgeShort}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const renderCreateCategoryScreen = () => {
    const isEditMode = editingCategoryId !== null;

    const activeCategoryEmojis = EMOJI_CATEGORIES[emojiCategory] || [];
    const gridItems = buildUniqueIconGrid(categorySearchQuery, activeCategoryEmojis, editIcon);

    const handleSaveCategory = async (e?: React.FormEvent) => {
      if (e) e.preventDefault();
      if (!editName.trim()) {
        await showAlert('Validation Error', 'Please enter a category name');
        return;
      }

      if (isEditMode) {
        editCategory(editingCategoryId!, {
          name: editName.trim(),
          icon: editIcon,
          color: editColor,
          parentId: editParentId || undefined,
        });
      } else {
        const autoColor = CURATED_COLORS[categories.length % CURATED_COLORS.length] || editColor;
        addCategory({
          name: editName.trim(),
          icon: editIcon,
          color: autoColor,
          parentId: editParentId || undefined,
        });
      }

      triggerHaptic('success');
      closeCategorySheet();
    };

    return (
      <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', fontFamily: 'var(--font-sans)' }}>
        {/* Signature Fold Circular [✕] Title [Archive] Header */}
        <div className="fold-sheet-header" style={{ marginBottom: '0.1rem' }}>
          <button
            type="button"
            onClick={closeCategorySheet}
            aria-label="Close category editor"
            className="fold-circle-close-btn"
          >
            <X size={16} />
          </button>
          <div className="fold-sheet-title-wrap">
            <h3 className="fold-sheet-title">
              {isEditMode ? 'Edit Category' : 'Create Category'}
            </h3>
          </div>
          {isEditMode ? (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('medium');
                setArchiveWarningCategoryId(editingCategoryId);
              }}
              aria-label="Archive Category"
              title="Archive Category"
              style={{
                width: '36px',
                height: '36px',
                borderRadius: 'var(--radius-full)',
                background: 'var(--semantic-negative-bg)',
                border: '1px solid var(--semantic-negative-border)',
                color: 'var(--semantic-negative)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <Archive size={16} />
            </button>
          ) : (
            <span style={{ width: '36px' }} />
          )}
        </div>

        <form onSubmit={handleSaveCategory} style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
          {/* Fold Card: Icon Squircle + Borderless Name Input */}
          <div className="fold-inner-card" style={{ overflow: 'hidden' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', padding: '0.85rem 0.95rem' }}>
              <label
                htmlFor={hapticFeedback ? IOS_HAPTIC_SWITCH_ID : undefined}
                role="button"
                tabIndex={0}
                onClick={() => {
                  triggerHaptic('light', { skipIosSwitch: true });
                  setShowEmojiPicker(!showEmojiPicker);
                  setCategorySearchQuery('');
                  setTimeout(() => {
                    const searchEl = document.getElementById('emoji-search-input');
                    if (searchEl) searchEl.focus();
                  }, 50);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    triggerHaptic('light');
                    setShowEmojiPicker(!showEmojiPicker);
                  }
                }}
                className="fold-icon-squircle"
                style={{
                  width: '48px',
                  height: '48px',
                  cursor: 'pointer',
                  position: 'relative',
                  border: showEmojiPicker ? '1.5px solid var(--accent)' : undefined,
                  flexShrink: 0,
                  touchAction: 'manipulation',
                  userSelect: 'none',
                  WebkitUserSelect: 'none',
                }}
                title="Tap to change icon"
              >
                <CategoryIcon icon={editIcon} size={22} color="var(--text-primary)" />
                <span
                  style={{
                    position: 'absolute',
                    bottom: '-3px',
                    right: '-3px',
                    width: '18px',
                    height: '18px',
                    borderRadius: '50%',
                    background: 'var(--fold-navy-btn)',
                    color: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    border: '2px solid var(--bg-card)',
                  }}
                >
                  <Edit2 size={9} />
                </span>
              </label>

              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '0.12rem' }}>
                <span style={{ fontSize: '0.66rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-muted)' }}>
                  Category Name
                </span>
                <input
                  type="text"
                  placeholder="e.g. Dining Out"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  style={{
                    width: '100%',
                    background: 'none',
                    border: 'none',
                    outline: 'none',
                    color: 'var(--text-primary)',
                    fontSize: '0.98rem',
                    fontWeight: 600,
                    padding: '0.15rem 0',
                    fontFamily: 'var(--font-sans)',
                  }}
                  required
                />
              </div>
            </div>

            {/* Parent Category Selector (optional 2-level nesting) */}
            {(() => {
              const hasChildren = isEditMode && categories.some(c => c.parentId === editingCategoryId && !c.isArchived);
              const parentOptions = getParentCategories(categories)
                .filter(c => c.id !== editingCategoryId)
                .sort((a, b) => a.name.localeCompare(b.name));
              return (
                <div style={{ borderTop: '1px solid var(--fold-divider)', padding: '0.72rem 0.95rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
                  <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)', flexShrink: 0 }}>
                    Parent Category
                  </span>
                  {hasChildren ? (
                    <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                      Top-level (has subcategories)
                    </span>
                  ) : (
                    <select
                      value={editParentId}
                      onChange={(e) => setEditParentId(e.target.value)}
                      style={{
                        background: 'var(--bg-well)',
                        border: '1px solid var(--border-color)',
                        borderRadius: '10px',
                        color: 'var(--text-primary)',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        padding: '0.36rem 0.6rem',
                        maxWidth: '58%',
                        fontFamily: 'var(--font-sans)',
                      }}
                    >
                      <option value="">None (Top-level)</option>
                      {parentOptions.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  )}
                </div>
              );
            })()}
          </div>

          {/* Inline Icon Picker Widget */}
          {showEmojiPicker && (
            <FoldWidget
              icon={<Smile size={15} />}
              title="Select Icon"
              bodyStyle={{ padding: '0.85rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}
            >
              {/* Search Bar */}
              <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center' }}>
                <div className="fold-search-box" style={{ flex: 1 }}>
                  <Search size={15} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                  <input
                    id="emoji-search-input"
                    type="text"
                    placeholder="Search icons..."
                    value={categorySearchQuery}
                    onChange={(e) => setCategorySearchQuery(e.target.value)}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-primary)',
                      fontSize: '0.84rem',
                      outline: 'none',
                      width: '100%',
                      padding: 0,
                      fontFamily: 'var(--font-sans)',
                    }}
                  />
                  {categorySearchQuery && (
                    <button
                      type="button"
                      onClick={() => setCategorySearchQuery('')}
                      style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 0, display: 'flex' }}
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
              </div>

              {/* Emoji Category Tabs */}
              {!categorySearchQuery.trim() && (
                <div className="segment-tabs" style={{ marginBottom: 0 }}>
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
                        onClick={() => {
                          triggerHaptic('light');
                          setEmojiCategory(cat.id as any);
                        }}
                        className={`segment-tab ${isActive ? 'active' : ''}`}
                        style={{
                          padding: '0.32rem 0',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          border: 'none',
                          cursor: 'pointer',
                        }}
                      >
                        <CategoryIcon icon={cat.char} size={16} color={isActive ? 'var(--text-primary)' : 'var(--text-muted)'} />
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Icon Picker Grid */}
              <div
                className="no-scrollbar"
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(5, 1fr)',
                  gap: '0.5rem',
                  maxHeight: '200px',
                  overflowY: 'auto',
                  padding: '0.15rem',
                }}
              >
                {gridItems.length === 0 ? (
                  <div style={{ gridColumn: 'span 5', textAlign: 'center', padding: '1.25rem', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                    No matching icons found.
                  </div>
                ) : (
                  gridItems.map(item => {
                    const isSelected = editIcon === item.iconStr;
                    return (
                      <label
                        key={item.iconStr}
                        htmlFor={hapticFeedback ? IOS_HAPTIC_SWITCH_ID : undefined}
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          triggerHaptic('light', { skipIosSwitch: true });
                          setEditIcon(item.iconStr);
                        }}
                        className="fold-icon-squircle"
                        style={{
                          background: isSelected ? 'var(--accent-light)' : undefined,
                          border: isSelected ? '2px solid var(--accent)' : undefined,
                          height: '48px',
                          cursor: 'pointer',
                          padding: 0,
                          touchAction: 'manipulation',
                        }}
                      >
                        <CategoryIcon icon={item.iconStr} size={20} color="var(--text-primary)" />
                      </label>
                    );
                  })
                )}
              </div>
            </FoldWidget>
          )}

          <label
            htmlFor={hapticFeedback ? IOS_HAPTIC_SWITCH_ID : undefined}
            role="button"
            tabIndex={0}
            onClick={() => {
              triggerHaptic('medium', { skipIosSwitch: true });
              handleSaveCategory();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleSaveCategory();
              }
            }}
            className="fold-pill-navy"
            style={{
              padding: '0.78rem 1rem',
              width: '100%',
              justifyContent: 'center',
              fontSize: '0.88rem',
              cursor: 'pointer',
              touchAction: 'manipulation',
              userSelect: 'none',
              WebkitUserSelect: 'none',
            }}
          >
            <Check size={16} />
            <span>{isEditMode ? 'Save Changes' : 'Create Category'}</span>
          </label>
        </form>
      </div>
    );
  };

  const renderCategoriesScreen = () => {
    const activeCats = [...categories.filter(c => !c.isArchived)].sort((x, y) => x.name.localeCompare(y.name));
    const parentCats = getParentCategories(categories).sort((x, y) => x.name.localeCompare(y.name));
    const archivedCats = [...categories.filter(c => c.isArchived)].sort((x, y) => x.name.localeCompare(y.name));

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', fontFamily: 'var(--font-sans)' }} className="animate-fade-in">
        <label
          htmlFor={hapticFeedback ? IOS_HAPTIC_SWITCH_ID : undefined}
          role="button"
          tabIndex={0}
          onClick={() => {
            triggerHaptic('light', { skipIosSwitch: true });
            setEditingCategoryId(null);
            setEditName('');
            setEditIcon('🏠');
            setEditColor('#10b981');
            setEditParentId('');
            setIsAddingCategory(true);
            setCategorySearchQuery('');
            setShowEmojiPicker(false);
          }}
          className="fold-pill-navy"
          style={{
            width: '100%',
            padding: '0.72rem 1rem',
            fontSize: '0.84rem',
            justifyContent: 'center',
            gap: '0.45rem',
            cursor: 'pointer',
            touchAction: 'manipulation',
            userSelect: 'none',
            WebkitUserSelect: 'none',
          }}
        >
          <Plus size={16} />
          <span>Create New Category</span>
        </label>

        {/* Active Categories Fold Widget */}
        <FoldWidget
          icon={<Tag size={15} />}
          title="Active Categories"
          rightAction={
            <span className="fold-tag-pill tabular" style={{ background: 'var(--bg-card)' }}>
              {activeCats.length}
            </span>
          }
          bodyStyle={{ padding: '0.15rem 1rem', display: 'flex', flexDirection: 'column' }}
        >
          {parentCats.length === 0 ? (
            <div style={{ padding: '1.5rem 0.5rem', textAlign: 'center', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              No active categories.
            </div>
          ) : (
            parentCats.map((cat, idx) => {
              const subs = getSubcategories(cat.id, categories);
              return (
                <div
                  key={cat.id}
                  style={{
                    padding: '0.78rem 0',
                    borderTop: idx > 0 ? '1px solid var(--fold-divider)' : 'none',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.55rem',
                  }}
                >
                  <div
                    onClick={() => {
                      triggerHaptic('light');
                      setEditingCategoryId(cat.id);
                      setEditName(cat.name);
                      setEditIcon(cat.icon);
                      setEditColor(cat.color);
                      setEditParentId(cat.parentId || '');
                      setIsAddingCategory(true);
                      setCategorySearchQuery('');
                      setShowEmojiPicker(false);
                    }}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      cursor: 'pointer',
                      gap: '0.75rem',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0, flex: 1 }}>
                      <div className="fold-icon-squircle" style={{ width: '38px', height: '38px', flexShrink: 0 }}>
                        <CategoryIcon icon={cat.icon} size={18} color="var(--text-primary)" />
                      </div>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {cat.name}
                        </div>
                        {subs.length > 0 && (
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                            {subs.length} subcategor{subs.length === 1 ? 'y' : 'ies'}
                          </div>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        triggerHaptic('light');
                        setEditingCategoryId(null);
                        setEditName('');
                        setEditIcon(cat.icon);
                        setEditColor(cat.color);
                        setEditParentId(cat.id);
                        setIsAddingCategory(true);
                        setCategorySearchQuery('');
                        setShowEmojiPicker(false);
                      }}
                      className="fold-tag-pill"
                      style={{
                        background: 'var(--bg-well)',
                        border: '1px solid var(--border-color)',
                        color: 'var(--text-secondary)',
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        padding: '0.22rem 0.5rem',
                        cursor: 'pointer',
                        flexShrink: 0,
                      }}
                      title={`Add subcategory under ${cat.name}`}
                    >
                      + Sub
                    </button>
                    <ChevronRight size={15} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                  </div>

                  {subs.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.38rem', paddingLeft: '3.15rem' }}>
                      {subs.map((sub) => (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => {
                            triggerHaptic('light');
                            setEditingCategoryId(sub.id);
                            setEditName(sub.name);
                            setEditIcon(sub.icon);
                            setEditColor(sub.color);
                            setEditParentId(sub.parentId || '');
                            setIsAddingCategory(true);
                            setCategorySearchQuery('');
                            setShowEmojiPicker(false);
                          }}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            padding: '0.26rem 0.55rem',
                            borderRadius: '999px',
                            background: 'var(--bg-well)',
                            border: '1px solid var(--border-color)',
                            color: 'var(--text-primary)',
                            fontSize: '0.72rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          <CategoryIcon icon={sub.icon} size={12} color="var(--text-secondary)" />
                          <span>{sub.name}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </FoldWidget>

        {/* Collapsible Archived Categories Fold Widget */}
        {archivedCats.length > 0 && (
          <FoldWidget
            icon={<Archive size={15} />}
            title="Archived Categories"
            onHeaderClick={() => {
              triggerHaptic('light');
              setShowArchived(!showArchived);
            }}
            rightAction={
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <span className="fold-tag-pill tabular" style={{ background: 'var(--bg-card)' }}>
                  {archivedCats.length}
                </span>
                {showArchived ? <ChevronUp size={15} style={{ color: 'var(--text-muted)' }} /> : <ChevronDown size={15} style={{ color: 'var(--text-muted)' }} />}
              </div>
            }
            bodyStyle={showArchived ? { padding: '0.15rem 1rem', display: 'flex', flexDirection: 'column' } : { display: 'none' }}
          >
            {archivedCats.map((cat, idx) => (
              <div
                key={cat.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '0.72rem 0',
                  borderTop: idx > 0 ? '1px solid var(--fold-divider)' : 'none',
                  opacity: 0.72,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', minWidth: 0 }}>
                  <div className="fold-icon-squircle" style={{ width: '34px', height: '34px', flexShrink: 0 }}>
                    <CategoryIcon icon={cat.icon} size={16} color="var(--text-muted)" />
                  </div>
                  <span style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {cat.name}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    toggleArchiveCategory(cat.id);
                  }}
                  className="fold-tag-pill"
                  style={{
                    background: 'var(--bg-card)',
                    color: 'var(--primary)',
                    cursor: 'pointer',
                    padding: '0.28rem 0.62rem',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                  }}
                  title="Restore Category"
                >
                  <RotateCcw size={12} />
                  <span>Restore</span>
                </button>
              </div>
            ))}
          </FoldWidget>
        )}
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
        setAccFormError('Please enter a name for this account.');
        return;
      }
      setAccFormError('');

      const limitVal = parseFloat(accLimit.replace(/,/g, ''));
      const parsedLimit = isNaN(limitVal) || limitVal <= 0 ? undefined : limitVal;
      const cleanLast4 = accLast4.replace(/\D/g, '').slice(0, 4);

      const payload = {
        name: accName.trim(),
        type: accType,
        owner: isSolo ? 'A' : accOwner,
        limit: parsedLimit,
        last4: cleanLast4 || undefined,
        cardNetwork: accType === 'credit' ? (accCardNetwork || undefined) : undefined,
        statementPdfPassword: accType === 'credit' ? (accStatementPdfPassword.trim() || undefined) : undefined,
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

      triggerHaptic('success');
      setShowAccountForm(false);
      setEditingAccountId(null);
      setAccName('');
      setAccType('debit');
      setAccOwner('A');
      setAccLimit('');
      setAccLast4('');
      setAccCardNetwork('');
      setAccFormError('');
      setAccStatementPdfPassword('');
      setShowAccPdfPassword(false);
      setAccColor('#0a2d67');
      setAccIcon('🏦');
      setAccDefaultForPayer(null);
      setAccEnableRewards(false);
      setAccRewardPreset('custom');
      setAccRewardConfig(undefined);
    };

    const openNewAccountForm = (defaultType: 'credit' | 'debit' | 'cash' | 'upi' | 'other' = 'debit') => {
      setEditingAccountId(null);
      setAccName('');
      setAccType(defaultType);
      setAccOwner(currentUser);
      setAccLimit('');
      setAccLast4('');
      setAccCardNetwork('');
      setAccFormError('');
      setAccStatementPdfPassword('');
      setShowAccPdfPassword(false);
      setAccColor('#0a2d67');
      setAccIcon(defaultType === 'credit' ? '💳' : defaultType === 'cash' ? '💵' : defaultType === 'upi' ? '📱' : '🏦');
      setAccDefaultForPayer(null);
      setAccEnableRewards(false);
      setAccRewardPreset('custom');
      setAccRewardConfig(undefined);
      setShowAccountForm(true);
    };

    const triggerEditAccount = (acc: Account) => {
      setEditingAccountId(acc.id);
      setAccName(acc.name);
      setAccType(acc.type);
      setAccOwner(acc.owner);
      setAccLimit(acc.limit ? acc.limit.toLocaleString('en-IN') : '');
      setAccLast4(acc.last4 || '');
      setAccCardNetwork(acc.cardNetwork || '');
      setAccFormError('');
      setAccStatementPdfPassword(acc.statementPdfPassword || '');
      setShowAccPdfPassword(false);
      setAccColor(acc.color);
      setAccIcon(resolveAccountIcon(acc, '🏦'));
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

    const renderAccRowLabel = (icon: React.ReactNode, label: string) => (
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.58rem',
          fontSize: '0.84rem',
          fontWeight: 600,
          color: 'var(--text-primary)',
          flexShrink: 0,
        }}
      >
        <span style={{ display: 'inline-flex', color: 'var(--text-primary)', flexShrink: 0 }}>{icon}</span>
        <span>{label}</span>
      </span>
    );

    return (
      <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: showAccountForm ? '0.9rem' : '1.1rem', paddingBottom: '2.25rem' }}>
        {showAccountForm ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: '0.6rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setShowAccountForm(false);
                  setEditingAccountId(null);
                }}
                aria-label="Go back"
                className="fold-circle-close-btn"
              >
                <ChevronLeft size={18} />
              </button>
              <h2 style={{ fontSize: '1.16rem', fontFamily: 'var(--font-title)', fontWeight: 800, letterSpacing: '-0.02em', margin: 0 }}>
                {isEditMode ? 'Edit Account' : 'New Account'}
              </h2>
            </div>
            {isEditMode && editingAccountId ? (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('warning');
                  triggerArchiveAccount(editingAccountId, accName);
                }}
                aria-label="Archive account"
                title="Archive account"
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '50%',
                  background: 'var(--semantic-negative-bg)',
                  border: '1px solid var(--semantic-negative-border)',
                  color: 'var(--semantic-negative)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  padding: 0,
                }}
              >
                <Archive size={16} />
              </button>
            ) : (
              <span style={{ width: '36px', flexShrink: 0 }} />
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', minHeight: '36px', width: '100%' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <label
                htmlFor={hapticFeedback ? IOS_HAPTIC_SWITCH_ID : undefined}
                role="button"
                tabIndex={0}
                aria-label="Go back"
                onClick={() => {
                  triggerHaptic('light', { skipIosSwitch: true });
                  setActiveSubScreen(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    triggerHaptic('light');
                    setActiveSubScreen(null);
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
                Accounts
              </h2>
            </div>

            <label
              htmlFor={hapticFeedback ? IOS_HAPTIC_SWITCH_ID : undefined}
              role="button"
              tabIndex={0}
              aria-label="Accounts settings"
              title="Accounts Settings"
              onClick={() => {
                triggerHaptic('light', { skipIosSwitch: true });
                setShowAccountsSettingsSheet(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  triggerHaptic('light');
                  setShowAccountsSettingsSheet(true);
                }
              }}
              style={{
                color: 'var(--text-muted)',
                cursor: 'pointer',
                padding: '0.35rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: '50%',
                touchAction: 'manipulation',
                userSelect: 'none',
                WebkitUserSelect: 'none',
              }}
            >
              <MoreVertical size={20} />
            </label>
          </div>
        )}

        {showAccountForm ? (
          <form onSubmit={handleSaveAccountForm} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', paddingBottom: '4.5rem' }}>
            {/* ── Quick-Add Card Templates (create mode, credit cards only) ── */}
            {!isEditMode && accType === 'credit' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', paddingLeft: '0.2rem' }}>
                  Quick fill from template
                </span>
                <div className="no-scrollbar" style={{ display: 'flex', gap: '0.4rem', overflowX: 'auto', paddingBottom: '0.15rem', scrollbarWidth: 'none' }}>
                  {CARD_REWARD_PRESETS_LIST.map((preset) => {
                    const isSelected = accRewardPreset === preset.id && accEnableRewards;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          setAccRewardPreset(preset.id);
                          setAccRewardConfig(preset.config);
                          setAccEnableRewards(true);
                          setAccName(preset.name);
                          setAccFormError('');
                          const detectedBank = getBankIconForName(preset.name);
                          if (detectedBank) setAccIcon(detectedBank);
                          else if (preset.icon) setAccIcon(preset.icon);
                          if (preset.color) setAccColor(preset.color);
                        }}
                        className={`fold-filter-pill ${isSelected ? 'active' : ''}`}
                        style={{ flexShrink: 0, padding: '0.38rem 0.78rem', fontSize: '0.75rem' }}
                      >
                        <CategoryIcon icon={getBankIconForName(preset.name) || preset.icon} size={getBankIconForName(preset.name) ? 14 : 13} color="currentColor" />
                        <span>{preset.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ── Card 1: Account Name & Bank / Card Icon ── */}
            <div className="fold-inner-card" style={{ overflow: 'hidden' }}>
              <div className="fold-form-row" style={{ display: 'flex', gap: '0.85rem', alignItems: 'center', paddingTop: '0.85rem', paddingBottom: '0.85rem' }}>
                <div className="fold-icon-squircle" style={{ width: '48px', height: '48px', flexShrink: 0 }}>
                  <CategoryIcon icon={accIcon || '🏦'} size={isBrandIconKey(accIcon) ? 28 : 22} color="var(--text-primary)" />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0, gap: '0.15rem' }}>
                  <span style={{ fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)' }}>
                    {accType === 'credit' ? 'Card Name' : 'Account Name'}
                  </span>
                  <input
                    type="text"
                    placeholder={accType === 'credit' ? 'e.g. HDFC Regalia, OneCard' : 'e.g. HDFC Savings, Cash Wallet'}
                    value={accName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setAccName(val);
                      if (accFormError && val.trim()) setAccFormError('');
                      if (!editingAccountId && ['🏦', '💳', '💵', '📱', '🪙'].includes(accIcon)) {
                        const detected = getBankIconForName(val);
                        if (detected) setAccIcon(detected);
                      }
                    }}
                    style={{
                      width: '100%',
                      background: 'none',
                      border: 'none',
                      outline: 'none',
                      padding: 0,
                      fontSize: '0.96rem',
                      fontWeight: 700,
                      fontFamily: 'var(--font-title)',
                      color: 'var(--text-primary)',
                    }}
                  />
                  {accFormError && (
                    <span style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--semantic-negative)' }}>
                      {accFormError}
                    </span>
                  )}
                </div>
              </div>

              <div className="fold-form-row" style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                {renderAccRowLabel(<Landmark size={16} />, 'Bank / Icon')}
                <div className="no-scrollbar" style={{ display: 'flex', gap: '0.45rem', overflowX: 'auto', padding: '0.1rem 0', scrollbarWidth: 'none' }}>
                  {[
                    ...BANK_ICON_OPTIONS.map((b) => ({ key: b.key, label: b.label, isBank: true })),
                    ...['💳', '🏦', '💵', '👛', '🪙', '🛍️', '🐷', '💼'].map((emo) => ({ key: emo, label: emo, isBank: false })),
                  ].map((opt) => {
                    const isSelected = accIcon === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        title={opt.label}
                        aria-label={opt.label}
                        onClick={() => {
                          triggerHaptic('light');
                          setAccIcon(opt.key);
                        }}
                        className="fold-icon-squircle"
                        style={{
                          width: '38px',
                          height: '38px',
                          flexShrink: 0,
                          cursor: 'pointer',
                          padding: 0,
                          border: isSelected ? '2px solid var(--fold-navy-btn)' : '1px solid var(--border-color)',
                          background: isSelected && !opt.isBank ? 'var(--fold-navy-btn)' : opt.isBank ? 'var(--bg-card)' : undefined,
                          boxShadow: isSelected && opt.isBank ? '0 0 0 2px rgba(10, 38, 91, 0.14)' : 'none',
                          transition: 'all 0.15s ease',
                          outline: 'none',
                        }}
                      >
                        <CategoryIcon
                          icon={opt.key}
                          size={opt.isBank ? 22 : 17}
                          color={isSelected && !opt.isBank ? '#ffffff' : 'var(--text-primary)'}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* ── Card 2: Type, Owner, Limit & Card Details ── */}
            <div className="fold-inner-card" style={{ overflow: 'hidden' }}>
              {/* Type Row */}
              <div className="fold-form-row" style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                {renderAccRowLabel(<Layers size={16} />, 'Type')}
                <div
                  className="no-scrollbar"
                  style={{
                    flex: 1,
                    minWidth: 0,
                    display: 'flex',
                    gap: '0.38rem',
                    overflowX: 'auto',
                    justifyContent: 'flex-start',
                    scrollbarWidth: 'none',
                  }}
                >
                  {(['credit', 'debit', 'cash', 'upi', 'other'] as const).map((t) => {
                    const isSelected = accType === t;
                    const label = t === 'upi' ? 'UPI' : t === 'debit' ? 'Bank' : t.charAt(0).toUpperCase() + t.slice(1);
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          setAccType(t);
                          if (t === 'credit' && accIcon === '🏦') setAccIcon('💳');
                          else if (t === 'cash' && accIcon === '🏦') setAccIcon('💵');
                          else if (t === 'upi' && accIcon === '🏦') setAccIcon('📱');
                          else if (t === 'other' && accIcon === '🏦') setAccIcon('🪙');
                          else if (t === 'debit' && (accIcon === '💳' || accIcon === '💵' || accIcon === '📱' || accIcon === '🪙')) setAccIcon('🏦');
                        }}
                        style={{
                          flexShrink: 0,
                          padding: '0.34rem 0.72rem',
                          borderRadius: '9999px',
                          border: 'none',
                          background: isSelected ? 'var(--fold-navy-btn)' : 'var(--fold-slate-btn)',
                          color: isSelected ? 'var(--fold-navy-btn-text)' : 'var(--text-primary)',
                          fontSize: '0.75rem',
                          fontWeight: isSelected ? 700 : 600,
                          fontFamily: 'var(--font-sans)',
                          cursor: 'pointer',
                          whiteSpace: 'nowrap',
                          transition: 'background 0.16s ease, color 0.16s ease',
                        }}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Card Network Row (Credit Cards Only) */}
              {accType === 'credit' && (
                <div className="fold-form-row" style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                  {renderAccRowLabel(<CreditCard size={16} />, 'Network')}
                  <div
                    className="no-scrollbar"
                    style={{
                      flex: 1,
                      minWidth: 0,
                      display: 'flex',
                      gap: '0.35rem',
                      overflowX: 'auto',
                      justifyContent: 'flex-start',
                      scrollbarWidth: 'none',
                    }}
                  >
                    {(['', 'VISA', 'Mastercard', 'RuPay', 'Amex', 'Diners'] as const).map((net) => {
                      const isSelected = accCardNetwork === net;
                      return (
                        <button
                          key={net || 'auto'}
                          type="button"
                          onClick={() => {
                            triggerHaptic('light');
                            setAccCardNetwork(net);
                          }}
                          style={{
                            flexShrink: 0,
                            padding: '0.32rem 0.65rem',
                            borderRadius: '9999px',
                            border: 'none',
                            background: isSelected ? 'var(--fold-navy-btn)' : 'var(--fold-slate-btn)',
                            color: isSelected ? 'var(--fold-navy-btn-text)' : 'var(--text-primary)',
                            fontSize: '0.73rem',
                            fontWeight: isSelected ? 700 : 600,
                            fontFamily: 'var(--font-sans)',
                            cursor: 'pointer',
                            whiteSpace: 'nowrap',
                            transition: 'background 0.16s ease, color 0.16s ease',
                          }}
                        >
                          {net || 'Auto'}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Owner Row */}
              {!isSolo && (
                <div className="fold-form-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.65rem' }}>
                  {renderAccRowLabel(<Users size={16} />, 'Owner')}
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '3px',
                      padding: '3px',
                      borderRadius: '11px',
                      background: 'var(--bg-well)',
                      minWidth: 0,
                    }}
                  >
                    {(['joint', 'A', 'B'] as const).map((owner) => {
                      const isSelected = accOwner === owner;
                      const label = owner === 'joint' ? 'Joint' : owner === 'A' ? household.nameA : household.nameB;
                      return (
                        <button
                          key={owner}
                          type="button"
                          onClick={() => {
                            triggerHaptic('light');
                            setAccOwner(owner);
                          }}
                          style={{
                            padding: '0.32rem 0.64rem',
                            borderRadius: '8px',
                            border: 'none',
                            background: isSelected ? 'var(--fold-navy-btn)' : 'transparent',
                            color: isSelected ? 'var(--fold-navy-btn-text)' : 'var(--text-secondary)',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            fontFamily: 'var(--font-sans)',
                            cursor: 'pointer',
                            whiteSpace: 'nowrap',
                            transition: 'background 0.16s ease, color 0.16s ease',
                            boxShadow: isSelected ? '0 1px 2px rgba(10, 38, 91, 0.12)' : 'none',
                          }}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Credit Limit / Monthly Limit Row */}
              <div className="fold-form-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.65rem' }}>
                {renderAccRowLabel(<Gauge size={16} />, accType === 'credit' ? 'Credit limit' : 'Monthly limit')}
                <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.2rem', flex: 1, minWidth: 0 }}>
                  <span style={{ fontSize: '0.84rem', fontWeight: 600, color: accLimit ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                    {currency}
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    className="tabular"
                    placeholder="No limit"
                    value={accLimit}
                    onChange={(e) => setAccLimit(formatNumberString(e.target.value))}
                    style={{
                      width: '100%',
                      maxWidth: '130px',
                      background: 'none',
                      border: 'none',
                      outline: 'none',
                      padding: 0,
                      textAlign: 'right',
                      fontSize: '0.84rem',
                      fontWeight: 600,
                      fontFamily: 'var(--font-sans)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </div>
              </div>

              {/* Last 4 Digits Row */}
              {(accType === 'credit' || accType === 'debit') && (
                <div className="fold-form-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.65rem' }}>
                  {renderAccRowLabel(<Hash size={16} />, 'Last 4 digits')}
                  <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.2rem', flex: 1, minWidth: 0 }}>
                    <span style={{ fontSize: '0.84rem', fontWeight: 700, color: accLast4 ? 'var(--text-primary)' : 'var(--text-muted)', letterSpacing: '0.02em' }}>
                      **
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      className="tabular"
                      placeholder="4628"
                      value={accLast4}
                      onChange={(e) => setAccLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      style={{
                        width: '48px',
                        background: 'none',
                        border: 'none',
                        outline: 'none',
                        padding: 0,
                        textAlign: 'right',
                        fontSize: '0.84rem',
                        fontWeight: 600,
                        fontFamily: 'var(--font-sans)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </div>
                </div>
              )}

              {/* Statement PDF Password (Credit Cards Only) */}
              {accType === 'credit' && (
                <div className="fold-form-row" style={{ display: 'flex', flexDirection: 'column', gap: '0.22rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.65rem' }}>
                    {renderAccRowLabel(<Lock size={16} />, 'PDF password')}
                    <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.35rem', flex: 1, minWidth: 0 }}>
                      <input
                        type={showAccPdfPassword ? 'text' : 'password'}
                        placeholder="Optional"
                        value={accStatementPdfPassword}
                        onChange={(e) => setAccStatementPdfPassword(e.target.value)}
                        style={{
                          width: '100%',
                          maxWidth: '150px',
                          background: 'none',
                          border: 'none',
                          outline: 'none',
                          padding: 0,
                          textAlign: 'right',
                          fontSize: '0.84rem',
                          fontWeight: 600,
                          fontFamily: 'var(--font-sans)',
                          color: 'var(--text-primary)',
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowAccPdfPassword((v) => !v)}
                        style={{
                          background: 'none',
                          border: 'none',
                          padding: '0.15rem',
                          color: 'var(--text-muted)',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                        }}
                        aria-label={showAccPdfPassword ? 'Hide password' : 'Show password'}
                      >
                        {showAccPdfPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', paddingLeft: '1.6rem' }}>
                    Used to auto-unlock emailed statements
                  </span>
                </div>
              )}
            </div>

            {/* ── Card 3: Defaults & Rewards ── */}
            <div className="fold-inner-card" style={{ overflow: 'hidden' }}>
              {isSolo ? (
                <div className="fold-form-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.65rem' }}>
                  {renderAccRowLabel(<Star size={16} />, 'Default account')}
                  <FoldSwitch
                    compact
                    checked={accDefaultForPayer === 'A'}
                    onChange={(checked) => setAccDefaultForPayer(checked ? 'A' : null)}
                    ariaLabel="Set as default payment account"
                    hapticEnabled={hapticFeedback}
                  />
                </div>
              ) : (
                <div className="fold-form-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.65rem' }}>
                  {renderAccRowLabel(<Star size={16} />, 'Default for')}
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '3px',
                      padding: '3px',
                      borderRadius: '11px',
                      background: 'var(--bg-well)',
                      minWidth: 0,
                    }}
                  >
                    {([null, 'A', 'B'] as const).map((payerKey) => {
                      const isSelected = accDefaultForPayer === payerKey;
                      const label = payerKey === null ? 'None' : payerKey === 'A' ? household.nameA : household.nameB;
                      return (
                        <button
                          key={payerKey ?? 'none'}
                          type="button"
                          onClick={() => {
                            triggerHaptic('light');
                            setAccDefaultForPayer(payerKey);
                          }}
                          style={{
                            padding: '0.32rem 0.64rem',
                            borderRadius: '8px',
                            border: 'none',
                            background: isSelected ? 'var(--fold-navy-btn)' : 'transparent',
                            color: isSelected ? 'var(--fold-navy-btn-text)' : 'var(--text-secondary)',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            fontFamily: 'var(--font-sans)',
                            cursor: 'pointer',
                            whiteSpace: 'nowrap',
                            transition: 'background 0.16s ease, color 0.16s ease',
                            boxShadow: isSelected ? '0 1px 2px rgba(10, 38, 91, 0.12)' : 'none',
                          }}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Card Reward Points & Cashback Settings (Credit Cards Only) */}
              {accType === 'credit' && (
                <div className="fold-form-row" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.65rem' }}>
                    {renderAccRowLabel(<Sparkles size={16} />, 'Track rewards')}
                    <FoldSwitch
                      compact
                      checked={accEnableRewards}
                      onChange={(enabled) => {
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
                      ariaLabel="Track rewards & cashback"
                      hapticEnabled={hapticFeedback}
                    />
                  </div>

                  {accEnableRewards && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', borderTop: '1px solid var(--fold-divider)', paddingTop: '0.75rem' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                        <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                          Reward Template
                        </span>
                        <div className="no-scrollbar" style={{ display: 'flex', gap: '0.4rem', overflowX: 'auto', paddingBottom: '0.15rem', scrollbarWidth: 'none' }}>
                          {CARD_REWARD_PRESETS_LIST.map((preset) => {
                            const isSelected = accRewardPreset === preset.id;
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                onClick={() => {
                                  triggerHaptic('light');
                                  setAccRewardPreset(preset.id);
                                  setAccRewardConfig(preset.config);
                                  // Only fill name/icon/color when empty so edits aren't overwritten
                                  if (!accName.trim()) setAccName(preset.name);
                                  if (!isBrandIconKey(accIcon) && ['🏦', '💳', '💵', '📱', '🪙'].includes(accIcon)) {
                                    const detectedBank = getBankIconForName(preset.name);
                                    if (detectedBank) setAccIcon(detectedBank);
                                    else if (preset.icon) setAccIcon(preset.icon);
                                  }
                                }}
                                className={`fold-filter-pill ${isSelected ? 'active' : ''}`}
                                style={{
                                  flexShrink: 0,
                                  padding: '0.35rem 0.72rem',
                                  fontSize: '0.74rem',
                                }}
                              >
                                <CategoryIcon icon={getBankIconForName(preset.name) || preset.icon} size={getBankIconForName(preset.name) ? 14 : 13} color="currentColor" />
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
                            fontSize: '0.74rem',
                            color: 'var(--text-secondary)'
                          }}>
                            <div style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.25rem' }}>
                              {activePreset.name} Perks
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
                          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                            Reward Unit
                          </span>
                          <input
                            type="text"
                            className="form-input"
                            placeholder="e.g. Cashback"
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
                            style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-primary)', borderRadius: '10px', padding: '0.45rem 0.65rem' }}
                          />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                            Base Rate (%)
                          </span>
                          <input
                            type="number"
                            step="0.1"
                            className="form-input tabular"
                            placeholder="1.0"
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
                            style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-primary)', borderRadius: '10px', padding: '0.45rem 0.65rem' }}
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Sticky Bottom Submit Bar */}
            <div
              style={{
                position: 'sticky',
                bottom: 0,
                padding: '0.65rem 0 calc(0.25rem + env(safe-area-inset-bottom, 0px))',
                background: 'linear-gradient(to top, var(--bg-app) 72%, transparent)',
                zIndex: 5,
              }}
            >
              <button
                type="submit"
                className="fold-pill-navy"
                style={{
                  width: '100%',
                  padding: '0.84rem 1rem',
                  fontSize: '0.9rem',
                  fontWeight: 700,
                  justifyContent: 'center',
                  gap: '0.4rem',
                  boxShadow: '0 6px 18px rgba(10, 38, 91, 0.18)',
                }}
              >
                <Check size={16} />
                <span>{isEditMode ? 'Save Changes' : 'Create Account'}</span>
              </button>
            </div>
          </form>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {(() => {
              const partnerUser: 'A' | 'B' = currentUser === 'A' ? 'B' : 'A';
              const partnerName = (partnerUser === 'A' ? household.nameA : household.nameB)?.trim() || 'Partner';
              const activeAccounts = accounts.filter(a => a.status !== 'archived');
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

              const effectiveOwnerFilter =
                accountOwnerFilter === 'A' || accountOwnerFilter === 'B' ? accountOwnerFilter : 'all';

              const filteredAccounts = activeAccounts.filter(
                a => effectiveOwnerFilter === 'all' || a.owner === effectiveOwnerFilter
              );

              const categoryNameMap = Object.fromEntries(categories.map(c => [c.id, c.name]));
              const monthlyExpensesForSelectedMonth = expenses.filter(
                e => e.date && e.date.startsWith(accountMonthFilter) && !e.isSettlement
              );

              const creditAccounts = [...filteredAccounts]
                .filter(a => a.type === 'credit')
                .sort((x, y) => x.name.localeCompare(y.name));
              const bankAndWalletAccounts = [...filteredAccounts]
                .filter(a => a.type !== 'credit')
                .sort((x, y) => x.name.localeCompare(y.name));

              const detailAccount = detailAccountId ? accounts.find(a => a.id === detailAccountId) || null : null;
              const shellEl = typeof document !== 'undefined' ? (document.querySelector('.mobile-shell') || document.body) : null;

              const [selY, selM] = accountMonthFilter.split('-');
              const selectedMonthLabel = new Date(parseInt(selY, 10), parseInt(selM, 10) - 1, 1).toLocaleDateString('en-US', {
                month: 'short',
                year: 'numeric',
              });

              const monthPickerControl = (
                <div
                  style={{
                    position: 'relative',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.28rem',
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '9999px',
                    padding: '0.24rem 0.65rem',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    color: 'var(--text-primary)',
                  }}
                >
                  <select
                    aria-label="Filter account spend by month"
                    value={accountMonthFilter}
                    onChange={(e) => {
                      triggerHaptic('light');
                      setAccountMonthFilter(e.target.value);
                    }}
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
                  <span>{selectedMonthLabel}</span>
                  <ChevronDown size={11} style={{ color: 'var(--text-secondary)' }} />
                </div>
              );

              return (
                <>
                  {/* Segmented Owner Filter Tabs */}
                  {!isSolo && (
                    <div className="segment-tabs" role="tablist" aria-label="Account owner filter">
                      {(
                        [
                          { id: 'all', label: 'All accounts' },
                          { id: currentUser, label: 'Mine' },
                          { id: partnerUser, label: partnerName },
                        ] as const
                      ).map((tab) => {
                        const isSelected = effectiveOwnerFilter === tab.id;
                        return (
                          <label
                            key={tab.id}
                            htmlFor={hapticFeedback ? IOS_HAPTIC_SWITCH_ID : undefined}
                            role="tab"
                            tabIndex={0}
                            aria-selected={isSelected}
                            onClick={() => {
                              triggerHaptic('light', { skipIosSwitch: true });
                              setAccountOwnerFilter(tab.id);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                triggerHaptic('light');
                                setAccountOwnerFilter(tab.id);
                              }
                            }}
                            className={`segment-tab ${isSelected ? 'active' : ''}`}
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

                  {activeAccounts.length === 0 ? (
                    <div className="fold-inner-card" style={{ padding: '2.25rem 1.25rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                      No payment accounts configured yet. Tap below to add one.
                    </div>
                  ) : filteredAccounts.length === 0 ? (
                    <div className="fold-inner-card" style={{ padding: '2.25rem 1.25rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                      No accounts assigned to this member yet.
                    </div>
                  ) : (
                    <>
                      {/* Pager Header: Credit cards · Bank & cash + dots + Month Picker */}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 0.25rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                          {creditAccounts.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic('light');
                                setAccountsPagerIndex(0);
                                accountsPagerRef.current?.scrollTo({ left: 0, behavior: 'smooth' });
                              }}
                              style={{
                                background: 'none',
                                border: 'none',
                                padding: 0,
                                fontSize: '0.88rem',
                                fontWeight: accountsPagerIndex === 0 || bankAndWalletAccounts.length === 0 ? 700 : 500,
                                letterSpacing: '-0.01em',
                                color: accountsPagerIndex === 0 || bankAndWalletAccounts.length === 0 ? 'var(--text-primary)' : 'var(--text-muted)',
                                cursor: 'pointer',
                              }}
                            >
                              Credit cards
                            </button>
                          )}
                          {creditAccounts.length > 0 && bankAndWalletAccounts.length > 0 && (
                            <span style={{ color: 'var(--border-color)', fontSize: '0.8rem' }}>·</span>
                          )}
                          {bankAndWalletAccounts.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic('light');
                                const targetIdx = creditAccounts.length > 0 ? 1 : 0;
                                setAccountsPagerIndex(targetIdx as 0 | 1);
                                const el = accountsPagerRef.current;
                                if (el) el.scrollTo({ left: targetIdx * el.clientWidth, behavior: 'smooth' });
                              }}
                              style={{
                                background: 'none',
                                border: 'none',
                                padding: 0,
                                fontSize: '0.88rem',
                                fontWeight: (creditAccounts.length === 0 || accountsPagerIndex === 1) ? 700 : 500,
                                letterSpacing: '-0.01em',
                                color: (creditAccounts.length === 0 || accountsPagerIndex === 1) ? 'var(--text-primary)' : 'var(--text-muted)',
                                cursor: 'pointer',
                              }}
                            >
                              Bank &amp; cash
                            </button>
                          )}
                          {creditAccounts.length > 0 && bankAndWalletAccounts.length > 0 && (
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', marginLeft: '0.15rem' }}>
                              {[0, 1].map((dotIdx) => (
                                <span
                                  key={dotIdx}
                                  style={{
                                    width: accountsPagerIndex === dotIdx ? '12px' : '5px',
                                    height: '5px',
                                    borderRadius: '999px',
                                    background: accountsPagerIndex === dotIdx ? 'var(--accent)' : 'var(--border-color)',
                                    transition: 'width 0.2s ease, background 0.2s ease',
                                  }}
                                />
                              ))}
                            </div>
                          )}
                        </div>
                        {monthPickerControl}
                      </div>

                      {/* Horizontal Swipeable 2-Page Pager */}
                      <div
                        ref={accountsPagerRef}
                        className="no-scrollbar"
                        onScroll={(e) => {
                          const el = e.currentTarget;
                          if (el.clientWidth > 0) {
                            const nextIdx: 0 | 1 = el.scrollLeft / el.clientWidth >= 0.5 ? 1 : 0;
                            if (nextIdx !== accountsPagerIndex) setAccountsPagerIndex(nextIdx);
                          }
                        }}
                        style={{
                          display: 'flex',
                          overflowX: 'auto',
                          scrollSnapType: 'x mandatory',
                          WebkitOverflowScrolling: 'touch',
                          alignItems: 'flex-start',
                        }}
                      >
                      {/* Page 1: Credit Cards */}
                      {creditAccounts.length > 0 && (() => {
                        const todayIso = new Date().toISOString().slice(0, 10);
                        let totalOverdue = 0;
                        let totalDue = 0;
                        let totalUnbilled = 0;
                        const cardBreakdown = new Map<string, { overdue: number; due: number; unbilled: number }>();

                        for (const acc of creditAccounts) {
                          const accStmts = cardStatements
                            .filter((s) => s.accountId === acc.id)
                            .sort((a, b) => b.statementMonth.localeCompare(a.statementMonth));
                          const latestStmt = accStmts[0];
                          const unpaidStmts = accStmts.filter((s) => s.status !== 'paid' && s.totalDue > 0);
                          let accDue = 0;
                          let accOverdue = 0;
                          for (const s of unpaidStmts) {
                            accDue += s.totalDue;
                            if (s.dueDate && s.dueDate < todayIso) {
                              accOverdue += s.totalDue;
                            }
                          }
                          let accUnbilled = 0;
                          if (latestStmt) {
                            const cutoffDate = latestStmt.statementDate || `${latestStmt.statementMonth}-31`;
                            accUnbilled = expenses
                              .filter(
                                (e) =>
                                  e.accountId === acc.id &&
                                  !e.isSettlement &&
                                  e.amount > 0 &&
                                  (e.date || '') > cutoffDate
                              )
                              .reduce((sum, e) => sum + e.amount, 0);
                          } else {
                            accUnbilled = monthlyExpensesForSelectedMonth
                              .filter((e) => e.accountId === acc.id && !e.isSettlement && e.amount > 0)
                              .reduce((sum, e) => sum + e.amount, 0);
                          }
                          totalDue += accDue;
                          totalOverdue += accOverdue;
                          totalUnbilled += accUnbilled;
                          cardBreakdown.set(acc.id, { overdue: accOverdue, due: accDue, unbilled: accUnbilled });
                        }

                        const totalOutstanding = totalDue + totalUnbilled;
                        const totalCreditRewardsValue = creditAccounts.reduce((sum, acc) => {
                          const cfg = resolveRewardConfig(acc);
                          if (!cfg) return sum;
                          return sum + calculateMonthlyAccountRewards(acc, monthlyExpensesForSelectedMonth, categoryNameMap, categories).totalValueInInr;
                        }, 0);

                        const displayedCreditAccounts = creditAccounts.filter((acc) => {
                          if (creditSummaryFilter === 'all') return true;
                          const bd = cardBreakdown.get(acc.id);
                          if (!bd) return false;
                          if (creditSummaryFilter === 'overdue') return bd.overdue > 0;
                          if (creditSummaryFilter === 'due') return bd.due > 0;
                          if (creditSummaryFilter === 'unbilled') return bd.unbilled > 0;
                          return true;
                        });

                        const toggleCreditFilter = (next: 'overdue' | 'due' | 'unbilled') => {
                          triggerHaptic('light');
                          setCreditSummaryFilter((prev) => (prev === next ? 'all' : next));
                        };

                        return (
                        <div style={{ minWidth: '100%', width: '100%', flexShrink: 0, scrollSnapAlign: 'start', display: 'flex', flexDirection: 'column', gap: '0.62rem' }}>

                          <div className="fold-inner-card" style={{ padding: 0, overflow: 'hidden', borderRadius: '22px', background: 'var(--bg-card)', boxShadow: '0 2px 14px rgba(15, 23, 42, 0.045)' }}>
                            {/* Top Total Summary Header: Total outstanding + Overdue / Due / Unbilled */}
                                <div style={{ background: 'var(--bg-card)' }}>
                                  <div
                                    onClick={() => {
                                      if (creditSummaryFilter !== 'all') {
                                        triggerHaptic('light');
                                        setCreditSummaryFilter('all');
                                      }
                                    }}
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'space-between',
                                      gap: '0.75rem',
                                      padding: '1.05rem 1.1rem 0.85rem 1.1rem',
                                      cursor: creditSummaryFilter !== 'all' ? 'pointer' : 'default',
                                    }}
                                  >
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                                      <span style={{ fontFamily: 'var(--font-title)', fontSize: '0.96rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                                        Total outstanding
                                      </span>
                                      <span className="tabular" style={{ fontSize: '0.78rem', fontWeight: 500, color: 'var(--text-muted)' }}>
                                        {displayedCreditAccounts.length} {displayedCreditAccounts.length === 1 ? 'card' : 'cards'}
                                        {totalCreditRewardsValue > 0 && (
                                          <span style={{ color: 'var(--semantic-positive)', fontWeight: 700 }}>
                                            {' · '}~{currency}{totalCreditRewardsValue.toLocaleString()} rewards
                                          </span>
                                        )}
                                      </span>
                                    </div>
                                    <FoldAmount
                                      value={Math.round(totalOutstanding)}
                                      sign=""
                                      overridePrecision={0}
                                      fontSize="1.42rem"
                                      color="var(--text-primary)"
                                    />
                                  </div>

                                  <div
                                    style={{
                                      display: 'grid',
                                      gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                                      borderTop: '1px solid var(--fold-divider)',
                                      padding: '0.5rem 0.7rem 0.65rem 0.7rem',
                                      gap: '0.4rem',
                                    }}
                                  >
                                    {(
                                      [
                                        { id: 'overdue', label: 'Overdue', val: totalOverdue, align: 'left' },
                                        { id: 'due', label: 'Due', val: totalDue, align: 'left' },
                                        { id: 'unbilled', label: 'Unbilled', val: totalUnbilled, align: 'right' },
                                      ] as const
                                    ).map((col) => {
                                      const isActive = creditSummaryFilter === col.id;
                                      return (
                                        <button
                                          key={col.id}
                                          type="button"
                                          onClick={() => toggleCreditFilter(col.id)}
                                          style={{
                                            display: 'flex',
                                            flexDirection: 'column',
                                            gap: '0.15rem',
                                            alignItems: col.align === 'right' ? 'flex-end' : 'flex-start',
                                            padding: '0.4rem 0.55rem',
                                            borderRadius: '12px',
                                            background: isActive ? '#0f2544' : 'var(--bg-well)',
                                            border: '1px solid transparent',
                                            cursor: 'pointer',
                                            textAlign: col.align,
                                            transition: 'background 160ms ease',
                                          }}
                                        >
                                          <span style={{ fontSize: '0.68rem', fontWeight: 600, color: isActive ? 'rgba(255,255,255,0.78)' : 'var(--text-muted)' }}>
                                            {col.label}
                                          </span>
                                          <span
                                            className="tabular"
                                            style={{
                                              fontSize: '0.9rem',
                                              fontWeight: 800,
                                              color: isActive
                                                ? '#ffffff'
                                                : col.id === 'overdue'
                                                  ? col.val > 0
                                                    ? 'var(--semantic-negative)'
                                                    : 'var(--text-muted)'
                                                  : 'var(--text-primary)',
                                            }}
                                          >
                                            {currency}{Math.round(col.val).toLocaleString('en-IN')}
                                          </span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                          </div>

                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                            {displayedCreditAccounts.length === 0 ? (
                              <div
                                className="fold-inner-card"
                                style={{
                                  padding: '1.25rem 1rem',
                                  textAlign: 'center',
                                  fontSize: '0.8rem',
                                  color: 'var(--text-muted)',
                                }}
                              >
                                No cards with {creditSummaryFilter} balance.
                              </div>
                            ) : displayedCreditAccounts.map((acc) => {
                              const limit = acc.limit || 0;
                              const hasLimit = limit > 0;
                              const accExpenses = monthlyExpensesForSelectedMonth.filter(e => e.accountId === acc.id);
                              const spent = accExpenses.reduce((sum, e) => sum + e.amount, 0);
                              const pct = hasLimit ? Math.min(Math.round((spent / limit) * 100), 100) : 0;
                              const isHighUtil = hasLimit && pct >= accountsWarningThreshold;
                              const ownerLabel =
                                acc.owner === 'joint'
                                  ? 'Shared'
                                  : acc.owner === currentUser
                                    ? 'You'
                                    : partnerName;
                              const resolvedCfg = resolveRewardConfig(acc);
                              const reward = resolvedCfg
                                ? calculateMonthlyAccountRewards(acc, monthlyExpensesForSelectedMonth, categoryNameMap, categories)
                                : null;
                              const accDisplayIcon = resolveAccountIcon(acc, '💳');
                              const unpaidStmt = cardStatements.find(
                                s => s.accountId === acc.id && s.status !== 'paid' && s.totalDue > 0
                              );

                              return (
                                <label
                                  key={acc.id}
                                  htmlFor={hapticFeedback ? IOS_HAPTIC_SWITCH_ID : undefined}
                                  className="fold-inner-card clickable"
                                  role="button"
                                  tabIndex={0}
                                  onClick={() => {
                                    triggerHaptic('light', { skipIosSwitch: true });
                                    setDetailAccountId(acc.id);
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                      e.preventDefault();
                                      triggerHaptic('light');
                                      setDetailAccountId(acc.id);
                                    }
                                  }}
                                  style={{
                                    padding: '0.94rem 1.05rem',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '0.55rem',
                                    cursor: 'pointer',
                                    touchAction: 'manipulation',
                                    userSelect: 'none',
                                    WebkitUserSelect: 'none',
                                  }}
                                >
                                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.78rem', minWidth: 0, flex: 1 }}>
                                      <div className="fold-icon-squircle" style={{ width: '40px', height: '40px', flexShrink: 0 }}>
                                        <CategoryIcon
                                          icon={accDisplayIcon}
                                          size={isBrandIconKey(accDisplayIcon) ? 23 : 18}
                                          color="var(--text-primary)"
                                        />
                                      </div>
                                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.16rem', minWidth: 0, flex: 1 }}>
                                        <span
                                          style={{
                                            fontSize: '0.96rem',
                                            fontWeight: 600,
                                            color: 'var(--text-primary)',
                                            fontFamily: 'var(--font-title)',
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis',
                                            whiteSpace: 'nowrap',
                                          }}
                                        >
                                          {acc.name}
                                        </span>
                                        <span
                                          style={{
                                            fontSize: '0.78rem',
                                            color: 'var(--text-muted)',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '0.3rem',
                                            whiteSpace: 'nowrap',
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis',
                                          }}
                                        >
                                          {!isSolo && <span>{ownerLabel}</span>}
                                          {acc.last4 && (
                                            <>
                                              {!isSolo && <span>·</span>}
                                              <span className="tabular">**{acc.last4}</span>
                                            </>
                                          )}
                                          {hasLimit && (
                                            <>
                                              {(!isSolo || acc.last4) && <span>·</span>}
                                              <span
                                                className="tabular"
                                                style={{
                                                  color: isHighUtil ? 'var(--semantic-negative)' : 'var(--text-muted)',
                                                  fontWeight: isHighUtil ? 700 : 500,
                                                }}
                                              >
                                                {pct}% used
                                              </span>
                                            </>
                                          )}
                                          {acc.defaultForPayer && !hasLimit && (
                                            <>
                                              {(!isSolo || acc.last4) && <span>·</span>}
                                              <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
                                                {isSolo ? 'Default' : acc.defaultForPayer === currentUser ? 'Default' : `${partnerName}`}
                                              </span>
                                            </>
                                          )}
                                        </span>
                                      </div>
                                    </div>

                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.28rem', flexShrink: 0 }}>
                                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.1rem' }}>
                                        <FoldAmount
                                          value={Math.round(spent)}
                                          sign=""
                                          overridePrecision={0}
                                          fontSize="1.06rem"
                                          color="var(--text-primary)"
                                        />
                                        {unpaidStmt && (
                                          <span className="tabular" style={{ fontSize: '0.7rem', color: 'var(--amber)', fontWeight: 700, whiteSpace: 'nowrap' }}>
                                            Due {currency}{Math.round(unpaidStmt.totalDue).toLocaleString('en-IN')}
                                            {unpaidStmt.dueDate
                                              ? ` · ${new Date(`${unpaidStmt.dueDate}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
                                              : ''}
                                          </span>
                                        )}
                                      </div>
                                      <ChevronRight size={15} style={{ color: 'var(--text-muted)' }} />
                                    </div>
                                  </div>

                                  {resolvedCfg && reward && (
                                    <div
                                      style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        gap: '0.5rem',
                                        padding: '0.38rem 0.65rem',
                                        borderRadius: '8px',
                                        background: 'var(--semantic-positive-bg)',
                                        color: 'var(--semantic-positive)',
                                        fontSize: '0.76rem',
                                        fontWeight: 700,
                                      }}
                                    >
                                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                                        <Check size={13} strokeWidth={2.5} />
                                        <span>Rewards tracked</span>
                                      </span>
                                      {reward.totalPoints > 0 && (
                                        <span className="tabular">
                                          +{reward.totalPoints.toLocaleString('en-IN')} {resolvedCfg.unitName}
                                          {resolvedCfg.pointValueInInr !== 1 && reward.totalValueInInr > 0 && (
                                            <span style={{ opacity: 0.85, fontWeight: 600 }}>
                                              {' '}(~{currency}{reward.totalValueInInr.toLocaleString('en-IN')})
                                            </span>
                                          )}
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </label>
                              );
                            })}
                          </div>

                          <label
                            htmlFor={hapticFeedback ? IOS_HAPTIC_SWITCH_ID : undefined}
                            role="button"
                            tabIndex={0}
                            onClick={() => {
                              triggerHaptic('light', { skipIosSwitch: true });
                              openNewAccountForm('credit');
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                triggerHaptic('light');
                                openNewAccountForm('credit');
                              }
                            }}
                            className="fold-pill-navy"
                            style={{
                              width: '100%',
                              padding: '0.86rem 1rem',
                              fontSize: '0.88rem',
                              fontWeight: 700,
                              justifyContent: 'center',
                              gap: '0.4rem',
                              marginTop: '0.15rem',
                              touchAction: 'manipulation',
                              userSelect: 'none',
                              WebkitUserSelect: 'none',
                            }}
                          >
                            <Plus size={16} />
                            <span>Add credit card</span>
                          </label>
                        </div>
                        );
                      })()}

                      {/* Page 2: Bank, UPI & Cash */}
                      {bankAndWalletAccounts.length > 0 && (() => {
                        let totalUpiSpent = 0;
                        let totalBankSpent = 0;
                        let totalCashSpent = 0;
                        let totalBankTxCount = 0;

                        for (const acc of bankAndWalletAccounts) {
                          const accExps = monthlyExpensesForSelectedMonth.filter(
                            (e) => e.accountId === acc.id && !e.isSettlement && e.amount > 0
                          );
                          const accSpent = accExps.reduce((sum, e) => sum + e.amount, 0);
                          totalBankTxCount += accExps.length;
                          if (acc.type === 'upi') totalUpiSpent += accSpent;
                          else if (acc.type === 'cash') totalCashSpent += accSpent;
                          else totalBankSpent += accSpent;
                        }

                        const totalBankAndWalletSpent = totalUpiSpent + totalBankSpent + totalCashSpent;
                        const displayedBankAccounts = bankAndWalletAccounts.filter((acc) => {
                          if (bankSummaryFilter === 'all') return true;
                          if (bankSummaryFilter === 'upi') return acc.type === 'upi';
                          if (bankSummaryFilter === 'cash') return acc.type === 'cash';
                          return acc.type !== 'upi' && acc.type !== 'cash';
                        });

                        const toggleBankFilter = (next: 'upi' | 'bank' | 'cash') => {
                          triggerHaptic('light');
                          setBankSummaryFilter((prev) => (prev === next ? 'all' : next));
                        };

                        return (
                        <div style={{ minWidth: '100%', width: '100%', flexShrink: 0, scrollSnapAlign: 'start', display: 'flex', flexDirection: 'column', gap: '0.62rem' }}>
                          <div className="fold-inner-card" style={{ padding: 0, overflow: 'hidden', borderRadius: '22px', background: 'var(--bg-card)', boxShadow: '0 2px 14px rgba(15, 23, 42, 0.045)' }}>
                            <div style={{ background: 'var(--bg-card)' }}>
                              <div
                                onClick={() => {
                                  if (bankSummaryFilter !== 'all') {
                                    triggerHaptic('light');
                                    setBankSummaryFilter('all');
                                  }
                                }}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  gap: '0.75rem',
                                  padding: '1.05rem 1.1rem 0.85rem 1.1rem',
                                  cursor: bankSummaryFilter !== 'all' ? 'pointer' : 'default',
                                }}
                              >
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                                  <span style={{ fontFamily: 'var(--font-title)', fontSize: '0.96rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                                    Spent in {selectedMonthLabel}
                                  </span>
                                  <span className="tabular" style={{ fontSize: '0.78rem', fontWeight: 500, color: 'var(--text-muted)' }}>
                                    {displayedBankAccounts.length} {displayedBankAccounts.length === 1 ? 'account' : 'accounts'}
                                    {totalBankTxCount > 0 && ` · ${totalBankTxCount} txs`}
                                  </span>
                                </div>
                                <FoldAmount
                                  value={Math.round(totalBankAndWalletSpent)}
                                  sign=""
                                  overridePrecision={0}
                                  fontSize="1.42rem"
                                  color="var(--text-primary)"
                                />
                              </div>

                              <div
                                style={{
                                  display: 'grid',
                                  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                                  borderTop: '1px solid var(--fold-divider)',
                                  padding: '0.5rem 0.7rem 0.65rem 0.7rem',
                                  gap: '0.4rem',
                                }}
                              >
                                {(
                                  [
                                    { id: 'upi', label: 'UPI', val: totalUpiSpent, align: 'left' },
                                    { id: 'bank', label: 'Bank', val: totalBankSpent, align: 'left' },
                                    { id: 'cash', label: 'Cash', val: totalCashSpent, align: 'right' },
                                  ] as const
                                ).map((col) => {
                                  const isActive = bankSummaryFilter === col.id;
                                  return (
                                    <button
                                      key={col.id}
                                      type="button"
                                      onClick={() => toggleBankFilter(col.id)}
                                      style={{
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: '0.15rem',
                                        alignItems: col.align === 'right' ? 'flex-end' : 'flex-start',
                                        padding: '0.4rem 0.55rem',
                                        borderRadius: '12px',
                                        background: isActive ? '#0f2544' : 'var(--bg-well)',
                                        border: '1px solid transparent',
                                        cursor: 'pointer',
                                        textAlign: col.align,
                                        transition: 'background 160ms ease',
                                      }}
                                    >
                                      <span style={{ fontSize: '0.68rem', fontWeight: 600, color: isActive ? 'rgba(255,255,255,0.78)' : 'var(--text-muted)' }}>
                                        {col.label}
                                      </span>
                                      <span className="tabular" style={{ fontSize: '0.9rem', fontWeight: 800, color: isActive ? '#ffffff' : 'var(--text-primary)' }}>
                                        {currency}{Math.round(col.val).toLocaleString('en-IN')}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </div>

                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                            {displayedBankAccounts.length === 0 ? (
                              <div
                                className="fold-inner-card"
                                style={{
                                  padding: '1.25rem 1rem',
                                  textAlign: 'center',
                                  fontSize: '0.8rem',
                                  color: 'var(--text-muted)',
                                }}
                              >
                                No {bankSummaryFilter} accounts found.
                              </div>
                            ) : displayedBankAccounts.map((acc) => {
                              const accExpenses = monthlyExpensesForSelectedMonth.filter(e => e.accountId === acc.id);
                              const spent = accExpenses.reduce((sum, e) => sum + e.amount, 0);
                              const ownerLabel =
                                acc.owner === 'joint'
                                  ? 'Shared'
                                  : acc.owner === currentUser
                                    ? 'You'
                                    : partnerName;
                              const subtitleDesc =
                                acc.owner === 'joint'
                                  ? 'Shared payment account'
                                  : acc.type === 'cash'
                                    ? `${ownerLabel} · Cash wallet`
                                    : acc.type === 'upi'
                                      ? `${ownerLabel} · UPI payments`
                                      : acc.type === 'debit'
                                        ? `${ownerLabel} · UPI and bank transfers`
                                        : `${ownerLabel} · Payment account`;
                              const fullSubtitle = [
                                acc.last4 ? `•••• ${acc.last4}` : null,
                                subtitleDesc,
                                acc.defaultForPayer ? 'Default' : null,
                              ]
                                .filter(Boolean)
                                .join(' · ');
                              const accDisplayIcon = resolveAccountIcon(
                                acc,
                                acc.type === 'cash' ? '💵' : acc.type === 'upi' ? '📱' : '🏦'
                              );

                              return (
                                <label
                                  key={acc.id}
                                  htmlFor={hapticFeedback ? IOS_HAPTIC_SWITCH_ID : undefined}
                                  className="fold-inner-card clickable"
                                  role="button"
                                  tabIndex={0}
                                  onClick={() => {
                                    triggerHaptic('light', { skipIosSwitch: true });
                                    setDetailAccountId(acc.id);
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                      e.preventDefault();
                                      triggerHaptic('light');
                                      setDetailAccountId(acc.id);
                                    }
                                  }}
                                  style={{
                                    padding: '0.88rem 1rem',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: '0.75rem',
                                    cursor: 'pointer',
                                    touchAction: 'manipulation',
                                    userSelect: 'none',
                                    WebkitUserSelect: 'none',
                                  }}
                                >
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.78rem', minWidth: 0, flex: 1 }}>
                                    <div className="fold-icon-squircle" style={{ width: '40px', height: '40px', flexShrink: 0 }}>
                                      <CategoryIcon
                                        icon={accDisplayIcon}
                                        size={isBrandIconKey(accDisplayIcon) ? 23 : 18}
                                        color="var(--text-primary)"
                                      />
                                    </div>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.16rem', minWidth: 0, flex: 1 }}>
                                      <span
                                        style={{
                                          fontSize: '0.96rem',
                                          fontWeight: 600,
                                          color: 'var(--text-primary)',
                                          fontFamily: 'var(--font-title)',
                                          overflow: 'hidden',
                                          textOverflow: 'ellipsis',
                                          whiteSpace: 'nowrap',
                                        }}
                                      >
                                        {acc.name}
                                      </span>
                                      <span
                                        style={{
                                          fontSize: '0.8rem',
                                          color: 'var(--text-muted)',
                                          overflow: 'hidden',
                                          textOverflow: 'ellipsis',
                                          whiteSpace: 'nowrap',
                                        }}
                                      >
                                        {fullSubtitle}
                                      </span>
                                    </div>
                                  </div>

                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.28rem', flexShrink: 0 }}>
                                    {spent > 0 && (
                                      <FoldAmount
                                        value={Math.round(spent)}
                                        sign=""
                                        overridePrecision={0}
                                        fontSize="1.06rem"
                                        color="var(--text-primary)"
                                      />
                                    )}
                                    <ChevronRight size={15} style={{ color: 'var(--text-muted)' }} />
                                  </div>
                                </label>
                              );
                            })}
                          </div>

                          <label
                            htmlFor={hapticFeedback ? IOS_HAPTIC_SWITCH_ID : undefined}
                            role="button"
                            tabIndex={0}
                            onClick={() => {
                              triggerHaptic('light', { skipIosSwitch: true });
                              openNewAccountForm(
                                bankSummaryFilter === 'upi'
                                  ? 'upi'
                                  : bankSummaryFilter === 'cash'
                                    ? 'cash'
                                    : 'debit'
                              );
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                triggerHaptic('light');
                                openNewAccountForm(
                                  bankSummaryFilter === 'upi'
                                    ? 'upi'
                                    : bankSummaryFilter === 'cash'
                                      ? 'cash'
                                      : 'debit'
                                );
                              }
                            }}
                            className="fold-pill-navy"
                            style={{
                              width: '100%',
                              padding: '0.86rem 1rem',
                              fontSize: '0.88rem',
                              fontWeight: 700,
                              justifyContent: 'center',
                              gap: '0.4rem',
                              marginTop: '0.15rem',
                              touchAction: 'manipulation',
                              userSelect: 'none',
                              WebkitUserSelect: 'none',
                            }}
                          >
                            <Plus size={16} />
                            <span>Add bank or cash account</span>
                          </label>
                        </div>
                        );
                      })()}
                      </div>
                    </>
                  )}

                  {/* Fallback CTA when no accounts match filter */}
                  {filteredAccounts.length === 0 && (
                    <label
                      htmlFor={hapticFeedback ? IOS_HAPTIC_SWITCH_ID : undefined}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        triggerHaptic('light', { skipIosSwitch: true });
                        openNewAccountForm('debit');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          triggerHaptic('light');
                          openNewAccountForm('debit');
                        }
                      }}
                      className="fold-pill-navy"
                      style={{
                        width: '100%',
                        padding: '0.86rem 1rem',
                        fontSize: '0.88rem',
                        fontWeight: 700,
                        justifyContent: 'center',
                        gap: '0.4rem',
                        marginTop: '0.15rem',
                        touchAction: 'manipulation',
                        userSelect: 'none',
                        WebkitUserSelect: 'none',
                      }}
                    >
                      <Plus size={16} />
                      <span>Add account</span>
                    </label>
                  )}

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
  const handleFabClick = (hapticOptions?: HapticOptions) => {
    triggerHaptic('light', hapticOptions);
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
    } else if (currentScreen === 'accounts') {
      setEditingAccountId(null);
      setAccName('');
      setAccType('debit');
      setAccOwner(currentUser);
      setAccLimit('');
      setAccLast4('');
      setAccColor('#0a2d67');
      setAccIcon('🏦');
      setAccDefaultForPayer(null);
      setAccEnableRewards(false);
      setAccRewardPreset('custom');
      setAccRewardConfig(undefined);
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

  const handleTouchStart = (e: React.TouchEvent) => {
    fabLastTouchTimeRef.current = Date.now();
    fabTouchMovedRef.current = false;
    const touch = e.touches[0];
    if (touch) {
      startPress(true, touch.clientX, touch.clientY);
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!touchStartPosRef.current) return;
    const touch = e.touches[0];
    if (!touch) return;
    const dx = touch.clientX - touchStartPosRef.current.x;
    const dy = touch.clientY - touchStartPosRef.current.y;
    if (Math.sqrt(dx * dx + dy * dy) > 10) {
      fabTouchMovedRef.current = true;
      setIsFabPressed(false);
      if (longPressTimeoutRef.current) {
        clearTimeout(longPressTimeoutRef.current);
        longPressTimeoutRef.current = null;
      }
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    setIsFabPressed(false);
    if (longPressTimeoutRef.current) {
      clearTimeout(longPressTimeoutRef.current);
      longPressTimeoutRef.current = null;
    }
    // Suppress the following click only if this gesture was a drag or already triggered long-press
    if (isLongPressRef.current || fabTouchMovedRef.current) {
      e.preventDefault();
      isLongPressRef.current = false;
      fabTouchMovedRef.current = false;
    }
  };

  const handleTouchCancel = () => {
    setIsFabPressed(false);
    if (longPressTimeoutRef.current) {
      clearTimeout(longPressTimeoutRef.current);
      longPressTimeoutRef.current = null;
    }
    isLongPressRef.current = false;
    fabTouchMovedRef.current = false;
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0 || Date.now() - fabLastTouchTimeRef.current < 700) return;
    startPress(false);
  };

  const handleMouseUp = (e: React.MouseEvent) => {
    if (e.button !== 0 || Date.now() - fabLastTouchTimeRef.current < 700) return;
    setIsFabPressed(false);
    if (longPressTimeoutRef.current) {
      clearTimeout(longPressTimeoutRef.current);
      longPressTimeoutRef.current = null;
    }
    if (isLongPressRef.current) {
      isLongPressRef.current = false;
    }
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
      <Suspense fallback={<ReactSplash />}>
        <AuthScreen
          signUp={signUp}
          signIn={signIn}
          signInWithGoogle={signInWithGoogle}
          setIsLocalMode={setIsLocalMode}
          loadDemoData={loadDemoData}
        />
      </Suspense>
    );
  }

  if (profile && profile.status === 'unlinked') {
    return (
      <Suspense fallback={<ReactSplash />}>
        <LinkingScreen
          profile={profile}
          connectPartnerWithCode={connectPartnerWithCode}
          signOut={signOut}
          importLocalData={importLocalData}
          startSoloMode={startSoloMode}
        />
      </Suspense>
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
              hapticEnabled={hapticFeedback}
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
                  <h2 style={{ fontSize: '1.3rem', fontFamily: 'var(--font-title)', fontWeight: 800, letterSpacing: '-0.02em', margin: 0, color: 'var(--text-primary)' }}>
                    {`${UI_TERMINOLOGY.bucket} Details`}
                  </h2>
                </div>
              </div>

              {/* Archive / Restore Icon + Edit Pill in page header */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexShrink: 0 }}>
                {selectedDetailBucketId && selectedDetailBucketId !== 'b-1' && (() => {
                  const detailB = buckets.find((b) => b.id === selectedDetailBucketId);
                  const isClosed = detailB?.status === 'closed';
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        if (!selectedDetailBucketId) return;
                        triggerHaptic('medium');
                        toggleBucketStatus(selectedDetailBucketId);
                        setSelectedDetailBucketId(null);
                      }}
                      title={isClosed ? `Restore ${UI_TERMINOLOGY.bucket}` : `Archive & Close ${UI_TERMINOLOGY.bucket}`}
                      aria-label={isClosed ? `Restore ${UI_TERMINOLOGY.bucket}` : `Archive & Close ${UI_TERMINOLOGY.bucket}`}
                      style={{
                        width: '34px',
                        height: '34px',
                        borderRadius: 'var(--radius-full)',
                        background: isClosed ? 'var(--semantic-positive-bg)' : 'var(--semantic-negative-bg)',
                        border: isClosed ? '1px solid var(--semantic-positive-border)' : '1px solid var(--semantic-negative-border)',
                        color: isClosed ? 'var(--semantic-positive)' : 'var(--semantic-negative)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                      }}
                    >
                      {isClosed ? <RotateCcw size={14} /> : <Archive size={14} />}
                    </button>
                  );
                })()}

                <button
                  type="button"
                  onClick={() => {
                    if (selectedDetailBucketId) {
                      triggerHaptic('light');
                      setEditingBucketId(selectedDetailBucketId);
                      setSelectedDetailBucketId(null);
                    }
                  }}
                  className="fold-tag-pill"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    padding: '0.4rem 0.85rem',
                    borderRadius: 'var(--radius-full)',
                    background: 'var(--bg-card)',
                    color: 'var(--text-primary)',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <Edit2 size={13} />
                  <span>Edit</span>
                </button>
              </div>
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

            <form onSubmit={handleSavingsDepositSubmit} className="fold-inner-card" style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem', padding: '1rem 1.05rem' }}>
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
              parentId: cat.parentId,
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
                icon: resolveAccountIcon(acc),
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
                              padding: '0.36rem 0.72rem',
                              borderRadius: '9999px',
                              border: '1px solid var(--border-color)',
                              background: 'var(--bg-well)',
                              color: 'var(--text-primary)',
                              fontSize: '0.73rem',
                              fontWeight: 600,
                              fontFamily: 'var(--font-sans)',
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

                    {/* Scope Row (Shared vs Personal) */}
                    {!isSolo && (
                      <div className="fold-form-row" style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600, minWidth: '58px', flexShrink: 0 }}>
                          Scope
                        </span>
                        <div style={{ display: 'flex', gap: '0.4rem', flex: 1 }}>
                          {([
                            { id: 'ours', label: 'Shared', Icon: Users },
                            { id: 'mine', label: 'Personal', Icon: Lock }
                          ] as const).map(opt => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                setRecOwnership(opt.id);
                                if (opt.id === 'mine') {
                                  setRecPaidBy(currentUser);
                                }
                              }}
                              style={{ ...appChipStyle(recOwnership === opt.id), flex: 1 }}
                            >
                              {recOwnership === opt.id && <Check size={12} />}
                              <opt.Icon size={12} />
                              <span>{opt.label}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Paid By Row (Shared only) */}
                    {!isSolo && recOwnership === 'ours' && (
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
                                <CategoryIcon icon={resolveAccountIcon(acc)} size={14} />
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
                                padding: '0.36rem 0.72rem',
                                borderRadius: '9999px',
                                border: '1px solid var(--border-color)',
                                background: 'var(--bg-well)',
                                color: 'var(--text-primary)',
                                fontSize: '0.73rem',
                                fontWeight: 600,
                                fontFamily: 'var(--font-sans)',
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

                    {/* Split Method Row (Shared only) */}
                    {!isSolo && recOwnership === 'ours' && (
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
                              className="fold-tag-pill"
                              style={{
                                background: 'var(--fold-navy-btn)',
                                color: 'var(--fold-navy-btn-text)',
                                borderColor: 'var(--fold-navy-btn)',
                                fontSize: '0.7rem',
                                fontWeight: 700,
                                padding: '4px 10px',
                                cursor: 'pointer',
                              }}
                              onClick={() => handleRemoveRecTag(tag)}
                            >
                              #{tag}
                              <X size={11} style={{ color: 'var(--fold-navy-btn-text)' }} />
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
              <h3 style={{ fontSize: '1.2rem', fontFamily: 'var(--font-title)', fontWeight: 800, letterSpacing: '-0.02em', margin: 0, textAlign: 'center', flex: 1 }}>
                {settingsSubScreen === 'general' && 'General Settings'}
                {settingsSubScreen === 'theme' && 'Theme & Style'}
                {settingsSubScreen === 'localization' && 'Localization'}
                {settingsSubScreen === 'exchangeRates' && 'Exchange Rates'}
                {settingsSubScreen === 'importExport' && 'Import & Export'}
                {settingsSubScreen === 'notifications' && 'Notifications'}
                {settingsSubScreen === 'emailIngest' && 'Email Auto-Logging'}
                {settingsSubScreen === 'emailRules' && 'Auto-Tagging Rules'}
                {settingsSubScreen === 'emailActivity' && 'Recent Email Activity'}
                {settingsSubScreen === null && 'Settings'}
              </h3>
              <div style={{ width: '28px' }} />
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
                    padding: '0.4rem 0.85rem',
                    borderRadius: 'var(--radius-full)',
                    fontSize: '0.84rem',
                    fontWeight: 600,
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
                    <ChevronDown size={13} style={{ color: 'var(--text-secondary)', opacity: 0.8 }} />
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
                      gap: '0.85rem',
                      padding: '0.96rem 1.05rem',
                      cursor: onClick ? 'pointer' : 'default',
                      transition: 'background 0.15s ease',
                    }}
                    className={onClick ? "settings-hover-row" : undefined}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', minWidth: 0, flex: 1 }}>
                      <div style={{
                        width: '24px',
                        height: '24px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        color: 'var(--text-secondary)',
                      }}>
                        {icon}
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.16rem', minWidth: 0 }}>
                        <span style={{ fontFamily: 'var(--font-title)', fontSize: '0.96rem', color: 'var(--text-primary)', fontWeight: 600, letterSpacing: '-0.01em', lineHeight: 1.28 }}>{label}</span>
                        {description && <span style={{ fontFamily: 'var(--font-sans)', fontSize: '0.79rem', color: 'var(--text-muted)', fontWeight: 400, lineHeight: 1.38 }}>{description}</span>}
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
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', marginBottom: '1.3rem' }}>
                    <h4 style={{
                      fontFamily: 'var(--font-sans)',
                      color: 'var(--text-secondary)',
                      fontSize: '0.88rem',
                      fontWeight: 600,
                      letterSpacing: '-0.01em',
                      margin: 0,
                      paddingLeft: '0.25rem'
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
                  <FoldSwitch
                    checked={checked}
                    compact
                    hapticEnabled={hapticFeedback}
                    onChange={() => onToggle()}
                  />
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
                        "Biometric lock and haptic feedback"
                      ),
                      renderSettingsRow(
                        <Palette size={18} style={{ color: 'var(--primary)' }} />,
                        "Theme & Style",
                        <ChevronRight size={18} style={{ color: 'var(--text-secondary)' }} />,
                        () => setSettingsSubScreen('theme'),
                        "Light/dark mode and bottom navigation"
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
                      !isLocalMode && renderSettingsRow(
                        <Mail size={18} style={{ color: 'var(--primary)' }} />,
                        "Email Auto-Logging",
                        <ChevronRight size={18} style={{ color: 'var(--text-secondary)' }} />,
                        () => setSettingsSubScreen('emailIngest'),
                        "Forwarding addresses, auto-tag rules, activity"
                      ),
                      renderSettingsRow(
                        <Database size={18} style={{ color: 'var(--primary)' }} />,
                        "Import & Export Data",
                        <ChevronRight size={18} style={{ color: 'var(--text-secondary)' }} />,
                        () => setSettingsSubScreen('importExport'),
                        "Download CSV, backup/restore full household state"
                      ),
                      isLocalMode && renderSettingsRow(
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
                            )
                          ])}

                          {isDemoMode && renderSettingsSection("Demo", [
                            renderSettingsRow(
                              <Trash2 size={18} style={{ color: 'var(--coral)' }} />,
                              "Reset Demo Data",
                              <ChevronRight size={18} style={{ color: 'var(--text-secondary)' }} />,
                              async () => {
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
                              },
                              "Restore all demo records & budgets to their initial state"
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
                            ),
                            renderSettingsRow(
                              <Palette size={18} style={{ color: 'var(--primary)' }} />,
                              "Dark Style",
                              renderPillSelect(darkStyle, setDarkStyle, [
                                { value: 'navy', label: 'Midnight Navy' },
                                { value: 'black', label: 'Pure Black' }
                              ]),
                              undefined,
                              "Choose deep navy or pitch-black OLED surfaces for dark mode"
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
                                padding: '0.4rem 0.85rem',
                                borderRadius: 'var(--radius-full)',
                                fontSize: '0.84rem',
                                fontWeight: 600,
                                position: 'relative',
                                border: '1px solid var(--border-color)'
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
                                <ChevronDown size={13} style={{ color: 'var(--text-secondary)', opacity: 0.8 }} />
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
                                padding: '0.4rem 0.85rem',
                                borderRadius: 'var(--radius-full)',
                                fontSize: '0.84rem',
                                fontWeight: 600,
                                position: 'relative',
                                border: '1px solid var(--border-color)'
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
                                <ChevronDown size={13} style={{ color: 'var(--text-secondary)', opacity: 0.8 }} />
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
                                      fontSize: '0.96rem',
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
                        </div>
                      )}

                      {settingsSubScreen === 'notifications' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                          {renderSettingsSection("Push Notifications", [
                            renderSettingsRow(
                              <Bell size={18} style={{ color: 'var(--primary)' }} />,
                              "Push Notifications",
                              renderToggle(isPushSubscribed, async () => {
                                triggerHaptic('light');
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

                          {renderSettingsSection("Reminders", [
                            <div
                              key="pref-statement-due"
                              style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', padding: '0.85rem 1rem' }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0, flex: 1 }}>
                                  <CreditCard size={18} style={{ color: 'var(--fold-navy-btn)', flexShrink: 0 }} />
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.12rem', minWidth: 0 }}>
                                    <span style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                                      Credit Card Statement Due
                                    </span>
                                    <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                                      Remind card owner before statement due date
                                    </span>
                                  </div>
                                </div>
                                {renderToggle(notificationPreferences.statement_due, () => {
                                  triggerHaptic('light');
                                  updateNotificationPreference('statement_due', !notificationPreferences.statement_due);
                                })}
                              </div>
                              {notificationPreferences.statement_due && (
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', paddingLeft: '1.9rem' }}>
                                  {REMINDER_DAY_OPTIONS.map((day) => {
                                    const active = notificationPreferences.statement_days_before.includes(day);
                                    const isOnly = active && notificationPreferences.statement_days_before.length === 1;
                                    return (
                                      <button
                                        key={day}
                                        type="button"
                                        onClick={() => {
                                          triggerHaptic(isOnly ? 'warning' : 'light');
                                          const next = toggleReminderDay(notificationPreferences.statement_days_before, day);
                                          updateNotificationPreference('statement_days_before', next);
                                        }}
                                        style={{
                                          padding: '0.32rem 0.72rem',
                                          borderRadius: '999px',
                                          border: 'none',
                                          background: active ? 'var(--fold-navy-btn)' : 'var(--fold-slate-btn)',
                                          color: active ? 'var(--fold-navy-btn-text)' : 'var(--text-primary)',
                                          fontSize: '0.75rem',
                                          fontWeight: active ? 700 : 600,
                                          cursor: 'pointer',
                                        }}
                                      >
                                        {formatReminderDayLabel(day)}
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>,
                            <div
                              key="pref-recurring"
                              style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', padding: '0.85rem 1rem' }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0, flex: 1 }}>
                                  <RotateCcw size={18} style={{ color: 'var(--fold-navy-btn)', flexShrink: 0 }} />
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.12rem', minWidth: 0 }}>
                                    <span style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                                      Recurring Bills
                                    </span>
                                    <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                                      Remind payer before upcoming bills &amp; subscriptions
                                    </span>
                                  </div>
                                </div>
                                {renderToggle(notificationPreferences.recurring, () => {
                                  triggerHaptic('light');
                                  updateNotificationPreference('recurring', !notificationPreferences.recurring);
                                })}
                              </div>
                              {notificationPreferences.recurring && (
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', paddingLeft: '1.9rem' }}>
                                  {REMINDER_DAY_OPTIONS.map((day) => {
                                    const active = notificationPreferences.recurring_days_before.includes(day);
                                    const isOnly = active && notificationPreferences.recurring_days_before.length === 1;
                                    return (
                                      <button
                                        key={day}
                                        type="button"
                                        onClick={() => {
                                          triggerHaptic(isOnly ? 'warning' : 'light');
                                          const next = toggleReminderDay(notificationPreferences.recurring_days_before, day);
                                          updateNotificationPreference('recurring_days_before', next);
                                        }}
                                        style={{
                                          padding: '0.32rem 0.72rem',
                                          borderRadius: '999px',
                                          border: 'none',
                                          background: active ? 'var(--fold-navy-btn)' : 'var(--fold-slate-btn)',
                                          color: active ? 'var(--fold-navy-btn-text)' : 'var(--text-primary)',
                                          fontSize: '0.75rem',
                                          fontWeight: active ? 700 : 600,
                                          cursor: 'pointer',
                                        }}
                                      >
                                        {formatReminderDayLabel(day)}
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          ])}

                          {renderSettingsSection("Activity & Alerts", [
                            renderSettingsRow(
                              <Receipt size={18} style={{ color: 'var(--primary)' }} />,
                              isSolo ? "Expenses & Bills" : "Shared Expenses",
                              renderToggle(notificationPreferences.expense, () => {
                                triggerHaptic('light');
                                updateNotificationPreference('expense', !notificationPreferences.expense);
                              }),
                              undefined,
                              isSolo
                                ? "Notify when bills or expenses are logged"
                                : "Notify when partner adds/updates transactions"
                            ),
                            renderSettingsRow(
                              <Wallet size={18} style={{ color: 'var(--primary)' }} />,
                              "Budget Alerts",
                              renderToggle(notificationPreferences.budget_alert, () => {
                                triggerHaptic('light');
                                updateNotificationPreference('budget_alert', !notificationPreferences.budget_alert);
                              }),
                              undefined,
                              "Notify when budgets are close to or over limit"
                            ),
                            renderSettingsRow(
                              <PiggyBank size={18} style={{ color: 'var(--primary)' }} />,
                              "Savings Goals",
                              renderToggle(notificationPreferences.savings, () => {
                                triggerHaptic('light');
                                updateNotificationPreference('savings', !notificationPreferences.savings);
                              }),
                              undefined,
                              "Notify when savings milestones are reached"
                            ),
                            renderSettingsRow(
                              <Mail size={18} style={{ color: 'var(--primary)' }} />,
                              "Email & System Updates",
                              renderToggle(notificationPreferences.system, () => {
                                triggerHaptic('light');
                                updateNotificationPreference('system', !notificationPreferences.system);
                              }),
                              undefined,
                              "Auto-parsed statements, receipts, and account notices"
                            )
                          ])}

                          {!isPushSubscribed && (
                            <p style={{ margin: '0.25rem 0.5rem 0', fontSize: '0.76rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
                              Preferences are synced to your account and apply across all your subscribed devices and in-app alerts.
                            </p>
                          )}
                        </div>
                      )}

                      {(settingsSubScreen === 'emailIngest' || settingsSubScreen === 'emailRules' || settingsSubScreen === 'emailActivity') && (
                        <Suspense fallback={null}>
                          <EmailIngestSettings
                            householdId={profile?.household_id}
                            currentUser={currentUser}
                            profileId={profile?.id}
                            categories={categories}
                            buckets={buckets}
                            expenses={expenses}
                            isLocalMode={isLocalMode}
                            hapticEnabled={hapticFeedback}
                            triggerHaptic={triggerHaptic}
                            showAlert={showAlert}
                            showConfirm={showConfirm}
                            activeView={
                              settingsSubScreen === 'emailRules'
                                ? 'rules'
                                : settingsSubScreen === 'emailActivity'
                                ? 'activity'
                                : 'overview'
                            }
                            onNavigateView={(view) => {
                              setSettingsSubScreen(
                                view === 'rules'
                                  ? 'emailRules'
                                  : view === 'activity'
                                  ? 'emailActivity'
                                  : 'emailIngest'
                              );
                            }}
                            onOpenTransaction={(id) => {
                              setShowSettings(false);
                              setNotifDetailExpenseId(id);
                            }}
                          />
                        </Suspense>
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
                onOpenCashFlow={(period) => { setCashFlowInitialPeriod(period); setShowCashFlowPage(true); }}
              />
            )}

            {activeTab === 'subscriptions' && (
              <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                    {recViewMode === 'passbook' && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          setRecViewMode('calendar');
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
                          borderRadius: '50%'
                        }}
                        aria-label="Back to Recurring Calendar"
                      >
                        <ArrowLeft size={20} />
                      </button>
                    )}
                    <h2 style={{ fontSize: recViewMode === 'passbook' ? '1.35rem' : '1.55rem', fontFamily: 'var(--font-title)', fontWeight: 800, letterSpacing: '-0.02em', margin: 0 }}>
                      {recViewMode === 'passbook' ? 'Manage Recurring' : 'Recurring'}
                    </h2>
                  </div>

                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                    {recViewMode === 'calendar' && (
                      <button
                        type="button"
                        className="fold-pill-slate"
                        onClick={() => {
                          triggerHaptic('light');
                          setRecViewMode('passbook');
                        }}
                        style={{ padding: '0.36rem 0.85rem', fontSize: '0.78rem' }}
                      >
                        Manage
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowRecConfigSheet(true)}
                      style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '0.25rem' }}
                      aria-label="Recurring settings"
                    >
                      <MoreVertical size={20} />
                    </button>
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  {renderSubscriptionsManager()}
                </div>
              </div>
            )}
            {activeTab === 'categories' && (
              <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                <h2 style={{ fontSize: '1.55rem', fontFamily: 'var(--font-title)', fontWeight: 800, letterSpacing: '-0.02em', margin: 0 }}>Categories</h2>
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
                onAddBudget={() => setIsAddingBudget(true)}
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
                      setOpenSettlementLedgerDirectly(false);
                      setShowSettings(false);
                      setShowExpenseForm(false);
                      setShowAddRecForm(false);
                      setIsAddingBudget(false);
                      setIsAddingSavingsGoal(false);
                      setIsAddingBucket(false);
                      setIsAddingMilestone(false);
                      setIsAddingCategory(false);
                      setCashFlowInitialPeriod(undefined);
                      setShowCashFlowPage(true);
                    }}
                    onOpenSubscriptions={() => {
                      setRecViewMode('calendar');
                      setSelectedCalendarDay(null);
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
                        selectedMonth={selectedMonth}
                        onSelectMonth={setSelectedMonth}
                        initialShowSettlementLedger={openSettlementLedgerDirectly}
                        onOpenCashFlow={(period) => { setCashFlowInitialPeriod(period); setShowCashFlowPage(true); }}
                      />
                    )}
                    {activeSubScreen === 'subscriptions' && (
                      <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic('light');
                                if (recViewMode === 'passbook') {
                                  setRecViewMode('calendar');
                                } else {
                                  setActiveSubScreen(null);
                                }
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
                                borderRadius: '50%'
                              }}
                            >
                              <ArrowLeft size={20} />
                            </button>
                            <h2 style={{ fontSize: recViewMode === 'passbook' ? '1.35rem' : '1.55rem', fontFamily: 'var(--font-title)', fontWeight: 800, letterSpacing: '-0.02em', margin: 0 }}>
                              {recViewMode === 'passbook' ? 'Manage Recurring' : 'Recurring'}
                            </h2>
                          </div>
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                            {recViewMode === 'calendar' && (
                              <button
                                type="button"
                                className="fold-pill-slate"
                                onClick={() => {
                                  triggerHaptic('light');
                                  setRecViewMode('passbook');
                                }}
                                style={{ padding: '0.36rem 0.85rem', fontSize: '0.78rem' }}
                              >
                                Manage
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setShowRecConfigSheet(true)}
                              style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '0.25rem' }}
                              aria-label="Recurring settings"
                            >
                              <MoreVertical size={20} />
                            </button>
                          </div>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                          {renderSubscriptionsManager()}
                        </div>
                      </div>
                    )}
                    {activeSubScreen === 'categories' && (
                      <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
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
                        onAddBudget={() => setIsAddingBudget(true)}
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
                        onSelectExpense={(expenseId) => setNotifDetailExpenseId(expenseId)}
                        onSelectActivity={(log) => {
                          const lowerDesc = log.description.toLowerCase();
                          if (lowerDesc.includes('payment account')) {
                            setDetailAccountId(log.entityId);
                            handleNavigateToScreen('accounts');
                            return;
                          }
                          if (lowerDesc.includes('category')) {
                            handleNavigateToScreen('categories');
                            return;
                          }
                          switch (log.entityType) {
                            case 'expense':
                              setNotifDetailExpenseId(log.entityId);
                              break;
                            case 'bucket':
                              setSelectedDetailBucketId(log.entityId);
                              handleNavigateToScreen('buckets');
                              break;
                            case 'goal':
                              handleNavigateToGoal(log.entityId);
                              break;
                            case 'recurring': {
                              const rec = recurringExpenses.find((r) => r.id === log.entityId);
                              if (rec) {
                                setSelectedDetailRec(rec);
                                handleNavigateToScreen('subscriptions');
                              }
                              break;
                            }
                            case 'budget':
                              handleNavigateToScreen('budgets');
                              break;
                            case 'milestone':
                              handleNavigateToScreen('timeline');
                              break;
                            case 'household':
                              setShowSettings(true);
                              break;
                            default:
                              break;
                          }
                        }}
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
                        </div>
                        {renderIncomesScreen()}
                      </div>
                    )}
                    {activeSubScreen === 'partnerLink' && (
                      <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic('light');
                              setActiveSubScreen(null);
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
                              borderRadius: '50%'
                            }}
                          >
                            <ArrowLeft size={20} />
                          </button>
                          <h2 style={{ fontSize: '1.55rem', fontFamily: 'var(--font-title)', fontWeight: 800, letterSpacing: '-0.02em', margin: 0 }}>Link Partner</h2>
                        </div>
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

      {/* FLOATING ACTION BUTTON (Quick expense logging on Home & Summary) */}
      {!showSettings && !showExpenseForm && !showAccountForm && !showAddRecForm && !isAddingBudget && !isAddingSavingsGoal && !isAddingBucket && editingBucketId === null && selectedDetailBucketId === null && !isAddingCategory && !isAddingMilestone && !showDashboardCustomizer && !showNotificationsDrawer && !notifDetailExpenseId && !showFabActionsSheet && !showRecConfigSheet && !showSettingsCustomizer && !selectedGoal && !selectedDetailRec && !showAccountsSettingsSheet && !showSpacesSettingsSheet && !showSavingsSettingsSheet && !showBudgetsSettingsSheet && ['dashboard', 'ledger'].includes(activeSubScreen || activeTab) && (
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
          <label
            htmlFor={hapticFeedback ? IOS_HAPTIC_SWITCH_ID : undefined}
            role="button"
            tabIndex={0}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onTouchCancel={handleTouchCancel}
            onMouseDown={handleMouseDown}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseLeave}
            onClick={() => {
              if (isLongPressRef.current || fabTouchMovedRef.current) {
                isLongPressRef.current = false;
                fabTouchMovedRef.current = false;
                return;
              }
              handleFabClick({ skipIosSwitch: true });
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleFabClick({ skipIosSwitch: true });
              }
            }}
            title="Quick Actions (Hold for Options)"
            aria-label="Quick Actions"
            className={`btn btn-primary btn-icon fold-fab-btn animate-fade-in ${isFabPressed ? 'is-pressed' : ''}`}
          >
            <svg className="fold-fab-hold-ring" viewBox="0 0 56 56" aria-hidden="true">
              <circle cx="28" cy="28" r="26" />
            </svg>
            <Plus size={22} strokeWidth={2.4} style={{ color: '#ffffff' }} />
          </label>
        </div>
      )}


      {/* ACCOUNTS SETTINGS BOTTOM SHEET */}
      <div
        className={`bottom-sheet-backdrop ${showAccountsSettingsSheet ? 'show' : ''}`}
        onClick={() => setShowAccountsSettingsSheet(false)}
        style={{ zIndex: 990 }}
      />
      <div className={`bottom-sheet-panel ${showAccountsSettingsSheet ? 'show' : ''}`} style={{ maxHeight: '85%', zIndex: 991 }}>
        <div className="bottom-sheet-grab" />
        {showAccountsSettingsSheet && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem', paddingBottom: '1rem' }}>
            <div className="fold-sheet-header" style={{ marginBottom: '0.1rem' }}>
              <label
                htmlFor={hapticFeedback ? IOS_HAPTIC_SWITCH_ID : undefined}
                role="button"
                tabIndex={0}
                onClick={() => {
                  triggerHaptic('light', { skipIosSwitch: true });
                  setShowAccountsSettingsSheet(false);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    triggerHaptic('light');
                    setShowAccountsSettingsSheet(false);
                  }
                }}
                aria-label="Close accounts settings"
                className="fold-circle-close-btn"
              >
                <X size={16} />
              </label>
              <div className="fold-sheet-title-wrap">
                <h3 className="fold-sheet-title">Accounts Settings</h3>
                <p className="fold-sheet-subtitle">Alert limits and default selection</p>
              </div>
              <label
                htmlFor={hapticFeedback ? IOS_HAPTIC_SWITCH_ID : undefined}
                role="button"
                tabIndex={0}
                onClick={() => {
                  triggerHaptic('light', { skipIosSwitch: true });
                  setShowAccountsSettingsSheet(false);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    triggerHaptic('light');
                    setShowAccountsSettingsSheet(false);
                  }
                }}
                aria-label="Done accounts settings"
                className="fold-circle-confirm-btn"
              >
                <Check size={16} />
              </label>
            </div>

            <div className="fold-inner-card" style={{ padding: 0, overflow: 'hidden' }}>
              {/* Warning Threshold Row */}
              <div
                className="fold-form-row"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.8rem',
                  padding: '0.95rem 1rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', minWidth: 0, flex: 1 }}>
                  <div className="fold-icon-squircle" style={{ width: '36px', height: '36px', flexShrink: 0, color: 'var(--text-primary)' }}>
                    <Gauge size={16} />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.14rem', minWidth: 0 }}>
                    <span style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                      Alert threshold
                    </span>
                    <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)', lineHeight: 1.3 }}>
                      Warn when card spend hits limit %
                    </span>
                  </div>
                </div>

                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    padding: '3px',
                    borderRadius: '9999px',
                    background: 'var(--bg-well)',
                    border: '1px solid var(--border-color)',
                    flexShrink: 0,
                  }}
                >
                  <label
                    htmlFor={hapticFeedback && accountsWarningThreshold > 50 ? IOS_HAPTIC_SWITCH_ID : undefined}
                    role="button"
                    tabIndex={0}
                    aria-label="Decrease warning threshold"
                    onClick={() => {
                      if (accountsWarningThreshold <= 50) return;
                      triggerHaptic('light', { skipIosSwitch: true });
                      setAccountsWarningThreshold(Math.max(50, accountsWarningThreshold - 5));
                    }}
                    onKeyDown={(e) => {
                      if ((e.key === 'Enter' || e.key === ' ') && accountsWarningThreshold > 50) {
                        e.preventDefault();
                        triggerHaptic('light');
                        setAccountsWarningThreshold(Math.max(50, accountsWarningThreshold - 5));
                      }
                    }}
                    style={{
                      width: '28px',
                      height: '28px',
                      borderRadius: '50%',
                      background: 'var(--bg-card)',
                      color: 'var(--text-primary)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: accountsWarningThreshold <= 50 ? 'default' : 'pointer',
                      opacity: accountsWarningThreshold <= 50 ? 0.35 : 1,
                      boxShadow: 'var(--shadow-sm)',
                    }}
                  >
                    <Minus size={13} />
                  </label>
                  <span
                    className="tabular"
                    style={{
                      minWidth: '38px',
                      textAlign: 'center',
                      fontSize: '0.82rem',
                      fontWeight: 800,
                      color: 'var(--text-primary)',
                    }}
                  >
                    {accountsWarningThreshold}%
                  </span>
                  <label
                    htmlFor={hapticFeedback && accountsWarningThreshold < 95 ? IOS_HAPTIC_SWITCH_ID : undefined}
                    role="button"
                    tabIndex={0}
                    aria-label="Increase warning threshold"
                    onClick={() => {
                      if (accountsWarningThreshold >= 95) return;
                      triggerHaptic('light', { skipIosSwitch: true });
                      setAccountsWarningThreshold(Math.min(95, accountsWarningThreshold + 5));
                    }}
                    onKeyDown={(e) => {
                      if ((e.key === 'Enter' || e.key === ' ') && accountsWarningThreshold < 95) {
                        e.preventDefault();
                        triggerHaptic('light');
                        setAccountsWarningThreshold(Math.min(95, accountsWarningThreshold + 5));
                      }
                    }}
                    style={{
                      width: '28px',
                      height: '28px',
                      borderRadius: '50%',
                      background: 'var(--bg-card)',
                      color: 'var(--text-primary)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: accountsWarningThreshold >= 95 ? 'default' : 'pointer',
                      opacity: accountsWarningThreshold >= 95 ? 0.35 : 1,
                      boxShadow: 'var(--shadow-sm)',
                    }}
                  >
                    <Plus size={13} />
                  </label>
                </div>
              </div>

              {/* Auto-Select Row */}
              <div
                className="fold-form-row"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.8rem',
                  padding: '0.95rem 1rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', minWidth: 0, flex: 1 }}>
                  <div className="fold-icon-squircle" style={{ width: '36px', height: '36px', flexShrink: 0, color: 'var(--text-primary)' }}>
                    <CreditCard size={16} />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.14rem', minWidth: 0 }}>
                    <span style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                      Auto-select default card
                    </span>
                    <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)', lineHeight: 1.3 }}>
                      Pre-select payer&apos;s default account on new expenses
                    </span>
                  </div>
                </div>

                <FoldSwitch
                  checked={accountsAutoSelect}
                  compact
                  hapticEnabled={hapticFeedback}
                  ariaLabel="Auto-Select Default Card"
                  onChange={(next) => setAccountsAutoSelect(next)}
                />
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
                  <FoldSwitch
                    checked={autoSplitContributions}
                    hapticEnabled={hapticFeedback}
                    ariaLabel="Auto-Split Deposits"
                    onChange={(next) => setAutoSplitContributions(next)}
                  />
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
                <FoldSwitch
                  checked={budgetRolloverEnabled}
                  hapticEnabled={hapticFeedback}
                  ariaLabel="Budget Rollover"
                  onChange={(next) => setBudgetRolloverEnabled(next)}
                />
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
          const detailDueInfo = getNextRecurringDueInfo(selectedDetailRec, expenses);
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
                    <span style={{ color: 'var(--text-muted)' }}>Scope</span>
                    <span style={{ fontWeight: 700, color: 'var(--text-primary)', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                      {isPersonalRecurring(selectedDetailRec) ? <Lock size={13} /> : <Users size={13} />}
                      <span>{isPersonalRecurring(selectedDetailRec) ? 'Personal (Only you)' : 'Shared'}</span>
                    </span>
                  </div>
                )}

                {!isSolo && !isPersonalRecurring(selectedDetailRec) && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem', padding: '0.75rem 0', borderTop: '1px solid var(--fold-divider)' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Split Method</span>
                    <span className="tabular" style={{ fontWeight: 700, color: 'var(--accent)', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                      <GitFork size={12} />
                      {selectedDetailRec.splitMethod === 'equal'
                        ? 'Equal (50/50)'
                        : selectedDetailRec.splitMethod === 'income'
                          ? `Income (${getRecurringSplitRatioLabel(selectedDetailRec)})`
                          : selectedDetailRec.splitMethod === 'none'
                            ? 'No Split'
                            : `Custom (${getRecurringSplitRatioLabel(selectedDetailRec)})`}
                    </span>
                  </div>
                )}

                {!isSolo && !isPersonalRecurring(selectedDetailRec) && (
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
                    {detailDueInfo.formattedDueDate}
                  </span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem', padding: '0.75rem 0', borderTop: '1px solid var(--fold-divider)' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Remaining Days</span>
                  <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                    {detailDueInfo.daysRemainingText}
                  </span>
                </div>
              </div>
            </div>

            {/* Sticky Thumb-Zone Actions Row */}
            <div className="fold-sheet-sticky-footer">
              {/* Log Payment button when not yet paid in selected month */}
              {selectedDetailRec.isActive && !isRecurringPaidForMonth(selectedDetailRec, expenses, recCalendarMonth) && (
                <button
                  type="button"
                  className="fold-pill-navy"
                  onClick={() => {
                    const targetRec = selectedDetailRec;
                    const effDay = Math.max(1, Math.min(targetRec.dueDateDay || 1, new Date(parseInt(recCalendarMonth.split('-')[0], 10), parseInt(recCalendarMonth.split('-')[1], 10), 0).getDate()));
                    const logDate = `${recCalendarMonth}-${String(effDay).padStart(2, '0')}`;
                    setSelectedDetailRec(null);
                    triggerPrefilledExpense({
                      title: targetRec.title,
                      amount: targetRec.amount,
                      category: targetRec.category,
                      date: logDate,
                      paidBy: targetRec.paidBy,
                      ownership: targetRec.ownership,
                      visibility: isPersonalRecurring(targetRec) ? 'private' : 'shared',
                      splitMethod: targetRec.splitMethod,
                      splitDetails: targetRec.splitDetails,
                      bucketId: targetRec.bucketId || 'b-1',
                      accountId: targetRec.accountId,
                      tags: targetRec.tags,
                      isRecurring: true,
                      recurringType: targetRec.type || 'Recurring',
                      recurringExpenseId: targetRec.id,
                      icon: targetRec.icon,
                    });
                  }}
                  style={{ flex: 1, padding: '0.74rem 1rem', fontSize: '0.82rem', justifyContent: 'center', gap: '0.4rem' }}
                >
                  <Check size={14} />
                  <span>Log Paid</span>
                </button>
              )}

              {/* Edit button */}
              <button
                type="button"
                className={selectedDetailRec.isActive && !isRecurringPaidForMonth(selectedDetailRec, expenses, recCalendarMonth) ? 'fold-pill-slate' : 'fold-pill-navy'}
                onClick={() => {
                  handleStartEditRecurring(selectedDetailRec);
                  setSelectedDetailRec(null);
                }}
                style={{ flex: 1, padding: '0.74rem 1rem', fontSize: '0.82rem', justifyContent: 'center', gap: '0.4rem' }}
              >
                <Edit2 size={14} />
                <span>Edit</span>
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
      {!showSettings && !showExpenseForm && !showAddRecForm && !isAddingBucket && editingBucketId === null && selectedDetailBucketId === null && !activeSubScreen && (
        <nav className="bottom-nav">
          {pinnedTabs.map((tabId) => {
            const meta = tabMetadata[tabId];
            if (!meta) return null;
            const IconComp = meta.icon;
            const isActive = activeTab === tabId;
            const selectNavTab = () => {
              triggerHaptic('light', { skipIosSwitch: true });
              setActiveTab(tabId);
              setActiveSubScreen(null);
              setOpenSettlementLedgerDirectly(false);
              setShowSettings(false);
              setShowExpenseForm(false);
              setShowAddRecForm(false);
              setIsAddingBudget(false);
              setIsAddingSavingsGoal(false);
              setIsAddingBucket(false);
              setIsAddingMilestone(false);
              setIsAddingCategory(false);
            };
            return (
              <label
                key={tabId}
                htmlFor={hapticFeedback ? IOS_HAPTIC_SWITCH_ID : undefined}
                role="button"
                tabIndex={0}
                className={`nav-item ${isActive ? 'active' : ''}`}
                onClick={selectNavTab}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    selectNavTab();
                  }
                }}
              >
                <IconComp className="nav-icon" />
                <span>{meta.label}</span>
              </label>
            );
          })}

          <label
            htmlFor={hapticFeedback ? IOS_HAPTIC_SWITCH_ID : undefined}
            role="button"
            tabIndex={0}
            className={`nav-item ${activeTab === 'more' ? 'active' : ''}`}
            onClick={() => {
              triggerHaptic('light', { skipIosSwitch: true });
              setActiveTab('more');
              setActiveSubScreen(null);
              setOpenSettlementLedgerDirectly(false);
              setShowSettings(false);
              setShowExpenseForm(false);
              setShowAddRecForm(false);
              setIsAddingBudget(false);
              setIsAddingSavingsGoal(false);
              setIsAddingBucket(false);
              setIsAddingMilestone(false);
              setIsAddingCategory(false);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                triggerHaptic('light', { skipIosSwitch: true });
                setActiveTab('more');
                setActiveSubScreen(null);
                setShowSettings(false);
                setShowExpenseForm(false);
                setShowAddRecForm(false);
                setIsAddingBudget(false);
                setIsAddingSavingsGoal(false);
                setIsAddingBucket(false);
                setIsAddingMilestone(false);
                setIsAddingCategory(false);
              }
            }}
          >
            <MoreHorizontal className="nav-icon" />
            <span>More</span>
          </label>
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
        onClick={closeCategorySheet}
      />
      <div
        className={`bottom-sheet-panel ${(isAddingCategory || editingCategoryId !== null) ? 'show' : ''}`}
        {...categorySheetSwipe.dragHandlers}
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '1.25rem',
          paddingBottom: '2.5rem',
          zIndex: 1101,
          maxHeight: '85vh',
          overflowY: 'auto',
          ...categorySheetSwipe.dragStyle,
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
                <FoldSwitch
                  checked={autoPayRecurring}
                  hapticEnabled={hapticFeedback}
                  ariaLabel="Automatically Pay Recurring"
                  onChange={(next) => setAutoPayRecurring(next)}
                />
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
      {showNotificationsDrawer && (
        <Suspense fallback={null}>
          <NotificationsDrawer
            isOpen={showNotificationsDrawer}
            onClose={() => setShowNotificationsDrawer(false)}
            userNotifications={userNotifications}
            unreadCount={unreadCount}
            isSolo={isSolo}
            expenses={expenses}
            markNotificationAsRead={markNotificationAsRead}
            markAllNotificationsAsRead={markAllNotificationsAsRead}
            clearAllNotifications={clearAllNotifications}
            deleteNotification={deleteNotification}
            showAlert={showAlert}
            showConfirm={showConfirm}
            triggerHaptic={triggerHaptic}
            onOpenExpenseDetail={(id) => setNotifDetailExpenseId(id)}
            onOpenGoal={(goalId) => {
              setActiveTab('savings');
              setActiveSubScreen(null);
              setSelectedSavingsGoalId(goalId);
            }}
            onOpenAccount={(accountId) => {
              setActiveTab('more');
              setActiveSubScreen('accounts');
              setDetailAccountId(accountId);
            }}
            onOpenPrefillExpense={(data) => {
              setPrefilledExpenseData(data);
              setEditExpenseId(undefined);
              setShowExpenseForm(true);
            }}
          />
        </Suspense>
      )}

      {/* Read-First Transaction Detail Sheet from Notification Tap */}
      {notifDetailExpenseId && (
        <Suspense fallback={null}>
          <TransactionDetailSheet
            expense={expenses.find((e) => e.id === notifDetailExpenseId) || null}
            onClose={() => setNotifDetailExpenseId(null)}
            onEditExpense={(id) => {
              setNotifDetailExpenseId(null);
              setEditExpenseId(id);
              setPrefilledExpenseData(undefined);
              setShowExpenseForm(true);
            }}
          />
        </Suspense>
      )}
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
      {showCashFlowPage && (
        <CashFlowPage
          open={showCashFlowPage}
          initialScope={isSolo ? 'personal' : 'together'}
          initialPeriod={cashFlowInitialPeriod}
          selectedMonth={selectedMonth}
          onEditExpense={triggerEditExpense}
          onClose={() => {
            setShowCashFlowPage(false);
            setCashFlowInitialPeriod(undefined);
          }}
        />
      )}
      <CustomDialog />
      <DatePickerSheet />
    </div>
  );
};

export default App;
