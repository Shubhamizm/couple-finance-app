/**
 * Helper to get the formatted due date based on a day of the month and optional target month.
 */
export const getFormattedDueDateOnly = (dueDateDay: number, targetMonthStr?: string) => {
  let year: number;
  let month: number;
  if (targetMonthStr) {
    const [y, m] = targetMonthStr.split('-');
    year = parseInt(y);
    month = parseInt(m) - 1;
  } else {
    const now = new Date();
    year = now.getFullYear();
    month = now.getMonth();
    if (now.getDate() > dueDateDay) {
      month += 1;
      if (month > 11) {
        month = 0;
        year += 1;
      }
    }
  }
  const dueDateObj = new Date(year, month, dueDateDay);
  const options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' };
  return dueDateObj.toLocaleDateString('en-US', options);
};

/**
 * Helper to calculate how many days are remaining until a due date.
 */
export const getDaysRemainingOnly = (dueDateDay: number, targetMonthStr?: string) => {
  let year: number;
  let month: number;
  if (targetMonthStr) {
    const [y, m] = targetMonthStr.split('-');
    year = parseInt(y);
    month = parseInt(m) - 1;
  } else {
    const now = new Date();
    year = now.getFullYear();
    month = now.getMonth();
    if (now.getDate() > dueDateDay) {
      month += 1;
      if (month > 11) {
        month = 0;
        year += 1;
      }
    }
  }
  const now = new Date();
  const dueDateObj = new Date(year, month, dueDateDay);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffTime = dueDateObj.getTime() - startOfToday.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays === 0 ? 'Today' : diffDays === 1 ? 'Tomorrow' : diffDays < 0 ? `Overdue by ${Math.abs(diffDays)} days` : `${diffDays} days remaining`;
};

/**
 * Helper to get the next month string in YYYY-MM format.
 */
export const getNextMonthStr = (monthStr: string): string => {
  const [y, m] = monthStr.split('-');
  let year = parseInt(y);
  let month = parseInt(m);
  month += 1;
  if (month > 12) {
    month = 1;
    year += 1;
  }
  return `${year}-${String(month).padStart(2, '0')}`;
};

/**
 * Helper to get user's local date string formatted as YYYY-MM-DD.
 */
export const getLocalDateString = (d: Date = new Date()): string => {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

/**
 * Helper to get user's local yesterday date string formatted as YYYY-MM-DD.
 */
export const getYesterdayLocalDateString = (): string => {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  return getLocalDateString(yesterday);
};

interface RecurringDateLike {
  id?: string;
  title: string;
  frequency: 'daily' | 'weekly' | 'biweekly' | 'monthly' | 'quarterly' | 'yearly';
  dueDateDay: number;
  dueDate?: string;
  skippedMonths?: string[];
}

interface ExpenseDateLike {
  date: string;
  title: string;
  recurringExpenseId?: string;
}

const clampDayInMonth = (year: number, month0: number, day: number): number => {
  const daysInMonth = new Date(year, month0 + 1, 0).getDate();
  return Math.max(1, Math.min(day || 1, daysInMonth));
};

const addMonthsClamped = (year: number, month0: number, day: number, monthsToAdd: number): Date => {
  const total = year * 12 + month0 + monthsToAdd;
  const nextYear = Math.floor(total / 12);
  const nextMonth0 = total % 12;
  return new Date(nextYear, nextMonth0, clampDayInMonth(nextYear, nextMonth0, day));
};

export const isRecurringPaidForMonth = (
  re: Pick<RecurringDateLike, 'id' | 'title'>,
  expenses: ExpenseDateLike[],
  monthStr: string
): boolean => {
  const reTitleLower = re.title.toLowerCase();
  return expenses.some(
    (e) =>
      e.date?.startsWith(monthStr) &&
      (e.recurringExpenseId === re.id ||
        (!e.recurringExpenseId &&
          (e.title.toLowerCase().includes(reTitleLower) || reTitleLower.includes(e.title.toLowerCase()))))
  );
};

const resolveRecurringAnchor = (
  re: RecurringDateLike,
  expenses: ExpenseDateLike[],
  referenceDate: Date
): { year: number; month0: number; day: number; hasExplicitDate: boolean } => {
  if (re.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(re.dueDate)) {
    const [yStr, mStr, dStr] = re.dueDate.split('-');
    return {
      year: parseInt(yStr, 10),
      month0: parseInt(mStr, 10) - 1,
      day: parseInt(dStr, 10) || re.dueDateDay,
      hasExplicitDate: true,
    };
  }
  const reTitleLower = re.title.toLowerCase();
  const matching = expenses
    .filter(
      (e) =>
        e.date &&
        /^\d{4}-\d{2}-\d{2}$/.test(e.date) &&
        (e.recurringExpenseId === re.id ||
          e.title.toLowerCase().includes(reTitleLower) ||
          reTitleLower.includes(e.title.toLowerCase()))
    )
    .sort((a, b) => b.date.localeCompare(a.date));

  if (matching.length > 0) {
    const [yStr, mStr] = matching[0].date.split('-');
    return {
      year: parseInt(yStr, 10),
      month0: parseInt(mStr, 10) - 1,
      day: re.dueDateDay,
      hasExplicitDate: false,
    };
  }

  return {
    year: referenceDate.getFullYear(),
    month0: referenceDate.getMonth(),
    day: re.dueDateDay,
    hasExplicitDate: false,
  };
};

/**
 * Returns true when a recurring commitment is scheduled for `targetMonthStr` (`YYYY-MM`),
 * respecting yearly (every 12 months) and quarterly (every 3 months) schedules.
 */
export const isRecurringDueInMonth = (
  re: RecurringDateLike,
  targetMonthStr: string,
  expenses: ExpenseDateLike[],
  referenceDate: Date = new Date()
): boolean => {
  if (re.frequency !== 'yearly' && re.frequency !== 'quarterly') {
    return true;
  }
  if (!targetMonthStr || !/^\d{4}-\d{2}$/.test(targetMonthStr)) return true;

  const [tyStr, tmStr] = targetMonthStr.split('-');
  const targetTotalMonths = parseInt(tyStr, 10) * 12 + (parseInt(tmStr, 10) - 1);
  const anchor = resolveRecurringAnchor(re, expenses, referenceDate);
  const anchorTotalMonths = anchor.year * 12 + anchor.month0;
  const stepMonths = re.frequency === 'yearly' ? 12 : 3;

  if (anchor.hasExplicitDate && targetTotalMonths < anchorTotalMonths) {
    return false;
  }

  const diff = targetTotalMonths - anchorTotalMonths;
  return ((diff % stepMonths) + stepMonths) % stepMonths === 0;
};

/**
 * Computes the true next due date and formatted labels for any recurring frequency
 * (monthly, quarterly, yearly, etc.), advancing by 12 months for yearly plans once paid/passed.
 */
export const getNextRecurringDueInfo = (
  re: RecurringDateLike,
  expenses: ExpenseDateLike[],
  referenceDate: Date = new Date()
): {
  dueDate: Date;
  targetMonthStr: string;
  formattedDueDate: string;
  daysRemainingText: string;
  daysUntil: number;
  isDueCurrentMonth: boolean;
} => {
  const stepMonths = re.frequency === 'yearly' ? 12 : re.frequency === 'quarterly' ? 3 : 1;
  const currentMonthStr = `${referenceDate.getFullYear()}-${String(referenceDate.getMonth() + 1).padStart(2, '0')}`;
  const anchor = resolveRecurringAnchor(re, expenses, referenceDate);

  let candidate = addMonthsClamped(anchor.year, anchor.month0, anchor.day, 0);
  for (let i = 0; i < 60; i++) {
    const candMonthStr = `${candidate.getFullYear()}-${String(candidate.getMonth() + 1).padStart(2, '0')}`;
    const isPaid = isRecurringPaidForMonth(re, expenses, candMonthStr);
    const isSkipped = !!re.skippedMonths?.includes(candMonthStr);
    const isBeforeCurrentMonth = candMonthStr < currentMonthStr;

    if (!isPaid && !isSkipped && !isBeforeCurrentMonth) {
      break;
    }
    candidate = addMonthsClamped(candidate.getFullYear(), candidate.getMonth(), anchor.day, stepMonths);
  }

  const targetMonthStr = `${candidate.getFullYear()}-${String(candidate.getMonth() + 1).padStart(2, '0')}`;
  const includeYear = candidate.getFullYear() !== referenceDate.getFullYear();
  const formattedDueDate = candidate.toLocaleDateString(
    'en-US',
    includeYear ? { day: 'numeric', month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' }
  );

  const startOfToday = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
  const diffDays = Math.ceil((candidate.getTime() - startOfToday.getTime()) / (1000 * 60 * 60 * 24));
  const daysRemainingText =
    diffDays === 0
      ? 'Today'
      : diffDays === 1
        ? 'Tomorrow'
        : diffDays < 0
          ? `Overdue by ${Math.abs(diffDays)} days`
          : `${diffDays} days remaining`;

  return {
    dueDate: candidate,
    targetMonthStr,
    formattedDueDate,
    daysRemainingText,
    daysUntil: diffDays,
    isDueCurrentMonth: targetMonthStr === currentMonthStr,
  };
};

export const isPersonalRecurring = (re: { ownership?: string }): boolean =>
  re.ownership === 'mine' || re.ownership === 'partner';

export const isRecurringVisibleToUser = (
  re: { ownership?: string; paidBy?: 'A' | 'B' },
  currentUser: 'A' | 'B'
): boolean => !isPersonalRecurring(re) || re.paidBy === currentUser;

