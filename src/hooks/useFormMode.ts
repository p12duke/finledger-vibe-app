import { useCallback, useEffect, useState } from 'react';

export type FormMode = 'minimal' | 'detailed';

const STORAGE_KEY = 'finledger:formMode';
const CHANGE_EVENT = 'finledger:formModeChange';

function readStoredMode(): FormMode {
  try {
    const val = window.localStorage.getItem(STORAGE_KEY);
    return val === 'detailed' ? 'detailed' : 'minimal';
  } catch {
    return 'minimal';
  }
}

export function useFormMode(): [FormMode, (next: FormMode) => void] {
  const [mode, setModeState] = useState<FormMode>(() => readStoredMode());

  useEffect(() => {
    const handleCustom = (ev: Event) => {
      const next = (ev as CustomEvent<FormMode>).detail;
      if (next === 'minimal' || next === 'detailed') {
        setModeState(next);
      }
    };
    const handleStorage = (ev: StorageEvent) => {
      if (ev.key === STORAGE_KEY) {
        setModeState(ev.newValue === 'detailed' ? 'detailed' : 'minimal');
      }
    };
    window.addEventListener(CHANGE_EVENT, handleCustom);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(CHANGE_EVENT, handleCustom);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const setMode = useCallback((next: FormMode) => {
    setModeState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage restrictions
    }
    window.dispatchEvent(new CustomEvent<FormMode>(CHANGE_EVENT, { detail: next }));
  }, []);

  return [mode, setMode];
}
