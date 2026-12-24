import type { Account, CardRewardConfig, CardRewardRule, Category, Expense } from '../types';
import { CARD_REWARD_PRESETS } from './cardRewardPresets';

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
  parentCategoryId?: string;
  parentCategoryName?: string;
  title?: string;
  notes?: string;
}

/**
 * Resolves the reward configuration for an account.
 * If explicitly set, uses account.rewardConfig.
 * Otherwise, auto-matches common Indian cards based on card name, or provides a default 1% credit card rate.
 */
export function resolveRewardConfig(account: Account | undefined): CardRewardConfig | undefined {
  if (!account) return undefined;
  if (account.rewardConfig) return account.rewardConfig;

  const nameLower = (account.name || '').toLowerCase().trim();

  if (nameLower.includes('swiggy')) {
    return CARD_REWARD_PRESETS.swiggy_hdfc.config;
  }
  if (nameLower.includes('amazon')) {
    return CARD_REWARD_PRESETS.amazon_pay_icici.config;
  }
  if (nameLower.includes('neu') || (nameLower.includes('tata') && !nameLower.includes('tata cliq'))) {
    if (nameLower.includes('plus')) {
      return CARD_REWARD_PRESETS.tata_neu_plus.config;
    }
    return CARD_REWARD_PRESETS.tata_neu_infinity.config;
  }
  if (nameLower.includes('ace') || (nameLower.includes('axis') && nameLower.includes('ace'))) {
    return CARD_REWARD_PRESETS.axis_ace.config;
  }
  if (nameLower.includes('live') || nameLower.includes('hsbc')) {
    return CARD_REWARD_PRESETS.hsbc_live_plus.config;
  }
  if (nameLower.includes('onecard') || nameLower.includes('one card')) {
    return CARD_REWARD_PRESETS.onecard.config;
  }
  if (nameLower.includes('ixigo') || (nameLower.includes('au') && nameLower.includes('bank'))) {
    return CARD_REWARD_PRESETS.au_ixigo.config;
  }
  if (nameLower.includes('eterna') || nameLower.includes('bob')) {
    return CARD_REWARD_PRESETS.bob_eterna.config;
  }
  if (nameLower.includes('ultimo') || nameLower.includes('phonepe')) {
    return CARD_REWARD_PRESETS.hdfc_ultimo.config;
  }
  if (nameLower.includes('sbi') && nameLower.includes('cashback')) {
    return CARD_REWARD_PRESETS.sbi_cashback.config;
  }
  if (nameLower.includes('scapia')) {
    return CARD_REWARD_PRESETS.scapia.config;
  }

  // Fallback for generic credit cards without preset configured
  if (account.type === 'credit') {
    return {
      presetId: 'custom',
      rewardType: 'cashback',
      unitName: 'Cashback',
      pointValueInInr: 1.0,
      baseRatePercent: 1.0,
      rules: []
    };
  }

  return undefined;
}

/**
 * Checks if a rule matches category by ID or category name keywords.
 */
function matchesCategory(rule: CardRewardRule, catId?: string, catName?: string): boolean {
  if (!rule.categoryIds || rule.categoryIds.length === 0) return false;
  if (catId && rule.categoryIds.includes(catId)) return true;
  if (!catName) return false;

  const name = catName.toLowerCase().trim();
  for (const cid of rule.categoryIds) {
    if (cid.includes('groceries') && (name.includes('grocer') || name.includes('supermarket') || name.includes('vegetable') || name.includes('fruit') || name.includes('kirana') || name.includes('mart') || name.includes('food') || name.includes('ration'))) {
      return true;
    }
    if (cid.includes('dining') && (name.includes('dining') || name.includes('food') || name.includes('restaurant') || name.includes('cafe') || name.includes('coffee') || name.includes('snack') || name.includes('eat') || name.includes('takeout'))) {
      return true;
    }
    if (cid.includes('utilities') && (name.includes('util') || name.includes('bill') || name.includes('electricity') || name.includes('water') || name.includes('gas') || name.includes('broadband') || name.includes('wifi') || name.includes('recharge') || name.includes('dth'))) {
      return true;
    }
    if (cid.includes('shopping') && (name.includes('shop') || name.includes('cloth') || name.includes('retail') || name.includes('apparel') || name.includes('fashion') || name.includes('mall'))) {
      return true;
    }
    if (cid.includes('travel') && (name.includes('travel') || name.includes('flight') || name.includes('hotel') || name.includes('vacation') || name.includes('trip') || name.includes('air') || name.includes('train'))) {
      return true;
    }
    if (cid.includes('ent') && (name.includes('ent') || name.includes('movie') || name.includes('show') || name.includes('cinema') || name.includes('theatre') || name.includes('game') || name.includes('concert'))) {
      return true;
    }
  }

  return false;
}

/**
 * Checks if a rule matches the given expense details based on keywords or categories.
 */
function isRuleMatching(rule: CardRewardRule, details: ExpenseDetails): boolean {
  const titleLower = (details.title || '').toLowerCase().trim();
  const notesLower = (details.notes || '').toLowerCase().trim();
  const catNameLower = (details.categoryName || '').toLowerCase().trim();
  const catId = details.categoryId;

  const isOnlineMarketplaceMerchant = (titleLower.includes('amazon') && !titleLower.includes('fresh') && !titleLower.includes('pantry')) ||
    titleLower.includes('flipkart') ||
    titleLower.includes('myntra') ||
    titleLower.includes('nykaa') ||
    titleLower.includes('ajio') ||
    titleLower.includes('croma');

  const isHsbcExcludedOnlineRule = rule.id === 'dining_groceries_10';
  const isGroceryOrDiningOnlyRule =
    !rule.id.includes('online') &&
    !rule.id.includes('merchants') &&
    !rule.id.includes('5x') &&
    rule.categoryIds &&
    rule.categoryIds.some(cid => cid.includes('grocer') || cid.includes('dining')) &&
    !rule.categoryIds.some(cid => cid.includes('shopping'));

  if (isOnlineMarketplaceMerchant && (isHsbcExcludedOnlineRule || isGroceryOrDiningOnlyRule)) {
    return false;
  }

  // 1. Check direct merchant keyword matches in title or notes FIRST (highest specificity)
  if (rule.keywords && rule.keywords.length > 0) {
    for (const kw of rule.keywords) {
      const kwLower = kw.toLowerCase().trim();
      if (!kwLower) continue;
      if (
        (titleLower && titleLower.includes(kwLower)) || 
        (notesLower && notesLower.includes(kwLower))
      ) {
        return true;
      }
    }
  }

  // 2. Check category matching (including parent category inheritance)
  if (
    matchesCategory(rule, catId, details.categoryName) ||
    matchesCategory(rule, details.parentCategoryId, details.parentCategoryName)
  ) {
    return true;
  }

  // 3. Fallback: Check keywords in category name
  if (rule.keywords && rule.keywords.length > 0) {
    for (const kw of rule.keywords) {
      const kwLower = kw.toLowerCase().trim();
      if (!kwLower) continue;
      if (catNameLower && catNameLower.includes(kwLower)) {
        return true;
      }
    }
  }

  return false;
}

function isExpenseExcluded(config: CardRewardConfig, details: ExpenseDetails): boolean {
  if (config.excludedCategoryIds && config.excludedCategoryIds.length > 0) {
    if (details.categoryId && config.excludedCategoryIds.includes(details.categoryId)) return true;
    if (details.parentCategoryId && config.excludedCategoryIds.includes(details.parentCategoryId)) return true;
  }
  const titleLower = (details.title || '').toLowerCase();
  const notesLower = (details.notes || '').toLowerCase();
  const catNameLower = `${details.categoryName || ''} ${details.parentCategoryName || ''}`.trim().toLowerCase();

  if (config.excludedCategoryIds && catNameLower) {
    for (const cid of config.excludedCategoryIds) {
      if (cid.includes('rent') && catNameLower.includes('rent')) return true;
      if (cid.includes('invest') && catNameLower.includes('invest')) return true;
      if (cid.includes('utilities') && (catNameLower.includes('util') || catNameLower.includes('bill'))) return true;
    }
  }

  if (config.excludedKeywords && config.excludedKeywords.length > 0) {
    for (const kw of config.excludedKeywords) {
      const kwLower = kw.toLowerCase().trim();
      if (!kwLower) continue;
      if (titleLower.includes(kwLower) || notesLower.includes(kwLower) || catNameLower.includes(kwLower)) {
        return true;
      }
    }
  }
  return false;
}

function evaluateExpenseRuleAndRate(
  config: CardRewardConfig,
  details: ExpenseDetails
): { ratePercent: number; bestRule: CardRewardRule | null; isExcluded: boolean } {
  if (isExpenseExcluded(config, details)) {
    return { ratePercent: 0, bestRule: null, isExcluded: true };
  }

  const baseRate = config.baseRatePercent || 0;
  let bestAcceleratedRule: CardRewardRule | null = null;
  let highestAcceleratedRate = baseRate;
  let overrideRule: CardRewardRule | null = null;

  if (config.rules && config.rules.length > 0) {
    for (const rule of config.rules) {
      if (!isRuleMatching(rule, details)) continue;
      if (rule.ratePercent > highestAcceleratedRate) {
        highestAcceleratedRate = rule.ratePercent;
        bestAcceleratedRule = rule;
      } else if (rule.overrideBase && !bestAcceleratedRule) {
        if (!overrideRule || rule.ratePercent < overrideRule.ratePercent) {
          overrideRule = rule;
        }
      }
    }
  }

  if (bestAcceleratedRule) {
    return { ratePercent: highestAcceleratedRate, bestRule: bestAcceleratedRule, isExcluded: false };
  }
  if (overrideRule) {
    return { ratePercent: overrideRule.ratePercent, bestRule: overrideRule, isExcluded: false };
  }
  return { ratePercent: baseRate, bestRule: null, isExcluded: false };
}

/**
 * Calculates the reward points and rupee equivalent for an individual expense on an account.
 */
export function calculateExpenseReward(
  details: ExpenseDetails,
  account: Account | undefined,
  priorMonthExpenses: Expense[] = []
): ExpenseRewardResult {
  if (!account) {
    return {
      points: 0,
      valueInInr: 0,
      ratePercent: 0,
      ruleDescription: '',
      unitName: 'Points'
    };
  }

  const config = resolveRewardConfig(account);
  if (!config) {
    return {
      points: 0,
      valueInInr: 0,
      ratePercent: 0,
      ruleDescription: '',
      unitName: 'Points'
    };
  }

  const pointValue = config.pointValueInInr || 1.0;
  const unitName = config.unitName || 'Points';
  const { ratePercent: highestRate, bestRule, isExcluded } = evaluateExpenseRuleAndRate(config, details);

  if (isExcluded) {
    return {
      points: 0,
      valueInInr: 0,
      ratePercent: 0,
      ruleDescription: 'Excluded category (0% rewards)',
      unitName
    };
  }

  const evalAmount = details.amount > 0 ? details.amount : 0;
  const rawRewardValue = (evalAmount * highestRate) / 100;
  let effectiveRewardValue = rawRewardValue;

  // Handle monthly cap if applicable
  if (bestRule && bestRule.monthlyCap && bestRule.monthlyCap > 0 && evalAmount > 0) {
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
  categoryMap?: Record<string, string>,
  categoriesList?: Category[]
): MonthlyRewardSummary {
  const config = resolveRewardConfig(account);
  if (!account || !config) {
    return {
      totalPoints: 0,
      totalValueInInr: 0,
      unitName: 'Points',
      rewardType: 'points'
    };
  }

  const pointValue = config.pointValueInInr || 1.0;
  const unitName = config.unitName || 'Points';
  const rewardType = config.rewardType || 'cashback';

  const isZeroForexNoRewardCard =
    config.presetId === 'scapia' || config.presetId === 'au_ixigo';

  // Filter to non-settlement expenses charged to this card
  const accountExpenses = monthlyExpenses.filter(
    e =>
      e.accountId === account.id &&
      !e.isSettlement &&
      e.amount > 0 &&
      !(isZeroForexNoRewardCard && e.originalCurrency && e.originalCurrency !== 'INR')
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
    const catObj = categoriesList?.find(c => c.id === exp.category);
    const parentCatObj = catObj?.parentId ? categoriesList?.find(c => c.id === catObj.parentId) : undefined;
    const details: ExpenseDetails = {
      amount: exp.amount,
      categoryId: exp.category,
      categoryName: categoryMap ? categoryMap[exp.category] : catObj?.name,
      parentCategoryId: parentCatObj?.id || catObj?.parentId,
      parentCategoryName: parentCatObj?.name || (catObj?.parentId && categoryMap ? categoryMap[catObj.parentId] : undefined),
      title: exp.title,
      notes: exp.notes
    };

    const { ratePercent: highestRate, bestRule, isExcluded } = evaluateExpenseRuleAndRate(config, details);
    if (isExcluded || highestRate <= 0) continue;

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
 * Features co-branded merchant prioritization (Amazon Pay for Amazon, Swiggy HDFC for Swiggy, etc.).
 */
export function getBestCardRecommendation(
  accounts: Account[],
  details: ExpenseDetails,
  priorMonthExpenses: Expense[] = []
): BestCardRecommendation | null {
  const hasInfo = details.amount > 0 || (details.title && details.title.trim().length > 1) || !!details.categoryId;
  if (!hasInfo) return null;

  const eligibleCards = accounts.filter(
    a => a.status !== 'archived' && (a.type === 'credit' || resolveRewardConfig(a) !== undefined)
  );

  if (eligibleCards.length === 0) return null;

  let bestCard: Account | null = null;
  let bestResult: ExpenseRewardResult | null = null;
  let bestScore = -1;

  // Use benchmark of 1000 if amount is not yet specified
  const evalDetails: ExpenseDetails = {
    ...details,
    amount: details.amount > 0 ? details.amount : 1000
  };

  const titleLower = (details.title || '').toLowerCase().trim();

  for (const card of eligibleCards) {
    const res = calculateExpenseReward(evalDetails, card, priorMonthExpenses);
    const cardNameLower = (card.name || '').toLowerCase();

    // Priority bonus for exact co-branded cards on specific merchants
    let priorityWeight = 0;
    if (titleLower.includes('amazon') && cardNameLower.includes('amazon')) {
      priorityWeight = 20;
    } else if (titleLower.includes('swiggy') && cardNameLower.includes('swiggy')) {
      priorityWeight = 20;
    } else if ((titleLower.includes('neu') || titleLower.includes('tata') || titleLower.includes('bigbasket') || titleLower.includes('croma')) && cardNameLower.includes('neu')) {
      priorityWeight = 20;
    } else if ((titleLower.includes('gpay') || titleLower.includes('google pay') || titleLower.includes('bill')) && cardNameLower.includes('ace')) {
      priorityWeight = 20;
    } else if ((titleLower.includes('zomato') || titleLower.includes('blinkit') || titleLower.includes('zepto')) && cardNameLower.includes('live')) {
      priorityWeight = 20;
    } else if (titleLower.includes('scapia') && cardNameLower.includes('scapia')) {
      priorityWeight = 20;
    } else if (titleLower.includes('phonepe') && cardNameLower.includes('ultimo')) {
      priorityWeight = 20;
    }

    const currentScore = (res.ratePercent * 1000) + priorityWeight;

    if (!bestResult || currentScore > bestScore || (currentScore === bestScore && res.valueInInr > bestResult.valueInInr)) {
      bestResult = res;
      bestCard = card;
      bestScore = currentScore;
    }
  }

  if (bestCard && bestResult && bestResult.ratePercent > 0) {
    const actualResult = details.amount > 0 
      ? bestResult 
      : { ...bestResult, valueInInr: 0, points: 0 };

    return {
      account: bestCard,
      result: actualResult
    };
  }

  return null;
}
