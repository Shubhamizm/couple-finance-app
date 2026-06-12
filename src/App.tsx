import React, { useState, useEffect } from 'react';
import { useApp, CategoryIcon } from './context/AppContext';
import { Dashboard } from './components/Dashboard';
import { Ledger } from './components/Ledger';
import { Budgets } from './components/Budgets';
import { Savings } from './components/Savings';
import { Timeline } from './components/Timeline';
import { Reports } from './components/Reports';
import { ExpenseForm } from './components/ExpenseForm';
import { BucketsTab } from './components/BucketsTab';
import { BucketDetailSheet } from './components/BucketDetailSheet';
import { MoreTab } from './components/MoreTab';
import { ConfettiCelebration } from './components/ConfettiCelebration';
import type { RecurringExpense } from './types';
import {
  Wallet,
  PiggyBank,
  Compass,
  RotateCcw,
  Plus,
  LineChart,
  FolderHeart,
  Trash2,
  Edit2,
  ArrowLeft,
  ChevronRight,
  MoreHorizontal,
  Home,
  Activity,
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
  CreditCard
} from 'lucide-react';



const CURATED_COLORS = [
  '#10b981', '#3b82f6', '#f59e0b', '#8b5cf6', '#ef4444', '#06b6d4', 
  '#ec4899', '#14b8a6', '#f43f5e', '#a855f7', '#6366f1', '#eab308', 
  '#6b7280', '#15803d', '#1d4ed8', '#b45309', '#6d28d9', '#b91c1c', 
  '#0e7490', '#be185d'
];

interface EmojiItem {
  char: string;
  tags: string[];
}

const EMOJI_LIST_WITH_TAGS: EmojiItem[] = [
  // Row 1 (Compass, Paint Palette, Telescope, Speaker, Trophy)
  { char: '🧭', tags: ['compass', 'direction', 'travel', 'explore', 'map', 'navigation'] },
  { char: '🎨', tags: ['art', 'paint', 'draw', 'creative', 'color', 'palette', 'hobby'] },
  { char: '🔭', tags: ['telescope', 'space', 'science', 'stars', 'explore', 'hobby'] },
  { char: '🔊', tags: ['speaker', 'sound', 'music', 'audio', 'entertainment'] },
  { char: '🏆', tags: ['trophy', 'prize', 'win', 'goal', 'achievement', 'success'] },
  
  // Row 2 (Baby Bottle, Cupcake, Bread, ATM/Bank, Credit Card)
  { char: '🍼', tags: ['baby', 'bottle', 'milk', 'kid', 'child', 'family'] },
  { char: '🧁', tags: ['cupcake', 'cake', 'dessert', 'sweet', 'food', 'bakery', 'dining'] },
  { char: '🍞', tags: ['bread', 'food', 'bakery', 'breakfast', 'toast'] },
  { char: '🏦', tags: ['atm', 'bank', 'finance', 'money', 'card', 'cash'] },
  { char: '💳', tags: ['atm', 'card', 'credit', 'debit', 'pay', 'money'] },
  
  // Row 3 (Scissors, Battery, Barber Pole, Makeup Brush, Purse/Bag)
  { char: '✂️', tags: ['scissors', 'hair', 'cut', 'barber', 'salon', 'craft'] },
  { char: '🔋', tags: ['battery', 'charge', 'power', 'energy', 'utilities'] },
  { char: '💈', tags: ['barber', 'salon', 'hair', 'cut', 'beauty'] },
  { char: '💄', tags: ['makeup', 'lipstick', 'beauty', 'cosmetics', 'shopping'] },
  { char: '👜', tags: ['bag', 'purse', 'shopping', 'accessories'] },
  
  // Row 4 (Receipt, Dollar bill, Cruise Ship, Sailboat, Book)
  { char: '🧾', tags: ['bill', 'receipt', 'invoice', 'tax', 'utilities', 'expense'] },
  { char: '💵', tags: ['money', 'cash', 'salary', 'income', 'pay'] },
  { char: '🚢', tags: ['ship', 'cruise', 'travel', 'sea', 'ocean', 'vacation'] },
  { char: '⛵', tags: ['boat', 'sail', 'travel', 'sea', 'lake', 'vacation'] },
  { char: '📖', tags: ['book', 'read', 'education', 'school', 'study'] },
  
  // Row 5 (Books, Briefcase, Tie, Tent, House)
  { char: '📚', tags: ['books', 'library', 'read', 'education', 'school', 'study'] },
  { char: '💼', tags: ['briefcase', 'work', 'job', 'business', 'office'] },
  { char: '👔', tags: ['tie', 'formal', 'shirt', 'work', 'clothes'] },
  { char: '🏕️', tags: ['camp', 'outdoor', 'travel', 'tent', 'nature', 'vacation'] },
  { char: '🏠', tags: ['home', 'house', 'rent', 'housing', 'living'] },

  // Remaining standard ones
  { char: '🛒', tags: ['groceries', 'supermarket', 'food', 'shop', 'cart', 'buy'] },
  { char: '🍔', tags: ['dining', 'eat', 'burger', 'food', 'restaurant', 'fastfood'] },
  { char: '✈️', tags: ['travel', 'flight', 'airplane', 'trip', 'vacation', 'holiday'] },
  { char: '⚡', tags: ['utilities', 'electricity', 'energy', 'power', 'lightning'] },
  { char: '🔌', tags: ['utilities', 'plug', 'electricity', 'charge'] },
  { char: '🚗', tags: ['transport', 'car', 'drive', 'travel', 'auto'] },
  { char: '🛍️', tags: ['shopping', 'clothes', 'bag', 'buy', 'gift'] },
  { char: '🏥', tags: ['health', 'hospital', 'doctor', 'medicine', 'clinic'] },
  { char: '🎉', tags: ['entertainment', 'party', 'fun', 'celebrate', 'event'] },
  { char: '🐾', tags: ['pet', 'dog', 'cat', 'animal', 'paw'] },
  { char: '🐱', tags: ['pet', 'cat', 'animal', 'kitty'] },
  { char: '📈', tags: ['invest', 'stock', 'finance', 'money', 'grow', 'chart'] },
  { char: '🎁', tags: ['gift', 'present', 'birthday', 'surprise'] },
  { char: '🏷️', tags: ['misc', 'tag', 'other', 'label'] },
  { char: '🔨', tags: ['renovation', 'tools', 'hammer', 'work', 'build'] },
  { char: '☕', tags: ['coffee', 'drink', 'cafe', 'morning'] },
  { char: '🍷', tags: ['drink', 'wine', 'alcohol', 'bar'] },
  { char: '🍕', tags: ['food', 'pizza', 'dining', 'restaurant'] },
  { char: '🥦', tags: ['food', 'groceries', 'vegetable', 'healthy'] },
  { char: '🍦', tags: ['food', 'dessert', 'icecream', 'sweet'] },
  { char: '🚲', tags: ['transport', 'bike', 'bicycle', 'ride'] },
  { char: '🚇', tags: ['transport', 'subway', 'metro', 'train'] },
  { char: '🎒', tags: ['education', 'backpack', 'school', 'travel'] },
  { char: '💻', tags: ['work', 'computer', 'laptop', 'tech'] },
  { char: '🎮', tags: ['entertainment', 'game', 'playstation', 'gaming'] },
  { char: '⚽', tags: ['sports', 'soccer', 'football', 'play', 'game'] },
  { char: '🍿', tags: ['entertainment', 'popcorn', 'movie', 'cinema'] },
  { char: '🧼', tags: ['laundry', 'soap', 'clean', 'wash'] },
  { char: '💊', tags: ['health', 'medicine', 'pills'] },
  { char: '🌸', tags: ['flower', 'garden', 'spring', 'decor'] },
  { char: '🔑', tags: ['key', 'rent', 'house', 'lock'] },
  { char: '💰', tags: ['money', 'salary', 'income', 'cash'] }
];


const DASHBOARD_WIDGETS_CONFIG = [
  { id: 'netBalances', label: 'Net Balances & Cashflow Summary', desc: 'Net amount owed plus monthly spent and saved summary stats' },
  { id: 'circularRingBudget', label: 'Unified Budget & Warnings', desc: 'Remaining budget circle ring, usage rate, and category warnings' },
  { id: 'spendingSplit', label: 'Shared Spending Split Gauge', desc: 'Visual bar showing the ratio of total shared expenses paid by each partner' },
  { id: 'topBuckets', label: 'Top Buckets List', desc: 'List of top active spending buckets sorted by amount spent' },
  { id: 'recentSharedExpenses', label: 'Recent Activity Feed', desc: 'Feed of the latest three shared transactions' },
  { id: 'donutBreakdown', label: 'Category Spending Breakdown', desc: 'Interactive donut chart for incoming and outgoing cashflow' },
  { id: 'savingsGoals', label: 'Savings Goals Milestones', desc: 'Progress bars for shared savings targets' },
  { id: 'upcomingRecurringBills', label: 'Upcoming Recurring Obligations', desc: 'Obligations calendar for the current month' },
  { id: 'quickActions', label: 'Quick Actions Bar', desc: 'Horizontal scrollable row of quick actions: add expense, settle, goals' }
];

const tabMetadata: Record<string, { label: string; icon: React.ComponentType<any> }> = {
  dashboard: { label: 'Home', icon: Home },
  ledger: { label: 'Summary', icon: Activity },
  subscriptions: { label: 'Recurring', icon: RotateCcw },
  savings: { label: 'Goals', icon: PiggyBank },
  budgets: { label: 'Budgets', icon: Wallet },
  buckets: { label: 'Buckets', icon: FolderHeart },
  timeline: { label: 'Timeline', icon: Compass },
  categories: { label: 'Categories', icon: Tag }
};

const getFormattedDueDateOnly = (dueDateDay: number) => {
  const now = new Date();
  let year = now.getFullYear();
  let month = now.getMonth();
  if (now.getDate() > dueDateDay) {
    month += 1;
    if (month > 11) {
      month = 0;
      year += 1;
    }
  }
  const dueDateObj = new Date(year, month, dueDateDay);
  const options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' };
  return dueDateObj.toLocaleDateString('en-US', options);
};

const getDaysRemainingOnly = (dueDateDay: number) => {
  const now = new Date();
  let year = now.getFullYear();
  let month = now.getMonth();
  if (now.getDate() > dueDateDay) {
    month += 1;
    if (month > 11) {
      month = 0;
      year += 1;
    }
  }
  const dueDateObj = new Date(year, month, dueDateDay);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffTime = dueDateObj.getTime() - startOfToday.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays === 0 ? 'Today' : diffDays === 1 ? 'Tomorrow' : `${diffDays} days remaining`;
};

// @ts-ignore — unused in notebook-theme POC; kept for original theme
function getHslFromHex(hex: string) {
  let r = 0, g = 0, b = 0;
  if (hex.length === 4) {
    r = parseInt(hex[1] + hex[1], 16);
    g = parseInt(hex[2] + hex[2], 16);
    b = parseInt(hex[3] + hex[3], 16);
  } else if (hex.length === 7) {
    r = parseInt(hex.substring(1, 3), 16);
    g = parseInt(hex.substring(3, 5), 16);
    b = parseInt(hex.substring(5, 7), 16);
  }
  r /= 255; g /= 255; b /= 255;
  let max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0, l = (max + min) / 2;
  if (max !== min) {
    let d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }
  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100)
  };
}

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
    resetData,
    partnerInvited,
    setPartnerInvited,
    connectPartnerWithCode,
    savingsGoals,
    contributeToGoal
  } = useApp();

  const getCategoryIcon = (catId: string, size = 16, color?: string) => {
    const cat = categories.find(c => c.id === catId);
    return <CategoryIcon icon={cat?.icon || '🏷️'} size={size} color={color || cat?.color} />;
  };
  const getCategoryName = (catId?: string) => {
    if (!catId) return '';
    return categories.find(c => c.id === catId)?.name || catId;
  };

  // Navigation tab: dashboard, ledger, budgets, savings, timeline, buckets
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [selectedSavingsGoalId, setSelectedSavingsGoalId] = useState<string | null>(null);
  const [triggerCelebration, setTriggerCelebration] = useState(false);
  const [activeSubScreen, setActiveSubScreen] = useState<string | null>(null);
  const [pinnedTabs, setPinnedTabs] = useState<string[]>(() => {
    const saved = localStorage.getItem('us_finance_pinned_tabs');
    return saved ? JSON.parse(saved) : ['dashboard', 'ledger', 'subscriptions'];
  });

  const [visibleWidgets, setVisibleWidgets] = useState<string[]>(() => {
    const saved = localStorage.getItem('us_finance_dashboard_widgets');
    if (saved) {
      let parsed = JSON.parse(saved) as string[];
      let needsMigration = false;
      if (parsed.includes('spentSavedStats') || parsed.includes('budgetAlerts')) {
        parsed = parsed.filter(id => id !== 'spentSavedStats' && id !== 'budgetAlerts');
        needsMigration = true;
      }

      if (!parsed.includes('spendingSplit')) {
        parsed.splice(1, 0, 'spendingSplit');
        needsMigration = true;
      }
      if (needsMigration) {
        localStorage.setItem('us_finance_dashboard_widgets', JSON.stringify(parsed));
      }
      return parsed;
    }
    return [
      'netBalances',
      'circularRingBudget',
      'spendingSplit',
      'topBuckets',
      'recentSharedExpenses',
      'donutBreakdown',
      'savingsGoals',
      'upcomingRecurringBills'
    ];
  });

  const [accentColor, setAccentColor] = useState<string>(() => {
    return localStorage.getItem('us_finance_accent_color') || '#c8843c';
  });

  const [themeMode, setThemeMode] = useState<'system' | 'light' | 'dark'>(() => {
    return (localStorage.getItem('us_finance_theme_mode') as 'system' | 'light' | 'dark') || 'system';
  });

  const [materialYou, setMaterialYou] = useState<boolean>(() => {
    return localStorage.getItem('us_finance_material_you') === 'true';
  });

  const [netTotalStyle, setNetTotalStyle] = useState<'colorful' | 'simple'>(() => {
    return (localStorage.getItem('us_finance_net_total_style') as 'colorful' | 'simple') || 'colorful';
  });

  const [progressBarStyle, setProgressBarStyle] = useState<'simple' | 'detailed'>(() => {
    return (localStorage.getItem('us_finance_progress_bar_style') as 'simple' | 'detailed') || 'detailed';
  });

  const [animationsMode, setAnimationsMode] = useState<'all' | 'none'>(() => {
    return (localStorage.getItem('us_finance_animations_mode') as 'all' | 'none') || 'all';
  });

  const [borderRadiusStyle, setBorderRadiusStyle] = useState<'sharp' | 'default' | 'round' | 'playful'>(() => {
    return (localStorage.getItem('us_finance_border_radius_style') as 'sharp' | 'default' | 'round' | 'playful') || 'default';
  });

  const [borderWeightStyle, setBorderWeightStyle] = useState<'thin' | 'default' | 'medium' | 'thick'>(() => {
    return (localStorage.getItem('us_finance_border_weight_style') as 'thin' | 'default' | 'medium' | 'thick') || 'default';
  });

  const [dateFormat, setDateFormat] = useState<string>(() => {
    return localStorage.getItem('us_finance_date_format') || 'MM/DD/YYYY';
  });

  const [showDashboardCustomizer, setShowDashboardCustomizer] = useState(false);
  const [partnerCodeInput, setPartnerCodeInput] = useState('');

  const [showCategoriesInfo, setShowCategoriesInfo] = useState<boolean>(() => localStorage.getItem('hide_categories_info_toggle') !== 'true');
  const [showSubscriptionsInfo, setShowSubscriptionsInfo] = useState<boolean>(() => localStorage.getItem('hide_subscriptions_info_toggle') !== 'true');
  const [showIncomesInfo, setShowIncomesInfo] = useState<boolean>(() => localStorage.getItem('hide_incomes_info_toggle') !== 'true');
  const [showPartnerLinkInfo, setShowPartnerLinkInfo] = useState<boolean>(() => localStorage.getItem('hide_partnerLink_info_toggle') !== 'true');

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
  const togglePartnerLinkInfo = () => {
    const nextVal = !showPartnerLinkInfo;
    setShowPartnerLinkInfo(nextVal);
    localStorage.setItem('hide_partnerLink_info_toggle', nextVal ? 'false' : 'true');
  };

  const [scrollTop, setScrollTop] = useState(0);
  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  };

  const getActiveTitle = (): string => {
    if (showSettings) return 'Settings';
    if (showReportsSheet) return 'Reports';
    if (showExpenseForm) return editExpenseId ? 'Edit Expense' : 'New Expense';
    if (showAddRecForm) return editingRecId ? 'Configure Recurring Item' : 'New Recurring Item';
    
    const screen = activeSubScreen || activeTab;
    switch (screen) {
      case 'dashboard': return 'Overview';
      case 'ledger': return 'Summary';
      case 'subscriptions': return 'Recurring';
      case 'categories': return 'Categories';
      case 'budgets': return 'Budgets';
      case 'savings': return 'Savings';
      case 'timeline': return 'Journey Map';
      case 'buckets': return 'Finance Buckets';
      case 'incomes': return 'Partner Incomes';
      case 'partnerLink': return 'Link Partner';
      case 'more': return 'More';
      default: return 'Finance App';
    }
  };

  const hasBackAction = (): boolean => {
    return showSettings || showExpenseForm || showAddRecForm || activeSubScreen !== null;
  };

  const handleFloatingBackClick = () => {
    if (showSettings) {
      setShowSettings(false);
    } else if (showExpenseForm) {
      setShowExpenseForm(false);
    } else if (showAddRecForm) {
      handleCancelEditRecurring();
    } else if (activeSubScreen !== null) {
      setActiveSubScreen(null);
    }
  };

  const renderFloatingHeaderAction = () => {
    if (showSettings || showExpenseForm || showAddRecForm) return null;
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
    if ((activeTab === 'subscriptions' || activeSubScreen === 'subscriptions')) {
      return (
        <button
          type="button"
          onClick={() => {
            setEditingRecId(null);
            setRecTitle('');
            setRecAmount('');
            setRecDueDateDay('1');
            setRecPaidBy(currentUser);
            setRecSplitMethod('equal');
            setRecFrequency('monthly');
            setShowAddRecForm(true);
          }}
          style={{
            background: 'var(--primary-badge-bg)',
            border: '1px solid var(--accent-border)',
            color: 'var(--primary)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '0.35rem',
            padding: '0.3rem 0.65rem',
            borderRadius: 'var(--radius-sm)',
            fontSize: '0.72rem',
            fontWeight: 700,
            transition: 'all 0.2s ease'
          }}
        >
          <Plus size={13} />
          <span>Add</span>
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
    const doc = document.documentElement;

    // Force Notebook Theme class
    doc.classList.add('notebook-theme');

    // Handle Reduced Motion settings
    if (animationsMode === 'none') {
      doc.classList.add('reduced-motion');
    } else {
      doc.classList.remove('reduced-motion');
    }

    // Dynamic accent color picker customizer overrides
    if (accentColor) {
      doc.style.setProperty('--accent', accentColor);
      doc.style.setProperty('--primary', accentColor);
      doc.style.setProperty('--primary-hover', accentColor);
    }

    // Border Radius style overrides
    if (borderRadiusStyle === 'sharp') {
      doc.style.setProperty('--radius-sm', '0px');
      doc.style.setProperty('--radius-md', '0px');
      doc.style.setProperty('--radius-lg', '0px');
    } else if (borderRadiusStyle === 'round') {
      doc.style.setProperty('--radius-sm', '8px');
      doc.style.setProperty('--radius-md', '12px');
      doc.style.setProperty('--radius-lg', '16px');
    } else if (borderRadiusStyle === 'playful') {
      doc.style.setProperty('--radius-sm', '12px');
      doc.style.setProperty('--radius-md', '18px');
      doc.style.setProperty('--radius-lg', '24px');
    } else { // default
      doc.style.setProperty('--radius-sm', '4px');
      doc.style.setProperty('--radius-md', '8px');
      doc.style.setProperty('--radius-lg', '12px');
    }

    // Border Weight style overrides
    if (borderWeightStyle === 'thin') {
      doc.style.setProperty('--border-weight', '1px');
    } else if (borderWeightStyle === 'medium') {
      doc.style.setProperty('--border-weight', '2.2px');
    } else if (borderWeightStyle === 'thick') {
      doc.style.setProperty('--border-weight', '3.2px');
    } else { // default
      doc.style.setProperty('--border-weight', '1.5px');
    }

    // Handle light, dark, or system preferences dynamically
    const applyThemeClasses = (isDark: boolean) => {
      if (isDark) {
        doc.classList.add('dark-mode');
        doc.classList.remove('light-mode');
      } else {
        doc.classList.add('light-mode');
        doc.classList.remove('dark-mode');
      }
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

    localStorage.setItem('us_finance_accent_color', accentColor);
    localStorage.setItem('us_finance_theme_mode', themeMode);
    localStorage.setItem('us_finance_material_you', String(materialYou));
    localStorage.setItem('us_finance_net_total_style', netTotalStyle);
    localStorage.setItem('us_finance_progress_bar_style', progressBarStyle);
    localStorage.setItem('us_finance_animations_mode', animationsMode);
    localStorage.setItem('us_finance_border_radius_style', borderRadiusStyle);
    localStorage.setItem('us_finance_border_weight_style', borderWeightStyle);

    return () => {
      if (cleanupListener) cleanupListener();
    };
  }, [accentColor, materialYou, themeMode, animationsMode, netTotalStyle, progressBarStyle, borderRadiusStyle, borderWeightStyle]);

  const [showSettings, setShowSettings] = useState(false);
  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [showReportsSheet, setShowReportsSheet] = useState(false);
  const [editExpenseId, setEditExpenseId] = useState<string | undefined>(undefined);

  // Savings Goal details bottom sheet states
  const [isGoalDetailContributing, setIsGoalDetailContributing] = useState(false);
  const [goalDetailContribAmount, setGoalDetailContribAmount] = useState('');
  const [goalDetailContributor, setGoalDetailContributor] = useState<'A' | 'B'>('A');

  const handleGoalDetailAddContribution = (e: React.FormEvent, goalId: string) => {
    e.preventDefault();
    const amount = parseFloat(goalDetailContribAmount);
    if (isNaN(amount) || amount <= 0) {
      alert('Please enter a valid amount');
      return;
    }
    const goal = savingsGoals.find(g => g.id === goalId);
    const oldAmount = goal ? goal.currentAmount : 0;
    const target = goal ? goal.targetAmount : 0;

    contributeToGoal(goalId, amount, goalDetailContributor);
    
    if (goal && oldAmount < target && (oldAmount + amount) >= target) {
      setTriggerCelebration(true);
    }
    
    setGoalDetailContribAmount('');
    setIsGoalDetailContributing(false);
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
  const [showCalendarModal, setShowCalendarModal] = useState(false);
  const [selectedCalendarDay, setSelectedCalendarDay] = useState<number | null>(new Date().getDate());

  // Settings inputs
  const [nameA, setNameA] = useState(household.nameA);
  const [nameB, setNameB] = useState(household.nameB);
  const [incomeA, setIncomeA] = useState(household.incomeA.toString());
  const [incomeB, setIncomeB] = useState(household.incomeB.toString());
  const [mode, setMode] = useState(household.mode);
  const [currency, setCurrency] = useState(household.currency || '₹');

  // Sync state whenever household settings change
  useEffect(() => {
    setNameA(household.nameA);
    setNameB(household.nameB);
    setIncomeA(household.incomeA.toString());
    setIncomeB(household.incomeB.toString());
    setMode(household.mode);
    setCurrency(household.currency || '₹');
  }, [household]);

  // Auto-fallback settings split mode to fully-shared if income is zero while editing
  useEffect(() => {
    const incA = parseFloat(incomeA) || 0;
    const incB = parseFloat(incomeB) || 0;
    if ((incA === 0 || incB === 0) && mode === 'income-based') {
      setMode('fully-shared');
    }
  }, [incomeA, incomeB, mode]);

  // Trigger celebration confetti when opening a completed goal
  useEffect(() => {
    if (selectedSavingsGoalId) {
      const goal = savingsGoals.find(g => g.id === selectedSavingsGoalId);
      if (goal && goal.currentAmount >= goal.targetAmount) {
        setTriggerCelebration(true);
      }
    } else {
      setTriggerCelebration(false);
    }
  }, [selectedSavingsGoalId, savingsGoals]);



  // Custom Category input
  // Dynamic Category Editor State
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [editName, setEditName] = useState('');
  const [editIcon, setEditIcon] = useState('🏠');
  const [editColor, setEditColor] = useState('#10b981');
  const [categorySearchQuery, setCategorySearchQuery] = useState('');
  const [showFullColorGrid, setShowFullColorGrid] = useState(false);
  const [archiveWarningCategoryId, setArchiveWarningCategoryId] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [emojiCategory, setEmojiCategory] = useState<'smileys' | 'food' | 'travel' | 'activities' | 'objects'>('smileys');

  // Subscriptions & Recurring manager states
  const [showAddRecForm, setShowAddRecForm] = useState(false);
  const [recTitle, setRecTitle] = useState('');
  const [recAmount, setRecAmount] = useState('');
  const [recCategory, setRecCategory] = useState('cat-rent');
  const [recDueDateDay, setRecDueDateDay] = useState('1');
  const [recPaidBy, setRecPaidBy] = useState<'A' | 'B'>('A');
  const [recSplitMethod, setRecSplitMethod] = useState<'equal' | 'income' | 'percentage'>('equal');
  const [editingRecId, setEditingRecId] = useState<string | null>(null);
  const [recPeriod, setRecPeriod] = useState<'monthly' | 'yearly'>('monthly');
  const [recFrequency, setRecFrequency] = useState<'daily' | 'weekly' | 'biweekly' | 'monthly' | 'quarterly' | 'yearly'>('monthly');
  const [recType, setRecType] = useState<'Recurring' | 'Subscription'>('Subscription');
  const [selectedDetailRec, setSelectedDetailRec] = useState<RecurringExpense | null>(null);

  const [isAddingBudget, setIsAddingBudget] = useState(false);
  const [isAddingSavingsGoal, setIsAddingSavingsGoal] = useState(false);
  const [isAddingBucket, setIsAddingBucket] = useState(false);
  const [isAddingMilestone, setIsAddingMilestone] = useState(false);

  useEffect(() => {
    // Scroll the main content viewport container back to the top
    const scrollToTop = () => {
      const container = document.querySelector('.scroll-content');
      if (container) {
        container.scrollTop = 0;
      }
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
    }
    if (activeSubScreen !== 'budgets') {
      setIsAddingBudget(false);
    }
    if (activeSubScreen !== 'savings') {
      setIsAddingSavingsGoal(false);
    }
    if (activeSubScreen !== 'buckets') {
      setIsAddingBucket(false);
    }
    setShowAddRecForm(false);
    setShowSettings(false);
    setShowReportsSheet(false);
  }, [activeSubScreen, activeTab]);



  // Prefilled expense states
  const [prefilledExpenseData, setPrefilledExpenseData] = useState<any>(undefined);





  const handleSaveRecurring = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(recAmount);
    const day = parseInt(recDueDateDay);
    if (!recTitle.trim() || isNaN(amount) || amount <= 0 || isNaN(day) || day < 1 || day > 31) {
      alert('Please fill out all fields with valid values.');
      return;
    }

    let splitDetails = { A: 50, B: 50 };
    if (recSplitMethod === 'income') {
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
      paidBy: recPaidBy,
      ownership: 'ours' as const,
      splitMethod: recSplitMethod,
      splitDetails,
      bucketId: 'b-1', // Default General Household
      type: recType
    };

    if (editingRecId) {
      editRecurringExpense(editingRecId, payload);
      setEditingRecId(null);
    } else {
      addRecurringExpense(payload);
    }

    setRecTitle('');
    setRecAmount('');
    setRecDueDateDay('1');
    setRecPaidBy(currentUser);
    setRecSplitMethod('equal');
    setRecFrequency('monthly');
    setRecType('Subscription');
    setShowAddRecForm(false);
  };

  const handleStartEditRecurring = (re: any) => {
    setEditingRecId(re.id);
    setRecTitle(re.title);
    setRecAmount(re.amount.toString());
    setRecCategory(re.category);
    setRecDueDateDay(re.dueDateDay.toString());
    setRecPaidBy(re.paidBy);
    let method = re.splitMethod;
    if (method === 'income' && (household.incomeA === 0 || household.incomeB === 0)) {
      method = 'equal';
    }
    setRecSplitMethod(method);
    setRecFrequency(re.frequency);
    setRecType(re.type || 'Subscription');
    setShowAddRecForm(true);
  };

  const handleCancelEditRecurring = () => {
    setEditingRecId(null);
    setRecTitle('');
    setRecAmount('');
    setRecDueDateDay('1');
    setRecPaidBy(currentUser);
    setRecSplitMethod('equal');
    setRecFrequency('monthly');
    setRecType('Subscription');
    setShowAddRecForm(false);
  };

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

    const blankDays = Array(firstDayIndex).fill(null);
    const monthDays = Array.from({ length: totalDays }, (_, i) => i + 1);
    const gridDays = [...blankDays, ...monthDays];

    const getBillsForDay = (day: number) => {
      return recurringExpenses.filter(re => re.isActive && re.dueDateDay === day && !re.skippedMonths?.includes(currentMonthStr));
    };

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div style={{ textAlign: 'center', fontWeight: 700, fontSize: '0.95rem', color: 'var(--accent)', fontFamily: 'var(--font-title)' }}>
          {monthName} {currentYear}
        </div>

        {/* Days of the week header */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '0.25rem', textAlign: 'center', fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-muted)' }}>
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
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
                onClick={() => setSelectedCalendarDay(day)}
                style={{
                  aspectRatio: '1',
                  borderRadius: 'var(--radius-sm)',
                  background: isSelected 
                    ? 'var(--accent-glow)' 
                    : isToday 
                      ? 'var(--primary-glow)' 
                      : 'var(--bg-opacity-02)',
                  border: isSelected 
                    ? '1.5px solid var(--accent)' 
                    : isToday 
                      ? '1px solid var(--primary)' 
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
                className="glass-panel-hover"
                title={hasBills ? dayBills.map(b => `${b.title} (${currency}${b.amount})`).join(', ') : undefined}
              >
                {/* Day Number */}
                <span style={{
                  fontSize: '0.75rem',
                  fontWeight: isToday || isSelected ? 800 : 500,
                  color: isSelected ? 'var(--accent)' : isToday ? 'var(--primary)' : 'var(--text-primary)'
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
                          backgroundColor: 'var(--text-primary)'
                        }}
                      />
                    ))}
                    {dayBills.length > 3 && (
                      <span style={{ fontSize: '0.5rem', color: 'var(--text-muted)', lineHeight: 1 }}>+</span>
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
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', padding: '1.25rem', textAlign: 'center', background: 'var(--bg-opacity-01)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)' }}>
                    No recurring bills or subscriptions due on this day.
                  </div>
                );
              }

              return filteredList.map(re => {
                const isToday = new Date().getDate() === re.dueDateDay;
                return (
                  <div
                    key={re.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.55rem 0.75rem',
                      background: 'var(--bg-opacity-01)',
                      border: isToday ? '1px solid var(--primary)' : '1px solid var(--border-color)',
                      borderRadius: 'var(--radius-md)'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                      <div style={{
                        width: '24px',
                        height: '24px',
                        borderRadius: '50%',
                        background: 'var(--bg-opacity-02)',
                        border: '1px solid var(--border-color)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '0.75rem'
                      }}>
                        {getCategoryIcon(re.category)}
                      </div>
                      <div>
                        <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)' }}>{re.title}</div>
                        <div style={{ fontSize: '0.62rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.25rem', flexWrap: 'wrap' }}>
                          <span>Due on {getFormattedDueDateOnly(re.dueDateDay)}</span>
                          <span>•</span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.15rem' }}>
                            {re.type === 'Subscription' ? <CreditCard size={10} /> : <Receipt size={10} />}
                            {re.type === 'Subscription' ? 'Subscription' : 'Bill'}
                          </span>
                          <span>•</span>
                          <span>{re.paidBy === 'A' ? household.nameA : household.nameB} pays</span>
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
    const currentDay = now.getDate(); // e.g., 9

    const formatDaysUntil = (days: number) => {
      if (days === 0) return 'Today';
      if (days === 1) return 'Tomorrow';
      if (days < 0) return `Overdue by ${Math.abs(days)} days`;
      return `Due in ${days} days`;
    };

    const periodLabel = recPeriod === 'monthly' ? 'Monthly Commitments' : 'Yearly Commitments';
    const periodSuffix = recPeriod === 'monthly' ? '/month' : '/year';

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>

        {/* COMMITMENTS - Premium Cockpit */}
        {recurringExpenses.length > 0 && (
          <div className="glass-panel" style={{
            background: 'linear-gradient(135deg, var(--bg-card) 0%, var(--bg-card-hover) 100%)',
            border: '1px solid var(--border-color)',
            padding: '1.25rem',
            borderRadius: 'var(--radius-lg)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.95rem'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                {periodLabel}
              </span>
              <span style={{ fontSize: '0.65rem', padding: '0.2rem 0.5rem', background: 'var(--accent-light)', border: '1px solid var(--accent-glow)', borderRadius: 'var(--radius-sm)', color: 'var(--accent)', fontWeight: 700 }}>
                {recurringExpenses.filter(re => re.isActive).length} subscriptions active
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
              <div>
                <h3 style={{ fontSize: '1.85rem', fontWeight: 900, fontFamily: 'var(--font-title)', color: 'var(--text-primary)', margin: 0 }}>
                  {currency}{Math.round(totalRecAmount).toLocaleString()}
                  <span style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-muted)' }}>{periodSuffix}</span>
                </h3>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', marginTop: '0.75rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.75rem' }}>
                    <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--primary)' }} />
                    <span style={{ color: 'var(--text-secondary)' }}>{household.nameA}:</span>
                    <strong style={{ color: 'var(--text-primary)' }}>{currency}{Math.round(recShareA).toLocaleString()}</strong>
                    <span style={{ color: 'var(--text-muted)' }}>({recSharePctA}%)</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.75rem' }}>
                    <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--accent)' }} />
                    <span style={{ color: 'var(--text-secondary)' }}>{household.nameB}:</span>
                    <strong style={{ color: 'var(--text-primary)' }}>{currency}{Math.round(recShareB).toLocaleString()}</strong>
                    <span style={{ color: 'var(--text-muted)' }}>({recSharePctB}%)</span>
                  </div>
                </div>
              </div>

            </div>



            {/* Timeframe selector toggle */}
            <div style={{
              display: 'flex',
              gap: '0.35rem',
              background: 'var(--bg-opacity-02)',
              padding: '0.2rem',
              borderRadius: 'var(--radius-sm)',
              width: 'fit-content',
              border: '1px solid var(--border-color)',
              marginTop: '0.25rem'
            }}>
              {(['monthly', 'yearly'] as const).map(p => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setRecPeriod(p)}
                  style={{
                    padding: '0.3rem 0.65rem',
                    borderRadius: 'var(--radius-sm)',
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    textTransform: 'capitalize',
                    background: recPeriod === p ? 'var(--accent)' : 'transparent',
                    color: recPeriod === p ? 'var(--bg-card)' : 'var(--text-muted)',
                    border: 'none',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  {p}
                </button>
              ))}
            </div>            
          </div>
        )}

        {/* NEXT DUE & OVERDUE OBLIGATIONS - List all pending for the month */}
        {pendingRecs.length > 0 && (
          <div className="glass-panel animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', padding: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <span style={{ 
                  width: '8px', 
                  height: '8px', 
                  borderRadius: '50%', 
                  background: 'var(--coral)',
                  boxShadow: '0 0 8px var(--coral)'
                }} />
                <h4 style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>
                  Unpaid Obligations
                </h4>
              </div>
              <span
                onClick={() => setShowCalendarModal(true)}
                style={{
                  fontSize: '0.7rem',
                  color: 'var(--accent)',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  cursor: 'pointer',
                  padding: '0.2rem 0.5rem',
                  background: 'var(--accent-light)',
                  border: '1px solid var(--accent-glow)',
                  borderRadius: 'var(--radius-sm)'
                }}
              >
                Calendar 📅
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {[...pendingRecs]
                .sort((a, b) => a.dueDateDay - b.dueDateDay)
                .map((re, index, arr) => {
                  const itemDaysUntil = re.dueDateDay - currentDay;
                  const isOverdue = itemDaysUntil < 0;
                  const isLast = index === arr.length - 1;
                  return (
                    <div
                      key={re.id}
                      onClick={() => setSelectedDetailRec(re)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '0.75rem 0',
                        borderBottom: isLast ? 'none' : '1px solid var(--border-color)',
                        cursor: 'pointer'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flex: 1, minWidth: 0 }}>
                        <div style={{
                          width: '38px',
                          height: '38px',
                          borderRadius: 'var(--radius-md)',
                          background: isOverdue ? 'var(--semantic-negative-bg)' : 'var(--bg-opacity-02)',
                          border: isOverdue ? '1px solid var(--semantic-negative-border)' : '1px solid var(--border-color)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '1.2rem',
                          flexShrink: 0
                        }}>
                          {getCategoryIcon(re.category) || '📅'}
                        </div>

                        <div style={{ minWidth: 0 }}>
                          <p style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0, wordBreak: 'break-word' }}>
                            {re.title}
                          </p>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginTop: '0.2rem', flexWrap: 'wrap' }}>
                            <span style={{
                              fontSize: '0.58rem',
                              fontWeight: 700,
                              padding: '0.1rem 0.4rem',
                              background: isOverdue ? 'var(--semantic-negative-icon)' : 'var(--bg-opacity-02)',
                              color: isOverdue ? 'var(--semantic-negative)' : 'var(--text-primary)',
                              borderRadius: 'var(--radius-sm)'
                            }}>
                              {formatDaysUntil(itemDaysUntil)}
                            </span>
                            <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                              Due on {getFormattedDueDateOnly(re.dueDateDay)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
                        <span style={{ fontSize: '1.05rem', fontWeight: 900, color: isOverdue ? 'var(--semantic-negative)' : 'var(--text-primary)' }}>
                          {currency}{re.amount.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        )}

        {/* ACTIVE OBLIGATIONS - Split into Recurring Bills and Subscriptions */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {activeRecs.length === 0 ? (
            <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', padding: '1.25rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <span style={{ 
                  width: '8px', 
                  height: '8px', 
                  borderRadius: '50%', 
                  background: 'var(--text-muted)' 
                }} />
                <h4 style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>
                  Active Commitments
                </h4>
              </div>
              <div style={{ padding: '1.5rem 0.5rem', textAlign: 'center', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                No active commitments. Click below to add one!
              </div>
            </div>
          ) : (
            <>
              {/* RECURRING BILLS LIST */}
              {activeBills.length > 0 && (
                <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', padding: '1.25rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    <Receipt size={14} style={{ color: 'var(--text-secondary)' }} />
                    <h4 style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>
                      Recurring Bills
                    </h4>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    {activeBills.map((re, index, arr) => {
                      const isLast = index === arr.length - 1;
                      const payerColor = 'var(--text-primary)';
                      const isSplit = re.splitMethod === 'equal' || re.splitMethod === 'income' || (re.splitMethod === 'percentage' && re.splitDetails && re.splitDetails.A !== 100 && re.splitDetails.B !== 100);
                      return (
                        <div
                          key={re.id}
                          onClick={() => setSelectedDetailRec(re)}
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            padding: '0.85rem 0',
                            borderBottom: isLast ? 'none' : '1px solid var(--border-color)',
                            gap: '0.5rem',
                            cursor: 'pointer'
                          }}
                        >
                          {/* Top Row: Date & Billing Info */}
                          <div style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            fontSize: '0.72rem',
                            color: 'var(--text-muted)',
                            borderBottom: '1px dashed var(--border-color)',
                            paddingBottom: '0.35rem',
                            marginBottom: '0.15rem'
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                <Calendar size={11} style={{ color: 'var(--text-muted)' }} />
                                <span style={{ fontWeight: 600 }}>{getFormattedDueDateOnly(re.dueDateDay)}</span>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                <Receipt size={11} style={{ color: 'var(--text-muted)' }} />
                                <span style={{ fontWeight: 600 }}>Bill</span>
                              </div>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                              <RefreshCw size={11} style={{ color: 'var(--text-muted)' }} />
                              <span style={{ textTransform: 'capitalize', fontWeight: 600 }}>
                                {re.frequency.charAt(0).toUpperCase() + re.frequency.slice(1)}
                              </span>
                            </div>
                          </div>

                          {/* Bottom Row: Category Icon, Title, Tags, Amount, Payer */}
                          <div style={{
                            display: 'flex',
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '0.75rem'
                          }}>
                            {/* Left Side: Category and Title details */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, minWidth: 0 }}>
                              {/* Category Circle Icon */}
                              <div style={{
                                width: '36px',
                                height: '36px',
                                borderRadius: '50%',
                                background: 'var(--bg-opacity-02)',
                                border: '1px solid var(--border-color)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: '1.1rem',
                                flexShrink: 0
                              }}>
                                {getCategoryIcon(re.category) || '📅'}
                              </div>

                              {/* Title & Tag Badges Stack */}
                              <div style={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                                <p style={{
                                  fontSize: '0.92rem',
                                  fontWeight: 700,
                                  color: 'var(--text-primary)',
                                  margin: 0,
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  lineHeight: '1.2'
                                }} title={re.title}>
                                  {re.title}
                                </p>

                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                                  {/* Split Type Tag */}
                                  {isSplit && (
                                    <span style={{
                                      fontSize: '0.62rem',
                                      fontWeight: 700,
                                      color: 'var(--accent)',
                                      background: 'rgba(139, 92, 246, 0.06)',
                                      border: '1px solid rgba(139, 92, 246, 0.15)',
                                      padding: '0.1rem 0.4rem',
                                      borderRadius: '4px',
                                      letterSpacing: '0.02em',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.25rem'
                                    }}>
                                      <GitFork size={10} />
                                      {re.splitMethod === 'equal' ? 'Equal' :
                                        re.splitMethod === 'income' ? 'Income-Based' : 'Custom'}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Right Side: Amount, Payer Info */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexShrink: 0 }}>
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', justifyContent: 'center', gap: '0.1rem' }}>
                                <span style={{
                                  fontSize: '1.08rem',
                                  fontWeight: 900,
                                  color: payerColor,
                                  lineHeight: 1.15
                                }}>
                                  {currency}{re.amount.toLocaleString()}
                                </span>
                                <span style={{
                                  fontSize: '0.65rem',
                                  fontWeight: 700,
                                  color: payerColor,
                                  letterSpacing: '0.02em',
                                  lineHeight: 1.1
                                }}>
                                  {re.paidBy === 'A' ? household.nameA : household.nameB} Pays
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ACTIVE SUBSCRIPTIONS LIST */}
              {activeSubs.length > 0 && (
                <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', padding: '1.25rem', marginTop: '1.25rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    <CreditCard size={14} style={{ color: 'var(--text-secondary)' }} />
                    <h4 style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>
                      Subscriptions
                    </h4>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    {activeSubs.map((re, index, arr) => {
                      const isLast = index === arr.length - 1;
                      const payerColor = 'var(--text-primary)';
                      const isSplit = re.splitMethod === 'equal' || re.splitMethod === 'income' || (re.splitMethod === 'percentage' && re.splitDetails && re.splitDetails.A !== 100 && re.splitDetails.B !== 100);
                      return (
                        <div
                          key={re.id}
                          onClick={() => setSelectedDetailRec(re)}
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            padding: '0.85rem 0',
                            borderBottom: isLast ? 'none' : '1px solid var(--border-color)',
                            gap: '0.5rem',
                            cursor: 'pointer'
                          }}
                        >
                          {/* Top Row: Date & Billing Info */}
                          <div style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            fontSize: '0.72rem',
                            color: 'var(--text-muted)',
                            borderBottom: '1px dashed var(--border-color)',
                            paddingBottom: '0.35rem',
                            marginBottom: '0.15rem'
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                <Calendar size={11} style={{ color: 'var(--text-muted)' }} />
                                <span style={{ fontWeight: 600 }}>{getFormattedDueDateOnly(re.dueDateDay)}</span>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                <CreditCard size={11} style={{ color: 'var(--text-muted)' }} />
                                <span style={{ fontWeight: 600 }}>Subscription</span>
                              </div>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                              <RefreshCw size={11} style={{ color: 'var(--text-muted)' }} />
                              <span style={{ textTransform: 'capitalize', fontWeight: 600 }}>
                                {re.frequency.charAt(0).toUpperCase() + re.frequency.slice(1)}
                              </span>
                            </div>
                          </div>

                          {/* Bottom Row: Category Icon, Title, Tags, Amount, Payer */}
                          <div style={{
                            display: 'flex',
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '0.75rem'
                          }}>
                            {/* Left Side: Category and Title details */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, minWidth: 0 }}>
                              {/* Category Circle Icon */}
                              <div style={{
                                width: '36px',
                                height: '36px',
                                borderRadius: '50%',
                                background: 'var(--bg-opacity-02)',
                                border: '1px solid var(--border-color)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: '1.1rem',
                                flexShrink: 0
                              }}>
                                {getCategoryIcon(re.category) || '📅'}
                              </div>

                              {/* Title & Tag Badges Stack */}
                              <div style={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                                <p style={{
                                  fontSize: '0.92rem',
                                  fontWeight: 700,
                                  color: 'var(--text-primary)',
                                  margin: 0,
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  lineHeight: '1.2'
                                }} title={re.title}>
                                  {re.title}
                                </p>

                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                                  {/* Type tag */}

                                  {/* Split Type Tag */}
                                  {isSplit && (
                                    <span style={{
                                      fontSize: '0.62rem',
                                      fontWeight: 700,
                                      color: 'var(--accent)',
                                      background: 'rgba(139, 92, 246, 0.06)',
                                      border: '1px solid rgba(139, 92, 246, 0.15)',
                                      padding: '0.1rem 0.4rem',
                                      borderRadius: '4px',
                                      letterSpacing: '0.02em',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.25rem'
                                    }}>
                                      <GitFork size={10} />
                                      {re.splitMethod === 'equal' ? 'Equal' :
                                        re.splitMethod === 'income' ? 'Income-Based' : 'Custom'}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Right Side: Amount, Payer Info */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexShrink: 0 }}>
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', justifyContent: 'center', gap: '0.1rem' }}>
                                <span style={{
                                  fontSize: '1.08rem',
                                  fontWeight: 900,
                                  color: payerColor,
                                  lineHeight: 1.15
                                }}>
                                  {currency}{re.amount.toLocaleString()}
                                </span>
                                <span style={{
                                  fontSize: '0.65rem',
                                  fontWeight: 700,
                                  color: payerColor,
                                  letterSpacing: '0.02em',
                                  lineHeight: 1.1
                                }}>
                                  {re.paidBy === 'A' ? household.nameA : household.nameB} Pays
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* PAUSED SUBSCRIPTIONS */}
        {recurringExpenses.some(re => !re.isActive) && (
          <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', padding: '1.25rem', marginTop: '1.25rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <span style={{ 
                width: '8px', 
                height: '8px', 
                borderRadius: '50%', 
                background: 'var(--text-muted)' 
              }} />
              <h4 style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>
                Paused Items
              </h4>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {recurringExpenses.filter(re => !re.isActive).map((re, index, arr) => {
                  const isLast = index === arr.length - 1;
                  const isSplit = re.splitMethod === 'equal' || re.splitMethod === 'income' || (re.splitMethod === 'percentage' && re.splitDetails && re.splitDetails.A !== 100 && re.splitDetails.B !== 100);
                  return (
                    <div
                      key={re.id}
                      onClick={() => setSelectedDetailRec(re)}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        padding: '0.85rem 0',
                        borderBottom: isLast ? 'none' : '1px solid var(--border-color)',
                        gap: '0.5rem',
                        cursor: 'pointer'
                      }}
                    >
                      {/* Top Row: Date & Billing Info */}
                      <div style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontSize: '0.72rem',
                        color: 'var(--text-muted)',
                        borderBottom: '1px dashed var(--border-color)',
                        paddingBottom: '0.35rem',
                        marginBottom: '0.15rem'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                          <Calendar size={11} style={{ color: 'var(--text-muted)' }} />
                          <span style={{ fontWeight: 600 }}>{getFormattedDueDateOnly(re.dueDateDay)}</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                          <RefreshCw size={11} style={{ color: 'var(--text-muted)' }} />
                          <span style={{ textTransform: 'capitalize', fontWeight: 600 }}>
                            {re.frequency.charAt(0).toUpperCase() + re.frequency.slice(1)}
                          </span>
                        </div>
                      </div>

                      {/* Bottom Row: Category Icon, Title, Tags, Amount, Payer, Actions */}
                      <div style={{
                        display: 'flex',
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.75rem'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, minWidth: 0 }}>
                          <div style={{
                            width: '36px',
                            height: '36px',
                            borderRadius: '50%',
                            background: 'var(--bg-opacity-02)',
                            border: '1px solid var(--border-color)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '1.1rem',
                            flexShrink: 0
                          }}>
                            {getCategoryIcon(re.category) || '📅'}
                          </div>

                          <div style={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                            <p style={{
                              fontSize: '0.92rem',
                              fontWeight: 700,
                              color: 'var(--text-muted)',
                              margin: 0,
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              lineHeight: '1.2',
                              textDecoration: 'line-through'
                            }} title={re.title}>
                              {re.title}
                            </p>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                              {isSplit && (
                                <span style={{
                                  fontSize: '0.62rem',
                                  fontWeight: 700,
                                  color: 'var(--text-muted)',
                                  background: 'var(--bg-opacity-04)',
                                  border: '1px solid var(--border-color)',
                                  padding: '0.1rem 0.4rem',
                                  borderRadius: '4px',
                                  letterSpacing: '0.02em',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.25rem'
                                }}>
                                  <GitFork size={10} />
                                  {re.splitMethod === 'equal' ? 'Equal' :
                                    re.splitMethod === 'income' ? 'Income-Based' : 'Custom'}
                                </span>
                              )}
                              <span style={{
                                fontSize: '0.62rem',
                                fontWeight: 700,
                                color: 'var(--semantic-negative)',
                                background: 'var(--semantic-negative-bg)',
                                border: '1px solid var(--semantic-negative-border)',
                                padding: '0.1rem 0.4rem',
                                borderRadius: '4px',
                                letterSpacing: '0.02em'
                              }}>
                                Paused
                              </span>
                            </div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexShrink: 0 }}>
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', justifyContent: 'center', gap: '0.1rem' }}>
                            <span style={{
                              fontSize: '1.08rem',
                              fontWeight: 900,
                              color: 'var(--text-muted)',
                              lineHeight: 1.15
                            }}>
                              {currency}{re.amount.toLocaleString()}
                            </span>
                            <span style={{
                              fontSize: '0.65rem',
                              fontWeight: 700,
                              color: 'var(--text-muted)',
                              letterSpacing: '0.02em',
                              lineHeight: 1.1
                            }}>
                              {re.paidBy === 'A' ? household.nameA : household.nameB} Pays
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

          {/* Standalone Dotted Add Trigger at the bottom */}
          <div
            onClick={() => {
              setEditingRecId(null);
              setRecTitle('');
              setRecAmount('');
              setRecDueDateDay('1');
              setRecPaidBy(currentUser);
              setRecSplitMethod('equal');
              setRecFrequency('monthly');
              setShowAddRecForm(true);
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.45rem',
              padding: '0.85rem',
              border: '1px dashed var(--border-color)',
              borderRadius: 'var(--radius-md)',
              cursor: 'pointer',
              color: 'var(--accent)',
              fontSize: '0.85rem',
              fontWeight: 700,
              background: 'rgba(139, 92, 246, 0.02)',
              transition: 'background-color 0.2s ease',
              marginTop: '0.5rem'
            }}
            className="glass-panel-hover"
          >
            <Plus size={16} />
            <span>Add new subscription</span>
          </div>
      </div>
    );
  };

  const renderCreateCategoryScreen = () => {
    const isEditMode = editingCategoryId !== null;
    
    // Detailed Emoji Category definitions (Smiley, Food, Travel, Activities, Objects)
    const EMOJI_CATEGORIES = {
      smileys: ['😀', '😃', '😄', '😁', '😆', '😅', '😂', '🤣', '😊', '😇', '🙂', '🙃', '😉', '😌', '😍', '🥰', '😘', '😗', '😙', '😚', '😋', '😛', '😝', '😜', '🤪', '🤨', '🧐', '🤓', '😎', '🥸', '🥳', '😏', '😒', '😞', '😔', '😟', '😕', '🙁', '☹️', '😣', '😖', '😫', '😩', '🥺', '😢', '😭', '😤', '😠', '😡', '🤬', '🤯', '😳', '🥵', '🥶', '😱', '😈', '👿', '💩', '👻', '👽', '👾', '🤖'],
      food: ['🍏', '🍎', '🍊', '🍋', '🍌', '🍉', '🍇', '🍓', '🫐', '🍒', '🍑', '🥭', '🍍', '🥥', '🥝', '🍅', '🍆', '🥑', '🥦', '🥬', '🥒', '🌶️', '🫑', '🌽', '🥕', '🫒', '🧄', '🧅', '🥔', '🍠', '🥐', '🥯', '🍞', '🥖', '🥨', '🧀', '🥚', '🍳', '🧈', '🥞', '🧇', '🥓', '🥩', '🍗', '🍖', '🌭', '🍔', '🍟', '🍕', '🥪', '🥗', '🍿', '🍱', '🥟', '🍦', '🍧', '🍨', '🍩', '🍪', '🎂', '🍰', '🧁', '🍫', '🍬', '🍭', '🍮', '🍯', '🥛', '☕', '🫖', '🍵', '🍶', '🍾', '🍷', '🍸', '🍹', '🍺', '🍻', '🥂', '🥃', '🥤', '🧋', '🧃', '🧊'],
      travel: ['🚗', '🚕', '🚙', '🚌', '🚎', '🏎️', '🚓', '🚑', '🚒', '🚐', '🛻', '🚚', '🚛', '🚜', '🛵', '🏍️', '🛺', '🚲', '🛴', '🛹', '🗺️', '🧭', '🏔️', '⛰️', '🌋', '🗻', '🏕️', '🏖️', '🏜️', '🏝️', '🏞️', '🏟️', '🏛️', '🏠', '🏡', '🏢', '🏣', '🏤', '🏥', '🏦', '🏨', '🏪', '🏫', '🏬', '🏭', '🏯', '🏰', '💒', '🗼', '🗽', '⛪', '🕌', '🛕', '🕍', '⛩️', '🚂', '🚄', '🚅', '🚆', '🚇', '🚈', '🚉', '🚊', '🚌', '✈️', '🛫', '🛬', '🛸', '🚁', '🛶', '⛵', '🚤', '🛥️', '🛳️', '🚢', '⚓', '⛽', '🚧', '🚨', '🚥', '🚦'],
      activities: ['⚽', '🏀', '🏈', '⚾', '🥎', '🎾', '🏐', '🏉', '🥏', '🎱', '🪀', '🏓', '🏸', '🏒', '🏏', '🥅', '⛳', '🪁', '🏹', '🎣', '🥊', '🥋', '🛹', '🛼', '⛷️', '🏂', '🏋️', '🤼', '🤸', '⛹️', '🤾', '🧗', '🏇', '🏌️', '🏄', '🏊', '🤽', '🚣', '🚴', '🚵', '🏆', '🥇', '🥈', '🥉', '🏅', '🎖️', '🎫', '🎟️', '🎬', '🎨', '🎹', '🥁', '🎷', '🎺', '🎸', '🎻', '🎮', '🎰', '🧩'],
      objects: ['⌚', '📱', '💻', '⌨️', '🖥️', '🖨️', '🖱️', '💿', '📀', '🎥', '📞', '📠', '📺', '📻', '🎙️', '⏱️', '⏰', '🔔', '🔕', '✉️', '📦', '🏷️', '💸', '💵', '🪙', '💰', '💳', '💎', '⚖️', '🧰', '🔧', '🔨', '⚒️', '🛠️', '⚙️', '💈', '🔬', '🔭', '📡', '💉', '💊', '🩹', '🩺', '🔑', '🗝️', '🚪', '🪞', '🛏️', '🛋️', '🪑', '🚽', '🚿', '🛁', '🧹', '🧼', '🧯', '🛒', '💡', '🔦', '🕯️', '🧳', '☂️', '🎈', '🎏', '🎀', '🪄', '🔮']
    };
    const activeCategoryEmojis = EMOJI_CATEGORIES[emojiCategory] || [];
    
    // Determine what to display in the grid
    let gridItems: { iconStr: string; type: 'emoji' }[] = [];

    if (categorySearchQuery.trim()) {
      const q = categorySearchQuery.toLowerCase();
      const seen = new Set<string>();
      const matches: string[] = [];

      // Search curated list tags
      EMOJI_LIST_WITH_TAGS.forEach(item => {
        if (item.char.includes(q) || item.tags.some(t => t.includes(q))) {
          if (!seen.has(item.char)) {
            seen.add(item.char);
            matches.push(item.char);
          }
        }
      });

      // Search other categories
      Object.values(EMOJI_CATEGORIES).flat().forEach(emoji => {
        if (emoji.includes(q)) {
          if (!seen.has(emoji)) {
            seen.add(emoji);
            matches.push(emoji);
          }
        }
      });

      gridItems = matches.map(char => ({ iconStr: char, type: 'emoji' }));
    } else {
      // By default, display the full emoji board of the selected category tab
      gridItems = activeCategoryEmojis.map(char => ({ iconStr: char, type: 'emoji' }));
    }

    const handleSaveCategory = (e: React.FormEvent) => {
      e.preventDefault();
      if (!editName.trim()) {
        alert('Please enter a category name');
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
    };

    // 5 default colors matching screenshot aesthetic (Green, Teal, Light Blue, Blue, Purple)
    const QUICK_COLORS = ['#10b981', '#14b8a6', '#06b6d4', '#3b82f6', '#8b5cf6'];

    return (
      <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', paddingBottom: '2.5rem' }}>
        {/* Header with back navigation */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem' }}>
          <button
            type="button"
            onClick={() => {
              setEditName('');
              setEditIcon('🏠');
              setEditColor('#10b981');
              setEditingCategoryId(null);
              setIsAddingCategory(false);
              setCategorySearchQuery('');
              setShowFullColorGrid(false);
            }}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--text-primary)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '0.25rem',
              borderRadius: '50%'
            }}
          >
            <ArrowLeft size={20} />
          </button>
          <h2 style={{ fontSize: '1.25rem', fontFamily: 'var(--font-title)', fontWeight: 700, margin: 0 }}>
            {isEditMode ? 'Edit Category' : 'Create Category'}
          </h2>
        </div>

        <form onSubmit={handleSaveCategory} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* Icon Preview + Name Input Row */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
            {/* Icon Preview Box */}
            <div
              onClick={() => {
                setCategorySearchQuery('');
                const searchEl = document.getElementById('emoji-search-input');
                if (searchEl) searchEl.focus();
              }}
              style={{
                width: '72px',
                height: '72px',
                borderRadius: '16px',
                background: `${editColor}18`,
                border: `2px solid ${editColor}40`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                transition: 'all 0.25s ease',
                boxShadow: `0 8px 16px -4px ${editColor}15`,
                flexShrink: 0
              }}
              className="hover-scale"
              title="Click to select icon"
            >
              <CategoryIcon icon={editIcon} size={36} color={editColor} />
            </div>

            {/* Flat Text Input for Name */}
            <div style={{ flex: 1, position: 'relative' }}>
              <input
                type="text"
                placeholder="Name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                style={{
                  width: '100%',
                  background: 'none',
                  border: 'none',
                  borderBottom: `2px solid var(--border-color)`,
                  padding: '0.5rem 0',
                  fontSize: '1.5rem',
                  fontFamily: 'var(--font-title)',
                  fontWeight: 700,
                  color: 'var(--text-primary)',
                  borderRadius: 0,
                  outline: 'none',
                  transition: 'border-color 0.25s ease'
                }}
                onFocus={(e) => {
                  e.target.style.borderBottomColor = editColor;
                }}
                onBlur={(e) => {
                  e.target.style.borderBottomColor = 'var(--border-color)';
                }}
                required
              />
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
                  width: '38px',
                  height: '38px',
                  borderRadius: '50%',
                  background: showFullColorGrid ? `${editColor}30` : 'var(--bg-opacity-03)',
                  border: `2px solid ${showFullColorGrid ? editColor : 'var(--bg-opacity-08)'}`,
                  color: showFullColorGrid ? editColor : 'var(--text-secondary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  padding: 0,
                  outline: 'none'
                }}
                title="Custom color palette"
              >
                <Palette size={16} />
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
                      width: '38px',
                      height: '38px',
                      borderRadius: '50%',
                      backgroundColor: color,
                      border: isSelected ? '3px solid white' : '2px solid transparent',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      padding: 0,
                      outline: 'none',
                      boxShadow: isSelected ? `0 0 10px ${color}` : 'none'
                    }}
                  />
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
                  border: '1px solid var(--border-color)', 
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
          <div
            className="glass-panel"
            style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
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
                  border: '1px solid var(--border-color)',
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
                  border: '1px solid var(--border-color)',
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
                  border: '1px solid var(--border-color)'
                }}
              >
                {[
                  { id: 'smileys', char: '😀' },
                  { id: 'food', char: '🍔' },
                  { id: 'travel', char: '🚗' },
                  { id: 'activities', char: '⚽' },
                  { id: 'objects', char: '💡' }
                ].map(cat => {
                  const isActive = emojiCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setEmojiCategory(cat.id as any)}
                      style={{
                        flex: 1,
                        background: isActive ? 'var(--bg-opacity-08)' : 'none',
                        border: 'none',
                        borderRadius: '6px',
                        fontSize: '1.2rem',
                        padding: '0.3rem 0',
                        cursor: 'pointer',
                        outline: 'none',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      {cat.char}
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
                      style={{
                        background: isSelected ? `${editColor}15` : 'var(--bg-opacity-01)',
                        border: isSelected ? `2px solid ${editColor}` : '1.5px solid var(--bg-opacity-04)',
                        borderRadius: 'var(--radius-md)',
                        fontSize: '1.75rem',
                        height: '52px',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        outline: 'none',
                        transition: 'all 0.15s ease',
                        padding: 0,
                        boxShadow: 'var(--shadow-sm)'
                      }}
                      className="hover-scale"
                    >
                      {item.iconStr}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Submit Save Button */}
          <button
            type="submit"
            style={{
              padding: '0.85rem',
              width: '100%',
              borderRadius: 'var(--radius-full)',
              fontWeight: 700,
              fontSize: '1rem',
              background: editColor,
              color: '#fff',
              border: 'none',
              cursor: 'pointer',
              boxShadow: `0 8px 20px -6px ${editColor}`,
              transition: 'all 0.25s ease'
            }}
            className="btn btn-primary"
          >
            {isEditMode ? 'Save Changes' : 'Create Category'}
          </button>

          {isEditMode && (
            <button
              type="button"
              onClick={() => setArchiveWarningCategoryId(editingCategoryId)}
              style={{
                padding: '0.85rem',
                width: '100%',
                borderRadius: 'var(--radius-full)',
                fontWeight: 700,
                fontSize: '1rem',
                background: 'var(--semantic-negative-bg)',
                border: '1px solid var(--semantic-negative-border)',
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
    if (isAddingCategory) {
      return renderCreateCategoryScreen();
    }

    const activeCats = categories.filter(c => !c.isArchived);
    const archivedCats = categories.filter(c => c.isArchived);

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }} className="animate-fade-in">
        {/* Create Category Button Banner */}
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
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.5rem',
            width: '100%',
            padding: '1rem',
            background: 'linear-gradient(135deg, var(--primary) 0%, var(--accent) 100%)',
            border: 'none',
            borderRadius: '20px',
            color: '#fff',
            fontWeight: 700,
            fontSize: '1rem',
            cursor: 'pointer',
            boxShadow: '0 8px 16px -4px var(--accent-glow)',
            transition: 'all 0.25s ease'
          }}
          className="hover-scale"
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
                  border: '1px solid var(--border-color)',
                  borderLeft: `4px solid ${cat.color}`,
                  borderRadius: '16px',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease'
                }}
                className="hover-scale"
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <div style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '10px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: `${cat.color}15`,
                    border: `1px solid ${cat.color}30`,
                    color: cat.color,
                    fontSize: '1.25rem'
                  }}>
                    <CategoryIcon icon={cat.icon} size={20} color={cat.color} />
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
                        border: '1px solid var(--primary-glow)',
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
    const handleSubmitIncomes = (e: React.FormEvent) => {
      e.preventDefault();
      const incA = parseFloat(incomeA) || 0;
      const incB = parseFloat(incomeB) || 0;
      let targetMode = mode;

      if ((incA === 0 || incB === 0) && mode === 'income-based') {
        targetMode = 'fully-shared';
        alert('Since one or both partners configured 0 income, Global Split Mode has been reverted to Fully Shared.');
      }

      updateHousehold({
        nameA: nameA.trim() || 'Partner A',
        nameB: nameB.trim() || 'Partner B',
        incomeA: incA,
        incomeB: incB,
        mode: targetMode,
        currency
      });
      alert('Partner profiles and incomes saved successfully! 💖');
      setActiveSubScreen(null); // return to More Tab
    };

    return (
      <form onSubmit={handleSubmitIncomes} className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem', background: 'var(--bg-card)' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '0.75rem' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Partner A Name</label>
              <input
                type="text"
                value={nameA}
                onChange={(e) => setNameA(e.target.value)}
                className="form-input"
                placeholder="Partner A"
                required
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Monthly Income ({currency})</label>
              <input
                type="number"
                value={incomeA}
                onChange={(e) => setIncomeA(e.target.value)}
                className="form-input"
                placeholder="0"
                required
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '0.75rem' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Partner B Name</label>
              <input
                type="text"
                value={nameB}
                onChange={(e) => setNameB(e.target.value)}
                className="form-input"
                placeholder="Partner B"
                required
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Monthly Income ({currency})</label>
              <input
                type="number"
                value={incomeB}
                onChange={(e) => setIncomeB(e.target.value)}
                className="form-input"
                placeholder="0"
                required
              />
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Global Split Mode</label>
            <select value={mode} onChange={(e) => setMode(e.target.value as any)} className="form-select">
              <option value="fully-shared">Fully Shared (Equal 50/50 splits)</option>
              <option value="income-based" disabled={parseFloat(incomeA) === 0 || parseFloat(incomeB) === 0}>Income-Based (Splits proportional to incomes)</option>
              <option value="shared-only">Shared Only (Shared items split equally, personal items private)</option>
              <option value="fixed-contribution">Fixed Contribution (Custom set ratio)</option>
            </select>
          </div>
        </div>

        <div style={{ padding: '0.75rem', background: 'var(--bg-opacity-02)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
          <span style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--primary)', textTransform: 'uppercase' }}>Mode Guide</span>
          <p style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', lineHeight: '1.4', margin: 0 }}>
            <strong>Fully Shared:</strong> Splits all shared expenses 50/50.<br />
            <strong>Income-Based:</strong> Splits shared expenses based on the income ratio (currently: {nameA || 'Partner A'} {Math.round(parseFloat(incomeA) / (parseFloat(incomeA) + parseFloat(incomeB) || 1) * 100)}% vs {nameB || 'Partner B'} {Math.round(parseFloat(incomeB) / (parseFloat(incomeA) + parseFloat(incomeB) || 1) * 100)}%).
          </p>
        </div>

        <button type="submit" className="btn btn-primary" style={{ padding: '0.65rem', fontWeight: 700, marginTop: '0.25rem' }}>
          Save Profiles & Incomes
        </button>
      </form>
    );
  };

  const renderPartnerLinkScreen = () => {
    const myInviteCode = currentUser === 'A' ? 'US-A-72349' : 'US-B-98152';

    const handleCopyCode = () => {
      navigator.clipboard.writeText(myInviteCode);
      alert('Invite code copied to clipboard! Share it with your partner. 💖');
    };

    const handleConnect = (e: React.FormEvent) => {
      e.preventDefault();
      if (!partnerCodeInput.trim()) return;
      const success = connectPartnerWithCode(partnerCodeInput);
      if (success) {
        alert('Partner connected successfully! 🎉');
        setPartnerCodeInput('');
      } else {
        alert('Invalid partner code. Code must start with "US-" (e.g. US-A-72349).');
      }
    };

    const handleUnlink = () => {
      if (window.confirm('Are you sure you want to disconnect from your partner? This will unlink your shared timeline and budgets.')) {
        setPartnerInvited(false);
        alert('Partner disconnected.');
      }
    };

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {partnerInvited ? (
          <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', background: 'var(--bg-card)', border: '1px solid var(--primary)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontSize: '1.5rem' }}>💖</span>
              <div>
                <h4 style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--primary)' }}>Linked with Partner</h4>
                <p style={{ fontSize: '0.68rem', color: 'var(--text-muted)', margin: 0 }}>Timeline, budget, and ledger are fully synced in real-time.</p>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleUnlink}
              style={{ color: 'var(--coral)', borderColor: 'var(--semantic-negative-border)', background: 'var(--semantic-negative-bg)', padding: '0.5rem', fontSize: '0.75rem', alignSelf: 'flex-start' }}
            >
              Disconnect Partner
            </button>
          </div>
        ) : (
          <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', background: 'var(--bg-card)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontSize: '1.5rem' }}>🔌</span>
              <div>
                <h4 style={{ fontSize: '0.85rem', fontWeight: 700 }}>Not Connected</h4>
                <p style={{ fontSize: '0.68rem', color: 'var(--text-muted)', margin: 0 }}>Timeline, budget, and ledger are stored locally.</p>
              </div>
            </div>
          </div>
        )}

        <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          <span className="form-label" style={{ fontSize: '0.7rem' }}>Your Invite Code</span>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <div style={{
              flex: 1,
              background: 'rgba(255,255,255,0.02)',
              border: '1px solid var(--border-color)',
              borderRadius: 'var(--radius-sm)',
              padding: '0.6rem 0.85rem',
              fontFamily: 'monospace',
              fontSize: '0.9rem',
              fontWeight: 700,
              color: 'var(--accent)',
              textAlign: 'center'
            }}>
              {myInviteCode}
            </div>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleCopyCode}
              style={{ padding: '0.6rem 1rem', fontSize: '0.75rem' }}
            >
              Copy
            </button>
          </div>
          <p style={{ fontSize: '0.65rem', color: 'var(--text-muted)', margin: 0 }}>
            Share this code with your partner. They can enter it below to connect.
          </p>
        </div>

        {!partnerInvited && (
          <form onSubmit={handleConnect} className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            <span className="form-label" style={{ fontSize: '0.7rem' }}>Enter Partner's Invite Code</span>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <input
                type="text"
                placeholder="e.g. US-A-72349"
                value={partnerCodeInput}
                onChange={(e) => setPartnerCodeInput(e.target.value)}
                className="form-input"
                style={{ flex: 1, padding: '0.5rem', fontSize: '0.85rem', textTransform: 'uppercase' }}
                required
              />
              <button
                type="submit"
                className="btn btn-primary"
                style={{ padding: '0.5rem 1rem', fontSize: '0.75rem', fontWeight: 700 }}
              >
                Connect
              </button>
            </div>
          </form>
        )}
      </div>
    );
  };


  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    updateHousehold({
      nameA: household.nameA,
      nameB: household.nameB,
      incomeA: household.incomeA,
      incomeB: household.incomeB,
      mode: household.mode,
      currency
    });
    localStorage.setItem('us_finance_date_format', dateFormat);
    setShowSettings(false);
  };



  const handleReset = () => {
    if (window.confirm('This will restore all default transactions and settings. Continue?')) {
      resetData();
      setNameA(household.nameA);
      setNameB(household.nameB);
      setIncomeA(household.incomeA.toString());
      setIncomeB(household.incomeB.toString());
      setMode(household.mode);
      setCurrency(household.currency);
      setAccentColor('#c8843c');
      setDateFormat('MM/DD/YYYY');
      setShowSettings(false);
      setActiveTab('dashboard');
      setActiveSubScreen(null);
    }
  };

  const triggerAddExpense = () => {
    setEditExpenseId(undefined);
    setShowExpenseForm(true);
  };

  const triggerEditExpense = (id: string) => {
    setEditExpenseId(id);
    setShowExpenseForm(true);
  };

  return (
    <div className="mobile-shell">
      <ConfettiCelebration active={triggerCelebration} onComplete={() => setTriggerCelebration(false)} />
      {/* FLOATING HEADER SECTION (collapsible on scroll) */}
      <div 
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 'calc(env(safe-area-inset-top, 0px) + 50px)',
          padding: 'calc(env(safe-area-inset-top, 0px) + 0.5rem) 1.25rem 0.5rem 1.25rem',
          borderBottom: '1px solid var(--border-color)',
          background: 'var(--bg-nav)',
          backdropFilter: 'blur(10px)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          zIndex: 95,
          opacity: scrollTop > 25 ? 1 : 0,
          transform: scrollTop > 25 ? 'translateY(0)' : 'translateY(-10px)',
          pointerEvents: scrollTop > 25 ? 'auto' : 'none',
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
        <span style={{ fontSize: '0.92rem', fontWeight: 700, fontFamily: 'var(--font-title)', color: 'var(--text-primary)' }}>
          {getActiveTitle()}
        </span>

        {/* Right Action Button */}
        {renderFloatingHeaderAction() ? (
          renderFloatingHeaderAction()
        ) : (
          <div style={{ width: '32px' }} />
        )}
      </div>

      {/* MAIN SCROLLABLE CONTENT */}
      <div className="scroll-content" onScroll={handleScroll}>
        {showExpenseForm ? (
          <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <ExpenseForm
              expenseId={editExpenseId}
              prefilledData={prefilledExpenseData}
              onClose={() => {
                setShowExpenseForm(false);
                setPrefilledExpenseData(undefined);
              }}
            />
          </div>
        ) : showAddRecForm ? (
          /* DEDICATED SUBSCRIPTION SETUP FORM (full screen layout) */
          (() => {
            const selectedRecCategoryObj = categories.find(c => c.id === recCategory);
            return (
              <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                {/* Back Arrow Header */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <button
                      type="button"
                      onClick={handleCancelEditRecurring}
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
                    <h2 style={{ fontSize: '1.25rem', fontFamily: 'var(--font-title)', fontWeight: 700, margin: 0 }}>
                      {editingRecId ? 'Configure Recurring' : 'New Recurring'}
                    </h2>
                  </div>
                </div>

                <form onSubmit={handleSaveRecurring} className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                  
                  {/* Hero Area: Category Icon & Amount */}
                  <div style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '1rem', 
                    padding: '0.75rem 1rem', 
                    background: 'var(--bg-opacity-02)', 
                    border: '1px solid var(--border-color)', 
                    borderRadius: 'var(--radius-lg)' 
                  }}>
                    <div style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: '56px',
                      height: '56px',
                      borderRadius: 'var(--radius-md)',
                      background: 'var(--bg-opacity-03)',
                      border: '1px solid var(--border-color)',
                      fontSize: '1.75rem',
                      flexShrink: 0
                    }}>
                      {selectedRecCategoryObj?.icon || '❓'}
                    </div>
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                      <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Recurring Amount ({currency})</span>
                      <input 
                        type="number" 
                        placeholder="0.00" 
                        value={recAmount}
                        onChange={(e) => setRecAmount(e.target.value)}
                        className="form-input"
                        style={{ 
                          fontSize: '1.75rem', 
                          fontWeight: '800', 
                          padding: '0.15rem 0', 
                          color: 'var(--primary)',
                          borderBottom: '2px solid var(--border-color)',
                          borderRadius: 0,
                          background: 'none',
                          width: '100%',
                          margin: 0
                        }}
                        required
                        autoFocus
                      />
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>
                        Category: <strong>{selectedRecCategoryObj?.name || 'Unassigned'}</strong>
                      </span>
                    </div>
                  </div>

                  {/* Title */}
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.62rem' }}>Title</label>
                    <input
                      type="text"
                      placeholder="e.g. Spotify, Netflix, WiFi"
                      value={recTitle}
                      onChange={(e) => setRecTitle(e.target.value)}
                      className="form-input"
                      style={{ padding: '0.45rem', fontSize: '0.82rem' }}
                      required
                    />
                  </div>

                  {/* Category Chip Slider */}
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.62rem' }}>Select Category</label>
                    <div style={{ display: 'flex', gap: '0.35rem', overflowX: 'auto', paddingBottom: '0.35rem', WebkitOverflowScrolling: 'touch', scrollbarWidth: 'none' }}>
                      {categories.filter(c => !c.isArchived || c.id === recCategory).map(cat => {
                        const isSelected = recCategory === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setRecCategory(cat.id)}
                            style={{
                              flexShrink: 0,
                              padding: '0.3rem 0.6rem',
                              borderRadius: 'var(--radius-full)',
                              border: isSelected ? '1.5px solid var(--primary)' : '1px solid var(--border-color)',
                              background: isSelected ? 'var(--primary-light)' : 'var(--bg-opacity-02)',
                              color: isSelected ? 'var(--primary)' : 'var(--text-secondary)',
                              fontSize: '0.7rem',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.2rem',
                              transition: 'all 0.2s ease'
                            }}
                          >
                            <span>{cat.icon}</span>
                            <span>{cat.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Frequency & Type side-by-side Row */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label" style={{ fontSize: '0.62rem' }}>Frequency</label>
                      <select
                        value={recFrequency}
                        onChange={(e) => setRecFrequency(e.target.value as any)}
                        className="form-select"
                        style={{ padding: '0.42rem', fontSize: '0.8rem' }}
                      >
                        <option value="daily">Daily</option>
                        <option value="weekly">Weekly</option>
                        <option value="biweekly">Biweekly</option>
                        <option value="monthly">Monthly</option>
                        <option value="quarterly">Quarterly</option>
                        <option value="yearly">Yearly</option>
                      </select>
                    </div>

                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label" style={{ fontSize: '0.62rem' }}>Type</label>
                      <select
                        value={recType}
                        onChange={(e) => setRecType(e.target.value as any)}
                        className="form-select"
                        style={{ padding: '0.42rem', fontSize: '0.8rem' }}
                      >
                        <option value="Subscription">Subscription</option>
                        <option value="Recurring">Recurring Bill</option>
                      </select>
                    </div>
                  </div>

                  {/* Due Date & Paid By side-by-side Row */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.1fr', gap: '0.75rem' }}>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label" style={{ fontSize: '0.62rem' }}>Due Date Day (1-31)</label>
                      <input
                        type="number"
                        min="1"
                        max="31"
                        value={recDueDateDay}
                        onChange={(e) => setRecDueDateDay(e.target.value)}
                        className="form-input"
                        style={{ padding: '0.42rem', fontSize: '0.8rem' }}
                        required
                      />
                    </div>

                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label" style={{ fontSize: '0.62rem' }}>Paid By</label>
                      <select
                        value={recPaidBy}
                        onChange={(e) => setRecPaidBy(e.target.value as 'A' | 'B')}
                        className="form-select"
                        style={{ padding: '0.42rem', fontSize: '0.8rem' }}
                      >
                        <option value="A">{household.nameA}</option>
                        <option value="B">{household.nameB}</option>
                      </select>
                    </div>
                  </div>

                  {/* Split Method */}
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.62rem' }}>Split Method</label>
                    <select
                      value={recSplitMethod}
                      onChange={(e) => setRecSplitMethod(e.target.value as any)}
                      className="form-select"
                      style={{ padding: '0.42rem', fontSize: '0.8rem' }}
                    >
                      <option value="equal">Equal 50/50</option>
                      <option value="income" disabled={household.incomeA === 0 || household.incomeB === 0}>Income Share</option>
                      <option value="percentage">No Split (100% Payer)</option>
                    </select>
                  </div>

                  <button
                    type="submit"
                    className="btn btn-primary"
                    style={{ padding: '0.5rem', fontSize: '0.8rem', borderRadius: 'var(--radius-full)', fontWeight: 700, marginTop: '0.4rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem' }}
                  >
                    <Check size={14} />
                    <span>{editingRecId ? 'Save Changes' : 'Save Recurring'}</span>
                  </button>
                </form>
              </div>
            );
          })()
        ) : showSettings ? (
          /* SETTINGS PANEL (full screen layout) */
          <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ fontSize: '1.25rem', fontFamily: 'var(--font-title)', fontWeight: 700 }}>Settings</h3>
              <button
                className="btn btn-secondary"
                onClick={() => setShowSettings(false)}
                style={{ padding: '0.35rem 0.75rem', fontSize: '0.75rem' }}
              >
                Close
              </button>
            </div>

            <form onSubmit={handleSaveSettings} className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
              <h4 style={{ fontSize: '0.85rem', color: 'var(--accent)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.4rem', marginBottom: '0.2rem' }}>
                Theme & Style Settings
              </h4>

              {/* SECTION: THEME */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <h5 style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Theme</h5>
                
                {/* Accent Color Selection */}
                <div className="form-group" style={{ marginBottom: '0.25rem' }}>
                  <label className="form-label" style={{ fontSize: '0.75rem' }}>Accent Color</label>
                  <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', marginTop: '0.25rem', alignItems: 'center' }}>
                    {[
                      { name: 'Warm Amber', color: '#c8843c' },
                      { name: 'Olive Ink', color: '#6b7c5a' },
                      { name: 'Terracotta', color: '#b96a59' },
                      { name: 'Deep Teal', color: '#497b80' },
                      { name: 'Rose Ink', color: '#b2748a' },
                      { name: 'Ochre Ink', color: '#d39e3f' },
                      { name: 'Navy Blue', color: '#3f5a8c' },
                      { name: 'Plum Ink', color: '#7c5375' },
                      { name: 'Slate Charcoal', color: '#4a433d' }
                    ].map(swatch => {
                      const isSelected = accentColor === swatch.color;
                      return (
                        <button
                          key={swatch.name}
                          type="button"
                          onClick={() => setAccentColor(swatch.color)}
                          style={{
                            width: '28px',
                            height: '28px',
                            borderRadius: '50%',
                            backgroundColor: swatch.color,
                            border: isSelected ? '2px solid var(--text-primary)' : '1px solid var(--border-color)',
                            boxShadow: isSelected ? '0 0 10px var(--accent-border), 0 4px 6px rgba(0,0,0,0.15)' : '0 2px 4px rgba(0,0,0,0.1)',
                            cursor: 'pointer',
                            transition: 'all 0.2s ease',
                            transform: isSelected ? 'scale(1.15)' : 'scale(1)'
                          }}
                          title={swatch.name}
                        />
                      );
                    })}

                    {/* Custom Color Input styled like a pipette/color picker button */}
                    <div style={{ position: 'relative', width: '28px', height: '28px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <input
                        type="color"
                        value={accentColor}
                        onChange={(e) => setAccentColor(e.target.value)}
                        style={{
                          opacity: 0,
                          position: 'absolute',
                          width: '100%',
                          height: '100%',
                          cursor: 'pointer',
                          zIndex: 2
                        }}
                        title="Pick Custom Color"
                      />
                      <div style={{
                        width: '28px',
                        height: '28px',
                        borderRadius: '50%',
                        background: 'linear-gradient(135deg, red, orange, yellow, green, blue, purple)',
                        border: ![
                          '#c8843c', '#6b7c5a', '#b96a59', '#497b80', '#b2748a',
                          '#d39e3f', '#3f5a8c', '#7c5375', '#4a433d'
                        ].includes(accentColor) ? '2px solid var(--text-primary)' : '1px solid var(--border-color)',
                        boxShadow: ![
                          '#c8843c', '#6b7c5a', '#b96a59', '#497b80', '#b2748a',
                          '#d39e3f', '#3f5a8c', '#7c5375', '#4a433d'
                        ].includes(accentColor) ? '0 0 10px var(--accent-border), 0 4px 6px rgba(0,0,0,0.15)' : '0 2px 4px rgba(0,0,0,0.1)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'white',
                        fontSize: '0.7rem',
                        fontWeight: 'bold',
                        transition: 'all 0.2s ease',
                        transform: ![
                          '#c8843c', '#6b7c5a', '#b96a59', '#497b80', '#b2748a',
                          '#d39e3f', '#3f5a8c', '#7c5375', '#4a433d'
                        ].includes(accentColor) ? 'scale(1.15)' : 'scale(1)'
                      }}>
                        ✒️
                      </div>
                    </div>
                  </div>
                </div>

                {/* Material You Toggle */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.2rem 0' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                    <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>Material You</span>
                    <span style={{ fontSize: '0.62rem', color: 'var(--text-secondary)' }}>Use a colorful expressive interface</span>
                  </div>
                  <label className="switch-wrapper" style={{ position: 'relative', display: 'inline-block', width: '42px', height: '24px' }}>
                    <input
                      type="checkbox"
                      checked={materialYou}
                      onChange={(e) => setMaterialYou(e.target.checked)}
                      style={{ opacity: 0, width: 0, height: 0 }}
                    />
                    <span style={{
                      position: 'absolute',
                      cursor: 'pointer',
                      top: 0, left: 0, right: 0, bottom: 0,
                      backgroundColor: materialYou ? 'var(--accent)' : 'var(--bg-opacity-08)',
                      transition: '0.2s',
                      borderRadius: '34px',
                      border: '1px solid var(--border-color)'
                    }}>
                      <span style={{
                        position: 'absolute',
                        content: '""',
                        height: '18px', width: '18px',
                        left: materialYou ? '20px' : '3px',
                        bottom: '2px',
                        backgroundColor: materialYou ? 'var(--bg-card)' : '#94a3b8',
                        transition: '0.2s',
                        borderRadius: '50%'
                      }} />
                    </span>
                  </label>
                </div>

                {/* Theme Mode Selection */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.2rem 0' }}>
                  <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>Theme Mode</span>
                  <select
                    value={themeMode}
                    onChange={(e) => setThemeMode(e.target.value as any)}
                    className="form-select"
                    style={{ width: '110px', padding: '0.4rem 0.6rem', fontSize: '0.75rem', borderRadius: 'var(--radius-sm)' }}
                  >
                    <option value="system">System</option>
                    <option value="light">Light</option>
                    <option value="dark">Dark</option>
                  </select>
                </div>
              </div>

              <hr style={{ border: 'none', borderTop: '1px solid var(--border-color)', margin: '0.1rem 0' }} />

              {/* SECTION: STYLE */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <h5 style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Style</h5>
                
                {/* Net Total Style Selector */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.2rem 0' }}>
                  <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>Net Total Style</span>
                  <div className="segment-tabs" style={{ width: '160px', padding: '0.15rem' }}>
                    <button
                      type="button"
                      className={`segment-tab ${netTotalStyle === 'colorful' ? 'active' : ''}`}
                      onClick={() => setNetTotalStyle('colorful')}
                      style={{ padding: '0.35rem', fontSize: '0.7rem' }}
                    >
                      Colorful
                    </button>
                    <button
                      type="button"
                      className={`segment-tab ${netTotalStyle === 'simple' ? 'active' : ''}`}
                      onClick={() => setNetTotalStyle('simple')}
                      style={{ padding: '0.35rem', fontSize: '0.7rem' }}
                    >
                      Simple
                    </button>
                  </div>
                </div>

                {/* Progress Bar Style Selector */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.2rem 0' }}>
                  <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>Progress Bar Style</span>
                  <div className="segment-tabs" style={{ width: '160px', padding: '0.15rem' }}>
                    <button
                      type="button"
                      className={`segment-tab ${progressBarStyle === 'detailed' ? 'active' : ''}`}
                      onClick={() => setProgressBarStyle('detailed')}
                      style={{ padding: '0.35rem', fontSize: '0.7rem' }}
                    >
                      Detailed
                    </button>
                    <button
                      type="button"
                      className={`segment-tab ${progressBarStyle === 'simple' ? 'active' : ''}`}
                      onClick={() => setProgressBarStyle('simple')}
                      style={{ padding: '0.35rem', fontSize: '0.7rem' }}
                    >
                      Simple
                    </button>
                  </div>
                </div>

                {/* Border Radius Style Selector */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.2rem 0' }}>
                  <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>Border Corners</span>
                  <select
                    value={borderRadiusStyle}
                    onChange={(e) => setBorderRadiusStyle(e.target.value as any)}
                    className="form-select"
                    style={{ width: '110px', padding: '0.4rem 0.6rem', fontSize: '0.75rem', borderRadius: 'var(--radius-sm)' }}
                  >
                    <option value="default">Default</option>
                    <option value="sharp">Sharp</option>
                    <option value="round">Round</option>
                    <option value="playful">Playful</option>
                  </select>
                </div>

                {/* Border Weight Style Selector */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.2rem 0' }}>
                  <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>Border Thickness</span>
                  <select
                    value={borderWeightStyle}
                    onChange={(e) => setBorderWeightStyle(e.target.value as any)}
                    className="form-select"
                    style={{ width: '110px', padding: '0.4rem 0.6rem', fontSize: '0.75rem', borderRadius: 'var(--radius-sm)' }}
                  >
                    <option value="thin">Thin (1px)</option>
                    <option value="default">Default (1.5px)</option>
                    <option value="medium">Medium (2.2px)</option>
                    <option value="thick">Thick (3.2px)</option>
                  </select>
                </div>
              </div>

              <hr style={{ border: 'none', borderTop: '1px solid var(--border-color)', margin: '0.1rem 0' }} />

              {/* SECTION: ANIMATIONS */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <h5 style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Animations</h5>
                
                {/* Animations Mode Selection */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.2rem 0' }}>
                  <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>Animations & Motion</span>
                  <select
                    value={animationsMode}
                    onChange={(e) => setAnimationsMode(e.target.value as any)}
                    className="form-select"
                    style={{ width: '110px', padding: '0.4rem 0.6rem', fontSize: '0.75rem', borderRadius: 'var(--radius-sm)' }}
                  >
                    <option value="all">All</option>
                    <option value="none">None</option>
                  </select>
                </div>
              </div>

              <hr style={{ border: 'none', borderTop: '1px solid var(--border-color)', margin: '0.1rem 0' }} />

              {/* OTHER SYSTEM PREFERENCES */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <h5 style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Preferences</h5>
                
                {/* Currency Selector */}
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.75rem' }}>Currency Symbol</label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="form-select"
                    style={{ padding: '0.55rem', borderRadius: 'var(--radius-sm)' }}
                  >
                    <option value="₹">₹ (INR)</option>
                    <option value="$">$ (USD)</option>
                    <option value="€">€ (EUR)</option>
                    <option value="£">£ (GBP)</option>
                    <option value="¥">¥ (JPY)</option>
                  </select>
                </div>

                {/* Date Format Selector */}
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.75rem' }}>Date Format</label>
                  <select
                    value={dateFormat}
                    onChange={(e) => setDateFormat(e.target.value)}
                    className="form-select"
                    style={{ padding: '0.55rem', borderRadius: 'var(--radius-sm)' }}
                  >
                    <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                    <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                    <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                style={{ padding: '0.65rem', marginTop: '0.5rem', fontWeight: 700 }}
              >
                Save Preferences
              </button>
            </form>



            {/* View Reports & Analytics Trigger */}
            <div className="glass-panel" style={{
              background: 'linear-gradient(135deg, var(--accent-light) 0%, var(--bg-card) 100%)',
              border: '1px solid var(--border-color)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.65rem'
            }}>
              <h4 style={{ fontSize: '0.8rem', color: 'var(--accent)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <LineChart size={14} style={{ color: 'var(--accent)' }} /> Analytics & Reports
              </h4>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: '1.4' }}>
                View detailed shared spending category breakdowns, monthly outflows, savings rates, and financial equity scores.
              </p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setShowReportsSheet(true)}
                style={{
                  background: 'var(--accent)',
                  boxShadow: '0 4px 12px rgba(139, 92, 246, 0.2)',
                  color: 'white',
                  fontWeight: 700,
                  fontSize: '0.8rem',
                  padding: '0.6rem',
                  borderRadius: 'var(--radius-full)'
                }}
              >
                Open Analytics Panel
              </button>
            </div>

            {/* Reset App Data */}
            <button
              type="button"
              className="btn btn-danger btn-secondary"
              onClick={handleReset}
              style={{ padding: '0.65rem', color: 'var(--coral)', background: 'var(--semantic-negative-bg)', border: '1px solid var(--semantic-negative-border)' }}
            >
              <RotateCcw size={14} />
              <span>Reset Data to Defaults</span>
            </button>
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
                netTotalStyle={netTotalStyle}
                progressBarStyle={progressBarStyle}
                onAddRecurring={() => setShowAddRecForm(true)}
              />
            )}
            {activeTab === 'ledger' && (
              <Ledger onEditExpense={triggerEditExpense} onLogUpcomingPrefilled={triggerPrefilledExpense} />
            )}

            {activeTab === 'subscriptions' && (
              <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                    <h2 style={{ fontSize: '1.25rem', fontFamily: 'var(--font-title)', fontWeight: 700, margin: 0 }}>Recurring</h2>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingRecId(null);
                        setRecTitle('');
                        setRecAmount('');
                        setRecDueDateDay('1');
                        setRecPaidBy(currentUser);
                        setRecSplitMethod('equal');
                        setRecFrequency('monthly');
                        setShowAddRecForm(true);
                      }}
                      style={{
                        background: 'var(--primary-badge-bg)',
                        border: '1px solid var(--accent-border)',
                        color: 'var(--primary)',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        padding: '0.3rem 0.65rem',
                        borderRadius: 'var(--radius-sm)',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        transition: 'all 0.2s ease'
                      }}
                    >
                      <Plus size={13} />
                      <span>Add</span>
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
                      Track and split recurring household bills, streaming subscriptions, utilities, and rent. Setup payment dates, amount, split method, and mark them paid each cycle.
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
                      Create custom categories for your couple expenses. Assign distinct colors and icons to categorize your cashflow accurately. You can archive categories that you no longer need.
                    </p>
                  </div>
                )}
                {renderCategoriesScreen()}
              </div>
            )}
            {activeTab === 'budgets' && (
              <Budgets 
                isAdding={isAddingBudget} 
                setIsAdding={setIsAddingBudget} 
                progressBarStyle={progressBarStyle}
              />
            )}
            {activeTab === 'savings' && (
              <Savings 
                onGoalClick={(goalId) => setSelectedSavingsGoalId(goalId)} 
                isAddingGoal={isAddingSavingsGoal}
                setIsAddingGoal={setIsAddingSavingsGoal}
                progressBarStyle={progressBarStyle}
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
                onSelectBucket={setSelectedDetailBucketId} 
                isAdding={isAddingBucket}
                setIsAdding={setIsAddingBucket}
              />
            )}
            {activeTab === 'more' && (
              <>
                {activeSubScreen === null ? (
                  <MoreTab
                    pinnedTabs={pinnedTabs}
                    onUpdatePinnedTabs={setPinnedTabs}
                    onNavigateSubScreen={handleNavigateToScreen}
                    onOpenSettings={() => setShowSettings(true)}
                    onOpenReports={() => setShowReportsSheet(true)}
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
                        netTotalStyle={netTotalStyle}
                        progressBarStyle={progressBarStyle}
                        onAddRecurring={() => setShowAddRecForm(true)}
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
                              <h2 style={{ fontSize: '1.25rem', fontFamily: 'var(--font-title)', fontWeight: 700, margin: 0 }}>Recurring</h2>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingRecId(null);
                                setRecTitle('');
                                setRecAmount('');
                                setRecDueDateDay('1');
                                setRecPaidBy(currentUser);
                                setRecSplitMethod('equal');
                                setRecFrequency('monthly');
                                setShowAddRecForm(true);
                              }}
                              style={{
                                background: 'rgba(16, 185, 129, 0.12)',
                                border: '1px solid rgba(16, 185, 129, 0.25)',
                                color: 'var(--primary)',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.35rem',
                                padding: '0.3rem 0.65rem',
                                borderRadius: 'var(--radius-sm)',
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                transition: 'all 0.2s ease'
                              }}
                            >
                              <Plus size={13} />
                              <span>Add</span>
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
                              Track and split recurring household bills, streaming subscriptions, utilities, and rent. Setup payment dates, amount, split method, and mark them paid each cycle.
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
                        {!isAddingCategory && (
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
                              <h2 style={{ fontSize: '1.25rem', fontFamily: 'var(--font-title)', fontWeight: 700, margin: 0 }}>Categories</h2>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginLeft: '2.5rem' }}>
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
                        )}
                        {!isAddingCategory && showCategoriesInfo && (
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
                              Create custom categories for your couple expenses. Assign distinct colors and icons to categorize your cashflow accurately. You can archive categories that you no longer need.
                            </p>
                          </div>
                        )}
                        {renderCategoriesScreen()}
                      </div>
                    )}
                    {activeSubScreen === 'budgets' && (
                      <Budgets 
                        isAdding={isAddingBudget} 
                        setIsAdding={setIsAddingBudget} 
                        onBack={() => setActiveSubScreen(null)}
                        progressBarStyle={progressBarStyle}
                      />
                    )}
                    {activeSubScreen === 'savings' && (
                      <Savings 
                        onGoalClick={(goalId) => setSelectedSavingsGoalId(goalId)} 
                        isAddingGoal={isAddingSavingsGoal}
                        setIsAddingGoal={setIsAddingSavingsGoal}
                        onBack={() => setActiveSubScreen(null)}
                        progressBarStyle={progressBarStyle}
                      />
                    )}
                    {activeSubScreen === 'timeline' && (
                      <Timeline 
                        onBack={() => setActiveSubScreen(null)} 
                        isAdding={isAddingMilestone}
                        setIsAdding={setIsAddingMilestone}
                      />
                    )}
                    {activeSubScreen === 'buckets' && (
                      <BucketsTab 
                        onSelectBucket={setSelectedDetailBucketId} 
                        isAdding={isAddingBucket}
                        setIsAdding={setIsAddingBucket}
                        onBack={() => setActiveSubScreen(null)}
                      />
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
                            <h2 style={{ fontSize: '1.25rem', fontFamily: 'var(--font-title)', fontWeight: 700, margin: 0 }}>Partner Incomes</h2>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginLeft: '2.5rem' }}>
                            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0 }}>Profiles, incomes, and money sharing modes</p>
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
                          </div>
                        </div>
                        {showIncomesInfo && (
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
                              Define your individual monthly incomes to calculate fair, proportional share allocations. Pick split strategies such as equal 50/50 division or income-weighted split contribution models.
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
                              Link your app database with your partner to sync your expenses, budgets, savings, and milestones in real-time. Share your invite code or enter your partner's code to connect.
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
      </div>

      {/* FLOATING ACTION BUTTON */}
      {!showSettings && !showExpenseForm && !showAddRecForm && !isAddingBudget && !isAddingSavingsGoal && !isAddingBucket && !isAddingCategory && !isAddingMilestone && !showReportsSheet && !showDashboardCustomizer && ['dashboard', 'ledger', 'subscriptions', 'savings', 'budgets', 'buckets', 'timeline', 'categories'].includes(activeSubScreen || activeTab) && (
        <div className="fab-container">
          <button
            onClick={() => {
              const currentScreen = activeSubScreen || activeTab;
              if (currentScreen === 'dashboard' || currentScreen === 'ledger') {
                triggerAddExpense();
              } else if (currentScreen === 'subscriptions') {
                setEditingRecId(null);
                setRecTitle('');
                setRecAmount('');
                setRecDueDateDay('1');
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
              }
            }}
            title={
              (activeSubScreen || activeTab) === 'subscriptions' ? 'Add Recurring Bill' :
              (activeSubScreen || activeTab) === 'savings' ? 'Add Savings Goal' :
              (activeSubScreen || activeTab) === 'budgets' ? 'Add Budget' :
              (activeSubScreen || activeTab) === 'buckets' ? 'Add Bucket' :
              (activeSubScreen || activeTab) === 'timeline' ? 'Add Milestone Event' :
              (activeSubScreen || activeTab) === 'categories' ? 'Add Category' : 'Add Expense'
            }
            className="btn btn-primary btn-icon animate-fade-in"
            style={{ border: 'none' }}
          >
            <Plus size={24} style={{ color: '#0c0d12' }} />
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
            <Reports />
          </div>
        )}
      </div>

      {/* CASHEW SLIDING BOTTOM SHEET FOR BUCKET DETAILS */}
      <BucketDetailSheet
        bucketId={selectedDetailBucketId}
        onClose={() => setSelectedDetailBucketId(null)}
      />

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
          borderTop: '1px solid var(--border-color)',
          borderRadius: 'var(--radius-lg) var(--radius-lg) 0 0'
        }}
      >
        <div className="bottom-sheet-grab" />
        
        {selectedGoal && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <h3 style={{ fontSize: '1.15rem', fontFamily: 'var(--font-title)', fontWeight: 700, color: 'var(--text-primary)' }}>{selectedGoal.name}</h3>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>{selectedGoal.description}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedSavingsGoalId(null);
                  setIsGoalDetailContributing(false);
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                  padding: '0.3rem'
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Target and Saved Amounts Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', background: 'var(--bg-opacity-02)', padding: '0.85rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)' }}>
              <div>
                <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, display: 'block' }}>Saved So Far</span>
                <span style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--primary)' }}>
                  {cSign}{selectedGoal.currentAmount.toLocaleString()}
                </span>
              </div>
              <div>
                <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, display: 'block' }}>Target Goal</span>
                <span style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  {cSign}{selectedGoal.targetAmount.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Progress Bar (Visual) */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', fontWeight: 700 }}>
                <span style={{ color: 'var(--text-secondary)' }}>Overall Progress</span>
                <span style={{ color: 'var(--primary)' }}>{Math.round(selectedGoalPercent)}%</span>
              </div>
              <div className="progress-container" style={{ height: '8px' }}>
                <div 
                  className="progress-bar" 
                  style={{ 
                    width: `${Math.min(selectedGoalPercent, 100)}%`, 
                    background: 'linear-gradient(90deg, var(--accent) 0%, var(--primary) 100%)' 
                  }} 
                />
              </div>
            </div>

            {/* Time Target information */}
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <Calendar size={13} style={{ color: 'var(--accent)' }} />
                <span>Target Completion Date:</span>
              </span>
              <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{selectedGoal.targetDate}</span>
            </div>

            {/* Share contribution analysis */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Contributions Split</span>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div style={{ background: 'var(--bg-opacity-02)', padding: '0.65rem 0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)' }}>
                  <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', display: 'block', textTransform: 'uppercase', fontWeight: 700 }}>{household.nameA}</span>
                  <span style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--primary)' }}>{cSign}{selectedGoalTotalA.toLocaleString()}</span>
                </div>
                <div style={{ background: 'var(--bg-opacity-02)', padding: '0.65rem 0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)' }}>
                  <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', display: 'block', textTransform: 'uppercase', fontWeight: 700 }}>{household.nameB}</span>
                  <span style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--accent)' }}>{cSign}{selectedGoalTotalB.toLocaleString()}</span>
                </div>
              </div>
            </div>

            {/* Completion Estimate */}
            {selectedGoalRemaining > 0 ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', background: 'var(--primary-light)', padding: '0.65rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--primary-glow)', fontSize: '0.75rem', color: 'var(--primary)' }}>
                <CircleAlert size={15} />
                <span>Needs ~{cSign}{selectedGoalRequiredPerMonth.toLocaleString()}/mo for {selectedGoalMonthsLeft} months to hit target.</span>
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', background: 'var(--primary-badge-bg)', padding: '0.65rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--accent-border)', fontSize: '0.75rem', color: 'var(--primary)' }}>
                <span>Target fully achieved! Outstanding! 🎉</span>
              </div>
            )}

            {/* Action panel (Add contribution) */}
            <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '1.15rem', marginTop: '0.25rem' }}>
              {!isGoalDetailContributing ? (
                <button 
                  className="btn btn-secondary" 
                  onClick={() => {
                    setIsGoalDetailContributing(true);
                    setGoalDetailContributor(currentUser);
                  }}
                  style={{ padding: '0.55rem', fontSize: '0.8rem', borderRadius: 'var(--radius-full)', width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem' }}
                >
                  <Plus size={15} /> 
                  <span>Add Contribution</span>
                </button>
              ) : (
                <form onSubmit={(e) => handleGoalDetailAddContribution(e, selectedGoal.id)} style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)' }}>New Contribution</span>
                  <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '0.65rem' }}>
                    <input 
                      type="number" 
                      placeholder="Amount" 
                      value={goalDetailContribAmount} 
                      onChange={(e) => setGoalDetailContribAmount(e.target.value)} 
                      className="form-input"
                      style={{ padding: '0.55rem', fontSize: '0.82rem', margin: 0 }}
                      required
                    />
                    <select 
                      value={goalDetailContributor} 
                      onChange={(e) => setGoalDetailContributor(e.target.value as 'A' | 'B')} 
                      className="form-select"
                      style={{ padding: '0.55rem', fontSize: '0.82rem' }}
                    >
                      <option value="A">{household.nameA}</option>
                      <option value="B">{household.nameB}</option>
                    </select>
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button type="submit" className="btn btn-primary" style={{ flex: 1.5, padding: '0.55rem', fontSize: '0.8rem', borderRadius: 'var(--radius-full)', fontWeight: 700 }}>
                      Save
                    </button>
                    <button type="button" className="btn btn-secondary" onClick={() => setIsGoalDetailContributing(false)} style={{ flex: 1, padding: '0.55rem', fontSize: '0.8rem', borderRadius: 'var(--radius-full)' }}>
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Contribution History list */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Contribution History</span>
              {selectedGoal.contributions.length === 0 ? (
                <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>No contributions recorded yet.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', maxHeight: '130px', overflowY: 'auto', paddingRight: '0.25rem' }}>
                  {selectedGoal.contributions.map((c) => (
                    <div 
                      key={c.id} 
                      style={{ 
                        display: 'flex', 
                        justifyContent: 'space-between', 
                        fontSize: '0.72rem', 
                        borderBottom: '1px dashed var(--border-color)', 
                        padding: '0.35rem 0',
                        alignItems: 'center'
                      }}
                    >
                      <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{c.contributor === 'A' ? household.nameA : household.nameB}</span>
                      <span style={{ color: 'var(--text-muted)', fontSize: '0.68rem' }}>{c.date}</span>
                      <span style={{ fontWeight: 700, color: 'var(--primary)' }}>+{cSign}{c.amount.toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* SUBSCRIPTION DETAIL BOTTOM SHEET */}
      <div
        className={`bottom-sheet-backdrop ${selectedDetailRec ? 'show' : ''}`}
        onClick={() => setSelectedDetailRec(null)}
      />
      <div className={`bottom-sheet-panel ${selectedDetailRec ? 'show' : ''}`} style={{ maxHeight: '90%', paddingBottom: '2.5rem' }}>
        <div className="bottom-sheet-grab" />
        {selectedDetailRec && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', padding: '0.5rem 0.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <h3 style={{ fontSize: '1.25rem', fontWeight: 900, color: 'var(--text-primary)', margin: '0 0 0.25rem 0' }}>
                  {selectedDetailRec.title}
                </h3>
                <span style={{
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  padding: '0.15rem 0.45rem',
                  borderRadius: 'var(--radius-sm)',
                  background: selectedDetailRec.isActive ? 'var(--primary-light)' : 'var(--semantic-negative-bg)',
                  border: `1px solid ${selectedDetailRec.isActive ? 'var(--primary-glow)' : 'var(--semantic-negative-border)'}`,
                  color: selectedDetailRec.isActive ? 'var(--primary)' : 'var(--semantic-negative)'
                }}>
                  {selectedDetailRec.isActive ? 'Active' : 'Paused'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDetailRec(null)}
                style={{
                  background: 'var(--bg-opacity-03)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-secondary)',
                  width: '28px',
                  height: '28px',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer'
                }}
              >
                <X size={14} />
              </button>
            </div>

            {/* Details Grid */}
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '0.85rem',
              background: 'var(--bg-opacity-01)',
              border: '1px solid var(--border-color)',
              borderRadius: 'var(--radius-md)',
              padding: '1rem'
            }}>
              {/* Type */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem' }}>
                <span style={{ color: 'var(--text-muted)' }}>Type</span>
                <span style={{ fontWeight: 700, color: 'var(--text-primary)', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                  {selectedDetailRec.type === 'Subscription' ? <CreditCard size={12} /> : <Receipt size={12} />}
                  {selectedDetailRec.type || 'Subscription'}
                </span>
              </div>

              {/* Category */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem' }}>
                <span style={{ color: 'var(--text-muted)' }}>Category</span>
                <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                   {getCategoryIcon(selectedDetailRec.category)} {getCategoryName(selectedDetailRec.category)}
                </span>
              </div>

              {/* Amount & Frequency */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem' }}>
                <span style={{ color: 'var(--text-muted)' }}>Commitment Amount</span>
                <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                  {currency}{selectedDetailRec.amount.toLocaleString()}
                </span>
              </div>

              {/* Split Type */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem' }}>
                <span style={{ color: 'var(--text-muted)' }}>Split Method</span>
                <span style={{ 
                  fontWeight: 700, 
                  color: 'var(--accent)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.25rem'
                }}>
                  <GitFork size={12} />
                  {selectedDetailRec.splitMethod === 'equal' ? 'Equal' :
                    selectedDetailRec.splitMethod === 'income' ? 'Income-Based' : 'Custom'}
                </span>
              </div>

              {/* Who Pays */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem' }}>
                <span style={{ color: 'var(--text-muted)' }}>Who Pays</span>
                <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                  {selectedDetailRec.paidBy === 'A' ? household.nameA : household.nameB} Pays
                </span>
              </div>

              {/* Due Date */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem' }}>
                <span style={{ color: 'var(--text-muted)' }}>Next Due Date</span>
                <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                  {getFormattedDueDateOnly(selectedDetailRec.dueDateDay)}
                </span>
              </div>

              {/* Days Remaining */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem' }}>
                <span style={{ color: 'var(--text-muted)' }}>Remaining Days</span>
                <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                  {getDaysRemainingOnly(selectedDetailRec.dueDateDay)}
                </span>
              </div>
            </div>

            {/* Actions list */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginTop: '0.5rem' }}>
              {/* Pause/Resume button */}
              {selectedDetailRec.type === 'Subscription' && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    const isNewActive = !selectedDetailRec.isActive;
                    const pausedAt = isNewActive ? undefined : new Date().toISOString().split('T')[0];
                    editRecurringExpense(selectedDetailRec.id, { isActive: isNewActive, pausedAt });
                    setSelectedDetailRec(prev => prev ? { ...prev, isActive: isNewActive, pausedAt } : null);
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem',
                    padding: '0.8rem',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--bg-opacity-03)',
                    border: '1px solid var(--border-color)',
                    color: 'var(--text-primary)',
                    fontSize: '0.85rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    transition: 'background 0.2s'
                  }}
                >
                  <RefreshCw size={14} style={{ color: selectedDetailRec.isActive ? 'var(--accent)' : 'var(--primary)' }} />
                  <span>{selectedDetailRec.isActive ? 'Pause Item' : 'Resume Item'}</span>
                </button>
              )}

              {/* Edit button */}
              <button
                type="button"
                className="btn"
                onClick={() => {
                  handleStartEditRecurring(selectedDetailRec);
                  setSelectedDetailRec(null);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                  padding: '0.8rem',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--accent-light)',
                  border: '1px solid var(--accent-border)',
                  color: 'var(--accent)',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  transition: 'background 0.2s'
                }}
              >
                <Edit2 size={14} />
                <span>Edit Item</span>
              </button>

              {/* Delete button */}
              <button
                type="button"
                className="btn"
                onClick={() => {
                  if (window.confirm(`Delete the recurring item "${selectedDetailRec.title}"?`)) {
                    deleteRecurringExpense(selectedDetailRec.id);
                    setSelectedDetailRec(null);
                  }
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                  padding: '0.8rem',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--semantic-negative-bg)',
                  border: '1px solid var(--semantic-negative-border)',
                  color: 'var(--semantic-negative)',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  transition: 'background 0.2s'
                }}
              >
                <Trash2 size={14} />
                <span>{selectedDetailRec.type === 'Subscription' ? 'Delete Subscription' : 'Delete Item'}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* BILLS CALENDAR BOTTOM SHEET */}
      <div
        className={`bottom-sheet-backdrop ${showCalendarModal ? 'show' : ''}`}
        onClick={() => setShowCalendarModal(false)}
      />
      <div className={`bottom-sheet-panel ${showCalendarModal ? 'show' : ''}`} style={{ maxHeight: '90%', paddingBottom: '2rem' }}>
        <div className="bottom-sheet-grab" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', padding: '0.5rem 0.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Repeating Bills Calendar</h3>
              <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Due dates for active subscriptions</p>
            </div>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setShowCalendarModal(false)}
              style={{ padding: '0.35rem 0.75rem', fontSize: '0.7rem' }}
            >
              Close
            </button>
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
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Customize Home</h3>
              <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Toggle widgets to show on the dashboard</p>
            </div>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setShowDashboardCustomizer(false)}
              style={{ padding: '0.35rem 0.75rem', fontSize: '0.7rem' }}
            >
              Done
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginTop: '0.25rem' }}>
            {DASHBOARD_WIDGETS_CONFIG.map(widget => {
              const isChecked = visibleWidgets.includes(widget.id);
              return (
                <div
                  key={widget.id}
                  onClick={() => {
                    if (isChecked) {
                      setVisibleWidgets(prev => prev.filter(id => id !== widget.id));
                    } else {
                      setVisibleWidgets(prev => [...prev, widget.id]);
                    }
                  }}
                  className={`customizer-item ${isChecked ? 'selected' : ''}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0.75rem 0.85rem',
                    background: 'var(--bg-opacity-01)',
                    border: '1px solid var(--border-color)',
                    borderRadius: 'var(--radius-md)',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', flex: 1, paddingRight: '0.5rem' }}>
                    <span style={{ fontSize: '0.8rem', fontWeight: 700, color: isChecked ? 'var(--text-primary)' : 'var(--text-secondary)' }}>
                      {widget.label}
                    </span>
                    <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>
                      {widget.desc}
                    </span>
                  </div>
                  <div style={{
                    width: '18px',
                    height: '18px',
                    borderRadius: 'var(--radius-sm)',
                    border: `1px solid ${isChecked ? 'var(--primary)' : 'var(--border-color)'}`,
                    background: isChecked ? 'var(--primary)' : 'none',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}>
                    {isChecked && <Check size={12} style={{ color: '#0c0d12', strokeWidth: 4 }} />}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* BOTTOM TAB FLOATING BAR */}
      {!showSettings && !showExpenseForm && !showReportsSheet && !showAddRecForm && !activeSubScreen && (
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
              border: '1px solid var(--border-color)',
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
    </div>
  );
};

export default App;
