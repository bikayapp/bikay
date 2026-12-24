import React, { useMemo, useState } from 'react';
import { ChevronRight, Globe2, Search, X } from 'lucide-react';
import type { GlobalHubId, TaxonomyCategory, TaxonomyOverrideState } from '../types/taxonomy';
import {
  getCategoriesForHub,
  getEnabledHubsForCountry,
  getProductTypesForSubcategory,
  getSubcategoriesForCategoryId,
  isRtlLanguage,
  resolveCountryConfig,
  resolveLocalizedLabel,
} from '../lib/taxonomyEngine';

interface GlobalTaxonomyBrowserProps {
  countryCode: string;
  language?: string;
  overrides?: TaxonomyOverrideState | null;
  selectedHubId: GlobalHubId | 'all';
  selectedCategoryId: string | 'all';
  selectedSubcategoryId: string | 'all';
  selectedProductTypeId: string | 'all';
  onSelectHub: (hubId: GlobalHubId | 'all') => void;
  onSelectCategory: (cat: TaxonomyCategory | null) => void;
  onSelectSubcategory: (subId: string | 'all') => void;
  onSelectProductType: (ptId: string | 'all') => void;
  onClearAll: () => void;
}

/**
 * Clean, mobile-first 9-Hub Global Category Explorer.
 * Drills down Country -> Hub -> Primary Category -> Subcategory -> Product / Service Type.
 */
export const GlobalTaxonomyBrowser: React.FC<GlobalTaxonomyBrowserProps> = ({
  countryCode,
  language = 'en',
  overrides,
  selectedHubId,
  selectedCategoryId,
  selectedSubcategoryId,
  selectedProductTypeId,
  onSelectHub,
  onSelectCategory,
  onSelectSubcategory,
  onSelectProductType,
  onClearAll,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [searchText, setSearchText] = useState('');

  const country = useMemo(
    () => resolveCountryConfig(countryCode, overrides),
    [countryCode, overrides]
  );
  const rtl = isRtlLanguage(language);

  const hubs = useMemo(
    () => getEnabledHubsForCountry(countryCode, overrides),
    [countryCode, overrides]
  );

  const categories = useMemo(() => {
    if (selectedHubId === 'all') return [];
    const list = getCategoriesForHub(selectedHubId, countryCode, overrides);
    const needle = searchText.trim().toLowerCase();
    if (!needle) return list;
    return list.filter((c) => {
      const name = resolveLocalizedLabel(c.localizedNames, language).toLowerCase();
      return (
        c.localizedNames.en.toLowerCase().includes(needle) ||
        name.includes(needle) ||
        c.subcategories.some((s) => s.localizedNames.en.toLowerCase().includes(needle))
      );
    });
  }, [selectedHubId, countryCode, overrides, searchText, language]);

  const subcategories = useMemo(
    () =>
      selectedCategoryId === 'all'
        ? []
        : getSubcategoriesForCategoryId(selectedCategoryId, countryCode, overrides),
    [selectedCategoryId, countryCode, overrides]
  );

  const productTypes = useMemo(
    () =>
      selectedCategoryId === 'all' || selectedSubcategoryId === 'all'
        ? []
        : getProductTypesForSubcategory(
            selectedCategoryId,
            selectedSubcategoryId,
            countryCode,
            overrides
          ),
    [selectedCategoryId, selectedSubcategoryId, countryCode, overrides]
  );

  const hasSelection = selectedHubId !== 'all' || selectedCategoryId !== 'all';

  return (
    <section
      aria-label="Global marketplace hubs"
      dir={rtl ? 'rtl' : 'ltr'}
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 sm:p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Globe2 className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
            Global Marketplace Hubs
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
            · {country.flag} {country.name} · {hubs.length} hubs
          </span>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {hasSelection && (
            <button
              type="button"
              onClick={onClearAll}
              className="text-xs font-medium text-sky-700 dark:text-sky-400 hover:underline whitespace-nowrap"
            >
              Clear hub filter
            </button>
          )}
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white whitespace-nowrap"
          >
            {expanded ? 'Hide details' : 'Browse all'}
          </button>
        </div>
      </div>

      {/* 9-Hub segmented horizontal strip (scrollable on mobile, wraps cleanly on desktop) */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
        <button
          type="button"
          onClick={() => {
            onSelectHub('all');
            onSelectCategory(null);
            onSelectSubcategory('all');
            onSelectProductType('all');
          }}
          className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
            selectedHubId === 'all'
              ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
          }`}
        >
          All Hubs
        </button>
        {hubs.map((hub) => {
          const active = selectedHubId === hub.id;
          return (
            <button
              key={hub.id}
              type="button"
              onClick={() => {
                onSelectHub(hub.id);
                onSelectCategory(null);
                onSelectSubcategory('all');
                onSelectProductType('all');
                setExpanded(true);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-sky-600 text-white dark:bg-sky-500'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {resolveLocalizedLabel(hub.localizedNames, language, hub.localizedNames.en)}
            </button>
          );
        })}
      </div>

      {/* Drill-down: Category -> Subcategory -> Product Type */}
      {(expanded || selectedHubId !== 'all') && selectedHubId !== 'all' && (
        <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="relative max-w-sm">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Filter categories inside hub..."
              className="w-full min-h-[36px] pl-8 pr-8 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
            {searchText && (
              <button
                type="button"
                aria-label="Clear category search"
                onClick={() => setSearchText('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
            {categories.map((cat) => {
              const active = selectedCategoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    onSelectCategory(cat);
                    onSelectSubcategory('all');
                    onSelectProductType('all');
                  }}
                  className={`text-left px-3 py-2 rounded-lg border transition-colors min-h-[44px] ${
                    active
                      ? 'border-sky-600 bg-sky-50 dark:bg-sky-950/40 text-sky-900 dark:text-sky-100'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  <div className="text-xs font-medium truncate">
                    {resolveLocalizedLabel(cat.localizedNames, language, cat.localizedNames.en)}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                    {cat.subcategories.length} subcategories
                    {cat.allowFreePrice ? ' · Free' : ''}
                  </div>
                </button>
              );
            })}
          </div>

          {subcategories.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-1 mr-1">
                <ChevronRight className="w-3 h-3" />
                Subcategory
              </span>
              <button
                type="button"
                onClick={() => {
                  onSelectSubcategory('all');
                  onSelectProductType('all');
                }}
                className={`px-2.5 py-1 text-xs rounded-md transition-colors ${
                  selectedSubcategoryId === 'all'
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-medium'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                All
              </button>
              {subcategories.map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => {
                    onSelectSubcategory(sub.id);
                    onSelectProductType('all');
                  }}
                  className={`px-2.5 py-1 text-xs rounded-md transition-colors ${
                    selectedSubcategoryId === sub.id
                      ? 'bg-sky-600 text-white font-medium'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {resolveLocalizedLabel(sub.localizedNames, language, sub.localizedNames.en)}
                </button>
              ))}
            </div>
          )}

          {productTypes.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1.5">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-1 mr-1">
                <ChevronRight className="w-3 h-3" />
                Type
              </span>
              <button
                type="button"
                onClick={() => onSelectProductType('all')}
                className={`px-2.5 py-1 text-xs rounded-md transition-colors ${
                  selectedProductTypeId === 'all'
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-medium'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                All
              </button>
              {productTypes.map((pt) => (
                <button
                  key={pt.id}
                  type="button"
                  onClick={() => onSelectProductType(pt.id)}
                  className={`px-2.5 py-1 text-xs rounded-md transition-colors ${
                    selectedProductTypeId === pt.id
                      ? 'bg-sky-600 text-white font-medium'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {resolveLocalizedLabel(pt.localizedNames, language, pt.localizedNames.en)}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {country.complianceReviewStatus !== 'approved' && expanded && (
        <p className="text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800 pt-2">
          {country.name}: {country.complianceNotes || 'Regulated features remain disabled pending local compliance review.'}
        </p>
      )}
    </section>
  );
};
