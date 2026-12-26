import React, { useMemo, useRef, useState, useEffect } from 'react';
import {
  ChevronDown,
  Globe,
  Loader2,
  MapPin,
  Navigation,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ALL_WORLD_COUNTRIES,
  countryHasIslands,
  getCountryIslands,
  getWorldCountry,
  searchGlobalLocationHierarchy,
  type LocationQuickMatch,
  type WorldCountry,
} from '../data/worldLocations';

export interface CascadingLocationSelectorProps {
  mode: 'explore' | 'form';
  countryCode: string;
  onChangeCountry?: (countryCode: string) => void;
  lockCountry?: boolean;
  stateName: string;
  cityName: string;
  villageName: string;
  onChangeState: (stateName: string) => void;
  onChangeCity: (cityName: string) => void;
  onChangeVillage: (villageName: string) => void;
  onPickQuickMatch?: (match: LocationQuickMatch) => void;
  onDetectGps?: () => void | Promise<void>;
  detectingGps?: boolean;
  onReset?: () => void;
  extraDynamicCities?: { name: string; lat: number; lng: number }[];
  extraDynamicVillages?: { name: string; lat: number; lng: number }[];
  compact?: boolean;
  title?: string;
  islandName?: string;
  onChangeIsland?: (island: string) => void;
  showIslandField?: boolean;
}

/**
 * Reusable 4-Level Cascading Location Selector with Quick Search & Manual Entry:
 * Country -> Province / State -> City / Town / Village -> Nearest Area / Sector / Locality
 * Supports both Marketplace Explore filtering ('ALL' options allowed) and Listing/Profile forms
 * (supports selecting from directory OR manually entering custom towns, villages, and nearest areas).
 */
export const CascadingLocationSelector: React.FC<CascadingLocationSelectorProps> = ({
  mode,
  countryCode,
  onChangeCountry,
  lockCountry = false,
  stateName,
  cityName,
  villageName,
  onChangeState,
  onChangeCity,
  onChangeVillage,
  onPickQuickMatch,
  onDetectGps,
  detectingGps = false,
  onReset,
  extraDynamicCities = [],
  extraDynamicVillages = [],
  compact = false,
  title,
  islandName,
  onChangeIsland,
  showIslandField = false,
}) => {
  const [quickSearch, setQuickSearch] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [manualCityMode, setManualCityMode] = useState(false);
  const [manualAreaMode, setManualAreaMode] = useState(false);
  const [manualIslandMode, setManualIslandMode] = useState(false);
  const searchWrapRef = useRef<HTMLDivElement>(null);

  const country: WorldCountry = useMemo(() => getWorldCountry(countryCode), [countryCode]);

  const states = country.states;
  const activeState = useMemo(() => {
    if (mode === 'explore' && stateName === 'ALL') return null;
    return states.find((s) => s.name === stateName) || (mode === 'form' ? states[0] : null);
  }, [states, stateName, mode]);

  const cities = useMemo(() => {
    const base = activeState ? activeState.cities : states.flatMap((s) => s.cities);
    const seen = new Set<string>();
    const merged: typeof base = [];
    for (const c of base) {
      if (c.name && !seen.has(c.name)) {
        seen.add(c.name);
        merged.push(c);
      }
    }
    for (const extra of extraDynamicCities) {
      if (extra.name && !seen.has(extra.name)) {
        seen.add(extra.name);
        merged.push({ name: extra.name, lat: extra.lat, lng: extra.lng, villages: [] });
      }
    }
    return merged;
  }, [activeState, states, extraDynamicCities]);

  const activeCity = useMemo(() => {
    if (mode === 'explore' && cityName === 'ALL') return null;
    return cities.find((c) => c.name === cityName) || (mode === 'form' && !manualCityMode ? cities[0] : null);
  }, [cities, cityName, mode, manualCityMode]);

  const villages = useMemo(() => {
    const base = activeCity ? activeCity.villages : cities.flatMap((c) => c.villages);
    const seen = new Set<string>();
    const merged: typeof base = [];
    for (const v of base) {
      if (v.name && !seen.has(v.name)) {
        seen.add(v.name);
        merged.push(v);
      }
    }
    for (const extra of extraDynamicVillages) {
      if (extra.name && !seen.has(extra.name)) {
        seen.add(extra.name);
        merged.push({ name: extra.name, lat: extra.lat, lng: extra.lng });
      }
    }
    return merged;
  }, [activeCity, cities, extraDynamicVillages]);

  const hasIslands = useMemo(() => countryHasIslands(country.code), [country.code]);

  const allCountryIslands = useMemo(
    () => (hasIslands ? getCountryIslands(country.code) : []),
    [country.code, hasIslands]
  );

  const countryIslands = useMemo(
    () => (hasIslands ? getCountryIslands(country.code, activeState?.name) : []),
    [country.code, activeState?.name, hasIslands]
  );

  // When switching to a country without islands, clear any stale island selection
  useEffect(() => {
    if (!hasIslands && onChangeIsland && islandName && islandName !== 'ALL') {
      setManualIslandMode(false);
    }
  }, [hasIslands, onChangeIsland, islandName]);

  const islandPlaceholder = useMemo(() => {
    const sample = (countryIslands.length > 0 ? countryIslands : allCountryIslands)
      .slice(0, 3)
      .map((i) => i.name)
      .join(', ');
    return sample ? `e.g. ${sample}...` : `Enter island or coastal area in ${country.name}...`;
  }, [countryIslands, allCountryIslands, country.name]);

  // Quick search suggestions across countries/provinces/cities/villages/islands/areas
  const quickMatches = useMemo(() => {
    const q = quickSearch.trim();
    if (!q) return [];
    const results = searchGlobalLocationHierarchy(q, country.code, 18);
    if (lockCountry) {
      return results.filter((m) => m.countryCode === country.code).slice(0, 10);
    }
    return results.slice(0, 10);
  }, [quickSearch, country.code, lockCountry]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Keep manual city toggle aligned when city isn't in directory (in form mode)
  useEffect(() => {
    if (mode === 'form' && cityName && !cities.some((c) => c.name === cityName)) {
      setManualCityMode(true);
    }
  }, [mode, cityName, cities]);

  const handleSelectQuickMatch = (match: LocationQuickMatch) => {
    if (onPickQuickMatch) {
      onPickQuickMatch(match);
    } else {
      if (!lockCountry && onChangeCountry && match.countryCode !== country.code) {
        onChangeCountry(match.countryCode);
      }
      onChangeState(mode === 'form' && match.stateName === 'ALL' ? getWorldCountry(match.countryCode).states[0].name : match.stateName);
      onChangeCity(
        mode === 'form' && match.cityName === 'ALL'
          ? (getWorldCountry(match.countryCode).states.find((s) => s.name === match.stateName)?.cities[0]?.name || '')
          : match.cityName
      );
      onChangeVillage(
        mode === 'form' && match.villageName === 'ALL' ? '' : match.villageName
      );
      if (onChangeIsland) {
        onChangeIsland(match.islandName || (mode === 'explore' ? 'ALL' : ''));
      }
    }
    setManualCityMode(false);
    setManualAreaMode(false);
    setManualIslandMode(false);
    setQuickSearch('');
    setDropdownOpen(false);
  };

  const hasExploreFilter =
    mode === 'explore' &&
    (stateName !== 'ALL' ||
      cityName !== 'ALL' ||
      villageName !== 'ALL' ||
      Boolean(islandName && islandName !== 'ALL'));

  const villageInList = villages.some((v) => v.name === villageName);
  const islandInList = countryIslands.some((i) => i.name === islandName);

  return (
    <div
      className={`bk-control bk-inset border border-slate-200 dark:border-slate-800 ${
        compact ? 'p-3.5 space-y-3' : 'p-4 space-y-3.5'
      }`}
    >
      {/* Top Bar: Location Search + Quick GPS + Reset */}
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100 shrink-0">
          <MapPin className="h-4 w-4 bk-accent-text shrink-0" />
          <span>
            {title ||
              (mode === 'explore'
                ? hasIslands
                  ? 'Explore by Country, Province, City, Village & Island'
                  : 'Explore by Country, Province, City & Area'
                : hasIslands
                  ? `Exact Area & Island in ${country.name} (${country.code})`
                  : `Exact Area in ${country.name} (${country.code})`)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 flex-1 lg:max-w-2xl lg:justify-end">
          {/* Quick Location Search Autocomplete */}
          <div ref={searchWrapRef} className="relative flex-1 min-w-[200px]">
            <div className="bk-control bk-surface flex items-center border border-slate-300 dark:border-slate-700 pl-3 pr-2 min-h-[44px]">
              <Search className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <input
                type="search"
                value={quickSearch}
                onFocus={() => setDropdownOpen(true)}
                onChange={(e) => {
                  setQuickSearch(e.target.value);
                  setDropdownOpen(true);
                }}
                placeholder={
                  lockCountry
                    ? hasIslands
                      ? `Search province, city, village or island in ${country.name}...`
                      : `Search province, city or area in ${country.name}...`
                    : hasIslands
                      ? 'Quick search country, province, city, village or island...'
                      : 'Quick search country, province, city or area...'
                }
                aria-label="Quick search location"
                className="w-full bg-transparent px-2 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
              />
              {quickSearch && (
                <button
                  type="button"
                  onClick={() => setQuickSearch('')}
                  aria-label="Clear location search"
                  className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {dropdownOpen && quickSearch.trim().length > 0 && (
              <div className="bk-surface absolute left-0 right-0 top-full z-40 mt-1.5 max-h-64 overflow-y-auto border border-slate-200 dark:border-slate-700 p-1.5 shadow-xl">
                {quickMatches.length === 0 ? (
                  <div className="px-3 py-2.5 text-xs text-slate-500 dark:text-slate-400 space-y-1.5">
                    <p>No exact match for “{quickSearch.trim()}”.</p>
                    <button
                      type="button"
                      onClick={() => {
                        setManualAreaMode(true);
                        onChangeVillage(quickSearch.trim());
                        setQuickSearch('');
                        setDropdownOpen(false);
                      }}
                      className="inline-flex items-center gap-1.5 font-semibold bk-primary-text hover:underline cursor-pointer"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Use “{quickSearch.trim()}” as Nearest Area / Village manually
                    </button>
                  </div>
                ) : (
                  quickMatches.map((m, idx) => (
                    <button
                      key={`${m.countryCode}_${m.stateName}_${m.cityName}_${m.villageName}_${idx}`}
                      type="button"
                      onClick={() => handleSelectQuickMatch(m)}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <MapPin className="h-3.5 w-3.5 bk-accent-text shrink-0" />
                        <span className="truncate font-medium">{m.displayLabel}</span>
                      </span>
                      <span className="font-mono-tabular text-[10px] font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                        {m.countryCode}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {onDetectGps && (
            <button
              type="button"
              onClick={() => void onDetectGps()}
              disabled={detectingGps}
              className="bk-control bk-surface bk-hover-primary inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
            >
              {detectingGps ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Navigation className="h-3.5 w-3.5 bk-accent-text" />
              )}
              <span>{detectingGps ? 'Detecting...' : 'GPS Detect'}</span>
            </button>
          )}

          {hasExploreFilter && onReset && (
            <button
              type="button"
              onClick={onReset}
              className="bk-control bk-surface bk-hover-accent inline-flex items-center gap-1 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold bk-accent-text whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* 4-Step Cascading Selectors: Country -> Province/State -> City/Town/Village -> Nearest Area */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {/* Step 1: Country */}
        <div>
          <label className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            <Globe className="h-3 w-3 bk-primary-text" />
            <span>1. Country</span>
          </label>
          {lockCountry || !onChangeCountry ? (
            <div className="bk-control mt-1 flex items-center justify-between border border-slate-200 dark:border-slate-700 bk-surface px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 min-h-[42px]">
              <span className="truncate">
                {country.name} ({country.code})
              </span>
              <span className="font-mono-tabular text-[10px] text-slate-400">Locked</span>
            </div>
          ) : (
            <div className="relative mt-1">
              <select
                value={country.code}
                onChange={(e) => {
                  onChangeCountry(e.target.value);
                  setManualCityMode(false);
                  setManualAreaMode(false);
                }}
                aria-label="Select Country"
                className="bk-control w-full appearance-none border border-slate-300 dark:border-slate-700 bk-surface pl-3 pr-8 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100 cursor-pointer min-h-[42px]"
              >
                {ALL_WORLD_COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-3 h-4 w-4 text-slate-400" />
            </div>
          )}
        </div>

        {/* Step 2: Province / State */}
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            2. Province / State
          </label>
          <div className="relative mt-1">
            <select
              value={mode === 'explore' ? stateName : activeState?.name || states[0].name}
              onChange={(e) => {
                const nextS = e.target.value;
                onChangeState(nextS);
                if (mode === 'form') {
                  const foundS = states.find((s) => s.name === nextS) || states[0];
                  const firstCity = foundS.cities[0];
                  onChangeCity(firstCity?.name || '');
                  onChangeVillage(firstCity?.villages[0]?.name || '');
                } else {
                  onChangeCity('ALL');
                  onChangeVillage('ALL');
                }
                setManualCityMode(false);
                setManualAreaMode(false);
              }}
              aria-label="Select Province or State"
              className="bk-control w-full appearance-none border border-slate-300 dark:border-slate-700 bk-surface pl-3 pr-8 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100 cursor-pointer min-h-[42px]"
            >
              {mode === 'explore' && <option value="ALL">All Provinces / States ({states.length})</option>}
              {states.map((st) => (
                <option key={st.name} value={st.name}>
                  {st.name}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 top-3 h-4 w-4 text-slate-400" />
          </div>
        </div>

        {/* Step 3: City / Town / Village */}
        <div>
          <div className="flex items-center justify-between gap-1">
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              3. City / Town / Village
            </label>
            <button
              type="button"
              onClick={() => {
                const next = !manualCityMode;
                setManualCityMode(next);
                if (next && mode === 'explore' && cityName === 'ALL') {
                  onChangeCity('');
                } else if (!next) {
                  onChangeCity(mode === 'explore' ? 'ALL' : cities[0]?.name || '');
                }
              }}
              className="text-[10px] font-semibold bk-primary-text hover:underline cursor-pointer"
            >
              {manualCityMode ? 'Pick from list' : 'Type manually'}
            </button>
          </div>
          {manualCityMode ? (
            <div className="relative mt-1 flex items-center">
              <input
                type="text"
                maxLength={80}
                value={cityName === 'ALL' ? '' : cityName}
                onChange={(e) => onChangeCity(e.target.value || (mode === 'explore' ? 'ALL' : ''))}
                placeholder="Type city, town or village..."
                aria-label="Enter City or Village manually"
                className="bk-control w-full border border-slate-300 dark:border-slate-700 bk-surface pl-3 pr-7 py-2 text-xs font-medium text-slate-900 dark:text-slate-100 min-h-[42px]"
              />
              {cityName && cityName !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => onChangeCity(mode === 'explore' ? 'ALL' : '')}
                  className="absolute right-2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  aria-label="Clear city"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ) : (
            <div className="relative mt-1">
              <select
                value={mode === 'explore' ? cityName : activeCity?.name || cities[0]?.name || ''}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '__MANUAL__') {
                    setManualCityMode(true);
                    onChangeCity(mode === 'explore' ? '' : '');
                    return;
                  }
                  onChangeCity(val);
                  if (mode === 'form') {
                    const foundC = cities.find((c) => c.name === val);
                    onChangeVillage(foundC?.villages[0]?.name || '');
                  } else {
                    onChangeVillage('ALL');
                  }
                }}
                aria-label="Select City, Town or Village"
                className="bk-control w-full appearance-none border border-slate-300 dark:border-slate-700 bk-surface pl-3 pr-8 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100 cursor-pointer min-h-[42px]"
              >
                {mode === 'explore' && <option value="ALL">All Cities &amp; Villages ({cities.length})</option>}
                {cities.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
                <option value="__MANUAL__">+ Enter City / Village Manually...</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-3 h-4 w-4 text-slate-400" />
            </div>
          )}
        </div>

        {/* Step 4: Nearest Area / Sector / Locality (Select OR Manual Input) */}
        <div>
          <div className="flex items-center justify-between gap-1">
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              4. Nearest Area / Locality
            </label>
            <button
              type="button"
              onClick={() => {
                const next = !manualAreaMode;
                setManualAreaMode(next);
                if (next && mode === 'explore' && villageName === 'ALL') {
                  onChangeVillage('');
                } else if (!next && mode === 'explore') {
                  onChangeVillage('ALL');
                }
              }}
              className="text-[10px] font-semibold bk-accent-text hover:underline cursor-pointer"
            >
              {manualAreaMode ? 'Pick from list' : 'Type manually'}
            </button>
          </div>
          {manualAreaMode || (mode === 'form' && villageName && !villageInList) ? (
            <div className="relative mt-1 flex items-center">
              <input
                type="text"
                maxLength={80}
                value={villageName === 'ALL' ? '' : villageName}
                onChange={(e) => onChangeVillage(e.target.value || (mode === 'explore' ? 'ALL' : ''))}
                placeholder="Type mohalla, sector, village or nearest area..."
                aria-label="Enter Nearest Area manually"
                className="bk-control w-full border border-slate-300 dark:border-slate-700 bk-surface pl-3 pr-7 py-2 text-xs font-medium text-slate-900 dark:text-slate-100 min-h-[42px]"
              />
              {villageName && villageName !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => {
                    onChangeVillage(mode === 'explore' ? 'ALL' : '');
                    setManualAreaMode(false);
                  }}
                  className="absolute right-2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  aria-label="Clear nearest area"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ) : (
            <div className="relative mt-1">
              <select
                value={
                  mode === 'explore'
                    ? villageName
                    : villageInList
                    ? villageName
                    : villages[0]?.name || ''
                }
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '__MANUAL__') {
                    setManualAreaMode(true);
                    onChangeVillage('');
                    return;
                  }
                  onChangeVillage(val);
                }}
                aria-label="Select Nearest Area or Locality"
                className="bk-control w-full appearance-none border border-slate-300 dark:border-slate-700 bk-surface pl-3 pr-8 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100 cursor-pointer min-h-[42px]"
              >
                {mode === 'explore' && <option value="ALL">All Areas &amp; Sectors ({villages.length})</option>}
                {villages.map((v) => (
                  <option key={v.name} value={v.name}>
                    {v.name}
                  </option>
                ))}
                <option value="__MANUAL__">+ Enter Nearest Area Manually...</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-3 h-4 w-4 text-slate-400" />
            </div>
          )}
        </div>
      </div>

      {/* Island / Coastal District Selector (shown ONLY for countries with islands/coast) */}
      {(showIslandField || (mode === 'explore' && onChangeIsland)) &&
        onChangeIsland &&
        (hasIslands || Boolean(islandName && islandName !== 'ALL')) && (
        <div>
          <div className="flex items-center justify-between gap-1">
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              5. Island / Coastal Area {mode === 'form' ? '(Optional)' : ''}
            </label>
            {hasIslands && (
              <button
                type="button"
                onClick={() => {
                  const next = !manualIslandMode;
                  setManualIslandMode(next);
                  if (next && mode === 'explore' && islandName === 'ALL') {
                    onChangeIsland('');
                  } else if (!next && mode === 'explore') {
                    onChangeIsland('ALL');
                  }
                }}
                className="text-[10px] font-semibold bk-primary-text hover:underline cursor-pointer"
              >
                {manualIslandMode ? 'Pick from islands' : 'Type island manually'}
              </button>
            )}
          </div>
          {manualIslandMode ||
          !hasIslands ||
          countryIslands.length === 0 ||
          (islandName && islandName !== 'ALL' && !islandInList) ? (
            <div className="relative mt-1 flex items-center">
              <input
                type="text"
                maxLength={80}
                value={islandName === 'ALL' ? '' : islandName || ''}
                onChange={(e) =>
                  onChangeIsland(e.target.value || (mode === 'explore' ? 'ALL' : ''))
                }
                placeholder={islandPlaceholder}
                aria-label="Enter Island or Coastal Area manually"
                className="bk-control w-full border border-slate-300 dark:border-slate-700 bk-surface pl-3 pr-7 py-2 text-xs font-medium text-slate-900 dark:text-slate-100 min-h-[42px]"
              />
              {islandName && islandName !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => {
                    onChangeIsland(mode === 'explore' ? 'ALL' : '');
                    setManualIslandMode(false);
                  }}
                  className="absolute right-2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  aria-label="Clear island"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ) : (
            <div className="relative mt-1">
              <select
                value={islandName || (mode === 'explore' ? 'ALL' : '')}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '__MANUAL__') {
                    setManualIslandMode(true);
                    onChangeIsland('');
                    return;
                  }
                  onChangeIsland(val);
                  const matched = countryIslands.find((i) => i.name === val);
                  if (matched && mode === 'form') {
                    onChangeState(matched.stateName);
                    onChangeCity(matched.cityName);
                  }
                }}
                aria-label="Select Island or Coastal Area"
                className="bk-control w-full appearance-none border border-slate-300 dark:border-slate-700 bk-surface pl-3 pr-8 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100 cursor-pointer min-h-[42px]"
              >
                {mode === 'explore' ? (
                  <option value="ALL">All Islands &amp; Mainland ({countryIslands.length})</option>
                ) : (
                  <option value="">Mainland / No Specific Island</option>
                )}
                {countryIslands.map((isl) => (
                  <option key={isl.name} value={isl.name}>
                    {isl.name} ({isl.cityName})
                  </option>
                ))}
                <option value="__MANUAL__">+ Enter Island Manually...</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-3 h-4 w-4 text-slate-400" />
            </div>
          )}
        </div>
      )}
    </div>
  );
};
