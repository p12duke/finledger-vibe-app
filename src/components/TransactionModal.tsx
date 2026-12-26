import React, { useEffect, useMemo, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import {
  CURRENCY_CODES,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
  type CurrencyCode,
  type PaymentMethod,
  type TransactionRecord,
  type TransactionType,
} from '../types';
import { toDateStr } from '../lib/dates';
import { inferTransactionMeta } from '../lib/autoCategorize';
import { useFormMode } from '../hooks/useFormMode';
import { FormModeToggle } from './FormModeToggle';
import { useFinance } from '../context/FinanceContext';

export interface TransactionDraft {
  type?: TransactionType;
  amount?: string;
  currency?: CurrencyCode;
  category?: string;
  title?: string;
  merchant?: string;
  paymentMethod?: PaymentMethod;
  date?: string;
  notes?: string;
  upiId?: string;
}

interface Props {
  open: boolean;
  editing?: TransactionRecord | null;
  initialDraft?: TransactionDraft | null;
  onClose: () => void;
}

export const TransactionModal: React.FC<Props> = ({ open, editing, initialDraft, onClose }) => {
  const { profile, transactions, addTransaction, updateTransaction } = useFinance();
  const [formMode, setFormMode] = useFormMode();

  const [type, setType] = useState<TransactionType>('expense');
  const [pinnedType, setPinnedType] = useState<TransactionType | null>(null);
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>(profile.currency);
  const [category, setCategory] = useState<string>('Food & Dining');
  const [manualCategory, setManualCategory] = useState(false);
  const [title, setTitle] = useState('');
  const [merchant, setMerchant] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [manualPayment, setManualPayment] = useState(false);
  const [date, setDate] = useState(toDateStr());
  const [notes, setNotes] = useState('');
  const [upiId, setUpiId] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setType(editing.type);
      setPinnedType(editing.type);
      setAmount(String(editing.amount));
      setCurrency(editing.currency);
      setCategory(editing.category);
      setManualCategory(true);
      setTitle(editing.title);
      setMerchant(editing.merchant);
      setPaymentMethod(editing.paymentMethod);
      setManualPayment(true);
      setDate(editing.date);
      setNotes(editing.notes);
      setUpiId(editing.upiId);
    } else if (initialDraft) {
      const nextType = initialDraft.type || 'expense';
      setType(nextType);
      setPinnedType(initialDraft.type || null);
      setAmount(initialDraft.amount || '');
      setCurrency(initialDraft.currency || profile.currency);
      setCategory(initialDraft.category || (nextType === 'income' ? 'Salary' : 'Food & Dining'));
      setManualCategory(Boolean(initialDraft.category));
      setTitle(initialDraft.title || '');
      setMerchant(initialDraft.merchant || '');
      setPaymentMethod(initialDraft.paymentMethod || 'UPI');
      setManualPayment(Boolean(initialDraft.paymentMethod));
      setDate(initialDraft.date || toDateStr());
      setNotes(initialDraft.notes || '');
      setUpiId(initialDraft.upiId || '');
    } else {
      setType('expense');
      setPinnedType(null);
      setAmount('');
      setCurrency(profile.currency);
      setCategory('Food & Dining');
      setManualCategory(false);
      setTitle('');
      setMerchant('');
      setPaymentMethod('UPI');
      setManualPayment(false);
      setDate(toDateStr());
      setNotes('');
      setUpiId('');
    }
  }, [open, editing, initialDraft, profile.currency]);

  const suggestion = useMemo(
    () =>
      inferTransactionMeta(`${title} ${merchant} ${notes}`, {
        pinnedType,
        currentType: type,
        recentTransactions: transactions,
        fallbackPayment: manualPayment ? paymentMethod : 'UPI',
      }),
    [title, merchant, notes, pinnedType, type, transactions, manualPayment, paymentMethod],
  );

  // In Minimal mode (or while not manually overridden), keep live auto-detected values visible
  const effectiveType: TransactionType =
    formMode === 'minimal' && !editing ? suggestion.type : type;
  const effectiveCategory =
    manualCategory || (formMode === 'detailed' && Boolean(editing))
      ? category
      : formMode === 'minimal'
        ? suggestion.category
        : title.trim()
          ? suggestion.category
          : category;
  const effectivePayment: PaymentMethod =
    manualPayment || (formMode === 'detailed' && Boolean(editing))
      ? paymentMethod
      : formMode === 'minimal'
        ? suggestion.paymentMethod
        : paymentMethod;
  const effectiveMerchant =
    merchant.trim() || (formMode === 'minimal' ? suggestion.merchant : '');

  if (!open) return null;

  const categories = effectiveType === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0 || !title.trim()) return;
    setSubmitting(true);
    try {
      const payload = {
        type: effectiveType,
        amount: num,
        currency,
        category: effectiveCategory,
        title: title.trim(),
        merchant: effectiveMerchant,
        paymentMethod: effectivePayment,
        date,
        notes: notes.trim(),
        upiId: upiId.trim(),
      };
      if (editing) {
        await updateTransaction(editing.id, payload);
      } else {
        await addTransaction(payload);
      }
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="animate-sheet-up max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-slate-200 bg-white sm:rounded-2xl dark:border-slate-800 dark:bg-[#131926]">
        <div className="mx-auto my-2.5 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden dark:bg-slate-700" />
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {editing ? 'Edit Entry' : 'Record Transaction'}
          </h2>
          <div className="flex items-center gap-2">
            <FormModeToggle mode={formMode} onChange={setFormMode} compact />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {/* Segmented Type Toggle */}
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80">
            {(['expense', 'income'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setType(t);
                  setPinnedType(t);
                  if (!manualCategory) {
                    setCategory(t === 'expense' ? EXPENSE_CATEGORIES[0] : INCOME_CATEGORIES[0]);
                  }
                }}
                className={`min-h-[40px] rounded-lg text-sm font-medium capitalize transition-colors ${
                  effectiveType === t
                    ? t === 'expense'
                      ? 'bg-white text-rose-700 shadow-xs dark:bg-[#131926] dark:text-rose-400'
                      : 'bg-white text-emerald-700 shadow-xs dark:bg-[#131926] dark:text-emerald-400'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {formMode === 'minimal' ? (
            <>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Amount ({currency})
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0.01"
                  required
                  autoFocus
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="min-h-[50px] w-full rounded-xl border border-slate-200 bg-white px-4 font-mono text-xl font-semibold text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  What was this for?
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    effectiveType === 'expense'
                      ? 'e.g. Swiggy lunch, Uber airport, Rent, Netflix'
                      : 'e.g. Monthly salary, Client payout, Amazon refund'
                  }
                  className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              {/* Live Auto-Intelligence Classification Summary */}
              <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/70 p-3 dark:border-emerald-900/70 dark:bg-emerald-950/35">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-900 dark:text-emerald-200">
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-400" />
                    <span>
                      Auto: <strong>{effectiveCategory}</strong> · {effectivePayment} · {date}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFormMode('detailed')}
                    className="text-[11px] font-medium text-emerald-800 underline underline-offset-2 hover:text-emerald-950 dark:text-emerald-300"
                  >
                    Edit details
                  </button>
                </div>
                {suggestion.source === 'history' && suggestion.matchedTerm && (
                  <p className="mt-1 text-[11px] text-emerald-800/80 dark:text-emerald-300/80">
                    Matched from your previous entry &ldquo;{suggestion.matchedTerm}&rdquo;
                  </p>
                )}
                {suggestion.source === 'keyword' && suggestion.matchedTerm && (
                  <p className="mt-1 text-[11px] text-emerald-800/80 dark:text-emerald-300/80">
                    Smart-detected from &ldquo;{suggestion.matchedTerm}&rdquo;
                    {effectiveType !== type ? ` · switched to ${effectiveType}` : ''}
                  </p>
                )}
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Override auto category"
                    value={effectiveCategory}
                    onChange={(e) => {
                      setCategory(e.target.value);
                      setManualCategory(true);
                    }}
                    className="min-h-[34px] rounded-lg border border-emerald-200 bg-white px-2 text-xs font-medium text-slate-800 focus:border-emerald-600 focus:outline-none dark:border-emerald-800 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Override payment method"
                    value={effectivePayment}
                    onChange={(e) => {
                      setPaymentMethod(e.target.value as PaymentMethod);
                      setManualPayment(true);
                    }}
                    className="min-h-[34px] rounded-lg border border-emerald-200 bg-white px-2 text-xs font-medium text-slate-800 focus:border-emerald-600 focus:outline-none dark:border-emerald-800 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {PAYMENT_METHODS.map((pm) => (
                      <option key={pm} value={pm}>
                        {pm}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Amount
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0.01"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 font-mono text-base font-medium text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Currency
                  </label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-2.5 text-sm font-medium text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {CURRENCY_CODES.map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Description
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={effectiveType === 'expense' ? 'e.g. Metro pass, Grocery run' : 'e.g. Client payout, Salary'}
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      Category
                    </label>
                    {!manualCategory && suggestion.source !== 'default' && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                        <Sparkles className="h-3 w-3" />
                        Auto
                      </span>
                    )}
                  </div>
                  <select
                    value={effectiveCategory}
                    onChange={(e) => {
                      setCategory(e.target.value);
                      setManualCategory(true);
                    }}
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Payment Method
                  </label>
                  <select
                    value={effectivePayment}
                    onChange={(e) => {
                      setPaymentMethod(e.target.value as PaymentMethod);
                      setManualPayment(true);
                    }}
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {PAYMENT_METHODS.map((pm) => (
                      <option key={pm} value={pm}>
                        {pm}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Merchant / Payee
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={merchant}
                    onChange={(e) => setMerchant(e.target.value)}
                    placeholder="Optional"
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              {effectivePayment === 'UPI' && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    UPI ID (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="merchant@upi"
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 font-mono text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Notes
                </label>
                <textarea
                  rows={2}
                  maxLength={300}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional reference or receipt detail"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
            </>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[46px] flex-1 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[46px] flex-1 rounded-xl bg-emerald-700 text-sm font-medium text-white transition-colors hover:bg-emerald-800 disabled:opacity-60"
            >
              {submitting ? 'Saving...' : editing ? 'Save Changes' : 'Save Entry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
