export const REMINDER_DAY_OPTIONS = [5, 3, 1, 0] as const;

export interface NotificationPreferences {
  expense: boolean;
  recurring: boolean;
  statement_due: boolean;
  budget_alert: boolean;
  savings: boolean;
  system: boolean;
  recurring_days_before: number[];
  statement_days_before: number[];
}

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  expense: true,
  recurring: true,
  statement_due: true,
  budget_alert: true,
  savings: true,
  system: true,
  recurring_days_before: [5, 3, 1],
  statement_days_before: [5, 3, 1, 0],
};

export function sanitizeReminderDays(input: unknown, fallback: number[]): number[] {
  if (!Array.isArray(input)) return [...fallback];
  const allowed = new Set<number>(REMINDER_DAY_OPTIONS);
  const cleaned = Array.from(
    new Set(
      input
        .map((n) => Number(n))
        .filter((n) => Number.isFinite(n) && allowed.has(n))
    )
  ).sort((a, b) => b - a);
  return cleaned;
}

export function normalizeNotificationPreferences(raw: unknown): NotificationPreferences {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const boolOrDefault = (val: unknown, fallback: boolean) =>
    typeof val === 'boolean' ? val : fallback;

  return {
    expense: boolOrDefault(obj.expense, DEFAULT_NOTIFICATION_PREFERENCES.expense),
    recurring: boolOrDefault(obj.recurring, DEFAULT_NOTIFICATION_PREFERENCES.recurring),
    statement_due: boolOrDefault(obj.statement_due, DEFAULT_NOTIFICATION_PREFERENCES.statement_due),
    budget_alert: boolOrDefault(
      obj.budget_alert ?? obj.activity,
      DEFAULT_NOTIFICATION_PREFERENCES.budget_alert
    ),
    savings: boolOrDefault(obj.savings ?? obj.goal, DEFAULT_NOTIFICATION_PREFERENCES.savings),
    system: boolOrDefault(obj.system ?? obj.activity, DEFAULT_NOTIFICATION_PREFERENCES.system),
    recurring_days_before: sanitizeReminderDays(
      obj.recurring_days_before,
      DEFAULT_NOTIFICATION_PREFERENCES.recurring_days_before
    ),
    statement_days_before: sanitizeReminderDays(
      obj.statement_days_before,
      DEFAULT_NOTIFICATION_PREFERENCES.statement_days_before
    ),
  };
}

export function getTodayInTimeZone(date: Date = new Date(), timeZone = 'Asia/Kolkata'): string {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return fmt.format(date);
}

export function diffDaysUtc(targetYmd: string, todayYmd: string): number {
  const target = Date.parse(`${targetYmd}T00:00:00Z`);
  const today = Date.parse(`${todayYmd}T00:00:00Z`);
  if (!Number.isFinite(target) || !Number.isFinite(today)) return 999;
  return Math.round((target - today) / (1000 * 60 * 60 * 24));
}

export function findMatchedReminderBucket(
  daysLeft: number,
  configuredDays: number[],
  lastRemindedDays: number | null | undefined
): number | null {
  if (!Array.isArray(configuredDays) || configuredDays.length === 0) return null;
  const matched = configuredDays.find((d) => d === daysLeft);
  if (matched === undefined) return null;
  if (lastRemindedDays !== null && lastRemindedDays !== undefined && lastRemindedDays <= matched) {
    return null;
  }
  return matched;
}

export function toggleReminderDay(days: number[], day: number): number[] {
  const set = new Set(days);
  if (set.has(day)) {
    // Keep at least 1 selected day while reminder toggle is enabled
    if (set.size <= 1) return Array.from(set).sort((a, b) => b - a);
    set.delete(day);
  } else {
    set.add(day);
  }
  return Array.from(set).sort((a, b) => b - a);
}

export function formatReminderDayLabel(day: number): string {
  if (day === 0) return 'Same day';
  if (day === 1) return '1 day';
  return `${day} days`;
}
