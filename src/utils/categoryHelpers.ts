import type { Category } from '../types';

/**
 * Resolves a category's top-level parent ID (max 2 levels).
 * Returns the category's own ID if it is already a top-level parent or not found.
 */
export function getRootCategoryId(catId: string, categories: Category[]): string {
  if (!catId) return catId;
  const cat = categories.find((c) => c.id === catId);
  if (cat?.parentId) {
    const parent = categories.find((p) => p.id === cat.parentId);
    return parent ? parent.id : cat.parentId;
  }
  return catId;
}

/**
 * Resolves the top-level parent Category object for any category or subcategory ID.
 */
export function getRootCategory(catId: string, categories: Category[]): Category | undefined {
  const rootId = getRootCategoryId(catId, categories);
  return categories.find((c) => c.id === rootId);
}

/**
 * Returns true if expenseCatId is targetCatId itself or a direct child of targetCatId.
 */
export function isCategoryOrDescendant(
  expenseCatId: string,
  targetCatId: string,
  categories: Category[]
): boolean {
  if (!expenseCatId || !targetCatId) return false;
  if (expenseCatId === targetCatId) return true;
  return getRootCategoryId(expenseCatId, categories) === targetCatId;
}

/**
 * Returns top-level parent categories (those without parentId).
 */
export function getParentCategories(categories: Category[], includeArchived = false): Category[] {
  return categories.filter((c) => !c.parentId && (includeArchived || !c.isArchived));
}

/**
 * Returns direct child subcategories for a parent category, keeping "Others" last.
 */
export function getSubcategories(
  parentId: string,
  categories: Category[],
  includeArchived = false
): Category[] {
  return categories
    .filter((c) => c.parentId === parentId && (includeArchived || !c.isArchived))
    .sort((a, b) => {
      const aIsOthers = a.name.trim().toLowerCase() === 'others';
      const bIsOthers = b.name.trim().toLowerCase() === 'others';
      if (aIsOthers && !bIsOthers) return 1;
      if (!aIsOthers && bIsOthers) return -1;
      return a.name.localeCompare(b.name);
    });
}

/**
 * Formats a category label with its parent when it is a subcategory (e.g. "Entertainment · Movies").
 */
export function formatCategoryDisplayName(
  catId: string,
  categories: Category[],
  separator = ' · '
): string {
  const cat = categories.find((c) => c.id === catId);
  if (!cat) return catId;
  if (cat.parentId) {
    const parent = categories.find((p) => p.id === cat.parentId);
    if (parent) {
      return `${parent.name}${separator}${cat.name}`;
    }
  }
  return cat.name;
}
