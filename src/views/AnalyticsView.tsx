import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { FileDown } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { convertAmount, formatMoney } from '../lib/currency';
import { addDays, formatShortDate, toDateStr } from '../lib/dates';
import { CATEGORY_COLORS } from '../types';

type TimeRange = 'weekly' | 'monthly' | 'quarterly' | 'custom';

export const AnalyticsView: React.FC<{ onOpenPdf: () => void }> = ({ onOpenPdf }) => {
  const { profile, transactions } = useFinance();
  const today = toDateStr();

  const [range, setRange] = useState<TimeRange>('monthly');
  const [customStart, setCustomStart] = useState(addDays(today, -29));
  const [customEnd, setCustomEnd] = useState(today);
  const [chartStyle, setChartStyle] = useState<'bar' | 'area'>('bar');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  const { startDate, endDate, dayCount } = useMemo(() => {
    const now = new Date();
    let start = addDays(today, -29);
    let end = today;
    if (range === 'weekly') {
      start = addDays(today, -6);
    } else if (range === 'monthly') {
      start = toDateStr(new Date(now.getFullYear(), now.getMonth(), 1));
    } else if (range === 'quarterly') {
      const qMonth = Math.floor(now.getMonth() / 3) * 3;
      start = toDateStr(new Date(now.getFullYear(), qMonth, 1));
    } else {
      start = customStart <= customEnd ? customStart : customEnd;
      end = customEnd >= customStart ? customEnd : customStart;
    }
    const ms =
      new Date(`${end}T00:00:00`).getTime() - new Date(`${start}T00:00:00`).getTime();
    return {
      startDate: start,
      endDate: end,
      dayCount: Math.max(1, Math.round(ms / 86400000) + 1),
    };
  }, [range, today, customStart, customEnd]);

  const txVal = (amount: number, cur: typeof profile.currency) =>
    convertAmount(amount, cur, profile.currency, profile.convertFx);

  const rangeTransactions = useMemo(() => {
    return transactions.filter((t) => t.date >= startDate && t.date <= endDate);
  }, [transactions, startDate, endDate]);

  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    rangeTransactions.forEach((t) => {
      if (t.type === 'expense') set.add(t.category);
    });
    return Array.from(set).sort();
  }, [rangeTransactions]);

  const scopedTransactions = useMemo(() => {
    if (selectedCategory === 'all') return rangeTransactions;
    return rangeTransactions.filter((t) => t.category === selectedCategory);
  }, [rangeTransactions, selectedCategory]);

  const totals = useMemo(() => {
    let expense = 0;
    let income = 0;
    for (const t of scopedTransactions) {
      const v = txVal(t.amount, t.currency);
      if (t.type === 'expense') expense += v;
      else income += v;
    }
    return {
      expense,
      income,
      net: income - expense,
      dailyAvg: expense / dayCount,
    };
  }, [scopedTransactions, profile.currency, profile.convertFx, dayCount]);

  // Build time series buckets (daily for <= 35 days, weekly/monthly for longer ranges)
  const seriesData = useMemo(() => {
    const buckets = new Map<string, { label: string; expense: number; income: number }>();

    if (range === 'quarterly' || dayCount > 45) {
      for (const t of scopedTransactions) {
        const key = t.date.slice(0, 7);
        const [y, m] = key.split('-').map(Number);
        const label = new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
        const row = buckets.get(key) || { label, expense: 0, income: 0 };
        const v = txVal(t.amount, t.currency);
        if (t.type === 'expense') row.expense += v;
        else row.income += v;
        buckets.set(key, row);
      }
      return Array.from(buckets.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([, val]) => ({
          ...val,
          expense: Number(val.expense.toFixed(2)),
          income: Number(val.income.toFixed(2)),
        }));
    }

    for (let i = 0; i < dayCount; i++) {
      const dStr = addDays(startDate, i);
      buckets.set(dStr, {
        label: range === 'weekly'
          ? new Date(`${dStr}T00:00:00`).toLocaleDateString('en-US', { weekday: 'short' })
          : formatShortDate(dStr),
        expense: 0,
        income: 0,
      });
    }
    for (const t of scopedTransactions) {
      const row = buckets.get(t.date);
      if (!row) continue;
      const v = txVal(t.amount, t.currency);
      if (t.type === 'expense') row.expense += v;
      else row.income += v;
    }
    return Array.from(buckets.values()).map((r) => ({
      ...r,
      expense: Number(r.expense.toFixed(2)),
      income: Number(r.income.toFixed(2)),
    }));
  }, [scopedTransactions, range, dayCount, startDate, profile.currency, profile.convertFx]);

  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, { name: string; value: number; count: number; color: string }>();
    let totalExp = 0;
    for (const t of rangeTransactions) {
      if (t.type !== 'expense') continue;
      const v = txVal(t.amount, t.currency);
      totalExp += v;
      const prev = map.get(t.category) || {
        name: t.category,
        value: 0,
        count: 0,
        color: CATEGORY_COLORS[t.category] || '#64748B',
      };
      prev.value += v;
      prev.count += 1;
      map.set(t.category, prev);
    }
    return Array.from(map.values())
      .sort((a, b) => b.value - a.value)
      .map((item) => ({
        ...item,
        value: Number(item.value.toFixed(2)),
        share: totalExp > 0 ? (item.value / totalExp) * 100 : 0,
      }));
  }, [rangeTransactions, profile.currency, profile.convertFx]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-[0.01em] text-slate-600 dark:text-slate-300 silver:text-[#0F1113] blacked:text-[#0F1113]">
            {formatShortDate(startDate)} – {formatShortDate(endDate)}
          </p>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 silver:text-[#0B0D0F] blacked:text-[#0B0D0F]">
            Spending Analytics
          </h1>
        </div>
        <button
          type="button"
          data-action-btn="pdf"
          onClick={onOpenPdf}
          className="inline-flex min-h-[42px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-rose-200/90 bg-gradient-to-b from-rose-50 to-rose-100/90 px-4 text-sm font-medium text-rose-900 shadow-[0_6px_16px_-4px_rgba(244,63,94,0.28),0_2px_6px_-1px_rgba(15,23,42,0.14)] transition-all hover:-translate-y-0.5 hover:from-rose-100 hover:to-rose-200/80 hover:shadow-[0_10px_20px_-6px_rgba(244,63,94,0.36),0_3px_8px_-1px_rgba(15,23,42,0.16)] active:translate-y-0"
        >
          <FileDown className="h-4 w-4 text-rose-700" />
          Download Monthly PDF
        </button>
      </div>

      {/* Controls Bar: Time Range + Chart Style */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between dark:border-slate-800 dark:bg-[#131926]">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            {(
              [
                ['weekly', 'Weekly'],
                ['monthly', 'Monthly'],
                ['quarterly', 'Quarterly'],
                ['custom', 'Range'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setRange(key)}
                className={`min-h-[38px] whitespace-nowrap rounded-lg px-3 text-xs font-medium transition-colors ${
                  range === key
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-[#131926] dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {range === 'custom' && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                aria-label="Start date"
                className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              <span className="text-xs text-slate-400">to</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                aria-label="End date"
                className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            aria-label="Filter category"
            className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="all">All Categories</option>
            {availableCategories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <div className="flex items-center rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            {(['bar', 'area'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setChartStyle(s)}
                className={`min-h-[32px] rounded-lg px-2.5 text-xs font-medium capitalize ${
                  chartStyle === s
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-[#131926] dark:text-slate-100'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Period Summary KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#131926]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Period Expense</p>
          <p className="mt-1.5 font-mono text-xl font-semibold text-rose-700 tabular-nums dark:text-rose-400">
            {formatMoney(totals.expense, profile.currency, { hideDecimalsIfWhole: true })}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#131926]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Period Income</p>
          <p className="mt-1.5 font-mono text-xl font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
            {formatMoney(totals.income, profile.currency, { hideDecimalsIfWhole: true })}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#131926]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Daily Average</p>
          <p className="mt-1.5 font-mono text-xl font-semibold text-slate-900 tabular-nums dark:text-slate-100">
            {formatMoney(totals.dailyAvg, profile.currency, { hideDecimalsIfWhole: true })}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#131926]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Net Cashflow</p>
          <p
            className={`mt-1.5 font-mono text-xl font-semibold tabular-nums ${
              totals.net >= 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-rose-700 dark:text-rose-400'
            }`}
          >
            {totals.net >= 0 ? '+' : ''}
            {formatMoney(totals.net, profile.currency, { hideDecimalsIfWhole: true })}
          </p>
        </div>
      </div>

      {/* Main Time-Series Chart */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131926]">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Cashflow Over Time
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Income vs Expenses ({profile.currency})
          </span>
        </div>

        {scopedTransactions.length === 0 ? (
          <div className="flex h-64 items-center justify-center text-sm text-slate-500 dark:text-slate-400">
            No data recorded in this range yet.
          </div>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {chartStyle === 'bar' ? (
                <BarChart data={seriesData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => formatMoney(Number(v), profile.currency, { compact: true })}
                    width={62}
                  />
                  <Tooltip
                    formatter={(val: unknown) => formatMoney(Number(val), profile.currency)}
                    contentStyle={{
                      borderRadius: 12,
                      border: '1px solid #E2E8F0',
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="income" name="Income" fill="#059669" radius={[6, 6, 0, 0]} maxBarSize={36} />
                  <Bar dataKey="expense" name="Expense" fill="#E11D48" radius={[6, 6, 0, 0]} maxBarSize={36} />
                </BarChart>
              ) : (
                <AreaChart data={seriesData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => formatMoney(Number(v), profile.currency, { compact: true })}
                    width={62}
                  />
                  <Tooltip
                    formatter={(val: unknown) => formatMoney(Number(val), profile.currency)}
                    contentStyle={{
                      borderRadius: 12,
                      border: '1px solid #E2E8F0',
                      fontSize: 12,
                    }}
                  />
                  <Area type="monotone" dataKey="income" name="Income" stroke="#059669" fill="#059669" fillOpacity={0.14} strokeWidth={2} />
                  <Area type="monotone" dataKey="expense" name="Expense" stroke="#E11D48" fill="#E11D48" fillOpacity={0.14} strokeWidth={2} />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Category Breakdown Donut + Ranked Table */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131926]">
          <h2 className="mb-4 text-base font-semibold text-slate-900 dark:text-slate-100">
            Category Share
          </h2>
          {categoryBreakdown.length === 0 ? (
            <div className="flex h-60 items-center justify-center text-sm text-slate-500 dark:text-slate-400">
              Add expenses in this range to plot categories.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryBreakdown}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={62}
                    outerRadius={94}
                    paddingAngle={2}
                  >
                    {categoryBreakdown.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val: unknown) => formatMoney(Number(val), profile.currency)}
                    contentStyle={{ borderRadius: 12, border: '1px solid #E2E8F0', fontSize: 12 }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131926]">
          <h2 className="mb-4 text-base font-semibold text-slate-900 dark:text-slate-100">
            Ranked Categories
          </h2>
          {categoryBreakdown.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">No expenses to rank yet.</p>
          ) : (
            <div className="space-y-3.5">
              {categoryBreakdown.map((cat) => (
                <button
                  key={cat.name}
                  type="button"
                  onClick={() => setSelectedCategory(selectedCategory === cat.name ? 'all' : cat.name)}
                  className="block w-full text-left"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {cat.name}{' '}
                      <span className="font-normal text-slate-400">· {cat.count}</span>
                    </span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                      {formatMoney(cat.value, profile.currency, { hideDecimalsIfWhole: true })}{' '}
                      <span className="font-normal text-slate-500">({cat.share.toFixed(0)}%)</span>
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.max(4, cat.share)}%`,
                        backgroundColor: cat.color,
                      }}
                    />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
