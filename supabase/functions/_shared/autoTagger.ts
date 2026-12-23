import type {
  AutoTagResult,
  HistoricalTransactionRow,
  HouseholdAccountRow,
  HouseholdBucketRow,
  HouseholdCategoryRow,
  MerchantRuleRow,
} from './types.ts';

interface BuiltinRule {
  keywords: string[];
  normalizedMerchant?: string;
  categories: string[];
  tags: string[];
}

const BUILTIN_MERCHANT_RULES: BuiltinRule[] = [
  { keywords: ['zepto'], normalizedMerchant: 'Zepto', categories: ['Instant', 'Groceries'], tags: ['zepto'] },
  { keywords: ['blinkit', 'grofers'], normalizedMerchant: 'Blinkit', categories: ['Instant', 'Groceries'], tags: ['blinkit'] },
  { keywords: ['instamart', 'swiggy instamart'], normalizedMerchant: 'Swiggy Instamart', categories: ['Instant', 'Groceries'], tags: ['instamart'] },
  { keywords: ['bigbasket', 'bbnow'], normalizedMerchant: 'BigBasket', categories: ['Instant', 'Groceries'], tags: ['bigbasket'] },
  { keywords: ['jiomart'], normalizedMerchant: 'JioMart', categories: ['Supermarket', 'Groceries'], tags: ['jiomart'] },
  { keywords: ['dmart', 'reliance fresh', 'more supermarket', 'nature basket'], categories: ['Supermarket', 'Groceries'], tags: ['groceries'] },
  { keywords: ['amazon fresh'], normalizedMerchant: 'Amazon Fresh', categories: ['Supermarket', 'Groceries'], tags: ['amazon_fresh', 'groceries'] },
  {
    keywords: [
      'amazon pay in grocery',
      'amazon pay india grocery',
      'amazon pay grocery',
      'amazon grocery',
      'amazon now',
    ],
    normalizedMerchant: 'Amazon Now',
    categories: ['Instant', 'Groceries'],
    tags: ['amazon_now', 'groceries'],
  },

  { keywords: ['swiggy'], normalizedMerchant: 'Swiggy', categories: ['Delivery', 'Dining Out'], tags: ['swiggy'] },
  { keywords: ['zomato'], normalizedMerchant: 'Zomato', categories: ['Delivery', 'Dining Out'], tags: ['zomato'] },
  { keywords: ['starbucks'], normalizedMerchant: 'Starbucks', categories: ['Cafés', 'Dining Out'], tags: ['coffee'] },
  { keywords: ['third wave'], normalizedMerchant: 'Third Wave Coffee', categories: ['Cafés', 'Dining Out'], tags: ['coffee'] },
  { keywords: ['blue tokai'], normalizedMerchant: 'Blue Tokai', categories: ['Cafés', 'Dining Out'], tags: ['coffee'] },
  { keywords: ['mcdonald', 'kfc', 'domino', 'pizza hut', 'burger king', 'subway'], categories: ['Restaurants', 'Dining Out'], tags: ['dining'] },

  { keywords: ['uber'], normalizedMerchant: 'Uber', categories: ['Cabs', 'Transport'], tags: ['uber'] },
  { keywords: ['ola'], normalizedMerchant: 'Ola', categories: ['Cabs', 'Transport'], tags: ['ola'] },
  { keywords: ['rapido'], normalizedMerchant: 'Rapido', categories: ['Cabs', 'Transport'], tags: ['rapido'] },
  { keywords: ['bolt'], normalizedMerchant: 'Bolt', categories: ['Cabs', 'Transport'], tags: ['bolt'] },
  { keywords: ['grab', 'grabtaxi', 'grabfood'], normalizedMerchant: 'Grab', categories: ['Cabs', 'Transport'], tags: ['grab'] },
  { keywords: ['namma yatri'], normalizedMerchant: 'Namma Yatri', categories: ['Cabs', 'Transport'], tags: ['namma_yatri'] },
  { keywords: ['fastag', 'nhai', 'toll'], categories: ['Tolls', 'Transport'], tags: ['fastag'] },
  { keywords: ['hpcl', 'bpcl', 'indian oil', 'iocl', 'shell', 'petrol', 'fuel'], categories: ['Fuel', 'Transport'], tags: ['fuel'] },

  { keywords: ['indigo', '6e'], normalizedMerchant: 'IndiGo', categories: ['Flights', 'Travel'], tags: ['flight'] },
  { keywords: ['air india', 'aix', 'vistara', 'akasa', 'spicejet'], categories: ['Flights', 'Travel'], tags: ['flight'] },
  { keywords: ['agoda'], normalizedMerchant: 'Agoda', categories: ['Hotel', 'Travel'], tags: ['stay'] },
  { keywords: ['booking.com'], normalizedMerchant: 'Booking.com', categories: ['Hotel', 'Travel'], tags: ['stay'] },
  { keywords: ['klook'], normalizedMerchant: 'Klook', categories: ['Activity', 'Entertainment', 'Travel'], tags: ['travel'] },
  { keywords: ['airbnb'], normalizedMerchant: 'Airbnb', categories: ['Airbnb', 'Hotel', 'Travel'], tags: ['stay'] },
  { keywords: ['makemytrip', 'goibibo', 'cleartrip', 'easemytrip', 'ixigo', 'yatra'], categories: ['Packages', 'Travel'], tags: ['travel'] },
  { keywords: ['irctc'], normalizedMerchant: 'IRCTC', categories: ['Travel', 'Transport'], tags: ['train'] },

  { keywords: ['amazon', 'amzn'], normalizedMerchant: 'Amazon', categories: ['Shopping'], tags: ['amazon'] },
  { keywords: ['flipkart'], normalizedMerchant: 'Flipkart', categories: ['Shopping'], tags: ['flipkart'] },
  { keywords: ['myntra'], normalizedMerchant: 'Myntra', categories: ['Apparel', 'Shopping'], tags: ['myntra'] },
  { keywords: ['nykaa'], normalizedMerchant: 'Nykaa', categories: ['Skincare', 'Shopping'], tags: ['nykaa'] },
  { keywords: ['zudio'], normalizedMerchant: 'Zudio', categories: ['Apparel', 'Shopping'], tags: ['zudio'] },
  { keywords: ['ajio'], normalizedMerchant: 'Ajio', categories: ['Apparel', 'Shopping'], tags: ['ajio'] },
  { keywords: ['croma', 'apple store', 'apple.com'], categories: ['Electronics', 'Shopping'], tags: ['electronics'] },
  { keywords: ['ikea', 'pepperfry', 'urban ladder'], categories: ['Home', 'Shopping'], tags: ['home'] },
  { keywords: ['lenskart'], normalizedMerchant: 'Lenskart', categories: ['Shopping', 'Health'], tags: ['lenskart'] },
  { keywords: ['firstcry'], normalizedMerchant: 'FirstCry', categories: ['Shopping'], tags: ['first_club'] },
  { keywords: ['decathlon'], normalizedMerchant: 'Decathlon', categories: ['Fitness', 'Shopping'], tags: ['decathlon'] },

  { keywords: ['netflix'], normalizedMerchant: 'Netflix', categories: ['OTT', 'Entertainment', 'Entertain'], tags: ['subscription'] },
  { keywords: ['spotify'], normalizedMerchant: 'Spotify', categories: ['OTT', 'Entertainment', 'Entertain'], tags: ['subscription'] },
  { keywords: ['hotstar', 'prime video'], categories: ['OTT', 'Entertainment', 'Entertain'], tags: ['subscription'] },
  { keywords: ['youtube', 'google play'], normalizedMerchant: 'YouTube', categories: ['OTT', 'Entertainment', 'Entertain'], tags: ['subscription'] },
  { keywords: ['bookmyshow', 'pvr', 'inox'], normalizedMerchant: 'BookMyShow', categories: ['Movies', 'Entertainment', 'Entertain'], tags: ['movies'] },
  { keywords: ['steam', 'playstation', 'xbox', 'nintendo'], categories: ['Games', 'Entertainment', 'Entertain'], tags: ['games'] },

  { keywords: ['cult', 'cult.fit', 'cultfit'], normalizedMerchant: 'Cult.fit', categories: ['Fitness', 'Wellness', 'Health'], tags: ['wellness'] },
  { keywords: ['apollo', 'pharmeasy', '1mg', 'tata 1mg', 'netmeds', 'practo'], categories: ['Medical', 'Health'], tags: ['health'] },
  { keywords: ['urban company', 'urbanclap'], normalizedMerchant: 'Urban Company', categories: ['Upkeep', 'Household'], tags: ['urban_company'] },
  { keywords: ['airtel'], normalizedMerchant: 'Airtel', categories: ['Phone', 'Utilities'], tags: ['airtel'] },
  { keywords: ['jio'], normalizedMerchant: 'Jio', categories: ['Phone', 'Utilities'], tags: ['jio'] },
  { keywords: ['act fibernet', 'broadband', 'hathway', 'wifi'], categories: ['WiFi', 'Utilities'], tags: ['bill'] },
  { keywords: ['bescom', 'tata power', 'adani electricity', 'electricity'], categories: ['Electricity', 'Utilities'], tags: ['bill'] },
  { keywords: ['indane', 'bharat gas', 'hp gas', 'piped gas'], categories: ['Gas', 'Utilities'], tags: ['bill'] },
  { keywords: ['water bill', 'bwssb'], categories: ['Water', 'Utilities'], tags: ['bill'] },
];

const GENERIC_HISTORY_TITLES = new Set([
  'merchant',
  'card expense',
  'expense',
  'upi',
  'payment',
  'transfer',
  'unknown',
  'card',
  'misc',
  'other',
]);

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesKeyword(haystack: string, keyword: string): boolean {
  const kw = keyword.trim().toLowerCase();
  if (!kw) return false;
  const escaped = escapeRegex(kw);
  const pattern =
    kw.length <= 4
      ? `(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`
      : `(?:^|[^a-z0-9])${escaped}`;
  return new RegExp(pattern, 'i').test(haystack);
}

function normalizeTitleForMatch(value: string): string {
  return (value || '')
    .toLowerCase()
    .replace(/[^a-z0-9@\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isGenericTitle(title: string): boolean {
  const norm = normalizeTitleForMatch(title);
  return norm.length < 3 || GENERIC_HISTORY_TITLES.has(norm);
}

export function extractVpaToken(raw: string): string {
  const match = (raw || '').match(/([A-Za-z0-9.*_-]+@[A-Za-z0-9.-]+)/);
  if (!match?.[1]) return '';

  const atIndex = match[1].indexOf('@');
  if (atIndex <= 0) return '';

  const rawLocal = match[1].slice(0, atIndex);
  const domain = match[1].slice(atIndex + 1).replace(/[.)\],;]+$/, '');
  const cleanLocal = rawLocal
    .replace(/^[*]+/, '')
    .replace(/^[xX]{3,}/, '')
    .replace(/^[._-]+/, '');

  if (!cleanLocal || !domain) return '';
  return `${cleanLocal}@${domain}`.toLowerCase();
}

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

export function resolveCategoryRow(
  categories: HouseholdCategoryRow[],
  preferred: string | string[]
): HouseholdCategoryRow | null {
  const active = categories.filter((c) => !c.is_archived);
  const candidates = (Array.isArray(preferred) ? preferred : [preferred])
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean);

  for (const target of candidates) {
    const exact = active.find((c) => c.name.trim().toLowerCase() === target);
    if (exact) return exact;

    if (target.length >= 3) {
      const partial = active.find((c) => {
        const cName = c.name.trim().toLowerCase();
        return cName.length >= 3 && (cName.includes(target) || target.includes(cName));
      });
      if (partial) return partial;
    }
  }

  return (
    active.find((c) => c.name.trim().toLowerCase() === 'misc') ||
    active.find((c) => c.name.trim().toLowerCase() === 'other') ||
    active[0] ||
    null
  );
}

export function matchSpaceByCurrencyOrName(
  buckets: HouseholdBucketRow[],
  currency: string,
  primaryCurrency: string,
  suggestedBucketName?: string
): HouseholdBucketRow | null {
  const active = buckets.filter(
    (b) => b.status !== 'archived' && b.status !== 'closed'
  );
  if (active.length === 0) return null;

  const suggested = (suggestedBucketName || '').trim().toLowerCase();
  if (suggested) {
    const exact = active.find((b) => b.name.trim().toLowerCase() === suggested);
    if (exact) return exact;

    if (suggested.length >= 3) {
      const partial = active.find((b) => {
        const bName = b.name.trim().toLowerCase();
        return bName.length >= 3 && (bName.includes(suggested) || suggested.includes(bName));
      });
      if (partial) return partial;
    }
  }

  const normCurrency = (currency || '').trim().toUpperCase();
  const normPrimary = (primaryCurrency || 'INR').trim().toUpperCase();
  if (normCurrency && normCurrency !== normPrimary) {
    const currencyMatch = active.find(
      (b) => (b.currency || '').trim().toUpperCase() === normCurrency
    );
    if (currencyMatch) return currencyMatch;
  }

  return null;
}

export function matchFromTransactionHistory(
  merchantClean: string,
  merchantRaw: string,
  transactions: HistoricalTransactionRow[],
  categories: HouseholdCategoryRow[],
  householdId: string
): AutoTagResult | null {
  if (!transactions || transactions.length === 0) return null;

  const normClean = normalizeTitleForMatch(merchantClean);
  const normRaw = normalizeTitleForMatch(merchantRaw);
  const cleanIsGeneric = isGenericTitle(merchantClean);
  const rawIsGeneric = isGenericTitle(merchantRaw);
  const vpaToken = extractVpaToken(merchantRaw);

  interface HistoryGroup {
    count: number;
    firstIndex: number;
    sample: HistoricalTransactionRow;
  }
  const groups = new Map<string, HistoryGroup>();

  transactions.forEach((txn, idx) => {
    if (!txn.title || isGenericTitle(txn.title)) return;

    const normTitle = normalizeTitleForMatch(txn.title);
    let matched = false;

    if (!cleanIsGeneric) {
      if (normTitle === normClean) {
        matched = true;
      } else if (
        normTitle.length >= 4 &&
        normClean.length >= 4 &&
        (normClean.includes(normTitle) || normTitle.includes(normClean))
      ) {
        matched = true;
      }
    }

    if (!matched && !rawIsGeneric && normRaw.length >= 4 && normTitle === normRaw) {
      matched = true;
    }

    if (!matched && vpaToken) {
      const txnVpa = extractVpaToken(txn.title);
      if (
        (txnVpa && txnVpa === vpaToken) ||
        txn.title.toLowerCase().includes(vpaToken) ||
        (txn.tags || []).some((tag) => tag.toLowerCase().includes(vpaToken))
      ) {
        matched = true;
      }
    }

    if (!matched) return;

    const key = `${normTitle}::${txn.category}`;
    const existing = groups.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      groups.set(key, { count: 1, firstIndex: idx, sample: txn });
    }
  });

  if (groups.size === 0) return null;

  const winner = Array.from(groups.values()).sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return a.firstIndex - b.firstIndex;
  })[0];

  if (!winner || winner.count < 1) return null;

  const activeCategories = categories.filter((c) => !c.is_archived);
  const cat =
    activeCategories.find((c) => c.id === winner.sample.category) ||
    resolveCategoryRow(categories, winner.sample.category);

  const ownership =
    winner.sample.ownership === 'ours' ||
    winner.sample.ownership === 'mine' ||
    winner.sample.ownership === 'partner'
      ? winner.sample.ownership
      : undefined;

  const bucketId = winner.sample.bucket_id
    ? winner.sample.bucket_id === householdId
      ? 'b-1'
      : winner.sample.bucket_id
    : undefined;

  return {
    merchantClean: winner.sample.title.trim(),
    categoryId: cat?.id || '',
    categoryName: cat?.name || winner.sample.category,
    tags: Array.from(
      new Set(
        (winner.sample.tags || [])
          .map((t) => t.toLowerCase().replace(/^#/, '').trim())
          .filter(Boolean)
      )
    ),
    ownership,
    bucketId,
    matchedBy: 'history_match',
  };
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
        tags: Array.from(
          new Set(
            (rule.default_tags || [])
              .map((t) => t.toLowerCase().replace(/^#/, '').trim())
              .filter(Boolean)
          )
        ),
        ownership: rule.default_ownership || undefined,
        bucketId: rule.default_bucket_id || undefined,
        matchedRuleId: rule.id,
        matchedBy: 'merchant_rule',
      };
    }
  }

  // 2. Built-in Indian/travel merchant rules (longest keyword match first)
  let bestBuiltin: { rule: BuiltinRule; kwLen: number } | null = null;
  for (const rule of BUILTIN_MERCHANT_RULES) {
    for (const kw of rule.keywords) {
      if (haystacks.some((h) => matchesKeyword(h, kw))) {
        if (!bestBuiltin || kw.length > bestBuiltin.kwLen) {
          bestBuiltin = { rule, kwLen: kw.length };
        }
      }
    }
  }

  if (bestBuiltin) {
    // Avoid letting a broad marketplace rule (e.g. generic "amazon" -> Shopping)
    // override an explicit Groceries hint from the parser/subject/body.
    const effectiveCategories =
      bestBuiltin.rule.categories[0] === 'Shopping' &&
      bestBuiltin.kwLen <= 8 &&
      categoryHint === 'Groceries'
        ? ['Instant', 'Groceries']
        : bestBuiltin.rule.categories;

    const cat = resolveCategoryRow(categories, effectiveCategories);
    return {
      merchantClean: bestBuiltin.rule.normalizedMerchant || merchantClean,
      categoryId: cat?.id || '',
      categoryName: cat?.name || effectiveCategories[0],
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
