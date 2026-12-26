import type {
  BillingCycle,
  PaymentMethod,
  SubscriptionKind,
  TransactionRecord,
  TransactionType,
} from '../types';

export interface AutoTransactionSuggestion {
  type: TransactionType;
  category: string;
  paymentMethod: PaymentMethod;
  merchant: string;
  confidence: 'high' | 'medium' | 'low';
  source: 'history' | 'keyword' | 'default';
  matchedTerm?: string;
}

interface Rule {
  category: string;
  keywords: string[];
  paymentHint?: PaymentMethod;
}

const EXPENSE_RULES: Rule[] = [
  {
    category: 'Electricity',
    keywords: [
      'electric',
      'electricity',
      'power bill',
      'eb bill',
      'bescom',
      'tneb',
      'msedcl',
      'adani electricity',
      'tata power',
      'kwh',
      'meter',
      'discom',
    ],
    paymentHint: 'UPI',
  },
  {
    category: 'Food & Dining',
    keywords: [
      'swiggy',
      'zomato',
      'ubereats',
      'doordash',
      'lunch',
      'dinner',
      'breakfast',
      'brunch',
      'coffee',
      'cafe',
      'starbucks',
      'tea',
      'chai',
      'restaurant',
      'bistro',
      'pizza',
      'burger',
      'biryani',
      'sushi',
      'bakery',
      'snack',
      'food',
      'meal',
      'dining',
      'mcdonald',
      'kfc',
      'dominos',
      'subway',
      'chipotle',
    ],
    paymentHint: 'UPI',
  },
  {
    category: 'Groceries',
    keywords: [
      'grocery',
      'groceries',
      'supermarket',
      'bigbasket',
      'blinkit',
      'zepto',
      'instamart',
      'dmart',
      'walmart',
      'costco',
      'trader joe',
      'whole foods',
      'milk',
      'bread',
      'egg',
      'vegetable',
      'veggie',
      'fruit',
      'fresh mart',
      'kirana',
      'market',
      'pantry',
    ],
    paymentHint: 'UPI',
  },
  {
    category: 'Transport',
    keywords: [
      'uber',
      'ola',
      'lyft',
      'rapido',
      'cab',
      'taxi',
      'auto',
      'rickshaw',
      'metro',
      'subway pass',
      'bus',
      'train',
      'rail',
      'petrol',
      'diesel',
      'fuel',
      'gas station',
      'ev charge',
      'parking',
      'toll',
      'fastag',
      'commute',
      'bike service',
      'car wash',
    ],
    paymentHint: 'UPI',
  },
  {
    category: 'Rent & Housing',
    keywords: [
      'rent',
      'landlord',
      'lease',
      'apartment',
      'flat',
      'house',
      'society',
      'maintenance',
      'mortgage',
      'deposit',
      'brokerage',
      'housing',
      'pg ',
      'hostel',
    ],
    paymentHint: 'Bank Transfer',
  },
  {
    category: 'Utilities',
    keywords: [
      'wifi',
      'broadband',
      'internet',
      'fiber',
      'airtel',
      'jio',
      'act fibernet',
      'comcast',
      'verizon',
      'recharge',
      'mobile bill',
      'phone bill',
      'sim',
      'water bill',
      'gas bill',
      'lpg',
      'cylinder',
      'piped gas',
      'utility',
      'dth',
      'cable',
    ],
    paymentHint: 'UPI',
  },
  {
    category: 'Subscriptions',
    keywords: [
      'netflix',
      'spotify',
      'prime',
      'amazon prime',
      'disney',
      'hotstar',
      'hulu',
      'apple music',
      'youtube premium',
      'icloud',
      'google one',
      'dropbox',
      'notion',
      'chatgpt',
      'openai',
      'claude',
      'github',
      'adobe',
      'figma',
      'canva',
      'microsoft 365',
      'subscription',
      'membership',
      'plan renewal',
      'annual plan',
      'monthly plan',
    ],
    paymentHint: 'Card',
  },
  {
    category: 'Health',
    keywords: [
      'doctor',
      'hospital',
      'clinic',
      'pharmacy',
      'medical',
      'medicine',
      'tablet',
      'apollo',
      '1mg',
      'pharmeasy',
      'cvs',
      'walgreens',
      'dental',
      'dentist',
      'lab test',
      'blood test',
      'checkup',
      'therapy',
      'gym',
      'fitness',
      'protein',
      'vitamin',
      'health',
      'insurance',
    ],
    paymentHint: 'UPI',
  },
  {
    category: 'Education',
    keywords: [
      'tuition',
      'school',
      'college',
      'university',
      'course',
      'udemy',
      'coursera',
      'workshop',
      'book',
      'textbook',
      'exam',
      'certification',
      'stationery',
      'notebook',
      'coaching',
      'class',
      'education',
      'seminar',
    ],
    paymentHint: 'Card',
  },
  {
    category: 'Entertainment',
    keywords: [
      'movie',
      'cinema',
      'pvr',
      'inox',
      'imax',
      'theatre',
      'concert',
      'show',
      'ticket',
      'event',
      'bowling',
      'arcade',
      'game',
      'steam',
      'playstation',
      'xbox',
      'nintendo',
      'club',
      'party',
      'pub',
      'outing',
      'amusement',
    ],
    paymentHint: 'Card',
  },
  {
    category: 'Travel',
    keywords: [
      'flight',
      'airline',
      'indigo',
      'air india',
      'emirates',
      'delta',
      'hotel',
      'resort',
      'airbnb',
      'oyo',
      'booking.com',
      'makemytrip',
      'agoda',
      'expedia',
      'trip',
      'vacation',
      'holiday',
      'luggage',
      'visa',
      'passport',
      'tour',
    ],
    paymentHint: 'Card',
  },
  {
    category: 'Shopping',
    keywords: [
      'amazon',
      'flipkart',
      'myntra',
      'ajio',
      'meesho',
      'nykaa',
      'target',
      'ikea',
      'zara',
      'h&m',
      'nike',
      'adidas',
      'uniqlo',
      'shirt',
      'jeans',
      'shoe',
      'sneaker',
      'dress',
      'bag',
      'watch',
      'laptop',
      'phone',
      'headphone',
      'electronics',
      'gadget',
      'furniture',
      'shopping',
      'mall',
      'store',
      'gift',
    ],
    paymentHint: 'Card',
  },
];

const INCOME_RULES: Rule[] = [
  {
    category: 'Salary',
    keywords: ['salary', 'payroll', 'paycheck', 'wages', 'stipend', 'monthly pay', 'ctc', 'bonus'],
    paymentHint: 'Bank Transfer',
  },
  {
    category: 'Freelance',
    keywords: [
      'freelance',
      'client payout',
      'client payment',
      'consulting',
      'contract',
      'project fee',
      'gig',
      'upwork',
      'fiverr',
      'retainer',
      'design fee',
      'dev fee',
    ],
    paymentHint: 'Bank Transfer',
  },
  {
    category: 'Business',
    keywords: [
      'invoice',
      'sale',
      'revenue',
      'customer',
      'store income',
      'order payout',
      'commission',
      'settlement',
      'stripe payout',
      'razorpay',
    ],
    paymentHint: 'Bank Transfer',
  },
  {
    category: 'Investments',
    keywords: [
      'dividend',
      'interest',
      'fd ',
      'mutual fund',
      'stock',
      'equity',
      'yield',
      'coupon',
      'capital gain',
      'crypto',
      'profit',
      'sip redemption',
    ],
    paymentHint: 'Bank Transfer',
  },
  {
    category: 'Refund',
    keywords: ['refund', 'cashback', 'reimbursement', 'chargeback', 'return', 'reversal', 'rebate'],
    paymentHint: 'UPI',
  },
  {
    category: 'Gift',
    keywords: ['gift', 'birthday', 'allowance', 'prize', 'award', 'reward', 'pocket money'],
    paymentHint: 'UPI',
  },
];

const PAYMENT_KEYWORDS: { method: PaymentMethod; terms: string[] }[] = [
  { method: 'UPI', terms: ['upi', 'gpay', 'google pay', 'phonepe', 'paytm', 'bhim', 'qr', '@ok', '@ybl', '@ibl'] },
  { method: 'Card', terms: ['credit card', 'debit card', 'card', 'visa', 'mastercard', 'amex', 'rupay', 'swipe', 'pos'] },
  { method: 'Bank Transfer', terms: ['neft', 'rtgs', 'imps', 'wire', 'bank transfer', 'netbanking', 'ach', 'swift', 'cheque', 'check'] },
  { method: 'Cash', terms: ['cash', 'atm', 'notes', 'coins', 'tip'] },
  { method: 'Wallet', terms: ['wallet', 'amazon pay', 'mobikwik', 'freecharge', 'paypal', 'venmo', 'apple cash'] },
];

const INCOME_SIGNAL_TERMS = [
  'salary',
  'payroll',
  'paycheck',
  'stipend',
  'bonus',
  'freelance',
  'client payout',
  'client payment',
  'dividend',
  'interest received',
  'refund',
  'cashback',
  'reimbursement',
  'reimbursed',
  'gift received',
  'received from',
  'sold ',
  'commission',
  'revenue',
];

function extractMerchant(raw: string): string {
  const clean = raw.trim();
  if (!clean) return '';
  const prepMatch = clean.match(/\b(?:at|from|to|via)\s+([A-Za-z0-9&'.\-\s]{2,32})/i);
  if (prepMatch?.[1]) {
    return prepMatch[1].trim().replace(/[.,;:]+$/, '');
  }
  const known = clean.split(/[-–—:|,/]/)[0]?.trim() || '';
  if (known.length >= 2 && known.length <= 36) {
    return known;
  }
  return '';
}

function detectPaymentMethod(hay: string, fallback: PaymentMethod): { method: PaymentMethod; matched?: string } {
  for (const entry of PAYMENT_KEYWORDS) {
    for (const term of entry.terms) {
      if (hay.includes(term)) {
        return { method: entry.method, matched: term };
      }
    }
  }
  return { method: fallback };
}

export function inferTransactionMeta(
  rawText: string,
  options: {
    pinnedType?: TransactionType | null;
    currentType: TransactionType;
    recentTransactions?: TransactionRecord[];
    fallbackPayment?: PaymentMethod;
  },
): AutoTransactionSuggestion {
  const hay = rawText.trim().toLowerCase();
  const fallbackPayment = options.fallbackPayment || 'UPI';

  // Detect type unless user manually pinned it
  let detectedType: TransactionType = options.pinnedType || options.currentType;
  if (!options.pinnedType && hay.length >= 3) {
    if (INCOME_SIGNAL_TERMS.some((term) => hay.includes(term))) {
      detectedType = 'income';
    }
  }

  // 1. Check user's past transactions first (personal auto-intelligence)
  if (hay.length >= 3 && options.recentTransactions?.length) {
    const historyMatch = options.recentTransactions.find((tx) => {
      if (options.pinnedType && tx.type !== options.pinnedType) return false;
      const t = tx.title.trim().toLowerCase();
      const m = tx.merchant.trim().toLowerCase();
      return (t.length >= 3 && (hay.includes(t) || t.includes(hay))) || (m.length >= 3 && hay.includes(m));
    });
    if (historyMatch) {
      const explicitPm = detectPaymentMethod(hay, historyMatch.paymentMethod || fallbackPayment);
      return {
        type: options.pinnedType || historyMatch.type,
        category: historyMatch.category,
        paymentMethod: explicitPm.method,
        merchant: historyMatch.merchant || extractMerchant(rawText),
        confidence: 'high',
        source: 'history',
        matchedTerm: historyMatch.merchant || historyMatch.title,
      };
    }
  }

  // 2. Match weighted keyword rules
  const rules = detectedType === 'income' ? INCOME_RULES : EXPENSE_RULES;
  let bestRule: { category: string; term: string; paymentHint?: PaymentMethod; score: number } | null = null;
  for (const rule of rules) {
    for (const kw of rule.keywords) {
      if (hay.includes(kw)) {
        const score = kw.length + (hay.startsWith(kw) ? 4 : 0);
        if (!bestRule || score > bestRule.score) {
          bestRule = { category: rule.category, term: kw.trim(), paymentHint: rule.paymentHint, score };
        }
      }
    }
  }

  const pmResult = detectPaymentMethod(hay, bestRule?.paymentHint || fallbackPayment);

  if (bestRule) {
    return {
      type: detectedType,
      category: bestRule.category,
      paymentMethod: pmResult.method,
      merchant: extractMerchant(rawText),
      confidence: bestRule.score >= 6 ? 'high' : 'medium',
      source: 'keyword',
      matchedTerm: bestRule.term,
    };
  }

  return {
    type: detectedType,
    category: detectedType === 'income' ? 'Salary' : 'Other',
    paymentMethod: pmResult.method,
    merchant: extractMerchant(rawText),
    confidence: 'low',
    source: 'default',
  };
}

export interface AutoScheduleSuggestion {
  kind: SubscriptionKind;
  cycle: BillingCycle;
  category: string;
  matchedTerm?: string;
}

const TODO_TERMS = [
  'pay tax',
  'file tax',
  'tax return',
  'renew license',
  'passport',
  'visa',
  'call ',
  'email ',
  'submit',
  'review',
  'check ',
  'audit',
  'receipt',
  'claim',
  'reimburse',
  'reminder',
  'todo',
  'task',
  'appointment',
  'transfer to',
];

export function inferScheduleMeta(rawText: string): AutoScheduleSuggestion {
  const hay = rawText.trim().toLowerCase();
  const isTodo = TODO_TERMS.some((term) => hay.includes(term));

  let cycle: BillingCycle = isTodo ? 'once' : 'monthly';
  if (/\b(year|yearly|annual|annually)\b/.test(hay)) cycle = 'yearly';
  else if (/\b(quarter|quarterly|3\s*month)\b/.test(hay)) cycle = 'quarterly';
  else if (/\b(week|weekly)\b/.test(hay)) cycle = 'weekly';
  else if (/\b(once|one-time|one time|tomorrow|today)\b/.test(hay)) cycle = 'once';

  const txGuess = inferTransactionMeta(rawText, {
    pinnedType: 'expense',
    currentType: 'expense',
  });

  const category =
    txGuess.source === 'keyword'
      ? txGuess.category
      : isTodo
        ? 'Other'
        : 'Subscriptions';

  return {
    kind: isTodo ? 'todo' : 'subscription',
    cycle,
    category,
    matchedTerm: txGuess.matchedTerm,
  };
}

export function inferBillMeta(itemDescription: string): {
  suggestedTaxRate: number;
  suggestedNotes: string;
  label: string;
} {
  const hay = itemDescription.trim().toLowerCase();
  if (/\bgst\b/.test(hay)) {
    return { suggestedTaxRate: 18, suggestedNotes: 'Includes GST. Payable within 7 days.', label: 'GST (18%)' };
  }
  if (/\bvat\b/.test(hay)) {
    return { suggestedTaxRate: 5, suggestedNotes: 'Includes VAT. Payable within 7 days.', label: 'VAT (5%)' };
  }
  if (/\b(design|consult|development|freelance|retainer|service)\b/.test(hay)) {
    return { suggestedTaxRate: 0, suggestedNotes: 'Thank you for working together. Due within 7 days.', label: 'Service terms' };
  }
  return { suggestedTaxRate: 0, suggestedNotes: 'Thank you for your business!', label: 'Standard' };
}
