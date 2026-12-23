import { describe, expect, it } from 'vitest';
import type { Category } from '../../types';
import {
  formatCategoryDisplayName,
  getParentCategories,
  getRootCategoryId,
  getSubcategories,
  isCategoryOrDescendant,
} from '../categoryHelpers';

const CATEGORIES: Category[] = [
  { id: 'ent', name: 'Entertainment', icon: '🎉', color: '#f43f5e', isArchived: false },
  { id: 'ent-movies', name: 'Movies', icon: '🎬', color: '#f43f5e', isArchived: false, parentId: 'ent' },
  { id: 'ent-ott', name: 'OTT', icon: '📺', color: '#f43f5e', isArchived: false, parentId: 'ent' },
  { id: 'ent-others', name: 'Others', icon: '🏷️', color: '#f43f5e', isArchived: false, parentId: 'ent' },
  { id: 'hh', name: 'Household', icon: '🏠', color: '#14b8a6', isArchived: false },
  { id: 'hh-rent', name: 'Rent', icon: '🔑', color: '#6366f1', isArchived: false, parentId: 'hh' },
  { id: 'arch', name: 'Old', icon: '📦', color: '#999', isArchived: true, parentId: 'ent' },
];

describe('categoryHelpers', () => {
  it('resolves root category IDs for parents and subcategories', () => {
    expect(getRootCategoryId('ent', CATEGORIES)).toBe('ent');
    expect(getRootCategoryId('ent-movies', CATEGORIES)).toBe('ent');
    expect(getRootCategoryId('hh-rent', CATEGORIES)).toBe('hh');
    expect(getRootCategoryId('unknown-id', CATEGORIES)).toBe('unknown-id');
  });

  it('matches both parent and child in isCategoryOrDescendant', () => {
    expect(isCategoryOrDescendant('ent-movies', 'ent', CATEGORIES)).toBe(true);
    expect(isCategoryOrDescendant('ent', 'ent', CATEGORIES)).toBe(true);
    expect(isCategoryOrDescendant('hh-rent', 'ent', CATEGORIES)).toBe(false);
    expect(isCategoryOrDescendant('hh-rent', 'hh', CATEGORIES)).toBe(true);
  });

  it('returns only active top-level parents from getParentCategories', () => {
    const parents = getParentCategories(CATEGORIES);
    expect(parents.map((p) => p.id)).toEqual(['ent', 'hh']);
  });

  it('sorts subcategories alphabetically with Others always last', () => {
    const subs = getSubcategories('ent', CATEGORIES);
    expect(subs.map((s) => s.name)).toEqual(['Movies', 'OTT', 'Others']);
  });

  it('formats display names with parent separator when requested', () => {
    expect(formatCategoryDisplayName('ent-movies', CATEGORIES)).toBe('Entertainment · Movies');
    expect(formatCategoryDisplayName('ent', CATEGORIES)).toBe('Entertainment');
  });
});
