import React, { useState } from 'react';
import { Download, WifiOff } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex min-h-[40px] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-emerald-700 px-3.5 text-xs font-medium text-white transition-colors hover:bg-emerald-800 ${
          compact ? 'w-full' : ''
        }`}
      >
        <Download className="h-3.5 w-3.5" />
        Install App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex min-h-[40px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 ${
            compact ? 'w-full' : ''
          }`}
        >
          <Download className="h-3.5 w-3.5" />
          Add to Home Screen
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
            <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#131926]">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Install FinLedger on iPhone or iPad
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                1. Tap the <strong>Share</strong> button in Safari.
                <br />
                2. Choose <strong>Add to Home Screen</strong>.
                <br />
                3. Launch FinLedger full screen from your home screen.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 min-h-[44px] w-full rounded-xl bg-emerald-700 text-sm font-medium text-white hover:bg-emerald-800"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 left-4 right-4 z-50 flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900 shadow-sm lg:bottom-4 lg:left-auto lg:right-4 dark:border-amber-800 dark:bg-amber-950/90 dark:text-amber-200"
    >
      <WifiOff className="h-4 w-4 shrink-0" />
      <span>Offline mode — showing cached records until your connection returns.</span>
    </div>
  );
};
