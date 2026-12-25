import { describe, expect, it } from 'vitest';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  diffDaysUtc,
  findMatchedReminderBucket,
  formatReminderDayLabel,
  normalizeNotificationPreferences,
  sanitizeReminderDays,
  toggleReminderDay,
} from '../notificationPreferences';

describe('notificationPreferences', () => {
  it('normalizes legacy goal/activity preference keys cleanly', () => {
    const prefs = normalizeNotificationPreferences({
      expense: false,
      goal: false,
      activity: false,
      recurring_days_before: [1, 5, 99, 5],
    });
    expect(prefs.expense).toBe(false);
    expect(prefs.savings).toBe(false);
    expect(prefs.budget_alert).toBe(false);
    expect(prefs.system).toBe(false);
    expect(prefs.recurring).toBe(true);
    expect(prefs.statement_due).toBe(true);
    expect(prefs.recurring_days_before).toEqual([5, 1]);
    expect(prefs.statement_days_before).toEqual(DEFAULT_NOTIFICATION_PREFERENCES.statement_days_before);
  });

  it('sanitizes and orders reminder days descending', () => {
    expect(sanitizeReminderDays([0, 3, 7, 1, '5', -1], [3])).toEqual([5, 3, 1, 0]);
    expect(sanitizeReminderDays('bad', [5, 1])).toEqual([5, 1]);
  });

  it('toggles reminder days while keeping at least one active day', () => {
    expect(toggleReminderDay([5, 3, 1], 3)).toEqual([5, 1]);
    expect(toggleReminderDay([5, 1], 0)).toEqual([5, 1, 0]);
    expect(toggleReminderDay([1], 1)).toEqual([1]);
  });

  it('matches reminder day buckets and prevents duplicate sends', () => {
    expect(findMatchedReminderBucket(5, [5, 3, 1, 0], null)).toBe(5);
    expect(findMatchedReminderBucket(5, [5, 3, 1, 0], 5)).toBe(null);
    expect(findMatchedReminderBucket(3, [5, 3, 1, 0], 5)).toBe(3);
    expect(findMatchedReminderBucket(4, [5, 3, 1, 0], 5)).toBe(null);
    expect(findMatchedReminderBucket(0, [5, 3, 1], null)).toBe(null);
    expect(findMatchedReminderBucket(0, [5, 3, 1, 0], 1)).toBe(0);
  });

  it('computes UTC day diffs and human labels', () => {
    expect(diffDaysUtc('2026-12-30', '2026-12-25')).toBe(5);
    expect(diffDaysUtc('2026-12-25', '2026-12-25')).toBe(0);
    expect(diffDaysUtc('2026-12-24', '2026-12-25')).toBe(-1);
    expect(formatReminderDayLabel(0)).toBe('Same day');
    expect(formatReminderDayLabel(1)).toBe('1 day');
    expect(formatReminderDayLabel(5)).toBe('5 days');
  });
});
