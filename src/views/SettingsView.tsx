import React, { useEffect, useState } from 'react';
import { Contrast, Laptop, LogOut, Moon, Sparkles, Sun } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { CURRENCIES } from '../lib/currency';
import { CURRENCY_CODES, type CurrencyCode } from '../types';
import { useFormMode } from '../hooks/useFormMode';
import { FormModeToggle } from '../components/FormModeToggle';
import { PWAInstallButton } from '../components/PWAInstallButton';

export const SettingsView: React.FC = () => {
  const { profile, user, updateProfile, logout, showToast } = useFinance();
  const [formMode, setFormMode] = useFormMode();
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [monthlyBudget, setMonthlyBudget] = useState(String(profile.monthlyBudget));
  const [businessName, setBusinessName] = useState(profile.businessName);
  const [businessUpiId, setBusinessUpiId] = useState(profile.businessUpiId);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDisplayName(profile.displayName);
    setMonthlyBudget(String(profile.monthlyBudget));
    setBusinessName(profile.businessName);
    setBusinessUpiId(profile.businessUpiId);
  }, [profile.displayName, profile.monthlyBudget, profile.businessName, profile.businessUpiId]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile({
        displayName: displayName.trim() || 'User',
        monthlyBudget: Math.max(0, Number(monthlyBudget) || 0),
        businessName: businessName.trim(),
        businessUpiId: businessUpiId.trim(),
      });
      showToast('Preferences saved');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 silver:text-[#0B0D0F] blacked:text-[#0B0D0F]">
          Settings
        </h1>
        <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300 silver:text-[#0F1113] blacked:text-[#0F1113]">
          Manage your display currency, monthly budget, appearance, and invoice defaults.
        </p>
      </div>

      {/* Currency & Appearance */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131926]">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Currency &amp; Display
        </h2>
        <div className="space-y-4">
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
            Default Currency
            <select
              value={profile.currency}
              onChange={(e) => updateProfile({ currency: e.target.value as CurrencyCode })}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {CURRENCY_CODES.map((code) => (
                <option key={code} value={code}>
                  {CURRENCIES[code].code} ({CURRENCIES[code].symbol}) — {CURRENCIES[code].name}
                </option>
              ))}
            </select>
          </label>

          <div>
            <p className="mb-2 text-xs font-medium text-slate-600 dark:text-slate-400">
              Appearance Theme
            </p>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <button
                type="button"
                data-theme-swatch="light"
                onClick={() => updateProfile({ theme: 'light' })}
                className={`flex min-h-[68px] flex-col items-center justify-center gap-1.5 rounded-xl border px-2 py-2.5 text-xs font-medium transition-all ${
                  profile.theme === 'light'
                    ? 'border-emerald-600 bg-white text-slate-900 shadow-xs ring-2 ring-emerald-600/20'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                <span className="flex h-6 w-10 items-center justify-center rounded-md border border-slate-200 bg-[#F6F7F9]">
                  <Sun className="h-3.5 w-3.5 text-slate-700" />
                </span>
                <span className="whitespace-nowrap">Light</span>
              </button>

              <button
                type="button"
                data-theme-swatch="silver"
                onClick={() => updateProfile({ theme: 'silver' })}
                className={`flex min-h-[68px] flex-col items-center justify-center gap-1.5 rounded-xl border px-2 py-2.5 text-xs font-medium transition-all ${
                  profile.theme === 'silver'
                    ? 'border-emerald-600 bg-gradient-to-b from-[#a5a7a5] to-[#8d8f8d] text-[#0F1113] shadow-sm ring-2 ring-emerald-600/25'
                    : 'border-slate-300 bg-gradient-to-b from-[#a5a7a5] to-[#8d8f8d] text-[#0F1113] hover:from-[#b0b2b0] hover:to-[#969896] dark:border-slate-600'
                }`}
              >
                <span className="flex h-6 w-10 items-center justify-center rounded-md border border-white/60 bg-gradient-to-b from-[#ECEFF4] to-[#C8CFD9]">
                  <Laptop className="h-3.5 w-3.5 text-[#0F1113]" />
                </span>
                <span className="whitespace-nowrap">Silver</span>
              </button>

              <button
                type="button"
                data-theme-swatch="blacked"
                onClick={() => updateProfile({ theme: 'blacked' })}
                className={`flex min-h-[68px] flex-col items-center justify-center gap-1.5 rounded-xl border px-2 py-2.5 text-xs font-medium transition-all ${
                  profile.theme === 'blacked'
                    ? 'border-emerald-500 bg-[#1c1b19] text-[#F4F5F7] shadow-sm ring-2 ring-emerald-500/30'
                    : 'border-slate-400/50 bg-[#1c1b19] text-[#F4F5F7] hover:bg-[#2a2926]'
                }`}
              >
                <span className="flex h-6 w-10 items-center justify-center rounded-md border border-white/25 bg-[#8d8f8d]">
                  <Contrast className="h-3.5 w-3.5 text-[#1c1b19]" />
                </span>
                <span className="whitespace-nowrap">Blacked</span>
              </button>

              <button
                type="button"
                data-theme-swatch="dark"
                onClick={() => updateProfile({ theme: 'dark' })}
                className={`flex min-h-[68px] flex-col items-center justify-center gap-1.5 rounded-xl border px-2 py-2.5 text-xs font-medium transition-all ${
                  profile.theme === 'dark'
                    ? 'border-emerald-500 bg-[#131926] text-slate-100 shadow-xs ring-2 ring-emerald-500/25'
                    : 'border-slate-200 bg-slate-900 text-slate-200 hover:bg-slate-800 dark:border-slate-700'
                }`}
              >
                <span className="flex h-6 w-10 items-center justify-center rounded-md border border-slate-700 bg-[#0B0F17]">
                  <Moon className="h-3.5 w-3.5 text-slate-200" />
                </span>
                <span className="whitespace-nowrap">Dark</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Default Form Style
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Applies across Transactions, Calendar, Electric, Bills, and Settings
              </p>
            </div>
            <FormModeToggle mode={formMode} onChange={setFormMode} compact />
          </div>
        </div>

        <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-400">
          <input
            type="checkbox"
            checked={profile.convertFx}
            onChange={(e) => updateProfile({ convertFx: e.target.checked })}
            className="mt-0.5 h-4 w-4 rounded accent-emerald-700"
          />
          <span>
            Convert existing records using approximate reference FX rates when switching display currency (leave off to keep original numeric amounts).
          </span>
        </label>
      </section>

      {/* Profile & Invoice Defaults */}
      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131926]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Budget &amp; Billing Defaults
          </h2>
          <FormModeToggle mode={formMode} onChange={setFormMode} compact />
        </div>
        {formMode === 'minimal' ? (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Monthly Budget ({profile.currency})
                <input
                  type="number"
                  min="0"
                  step="100"
                  value={monthlyBudget}
                  onChange={(e) => setMonthlyBudget(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </label>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Default UPI ID (for Invoice QR)
                <input
                  type="text"
                  maxLength={120}
                  value={businessUpiId}
                  onChange={(e) => setBusinessUpiId(e.target.value)}
                  placeholder="name@upi"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </label>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200/80 bg-emerald-50/70 p-3 dark:border-emerald-900/70 dark:bg-emerald-950/35">
              <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-900 dark:text-emerald-200">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-400" />
                <span>
                  Auto: Keeping <strong>{displayName || 'User'}</strong>
                  {businessName.trim() ? ` · ${businessName.trim()}` : ' · no business name'}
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
          </>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Display Name
              <input
                type="text"
                maxLength={80}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Monthly Budget ({profile.currency})
              <input
                type="number"
                min="0"
                step="100"
                value={monthlyBudget}
                onChange={(e) => setMonthlyBudget(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Business / Sender Name (for Bills)
              <input
                type="text"
                maxLength={100}
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="Optional"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Default UPI ID (for Invoice QR)
              <input
                type="text"
                maxLength={120}
                value={businessUpiId}
                onChange={(e) => setBusinessUpiId(e.target.value)}
                placeholder="name@upi"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </label>
          </div>
        )}
        <button
          type="submit"
          disabled={saving}
          className="min-h-[44px] rounded-xl bg-emerald-700 px-5 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </form>

      {/* Install & Account */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131926]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {user?.email || 'Signed-in Account'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Cloud-synced privately with Google Sign-In · <span className="font-mono">v0.0.1</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <PWAInstallButton />
            <button
              type="button"
              onClick={logout}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-200 px-3.5 text-xs font-medium text-rose-700 hover:bg-rose-50 dark:border-slate-700 dark:text-rose-400 dark:hover:bg-rose-950/40"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
