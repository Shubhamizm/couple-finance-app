import { describe, expect, it } from 'vitest';
import type { Account, Category, Expense } from '../../types';
import { calculateExpenseReward, calculateMonthlyAccountRewards } from '../cardRewardEngine';
import { CARD_REWARD_PRESETS } from '../cardRewardPresets';

const mkCard = (id: string, name: string, presetKey: keyof typeof CARD_REWARD_PRESETS): Account => ({
  id,
  name,
  type: 'credit',
  owner: 'A',
  color: '#000000',
  icon: '💳',
  status: 'active',
  rewardConfig: CARD_REWARD_PRESETS[presetKey].config,
});

describe('cardRewardEngine', () => {
  it('enforces AU ixigo 1.25% base and 0.25% utility overrideBase', () => {
    const card = mkCard('au', 'Au Ixigo', 'au_ixigo');
    const general = calculateExpenseReward({ amount: 2000, title: 'Dinner' }, card);
    expect(general.ratePercent).toBe(1.25);
    expect(general.valueInInr).toBe(25);
    expect(general.points).toBe(100);

    const utility = calculateExpenseReward({ amount: 2000, title: 'Airtel', categoryId: 'cat-utilities', categoryName: 'Utilities' }, card);
    expect(utility.ratePercent).toBe(0.25);
    expect(utility.valueInInr).toBe(5);
  });

  it('caps HSBC Live+ accelerated 10% at 1200/mo and excludes Amazon/Flipkart to 1.5% base', () => {
    const card = mkCard('hsbc', 'HSBC Live', 'hsbc_live_plus');
    const amazon = calculateExpenseReward({ amount: 2000, title: 'Amazon', categoryName: 'Shopping' }, card);
    expect(amazon.ratePercent).toBe(1.5);
    expect(amazon.valueInInr).toBe(30);

    const expenses: Expense[] = [
      {
        id: '1',
        amount: 10000,
        title: 'Swiggy',
        category: 'cat-dining',
        date: '2026-12-01',
        paidBy: 'A',
        ownership: 'ours',
        visibility: 'shared',
        splitMethod: 'equal',
        splitDetails: { A: 5000, B: 5000 },
        bucketId: 'b-1',
        accountId: 'hsbc',
      },
      {
        id: '2',
        amount: 5000,
        title: 'Zomato',
        category: 'cat-dining',
        date: '2026-12-05',
        paidBy: 'A',
        ownership: 'ours',
        visibility: 'shared',
        splitMethod: 'equal',
        splitDetails: { A: 2500, B: 2500 },
        bucketId: 'b-1',
        accountId: 'hsbc',
      },
    ];
    const monthly = calculateMonthlyAccountRewards(card, expenses, { 'cat-dining': 'Dining Out' });
    expect(monthly.totalValueInInr).toBe(1200);
  });

  it('inherits parent category rules when expense uses a subcategory', () => {
    const card = mkCard('hsbc', 'HSBC Live', 'hsbc_live_plus');
    const cats: Category[] = [
      { id: 'p-util', name: 'Utilities', icon: '🧾', color: '#eab308', isArchived: false },
      { id: 'c-water', name: 'Water', icon: '💧', color: '#eab308', isArchived: false, parentId: 'p-util' },
    ];
    const expenses: Expense[] = [
      {
        id: 'w1',
        amount: 1000,
        title: 'BWSSB',
        category: 'c-water',
        date: '2026-12-10',
        paidBy: 'A',
        ownership: 'ours',
        visibility: 'shared',
        splitMethod: 'equal',
        splitDetails: { A: 500, B: 500 },
        bucketId: 'b-1',
        accountId: 'hsbc',
      },
    ];
    const monthly = calculateMonthlyAccountRewards(card, expenses, { 'p-util': 'Utilities', 'c-water': 'Water' }, cats);
    expect(monthly.totalValueInInr).toBe(100);
  });

  it('calculates Scapia Coins at 0.20 INR and 1% override on UPI', () => {
    const card = mkCard('scapia', 'Scapia', 'scapia');
    const visa = calculateExpenseReward({ amount: 1000, title: 'Duty Free' }, card);
    expect(visa.valueInInr).toBe(20);
    expect(visa.points).toBe(100);

    const upi = calculateExpenseReward({ amount: 1000, title: 'UPI Coffee' }, card);
    expect(upi.ratePercent).toBe(1);
    expect(upi.valueInInr).toBe(10);
    expect(upi.points).toBe(50);
  });
});
