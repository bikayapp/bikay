import React from 'react';

interface ToggleSwitchProps {
  checked: boolean;
  onChange: () => void;
  label: string;
  description?: string;
  icon?: React.ReactNode;
}

/**
 * Accessible sliding switch control (`role="switch"`) with light/dark surface contrast.
 */
export const ToggleSwitch: React.FC<ToggleSwitchProps> = ({
  checked,
  onChange,
  label,
  description,
  icon,
}) => {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onChange}
      className="bk-inset flex w-full items-center justify-between gap-3 border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-left transition-colors hover:border-slate-300 dark:hover:border-slate-700 cursor-pointer min-h-[44px]"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {icon && <span className="text-slate-600 dark:text-slate-300 shrink-0">{icon}</span>}
        <div className="min-w-0">
          <p className="truncate text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100">
            {label}
          </p>
          {description && (
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {description}
            </p>
          )}
        </div>
      </div>

      <span
        aria-hidden="true"
        style={checked ? { backgroundColor: 'var(--bk-primary)' } : undefined}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 ${
          checked ? '' : 'bg-slate-300 dark:bg-slate-700'
        }`}
      >
        <span
          className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow transition-transform duration-200 ${
            checked ? 'translate-x-5.5' : 'translate-x-1'
          }`}
        />
      </span>
    </button>
  );
};
