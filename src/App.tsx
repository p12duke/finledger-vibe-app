import React, { useState } from 'react';
import {
  BarChart3,
  CalendarDays,
  Contrast,
  Home,
  Laptop,
  Moon,
  ReceiptText,
  Settings,
  Sun,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { PdfExportModal } from './components/PdfExportModal';
import { TransactionModal, type TransactionDraft } from './components/TransactionModal';
import { FinanceProvider, useFinance } from './context/FinanceContext';
import { CURRENCIES } from './lib/currency';
import {
  CURRENCY_CODES,
  type AppTab,
  type CurrencyCode,
  type ThemeMode,
  type TransactionRecord,
} from './types';
import { AnalyticsView } from './views/AnalyticsView';
import { BillsView } from './views/BillsView';
import { CalendarView } from './views/CalendarView';
import { DashboardView } from './views/DashboardView';
import { ElectricView } from './views/ElectricView';
import { SettingsView } from './views/SettingsView';

const NAV_ITEMS: { id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'electric', label: 'Electric', icon: Zap },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'bills', label: 'Bills', icon: ReceiptText },
];

const SignInScreen: React.FC = () => {
  const { loginWithGoogle } = useFinance();
  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#F6F7F9] px-5 py-10 dark:bg-[#0B0F17]">
      <div className="mx-auto flex w-full max-w-4xl items-center justify-between">
        <span className="inline-flex items-center gap-2 text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-700 text-white">
            <Wallet className="h-4.5 w-4.5" />
          </span>
          FinLedger
        </span>
        <PWAInstallButton />
      </div>

      <main className="mx-auto my-auto grid w-full max-w-4xl grid-cols-1 items-center gap-10 py-12 lg:grid-cols-2">
        <div>
          <h1 className="text-balance text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl dark:text-slate-100">
            Track every expense, utility bill, and renewal in one fast ledger.
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Designed for Android phones and desktop browsers. Monitor live electricity estimates, scan UPI QR codes, create itemized bills on the go, manage subscriptions on a calendar, and download monthly PDF statements.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={loginWithGoogle}
              className="inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-xl bg-emerald-700 px-6 text-sm font-medium text-white transition-colors hover:bg-emerald-800"
            >
              Continue with Google
            </button>
          </div>
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            Private cloud storage via Firebase Firestore. Only you can access your records.
          </p>
        </div>

        <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-[#131926]">
          {[
            ['Multi-currency engine', 'Switch between INR, USD, EUR, GBP, JPY, and more at any time.'],
            ['Interactive range plots', 'Weekly, monthly, quarterly, and custom-date category breakdowns.'],
            ['Live electric bill monitor', 'Slab-based tariff calculation, live load estimate, and reading logs.'],
            ['Subscription calendar', 'Track renewals and financial todos with one-tap paid logging.'],
            ['Bill maker & UPI scanner', 'Build invoices with QR codes, scan camera QRs, and export PDFs.'],
          ].map(([title, desc]) => (
            <div key={title} className="px-5 py-4">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{desc}</p>
            </div>
          ))}
        </div>
      </main>

      <footer className="mx-auto w-full max-w-4xl text-center text-xs text-slate-500 dark:text-slate-400">
        FinLedger · Mobile-ready Progressive Web App
      </footer>
    </div>
  );
};

const AppShell: React.FC = () => {
  const { user, authReady, profile, updateProfile, toast, clearToast } = useFinance();
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [billsSubMode, setBillsSubMode] = useState<'make' | 'scan'>('make');
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<TransactionRecord | null>(null);
  const [txDraft, setTxDraft] = useState<TransactionDraft | null>(null);
  const [pdfOpen, setPdfOpen] = useState(false);

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F7F9] dark:bg-[#0B0F17]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-700 border-t-transparent" />
      </div>
    );
  }

  if (!user) {
    return <SignInScreen />;
  }

  const navigate = (tab: AppTab, sub?: string) => {
    setActiveTab(tab);
    if (tab === 'bills' && (sub === 'scan' || sub === 'make')) {
      setBillsSubMode(sub);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openNewTx = (draft?: TransactionDraft) => {
    setEditingTx(null);
    setTxDraft(draft || null);
    setTxModalOpen(true);
  };

  const openEditTx = (tx: TransactionRecord) => {
    setEditingTx(tx);
    setTxDraft(null);
    setTxModalOpen(true);
  };

  const cycleTheme = () => {
    const order: ThemeMode[] = ['light', 'silver', 'blacked', 'dark'];
    const idx = order.indexOf(profile.theme);
    const next = order[(idx + 1) % order.length];
    void updateProfile({ theme: next });
  };

  const ThemeIcon =
    profile.theme === 'dark'
      ? Moon
      : profile.theme === 'blacked'
        ? Contrast
        : profile.theme === 'silver'
          ? Laptop
          : Sun;

  return (
    <div className="finledger-shell min-h-screen bg-[#F6F7F9] bg-[radial-gradient(ellipse_at_top,_rgba(4,120,87,0.06),_transparent_52%)] text-slate-900 dark:bg-[#0B0F17] dark:bg-[radial-gradient(ellipse_at_top,_rgba(16,185,129,0.07),_transparent_52%)] dark:text-slate-100">
      {/* Desktop Left Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-slate-200 bg-white lg:flex dark:border-slate-800 dark:bg-[#131926]">
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-100 px-5 dark:border-slate-800">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-700 text-white">
            <Wallet className="h-4 w-4" />
          </span>
          <span className="text-base font-semibold tracking-tight whitespace-nowrap">
            FinLedger
          </span>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => navigate(id)}
                className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="h-4.5 w-4.5 shrink-0" />
                {label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => navigate('settings')}
            className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition-colors ${
              activeTab === 'settings'
                ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-100'
            }`}
          >
            <Settings className="h-4.5 w-4.5 shrink-0" />
            Settings
          </button>
        </nav>

        <div className="space-y-3 border-t border-slate-100 p-4 dark:border-slate-800">
          <PWAInstallButton compact />
          <div className="truncate text-xs text-slate-500 dark:text-slate-400">
            {profile.displayName || user.displayName}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="lg:pl-60">
        {/* Compact Sticky Top Bar (52px on mobile) */}
        <header className="sticky top-0 z-20 flex h-13 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-md sm:h-16 sm:px-6 dark:border-slate-800 dark:bg-[#131926]/95">
          <span className="text-base font-semibold tracking-tight whitespace-nowrap shrink-0 lg:hidden">
            FinLedger
          </span>
          <span className="hidden text-sm font-medium text-slate-500 lg:inline dark:text-slate-400">
            {NAV_ITEMS.find((n) => n.id === activeTab)?.label || 'Settings'}
          </span>

          <div className="flex items-center gap-2 shrink-0">
            <select
              aria-label="Active currency"
              value={profile.currency}
              onChange={(e) => updateProfile({ currency: e.target.value as CurrencyCode })}
              className="min-h-[36px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 font-mono text-xs font-medium text-slate-800 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {CURRENCY_CODES.map((code) => (
                <option key={code} value={code}>
                  {code} ({CURRENCIES[code].symbol})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={cycleTheme}
              title={`Theme: ${profile.theme} (click to switch)`}
              aria-label={`Switch theme (current: ${profile.theme})`}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium capitalize text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ThemeIcon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{profile.theme}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('settings')}
              aria-label="Open settings"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 lg:hidden dark:border-slate-700 dark:text-slate-300"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl px-4 pb-24 pt-5 sm:px-6 lg:pb-12 lg:pt-7">
          {activeTab === 'home' && (
            <DashboardView
              onAddTransaction={() => openNewTx()}
              onEditTransaction={openEditTx}
              onOpenPdf={() => setPdfOpen(true)}
              onNavigate={navigate}
            />
          )}
          {activeTab === 'analytics' && <AnalyticsView onOpenPdf={() => setPdfOpen(true)} />}
          {activeTab === 'electric' && <ElectricView onLogBillExpense={(d) => openNewTx(d)} />}
          {activeTab === 'calendar' && <CalendarView />}
          {activeTab === 'bills' && (
            <BillsView
              initialMode={billsSubMode}
              onRecordFromUpi={(d) => openNewTx(d)}
            />
          )}
          {activeTab === 'settings' && <SettingsView />}
        </main>
      </div>

      {/* Android Thumb-Zone Bottom Tab Bar (64px) */}
      <nav
        aria-label="Primary mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-30 grid h-16 grid-cols-5 items-center border-t border-slate-200 bg-white/95 pb-safe backdrop-blur-md lg:hidden dark:border-slate-800 dark:bg-[#131926]/95"
      >
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => navigate(id)}
              className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                active
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <span
                className={`flex h-7 w-11 items-center justify-center rounded-full transition-colors ${
                  active ? 'bg-emerald-100/90 dark:bg-emerald-950/80' : ''
                }`}
              >
                <Icon className="h-4.5 w-4.5" />
              </span>
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed right-4 top-16 z-50 flex max-w-sm items-center gap-3 rounded-xl border px-4 py-3 text-xs font-medium shadow-md ${
            toast.tone === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-200'
              : toast.tone === 'info'
                ? 'border-slate-200 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
                : 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
          }`}
        >
          <span>{toast.message}</span>
          <button type="button" onClick={clearToast} aria-label="Dismiss message">
            <X className="h-3.5 w-3.5 opacity-60" />
          </button>
        </div>
      )}

      <OfflineIndicator />

      <TransactionModal
        open={txModalOpen}
        editing={editingTx}
        initialDraft={txDraft}
        onClose={() => {
          setTxModalOpen(false);
          setEditingTx(null);
          setTxDraft(null);
        }}
      />

      <PdfExportModal open={pdfOpen} onClose={() => setPdfOpen(false)} />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <FinanceProvider>
        <AppShell />
      </FinanceProvider>
    </ErrorBoundary>
  );
}
