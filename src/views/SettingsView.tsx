import React, { useEffect, useState } from 'react';
import { Laptop, LogOut, Moon, Sun } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { CURRENCIES } from '../lib/currency';
import { CURRENCY_CODES, type CurrencyCode } from '../types';
import { PWAInstallButton } from '../components/PWAInstallButton';

export const SettingsView: React.FC = () => {
  const { profile, user, updateProfile, logout, showToast } = useFinance();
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
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Settings
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Manage your display currency, monthly budget, appearance, and invoice defaults.
        </p>
      </div>

      {/* Currency & Appearance */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131926]">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Currency &amp; Display
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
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
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">Appearance</p>
            <div className="mt-1 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => updateProfile({ theme: 'light' })}
                className={`inline-flex min-h-[36px] items-center justify-center gap-1 rounded-lg px-1.5 text-xs font-medium transition-colors ${
                  profile.theme === 'light'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Sun className="h-3.5 w-3.5 shrink-0" />
                Light
              </button>
              <button
                type="button"
                onClick={() => updateProfile({ theme: 'silver' })}
                className={`inline-flex min-h-[36px] items-center justify-center gap-1 rounded-lg px-1.5 text-xs font-medium transition-colors ${
                  profile.theme === 'silver'
                    ? 'bg-gradient-to-b from-slate-50 to-slate-200 text-slate-900 shadow-sm ring-1 ring-white/80'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Laptop className="h-3.5 w-3.5 shrink-0" />
                Silver
              </button>
              <button
                type="button"
                onClick={() => updateProfile({ theme: 'dark' })}
                className={`inline-flex min-h-[36px] items-center justify-center gap-1 rounded-lg px-1.5 text-xs font-medium transition-colors ${
                  profile.theme === 'dark'
                    ? 'bg-[#131926] text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Moon className="h-3.5 w-3.5 shrink-0" />
                Dark
              </button>
            </div>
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
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Budget &amp; Billing Defaults
        </h2>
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
              Cloud-synced privately with Google Sign-In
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
