import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Car,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileDown,
  GraduationCap,
  HeartPulse,
  Home as HomeIcon,
  Pencil,
  Plane,
  Plus,
  QrCode,
  ReceiptText,
  Repeat,
  Search,
  ShoppingBag,
  Trash2,
  TrendingUp,
  Tv,
  Utensils,
  Wallet,
  Zap,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { convertAmount, formatMoney } from '../lib/currency';
import { formatMonthLabel, formatShortDate, toDateStr, toMonthKey } from '../lib/dates';
import { computeElectricBill } from '../lib/electric';
import {
  CATEGORY_COLORS,
  EXPENSE_CATEGORIES,
  type AppTab,
  type TransactionRecord,
} from '../types';

interface Props {
  onAddTransaction: () => void;
  onEditTransaction: (tx: TransactionRecord) => void;
  onOpenPdf: () => void;
  onNavigate: (tab: AppTab, subTab?: string) => void;
}

function getCategoryIcon(category: string, isIncome: boolean) {
  if (isIncome) return TrendingUp;
  switch (category) {
    case 'Food & Dining':
    case 'Groceries':
      return Utensils;
    case 'Transport':
      return Car;
    case 'Utilities':
    case 'Electricity':
      return Zap;
    case 'Rent & Housing':
      return HomeIcon;
    case 'Shopping':
      return ShoppingBag;
    case 'Subscriptions':
      return Repeat;
    case 'Health':
      return HeartPulse;
    case 'Education':
      return GraduationCap;
    case 'Entertainment':
      return Tv;
    case 'Travel':
      return Plane;
    default:
      return CreditCard;
  }
}

export const DashboardView: React.FC<Props> = ({
  onAddTransaction,
  onEditTransaction,
  onOpenPdf,
  onNavigate,
}) => {
  const {
    profile,
    transactions,
    subscriptions,
    bills,
    dataLoading,
    deleteTransaction,
    seedSampleData,
  } = useFinance();

  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'expense' | 'income'>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [seeding, setSeeding] = useState(false);
  const [activeSlice, setActiveSlice] = useState<string | null>(null);
  const [heroIndex, setHeroIndex] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const HERO_SLIDE_COUNT = 4;

  const today = toDateStr();
  const currentMonth = toMonthKey();

  const txVal = (t: TransactionRecord) =>
    convertAmount(t.amount, t.currency, profile.currency, profile.convertFx);

  const stats = useMemo(() => {
    let todayExpense = 0;
    let monthExpense = 0;
    let monthIncome = 0;
    let txCount = 0;
    for (const t of transactions) {
      const val = txVal(t);
      if (t.date === today && t.type === 'expense') todayExpense += val;
      if (t.monthKey === currentMonth) {
        txCount += 1;
        if (t.type === 'expense') monthExpense += val;
        else monthIncome += val;
      }
    }
    const net = monthIncome - monthExpense;
    const budget = profile.monthlyBudget || 0;
    const budgetPct = budget > 0 ? Math.min(100, Math.round((monthExpense / budget) * 100)) : 0;
    const savingsRate =
      monthIncome > 0 ? Math.max(-100, Math.min(100, Math.round((net / monthIncome) * 100))) : 0;
    return { todayExpense, monthExpense, monthIncome, net, budget, budgetPct, savingsRate, txCount };
  }, [transactions, profile.currency, profile.convertFx, profile.monthlyBudget, today, currentMonth]);

  // Monthly Expense Breakdown for the first-page Pie Graph
  const monthlyPieData = useMemo(() => {
    const map = new Map<string, { name: string; value: number; count: number; color: string }>();
    let total = 0;
    for (const t of transactions) {
      if (t.monthKey !== currentMonth || t.type !== 'expense') continue;
      const val = txVal(t);
      total += val;
      const prev = map.get(t.category) || {
        name: t.category,
        value: 0,
        count: 0,
        color: CATEGORY_COLORS[t.category] || '#64748B',
      };
      prev.value += val;
      prev.count += 1;
      map.set(t.category, prev);
    }
    return Array.from(map.values())
      .sort((a, b) => b.value - a.value)
      .map((item) => ({
        ...item,
        value: Number(item.value.toFixed(2)),
        share: total > 0 ? (item.value / total) * 100 : 0,
      }));
  }, [transactions, currentMonth, profile.currency, profile.convertFx]);

  const electric = useMemo(
    () => computeElectricBill(profile.electricConfig),
    [profile.electricConfig],
  );

  const cyclePct = Math.min(
    100,
    Math.round((electric.daysElapsed / Math.max(1, electric.cycleDays)) * 100),
  );

  const upcomingSubs = useMemo(() => {
    return subscriptions.filter((s) => s.status === 'active').slice(0, 3);
  }, [subscriptions]);

  const heroSubStats = useMemo(() => {
    const active = subscriptions.filter((s) => s.status === 'active');
    const totalDue = active.reduce(
      (sum, s) => sum + convertAmount(s.amount, s.currency, profile.currency, profile.convertFx),
      0,
    );
    const todoCount = active.filter((s) => s.kind === 'todo').length;
    const subCount = active.length - todoCount;
    return { activeCount: active.length, subCount, todoCount, totalDue, nextItem: active[0] || null };
  }, [subscriptions, profile.currency, profile.convertFx]);

  const heroBillStats = useMemo(() => {
    let unpaidAmount = 0;
    let unpaidCount = 0;
    let paidCount = 0;
    let totalAmount = 0;
    for (const b of bills) {
      const amt = convertAmount(b.total, b.currency, profile.currency, profile.convertFx);
      totalAmount += amt;
      if (b.status === 'paid') paidCount += 1;
      else if (b.status === 'unpaid') {
        unpaidCount += 1;
        unpaidAmount += amt;
      }
    }
    return { totalCount: bills.length, unpaidCount, unpaidAmount, paidCount, totalAmount };
  }, [bills, profile.currency, profile.convertFx]);

  useEffect(() => {
    if (heroPaused) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % HERO_SLIDE_COUNT);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [heroPaused]);

  const goHero = (next: number) => {
    setHeroIndex((next + HERO_SLIDE_COUNT) % HERO_SLIDE_COUNT);
  };

  const handleHeroTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
    setHeroPaused(true);
  };

  const handleHeroTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current !== null) {
      const dx = (e.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
      if (Math.abs(dx) > 40) {
        goHero(dx < 0 ? heroIndex + 1 : heroIndex - 1);
      }
    }
    touchStartX.current = null;
    setHeroPaused(false);
  };

  const filteredTransactions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((t) => {
      if (filterType !== 'all' && t.type !== filterType) return false;
      if (filterCategory !== 'all' && t.category !== filterCategory) return false;
      if (q) {
        const hay = `${t.title} ${t.merchant} ${t.category} ${t.paymentMethod} ${t.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, search, filterType, filterCategory]);

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedSampleData();
    } finally {
      setSeeding(false);
    }
  };

  const handleSelectCategory = (catName: string) => {
    const next = filterCategory === catName ? 'all' : catName;
    setFilterCategory(next);
    setActiveSlice(next === 'all' ? null : next);
  };

  // Budget Ring math
  const ringRadius = 42;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc - (stats.budgetPct / 100) * ringCirc;
  const ringColor =
    stats.budgetPct >= 95 ? '#E11D48' : stats.budgetPct >= 75 ? '#D97706' : '#059669';

  const highlightedCategory = useMemo(() => {
    if (!activeSlice) return null;
    return monthlyPieData.find((d) => d.name === activeSlice) || null;
  }, [activeSlice, monthlyPieData]);

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-[0.01em] text-slate-600 dark:text-slate-300 silver:text-[#0F1113] blacked:text-[#0F1113]">
            {formatMonthLabel(currentMonth)} · {stats.txCount}{' '}
            {stats.txCount === 1 ? 'entry' : 'entries'} this month
          </p>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-slate-900 sm:text-[28px] dark:text-slate-50 silver:text-[#0B0D0F] blacked:text-[#0B0D0F]">
            Financial Overview
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-action-btn="upi"
            onClick={() => onNavigate('bills', 'scan')}
            className="inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap rounded-xl border border-sky-200/90 bg-gradient-to-b from-sky-50 to-sky-100/90 px-3.5 text-sm font-medium text-sky-900 shadow-[0_6px_16px_-4px_rgba(14,165,233,0.3),0_2px_6px_-1px_rgba(15,23,42,0.14)] transition-all hover:-translate-y-0.5 hover:from-sky-100 hover:to-sky-200/80 hover:shadow-[0_10px_20px_-6px_rgba(14,165,233,0.38),0_3px_8px_-1px_rgba(15,23,42,0.16)] active:translate-y-0"
          >
            <QrCode className="h-4 w-4 text-sky-700" />
            Scan UPI
          </button>
          <button
            type="button"
            data-action-btn="pdf"
            onClick={onOpenPdf}
            className="inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap rounded-xl border border-rose-200/90 bg-gradient-to-b from-rose-50 to-rose-100/90 px-3.5 text-sm font-medium text-rose-900 shadow-[0_6px_16px_-4px_rgba(244,63,94,0.28),0_2px_6px_-1px_rgba(15,23,42,0.14)] transition-all hover:-translate-y-0.5 hover:from-rose-100 hover:to-rose-200/80 hover:shadow-[0_10px_20px_-6px_rgba(244,63,94,0.36),0_3px_8px_-1px_rgba(15,23,42,0.16)] active:translate-y-0"
          >
            <FileDown className="h-4 w-4 text-rose-700" />
            PDF Report
          </button>
          <button
            type="button"
            onClick={onAddTransaction}
            className="inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap rounded-xl bg-emerald-700 px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-emerald-800"
          >
            <Plus className="h-4 w-4" />
            Add Entry
          </button>
        </div>
      </div>

      {/* Interactive Hero Slider Section with Direct Page Hyperlinks (0.05s slide delay) */}
      <section
        aria-label="Overview hero slider"
        aria-roledescription="carousel"
        tabIndex={0}
        onMouseEnter={() => setHeroPaused(true)}
        onMouseLeave={() => setHeroPaused(false)}
        onFocus={() => setHeroPaused(true)}
        onBlur={() => setHeroPaused(false)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') goHero(heroIndex + 1);
          if (e.key === 'ArrowLeft') goHero(heroIndex - 1);
        }}
        onTouchStart={handleHeroTouchStart}
        onTouchEnd={handleHeroTouchEnd}
        className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-950 via-slate-950 to-pink-950 text-white shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
      >
        {/* Sliding Track */}
        <div
          className="hero-slider-track"
          style={{ transform: `translateX(-${heroIndex * 100}%)` }}
        >
          {/* Slide 1: Financial Overview & Analytics (Default Dark Green) */}
          <div
            aria-hidden={heroIndex !== 0}
            className="relative w-full shrink-0 overflow-hidden bg-gradient-to-br from-emerald-900 via-emerald-800 to-teal-700 p-6 pb-14 sm:p-7 sm:pb-14"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 400 200"
              className="pointer-events-none absolute -right-10 -top-6 h-60 w-auto opacity-15"
            >
              <circle cx="290" cy="80" r="110" fill="none" stroke="currentColor" strokeWidth="1.5" />
              <circle cx="290" cy="80" r="75" fill="none" stroke="currentColor" strokeWidth="1.5" />
              <circle cx="290" cy="80" r="40" fill="none" stroke="currentColor" strokeWidth="1.5" />
            </svg>
            <div
              key={`slide-0-${heroIndex === 0 ? 'on' : 'off'}`}
              className={`relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between ${
                heroIndex === 0 ? 'hero-slide-active' : ''
              }`}
            >
              <div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-emerald-100/90">
                  <span className="inline-flex items-center gap-1.5">
                    <Wallet className="h-4 w-4" />
                    Net Monthly Balance · {profile.currency}
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('analytics')}
                    className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs transition-colors hover:bg-white/25"
                  >
                    Open Analytics
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
                <p className="mt-2 font-mono text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl">
                  {stats.net >= 0 ? '+' : ''}
                  {formatMoney(stats.net, profile.currency, { hideDecimalsIfWhole: true })}
                </p>
                <p className="mt-1.5 text-xs text-emerald-100/80">
                  Today&apos;s spend:{' '}
                  <span className="font-mono font-medium text-white tabular-nums">
                    {formatMoney(stats.todayExpense, profile.currency, { hideDecimalsIfWhole: true })}
                  </span>
                  {' · '}
                  {stats.monthIncome > 0
                    ? `${stats.savingsRate}% savings rate`
                    : 'Log income to track savings rate'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => onNavigate('analytics')}
                  className="group rounded-2xl bg-white/10 px-4 py-3 text-left backdrop-blur-xs transition-colors hover:bg-white/18"
                >
                  <p className="flex items-center justify-between gap-1 text-[11px] font-medium text-emerald-100">
                    <span className="flex items-center gap-1">
                      <ArrowDownRight className="h-3.5 w-3.5 text-emerald-300" />
                      Income
                    </span>
                    <ArrowRight className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" />
                  </p>
                  <p className="mt-1 font-mono text-base font-semibold tabular-nums sm:text-lg">
                    {formatMoney(stats.monthIncome, profile.currency, { hideDecimalsIfWhole: true })}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('analytics')}
                  className="group rounded-2xl bg-white/10 px-4 py-3 text-left backdrop-blur-xs transition-colors hover:bg-white/18"
                >
                  <p className="flex items-center justify-between gap-1 text-[11px] font-medium text-emerald-100">
                    <span className="flex items-center gap-1">
                      <ArrowUpRight className="h-3.5 w-3.5 text-rose-300" />
                      Expense
                    </span>
                    <ArrowRight className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" />
                  </p>
                  <p className="mt-1 font-mono text-base font-semibold tabular-nums sm:text-lg">
                    {formatMoney(stats.monthExpense, profile.currency, { hideDecimalsIfWhole: true })}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('electric')}
                  className="group col-span-2 rounded-2xl bg-white/10 px-4 py-3 text-left backdrop-blur-xs transition-colors hover:bg-white/18 sm:col-span-1"
                >
                  <p className="flex items-center justify-between gap-1 text-[11px] font-medium text-emerald-100">
                    <span className="flex items-center gap-1">
                      <Zap className="h-3.5 w-3.5 text-sky-300" />
                      Electric Est.
                    </span>
                    <ArrowRight className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" />
                  </p>
                  <p className="mt-1 font-mono text-base font-semibold tabular-nums sm:text-lg">
                    {formatMoney(electric.totalBill, profile.currency, { hideDecimalsIfWhole: true })}
                  </p>
                </button>
              </div>
            </div>
          </div>

          {/* Slide 2: Live Electric Monitor (Dark Blue) */}
          <div
            aria-hidden={heroIndex !== 1}
            className="relative w-full shrink-0 overflow-hidden bg-gradient-to-br from-[#08142b] via-blue-950 to-blue-800 p-6 pb-14 sm:p-7 sm:pb-14"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 400 200"
              className="pointer-events-none absolute -right-10 -top-6 h-60 w-auto opacity-15"
            >
              <circle cx="290" cy="80" r="110" fill="none" stroke="currentColor" strokeWidth="1.5" />
              <circle cx="290" cy="80" r="75" fill="none" stroke="currentColor" strokeWidth="1.5" />
              <circle cx="290" cy="80" r="40" fill="none" stroke="currentColor" strokeWidth="1.5" />
            </svg>
            <div
              key={`slide-1-${heroIndex === 1 ? 'on' : 'off'}`}
              className={`relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between ${
                heroIndex === 1 ? 'hero-slide-active' : ''
              }`}
            >
              <div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-sky-100/90">
                  <span className="inline-flex items-center gap-1.5">
                    <Zap className="h-4 w-4 text-sky-300" />
                    Live Electric Monitor
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('electric')}
                    className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs transition-colors hover:bg-white/25"
                  >
                    Open Electric
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
                <p className="mt-2 font-mono text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl">
                  {formatMoney(electric.totalBill, profile.currency)}
                </p>
                <p className="mt-1.5 text-xs text-sky-100/80">
                  {profile.electricConfig.providerName || 'Smart Meter'} ·{' '}
                  {electric.cycleDays - electric.daysElapsed} days left in billing cycle
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => onNavigate('electric')}
                  className="rounded-2xl bg-white/10 px-4 py-3 text-left backdrop-blur-xs transition-colors hover:bg-white/18"
                >
                  <p className="text-[11px] font-medium text-sky-100">Units Used</p>
                  <p className="mt-1 font-mono text-base font-semibold tabular-nums sm:text-lg">
                    {electric.unitsUsed.toFixed(1)} kWh
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('electric')}
                  className="rounded-2xl bg-white/10 px-4 py-3 text-left backdrop-blur-xs transition-colors hover:bg-white/18"
                >
                  <p className="text-[11px] font-medium text-sky-100">Cycle Progress</p>
                  <p className="mt-1 font-mono text-base font-semibold tabular-nums sm:text-lg">
                    {cyclePct}%
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('electric')}
                  className="col-span-2 rounded-2xl bg-white/10 px-4 py-3 text-left backdrop-blur-xs transition-colors hover:bg-white/18 sm:col-span-1"
                >
                  <p className="text-[11px] font-medium text-sky-100">Projected Bill</p>
                  <p className="mt-1 font-mono text-base font-semibold tabular-nums sm:text-lg">
                    {formatMoney(electric.projectedMonthlyBill, profile.currency, { hideDecimalsIfWhole: true })}
                  </p>
                </button>
              </div>
            </div>
          </div>

          {/* Slide 3: Subscriptions & Calendar (Dark Violet) */}
          <div
            aria-hidden={heroIndex !== 2}
            className="relative w-full shrink-0 overflow-hidden bg-gradient-to-br from-[#190a36] via-violet-950 to-purple-800 p-6 pb-14 sm:p-7 sm:pb-14"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 400 200"
              className="pointer-events-none absolute -right-10 -top-6 h-60 w-auto opacity-15"
            >
              <circle cx="290" cy="80" r="110" fill="none" stroke="currentColor" strokeWidth="1.5" />
              <circle cx="290" cy="80" r="75" fill="none" stroke="currentColor" strokeWidth="1.5" />
              <circle cx="290" cy="80" r="40" fill="none" stroke="currentColor" strokeWidth="1.5" />
            </svg>
            <div
              key={`slide-2-${heroIndex === 2 ? 'on' : 'off'}`}
              className={`relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between ${
                heroIndex === 2 ? 'hero-slide-active' : ''
              }`}
            >
              <div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-violet-100/90">
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="h-4 w-4 text-violet-300" />
                    Subscriptions &amp; Reminders
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('calendar')}
                    className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs transition-colors hover:bg-white/25"
                  >
                    Open Calendar
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
                <p className="mt-2 font-mono text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl">
                  {formatMoney(heroSubStats.totalDue, profile.currency, { hideDecimalsIfWhole: true })}
                </p>
                <p className="mt-1.5 text-xs text-violet-100/80">
                  {heroSubStats.nextItem
                    ? `Next due: ${heroSubStats.nextItem.title} (${formatShortDate(heroSubStats.nextItem.nextDueDate)})`
                    : 'No active renewals scheduled'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => onNavigate('calendar')}
                  className="rounded-2xl bg-white/10 px-4 py-3 text-left backdrop-blur-xs transition-colors hover:bg-white/18"
                >
                  <p className="text-[11px] font-medium text-violet-100">Active Subs</p>
                  <p className="mt-1 font-mono text-base font-semibold tabular-nums sm:text-lg">
                    {heroSubStats.subCount}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('calendar')}
                  className="rounded-2xl bg-white/10 px-4 py-3 text-left backdrop-blur-xs transition-colors hover:bg-white/18"
                >
                  <p className="text-[11px] font-medium text-violet-100">Open Todos</p>
                  <p className="mt-1 font-mono text-base font-semibold tabular-nums sm:text-lg">
                    {heroSubStats.todoCount}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('calendar')}
                  className="col-span-2 rounded-2xl bg-white/10 px-4 py-3 text-left backdrop-blur-xs transition-colors hover:bg-white/18 sm:col-span-1"
                >
                  <p className="text-[11px] font-medium text-violet-100">Total Scheduled</p>
                  <p className="mt-1 font-mono text-base font-semibold tabular-nums sm:text-lg">
                    {heroSubStats.activeCount} items
                  </p>
                </button>
              </div>
            </div>
          </div>

          {/* Slide 4: Bills & UPI Scanner (Dark Pink) */}
          <div
            aria-hidden={heroIndex !== 3}
            className="relative w-full shrink-0 overflow-hidden bg-gradient-to-br from-[#2d0a1f] via-pink-950 to-pink-800 p-6 pb-14 sm:p-7 sm:pb-14"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 400 200"
              className="pointer-events-none absolute -right-10 -top-6 h-60 w-auto opacity-15"
            >
              <circle cx="290" cy="80" r="110" fill="none" stroke="currentColor" strokeWidth="1.5" />
              <circle cx="290" cy="80" r="75" fill="none" stroke="currentColor" strokeWidth="1.5" />
              <circle cx="290" cy="80" r="40" fill="none" stroke="currentColor" strokeWidth="1.5" />
            </svg>
            <div
              key={`slide-3-${heroIndex === 3 ? 'on' : 'off'}`}
              className={`relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between ${
                heroIndex === 3 ? 'hero-slide-active' : ''
              }`}
            >
              <div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-pink-100/90">
                  <span className="inline-flex items-center gap-1.5">
                    <ReceiptText className="h-4 w-4 text-pink-300" />
                    Bills &amp; UPI Invoices
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('bills', 'make')}
                    className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs transition-colors hover:bg-white/25"
                  >
                    Open Bills
                    <ArrowRight className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    data-action-btn="upi"
                    onClick={() => onNavigate('bills', 'scan')}
                    className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-100 px-2.5 py-0.5 text-[11px] font-medium text-sky-950 shadow-[0_4px_12px_-2px_rgba(0,0,0,0.3)] transition-all hover:bg-white hover:shadow-[0_6px_14px_-2px_rgba(0,0,0,0.36)]"
                  >
                    <QrCode className="h-3 w-3 text-sky-700" />
                    Scan UPI
                  </button>
                </div>
                <p className="mt-2 font-mono text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl">
                  {formatMoney(heroBillStats.unpaidAmount, profile.currency, { hideDecimalsIfWhole: true })}
                </p>
                <p className="mt-1.5 text-xs text-pink-100/80">
                  Pending unpaid balance across {heroBillStats.totalCount} generated invoice
                  {heroBillStats.totalCount === 1 ? '' : 's'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => onNavigate('bills', 'make')}
                  className="rounded-2xl bg-white/10 px-4 py-3 text-left backdrop-blur-xs transition-colors hover:bg-white/18"
                >
                  <p className="text-[11px] font-medium text-pink-100">Unpaid</p>
                  <p className="mt-1 font-mono text-base font-semibold tabular-nums sm:text-lg">
                    {heroBillStats.unpaidCount}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('bills', 'make')}
                  className="rounded-2xl bg-white/10 px-4 py-3 text-left backdrop-blur-xs transition-colors hover:bg-white/18"
                >
                  <p className="text-[11px] font-medium text-pink-100">Paid</p>
                  <p className="mt-1 font-mono text-base font-semibold tabular-nums sm:text-lg">
                    {heroBillStats.paidCount}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('bills', 'make')}
                  className="col-span-2 rounded-2xl bg-white/10 px-4 py-3 text-left backdrop-blur-xs transition-colors hover:bg-white/18 sm:col-span-1"
                >
                  <p className="text-[11px] font-medium text-pink-100">Total Billed</p>
                  <p className="mt-1 font-mono text-base font-semibold tabular-nums sm:text-lg">
                    {formatMoney(heroBillStats.totalAmount, profile.currency, { hideDecimalsIfWhole: true })}
                  </p>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Slider Controls: Quick Page Links + Prev/Next + Dots */}
        <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 border-t border-white/10 bg-black/15 px-5 py-2 backdrop-blur-xs sm:px-7">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(
              [
                ['Overview', 0],
                ['Electric', 1],
                ['Calendar', 2],
                ['Bills', 3],
              ] as const
            ).map(([label, idx]) => (
              <button
                key={label}
                type="button"
                onClick={() => goHero(idx)}
                className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  heroIndex === idx
                    ? 'bg-white/25 text-white'
                    : 'text-white/75 hover:bg-white/10 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <div className="hidden items-center gap-1.5 sm:flex" role="tablist" aria-label="Choose hero slide">
              {[0, 1, 2, 3].map((idx) => (
                <button
                  key={idx}
                  type="button"
                  role="tab"
                  aria-selected={heroIndex === idx}
                  aria-label={`Show slide ${idx + 1}`}
                  onClick={() => goHero(idx)}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    heroIndex === idx ? 'w-5 bg-white' : 'w-1.5 bg-white/40 hover:bg-white/70'
                  }`}
                />
              ))}
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => goHero(heroIndex - 1)}
                aria-label="Previous hero slide"
                className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/25"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => goHero(heroIndex + 1)}
                aria-label="Next hero slide"
                className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/25"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Main Visual Section: Monthly Expense Pie Graph + Category Breakdown */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-[#131926]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Monthly Expense Breakdown
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {formatMonthLabel(currentMonth)} · Tap a slice to filter ledger
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400"
            >
              Full Analytics →
            </button>
          </div>

          {monthlyPieData.length === 0 ? (
            <div className="mt-6 flex flex-col items-center justify-center gap-4 py-6 text-center sm:flex-row sm:text-left">
              <div className="relative flex h-44 w-44 shrink-0 items-center justify-center">
                <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
                  <circle
                    cx="60"
                    cy="60"
                    r="46"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="16"
                    className="text-slate-100 dark:text-slate-800"
                  />
                  <circle
                    cx="60"
                    cy="60"
                    r="46"
                    fill="none"
                    stroke="#047857"
                    strokeWidth="16"
                    strokeDasharray="60 230"
                    strokeLinecap="round"
                    opacity="0.35"
                  />
                </svg>
                <div className="absolute text-center">
                  <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                    {formatMoney(0, profile.currency, { hideDecimalsIfWhole: true })}
                  </p>
                  <p className="text-[11px] text-slate-500">This month</p>
                </div>
              </div>
              <div className="max-w-xs space-y-2.5">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  No expenses logged for {formatMonthLabel(currentMonth)}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Add an expense or load sample data to populate your interactive monthly expense pie graph.
                </p>
                <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
                  <button
                    type="button"
                    onClick={onAddTransaction}
                    className="min-h-[38px] rounded-xl bg-emerald-700 px-3.5 text-xs font-medium text-white hover:bg-emerald-800"
                  >
                    Log Expense
                  </button>
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={handleSeed}
                    className="min-h-[38px] rounded-xl border border-slate-200 px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200"
                  >
                    {seeding ? 'Loading...' : 'Load Sample Data'}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 items-center gap-5 sm:grid-cols-2">
              <div className="relative h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={monthlyPieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={62}
                      outerRadius={94}
                      paddingAngle={2.5}
                      strokeWidth={0}
                      onMouseEnter={(_, idx) => setActiveSlice(monthlyPieData[idx]?.name ?? null)}
                      onMouseLeave={() =>
                        setActiveSlice(filterCategory !== 'all' ? filterCategory : null)
                      }
                      onClick={(entry) => {
                        if (entry?.name) handleSelectCategory(String(entry.name));
                      }}
                    >
                      {monthlyPieData.map((entry) => {
                        const dimmed = activeSlice && activeSlice !== entry.name;
                        return (
                          <Cell
                            key={entry.name}
                            fill={entry.color}
                            opacity={dimmed ? 0.35 : 1}
                            style={{ cursor: 'pointer', transition: 'opacity 160ms ease' }}
                          />
                        );
                      })}
                    </Pie>
                    <Tooltip
                      formatter={(val: unknown) => formatMoney(Number(val), profile.currency)}
                      contentStyle={{
                        borderRadius: 12,
                        border: '1px solid #E2E8F0',
                        fontSize: 12,
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
                  <span className="max-w-[110px] truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {highlightedCategory ? highlightedCategory.name : 'Monthly Total'}
                  </span>
                  <span className="mt-0.5 font-mono text-base font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                    {formatMoney(
                      highlightedCategory ? highlightedCategory.value : stats.monthExpense,
                      profile.currency,
                      { hideDecimalsIfWhole: true },
                    )}
                  </span>
                  {highlightedCategory && (
                    <span className="text-[11px] text-slate-500 tabular-nums">
                      {highlightedCategory.share.toFixed(0)}% of spend
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                {monthlyPieData.slice(0, 6).map((item) => {
                  const selected = filterCategory === item.name;
                  return (
                    <button
                      key={item.name}
                      type="button"
                      onClick={() => handleSelectCategory(item.name)}
                      className={`block w-full rounded-xl px-2.5 py-2 text-left transition-colors ${
                        selected
                          ? 'bg-slate-100 dark:bg-slate-800/80'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="flex min-w-0 items-center gap-2 font-medium text-slate-800 dark:text-slate-200">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: item.color }}
                          />
                          <span className="truncate">{item.name}</span>
                        </span>
                        <span className="shrink-0 font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                          {item.share.toFixed(0)}%
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-center justify-between gap-3">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${Math.max(4, item.share)}%`,
                              backgroundColor: item.color,
                            }}
                          />
                        </div>
                        <span className="shrink-0 font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                          {formatMoney(item.value, profile.currency, { hideDecimalsIfWhole: true })}
                        </span>
                      </div>
                    </button>
                  );
                })}
                {filterCategory !== 'all' && (
                  <button
                    type="button"
                    onClick={() => {
                      setFilterCategory('all');
                      setActiveSlice(null);
                    }}
                    className="px-2.5 text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                  >
                    Clear category filter
                  </button>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Right Side Stacked Utility Cards: Budget Ring + Live Electric + Schedule */}
        <div className="flex flex-col gap-4 lg:col-span-5">
          {/* Budget Ring Card */}
          <div className="flex items-center gap-5 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131926]">
            <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
              <svg viewBox="0 0 104 104" className="h-full w-full -rotate-90">
                <circle
                  cx="52"
                  cy="52"
                  r={ringRadius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="9"
                  className="text-slate-100 dark:text-slate-800"
                />
                <circle
                  cx="52"
                  cy="52"
                  r={ringRadius}
                  fill="none"
                  stroke={ringColor}
                  strokeWidth="9"
                  strokeDasharray={ringCirc}
                  strokeDashoffset={ringOffset}
                  strokeLinecap="round"
                  style={{ transition: 'stroke-dashoffset 400ms cubic-bezier(0.16, 1, 0.3, 1)' }}
                />
              </svg>
              <div className="absolute text-center">
                <span className="font-mono text-base font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                  {stats.budgetPct}%
                </span>
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Monthly Budget
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('settings')}
                  className="text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                >
                  Edit
                </button>
              </div>
              <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                {formatMoney(stats.monthExpense, profile.currency, { hideDecimalsIfWhole: true })}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {stats.budget > stats.monthExpense
                  ? `${formatMoney(stats.budget - stats.monthExpense, profile.currency, { hideDecimalsIfWhole: true })} left of ${formatMoney(stats.budget, profile.currency, { compact: true })}`
                  : stats.budget > 0
                    ? `${formatMoney(stats.monthExpense - stats.budget, profile.currency, { hideDecimalsIfWhole: true })} over budget`
                    : 'Set a target budget in Settings'}
              </p>
            </div>
          </div>

          {/* Live Electric Meter Preview */}
          <button
            type="button"
            onClick={() => onNavigate('electric')}
            className="rounded-2xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-sky-300 dark:border-slate-800 dark:bg-[#131926] dark:hover:border-sky-800"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 text-sky-600 dark:bg-sky-950/70 dark:text-sky-400">
                  <Zap className="h-4 w-4" />
                </span>
                Live Electric Bill
              </span>
              <span className="text-xs font-medium text-sky-700 dark:text-sky-400">Open →</span>
            </div>
            <div className="mt-3 flex items-baseline justify-between gap-2">
              <p className="font-mono text-xl font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                {formatMoney(electric.totalBill, profile.currency)}
              </p>
              <p className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                {electric.unitsUsed.toFixed(1)} kWh
              </p>
            </div>
            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-sky-500 transition-all"
                style={{ width: `${cyclePct}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Cycle {cyclePct}% complete · Projected {formatMoney(electric.projectedMonthlyBill, profile.currency, { hideDecimalsIfWhole: true })}
            </p>
          </button>

          {/* Upcoming Subscriptions */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131926]">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Upcoming Renewals
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400"
              >
                <CalendarDays className="h-3.5 w-3.5" />
                Calendar
              </button>
            </div>
            {upcomingSubs.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                No active subscriptions or reminders scheduled.
              </p>
            ) : (
              <div className="mt-2.5 divide-y divide-slate-100 dark:divide-slate-800">
                {upcomingSubs.map((sub) => (
                  <div key={sub.id} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400">
                        <Repeat className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-800 dark:text-slate-200">
                          {sub.title}
                        </p>
                        <p className="text-slate-500 dark:text-slate-400">
                          {formatShortDate(sub.nextDueDate)} · {sub.kind === 'todo' ? 'Todo' : sub.cycle}
                        </p>
                      </div>
                    </div>
                    {sub.amount > 0 && (
                      <span className="shrink-0 font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                        {formatMoney(
                          convertAmount(sub.amount, sub.currency, profile.currency, profile.convertFx),
                          profile.currency,
                          { hideDecimalsIfWhole: true },
                        )}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Transactions Ledger */}
      <section className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#131926]">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Recent Transactions
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[180px] flex-1 sm:flex-initial">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search merchant, note..."
                className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="flex items-center rounded-xl bg-slate-100 p-0.5 dark:bg-slate-800">
              {(['all', 'expense', 'income'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setFilterType(t)}
                  className={`min-h-[36px] rounded-lg px-2.5 text-xs font-medium capitalize transition-colors ${
                    filterType === t
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-[#131926] dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <select
              value={filterCategory}
              onChange={(e) => {
                setFilterCategory(e.target.value);
                setActiveSlice(e.target.value === 'all' ? null : e.target.value);
              }}
              aria-label="Filter by category"
              className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <option value="all">All Categories</option>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        {dataLoading ? (
          <div className="space-y-3 p-5">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
            ))}
          </div>
        ) : filteredTransactions.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              {transactions.length === 0
                ? 'Your cloud ledger is ready'
                : 'No transactions match your filters'}
            </p>
            <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
              {transactions.length === 0
                ? 'Log your first daily expense or load sample records to populate charts, calendar renewals, and PDF statements.'
                : 'Try clearing the search query or changing the category filter.'}
            </p>
            {transactions.length === 0 && (
              <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                <button
                  type="button"
                  onClick={onAddTransaction}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-700 px-4 text-sm font-medium text-white hover:bg-emerald-800"
                >
                  <Plus className="h-4 w-4" />
                  Log First Entry
                </button>
                <button
                  type="button"
                  disabled={seeding}
                  onClick={handleSeed}
                  className="inline-flex min-h-[42px] items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  {seeding ? 'Loading...' : 'Load Sample Data'}
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredTransactions.slice(0, 60).map((t) => {
              const displayAmt = txVal(t);
              const isIncome = t.type === 'income';
              const Icon = getCategoryIcon(t.category, isIncome);
              const tint = isIncome ? '#059669' : CATEGORY_COLORS[t.category] || '#64748B';
              return (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                      style={{
                        backgroundColor: `${tint}18`,
                        color: tint,
                      }}
                    >
                      <Icon className="h-4.5 w-4.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                        {t.title}
                      </p>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {t.category} · {t.paymentMethod} · {formatShortDate(t.date)}
                        {t.merchant ? ` · ${t.merchant}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <div className="mr-1 text-right">
                      <p
                        className={`font-mono text-sm font-semibold tabular-nums ${
                          isIncome
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {isIncome ? '+' : '-'}
                        {formatMoney(displayAmt, profile.currency)}
                      </p>
                      {t.currency !== profile.currency && !profile.convertFx && (
                        <p className="text-[11px] text-slate-400">orig {t.currency}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onEditTransaction(t)}
                      aria-label={`Edit ${t.title}`}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteTransaction(t.id)}
                      aria-label={`Delete ${t.title}`}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
