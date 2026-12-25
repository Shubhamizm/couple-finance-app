export const REMINDER_DAY_OPTIONS = [5, 3, 1, 0] as const;

export interface NotificationPrefs {
  expense: boolean;
  recurring: boolean;
  statement_due: boolean;
  budget_alert: boolean;
  savings: boolean;
  system: boolean;
  recurring_days_before: number[];
  statement_days_before: number[];
}

export const DEFAULT_PREFS: NotificationPrefs = {
  expense: true,
  recurring: true,
  statement_due: true,
  budget_alert: true,
  savings: true,
  system: true,
  recurring_days_before: [5, 3, 1],
  statement_days_before: [5, 3, 1, 0],
};

function sanitizeDays(input: unknown, fallback: number[]): number[] {
  if (!Array.isArray(input)) return [...fallback];
  const allowed = new Set<number>(REMINDER_DAY_OPTIONS);
  return Array.from(
    new Set(
      input
        .map((n) => Number(n))
        .filter((n) => Number.isFinite(n) && allowed.has(n))
    )
  ).sort((a, b) => b - a);
}

export function normalizePrefs(raw: unknown): NotificationPrefs {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const boolOr = (val: unknown, fb: boolean) => (typeof val === 'boolean' ? val : fb);
  return {
    expense: boolOr(obj.expense, DEFAULT_PREFS.expense),
    recurring: boolOr(obj.recurring, DEFAULT_PREFS.recurring),
    statement_due: boolOr(obj.statement_due, DEFAULT_PREFS.statement_due),
    budget_alert: boolOr(obj.budget_alert ?? obj.activity, DEFAULT_PREFS.budget_alert),
    savings: boolOr(obj.savings ?? obj.goal, DEFAULT_PREFS.savings),
    system: boolOr(obj.system ?? obj.activity, DEFAULT_PREFS.system),
    recurring_days_before: sanitizeDays(obj.recurring_days_before, DEFAULT_PREFS.recurring_days_before),
    statement_days_before: sanitizeDays(obj.statement_days_before, DEFAULT_PREFS.statement_days_before),
  };
}

export function getTodayIst(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function diffDaysUtc(targetYmd: string, todayYmd: string): number {
  const target = Date.parse(`${targetYmd}T00:00:00Z`);
  const today = Date.parse(`${todayYmd}T00:00:00Z`);
  if (!Number.isFinite(target) || !Number.isFinite(today)) return 999;
  return Math.round((target - today) / (1000 * 60 * 60 * 24));
}

export function matchReminderBucket(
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

export function clampDay(year: number, month1: number, day: number): number {
  const last = new Date(Date.UTC(year, month1, 0)).getUTCDate();
  return Math.max(1, Math.min(day || 1, last));
}

export function formatYmd(year: number, month1: number, day: number): string {
  return `${year}-${String(month1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function resolveHouseholdMemberByRole<T extends { id: string }>(
  members: T[],
  role: 'A' | 'B'
): T | undefined {
  const sorted = [...members].sort((x, y) => x.id.localeCompare(y.id));
  return sorted[role === 'A' ? 0 : 1];
}
