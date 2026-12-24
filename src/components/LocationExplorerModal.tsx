import React, { useEffect, useState } from 'react';
import {
  ChevronRight,
  Clock,
  Globe,
  Loader2,
  MapPin,
  Navigation,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ALL_WORLD_COUNTRIES,
  countryHasIslands,
  getCountriesByRegionGroup,
  getCountryGeoStats,
  getCountryIslands,
  getWorldCountry,
  isIslandNationCode,
  searchGlobalLocationHierarchy,
  type LocationQuickMatch,
  type WorldRegionGroup,
} from '../data/worldLocations';
import { CascadingLocationSelector } from './CascadingLocationSelector';

export interface RecentLocationEntry {
  id: string;
  label: string;
  countryCode: string;
  stateName: string;
  cityName: string;
  villageName: string;
  islandName: string;
  lat: number;
  lng: number;
}

const RECENT_LOCATIONS_KEY = 'bikay_recent_locations_v1';

export function loadRecentLocations(): RecentLocationEntry[] {
  try {
    const raw = localStorage.getItem(RECENT_LOCATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as RecentLocationEntry[];
    return Array.isArray(parsed) ? parsed.slice(0, 8) : [];
  } catch {
    return [];
  }
}

export function saveRecentLocation(entry: RecentLocationEntry): RecentLocationEntry[] {
  try {
    const prev = loadRecentLocations().filter((item) => item.id !== entry.id);
    const next = [entry, ...prev].slice(0, 6);
    localStorage.setItem(RECENT_LOCATIONS_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
}

interface LocationExplorerModalProps {
  open: boolean;
  onClose: () => void;
  countryCode: string;
  onChangeCountry: (code: string) => void;
  stateName: string;
  onChangeState: (state: string) => void;
  cityName: string;
  onChangeCity: (city: string) => void;
  villageName: string;
  onChangeVillage: (village: string) => void;
  islandName: string;
  onChangeIsland: (island: string) => void;
  onPickQuickMatch: (match: LocationQuickMatch) => void;
  onDetectGps: () => Promise<void>;
  detectingGps: boolean;
  onReset: () => void;
  onSetCoords: (coords: { lat: number; lng: number; label: string }) => void;
  extraDynamicCities: { name: string; lat: number; lng: number }[];
  extraDynamicVillages: { name: string; lat: number; lng: number }[];
}

/**
 * Instant, super-simple Location Picker Sheet / Modal:
 * - Instant search across Country, Province/State, City, Village & Island
 * - 1-tap "Use Current Location" (GPS + Auto-Detect)
 * - Recent locations quick pills
 * - Popular Cities list for 1-tap selection
 * - Full 5-level cascading Country -> Province -> City -> Village -> Island + manual typing
 */
export const LocationExplorerModal: React.FC<LocationExplorerModalProps> = ({
  open,
  onClose,
  countryCode,
  onChangeCountry,
  stateName,
  onChangeState,
  cityName,
  onChangeCity,
  villageName,
  onChangeVillage,
  islandName,
  onChangeIsland,
  onPickQuickMatch,
  onDetectGps,
  detectingGps,
  onReset,
  onSetCoords,
  extraDynamicCities,
  extraDynamicVillages,
}) => {
  const [quickQuery, setQuickQuery] = useState('');
  const [regionFilter, setRegionFilter] = useState<'ALL' | WorldRegionGroup | 'ISLANDS'>('ALL');
  const [recentLocations, setRecentLocations] = useState<RecentLocationEntry[]>(() =>
    loadRecentLocations()
  );

  useEffect(() => {
    if (!open) return;
    setRecentLocations(loadRecentLocations());
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const country = getWorldCountry(countryCode);
  const geoStats = getCountryGeoStats(countryCode);
  const countryIslands = getCountryIslands(countryCode).slice(0, 12);
  const regionCountries =
    regionFilter === 'ISLANDS'
      ? ALL_WORLD_COUNTRIES.filter((c) => isIslandNationCode(c.code))
      : regionFilter === 'ALL'
      ? ['PK', 'IN', 'AE', 'SA', 'BD', 'US', 'GB', 'DE', 'TR', 'AU', 'CA', 'FR', 'SG', 'MY', 'ID', 'JP', 'KR', 'BR', 'NG', 'EG']
          .filter((code) => ALL_WORLD_COUNTRIES.some((c) => c.code === code))
          .map((code) => getWorldCountry(code))
      : getCountriesByRegionGroup(regionFilter);
  const popularCities = country.states
    .flatMap((st) =>
      st.cities.map((c) => ({
        stateName: st.name,
        city: c,
      }))
    )
    .slice(0, 8);

  const searchResults = quickQuery.trim()
    ? searchGlobalLocationHierarchy(quickQuery, countryCode, 10)
    : [];

  const currentSelectionLabel = [
    islandName !== 'ALL' ? islandName : '',
    villageName !== 'ALL' && villageName !== islandName ? villageName : '',
    cityName !== 'ALL' ? cityName : '',
    stateName !== 'ALL' ? stateName : '',
    country.name,
  ]
    .filter(Boolean)
    .join(', ');

  const recordAndClose = () => {
    const cityObj = country.states
      .flatMap((s) => s.cities)
      .find((c) => c.name === cityName);
    const lat = cityObj?.lat ?? country.lat;
    const lng = cityObj?.lng ?? country.lng;
    const entry: RecentLocationEntry = {
      id: `${countryCode}_${stateName}_${cityName}_${villageName}_${islandName}`,
      label: currentSelectionLabel || country.name,
      countryCode,
      stateName,
      cityName,
      villageName,
      islandName,
      lat,
      lng,
    };
    setRecentLocations(saveRecentLocation(entry));
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Choose Location"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bk-surface flex max-h-[92dvh] w-full sm:max-w-2xl flex-col rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
      >
        {/* Clean Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-4 sm:px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Locations"
              className="bk-control inline-flex h-9 w-9 items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
            <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              Locations
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              onReset();
              setQuickQuery('');
            }}
            className="text-xs font-semibold bk-primary-text hover:underline cursor-pointer"
          >
            Reset to {country.name}
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-5">
          {/* Instant Global Location Search */}
          <div className="relative">
            <div className="bk-control bk-inset bk-focus-primary flex items-center gap-2 border border-slate-300 dark:border-slate-700 px-3.5 min-h-[46px]">
              <Search className="h-4 w-4 text-slate-400 shrink-0" />
              <input
                type="search"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="Search area, city, village, island or country"
                aria-label="Search area, city, village, island or country"
                className="w-full bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
              />
              {quickQuery && (
                <button
                  type="button"
                  onClick={() => setQuickQuery('')}
                  aria-label="Clear location search"
                  className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {searchResults.length > 0 && (
              <div className="bk-surface mt-2 border border-slate-200 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-800 max-h-60 overflow-y-auto shadow-md">
                {searchResults.map((match, idx) => (
                  <button
                    key={`${match.countryCode}_${match.stateName}_${match.cityName}_${match.villageName}_${idx}`}
                    type="button"
                    onClick={() => {
                      onPickQuickMatch(match);
                      saveRecentLocation({
                        id: `${match.countryCode}_${match.stateName}_${match.cityName}_${match.villageName}_${match.islandName || 'ALL'}`,
                        label: match.displayLabel,
                        countryCode: match.countryCode,
                        stateName: match.stateName,
                        cityName: match.cityName,
                        villageName: match.villageName,
                        islandName: match.islandName || 'ALL',
                        lat: match.lat,
                        lng: match.lng,
                      });
                      setQuickQuery('');
                      onClose();
                    }}
                    className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800/70 cursor-pointer"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <MapPin className="h-3.5 w-3.5 bk-accent-text shrink-0" />
                      <span className="truncate font-semibold text-slate-800 dark:text-slate-100">
                        {match.displayLabel}
                      </span>
                    </span>
                    <span className="text-[11px] font-medium text-slate-400 shrink-0">
                      {match.isIsland
                        ? 'Island'
                        : match.villageName !== 'ALL'
                        ? 'Village / Area'
                        : match.cityName !== 'ALL'
                        ? 'City'
                        : match.stateName !== 'ALL'
                        ? 'Province / State'
                        : 'Country'}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* World Region Filter + Quick Switch Country + Active Country Chip */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {(
                [
                  { id: 'ALL', label: `Featured (${ALL_WORLD_COUNTRIES.length})` },
                  { id: 'South Asia', label: 'South Asia' },
                  { id: 'Middle East', label: 'Middle East' },
                  { id: 'Asia-Pacific', label: 'Asia-Pacific' },
                  { id: 'Europe', label: 'Europe' },
                  { id: 'Americas', label: 'Americas' },
                  { id: 'Africa', label: 'Africa' },
                  { id: 'ISLANDS', label: 'Island Nations' },
                ] as const
              ).map((reg) => {
                const active = regionFilter === reg.id;
                return (
                  <button
                    key={reg.id}
                    type="button"
                    onClick={() => setRegionFilter(reg.id)}
                    className={`bk-control px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[30px] ${
                      active
                        ? 'bk-active-primary'
                        : 'bk-inset border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {reg.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="location-all-countries-select" className="sr-only">
                Choose any country worldwide
              </label>
              <select
                id="location-all-countries-select"
                value={country.code}
                onChange={(e) => {
                  const nextCode = e.target.value;
                  if (nextCode && nextCode !== countryCode) {
                    const cObj = getWorldCountry(nextCode);
                    onChangeCountry(cObj.code);
                    onChangeState('ALL');
                    onChangeCity('ALL');
                    onChangeVillage('ALL');
                    onChangeIsland('ALL');
                    onSetCoords({ lat: cObj.lat, lng: cObj.lng, label: cObj.name });
                  }
                }}
                aria-label="Choose any country worldwide"
                className="bk-control bk-inset border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 min-h-[36px] flex-1 min-w-[200px] cursor-pointer"
              >
                {ALL_WORLD_COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name} ({c.code}) · {c.currency}
                  </option>
                ))}
              </select>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {geoStats.regionGroup} · {geoStats.statesCount} Provinces · {geoStats.citiesCount} Cities ·{' '}
                {geoStats.villagesCount} Areas · {country.currency}
              </span>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {regionCountries.map((cObj) => {
                const active = cObj.code === country.code;
                return (
                  <button
                    key={cObj.code}
                    type="button"
                    onClick={() => {
                      if (cObj.code !== countryCode) {
                        onChangeCountry(cObj.code);
                        onChangeState('ALL');
                        onChangeCity('ALL');
                        onChangeVillage('ALL');
                        onChangeIsland('ALL');
                        onSetCoords({ lat: cObj.lat, lng: cObj.lng, label: cObj.name });
                      }
                    }}
                    className={`bk-control inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[34px] ${
                      active
                        ? 'bk-btn-primary'
                        : 'bk-inset border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 bk-hover-primary'
                    }`}
                  >
                    <Globe className="h-3 w-3 shrink-0" />
                    <span>{cObj.name}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bk-btn-primary px-3.5 py-1.5 text-xs font-semibold">
                <Globe className="h-3.5 w-3.5" />
                <span>{country.name}</span>
              </span>
              {stateName !== 'ALL' && (
                <span className="inline-flex items-center gap-1 rounded-full bk-primary-soft border px-3 py-1 text-xs font-semibold">
                  {stateName}
                </span>
              )}
              {cityName !== 'ALL' && (
                <span className="inline-flex items-center gap-1 rounded-full bk-accent-soft border px-3 py-1 text-xs font-semibold">
                  {cityName}
                </span>
              )}
              {islandName !== 'ALL' && (
                <span className="inline-flex items-center gap-1 rounded-full border border-cyan-300 dark:border-cyan-700 bg-cyan-50 dark:bg-cyan-950/40 px-3 py-1 text-xs font-semibold text-cyan-700 dark:text-cyan-300">
                  {islandName}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                void onDetectGps().then(() => {
                  onClose();
                });
              }}
              disabled={detectingGps}
              className="flex w-full items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bk-inset px-3.5 py-3 text-left text-sm font-semibold bk-primary-text hover:border-current cursor-pointer min-h-[46px]"
            >
              {detectingGps ? (
                <Loader2 className="h-4 w-4 animate-spin shrink-0" />
              ) : (
                <Navigation className="h-4 w-4 bk-accent-text shrink-0" />
              )}
              <span>
                {detectingGps ? 'Detecting your country, city & island...' : 'Use Current Location (Auto-Detect)'}
              </span>
            </button>
          </div>

          {/* Recent Locations */}
          {recentLocations.length > 0 && (
            <div className="space-y-2">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <Clock className="h-3.5 w-3.5" />
                Recent
              </p>
              <div className="flex flex-wrap gap-2">
                {recentLocations.map((rec) => (
                  <button
                    key={rec.id}
                    type="button"
                    onClick={() => {
                      if (rec.countryCode !== countryCode) {
                        onChangeCountry(rec.countryCode);
                      }
                      onChangeState(rec.stateName);
                      onChangeCity(rec.cityName);
                      onChangeVillage(rec.villageName);
                      onChangeIsland(rec.islandName || 'ALL');
                      onSetCoords({ lat: rec.lat, lng: rec.lng, label: rec.label });
                      onClose();
                    }}
                    className="bk-control bk-inset bk-hover-primary border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    {rec.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Islands in Active Country */}
          {countryIslands.length > 0 && (
            <div className="space-y-2">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <MapPin className="h-3.5 w-3.5 bk-accent-text" />
                Islands in {country.name}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {countryIslands.map((isl) => {
                  const active = islandName === isl.name;
                  return (
                    <button
                      key={`${isl.stateName}_${isl.name}`}
                      type="button"
                      onClick={() => {
                        onChangeState(isl.stateName);
                        onChangeCity(isl.cityName);
                        onChangeVillage(isl.name);
                        onChangeIsland(isl.name);
                        onSetCoords({
                          lat: isl.lat,
                          lng: isl.lng,
                          label: `${isl.name}, ${country.name}`,
                        });
                        saveRecentLocation({
                          id: `${countryCode}_${isl.stateName}_${isl.cityName}_${isl.name}_${isl.name}`,
                          label: `${isl.name}, ${country.name}`,
                          countryCode,
                          stateName: isl.stateName,
                          cityName: isl.cityName,
                          villageName: isl.name,
                          islandName: isl.name,
                          lat: isl.lat,
                          lng: isl.lng,
                        });
                        onClose();
                      }}
                      className={`bk-control border px-2.5 py-1.5 text-xs font-semibold cursor-pointer min-h-[36px] ${
                        active
                          ? 'bk-btn-primary border-transparent'
                          : 'bk-inset bk-hover-primary border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {isl.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Popular Cities in Active Country */}
          {popularCities.length > 0 && (
            <div className="space-y-1.5">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <Sparkles className="h-3.5 w-3.5 bk-accent-text" />
                Popular Cities in {country.name}
              </p>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                {popularCities.map(({ stateName: stName, city }) => (
                  <button
                    key={`${stName}_${city.name}`}
                    type="button"
                    onClick={() => {
                      onChangeState(stName);
                      onChangeCity(city.name);
                      onChangeVillage('ALL');
                      onChangeIsland('ALL');
                      onSetCoords({
                        lat: city.lat,
                        lng: city.lng,
                        label: `${city.name}, ${country.name}`,
                      });
                      saveRecentLocation({
                        id: `${countryCode}_${stName}_${city.name}_ALL_ALL`,
                        label: `${city.name}, ${country.name}`,
                        countryCode,
                        stateName: stName,
                        cityName: city.name,
                        villageName: 'ALL',
                        islandName: 'ALL',
                        lat: city.lat,
                        lng: city.lng,
                      });
                      onClose();
                    }}
                    className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800/70 cursor-pointer"
                  >
                    <span>
                      {city.name}{' '}
                      <span className="text-xs font-normal text-slate-400">· {stName}</span>
                    </span>
                    <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Full 5-Level Country -> Province -> City -> Village -> Island Selector */}
          <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
            <p className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {countryHasIslands(countryCode)
                ? 'Select Any Country, Province, City, Village or Island'
                : 'Select Any Country, Province, City or Area'}
            </p>
            <CascadingLocationSelector
              mode="explore"
              compact
              countryCode={countryCode}
              onChangeCountry={onChangeCountry}
              stateName={stateName}
              onChangeState={onChangeState}
              cityName={cityName}
              onChangeCity={onChangeCity}
              villageName={villageName}
              onChangeVillage={onChangeVillage}
              showIslandField={countryHasIslands(countryCode)}
              islandName={islandName}
              onChangeIsland={onChangeIsland}
              onPickQuickMatch={(match) => {
                onPickQuickMatch(match);
                onClose();
              }}
              onDetectGps={onDetectGps}
              detectingGps={detectingGps}
              onReset={onReset}
              extraDynamicCities={extraDynamicCities}
              extraDynamicVillages={extraDynamicVillages}
            />
          </div>
        </div>

        {/* Sticky Primary Apply Button */}
        <div className="border-t border-slate-200 dark:border-slate-800 px-4 sm:px-5 py-3 pb-safe bg-white dark:bg-slate-900">
          <button
            type="button"
            onClick={recordAndClose}
            className="bk-btn-primary w-full py-3 text-sm font-semibold cursor-pointer min-h-[46px]"
          >
            Select {currentSelectionLabel || country.name}
          </button>
        </div>
      </div>
    </div>
  );
};
