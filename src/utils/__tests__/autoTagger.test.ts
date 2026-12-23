import { describe, expect, it } from 'vitest';
import { applyAutoTagging } from '../../../supabase/functions/_shared/autoTagger';
import type { HouseholdCategoryRow } from '../../../supabase/functions/_shared/types';

const HOUSEHOLD_CATEGORIES: HouseholdCategoryRow[] = [
  { id: 'cat-groc', name: 'Groceries', is_archived: false },
  { id: 'cat-instant', name: 'Instant', is_archived: false },
  { id: 'cat-shop', name: 'Shopping', is_archived: false },
  { id: 'cat-dining', name: 'Dining Out', is_archived: false },
  { id: 'cat-del', name: 'Delivery', is_archived: false },
  { id: 'cat-ent', name: 'Entertainment', is_archived: false },
  { id: 'cat-movies', name: 'Movies', is_archived: false },
  { id: 'cat-misc', name: 'Misc', is_archived: false },
];

describe('autoTagger', () => {
  it('routes AMAZON PAY IN GROCERY to Amazon Now -> Instant instead of Shopping', () => {
    const res = applyAutoTagging('Amazon Pay In Grocery', 'AMAZON PAY IN GROCERY', 'Groceries', [], HOUSEHOLD_CATEGORIES);
    expect(res.merchantClean).toBe('Amazon Now');
    expect(res.categoryName).toBe('Instant');
    expect(res.tags).toContain('amazon_now');
  });

  it('keeps regular Amazon ecommerce purchases in Shopping', () => {
    const res = applyAutoTagging('Amazon', 'AMAZON PAY IN ECOMMERCE', 'Shopping', [], HOUSEHOLD_CATEGORIES);
    expect(res.merchantClean).toBe('Amazon');
    expect(res.categoryName).toBe('Shopping');
  });

  it('maps Swiggy to Delivery and PVR/BookMyShow to Movies', () => {
    const swiggy = applyAutoTagging('Swiggy', 'SWIGGY BANGALORE', 'Dining Out', [], HOUSEHOLD_CATEGORIES);
    expect(swiggy.categoryName).toBe('Delivery');

    const bms = applyAutoTagging('BookMyShow', 'BOOKMYSHOW', 'Entertainment', [], HOUSEHOLD_CATEGORIES);
    expect(bms.categoryName).toBe('Movies');
  });
});
