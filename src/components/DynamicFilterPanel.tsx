import React from 'react';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import type { SearchFilterDef } from '../types/taxonomy';
import { resolveLocalizedLabel } from '../lib/taxonomyEngine';

interface DynamicFilterPanelProps {
  filters: SearchFilterDef[];
  values: Record<string, string | number | boolean>;
  onChange: (key: string, value: string | number | boolean) => void;
  onReset: () => void;
  language?: string;
}

/**
 * Reusable dynamic search filter bar driven by active Country + Hub + Category filter schema.
 */
export const DynamicFilterPanel: React.FC<DynamicFilterPanelProps> = ({
  filters,
  values,
  onChange,
  onReset,
  language = 'en',
}) => {
  if (filters.length === 0) return null;

  const activeCount = Object.values(values).filter(
    (v) => v !== undefined && v !== null && v !== '' && v !== 'All' && v !== false
  ).length;

  return (
    <div className="border-t border-slate-200 dark:border-slate-800 pt-3 mt-3 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
          <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
          <span>Category filters</span>
          {activeCount > 0 && (
            <span className="text-slate-500 dark:text-slate-400 tabular-nums">
              · {activeCount} active
            </span>
          )}
        </div>
        {activeCount > 0 && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 dark:text-sky-400 hover:underline whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3 h-3" />
            Reset
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {filters.map((f) => {
          const label = resolveLocalizedLabel(f.label, language, f.label.en);
          if (f.widget === 'boolean') {
            return (
              <label
                key={f.id}
                className="flex items-center gap-2 min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={Boolean(values[f.fieldId])}
                  onChange={(e) => onChange(f.fieldId, e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-sky-600"
                />
                <span className="truncate">{label}</span>
              </label>
            );
          }

          if (f.widget === 'range') {
            return (
              <div key={f.id} className="space-y-1">
                <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {label} {f.rangeUnit ? `(${f.rangeUnit})` : ''}
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="number"
                    placeholder="Min"
                    min={f.min}
                    max={f.max}
                    value={String(values[`${f.fieldId}__min`] ?? '')}
                    onChange={(e) =>
                      onChange(`${f.fieldId}__min`, e.target.value === '' ? '' : Number(e.target.value))
                    }
                    className="w-full min-h-[36px] px-2.5 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 tabular-nums"
                  />
                  <input
                    type="number"
                    placeholder="Max"
                    min={f.min}
                    max={f.max}
                    value={String(values[`${f.fieldId}__max`] ?? '')}
                    onChange={(e) =>
                      onChange(`${f.fieldId}__max`, e.target.value === '' ? '' : Number(e.target.value))
                    }
                    className="w-full min-h-[36px] px-2.5 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 tabular-nums"
                  />
                </div>
              </div>
            );
          }

          if (f.widget === 'select' || f.widget === 'chips') {
            return (
              <div key={f.id} className="space-y-1">
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {label}
                </label>
                <select
                  value={String(values[f.fieldId] ?? 'All')}
                  onChange={(e) => onChange(f.fieldId, e.target.value)}
                  className="w-full min-h-[36px] px-2.5 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                >
                  <option value="All">All {f.label.en}</option>
                  {(f.options || []).map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {resolveLocalizedLabel(opt.label, language, opt.value)}
                    </option>
                  ))}
                </select>
              </div>
            );
          }

          return (
            <div key={f.id} className="space-y-1">
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {label}
              </label>
              <input
                type="text"
                value={String(values[f.fieldId] ?? '')}
                placeholder={`Filter by ${f.label.en.toLowerCase()}`}
                onChange={(e) => onChange(f.fieldId, e.target.value)}
                className="w-full min-h-[36px] px-2.5 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
            </div>
          );
        })}
      </div>
    </div>
  );
};
