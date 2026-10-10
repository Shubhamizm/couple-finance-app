import type { Account, CardRewardRule, Expense } from '../types';

export interface ExpenseRewardResult {
  points: number;
  valueInInr: number;
  ratePercent: number;
  ruleDescription: string;
  unitName: string;
}

export interface BestCardRecommendation {
  account: Account;
  result: ExpenseRewardResult;
}

export interface MonthlyRewardSummary {
  totalPoints: number;
  totalValueInInr: number;
  unitName: string;
  rewardType: string;
}

interface ExpenseDetails {
  amount: number;
  categoryId?: string;
  categoryName?: string;
  title?: string;
  notes?: string;
}

/**
 * Checks if a rule matches the given expense details based on keywords or categories.
 */
function isRuleMatching(rule: CardRewardRule, details: ExpenseDetails): boolean {
  const titleLower = (details.title || '').toLowerCase();
  const notesLower = (details.notes || '').toLowerCase();
  const catNameLower = (details.categoryName || '').toLowerCase();
  const catId = details.categoryId;

  // Check category ID match
  if (rule.categoryIds && rule.categoryIds.length > 0) {
    if (catId && rule.categoryIds.includes(catId)) {
      return true;
    }
  }

  // Check keyword matches in title, notes, or category name
  if (rule.keywords && rule.keywords.length > 0) {
    for (const kw of rule.keywords) {
      const kwLower = kw.toLowerCase();
      if (
        titleLower.includes(kwLower) || 
        notesLower.includes(kwLower) || 
        catNameLower.includes(kwLower)
      ) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Calculates the reward points and rupee equivalent for an individual expense on an account.
 */
export function calculateExpenseReward(
  details: ExpenseDetails,
  account: Account | undefined,
  priorMonthExpenses: Expense[] = []
): ExpenseRewardResult {
  if (!account || !account.rewardConfig || details.amount <= 0) {
    return {
      points: 0,
      valueInInr: 0,
      ratePercent: 0,
      ruleDescription: '',
      unitName: 'Points'
    };
  }

  const config = account.rewardConfig;
  const baseRate = config.baseRatePercent || 0;
  const pointValue = config.pointValueInInr || 1.0;
  const unitName = config.unitName || 'Points';

  // Find all matching rules and pick the one with highest rate
  let bestRule: CardRewardRule | null = null;
  let highestRate = baseRate;

  if (config.rules && config.rules.length > 0) {
    for (const rule of config.rules) {
      if (isRuleMatching(rule, details)) {
        if (rule.ratePercent > highestRate) {
          highestRate = rule.ratePercent;
          bestRule = rule;
        }
      }
    }
  }

  // Raw reward value in INR
  const rawRewardValue = (details.amount * highestRate) / 100;
  let effectiveRewardValue = rawRewardValue;

  // Handle monthly cap if applicable
  if (bestRule && bestRule.monthlyCap && bestRule.monthlyCap > 0) {
    let accumulatedValue = 0;
    if (priorMonthExpenses.length > 0) {
      for (const exp of priorMonthExpenses) {
        if (exp.accountId === account.id && !exp.isSettlement) {
          if (isRuleMatching(bestRule, {
            amount: exp.amount,
            categoryId: exp.category,
            title: exp.title,
            notes: exp.notes
          })) {
            accumulatedValue += (exp.amount * bestRule.ratePercent) / 100;
          }
        }
      }
    }

    const remainingCap = Math.max(0, bestRule.monthlyCap - accumulatedValue);
    effectiveRewardValue = Math.min(rawRewardValue, remainingCap);
  }

  const effectivePoints = pointValue > 0 ? effectiveRewardValue / pointValue : effectiveRewardValue;

  return {
    points: Math.round(effectivePoints * 100) / 100,
    valueInInr: Math.round(effectiveRewardValue * 100) / 100,
    ratePercent: highestRate,
    ruleDescription: bestRule ? bestRule.description : `${highestRate}% base rewards`,
    unitName
  };
}

/**
 * Calculates total rewards accumulated on an account for a given list of monthly expenses.
 */
export function calculateMonthlyAccountRewards(
  account: Account,
  monthlyExpenses: Expense[],
  categoryMap?: Record<string, string>
): MonthlyRewardSummary {
  if (!account || !account.rewardConfig) {
    return {
      totalPoints: 0,
      totalValueInInr: 0,
      unitName: 'Points',
      rewardType: 'points'
    };
  }

  const config = account.rewardConfig;
  const pointValue = config.pointValueInInr || 1.0;
  const unitName = config.unitName || 'Points';
  const rewardType = config.rewardType || 'cashback';

  // Filter to non-settlement expenses charged to this card
  const accountExpenses = monthlyExpenses.filter(
    e => e.accountId === account.id && !e.isSettlement && e.amount > 0
  );

  if (accountExpenses.length === 0) {
    return {
      totalPoints: 0,
      totalValueInInr: 0,
      unitName,
      rewardType
    };
  }

  // Track rule accumulations for caps
  const ruleAccumulator: Record<string, number> = {};
  let totalValueInInr = 0;

  for (const exp of accountExpenses) {
    const details: ExpenseDetails = {
      amount: exp.amount,
      categoryId: exp.category,
      categoryName: categoryMap ? categoryMap[exp.category] : undefined,
      title: exp.title,
      notes: exp.notes
    };

    // Find best rule
    let bestRule: CardRewardRule | null = null;
    let highestRate = config.baseRatePercent || 0;

    if (config.rules && config.rules.length > 0) {
      for (const rule of config.rules) {
        if (isRuleMatching(rule, details)) {
          if (rule.ratePercent > highestRate) {
            highestRate = rule.ratePercent;
            bestRule = rule;
          }
        }
      }
    }

    const rawValue = (exp.amount * highestRate) / 100;
    let effectiveValue = rawValue;

    if (bestRule && bestRule.monthlyCap && bestRule.monthlyCap > 0) {
      const currentAcc = ruleAccumulator[bestRule.id] || 0;
      const remaining = Math.max(0, bestRule.monthlyCap - currentAcc);
      effectiveValue = Math.min(rawValue, remaining);
      ruleAccumulator[bestRule.id] = currentAcc + effectiveValue;
    }

    totalValueInInr += effectiveValue;
  }

  const totalPoints = pointValue > 0 ? totalValueInInr / pointValue : totalValueInInr;

  return {
    totalPoints: Math.round(totalPoints),
    totalValueInInr: Math.round(totalValueInInr),
    unitName,
    rewardType
  };
}

/**
 * Evaluates all active credit accounts to recommend the card with the highest reward for this expense.
 */
export function getBestCardRecommendation(
  accounts: Account[],
  details: ExpenseDetails,
  priorMonthExpenses: Expense[] = []
): BestCardRecommendation | null {
  if (details.amount <= 0) return null;

  const eligibleCards = accounts.filter(
    a => a.status !== 'archived' && a.type === 'credit' && a.rewardConfig
  );

  if (eligibleCards.length === 0) return null;

  let bestCard: Account | null = null;
  let bestResult: ExpenseRewardResult | null = null;

  for (const card of eligibleCards) {
    const res = calculateExpenseReward(details, card, priorMonthExpenses);
    if (!bestResult || res.valueInInr > bestResult.valueInInr) {
      bestResult = res;
      bestCard = card;
    } else if (res.valueInInr === bestResult.valueInInr && res.ratePercent > bestResult.ratePercent) {
      bestResult = res;
      bestCard = card;
    }
  }

  if (bestCard && bestResult && bestResult.valueInInr > 0) {
    return {
      account: bestCard,
      result: bestResult
    };
  }

  return null;
}
