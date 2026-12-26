import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { inferScheduleMeta } from '../lib/autoCategorize';
import { convertAmount, formatMoney } from '../lib/currency';
import { formatShortDate, toDateStr } from '../lib/dates';
import { useFormMode } from '../hooks/useFormMode';
import { FormModeToggle } from '../components/FormModeToggle';
import {
  CURRENCY_CODES,
  EXPENSE_CATEGORIES,
  type BillingCycle,
  type CurrencyCode,
  type SubscriptionItem,
  type SubscriptionKind,
} from '../types';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const CalendarView: React.FC = () => {
  const {
    profile,
    subscriptions,
    addSubscription,
    updateSubscription,
    markSubscriptionPaid,
    deleteSubscription,
  } = useFinance();

  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDate, setSelectedDate] = useState(toDateStr(today));
  const [showForm, setShowForm] = useState(false);

  // Add/Edit form state
  const [formMode, setFormMode] = useFormMode();
  const [kind, setKind] = useState<SubscriptionKind>('subscription');
  const [manualKind, setManualKind] = useState(false);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>(profile.currency);
  const [category, setCategory] = useState('Subscriptions');
  const [manualCategory, setManualCategory] = useState(false);
  const [cycle, setCycle] = useState<BillingCycle>('monthly');
  const [manualCycle, setManualCycle] = useState(false);
  const [dueDate, setDueDate] = useState(selectedDate);
  const [notes, setNotes] = useState('');
  const [recordExpense, setRecordExpense] = useState(true);

  const scheduleGuess = useMemo(() => inferScheduleMeta(`${title} ${notes}`), [title, notes]);
  const effectiveKind: SubscriptionKind = manualKind ? kind : formMode === 'minimal' ? scheduleGuess.kind : kind;
  const effectiveCategory = manualCategory ? category : formMode === 'minimal' ? scheduleGuess.category : category;
  const effectiveCycle: BillingCycle =
    effectiveKind === 'todo'
      ? 'once'
      : manualCycle
        ? cycle
        : formMode === 'minimal'
          ? scheduleGuess.cycle
          : cycle;

  const monthTitle = new Date(viewYear, viewMonth, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: { dateStr: string; day: number }[] = [];
    for (let i = 0; i < firstDay; i++) cells.push({ dateStr: '', day: 0 });
    for (let d = 1; d <= daysInMonth; d++) {
      const ds = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ dateStr: ds, day: d });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const itemsByDate = useMemo(() => {
    const map = new Map<string, SubscriptionItem[]>();
    const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;
    const maxDay = new Date(viewYear, viewMonth + 1, 0).getDate();

    for (const s of subscriptions) {
      if (s.nextDueDate.startsWith(monthPrefix)) {
        const list = map.get(s.nextDueDate) || [];
        list.push(s);
        map.set(s.nextDueDate, list);
      } else if (s.kind === 'subscription' && s.cycle === 'monthly' && s.status === 'active') {
        const d = Math.min(s.dueDay, maxDay);
        const projected = `${monthPrefix}-${String(d).padStart(2, '0')}`;
        const list = map.get(projected) || [];
        if (!list.some((x) => x.id === s.id)) list.push(s);
        map.set(projected, list);
      }
    }
    return map;
  }, [subscriptions, viewYear, viewMonth]);

  const selectedItems = itemsByDate.get(selectedDate) || [];

  const monthlySubTotal = useMemo(() => {
    return subscriptions
      .filter((s) => s.kind === 'subscription' && s.status === 'active')
      .reduce((sum, s) => {
        const base = convertAmount(s.amount, s.currency, profile.currency, profile.convertFx);
        if (s.cycle === 'weekly') return sum + base * 4.33;
        if (s.cycle === 'quarterly') return sum + base / 3;
        if (s.cycle === 'yearly') return sum + base / 12;
        return sum + base;
      }, 0);
  }, [subscriptions, profile.currency, profile.convertFx]);

  const openAdd = (dateStr?: string) => {
    setKind('subscription');
    setManualKind(false);
    setTitle('');
    setAmount('');
    setCurrency(profile.currency);
    setCategory('Subscriptions');
    setManualCategory(false);
    setCycle('monthly');
    setManualCycle(false);
    setDueDate(dateStr || selectedDate);
    setNotes('');
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await addSubscription({
      kind: effectiveKind,
      title: title.trim(),
      amount: effectiveKind === 'todo' && !amount ? 0 : Math.max(0, Number(amount) || 0),
      currency,
      category: effectiveCategory,
      cycle: effectiveCycle,
      dueDay: Number(dueDate.slice(8, 10)) || 1,
      nextDueDate: dueDate,
      lastPaidMonth: '',
      status: 'active',
      notes: notes.trim(),
    });
    setShowForm(false);
  };

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const todayStr = toDateStr();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-[0.01em] text-slate-600 dark:text-slate-300 silver:text-[#0F1113] blacked:text-[#0F1113]">
            Estimated monthly recurring load:{' '}
            <span className="font-mono font-bold text-slate-900 tabular-nums dark:text-slate-100 silver:text-[#0B0D0F] blacked:text-[#0B0D0F]">
              {formatMoney(monthlySubTotal, profile.currency, { hideDecimalsIfWhole: true })}
            </span>
          </p>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 silver:text-[#0B0D0F] blacked:text-[#0B0D0F]">
            Subscriptions &amp; Calendar
          </h1>
        </div>
        <button
          type="button"
          onClick={() => openAdd(selectedDate)}
          className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-medium text-white hover:bg-emerald-800"
        >
          <Plus className="h-4 w-4" />
          Add Subscription / Todo
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Calendar Grid */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 lg:col-span-2 dark:border-slate-800 dark:bg-[#131926]">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {monthTitle}
            </h2>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={goPrevMonth}
                aria-label="Previous month"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const n = new Date();
                  setViewYear(n.getFullYear());
                  setViewMonth(n.getMonth());
                  setSelectedDate(toDateStr(n));
                }}
                className="min-h-[40px] rounded-xl border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Today
              </button>
              <button
                type="button"
                onClick={goNextMonth}
                aria-label="Next month"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-slate-500 dark:text-slate-400">
            {WEEKDAYS.map((w) => (
              <div key={w} className="py-1.5">
                {w}
              </div>
            ))}
          </div>

          <div className="mt-1 grid grid-cols-7 gap-1">
            {calendarCells.map((cell, idx) => {
              if (!cell.dateStr) return <div key={`empty-${idx}`} className="h-14 sm:h-16" />;
              const items = itemsByDate.get(cell.dateStr) || [];
              const isSelected = cell.dateStr === selectedDate;
              const isToday = cell.dateStr === todayStr;

              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  onClick={() => setSelectedDate(cell.dateStr)}
                  className={`flex h-14 flex-col items-center justify-start rounded-xl border p-1.5 transition-colors sm:h-16 ${
                    isSelected
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-900 dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-200'
                      : isToday
                        ? 'border-slate-300 bg-slate-50 text-slate-900 dark:border-slate-600 dark:bg-slate-800/60 dark:text-slate-100'
                        : 'border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <span className="font-mono text-xs font-medium tabular-nums">{cell.day}</span>
                  {items.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap justify-center gap-1">
                      {items.slice(0, 3).map((it) => (
                        <span
                          key={it.id}
                          className={`h-1.5 w-1.5 rounded-full ${
                            it.status === 'completed'
                              ? 'bg-emerald-500'
                              : it.kind === 'todo'
                                ? 'bg-amber-500'
                                : 'bg-sky-500'
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <span>Sky marker: Subscription</span>
            <span>Amber marker: Todo reminder</span>
            <span>Emerald marker: Completed</span>
          </div>
        </div>

        {/* Selected Date Agenda */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131926]">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {formatShortDate(selectedDate)}
            </h2>
            <button
              type="button"
              onClick={() => openAdd(selectedDate)}
              className="text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400"
            >
              + Add here
            </button>
          </div>

          <label className="mt-3 flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
            <input
              type="checkbox"
              checked={recordExpense}
              onChange={(e) => setRecordExpense(e.target.checked)}
              className="h-4 w-4 rounded accent-emerald-700"
            />
            Record expense in ledger when marking paid
          </label>

          {selectedItems.length === 0 ? (
            <p className="mt-6 text-xs text-slate-500 dark:text-slate-400">
              No subscriptions or reminders due on this day.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {selectedItems.map((it) => (
                <div
                  key={it.id}
                  className="rounded-xl border border-slate-200 p-3 dark:border-slate-800"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {it.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {it.kind === 'todo' ? 'Todo' : it.cycle} · {it.status}
                      </p>
                    </div>
                    {it.amount > 0 && (
                      <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                        {formatMoney(
                          convertAmount(it.amount, it.currency, profile.currency, profile.convertFx),
                          profile.currency,
                          { hideDecimalsIfWhole: true },
                        )}
                      </span>
                    )}
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    {it.status !== 'completed' && (
                      <button
                        type="button"
                        onClick={() => markSubscriptionPaid(it, recordExpense)}
                        className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-700 px-2.5 text-xs font-medium text-white hover:bg-emerald-800"
                      >
                        <Check className="h-3.5 w-3.5" />
                        {it.kind === 'todo' ? 'Complete' : 'Mark Paid'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        updateSubscription(it.id, {
                          status: it.status === 'paused' ? 'active' : 'paused',
                        })
                      }
                      aria-label={it.status === 'paused' ? 'Resume' : 'Pause'}
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                    >
                      {it.status === 'paused' ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteSubscription(it.id)}
                      aria-label={`Delete ${it.title}`}
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* All Subscriptions Table */}
      <section className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#131926]">
        <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            All Scheduled Items ({subscriptions.length})
          </h2>
        </div>
        {subscriptions.length === 0 ? (
          <p className="p-6 text-sm text-slate-500 dark:text-slate-400">
            Add your streaming plans, WiFi, rent, cloud storage, or monthly payment reminders to keep track of every renewal date.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {subscriptions.map((sub) => (
              <div
                key={sub.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {sub.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {sub.kind === 'todo' ? 'Todo' : 'Subscription'} · {sub.cycle} · Due{' '}
                    {formatShortDate(sub.nextDueDate)} · {sub.status}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {sub.amount > 0 && (
                    <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                      {formatMoney(
                        convertAmount(sub.amount, sub.currency, profile.currency, profile.convertFx),
                        profile.currency,
                        { hideDecimalsIfWhole: true },
                      )}
                    </span>
                  )}
                  {sub.status !== 'completed' && (
                    <button
                      type="button"
                      onClick={() => markSubscriptionPaid(sub, recordExpense)}
                      className="min-h-[36px] rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-medium text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                    >
                      {sub.kind === 'todo' ? 'Done' : 'Paid'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => deleteSubscription(sub.id)}
                    aria-label={`Delete ${sub.title}`}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Add Subscription / Todo Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs sm:items-center sm:p-4">
          <div className="animate-sheet-up max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-slate-200 bg-white sm:rounded-2xl dark:border-slate-800 dark:bg-[#131926]">
            <div className="mx-auto my-2.5 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden dark:bg-slate-700" />
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Schedule Item
              </h2>
              <div className="flex items-center gap-2">
                <FormModeToggle mode={formMode} onChange={setFormMode} compact />
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  aria-label="Close modal"
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4 p-5">
              {formMode === 'minimal' ? (
                <>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Title / Reminder
                    <input
                      type="text"
                      required
                      autoFocus
                      maxLength={100}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. Netflix yearly, WiFi bill, Pay property tax"
                      className="mt-1 min-h-[46px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </label>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Amount ({currency}, optional for reminders)
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="0.00"
                      className="mt-1 min-h-[46px] w-full rounded-xl border border-slate-200 bg-white px-3.5 font-mono text-base font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </label>
                  <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/70 p-3 dark:border-emerald-900/70 dark:bg-emerald-950/35">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-900 dark:text-emerald-200">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <Sparkles className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                        Auto: <strong className="capitalize">{effectiveKind}</strong> ·{' '}
                        <span className="capitalize">{effectiveCycle}</span> · {effectiveCategory}
                      </span>
                      <button
                        type="button"
                        onClick={() => setFormMode('detailed')}
                        className="text-[11px] font-medium text-emerald-800 underline underline-offset-2 dark:text-emerald-300"
                      >
                        Edit details
                      </button>
                    </div>
                    <p className="mt-1 text-[11px] text-emerald-800/80 dark:text-emerald-300/80">
                      Scheduled for {formatShortDate(dueDate)}
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                    {(
                      [
                        ['subscription', 'Subscription'],
                        ['todo', 'Todo Reminder'],
                      ] as const
                    ).map(([k, lbl]) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => {
                          setKind(k);
                          setManualKind(true);
                          if (k === 'todo') setCycle('once');
                          else setCycle('monthly');
                        }}
                        className={`min-h-[40px] rounded-lg text-xs font-medium ${
                          effectiveKind === k
                            ? 'bg-white text-slate-900 shadow-xs dark:bg-[#131926] dark:text-slate-100'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>

                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Title
                    <input
                      type="text"
                      required
                      maxLength={100}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder={effectiveKind === 'subscription' ? 'e.g. Cloud Storage, Gym' : 'e.g. Pay property tax'}
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </label>

                  <div className="grid grid-cols-3 gap-3">
                    <label className="col-span-2 text-xs font-medium text-slate-600 dark:text-slate-400">
                      Amount {effectiveKind === 'todo' ? '(optional)' : ''}
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        required={effectiveKind === 'subscription'}
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        placeholder="0.00"
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      />
                    </label>
                    <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      Currency
                      <select
                        value={currency}
                        onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      >
                        {CURRENCY_CODES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      Due Date
                      <input
                        type="date"
                        required
                        value={dueDate}
                        onChange={(e) => setDueDate(e.target.value)}
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      />
                    </label>
                    <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      Repeat Cycle
                      <select
                        value={effectiveCycle}
                        onChange={(e) => {
                          setCycle(e.target.value as BillingCycle);
                          setManualCycle(true);
                        }}
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm capitalize text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      >
                        {(['once', 'weekly', 'monthly', 'quarterly', 'yearly'] as const).map((cy) => (
                          <option key={cy} value={cy}>
                            {cy}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Category
                    <select
                      value={effectiveCategory}
                      onChange={(e) => {
                        setCategory(e.target.value);
                        setManualCategory(true);
                      }}
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    >
                      {EXPENSE_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Notes
                    <input
                      type="text"
                      maxLength={300}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Optional reminder note"
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </label>
                </>
              )}

              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="min-h-[46px] flex-1 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[46px] flex-1 rounded-xl bg-emerald-700 text-sm font-medium text-white hover:bg-emerald-800"
                >
                  Save to Calendar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
