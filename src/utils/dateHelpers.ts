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

