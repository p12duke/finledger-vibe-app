import React, { useMemo, useState } from 'react';
import { FileDown, X } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { convertAmount, formatMoney } from '../lib/currency';
import { formatMonthLabel, toMonthKey } from '../lib/dates';
import { computeElectricBill } from '../lib/electric';
import { exportMonthlyStatementPdf } from '../lib/pdfExport';

interface Props {
  open: boolean;
  onClose: () => void;
}

export const PdfExportModal: React.FC<Props> = ({ open, onClose }) => {
  const { profile, transactions, subscriptions, showToast } = useFinance();
  const [monthKey, setMonthKey] = useState(toMonthKey());

  const monthOptions = useMemo(() => {
    const set = new Set<string>([toMonthKey()]);
    const now = new Date();
    for (let i = 0; i < 6; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      set.add(toMonthKey(d));
    }
    transactions.forEach((t) => set.add(t.monthKey));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [transactions]);

  const monthTx = useMemo(
    () => transactions.filter((t) => t.monthKey === monthKey),
    [transactions, monthKey],
  );

  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const t of monthTx) {
      const val = convertAmount(t.amount, t.currency, profile.currency, profile.convertFx);
      if (t.type === 'income') income += val;
      else expense += val;
    }
    return { income, expense, net: income - expense };
  }, [monthTx, profile.currency, profile.convertFx]);

  const electricEstimate = useMemo(
    () => computeElectricBill(profile.electricConfig).projectedMonthlyBill,
    [profile.electricConfig],
  );

  if (!open) return null;

  const handleDownload = () => {
    exportMonthlyStatementPdf({
      monthLabel: formatMonthLabel(monthKey),
      monthKey,
      userName: profile.displayName || 'FinLedger User',
      currency: profile.currency,
      convertFx: profile.convertFx,
      transactions: monthTx,
      subscriptions,
      electricEstimate,
    });
    showToast(`Downloaded PDF for ${formatMonthLabel(monthKey)}`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="animate-sheet-up w-full max-w-md rounded-t-3xl border border-slate-200 bg-white sm:rounded-2xl dark:border-slate-800 dark:bg-[#131926]">
        <div className="mx-auto my-2.5 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden dark:bg-slate-700" />
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Monthly PDF Statement
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export dialog"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 p-5">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Select Month
            </label>
            <select
              value={monthKey}
              onChange={(e) => setMonthKey(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {monthOptions.map((mk) => (
                <option key={mk} value={mk}>
                  {formatMonthLabel(mk)}
                </option>
              ))}
            </select>
          </div>

          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            <div className="flex items-center justify-between px-4 py-3 text-sm">
              <span className="text-slate-600 dark:text-slate-400">Transactions included</span>
              <span className="font-mono font-medium text-slate-900 tabular-nums dark:text-slate-100">
                {monthTx.length}
              </span>
            </div>
            <div className="flex items-center justify-between px-4 py-3 text-sm">
              <span className="text-slate-600 dark:text-slate-400">Total Income</span>
              <span className="font-mono font-medium text-emerald-700 tabular-nums dark:text-emerald-400">
                {formatMoney(summary.income, profile.currency)}
              </span>
            </div>
            <div className="flex items-center justify-between px-4 py-3 text-sm">
              <span className="text-slate-600 dark:text-slate-400">Total Expenses</span>
              <span className="font-mono font-medium text-rose-700 tabular-nums dark:text-rose-400">
                {formatMoney(summary.expense, profile.currency)}
              </span>
            </div>
            <div className="flex items-center justify-between px-4 py-3 text-sm">
              <span className="font-medium text-slate-900 dark:text-slate-100">Net Balance</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                {formatMoney(summary.net, profile.currency)}
              </span>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Includes your category breakdown table, full itemized transaction ledger, projected electric bill, and active subscription count formatted in {profile.currency}.
          </p>

          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-medium text-white transition-colors hover:bg-emerald-800"
          >
            <FileDown className="h-4 w-4" />
            Download PDF Statement
          </button>
        </div>
      </div>
    </div>
  );
};
