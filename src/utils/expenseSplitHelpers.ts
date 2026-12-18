import type { Expense, Household } from '../types';

/**
 * Formats a concise human-readable label for how an expense is split.
 */
export function getExpenseSplitLabel(
  expense: Pick<Expense, 'ownership' | 'splitMethod' | 'splitDetails' | 'amount'>,
  currentUser: 'A' | 'B',
  currencySign: string,
): string {
  if (expense.ownership === 'mine') return 'Personal';
  if (expense.splitMethod === 'equal') return '50/50';
  if (expense.splitMethod === 'income') return 'Income';
  if (expense.splitMethod === 'percentage' && expense.splitDetails) {
    const total = expense.amount;
    if (total > 0) {
      const pctA = Math.round((expense.splitDetails.A / total) * 100);
      const pctB = 100 - pctA;
      return `${pctA}/${pctB}`;
    }
    return 'Custom';
  }
  if (expense.splitMethod === 'none') return 'No Split';
  if (expense.splitMethod === 'exact' && expense.splitDetails) {
    const userShare = expense.splitDetails[currentUser] || 0;
    return `My share: ${currencySign}${Math.round(userShare).toLocaleString()}`;
  }
  return 'Split';
}

/**
 * Calculates the current user's effective share (and original-currency share) of an expense.
 */
export function getExpenseUserShareDetails(
  expense: Expense,
  household: Pick<Household, 'incomeA' | 'incomeB' | 'mode'>,
  currentUser: 'A' | 'B',
  isSolo: boolean,
): { hasSplit: boolean; userShare: number; userOriginalShare?: number; userRatio?: number } {
  if (isSolo || expense.isSettlement) {
    return { hasSplit: false, userShare: expense.amount, userOriginalShare: expense.originalAmount };
  }

  const isSplitActive =
    expense.ownership === 'ours' ||
    (expense.splitMethod && expense.splitMethod !== 'none' && expense.ownership !== 'mine');

  if (!isSplitActive) {
    const userIsPayer = expense.paidBy === currentUser;
    const isMine = expense.ownership === 'mine';
    const isPartner = expense.ownership === 'partner';

    let userShare = expense.amount;
    if (isMine) {
      userShare = userIsPayer ? expense.amount : 0;
    } else if (isPartner) {
      userShare = userIsPayer ? 0 : expense.amount;
    } else {
      userShare = userIsPayer ? expense.amount : 0;
    }

    return {
      hasSplit: false,
      userShare,
      userOriginalShare:
        expense.originalAmount !== undefined
          ? (userShare / (expense.amount || 1)) * expense.originalAmount
          : undefined,
    };
  }

  let shareA = 0;
  let shareB = 0;
  const amount = expense.amount;
  const totalIncome = (household.incomeA || 0) + (household.incomeB || 0);
  const shareRatioA = totalIncome > 0 ? (household.incomeA || 0) / totalIncome : 0.5;
  const shareRatioB = totalIncome > 0 ? (household.incomeB || 0) / totalIncome : 0.5;

  if (expense.splitMethod === 'equal') {
    shareA = amount * 0.5;
    shareB = amount * 0.5;
  } else if (expense.splitMethod === 'income') {
    const extA = expense.splitDetails?.A;
    const extB = expense.splitDetails?.B;
    const totalDetails = extA !== undefined && extB !== undefined ? extA + extB : 0;
    if (totalDetails > 0) {
      shareA = amount * (extA! / totalDetails);
      shareB = amount * (extB! / totalDetails);
    } else {
      shareA = amount * shareRatioA;
      shareB = amount * shareRatioB;
    }
  } else if (expense.splitMethod === 'percentage' && expense.splitDetails) {
    shareA = amount * ((expense.splitDetails.A ?? 50) / 100);
    shareB = amount * ((expense.splitDetails.B ?? 50) / 100);
  } else if (expense.splitMethod === 'exact' && expense.splitDetails) {
    const extA = expense.splitDetails.A ?? 0;
    const extB = expense.splitDetails.B ?? 0;
    const totalExact = extA + extB;
    if (totalExact === amount || totalExact === 0) {
      shareA = extA;
      shareB = extB;
    } else {
      shareA = amount * (extA / totalExact);
      shareB = amount * (extB / totalExact);
    }
  } else if (expense.splitMethod === 'none') {
    if (expense.paidBy === 'A') {
      shareA = amount;
    } else {
      shareB = amount;
    }
  } else if (household.mode === 'income-based') {
    shareA = amount * shareRatioA;
    shareB = amount * shareRatioB;
  } else {
    shareA = amount * 0.5;
    shareB = amount * 0.5;
  }

  const userShare = currentUser === 'A' ? shareA : shareB;
  const userRatio = amount > 0 ? userShare / amount : 0;
  const userOriginalShare =
    expense.originalAmount !== undefined
      ? Math.round(expense.originalAmount * userRatio * 100) / 100
      : undefined;

  return {
    hasSplit: true,
    userShare: Math.round(userShare * 100) / 100,
    userOriginalShare,
    userRatio,
  };
}
