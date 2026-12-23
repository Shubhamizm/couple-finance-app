import { describe, expect, it } from 'vitest';
import type { Expense } from '../../types';
import { getExpenseSplitLabel, getExpenseUserShareDetails } from '../expenseSplitHelpers';

const baseExpense: Expense = {
  id: 'e1',
  amount: 1000,
  title: 'Dinner',
  category: 'cat-dining',
  date: '2026-12-20',
  paidBy: 'A',
  ownership: 'ours',
  visibility: 'shared',
  splitMethod: 'equal',
  splitDetails: { A: 500, B: 500 },
  bucketId: 'b-1',
};

describe('expenseSplitHelpers', () => {
  it('computes 50/50 equal split shares accurately', () => {
    const resA = getExpenseUserShareDetails(baseExpense, { incomeA: 200000, incomeB: 100000, mode: 'income-based' }, 'A', false);
    const resB = getExpenseUserShareDetails(baseExpense, { incomeA: 200000, incomeB: 100000, mode: 'income-based' }, 'B', false);
    expect(resA.userShare).toBe(500);
    expect(resB.userShare).toBe(500);
    expect(getExpenseSplitLabel(baseExpense, 'A', '₹')).toBe('50/50');
  });

  it('computes income-based split shares from household ratio when splitDetails absent', () => {
    const exp: Expense = {
      ...baseExpense,
      splitMethod: 'income',
      splitDetails: { A: 0, B: 0 },
    };
    const resA = getExpenseUserShareDetails(exp, { incomeA: 300000, incomeB: 100000, mode: 'income-based' }, 'A', false);
    const resB = getExpenseUserShareDetails(exp, { incomeA: 300000, incomeB: 100000, mode: 'income-based' }, 'B', false);
    expect(resA.userShare).toBe(750);
    expect(resB.userShare).toBe(250);
  });

  it('attributes 100% to payer for mine ownership and 0% to partner', () => {
    const exp: Expense = {
      ...baseExpense,
      ownership: 'mine',
      visibility: 'private',
      splitMethod: 'exact',
      splitDetails: { A: 1000, B: 0 },
    };
    expect(getExpenseUserShareDetails(exp, { incomeA: 100, incomeB: 100, mode: 'fully-shared' }, 'A', false).userShare).toBe(1000);
    expect(getExpenseUserShareDetails(exp, { incomeA: 100, incomeB: 100, mode: 'fully-shared' }, 'B', false).userShare).toBe(0);
    expect(getExpenseSplitLabel(exp, 'A', '₹')).toBe('Personal');
  });

  it('handles percentage and solo splits cleanly', () => {
    const pctExp: Expense = {
      ...baseExpense,
      splitMethod: 'percentage',
      splitDetails: { A: 70, B: 30 },
    };
    expect(getExpenseUserShareDetails(pctExp, { incomeA: 100, incomeB: 100, mode: 'fully-shared' }, 'A', false).userShare).toBe(700);
    expect(getExpenseUserShareDetails(pctExp, { incomeA: 100, incomeB: 100, mode: 'fully-shared' }, 'B', false).userShare).toBe(300);
    expect(getExpenseUserShareDetails(pctExp, { incomeA: 100, incomeB: 100, mode: 'fully-shared' }, 'A', true).userShare).toBe(1000);
  });
});
