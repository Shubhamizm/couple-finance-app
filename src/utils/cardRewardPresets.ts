import type { CardRewardConfig } from '../types';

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
    description: '10% on Dining, Food Delivery & Groceries, 1.5% base',
    highlights: [
      '10% accelerated cashback on dining, food delivery & groceries (up to ₹1,000/mo)',
      '1.5% unlimited cashback on all other spends'
    ],
    config: {
      presetId: 'hsbc_live_plus',
      rewardType: 'cashback',
      unitName: 'Cashback',
      pointValueInInr: 1.0,
      baseRatePercent: 1.5,
      rules: [
        {
          id: 'dining_groceries_10',
          categoryIds: ['cat-dining', 'cat-groceries'],
          keywords: [
            'swiggy', 'zomato', 'blinkit', 'zepto', 'instamart', 'bigbasket', 
            'nature basket', 'supermarket', 'dining', 'restaurant', 'cafe', 
            'starbucks', 'dominos', 'kfc', 'mcdonalds', 'grocery'
          ],
          ratePercent: 10.0,
          monthlyCap: 1000,
          description: '10% on Dining, Food Delivery & Groceries'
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
