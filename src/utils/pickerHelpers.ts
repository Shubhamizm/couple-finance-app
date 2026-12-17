/**
 * Builds usage-frequency counts and returns quick-pick items
 * (selected item first, followed by highest-frequency items, limited to `maxCount`).
 */
export function buildFrequencyMap<T>(
  records: T[],
  getKey: (record: T) => string | undefined,
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const record of records) {
    const key = getKey(record);
    if (key) {
      counts[key] = (counts[key] || 0) + 1;
    }
  }
  return counts;
}

export function sortByFrequency<T extends { id: string; name: string }>(
  items: T[],
  selectedId: string,
  frequencyMap: Record<string, number>,
  priorityId?: string,
): T[] {
  return [...items].sort((a, b) => {
    if (a.id === selectedId) return -1;
    if (b.id === selectedId) return 1;
    if (priorityId) {
      if (a.id === priorityId) return -1;
      if (b.id === priorityId) return 1;
    }
    const diff = (frequencyMap[b.id] || 0) - (frequencyMap[a.id] || 0);
    if (diff !== 0) return diff;
    return a.name.localeCompare(b.name);
  });
}

export function getQuickPickSlice<T extends { id: string; name: string }>(
  items: T[],
  selectedId: string,
  frequencyMap: Record<string, number>,
  maxCount = 4,
  priorityId?: string,
): { quickItems: T[]; hasMore: boolean; totalCount: number } {
  const sorted = sortByFrequency(items, selectedId, frequencyMap, priorityId);
  const hasMore = sorted.length > maxCount;
  return {
    quickItems: hasMore ? sorted.slice(0, maxCount) : sorted,
    hasMore,
    totalCount: sorted.length,
  };
}
