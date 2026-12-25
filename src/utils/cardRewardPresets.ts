import type { Account, CardNetwork, CardRewardConfig } from '../types';

export interface CardRewardPresetMetadata {
  id: string;
  name: string;
  bank: string;
  icon: string;
  color: string;
  description: string;
  highlights: string[];
  config: CardRewardConfig;
}

export const CARD_REWARD_PRESETS: Record<string, CardRewardPresetMetadata> = {
  swiggy_hdfc: {
    id: 'swiggy_hdfc',
    name: 'Swiggy HDFC Credit Card',
    bank: 'HDFC Bank',
    icon: '🍔',
    color: '#fc8019',
    description: '10% on Swiggy, 5% on top online merchants, 1% base',
    highlights: [
      '10% cashback on Swiggy (Food, Instamart, Dineout, Genie) up to ₹1,500/mo',
      '5% cashback on top online apps (Amazon, Flipkart, Uber, etc.) up to ₹1,000/mo',
      '1% cashback on other spends'
    ],
    config: {
      presetId: 'swiggy_hdfc',
      rewardType: 'cashback',
      unitName: 'Cashback',
      pointValueInInr: 1.0,
      baseRatePercent: 1.0,
      rules: [
        {
          id: 'swiggy_10',
          keywords: ['swiggy', 'instamart', 'dineout'],
          ratePercent: 10.0,
          monthlyCap: 1500,
          description: '10% on Swiggy (Food, Instamart, Dineout)'
        },
        {
          id: 'online_5',
          keywords: [
            'amazon', 'flipkart', 'uber', 'myntra', 'nykaa', 'ola', 
            'zepto', 'blinkit', 'zomato', 'bigbasket', 'urban company', 
            'bookmyshow', 'cleartrip', 'makemytrip', 'yatra', 'netmeds', 
            'pharmeasy', 'tata 1mg', 'ajio', 'dominos', 'kfc', 'mcdonalds'
          ],
          ratePercent: 5.0,
          monthlyCap: 1000,
          description: '5% on top online platforms'
        }
      ]
    }
  },

  tata_neu_infinity: {
    id: 'tata_neu_infinity',
    name: 'Tata Neu Infinity HDFC',
    bank: 'HDFC Bank',
    icon: '⚡',
    color: '#6366f1',
    description: '5% NeuCoins on Tata brands, 1.5% UPI & general',
    highlights: [
      '5% NeuCoins on Tata Neu app & Tata brands (BigBasket, 1mg, Croma, Air India)',
      '1.5% NeuCoins on UPI spends via Tata Neu',
      '1.5% NeuCoins on general spends (1 NeuCoin = ₹1)'
    ],
    config: {
      presetId: 'tata_neu_infinity',
      rewardType: 'points',
      unitName: 'NeuCoins',
      pointValueInInr: 1.0,
      baseRatePercent: 1.5,
      rules: [
        {
          id: 'tata_brands_5',
          keywords: [
            'tata neu', 'bigbasket', '1mg', 'croma', 'air india', 
            'tata cliq', 'westside', 'titan', 'starbucks', 'ihcl', 
            'taj', 'vivanta', 'qmin'
          ],
          ratePercent: 5.0,
          description: '5% on Tata brands (BigBasket, Croma, 1mg, Air India)'
        },
        {
          id: 'tata_upi_1_5',
          keywords: ['upi'],
          ratePercent: 1.5,
          description: '1.5% NeuCoins on UPI'
        }
      ]
    }
  },

  tata_neu_plus: {
    id: 'tata_neu_plus',
    name: 'Tata Neu Plus HDFC',
    bank: 'HDFC Bank',
    icon: '⚡',
    color: '#8b5cf6',
    description: '2% NeuCoins on Tata brands, 1% on general spends',
    highlights: [
      '2% NeuCoins on Tata Neu app & Tata brands',
      '1% NeuCoins on UPI and all other spends'
    ],
    config: {
      presetId: 'tata_neu_plus',
      rewardType: 'points',
      unitName: 'NeuCoins',
      pointValueInInr: 1.0,
      baseRatePercent: 1.0,
      rules: [
        {
          id: 'tata_brands_2',
          keywords: ['tata neu', 'bigbasket', '1mg', 'croma', 'air india', 'tata cliq', 'westside', 'titan', 'starbucks'],
          ratePercent: 2.0,
          description: '2% on Tata brands & Tata Neu'
        }
      ]
    }
  },

  amazon_pay_icici: {
    id: 'amazon_pay_icici',
    name: 'Amazon Pay ICICI Card',
    bank: 'ICICI Bank',
    icon: '📦',
    color: '#ff9900',
    description: '5% on Amazon, 2% on bills & partners, 1% base',
    highlights: [
      '5% unlimited cashback on Amazon (Prime)',
      '2% cashback on bill payments, recharges & partner merchants',
      '1% unlimited cashback on all other spends'
    ],
    config: {
      presetId: 'amazon_pay_icici',
      rewardType: 'cashback',
      unitName: 'Cashback',
      pointValueInInr: 1.0,
      baseRatePercent: 1.0,
      rules: [
        {
          id: 'amazon_5',
          keywords: ['amazon', 'amazon.in', 'amazon pay', 'prime video'],
          ratePercent: 5.0,
          description: '5% cashback on Amazon Shopping & Prime'
        },
        {
          id: 'bills_partners_2',
          keywords: ['electricity', 'water bill', 'gas bill', 'broadband', 'recharge', 'mobile bill', 'dth', 'swiggy', 'uber', 'zomato', 'yatra', 'cleartrip'],
          categoryIds: ['cat-utilities'],
          ratePercent: 2.0,
          description: '2% on utility bills, recharges & partner merchants'
        }
      ]
    }
  },

  axis_ace: {
    id: 'axis_ace',
    name: 'Axis Bank ACE Card',
    bank: 'Axis Bank',
    icon: '♠️',
    color: '#991b1b',
    description: '5% on GPay bills, 4% on Swiggy/Zomato/Ola, 1.5% base',
    highlights: [
      '5% cashback on bill payments & DTH via Google Pay (up to ₹500/mo)',
      '4% cashback on Swiggy, Zomato & Ola (up to ₹500/mo)',
      '1.5% unlimited cashback on all other spends'
    ],
    config: {
      presetId: 'axis_ace',
      rewardType: 'cashback',
      unitName: 'Cashback',
      pointValueInInr: 1.0,
      baseRatePercent: 1.5,
      rules: [
        {
          id: 'gpay_bills_5',
          keywords: ['gpay', 'google pay', 'bill pay', 'electricity', 'dth', 'broadband', 'gas bill', 'water bill'],
          categoryIds: ['cat-utilities'],
          ratePercent: 5.0,
          monthlyCap: 500,
          description: '5% on bills & DTH via Google Pay'
        },
        {
          id: 'food_cabs_4',
          keywords: ['swiggy', 'zomato', 'ola'],
          ratePercent: 4.0,
          monthlyCap: 500,
          description: '4% on Swiggy, Zomato & Ola'
        }
      ]
    }
  },

  hsbc_live_plus: {
    id: 'hsbc_live_plus',
    name: 'HSBC Live+ Credit Card',
    bank: 'HSBC India',
    icon: '🍽️',
    color: '#db0011',
    description: '10% on Dining, Food Delivery, Groceries, Shopping & Utilities (₹1,200/mo cap), 1.5% base',
    highlights: [
      '10% accelerated cashback on dining, food delivery, groceries, departmental shopping & utilities (up to ₹1,200/mo)',
      'Amazon, Flipkart & Myntra earn the 1.5% unlimited base rate',
      '1.5% unlimited cashback on other eligible spends'
    ],
    config: {
      presetId: 'hsbc_live_plus',
      rewardType: 'cashback',
      unitName: 'Cashback',
      pointValueInInr: 1.0,
      baseRatePercent: 1.5,
      excludedCategoryIds: ['cat-rent', 'cat-invest'],
      excludedKeywords: ['fuel', 'petrol', 'diesel', 'wallet', 'rent', 'insurance', 'gov', 'tax'],
      rules: [
        {
          id: 'dining_groceries_10',
          categoryIds: ['cat-dining', 'cat-groceries', 'cat-utilities', 'cat-shopping'],
          keywords: [
            'swiggy', 'zomato', 'blinkit', 'zepto', 'instamart', 'bigbasket',
            'nature basket', 'supermarket', 'dining', 'restaurant', 'cafe',
            'starbucks', 'dominos', 'kfc', 'mcdonalds', 'grocery', 'dmart',
            'reliance fresh', 'jiomart', 'zudio', 'westside', 'airtel', 'jio', 'electricity'
          ],
          ratePercent: 10.0,
          monthlyCap: 1200,
          description: '10% on Dining, Groceries, Shopping & Utilities'
        }
      ]
    }
  },

  au_ixigo: {
    id: 'au_ixigo',
    name: 'AU Bank ixigo Credit Card',
    bank: 'AU Small Finance Bank',
    icon: '✈️',
    color: '#0a2d67',
    description: '5 RP/₹200 (1.25%) general & UPI, 1 RP/₹100 (0.25%) utilities, 0% forex markup',
    highlights: [
      '5 Reward Points per ₹200 (1.25% value as ixigo money; 1 RP = ₹0.25) on online, offline & UPI spends',
      '1 Reward Point per ₹100 (0.25% value) on utility, telecom & insurance spends',
      '5,000 bonus RP on ₹75,000 quarterly spend; 0% forex markup (intl earns 0 RP)'
    ],
    config: {
      presetId: 'au_ixigo',
      rewardType: 'points',
      unitName: 'Points',
      pointValueInInr: 0.25,
      baseRatePercent: 1.25,
      excludedCategoryIds: ['cat-rent', 'cat-invest'],
      excludedKeywords: ['fuel', 'petrol', 'diesel', 'rent', 'tax', 'government', 'bbps', 'emi'],
      rules: [
        {
          id: 'ixigo_utility_insurance_0_25',
          categoryIds: ['cat-utilities'],
          keywords: ['utility', 'electricity', 'water', 'gas', 'broadband', 'telecom', 'airtel', 'jio', 'insurance', 'lic', 'policybazaar'],
          ratePercent: 0.25,
          overrideBase: true,
          description: '1 RP per ₹100 (0.25%) on Utilities, Telecom & Insurance'
        }
      ]
    }
  },

  bob_eterna: {
    id: 'bob_eterna',
    name: 'BOBCARD Eterna Credit Card',
    bank: 'Bank of Baroda',
    icon: '🏛️',
    color: '#ea580c',
    description: '15 RP/₹100 (3.75%) on Online Shopping, Dining, Travel & Intl; 3 RP/₹100 (0.75%) base',
    highlights: [
      '15 Reward Points per ₹100 (3.75% value at ₹0.25/RP) on Online Shopping, Dining, Travel & International (up to 5,000 RP / ₹1,250/mo)',
      '3 Reward Points per ₹100 (0.75% value) on other eligible spends',
      'No expiry on points; fuel & EMI excluded'
    ],
    config: {
      presetId: 'bob_eterna',
      rewardType: 'points',
      unitName: 'Points',
      pointValueInInr: 0.25,
      baseRatePercent: 0.75,
      excludedCategoryIds: ['cat-rent', 'cat-invest'],
      excludedKeywords: ['fuel', 'petrol', 'diesel', 'emi', 'wallet'],
      rules: [
        {
          id: 'bob_eterna_5x',
          categoryIds: ['cat-dining', 'cat-travel', 'cat-shopping'],
          keywords: [
            'amazon', 'flipkart', 'myntra', 'nykaa', 'ajio', 'swiggy', 'zomato',
            'restaurant', 'dining', 'cafe', 'indigo', 'air india', 'makemytrip',
            'goibibo', 'agoda', 'airbnb', 'booking.com', 'hotel', 'flight', 'klook'
          ],
          ratePercent: 3.75,
          monthlyCap: 1250,
          description: '5X (15 RP/₹100 = 3.75%) on Online Shopping, Dining, Travel & Intl'
        }
      ]
    }
  },

  hdfc_ultimo: {
    id: 'hdfc_ultimo',
    name: 'PhonePe HDFC Ultimo Credit Card',
    bank: 'HDFC Bank',
    icon: '📱',
    color: '#5f259f',
    description: '10% on PhonePe Bills/Recharges/Travel, 5% on Amazon/Flipkart/Swiggy/Uber, 1% UPI',
    highlights: [
      '10% Reward Points (up to 1,000/mo) on PhonePe Bills, Recharges, Movies, Hotels & Travel (1 RP = ₹1 statement cashback)',
      '5% Reward Points (up to 500/mo) on Amazon, Flipkart, Myntra, Ajio, Swiggy, Zomato & Uber',
      '1% Reward Points (up to 500/mo) on UPI Scan & Pay spends'
    ],
    config: {
      presetId: 'hdfc_ultimo',
      rewardType: 'points',
      unitName: 'Points',
      pointValueInInr: 1.0,
      baseRatePercent: 1.0,
      excludedCategoryIds: ['cat-rent', 'cat-invest'],
      excludedKeywords: ['fuel', 'petrol', 'diesel', 'rent', 'insurance', 'wallet', 'gift card', 'jewellery', 'jewelry', 'education', 'emi'],
      rules: [
        {
          id: 'ultimo_phonepe_10',
          categoryIds: ['cat-utilities', 'cat-travel'],
          keywords: [
            'phonepe', 'recharge', 'bill', 'electricity', 'broadband', 'dth', 'fastag',
            'bookmyshow', 'pvr', 'inox', 'movie', 'hotel', 'flight', 'indigo', 'air india',
            'irctc', 'makemytrip', 'goibibo', 'pincode'
          ],
          ratePercent: 10.0,
          monthlyCap: 1000,
          description: '10% on PhonePe Bills, Recharges, Movies & Travel'
        },
        {
          id: 'ultimo_merchants_5',
          keywords: ['amazon', 'flipkart', 'myntra', 'ajio', 'swiggy', 'zomato', 'uber'],
          ratePercent: 5.0,
          monthlyCap: 500,
          description: '5% on Amazon, Flipkart, Myntra, Ajio, Swiggy, Zomato & Uber'
        }
      ]
    }
  },

  sbi_cashback: {
    id: 'sbi_cashback',
    name: 'SBI Cashback Credit Card',
    bank: 'SBI Card',
    icon: '💳',
    color: '#0a2d67',
    description: '5% on online spends (₹2,000/mo cap), 1% offline (₹2,000/mo cap)',
    highlights: [
      '5% cashback on online spends across merchants (up to ₹2,000/statement cycle)',
      '1% cashback on offline POS spends (up to ₹2,000/statement cycle)',
      'Excludes Utilities, Fuel, Rent, Insurance, Railways, Tolls, Education & Wallet loads'
    ],
    config: {
      presetId: 'sbi_cashback',
      rewardType: 'cashback',
      unitName: 'Cashback',
      pointValueInInr: 1.0,
      baseRatePercent: 1.0,
      excludedCategoryIds: ['cat-rent', 'cat-utilities', 'cat-invest'],
      excludedKeywords: [
        'fuel', 'petrol', 'diesel', 'rent', 'utility', 'electricity', 'water bill',
        'gas bill', 'broadband', 'insurance', 'irctc', 'railway', 'fastag', 'toll',
        'wallet', 'jewellery', 'jewelry', 'school', 'education', 'gov', 'tax', 'emi'
      ],
      rules: [
        {
          id: 'sbi_online_5',
          categoryIds: ['cat-shopping', 'cat-ent'],
          keywords: [
            'amazon', 'flipkart', 'myntra', 'nykaa', 'ajio', 'zudio', 'swiggy', 'zomato',
            'zepto', 'blinkit', 'instamart', 'bigbasket', 'jiomart', 'uber', 'ola', 'rapido',
            'bookmyshow', 'makemytrip', 'goibibo', 'cleartrip', 'indigo', 'air india', 'agoda',
            'airbnb', 'klook', 'urban company', '1mg', 'pharmeasy', 'lenskart', 'decathlon',
            'croma', 'apple', 'netflix', 'spotify', 'youtube', 'hotstar', 'prime', 'online',
            'razorpay', 'cashfree', 'payu', '.in', '.com'
          ],
          ratePercent: 5.0,
          monthlyCap: 2000,
          description: '5% cashback on online spends (up to ₹2,000/mo)'
        }
      ]
    }
  },

  scapia: {
    id: 'scapia',
    name: 'Scapia Federal Credit Card',
    bank: 'Federal Bank',
    icon: '🧭',
    color: '#4f46e5',
    description: '4% (20% coins) on Scapia Travel, 2% (10% coins) Visa spends, 1% (5% coins) UPI',
    highlights: [
      '20% Scapia Coins (4% value at 5 coins = ₹1) on flights, hotels, trains & buses in Scapia app',
      '10% Scapia Coins (2% value) on eligible Visa online & offline spends',
      '5% Scapia Coins (1% value) on RuPay/UPI spends ≥ ₹500; 0% forex markup (intl earns 0 coins)'
    ],
    config: {
      presetId: 'scapia',
      rewardType: 'points',
      unitName: 'Scapia Coins',
      pointValueInInr: 0.2,
      baseRatePercent: 2.0,
      excludedCategoryIds: ['cat-rent', 'cat-invest'],
      excludedKeywords: ['fuel', 'petrol', 'diesel', 'rent', 'wallet', 'education', 'gov', 'tax', 'emi'],
      rules: [
        {
          id: 'scapia_travel_4',
          keywords: ['scapia'],
          ratePercent: 4.0,
          description: '20% Scapia Coins (4% value) on Scapia Travel bookings'
        },
        {
          id: 'scapia_upi_1',
          keywords: ['upi', 'rupay'],
          ratePercent: 1.0,
          overrideBase: true,
          description: '5% Scapia Coins (1% value) on UPI spends'
        }
      ]
    }
  },

  onecard: {
    id: 'onecard',
    name: 'OneCard Credit Card',
    bank: 'FPL Technologies / Partner Banks',
    icon: '💳',
    color: '#0f172a',
    description: '5x points (1%) on top 2 categories, 0.2% base',
    highlights: [
      '5x reward points (1% value) on your top 2 spend categories each month',
      '1 point per ₹50 on regular spends (0.2% value; 10 points = ₹1)'
    ],
    config: {
      presetId: 'onecard',
      rewardType: 'points',
      unitName: 'Points',
      pointValueInInr: 0.1,
      baseRatePercent: 0.2,
      rules: [
        {
          id: 'onecard_5x',
          categoryIds: ['cat-dining', 'cat-groceries', 'cat-shopping', 'cat-travel', 'cat-ent'],
          keywords: ['dining', 'restaurant', 'shopping', 'amazon', 'flipkart', 'groceries', 'travel'],
          ratePercent: 1.0,
          description: '5x points (1% return) on top categories'
        }
      ]
    }
  },

  custom: {
    id: 'custom',
    name: 'Custom Rewards Card',
    bank: 'Custom',
    icon: '⭐',
    color: '#d49527',
    description: 'Define your own reward rate and rules',
    highlights: [
      'Custom base reward rate',
      'Custom reward currency'
    ],
    config: {
      presetId: 'custom',
      rewardType: 'cashback',
      unitName: 'Cashback',
      pointValueInInr: 1.0,
      baseRatePercent: 1.0,
      rules: []
    }
  }
};

export const CARD_REWARD_PRESETS_LIST: CardRewardPresetMetadata[] = Object.values(CARD_REWARD_PRESETS);

export const getCardRewardPreset = (id: string): CardRewardPresetMetadata | undefined => {
  return CARD_REWARD_PRESETS[id];
};

const PRESET_CARD_NETWORK: Record<string, CardNetwork> = {
  swiggy_hdfc: 'Mastercard',
  tata_neu_infinity: 'RuPay',
  tata_neu_plus: 'RuPay',
  hdfc_ultimo: 'RuPay',
  amazon_pay_icici: 'VISA',
  axis_ace: 'VISA',
  hsbc_live_plus: 'VISA',
  au_ixigo: 'VISA',
  bob_eterna: 'Mastercard',
  sbi_cashback: 'VISA',
  scapia: 'VISA',
  onecard: 'VISA',
};

/**
 * Resolves the payment network (VISA, Mastercard, RuPay, Amex, Diners) for a credit card
 * from an explicit override, account name keywords, or reward preset.
 */
export const resolveCardNetwork = (account: Pick<Account, 'name' | 'cardNetwork' | 'rewardConfig'>): string => {
  if (account.cardNetwork) return account.cardNetwork;

  const lowerName = account.name.toLowerCase();
  if (lowerName.includes('rupay')) return 'RuPay';
  if (lowerName.includes('visa')) return 'VISA';
  if (lowerName.includes('mastercard') || lowerName.includes('master card')) return 'Mastercard';
  if (lowerName.includes('amex') || lowerName.includes('american express')) return 'Amex';
  if (lowerName.includes('diners')) return 'Diners';

  const presetId = account.rewardConfig?.presetId;
  if (presetId && PRESET_CARD_NETWORK[presetId]) {
    return PRESET_CARD_NETWORK[presetId];
  }

  if (lowerName.includes('tata neu') || lowerName.includes('neu') || lowerName.includes('ultimo') || lowerName.includes('upi')) {
    return 'RuPay';
  }
  if (lowerName.includes('swiggy') || lowerName.includes('eterna')) {
    return 'Mastercard';
  }
  if (
    lowerName.includes('hsbc live') ||
    lowerName.includes('amazon') ||
    lowerName.includes('axis ace') ||
    lowerName.includes('scapia') ||
    lowerName.includes('ixigo') ||
    lowerName.includes('one card') ||
    lowerName.includes('onecard') ||
    lowerName.includes('sbi cashback') ||
    lowerName.includes('indusind') ||
    lowerName.includes('indusland') ||
    lowerName.includes('tiger')
  ) {
    return 'VISA';
  }

  return 'CARD';
};
