import type { SupabaseClient } from '@supabase/supabase-js';
import type { Category, Expense } from '../types';

const GENERIC_MERCHANT_LABELS = new Set([
  'merchant',
  'card expense',
  'expense',
  'upi',
  'unknown',
  'payment',
  'purchase',
  'debit',
  'credit',
  'transaction',
  'email alert',
]);

function cleanCandidateString(input: string): string {
  return input
    .trim()
    .replace(/^(?:www\.2c2p\.com\*2c2p\s+|php\*|omise\*)/i, '')
    .replace(/^\*+/, '')
    .replace(/\*+$/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function isUsablePattern(candidate: string): boolean {
  if (!candidate || candidate.length < 2) return false;
  if (GENERIC_MERCHANT_LABELS.has(candidate)) return false;
  if (/^\d+$/.test(candidate)) return false;
  return true;
}

/**
 * Extracts a clean durable lowercase pattern from email raw merchant strings or titles.
 * Handles VPA handles like "*********lm8p@pty (Taaza Thindi 2)" or "*********9611@ybl",
 * strips PG prefixes (PHP*, OMISE*, Www.2c2p.com*2c2p ), and ignores generic labels.
 */
export function deriveRulePattern(rawMerchant?: string, fallbackTitle?: string): string {
  const candidates = [rawMerchant, fallbackTitle];

  for (const source of candidates) {
    if (!source || !source.trim()) continue;
    const trimmed = source.trim();

    // Check for VPA handle (e.g., "*********lm8p@pty (Taaza Thindi 2)" or "*********9611@ybl")
    const vpaMatch = trimmed.match(/\*?([*a-z0-9._-]+@[a-z0-9.-]+)/i);
    if (vpaMatch?.[1]) {
      const strippedVpa = vpaMatch[1].replace(/^\*+/, '').trim().toLowerCase();
      const [localPart, domainPart] = strippedVpa.split('@');
      if (localPart && localPart.length >= 2 && domainPart && domainPart.length >= 2) {
        return strippedVpa;
      }

      // Fall back to unambiguous parenthetical human name if VPA local part is empty/too short
      const parenMatch = trimmed.match(/\(([^)]+)\)/);
      if (parenMatch?.[1]) {
        const cleanedHuman = cleanCandidateString(parenMatch[1]);
        if (isUsablePattern(cleanedHuman)) {
          return cleanedHuman;
        }
      }
    }

    const normalized = cleanCandidateString(trimmed);
    if (isUsablePattern(normalized)) {
      return normalized;
    }
  }

  return '';
}

export interface UpsertLearnedMerchantRuleParams {
  householdId: string;
  rawMerchant?: string;
  title: string;
  categoryName: string;
  tags?: string[];
  ownership?: 'ours' | 'mine' | 'partner';
  bucketId?: string;
}

/**
 * Best-effort non-blocking upsert into merchant_rules so user edits and confirmations
 * train future auto-tagging rules without interrupting expense saving.
 */
export async function upsertLearnedMerchantRule(
  supabaseClient: SupabaseClient,
  params: UpsertLearnedMerchantRuleParams
): Promise<void> {
  try {
    const { householdId, rawMerchant, title, categoryName, tags, ownership, bucketId } = params;
    if (!householdId || !categoryName?.trim()) return;

    const pattern = deriveRulePattern(rawMerchant, title);
    if (!pattern) return;

    const normalizedMerchant = title.trim() || pattern;
    const normalizedTags = Array.from(
      new Set(
        (tags || [])
          .map((t) => t.trim().toLowerCase().replace(/^#/, ''))
          .filter(Boolean)
      )
    );

    const { data: existing, error: fetchError } = await supabaseClient
      .from('merchant_rules')
      .select('id, hit_count')
      .eq('household_id', householdId)
      .eq('pattern', pattern)
      .maybeSingle();

    if (fetchError) {
      console.warn('[merchantRuleLearning] Failed to check existing rule:', fetchError.message);
    }

    const nextHitCount = Math.max(1, (existing?.hit_count ?? 0) + 1);

    const { error: upsertError } = await supabaseClient
      .from('merchant_rules')
      .upsert(
        {
          household_id: householdId,
          pattern,
          normalized_merchant: normalizedMerchant,
          category_name: categoryName.trim(),
          default_tags: normalizedTags,
          default_ownership: ownership ?? null,
          default_bucket_id: bucketId || null,
          hit_count: nextHitCount,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'household_id,pattern' }
      );

    if (upsertError) {
      console.warn('[merchantRuleLearning] Failed to upsert merchant rule:', upsertError.message);
    }
  } catch (err) {
    console.warn('[merchantRuleLearning] Unexpected error upserting merchant rule:', err);
  }
}

export interface BackfillMerchantRulesParams {
  householdId: string;
  expenses: Expense[];
  categories: Category[];
  existingPatterns: string[];
}

interface TitleGroup {
  pattern: string;
  displayTitle: string;
  totalCount: number;
  categoryCounts: Map<string, number>;
  tagCounts: Map<string, number>;
}

/**
 * Groups non-settlement historical expenses by normalized title (length >= 3),
 * finds titles occurring >= 2 times with a consistent non-'Misc' category,
 * and batch-upserts rules that do not already exist.
 */
export async function backfillMerchantRulesFromTransactions(
  supabaseClient: SupabaseClient,
  params: BackfillMerchantRulesParams
): Promise<number> {
  const { householdId, expenses, categories, existingPatterns } = params;
  if (!householdId) return 0;

  const existingSet = new Set(
    existingPatterns.map((p) => p.trim().toLowerCase()).filter(Boolean)
  );

  const categoryById = new Map<string, Category>();
  const categoryByName = new Map<string, Category>();
  for (const cat of categories) {
    categoryById.set(cat.id, cat);
    categoryByName.set(cat.name.trim().toLowerCase(), cat);
  }

  const groups = new Map<string, TitleGroup>();

  for (const exp of expenses) {
    if (exp.isSettlement) continue;
    const rawTitle = (exp.title || '').trim();
    const pattern = deriveRulePattern(undefined, rawTitle);
    if (!pattern || pattern.length < 3) continue;

    const matchedCat =
      categoryById.get(exp.category) ||
      categoryByName.get((exp.category || '').trim().toLowerCase());
    const categoryName = matchedCat?.name?.trim() || '';
    if (!categoryName) continue;

    let group = groups.get(pattern);
    if (!group) {
      group = {
        pattern,
        displayTitle: rawTitle,
        totalCount: 0,
        categoryCounts: new Map(),
        tagCounts: new Map(),
      };
      groups.set(pattern, group);
    }

    group.totalCount += 1;
    group.categoryCounts.set(
      categoryName,
      (group.categoryCounts.get(categoryName) || 0) + 1
    );
    for (const tag of exp.tags || []) {
      const cleanTag = tag.trim().toLowerCase().replace(/^#/, '');
      if (!cleanTag) continue;
      group.tagCounts.set(cleanTag, (group.tagCounts.get(cleanTag) || 0) + 1);
    }
  }

  const nowIso = new Date().toISOString();
  const rowsToInsert: Array<{
    household_id: string;
    pattern: string;
    normalized_merchant: string;
    category_name: string;
    default_tags: string[];
    hit_count: number;
    updated_at: string;
  }> = [];

  for (const group of groups.values()) {
    if (group.totalCount < 2) continue;
    if (existingSet.has(group.pattern)) continue;

    let topCategory = '';
    let topCount = 0;
    for (const [catName, count] of group.categoryCounts.entries()) {
      if (count > topCount) {
        topCategory = catName;
        topCount = count;
      }
    }

    if (!topCategory || topCategory.toLowerCase() === 'misc') continue;
    // Require clear majority consistency (>= 60% of occurrences and >= 2 matches)
    if (topCount < 2 || topCount / group.totalCount < 0.6) continue;

    const consistentTags = Array.from(group.tagCounts.entries())
      .filter(([, count]) => count >= Math.ceil(group.totalCount * 0.5))
      .map(([tag]) => tag)
      .slice(0, 4);

    rowsToInsert.push({
      household_id: householdId,
      pattern: group.pattern,
      normalized_merchant: group.displayTitle,
      category_name: topCategory,
      default_tags: consistentTags,
      hit_count: topCount,
      updated_at: nowIso,
    });
  }

  if (rowsToInsert.length === 0) return 0;

  const { error } = await supabaseClient
    .from('merchant_rules')
    .upsert(rowsToInsert, { onConflict: 'household_id,pattern', ignoreDuplicates: true });

  if (error) {
    console.warn('[merchantRuleLearning] Batch backfill failed:', error.message);
    throw new Error(error.message);
  }

  return rowsToInsert.length;
}
