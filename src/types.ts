import type { Timestamp } from 'firebase/firestore';

export type CurrencyCode =
  | 'INR'
  | 'USD'
  | 'EUR'
  | 'GBP'
  | 'JPY'
  | 'AUD'
  | 'CAD'
  | 'SGD'
  | 'AED';

export type PaymentMethod =
  | 'UPI'
  | 'Card'
  | 'Cash'
  | 'Bank Transfer'
  | 'Wallet'
  | 'Other';

export type TransactionType = 'expense' | 'income';

export type SubscriptionKind = 'subscription' | 'todo';
export type BillingCycle = 'once' | 'weekly' | 'monthly' | 'quarterly' | 'yearly';
export type SubscriptionStatus = 'active' | 'paused' | 'completed';
export type BillStatus = 'draft' | 'unpaid' | 'paid';

export type AppTab = 'home' | 'analytics' | 'electric' | 'calendar' | 'bills' | 'settings';

export const CURRENCY_CODES: CurrencyCode[] = [
  'INR',
  'USD',
  'EUR',
  'GBP',
  'JPY',
  'AUD',
  'CAD',
  'SGD',
  'AED',
];

export const PAYMENT_METHODS: PaymentMethod[] = [
  'UPI',
  'Card',
  'Cash',
  'Bank Transfer',
  'Wallet',
  'Other',
];

export const EXPENSE_CATEGORIES = [
  'Food & Dining',
  'Groceries',
  'Transport',
  'Utilities',
  'Electricity',
  'Rent & Housing',
  'Shopping',
  'Subscriptions',
  'Health',
  'Education',
  'Entertainment',
  'Travel',
  'Other',
] as const;

export const INCOME_CATEGORIES = [
  'Salary',
  'Freelance',
  'Business',
  'Investments',
  'Refund',
  'Gift',
  'Other',
] as const;

export const CATEGORY_COLORS: Record<string, string> = {
  'Food & Dining': '#047857',
  Groceries: '#0D9488',
  Transport: '#0284C7',
  Utilities: '#2563EB',
  Electricity: '#0EA5E9',
  'Rent & Housing': '#4F46E5',
  Shopping: '#9333EA',
  Subscriptions: '#D97706',
  Health: '#E11D48',
  Education: '#475569',
  Entertainment: '#EA580C',
  Travel: '#0891B2',
  Salary: '#059669',
  Freelance: '#10B981',
  Business: '#047857',
  Investments: '#0284C7',
  Refund: '#64748B',
  Gift: '#D97706',
  Other: '#6B7280',
};

export interface ElectricSlab {
  uptoUnits: number; // 0 means infinity / remaining
  rate: number;
}

export interface ElectricConfig {
  providerName: string;
  consumerId: string;
  billingStartDay: number;
  previousReading: number;
  currentReading: number;
  fixedCharge: number;
  taxPercent: number;
  baseWatts: number;
  webhookUrl: string;
  slabs: ElectricSlab[];
}

export const DEFAULT_ELECTRIC_CONFIG: ElectricConfig = {
  providerName: 'State Power Distribution',
  consumerId: 'ELC-409281',
  billingStartDay: 1,
  previousReading: 4120,
  currentReading: 4286.4,
  fixedCharge: 120,
  taxPercent: 5,
  baseWatts: 485,
  webhookUrl: '',
  slabs: [
    { uptoUnits: 100, rate: 4.5 },
    { uptoUnits: 200, rate: 6.2 },
    { uptoUnits: 400, rate: 8.1 },
    { uptoUnits: 0, rate: 9.8 },
  ],
};

export type ThemeMode = 'light' | 'dark' | 'silver' | 'blacked';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  currency: CurrencyCode;
  convertFx: boolean;
  monthlyBudget: number;
  theme: ThemeMode;
  businessName: string;
  businessUpiId: string;
  electricConfig: ElectricConfig;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TransactionRecord {
  id: string;
  ownerId: string;
  type: TransactionType;
  amount: number;
  currency: CurrencyCode;
  category: string;
  title: string;
  merchant: string;
  paymentMethod: PaymentMethod;
  date: string; // YYYY-MM-DD
  monthKey: string; // YYYY-MM
  notes: string;
  upiId: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface SubscriptionItem {
  id: string;
  ownerId: string;
  kind: SubscriptionKind;
  title: string;
  amount: number;
  currency: CurrencyCode;
  category: string;
  cycle: BillingCycle;
  dueDay: number;
  nextDueDate: string; // YYYY-MM-DD
  lastPaidMonth: string; // YYYY-MM or empty
  status: SubscriptionStatus;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface BillLineItem {
  id: string;
  description: string;
  qty: number;
  unitPrice: number;
}

export interface BillInvoice {
  id: string;
  ownerId: string;
  billNumber: string;
  customerName: string;
  customerContact: string;
  issueDate: string;
  dueDate: string;
  items: BillLineItem[];
  subtotal: number;
  taxRate: number;
  discount: number;
  total: number;
  currency: CurrencyCode;
  upiId: string;
  status: BillStatus;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ElectricReading {
  id: string;
  ownerId: string;
  readingDate: string;
  readingKwh: number;
  unitsConsumed: number;
  estimatedCost: number;
  note: string;
  createdAt?: Timestamp;
}

// Validation bounds matching firebase-blueprint.json verbatim
export const LIMITS = {
  DISPLAY_NAME: 80,
  TITLE: 100,
  MERCHANT: 80,
  CATEGORY: 40,
  NOTES: 300,
  UPI_ID: 120,
  BILL_NUMBER: 40,
  CUSTOMER_NAME: 100,
  CUSTOMER_CONTACT: 80,
  MAX_BILL_ITEMS: 20,
  PROVIDER_NAME: 80,
  CONSUMER_ID: 60,
  WEBHOOK_URL: 300,
  READING_NOTE: 200,
  MAX_AMOUNT: 1000000000,
};
