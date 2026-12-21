import type {
  AutoTagResult,
  HouseholdAccountRow,
  HouseholdCategoryRow,
  MerchantRuleRow,
} from './types.ts';

interface BuiltinRule {
  keywords: string[];
  normalizedMerchant?: string;
  category: string;
  tags: string[];
}

const BUILTIN_MERCHANT_RULES: BuiltinRule[] = [
  { keywords: ['zepto'], normalizedMerchant: 'Zepto', category: 'Groceries', tags: ['zepto'] },
  { keywords: ['blinkit', 'grofers'], normalizedMerchant: 'Blinkit', category: 'Groceries', tags: ['blinkit'] },
  { keywords: ['instamart', 'swiggy instamart'], normalizedMerchant: 'Swiggy Instamart', category: 'Groceries', tags: ['instamart'] },
  { keywords: ['bigbasket', 'bbnow'], normalizedMerchant: 'BigBasket', category: 'Groceries', tags: ['bigbasket'] },
  { keywords: ['jiomart'], normalizedMerchant: 'JioMart', category: 'Groceries', tags: ['jiomart'] },
  { keywords: ['amazon fresh', 'amazon now'], normalizedMerchant: 'Amazon Fresh', category: 'Groceries', tags: ['amazon_now'] },

  { keywords: ['swiggy'], normalizedMerchant: 'Swiggy', category: 'Dining Out', tags: ['swiggy'] },
  { keywords: ['zomato'], normalizedMerchant: 'Zomato', category: 'Dining Out', tags: ['zomato'] },
  { keywords: ['starbucks', 'third wave', 'blue tokai'], category: 'Dining Out', tags: ['coffee'] },
  { keywords: ['mcdonald', 'kfc', 'domino', 'pizza hut', 'burger king', 'subway'], category: 'Dining Out', tags: ['dining'] },

  { keywords: ['uber'], normalizedMerchant: 'Uber', category: 'Transport', tags: ['uber'] },
  { keywords: ['ola'], normalizedMerchant: 'Ola', category: 'Transport', tags: ['ola'] },
  { keywords: ['rapido'], normalizedMerchant: 'Rapido', category: 'Transport', tags: ['rapido'] },
  { keywords: ['bolt'], normalizedMerchant: 'Bolt', category: 'Transport', tags: ['bolt'] },
  { keywords: ['grab'], normalizedMerchant: 'Grab', category: 'Transport', tags: ['grab'] },
  { keywords: ['fastag', 'nhai', 'toll'], category: 'Transport', tags: ['fastag'] },
  { keywords: ['hpcl', 'bpcl', 'indian oil', 'iocl', 'shell', 'petrol', 'fuel'], category: 'Transport', tags: ['fuel'] },

  { keywords: ['indigo', '6e'], normalizedMerchant: 'IndiGo', category: 'Travel', tags: ['flight'] },
  { keywords: ['air india', 'aix', 'vistara', 'akasa', 'spicejet'], category: 'Travel', tags: ['flight'] },
  { keywords: ['agoda'], normalizedMerchant: 'Agoda', category: 'Travel', tags: ['stay'] },
  { keywords: ['booking.com', 'klook'], category: 'Travel', tags: ['travel'] },
  { keywords: ['makemytrip', 'goibibo', 'cleartrip', 'easemytrip', 'ixigo', 'yatra'], category: 'Travel', tags: ['travel'] },
  { keywords: ['irctc'], normalizedMerchant: 'IRCTC', category: 'Travel', tags: ['train'] },
  { keywords: ['airbnb'], normalizedMerchant: 'Airbnb', category: 'Travel', tags: ['stay'] },

  { keywords: ['amazon', 'amzn'], normalizedMerchant: 'Amazon', category: 'Shopping', tags: ['amazon'] },
  { keywords: ['flipkart'], normalizedMerchant: 'Flipkart', category: 'Shopping', tags: ['flipkart'] },
  { keywords: ['myntra'], normalizedMerchant: 'Myntra', category: 'Shopping', tags: ['myntra'] },
  { keywords: ['nykaa'], normalizedMerchant: 'Nykaa', category: 'Shopping', tags: ['nykaa'] },
  { keywords: ['firstcry'], normalizedMerchant: 'FirstCry', category: 'Shopping', tags: ['first_club'] },
  { keywords: ['decathlon'], normalizedMerchant: 'Decathlon', category: 'Shopping', tags: ['decathlon'] },

  { keywords: ['netflix'], normalizedMerchant: 'Netflix', category: 'Entertain', tags: ['subscription'] },
  { keywords: ['spotify'], normalizedMerchant: 'Spotify', category: 'Entertain', tags: ['subscription'] },
  { keywords: ['youtube', 'google play'], normalizedMerchant: 'YouTube', category: 'Entertain', tags: ['subscription'] },
  { keywords: ['bookmyshow'], normalizedMerchant: 'BookMyShow', category: 'Entertain', tags: ['movies'] },

  { keywords: ['apollo', 'pharmeasy', '1mg', 'tata 1mg', 'netmeds', 'practo'], category: 'Health', tags: ['health'] },
  { keywords: ['airtel'], normalizedMerchant: 'Airtel', category: 'Utilities', tags: ['airtel'] },
  { keywords: ['jio'], normalizedMerchant: 'Jio', category: 'Utilities', tags: ['jio'] },
  { keywords: ['bescom', 'tata power', 'adani electricity', 'electricity', 'broadband', 'act fibernet'], category: 'Utilities', tags: ['bill'] },
];

export function matchAccountByLast4(
  accounts: HouseholdAccountRow[],
  cardLast4: string,
  memberRole: 'A' | 'B'
): HouseholdAccountRow | null {
  const active = accounts.filter((a) => a.status !== 'archived');
  const cleanDigits = (cardLast4 || '').replace(/\D/g, '').slice(-4);

  if (cleanDigits.length === 4) {
    const exactMatches = active.filter((a) => {
      const accLast4 = (a.last_4 || '').replace(/\D/g, '').slice(-4);
      if (accLast4 === cleanDigits) return true;
      return a.name.includes(cleanDigits);
    });

    if (exactMatches.length > 0) {
      const memberOwned = exactMatches.find((a) => a.owner === memberRole);
      if (memberOwned) return memberOwned;
      const jointOwned = exactMatches.find((a) => a.owner === 'joint');
      if (jointOwned) return jointOwned;
      return exactMatches[0];
    }
  }

  return null;
}

function resolveCategoryRow(
  categories: HouseholdCategoryRow[],
  preferredName: string
): HouseholdCategoryRow | null {
  const active = categories.filter((c) => !c.is_archived);
  const target = preferredName.trim().toLowerCase();

  const exact = active.find((c) => c.name.trim().toLowerCase() === target);
  if (exact) return exact;

  const partial = active.find(
    (c) =>
      c.name.trim().toLowerCase().includes(target) ||
      target.includes(c.name.trim().toLowerCase())
  );
  if (partial) return partial;

  return (
    active.find((c) => c.name.trim().toLowerCase() === 'misc') ||
    active.find((c) => c.name.trim().toLowerCase() === 'other') ||
    active[0] ||
    null
  );
}

export function applyAutoTagging(
  merchantClean: string,
  merchantRaw: string,
  categoryHint: string,
  rules: MerchantRuleRow[],
  categories: HouseholdCategoryRow[]
): AutoTagResult {
  const haystacks = [merchantClean.toLowerCase(), merchantRaw.toLowerCase()];

  // 1. Household learned rules (prioritize longest pattern, then highest hit_count)
  const sortedRules = [...rules].sort((a, b) => {
    const lenDiff = b.pattern.length - a.pattern.length;
    if (lenDiff !== 0) return lenDiff;
    return (b.hit_count || 0) - (a.hit_count || 0);
  });

  for (const rule of sortedRules) {
    const pat = rule.pattern.trim().toLowerCase();
    if (!pat) continue;
    if (haystacks.some((h) => h.includes(pat))) {
      const cat = resolveCategoryRow(categories, rule.category_name || categoryHint);
      return {
        merchantClean: rule.normalized_merchant || merchantClean,
        categoryId: cat?.id || '',
        categoryName: cat?.name || rule.category_name || categoryHint,
        tags: Array.from(new Set((rule.default_tags || []).map((t) => t.toLowerCase().replace(/^#/, '').trim()).filter(Boolean))),
        ownership: rule.default_ownership || undefined,
        bucketId: rule.default_bucket_id || undefined,
        matchedRuleId: rule.id,
        matchedBy: 'merchant_rule',
      };
    }
  }

  // 2. Built-in Indian merchant rules (longest keyword match first)
  let bestBuiltin: { rule: BuiltinRule; kwLen: number } | null = null;
  for (const rule of BUILTIN_MERCHANT_RULES) {
    for (const kw of rule.keywords) {
      if (haystacks.some((h) => h.includes(kw))) {
        if (!bestBuiltin || kw.length > bestBuiltin.kwLen) {
          bestBuiltin = { rule, kwLen: kw.length };
        }
      }
    }
  }

  if (bestBuiltin) {
    const cat = resolveCategoryRow(categories, bestBuiltin.rule.category);
    return {
      merchantClean: bestBuiltin.rule.normalizedMerchant || merchantClean,
      categoryId: cat?.id || '',
      categoryName: cat?.name || bestBuiltin.rule.category,
      tags: bestBuiltin.rule.tags,
      matchedBy: 'builtin_rule',
    };
  }

  // 3. Fallback to parser category hint
  const fallbackCat = resolveCategoryRow(categories, categoryHint || 'Misc');
  return {
    merchantClean,
    categoryId: fallbackCat?.id || '',
    categoryName: fallbackCat?.name || categoryHint || 'Misc',
    tags: [],
    matchedBy: categoryHint && categoryHint !== 'Misc' ? 'category_hint' : 'fallback',
  };
}
