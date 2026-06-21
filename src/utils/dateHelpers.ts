/**
 * Helper to get the formatted due date based on a day of the month.
 */
export const getFormattedDueDateOnly = (dueDateDay: number) => {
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

/**
 * Helper to calculate how many days are remaining until a due date.
 */
export const getDaysRemainingOnly = (dueDateDay: number) => {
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
