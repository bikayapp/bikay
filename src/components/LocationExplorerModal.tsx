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
  getWorldCountry,
  searchGlobalLocationHierarchy,
  type LocationQuickMatch,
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

          {/* Active Country Chip + Use Current Location */}
          <div className="space-y-2.5">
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
              Select Any Country, Province, City, Village or Island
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
              showIslandField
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
