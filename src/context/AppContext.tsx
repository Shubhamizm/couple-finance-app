import React, { createContext, useContext, useState, useEffect } from 'react';
import * as Lucide from 'lucide-react';
import type { 
  Expense, 
  Budget, 
  SavingsGoal, 
  Milestone, 
  Household,
  Bucket,
  RecurringExpense,
  Category
} from '../types';

interface AppContextType {
  // Authentication & Household
  currentUser: 'A' | 'B';
  setCurrentUser: (user: 'A' | 'B') => void;
  household: Household;
  updateHousehold: (updated: Partial<Household>) => void;
  partnerInvited: boolean;
  setPartnerInvited: (invited: boolean) => void;
  inviteCode: string;
  connectPartnerWithCode: (code: string) => boolean;

  // Expenses & Ledger
  expenses: Expense[];
  addExpense: (expense: Omit<Expense, 'id'>) => void;
  editExpense: (id: string, updated: Omit<Expense, 'id'>) => void;
  deleteExpense: (id: string) => void;
  categories: Category[];
  addCategory: (category: { name: string; icon: string; color: string }) => void;
  editCategory: (id: string, updated: Partial<Category>) => void;
  toggleArchiveCategory: (id: string) => void;
  
  // Buckets
  buckets: Bucket[];
  addBucket: (bucket: Omit<Bucket, 'id'>) => void;
  editBucket: (id: string, updated: Omit<Bucket, 'id'>) => void;
  deleteBucket: (id: string) => void;
  toggleBucketStatus: (id: string) => void;
  
  // Budgets
  budgets: Budget[];
  updateBudget: (category: string, limit: number, type: 'shared' | 'personal') => void;
  deleteBudget: (category: string, currentMonth: string, type: 'shared' | 'personal') => void;

  // Savings Goals
  savingsGoals: SavingsGoal[];
  addSavingsGoal: (goal: Omit<SavingsGoal, 'id' | 'contributions'>) => void;
  contributeToGoal: (goalId: string, amount: number, contributor: 'A' | 'B') => void;

  // Milestones (Timeline)
  milestones: Milestone[];
  addMilestone: (milestone: Omit<Milestone, 'id'>) => void;

  // Computed Ledger Balances
  getBalances: (
    bucketId?: string,
    month?: string,
    category?: string,
    startDate?: string,
    endDate?: string
  ) => {
    totalOwed: number; // Positive if current user is owed, negative if current user owes
    partnerOwed: number; // How much the partner is owed (or owes)
    shares: { A: number; B: number };
    paid: { A: number; B: number };
    totalSharedExpenses: number;
    totalPersonalExpenses: number;
    settlements: { A: number; B: number };
  };

  // Recurring Expenses
  recurringExpenses: RecurringExpense[];
  addRecurringExpense: (expense: Omit<RecurringExpense, 'id' | 'isActive'>) => void;
  deleteRecurringExpense: (id: string) => void;
  editRecurringExpense: (id: string, updated: Partial<Omit<RecurringExpense, 'id'>>) => void;
  logRecurringExpense: (recurringId: string, customDate?: string) => void;
  skipRecurringExpenseForMonth: (id: string, month: string) => void;
  unskipRecurringExpenseForMonth: (id: string, month: string) => void;

  // Helper functions
  resetData: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const INITIAL_CATEGORIES: Category[] = [
  { id: 'cat-rent', name: 'Rent & Housing', icon: '🏠', color: '#10b981', isArchived: false },
  { id: 'cat-groceries', name: 'Groceries', icon: '🛒', color: '#3b82f6', isArchived: false },
  { id: 'cat-dining', name: 'Dining Out', icon: '🍔', color: '#f59e0b', isArchived: false },
  { id: 'cat-travel', name: 'Travel', icon: '✈️', color: '#8b5cf6', isArchived: false },
  { id: 'cat-utilities', name: 'Utilities', icon: '⚡', color: '#ef4444', isArchived: false },
  { id: 'cat-transport', name: 'Transportation', icon: '🚗', color: '#06b6d4', isArchived: false },
  { id: 'cat-shopping', name: 'Shopping', icon: '🛍️', color: '#ec4899', isArchived: false },
  { id: 'cat-health', name: 'Healthcare', icon: '🏥', color: '#14b8a6', isArchived: false },
  { id: 'cat-ent', name: 'Entertainment', icon: '🎉', color: '#f43f5e', isArchived: false },
  { id: 'cat-pet', name: 'Pet Care', icon: '🐾', color: '#a855f7', isArchived: false },
  { id: 'cat-invest', name: 'Investments', icon: '📈', color: '#6366f1', isArchived: false },
  { id: 'cat-gifts', name: 'Gifts', icon: '🎁', color: '#eab308', isArchived: false },
  { id: 'cat-misc', name: 'Miscellaneous', icon: '🏷️', color: '#6b7280', isArchived: false }
];

const INITIAL_HOUSEHOLD: Household = {
  mode: 'income-based',
  incomeA: 100000,
  incomeB: 50000,
  fixedA: 30000,
  fixedB: 20000,
  nameA: 'Shubham',
  nameB: 'Riya',
  currency: '₹'
};

const INITIAL_BUDGETS: Budget[] = [
  { category: 'cat-rent', limit: 40000, type: 'shared' },
  { category: 'cat-groceries', limit: 12000, type: 'shared' },
  { category: 'cat-dining', limit: 8000, type: 'shared' },
  { category: 'cat-travel', limit: 20000, type: 'shared' },
  { category: 'cat-utilities', limit: 6000, type: 'shared' },
  { category: 'cat-ent', limit: 5000, type: 'shared' }
];

const INITIAL_BUCKETS: Bucket[] = [
  {
    id: 'b-1',
    name: 'General Household',
    description: 'Standard daily living, groceries, rent, and utilities.',
    defaultOwnership: 'ours',
    defaultSplitMethod: 'equal',
    color: '#10b981',
    icon: '🏠',
    status: 'active'
  },
  {
    id: 'b-2',
    name: 'Goa Anniversary Trip',
    description: 'Joint savings and expenses for our October trip.',
    defaultOwnership: 'ours',
    defaultSplitMethod: 'equal',
    color: '#8b5cf6',
    icon: '✈️',
    status: 'active'
  },
  {
    id: 'b-3',
    name: 'Home Renovations',
    description: 'Redecorating the living room and balcony.',
    defaultOwnership: 'ours',
    defaultSplitMethod: 'income',
    color: '#f59e0b',
    icon: '🔨',
    status: 'active'
  }
];

const INITIAL_GOALS: SavingsGoal[] = [
  {
    id: 'g-1',
    name: 'Goa Anniversary Trip',
    targetAmount: 35000,
    currentAmount: 18000,
    targetDate: '2026-10-15',
    description: 'Celebrating 2 years together in beautiful Goa!',
    contributions: [
      { id: 'c-1', amount: 10000, date: '2026-05-10', contributor: 'A' },
      { id: 'c-2', amount: 8000, date: '2026-05-12', contributor: 'B' }
    ]
  },
  {
    id: 'g-2',
    name: 'Home Down Payment',
    targetAmount: 500000,
    currentAmount: 85000,
    targetDate: '2028-06-01',
    description: 'Our future cozy apartment dream.',
    contributions: [
      { id: 'c-3', amount: 50000, date: '2026-04-01', contributor: 'A' },
      { id: 'c-4', amount: 35000, date: '2026-04-01', contributor: 'B' }
    ]
  }
];

const INITIAL_EXPENSES: Expense[] = [
  {
    id: 'e-1',
    amount: 30000,
    title: 'Monthly Rent',
    category: 'cat-rent',
    date: '2026-06-01',
    paidBy: 'A',
    ownership: 'ours',
    visibility: 'shared',
    splitMethod: 'income',
    splitDetails: { A: 67, B: 33 },
    bucketId: 'b-1'
  },
  {
    id: 'e-2',
    amount: 5400,
    title: 'Weekly Groceries Store',
    category: 'cat-groceries',
    date: '2026-06-03',
    paidBy: 'B',
    ownership: 'ours',
    visibility: 'shared',
    splitMethod: 'equal',
    splitDetails: { A: 50, B: 50 },
    bucketId: 'b-1'
  },
  {
    id: 'e-3',
    amount: 2800,
    title: 'Anniversary Dinner Out',
    category: 'cat-dining',
    date: '2026-06-04',
    paidBy: 'A',
    ownership: 'ours',
    visibility: 'shared',
    splitMethod: 'equal',
    splitDetails: { A: 50, B: 50 },
    bucketId: 'b-2'
  },
  {
    id: 'e-4',
    amount: 1500,
    title: 'Anniversary Flowers Surprise',
    category: 'cat-gifts',
    date: '2026-06-04',
    paidBy: 'A',
    ownership: 'partner',
    visibility: 'gift', // Hidden from partner
    splitMethod: 'exact',
    splitDetails: { A: 1500, B: 0 },
    notes: 'Bought rose bouquet for Riya. Keep hidden!',
    bucketId: 'b-1'
  },
  {
    id: 'e-5',
    amount: 1200,
    title: 'PlayStation Plus Subscription',
    category: 'cat-ent',
    date: '2026-06-05',
    paidBy: 'A',
    ownership: 'mine', // Personal expense
    visibility: 'private', // Hidden from partner
    splitMethod: 'exact',
    splitDetails: { A: 1200, B: 0 },
    bucketId: 'b-1'
  },
  {
    id: 'e-6',
    amount: 1800,
    title: 'Electricity Bill',
    category: 'cat-utilities',
    date: '2026-06-06',
    paidBy: 'B',
    ownership: 'ours',
    visibility: 'shared',
    splitMethod: 'income',
    splitDetails: { A: 67, B: 33 },
    bucketId: 'b-1'
  },
  {
    id: 'e-7',
    amount: 850,
    title: 'Skincare products',
    category: 'cat-shopping',
    date: '2026-06-06',
    paidBy: 'B',
    ownership: 'mine',
    visibility: 'private',
    splitMethod: 'exact',
    splitDetails: { A: 0, B: 850 },
    bucketId: 'b-1'
  },
  {
    id: 'e-h1',
    amount: 30000,
    title: 'Monthly Rent (May)',
    category: 'cat-rent',
    date: '2026-05-01',
    paidBy: 'A',
    ownership: 'ours',
    visibility: 'shared',
    splitMethod: 'equal',
    splitDetails: { A: 15000, B: 15000 },
    bucketId: 'b-1'
  },
  {
    id: 'e-h2',
    amount: 10500,
    title: 'Weekly Groceries Store (May)',
    category: 'cat-groceries',
    date: '2026-05-10',
    paidBy: 'B',
    ownership: 'ours',
    visibility: 'shared',
    splitMethod: 'equal',
    splitDetails: { A: 5250, B: 5250 },
    bucketId: 'b-1'
  },
  {
    id: 'e-h3',
    amount: 7200,
    title: 'Dinner Out (May)',
    category: 'cat-dining',
    date: '2026-05-15',
    paidBy: 'A',
    ownership: 'ours',
    visibility: 'shared',
    splitMethod: 'equal',
    splitDetails: { A: 3600, B: 3600 },
    bucketId: 'b-1'
  },
  {
    id: 'e-h4',
    amount: 5800,
    title: 'Electricity & Gas (May)',
    category: 'cat-utilities',
    date: '2026-05-12',
    paidBy: 'B',
    ownership: 'ours',
    visibility: 'shared',
    splitMethod: 'equal',
    splitDetails: { A: 2900, B: 2900 },
    bucketId: 'b-1'
  },
  {
    id: 'e-h5',
    amount: 4500,
    title: 'Movie Night & Snacks (May)',
    category: 'cat-ent',
    date: '2026-05-20',
    paidBy: 'A',
    ownership: 'ours',
    visibility: 'shared',
    splitMethod: 'equal',
    splitDetails: { A: 2250, B: 2250 },
    bucketId: 'b-1'
  },
  {
    id: 'e-h6',
    amount: 30000,
    title: 'Monthly Rent (April)',
    category: 'cat-rent',
    date: '2026-04-01',
    paidBy: 'A',
    ownership: 'ours',
    visibility: 'shared',
    splitMethod: 'equal',
    splitDetails: { A: 15000, B: 15000 },
    bucketId: 'b-1'
  },
  {
    id: 'e-h7',
    amount: 11200,
    title: 'Groceries Bulk (April)',
    category: 'cat-groceries',
    date: '2026-04-12',
    paidBy: 'B',
    ownership: 'ours',
    visibility: 'shared',
    splitMethod: 'equal',
    splitDetails: { A: 5600, B: 5600 },
    bucketId: 'b-1'
  },
  {
    id: 'e-h8',
    amount: 8500,
    title: 'Premium Dinner Out (April)',
    category: 'cat-dining',
    date: '2026-04-20',
    paidBy: 'A',
    ownership: 'ours',
    visibility: 'shared',
    splitMethod: 'equal',
    splitDetails: { A: 4250, B: 4250 },
    bucketId: 'b-1'
  },
  {
    id: 'e-h9',
    amount: 6200,
    title: 'Power Bill (April)',
    category: 'cat-utilities',
    date: '2026-04-10',
    paidBy: 'B',
    ownership: 'ours',
    visibility: 'shared',
    splitMethod: 'equal',
    splitDetails: { A: 3100, B: 3100 },
    bucketId: 'b-1'
  },
  {
    id: 'e-h10',
    amount: 2100,
    title: 'Streaming Subscriptions (April)',
    category: 'cat-ent',
    date: '2026-04-25',
    paidBy: 'A',
    ownership: 'ours',
    visibility: 'shared',
    splitMethod: 'equal',
    splitDetails: { A: 1050, B: 1050 },
    bucketId: 'b-1'
  }
];

const INITIAL_MILESTONES: Milestone[] = [
  {
    id: 'm-1',
    title: 'First Dinner Date',
    date: '2024-06-15',
    type: 'life',
    description: 'We met at the little Italian place in town. Magic was in the air!',
    icon: 'Heart'
  },
  {
    id: 'm-2',
    title: 'Decided to Move In Together',
    date: '2026-03-20',
    type: 'life',
    description: 'Signed our rental agreement and started merging our timelines.',
    icon: 'Home'
  },
  {
    id: 'm-3',
    title: 'First Rent Payment Together',
    date: '2026-06-01',
    type: 'financial',
    description: 'Paid our first shared household rent of ₹30,000.',
    icon: 'TrendingUp'
  },
  {
    id: 'm-4',
    title: 'Started Goa Savings Goal',
    date: '2026-05-10',
    type: 'financial',
    description: 'Created Goa Trip fund target of ₹35,000.',
    icon: 'Compass'
  }
];

const INITIAL_RECURRING: RecurringExpense[] = [
  {
    id: 're-1',
    title: 'Monthly Rent',
    amount: 30000,
    category: 'cat-rent',
    frequency: 'monthly',
    dueDateDay: 1,
    paidBy: 'A',
    ownership: 'ours',
    splitMethod: 'income',
    splitDetails: { A: 67, B: 33 },
    bucketId: 'b-1',
    isActive: true,
    type: 'Recurring'
  },
  {
    id: 're-2',
    title: 'Netflix Subscription',
    amount: 649,
    category: 'cat-ent',
    frequency: 'monthly',
    dueDateDay: 15,
    paidBy: 'A',
    ownership: 'ours',
    splitMethod: 'equal',
    splitDetails: { A: 50, B: 50 },
    bucketId: 'b-1',
    isActive: true,
    type: 'Subscription'
  },
  {
    id: 're-3',
    title: 'WiFi/Internet Bill',
    amount: 999,
    category: 'cat-utilities',
    frequency: 'monthly',
    dueDateDay: 10,
    paidBy: 'B',
    ownership: 'ours',
    splitMethod: 'equal',
    splitDetails: { A: 50, B: 50 },
    bucketId: 'b-1',
    isActive: true,
    type: 'Recurring'
  }
];

const OLD_TO_NEW_CATEGORY_MAP: Record<string, string> = {
  'Rent & Housing': 'cat-rent',
  'Groceries': 'cat-groceries',
  'Dining Out': 'cat-dining',
  'Travel': 'cat-travel',
  'Utilities': 'cat-utilities',
  'Transportation': 'cat-transport',
  'Shopping': 'cat-shopping',
  'Healthcare': 'cat-health',
  'Entertainment': 'cat-ent',
  'Pet Care': 'cat-pet',
  'Investments': 'cat-invest',
  'Gifts': 'cat-gifts',
  'Miscellaneous': 'cat-misc'
};

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Persistent States
  const [currentUser, setCurrentUser] = useState<'A' | 'B'>(() => {
    const saved = localStorage.getItem('us_finance_user');
    return (saved as 'A' | 'B') || 'A';
  });

  const [household, setHousehold] = useState<Household>(() => {
    const saved = localStorage.getItem('us_finance_household');
    return saved ? JSON.parse(saved) : INITIAL_HOUSEHOLD;
  });

  const [partnerInvited, setPartnerInvited] = useState<boolean>(() => {
    const saved = localStorage.getItem('us_finance_partner_invited');
    return saved ? JSON.parse(saved) : true; // default invited for a fully loaded initial experience
  });

  const [expenses, setExpenses] = useState<Expense[]>(() => {
    const saved = localStorage.getItem('us_finance_expenses');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.map((e: any) => ({
            ...e,
            category: OLD_TO_NEW_CATEGORY_MAP[e.category] || e.category
          }));
        }
      } catch (err) {
        console.error("Error parsing expenses", err);
      }
    }
    return INITIAL_EXPENSES;
  });

  const [buckets, setBuckets] = useState<Bucket[]>(() => {
    const saved = localStorage.getItem('us_finance_buckets');
    return saved ? JSON.parse(saved) : INITIAL_BUCKETS;
  });

  const [categories, setCategories] = useState<Category[]>(() => {
    const saved = localStorage.getItem('us_finance_categories');
    return saved ? JSON.parse(saved) : INITIAL_CATEGORIES;
  });

  const [budgets, setBudgets] = useState<Budget[]>(() => {
    const saved = localStorage.getItem('us_finance_budgets');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const migrated = parsed.map((b: any) => ({
            ...b,
            category: OLD_TO_NEW_CATEGORY_MAP[b.category] || b.category
          }));
          // Deduplicate by category
          const seen = new Set<string>();
          return migrated.filter((b: any) => {
            if (seen.has(b.category)) {
              return false;
            }
            seen.add(b.category);
            return true;
          });
        }
      } catch (err) {
        console.error("Error parsing budgets", err);
      }
    }
    return INITIAL_BUDGETS;
  });

  const [savingsGoals, setSavingsGoals] = useState<SavingsGoal[]>(() => {
    const saved = localStorage.getItem('us_finance_goals');
    return saved ? JSON.parse(saved) : INITIAL_GOALS;
  });

  const [milestones, setMilestones] = useState<Milestone[]>(() => {
    const saved = localStorage.getItem('us_finance_milestones');
    return saved ? JSON.parse(saved) : INITIAL_MILESTONES;
  });

  const [recurringExpenses, setRecurringExpenses] = useState<RecurringExpense[]>(() => {
    const saved = localStorage.getItem('us_finance_recurring_expenses');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.map((re: any) => ({
            ...re,
            category: OLD_TO_NEW_CATEGORY_MAP[re.category] || re.category
          }));
        }
      } catch (err) {
        console.error("Error parsing recurringExpenses", err);
      }
    }
    return INITIAL_RECURRING;
  });

  const [inviteCode] = useState(() => {
    return 'US-' + Math.floor(100000 + Math.random() * 900000);
  });

  // Save changes to LocalStorage
  useEffect(() => {
    localStorage.setItem('us_finance_user', currentUser);
  }, [currentUser]);

  useEffect(() => {
    localStorage.setItem('us_finance_household', JSON.stringify(household));
  }, [household]);

  useEffect(() => {
    localStorage.setItem('us_finance_partner_invited', JSON.stringify(partnerInvited));
  }, [partnerInvited]);

  useEffect(() => {
    localStorage.setItem('us_finance_expenses', JSON.stringify(expenses));
  }, [expenses]);

  useEffect(() => {
    localStorage.setItem('us_finance_buckets', JSON.stringify(buckets));
  }, [buckets]);

  useEffect(() => {
    localStorage.setItem('us_finance_categories', JSON.stringify(categories));
  }, [categories]);

  useEffect(() => {
    localStorage.setItem('us_finance_budgets', JSON.stringify(budgets));
  }, [budgets]);

  useEffect(() => {
    localStorage.setItem('us_finance_goals', JSON.stringify(savingsGoals));
  }, [savingsGoals]);

  useEffect(() => {
    localStorage.setItem('us_finance_milestones', JSON.stringify(milestones));
  }, [milestones]);

  useEffect(() => {
    localStorage.setItem('us_finance_recurring_expenses', JSON.stringify(recurringExpenses));
  }, [recurringExpenses]);

  const updateHousehold = (updated: Partial<Household>) => {
    setHousehold(prev => {
      const next = { ...prev, ...updated };
      if ((next.incomeA === 0 || next.incomeB === 0) && next.mode === 'income-based') {
        next.mode = 'fully-shared';
      }
      return next;
    });
  };

  // Expense CRUD
  const addExpense = (expense: Omit<Expense, 'id'>) => {
    const newExpense: Expense = {
      ...expense,
      id: 'e-' + Date.now()
    };
    setExpenses(prev => [newExpense, ...prev]);

    // Automatically log a milestone for large purchases > ₹15,000
    if (expense.amount >= 15000 && expense.visibility === 'shared') {
      addMilestone({
        title: `Large Purchase: ${expense.title}`,
        date: expense.date,
        type: 'financial',
        description: `Logged a shared expense of ₹${expense.amount.toLocaleString()} for ${expense.category}.`,
        icon: 'TrendingUp'
      });
    }
  };

  const editExpense = (id: string, updated: Omit<Expense, 'id'>) => {
    setExpenses(prev => prev.map(exp => exp.id === id ? { ...updated, id } : exp));
  };

  const deleteExpense = (id: string) => {
    setExpenses(prev => prev.filter(exp => exp.id !== id));
  };

  // Bucket CRUD
  const addBucket = (bucket: Omit<Bucket, 'id'>) => {
    const newBucket: Bucket = {
      ...bucket,
      id: 'b-' + Date.now(),
      status: bucket.status || 'active'
    };
    setBuckets(prev => [...prev, newBucket]);
  };

  const editBucket = (id: string, updated: Omit<Bucket, 'id'>) => {
    setBuckets(prev => prev.map(b => b.id === id ? { ...updated, id } : b));
  };

  const deleteBucket = (id: string) => {
    if (id === 'b-1') return; // Cannot delete General Household
    setBuckets(prev => prev.filter(b => b.id !== id));
    // Re-map expenses from deleted bucket to General Household
    setExpenses(prev => prev.map(exp => exp.bucketId === id ? { ...exp, bucketId: 'b-1' } : exp));
  };

  const toggleBucketStatus = (id: string) => {
    setBuckets(prev => prev.map(b => b.id === id ? { ...b, status: b.status === 'active' ? 'closed' : 'active' } : b));
  };

  const addCategory = (category: { name: string; icon: string; color: string }) => {
    const newId = 'cat-' + Date.now();
    setCategories(prev => [...prev, {
      id: newId,
      name: category.name,
      icon: category.icon,
      color: category.color,
      isArchived: false
    }]);
  };

  const editCategory = (id: string, updated: Partial<Category>) => {
    setCategories(prev => prev.map(c => c.id === id ? { ...c, ...updated } : c));
  };

  const toggleArchiveCategory = (id: string) => {
    setCategories(prev => prev.map(c => c.id === id ? { ...c, isArchived: !c.isArchived } : c));
  };

  // Budgets
  const updateBudget = (category: string, limit: number, type: 'shared' | 'personal' = 'shared') => {
    setBudgets(prev => {
      const exists = prev.some(b => b.category === category && b.type === type);
      if (exists) {
        return prev.map(b => (b.category === category && b.type === type) ? { ...b, limit, endMonth: undefined } : b);
      } else {
        return [...prev, { category, limit, type }];
      }
    });
  };

  const deleteBudget = (category: string, currentMonth: string, type: 'shared' | 'personal' = 'shared') => {
    setBudgets(prev => {
      const [year, month] = currentMonth.split('-').map(Number);
      let prevYear = year;
      let prevMonth = month - 1;
      if (prevMonth === 0) {
        prevMonth = 12;
        prevYear = year - 1;
      }
      const prevMonthStr = `${prevYear}-${prevMonth.toString().padStart(2, '0')}`;
      
      return prev.map(b => (b.category === category && b.type === type) ? { ...b, endMonth: prevMonthStr } : b);
    });
  };

  // Savings Goals
  const addSavingsGoal = (goal: Omit<SavingsGoal, 'id' | 'contributions'>) => {
    const newGoal: SavingsGoal = {
      ...goal,
      id: 'g-' + Date.now(),
      contributions: []
    };
    setSavingsGoals(prev => [...prev, newGoal]);

    addMilestone({
      title: `New Savings Goal: ${goal.name}`,
      date: new Date().toISOString().split('T')[0],
      type: 'financial',
      description: `Began saving for "${goal.name}" with a target of ₹${goal.targetAmount.toLocaleString()}.`,
      icon: 'Compass'
    });
  };

  const contributeToGoal = (goalId: string, amount: number, contributor: 'A' | 'B') => {
    setSavingsGoals(prev => prev.map(goal => {
      if (goal.id === goalId) {
        const newContrib = {
          id: 'c-' + Date.now(),
          amount,
          date: new Date().toISOString().split('T')[0],
          contributor
        };
        const updatedContributions = [...goal.contributions, newContrib];
        const newTotal = goal.currentAmount + amount;

        // Check if goal reached
        if (newTotal >= goal.targetAmount && goal.currentAmount < goal.targetAmount) {
          setTimeout(() => {
            addMilestone({
              title: `Goal Achieved! 🎉`,
              date: new Date().toISOString().split('T')[0],
              type: 'life',
              description: `Reached 100% of the target for "${goal.name}" (₹${goal.targetAmount.toLocaleString()})!`,
              icon: 'Award'
            });
          }, 100);
        }

        return {
          ...goal,
          currentAmount: newTotal,
          contributions: updatedContributions
        };
      }
      return goal;
    }));
  };

  // Milestones
  const addMilestone = (milestone: Omit<Milestone, 'id'>) => {
    const newMilestone: Milestone = {
      ...milestone,
      id: 'm-' + Date.now()
    };
    setMilestones(prev => [newMilestone, ...prev].sort((a, b) => b.date.localeCompare(a.date)));
  };

  // Ledger Calculations (Settlement Engine)
  const getBalances = (
    bucketId?: string,
    month?: string,
    category?: string,
    startDate?: string,
    endDate?: string
  ) => {
    let paidA = 0;
    let paidB = 0;
    let shareA = 0;
    let shareB = 0;
    let settlementsA = 0;
    let settlementsB = 0;
    let totalSharedExpenses = 0;
    let totalPersonalExpenses = 0;

    expenses.forEach((expense) => {
      // Filter by bucketId if provided
      if (bucketId && expense.bucketId !== bucketId) {
        return;
      }

      // Filter by month if provided (format YYYY-MM)
      if (month && (!expense.date || !expense.date.startsWith(month))) {
        return;
      }

      // Filter by category if provided
      if (category && category !== 'All' && expense.category !== category) {
        return;
      }

      // Filter by date range if provided
      if (startDate && expense.date < startDate) {
        return;
      }
      if (endDate && expense.date > endDate) {
        return;
      }

      const amount = expense.amount;

      // Track total personal expenses (Mine or Gifts paid by current user)
      if (expense.visibility === 'private' || expense.visibility === 'gift') {
        if (expense.paidBy === currentUser) {
          totalPersonalExpenses += amount;
        }
        return; // Exclude from shared settlement engine
      }

      // Track total shared expenses
      if (!expense.isSettlement) {
        totalSharedExpenses += amount;
      }

      // Handle settlements separately
      if (expense.isSettlement) {
        if (expense.paidBy === 'A') {
          settlementsA += amount;
        } else {
          settlementsB += amount;
        }
        return;
      }

      const paidBy = expense.paidBy;

      // Track how much was paid by each
      if (paidBy === 'A') {
        paidA += amount;
      } else {
        paidB += amount;
      }

      // Calculate shares based on split method and money management modes
      let shareRatioA = 0.5;
      let shareRatioB = 0.5;

      if (household.mode === 'income-based' || expense.splitMethod === 'income') {
        const totalIncome = household.incomeA + household.incomeB;
        if (totalIncome > 0) {
          shareRatioA = household.incomeA / totalIncome;
          shareRatioB = household.incomeB / totalIncome;
        }
      }

      if (expense.splitMethod === 'equal') {
        shareA += amount * 0.5;
        shareB += amount * 0.5;
      } else if (expense.splitMethod === 'income') {
        shareA += amount * shareRatioA;
        shareB += amount * shareRatioB;
      } else if (expense.splitMethod === 'percentage') {
        shareA += amount * (expense.splitDetails.A / 100);
        shareB += amount * (expense.splitDetails.B / 100);
      } else if (expense.splitMethod === 'exact') {
        // Safe check to verify totals match amount
        const totalExact = expense.splitDetails.A + expense.splitDetails.B;
        if (totalExact === amount || totalExact === 0) {
          shareA += expense.splitDetails.A;
          shareB += expense.splitDetails.B;
        } else {
          // Normalize to prevent leakage
          shareA += amount * (expense.splitDetails.A / totalExact);
          shareB += amount * (expense.splitDetails.B / totalExact);
        }
      } else {
        // Fallback to default mode
        if (household.mode === 'fully-shared') {
          shareA += amount * 0.5;
          shareB += amount * 0.5;
        } else if (household.mode === 'income-based') {
          shareA += amount * shareRatioA;
          shareB += amount * shareRatioB;
        } else {
          // shared-only default: equal split
          shareA += amount * 0.5;
          shareB += amount * 0.5;
        }
      }
    });

    // Net balance calculation: Paid - Share
    // A positive net balance for A means A is owed money (B owes A)
    // A negative net balance for A means A owes B
    const netA = paidA - shareA;
    // Adjust for settlements
    const finalNetA = netA + settlementsA - settlementsB;
    const totalOwed = currentUser === 'A' ? finalNetA : -finalNetA;

    return {
      totalOwed,
      partnerOwed: -totalOwed,
      shares: { A: shareA, B: shareB },
      paid: { A: paidA, B: paidB },
      totalSharedExpenses,
      totalPersonalExpenses,
      settlements: { A: settlementsA, B: settlementsB }
    };
  };

  const connectPartnerWithCode = (code: string): boolean => {
    const formatted = code.trim().toUpperCase();
    if (formatted.startsWith('US-')) {
      setPartnerInvited(true);
      addMilestone({
        title: 'Partner Linked! 💖',
        date: new Date().toISOString().split('T')[0],
        type: 'life',
        description: `Connected household with partner code ${formatted}. Timeline and budgets are now synced.`,
        icon: 'Heart'
      });
      return true;
    }
    return false;
  };

  // Recurring Expenses CRUD
  const addRecurringExpense = (expense: Omit<RecurringExpense, 'id' | 'isActive'>) => {
    const newRE: RecurringExpense = {
      ...expense,
      id: 're-' + Date.now(),
      isActive: true,
      skippedMonths: []
    };
    setRecurringExpenses(prev => [...prev, newRE]);
  };

  const deleteRecurringExpense = (id: string) => {
    setRecurringExpenses(prev => prev.filter(re => re.id !== id));
  };

  const editRecurringExpense = (id: string, updated: Partial<Omit<RecurringExpense, 'id'>>) => {
    setRecurringExpenses(prev => prev.map(re => re.id === id ? { ...re, ...updated } : re));
  };

  const skipRecurringExpenseForMonth = (id: string, month: string) => {
    setRecurringExpenses(prev => prev.map(re => {
      if (re.id === id) {
        const skipped = re.skippedMonths || [];
        if (!skipped.includes(month)) {
          return { ...re, skippedMonths: [...skipped, month] };
        }
      }
      return re;
    }));
  };

  const unskipRecurringExpenseForMonth = (id: string, month: string) => {
    setRecurringExpenses(prev => prev.map(re => {
      if (re.id === id) {
        const skipped = re.skippedMonths || [];
        return { ...re, skippedMonths: skipped.filter(m => m !== month) };
      }
      return re;
    }));
  };

  const logRecurringExpense = (recurringId: string, customDate?: string) => {
    const re = recurringExpenses.find(item => item.id === recurringId);
    if (!re) return;

    const today = customDate || new Date().toISOString().split('T')[0];
    addExpense({
      amount: re.amount,
      title: re.title,
      category: re.category,
      date: today,
      paidBy: re.paidBy,
      ownership: re.ownership,
      visibility: 'shared',
      splitMethod: re.splitMethod,
      splitDetails: re.splitDetails,
      bucketId: re.bucketId || 'b-1'
    });
  };

  const resetData = () => {
    setExpenses(INITIAL_EXPENSES);
    setBuckets(INITIAL_BUCKETS);
    setBudgets(INITIAL_BUDGETS);
    setSavingsGoals(INITIAL_GOALS);
    setMilestones(INITIAL_MILESTONES);
    setHousehold(INITIAL_HOUSEHOLD);
    setPartnerInvited(true);
    setCategories(INITIAL_CATEGORIES);
    setRecurringExpenses(INITIAL_RECURRING);
  };

  return (
    <AppContext.Provider value={{
      currentUser,
      setCurrentUser,
      household,
      updateHousehold,
      partnerInvited,
      setPartnerInvited,
      inviteCode,
      connectPartnerWithCode,
      expenses,
      addExpense,
      editExpense,
      deleteExpense,
      categories,
      addCategory,
      editCategory,
      toggleArchiveCategory,
      buckets,
      addBucket,
      editBucket,
      deleteBucket,
      toggleBucketStatus,
      budgets,
      updateBudget,
      deleteBudget,
      savingsGoals,
      addSavingsGoal,
      contributeToGoal,
      milestones,
      addMilestone,
      recurringExpenses,
      addRecurringExpense,
      deleteRecurringExpense,
      editRecurringExpense,
      logRecurringExpense,
      skipRecurringExpenseForMonth,
      unskipRecurringExpenseForMonth,
      getBalances,
      resetData
    }}>
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};

export const CategoryIcon: React.FC<{ icon: string; size?: number; color?: string; className?: string; style?: React.CSSProperties }> = ({
  icon,
  size = 16,
  color,
  className,
  style
}) => {
  const LucideIcon = (Lucide as any)[icon];
  if (LucideIcon) {
    return <LucideIcon size={size} className={className} style={{ color, ...style }} />;
  }
  return <span className={className} style={{ fontSize: `${size * 0.9}px`, lineHeight: 1, ...style }}>{icon}</span>;
};
