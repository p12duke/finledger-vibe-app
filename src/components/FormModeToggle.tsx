import React from 'react';
import { SlidersHorizontal, Sparkles } from 'lucide-react';
import type { FormMode } from '../hooks/useFormMode';

interface Props {
  mode: FormMode;
  onChange: (next: FormMode) => void;
  compact?: boolean;
}

export const FormModeToggle: React.FC<Props> = ({ mode, onChange, compact = false }) => {
  return (
    <div
      role="group"
      aria-label="Form detail mode"
      className="inline-flex items-center rounded-xl bg-slate-100 p-1 dark:bg-slate-800/90"
    >
      <button
        type="button"
        onClick={() => onChange('minimal')}
        aria-pressed={mode === 'minimal'}
        className={`inline-flex items-center gap-1.5 rounded-lg font-medium whitespace-nowrap transition-all ${
          compact ? 'min-h-[34px] px-2.5 text-[11px]' : 'min-h-[36px] px-3 text-xs'
        } ${
          mode === 'minimal'
            ? 'bg-white text-emerald-800 shadow-xs dark:bg-[#131926] dark:text-emerald-300'
            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
        }`}
      >
        <Sparkles className="h-3.5 w-3.5" />
        Minimal (Auto)
      </button>
      <button
        type="button"
        onClick={() => onChange('detailed')}
        aria-pressed={mode === 'detailed'}
        className={`inline-flex items-center gap-1.5 rounded-lg font-medium whitespace-nowrap transition-all ${
          compact ? 'min-h-[34px] px-2.5 text-[11px]' : 'min-h-[36px] px-3 text-xs'
        } ${
          mode === 'detailed'
            ? 'bg-white text-slate-900 shadow-xs dark:bg-[#131926] dark:text-slate-100'
            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
        }`}
      >
        <SlidersHorizontal className="h-3.5 w-3.5" />
        Detailed
      </button>
    </div>
  );
};
