import React, { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Pause, Play, Plus, RefreshCw, Sparkles, Trash2, Zap } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { formatMoney } from '../lib/currency';
import { computeElectricBill } from '../lib/electric';
import { formatShortDate, toDateStr } from '../lib/dates';
import { useFormMode } from '../hooks/useFormMode';
import { FormModeToggle } from '../components/FormModeToggle';
import type { ElectricConfig } from '../types';
import type { TransactionDraft } from '../components/TransactionModal';

export const ElectricView: React.FC<{
  onLogBillExpense: (draft: TransactionDraft) => void;
}> = ({ onLogBillExpense }) => {
  const { profile, electricReadings, updateProfile, logElectricReading, deleteElectricReading, showToast } =
    useFinance();

  const [formMode, setFormMode] = useFormMode();
  const [liveRunning, setLiveRunning] = useState(true);
  const [liveOffsetKwh, setLiveOffsetKwh] = useState(0);
  const [currentWatts, setCurrentWatts] = useState(profile.electricConfig.baseWatts || 485);

  const [readingDate, setReadingDate] = useState(toDateStr());
  const [readingVal, setReadingVal] = useState(String(profile.electricConfig.currentReading));
  const [readingNote, setReadingNote] = useState('');
  const [savingReading, setSavingReading] = useState(false);

  const [showConfig, setShowConfig] = useState(false);
  const [draftConfig, setDraftConfig] = useState<ElectricConfig>(profile.electricConfig);
  const [syncingWebhook, setSyncingWebhook] = useState(false);

  useEffect(() => {
    setDraftConfig(profile.electricConfig);
    setReadingVal(String(profile.electricConfig.currentReading));
    setCurrentWatts(profile.electricConfig.baseWatts || 485);
    setLiveOffsetKwh(0);
  }, [profile.electricConfig]);

  // Live smart-meter load tick (clearly local telemetry estimator unless webhook sync is used)
  useEffect(() => {
    if (!liveRunning) return;
    const base = Math.max(40, profile.electricConfig.baseWatts || 485);
    const interval = window.setInterval(() => {
      const jitter = (Math.random() - 0.48) * (base * 0.14);
      const nextWatts = Math.max(30, Math.round(base + jitter));
      setCurrentWatts(nextWatts);
      // Increment kWh output over each 2s tick
      setLiveOffsetKwh((prev) => prev + (nextWatts / 1000) * (2 / 3600));
    }, 2000);
    return () => window.clearInterval(interval);
  }, [liveRunning, profile.electricConfig.baseWatts]);

  const liveMeterKwh = Number((profile.electricConfig.currentReading + liveOffsetKwh).toFixed(4));
  const calc = useMemo(
    () => computeElectricBill(profile.electricConfig, liveMeterKwh),
    [profile.electricConfig, liveMeterKwh],
  );

  const chartData = useMemo(() => {
    return [...electricReadings]
      .sort((a, b) => a.readingDate.localeCompare(b.readingDate))
      .map((r) => ({
        date: formatShortDate(r.readingDate),
        units: r.unitsConsumed,
        cost: r.estimatedCost,
      }));
  }, [electricReadings]);

  const handleLogReading = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(readingVal);
    if (!Number.isFinite(num) || num < 0) return;
    setSavingReading(true);
    try {
      await logElectricReading(num, readingDate, readingNote);
      setReadingNote('');
    } finally {
      setSavingReading(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateProfile({ electricConfig: draftConfig });
    showToast('Electric tariff & meter settings saved');
    setShowConfig(false);
  };

  const handleWebhookSync = async () => {
    const url = profile.electricConfig.webhookUrl.trim();
    if (!url) {
      showToast('Add a smart-meter JSON endpoint URL in Meter Settings first.', 'info');
      setShowConfig(true);
      return;
    }
    setSyncingWebhook(true);
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { kwh?: number; reading?: number; watts?: number };
      const kwh = Number(data.kwh ?? data.reading);
      if (Number.isFinite(kwh) && kwh >= 0) {
        await logElectricReading(kwh, toDateStr(), 'Synced from smart-meter endpoint');
        if (Number.isFinite(Number(data.watts))) setCurrentWatts(Number(data.watts));
      } else {
        showToast('Endpoint responded, but no numeric kwh/reading field was found.', 'error');
      }
    } catch {
      showToast('Could not reach meter endpoint. Check CORS and URL.', 'error');
    } finally {
      setSyncingWebhook(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-[0.01em] text-slate-600 dark:text-slate-300 silver:text-[#0F1113] blacked:text-[#0F1113]">
            {profile.electricConfig.providerName} · Consumer {profile.electricConfig.consumerId}
          </p>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 silver:text-[#0B0D0F] blacked:text-[#0B0D0F]">
            Live Electric Bill
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setLiveRunning((v) => !v)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#131926] dark:text-slate-200"
          >
            {liveRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {liveRunning ? 'Pause Feed' : 'Resume Feed'}
          </button>
          <button
            type="button"
            disabled={syncingWebhook}
            onClick={handleWebhookSync}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-[#131926] dark:text-slate-200"
          >
            <RefreshCw className={`h-4 w-4 ${syncingWebhook ? 'animate-spin' : ''}`} />
            Sync Meter
          </button>
          <button
            type="button"
            onClick={() => setShowConfig((v) => !v)}
            className="inline-flex min-h-[42px] items-center rounded-xl bg-slate-900 px-3.5 text-sm font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
          >
            {showConfig ? 'Hide Settings' : 'Meter Settings'}
          </button>
        </div>
      </div>

      {/* Live Output Hero Card */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-2 dark:border-slate-800 dark:bg-[#131926]">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Current Electric Bill Output ({profile.currency})
              </p>
              <p className="mt-2 font-mono text-4xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
                {formatMoney(calc.totalBill, profile.currency)}
              </p>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                Live estimate based on {profile.electricConfig.webhookUrl ? 'synced endpoint' : 'configured baseline load'} ({currentWatts} W draw) · {calc.daysElapsed}/{calc.cycleDays} days elapsed
              </p>
            </div>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400">
              <Zap className="h-6 w-6" />
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-4 dark:border-slate-800">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Meter Reading</p>
              <p className="mt-1 font-mono text-base font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                {liveMeterKwh.toFixed(2)} kWh
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Cycle Usage</p>
              <p className="mt-1 font-mono text-base font-semibold text-sky-700 tabular-nums dark:text-sky-400">
                {calc.unitsUsed.toFixed(2)} kWh
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Daily Avg</p>
              <p className="mt-1 font-mono text-base font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                {calc.dailyAvgUnits.toFixed(1)} kWh
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Projected Bill</p>
              <p className="mt-1 font-mono text-base font-semibold text-amber-700 tabular-nums dark:text-amber-400">
                {formatMoney(calc.projectedMonthlyBill, profile.currency, { hideDecimalsIfWhole: true })}
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                onLogBillExpense({
                  type: 'expense',
                  amount: calc.totalBill.toFixed(2),
                  currency: profile.currency,
                  category: 'Electricity',
                  title: `${profile.electricConfig.providerName} Bill`,
                  merchant: profile.electricConfig.providerName,
                  paymentMethod: 'UPI',
                  date: toDateStr(),
                  notes: `Meter ${profile.electricConfig.previousReading} → ${liveMeterKwh.toFixed(1)} kWh (${calc.unitsUsed.toFixed(1)} units)`,
                })
              }
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-medium text-white hover:bg-emerald-800"
            >
              <Plus className="h-4 w-4" />
              Record Bill as Expense
            </button>
          </div>
        </div>

        {/* Slab Breakdown */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131926]">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Tariff Slab Breakdown
          </h2>
          <div className="mt-3 divide-y divide-slate-100 text-xs dark:divide-slate-800">
            {calc.slabRows.length === 0 ? (
              <p className="py-4 text-slate-500">0 units consumed in current cycle.</p>
            ) : (
              calc.slabRows.map((row) => (
                <div key={row.label} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-medium text-slate-800 dark:text-slate-200">{row.label}</p>
                    <p className="text-slate-500">
                      {row.units} kWh × {formatMoney(row.rate, profile.currency)}
                    </p>
                  </div>
                  <span className="font-mono font-medium text-slate-900 tabular-nums dark:text-slate-100">
                    {formatMoney(row.cost, profile.currency)}
                  </span>
                </div>
              ))
            )}
            <div className="flex items-center justify-between py-2.5 text-slate-600 dark:text-slate-400">
              <span>Fixed charge</span>
              <span className="font-mono tabular-nums">{formatMoney(calc.fixedCharge, profile.currency)}</span>
            </div>
            <div className="flex items-center justify-between py-2.5 text-slate-600 dark:text-slate-400">
              <span>Tax ({profile.electricConfig.taxPercent}%)</span>
              <span className="font-mono tabular-nums">{formatMoney(calc.taxAmount, profile.currency)}</span>
            </div>
            <div className="flex items-center justify-between pt-3 font-semibold text-slate-900 dark:text-slate-100">
              <span>Total</span>
              <span className="font-mono tabular-nums">{formatMoney(calc.totalBill, profile.currency)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Expandable Meter & Tariff Config */}
      {showConfig && (
        <form
          onSubmit={handleSaveConfig}
          className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131926]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Meter &amp; Tariff Configuration
            </h2>
            <FormModeToggle mode={formMode} onChange={setFormMode} compact />
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {formMode === 'detailed' && (
              <>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Provider Name
                  <input
                    type="text"
                    maxLength={80}
                    value={draftConfig.providerName}
                    onChange={(e) => setDraftConfig({ ...draftConfig, providerName: e.target.value })}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </label>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Consumer ID
                  <input
                    type="text"
                    maxLength={60}
                    value={draftConfig.consumerId}
                    onChange={(e) => setDraftConfig({ ...draftConfig, consumerId: e.target.value })}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </label>
              </>
            )}
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Previous Reading (kWh)
              <input
                type="number"
                step="0.1"
                value={draftConfig.previousReading}
                onChange={(e) => setDraftConfig({ ...draftConfig, previousReading: Number(e.target.value) })}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Current Reading (kWh)
              <input
                type="number"
                step="0.1"
                value={draftConfig.currentReading}
                onChange={(e) => setDraftConfig({ ...draftConfig, currentReading: Number(e.target.value) })}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </label>
            {formMode === 'detailed' ? (
              <>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Cycle Start Day (1–28)
                  <input
                    type="number"
                    min={1}
                    max={28}
                    value={draftConfig.billingStartDay}
                    onChange={(e) => setDraftConfig({ ...draftConfig, billingStartDay: Number(e.target.value) })}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </label>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Fixed Charge ({profile.currency})
                  <input
                    type="number"
                    step="0.01"
                    value={draftConfig.fixedCharge}
                    onChange={(e) => setDraftConfig({ ...draftConfig, fixedCharge: Number(e.target.value) })}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </label>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Tax / Duty (%)
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    max={50}
                    value={draftConfig.taxPercent}
                    onChange={(e) => setDraftConfig({ ...draftConfig, taxPercent: Number(e.target.value) })}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </label>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Baseline Load (Watts)
                  <input
                    type="number"
                    min={0}
                    value={draftConfig.baseWatts}
                    onChange={(e) => setDraftConfig({ ...draftConfig, baseWatts: Number(e.target.value) })}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </label>
              </>
            ) : (
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Fixed Charge ({profile.currency})
                <input
                  type="number"
                  step="0.01"
                  value={draftConfig.fixedCharge}
                  onChange={(e) => setDraftConfig({ ...draftConfig, fixedCharge: Number(e.target.value) })}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </label>
            )}
          </div>

          {formMode === 'detailed' && (
            <div className="mt-3">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Optional Smart-Meter JSON Endpoint URL (returns <code>{`{ "kwh": 4290, "watts": 510 }`}</code>)
                <input
                  type="url"
                  maxLength={300}
                  value={draftConfig.webhookUrl}
                  onChange={(e) => setDraftConfig({ ...draftConfig, webhookUrl: e.target.value })}
                  placeholder="https://your-meter-bridge.local/api/reading"
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </label>
            </div>
          )}

          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowConfig(false)}
              className="min-h-[42px] rounded-xl border border-slate-200 px-4 text-sm font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[42px] rounded-xl bg-emerald-700 px-5 text-sm font-medium text-white hover:bg-emerald-800"
            >
              Save Meter Settings
            </button>
          </div>
        </form>
      )}

      {/* Log Meter Reading + Usage History Chart */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <form
          onSubmit={handleLogReading}
          className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131926]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Log Meter Reading
            </h2>
            <FormModeToggle mode={formMode} onChange={setFormMode} compact />
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Enter a reading from your physical or smart meter to update your cloud bill calculation.
          </p>
          {formMode === 'minimal' ? (
            <div className="mt-4 space-y-3">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Reading (kWh)
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  required
                  value={readingVal}
                  onChange={(e) => setReadingVal(e.target.value)}
                  className="mt-1 min-h-[46px] w-full rounded-xl border border-slate-200 bg-white px-3.5 font-mono text-base font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </label>
              <div className="flex items-center gap-1.5 rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-900 dark:border-emerald-900/70 dark:bg-emerald-950/35 dark:text-emerald-200">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-400" />
                <span>
                  Auto: {formatShortDate(readingDate)} ·{' '}
                  <strong>
                    {Math.max(0, (Number(readingVal) || 0) - profile.electricConfig.previousReading).toFixed(1)} kWh
                  </strong>{' '}
                  used this cycle
                </span>
              </div>
            </div>
          ) : (
            <>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Reading (kWh)
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    required
                    value={readingVal}
                    onChange={(e) => setReadingVal(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </label>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Date
                  <input
                    type="date"
                    required
                    value={readingDate}
                    onChange={(e) => setReadingDate(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </label>
              </div>
              <label className="mt-3 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Note (optional)
                <input
                  type="text"
                  maxLength={200}
                  value={readingNote}
                  onChange={(e) => setReadingNote(e.target.value)}
                  placeholder="e.g. Evening check after AC ran"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </label>
            </>
          )}
          <button
            type="submit"
            disabled={savingReading}
            className="mt-4 min-h-[44px] w-full rounded-xl bg-sky-600 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-60"
          >
            {savingReading ? 'Saving...' : 'Save Meter Reading'}
          </button>
        </form>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131926]">
          <h2 className="mb-3 text-base font-semibold text-slate-900 dark:text-slate-100">
            Consumption History
          </h2>
          {chartData.length === 0 ? (
            <div className="flex h-48 items-center justify-center text-sm text-slate-500 dark:text-slate-400">
              Log readings to plot your kWh trend.
            </div>
          ) : (
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} width={44} />
                  <Tooltip
                    formatter={(val: unknown) => [`${Number(val).toFixed(1)} kWh`, 'Units']}
                    contentStyle={{ borderRadius: 12, border: '1px solid #E2E8F0', fontSize: 12 }}
                  />
                  <Area type="monotone" dataKey="units" stroke="#0284C7" fill="#0284C7" fillOpacity={0.18} strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}

          {electricReadings.length > 0 && (
            <div className="mt-4 max-h-40 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
              {electricReadings.slice(0, 6).map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-2 py-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-mono font-medium text-slate-800 tabular-nums dark:text-slate-200">
                      {r.readingKwh.toFixed(1)} kWh ({r.unitsConsumed.toFixed(1)} used)
                    </p>
                    <p className="truncate text-slate-500">
                      {formatShortDate(r.readingDate)}
                      {r.note ? ` · ${r.note}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-slate-700 tabular-nums dark:text-slate-300">
                      {formatMoney(r.estimatedCost, profile.currency, { hideDecimalsIfWhole: true })}
                    </span>
                    <button
                      type="button"
                      onClick={() => deleteElectricReading(r.id)}
                      aria-label="Delete reading"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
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
    </div>
  );
};
