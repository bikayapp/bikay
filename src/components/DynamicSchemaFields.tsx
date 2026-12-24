import React from 'react';
import type { DynamicFieldDef, MeasurementUnitId } from '../types/taxonomy';
import { MEASUREMENT_UNITS } from '../data/globalCountries';
import {
  convertMeasurement,
  formatMeasurement,
  isRtlLanguage,
  resolveCountryConfig,
  resolveLocalizedLabel,
  shouldShowDynamicField,
} from '../lib/taxonomyEngine';

interface DynamicSchemaFieldsProps {
  fields: DynamicFieldDef[];
  values: Record<string, string | number | boolean>;
  onChange: (fieldId: string, value: string | number | boolean) => void;
  countryCode: string;
  language?: string;
  areaValue: string;
  areaUnit: MeasurementUnitId;
  onChangeArea: (value: string, unit: MeasurementUnitId) => void;
  errors?: Record<string, string>;
}

/**
 * Reusable schema-driven form fields renderer.
 * Supports text, number, select, conditional `showWhen`, boolean checkboxes,
 * country-specific compliance notices, and live area unit conversion.
 */
export const DynamicSchemaFields: React.FC<DynamicSchemaFieldsProps> = ({
  fields,
  values,
  onChange,
  countryCode,
  language = 'en',
  areaValue,
  areaUnit,
  onChangeArea,
  errors = {},
}) => {
  const country = resolveCountryConfig(countryCode);
  const rtl = isRtlLanguage(language);
  const visibleFields = fields.filter((f) => shouldShowDynamicField(f, values));

  if (visibleFields.length === 0) return null;

  const numericArea = Number(areaValue);
  const previewSqFt =
    Number.isFinite(numericArea) && numericArea > 0
      ? convertMeasurement(numericArea, areaUnit, 'sqft')
      : 0;
  const previewSqM =
    Number.isFinite(numericArea) && numericArea > 0
      ? convertMeasurement(numericArea, areaUnit, 'sqm')
      : 0;

  return (
    <div
      dir={rtl ? 'rtl' : 'ltr'}
      className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800"
    >
      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <span className="font-medium text-slate-700 dark:text-slate-200">
          {country.name} category specifications
        </span>
        <span className="tabular-nums">
          {visibleFields.length} fields
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {visibleFields.map((field) => {
          const label = resolveLocalizedLabel(field.label, language, field.label.en);
          const err = errors[field.id];
          const current = values[field.id];

          if (field.type === 'area_with_unit') {
            return (
              <div key={field.id} className="sm:col-span-2 space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                  {label}
                  {field.required && <span className="text-rose-600 ml-1">*</span>}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_180px] gap-2">
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={areaValue}
                    onChange={(e) => onChangeArea(e.target.value, areaUnit)}
                    placeholder={`Enter size in ${MEASUREMENT_UNITS[areaUnit]?.shortLabel || areaUnit}`}
                    className="w-full min-h-[40px] px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500 tabular-nums"
                  />
                  <select
                    value={areaUnit}
                    onChange={(e) => onChangeArea(areaValue, e.target.value as MeasurementUnitId)}
                    aria-label="Area measurement unit"
                    className="w-full min-h-[40px] px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  >
                    {country.areaUnits.map((unitId) => {
                      const u = MEASUREMENT_UNITS[unitId];
                      return (
                        <option key={unitId} value={unitId}>
                          {u ? u.label : unitId}
                        </option>
                      );
                    })}
                  </select>
                </div>
                {previewSqFt > 0 && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    Equivalent: {formatMeasurement(previewSqFt, 'sqft')} · {formatMeasurement(previewSqM, 'sqm')}
                  </p>
                )}
              </div>
            );
          }

          if (field.type === 'boolean') {
            return (
              <label
                key={field.id}
                className="flex items-start gap-2.5 p-2.5 min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/60 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={Boolean(current)}
                  onChange={(e) => onChange(field.id, e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-sky-600 focus:ring-sky-500"
                />
                <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                  {label}
                  {field.helpText && (
                    <span className="block font-normal text-slate-500 dark:text-slate-400 mt-0.5">
                      {field.helpText}
                    </span>
                  )}
                </span>
              </label>
            );
          }

          const selectOptions =
            field.dependsOn && field.optionsByParent
              ? field.optionsByParent[String(values[field.dependsOn] || '')] || []
              : field.options || [];

          return (
            <div key={field.id} className="space-y-1">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                {label}
                {field.required && <span className="text-rose-600 ml-1">*</span>}
                {field.requiresComplianceReview && (
                  <span className="ml-1.5 text-[11px] font-normal text-amber-700 dark:text-amber-400">
                    · Review pending
                  </span>
                )}
              </label>
              {field.type === 'select' ? (
                <select
                  value={String(current ?? '')}
                  onChange={(e) => onChange(field.id, e.target.value)}
                  className="w-full min-h-[40px] px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  <option value="">Select {field.label.en}</option>
                  {selectOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {resolveLocalizedLabel(opt.label, language, opt.value)}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'}
                  value={current === undefined ? '' : String(current)}
                  min={field.validation?.min}
                  max={field.validation?.max}
                  maxLength={field.validation?.maxLength}
                  placeholder={field.placeholder || ''}
                  onChange={(e) =>
                    onChange(
                      field.id,
                      field.type === 'number'
                        ? e.target.value === ''
                          ? ''
                          : Number(e.target.value)
                        : e.target.value
                    )
                  }
                  className={`w-full min-h-[40px] px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500 ${
                    field.type === 'number' ? 'tabular-nums' : ''
                  }`}
                />
              )}
              {field.helpText && !err && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{field.helpText}</p>
              )}
              {err && <p className="text-[11px] text-rose-600 dark:text-rose-400">{err}</p>}
            </div>
          );
        })}
      </div>
    </div>
  );
};
