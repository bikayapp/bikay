import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Banknote,
  Calculator,
  CheckCircle2,
  CreditCard,
  Globe,
  Landmark,
  MapPin,
  Ruler,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import { useBikay } from '../context/BikayContext';
import { convertCurrency, formatCurrency, LANGUAGES } from '../data/localization';
import {
  convertLandArea,
  getCountryMarketToolkit,
  getStoredUnitSystem,
  setStoredUnitSystem,
  type PreferredUnitSystem,
} from '../data/countryMarketPresets';
import { ALL_WORLD_COUNTRIES, getWorldCountry } from '../data/worldLocations';
import type { CurrencyCode, MarketplaceVertical } from '../types/marketplace';

interface CountryToolkitModalProps {
  open: boolean;
  onClose: () => void;
  countryCode: string;
  initialVertical?: MarketplaceVertical;
  initialAreaSqFt?: number;
  initialPrice?: number;
  initialPriceCurrency?: CurrencyCode;
  initialTab?: 'tools' | 'safety' | 'payments';
  onSwitchExploreCountry?: (code: string) => void;
}

const FEATURED_TOOL_COUNTRIES = ['PK', 'IN', 'AE', 'SA', 'BD', 'ID', 'MY', 'PH', 'US', 'GB', 'DE', 'TR'];

export const CountryToolkitModal: React.FC<CountryToolkitModalProps> = ({
  open,
  onClose,
  countryCode,
  initialVertical = 'products',
  initialAreaSqFt,
  initialPrice,
  initialPriceCurrency,
  initialTab = 'tools',
  onSwitchExploreCountry,
}) => {
  const {
    currency,
    setCurrency,
    language,
    setLanguage,
    isFeatureEnabled,
    showToast,
  } = useBikay();

  const [activeCountry, setActiveCountry] = useState<string>(countryCode || 'US');
  const [activeTab, setActiveTab] = useState<'tools' | 'safety' | 'payments'>(initialTab);
  const [verticalFilter, setVerticalFilter] = useState<MarketplaceVertical | 'all'>(initialVertical);

  // Land / Area Converter State
  const [areaInput, setAreaInput] = useState<string>(() =>
    initialAreaSqFt && initialAreaSqFt > 0 ? String(initialAreaSqFt) : '1361.25'
  );
  const [fromUnitId, setFromUnitId] = useState<string>('sqft');

  // Currency & Monthly Installment Estimator
  const [estimatePrice, setEstimatePrice] = useState<string>(() =>
    initialPrice && initialPrice > 0 ? String(Math.round(initialPrice)) : '250000'
  );
  const [downPaymentPct, setDownPaymentPct] = useState<number>(20);
  const [monthsTerm, setMonthsTerm] = useState<number>(12);

  // Local measurement preference
  const [unitSystem, setUnitSystem] = useState<PreferredUnitSystem>(() => getStoredUnitSystem());

  useEffect(() => {
    if (!open) return;
    setActiveCountry(countryCode || 'US');
    setActiveTab(initialTab);
    setVerticalFilter(initialVertical);
    if (initialAreaSqFt && initialAreaSqFt > 0) {
      setAreaInput(String(initialAreaSqFt));
      setFromUnitId('sqft');
    }
    if (initialPrice && initialPrice > 0) {
      setEstimatePrice(String(Math.round(initialPrice)));
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, countryCode, initialTab, initialVertical, initialAreaSqFt, initialPrice, onClose]);

  const toolkit = useMemo(() => getCountryMarketToolkit(activeCountry), [activeCountry]);
  const worldCountry = useMemo(() => getWorldCountry(activeCountry), [activeCountry]);

  useEffect(() => {
    if (!open) return;
    if (!initialAreaSqFt) {
      const firstLocalUnit = toolkit.landUnits[0];
      if (firstLocalUnit && firstLocalUnit.id !== 'sqft') {
        setFromUnitId(firstLocalUnit.id);
        setAreaInput('5');
      } else {
        setFromUnitId('sqft');
        setAreaInput('1500');
      }
    }
  }, [activeCountry, toolkit.landUnits, initialAreaSqFt, open]);

  if (!open) return null;

  const escEnabled = isFeatureEnabled('escrow_payments', { countryCode: activeCountry });
  const codEnabled = isFeatureEnabled('storefront_cod', { countryCode: activeCountry });
  const walletEnabled = isFeatureEnabled('wallet_payments', { countryCode: activeCountry });
  const mapsEnabled = isFeatureEnabled('google_maps_view', { countryCode: activeCountry });
  const currencySelectorEnabled = isFeatureEnabled('currency_selector', { countryCode: activeCountry });

  const fromUnit =
    toolkit.landUnits.find((u) => u.id === fromUnitId) ||
    toolkit.landUnits[0] || { id: 'sqft', label: 'Square Feet', shortUnit: 'sq.ft', sqFtFactor: 1 };

  const numericArea = Math.max(0, Number(areaInput) || 0);
  const priceCurrency: CurrencyCode =
    initialPrice && initialPriceCurrency ? initialPriceCurrency : toolkit.defaultCurrency;
  const numericPrice = Math.max(0, Number(estimatePrice) || 0);
  const downAmount = (numericPrice * downPaymentPct) / 100;
  const financedAmount = Math.max(0, numericPrice - downAmount);
  const monthlyInstallment = monthsTerm > 0 ? financedAmount / monthsTerm : financedAmount;

  const filteredChecks = toolkit.verificationChecks.filter(
    (chk) => verticalFilter === 'all' || chk.vertical === 'all' || chk.vertical === verticalFilter
  );

  const primaryLanguageCode = toolkit.recommendedLanguages[0] || 'en';
  const primaryLanguageLabel =
    LANGUAGES.find((l) => l.code === primaryLanguageCode)?.label || primaryLanguageCode.toUpperCase();

  const handleMatchCountrySettings = async () => {
    const prevCurrency = currency;
    const prevLang = language;
    await setCurrency(toolkit.defaultCurrency);
    await setLanguage(primaryLanguageCode);
    const nextUnitSys: PreferredUnitSystem =
      activeCountry === 'PK' || activeCountry === 'IN' || activeCountry === 'BD'
        ? 'south_asia'
        : toolkit.distanceUnit === 'mi'
        ? 'imperial'
        : 'metric';
    setStoredUnitSystem(nextUnitSys);
    setUnitSystem(nextUnitSys);
    if (onSwitchExploreCountry) {
      onSwitchExploreCountry(activeCountry);
    }
    showToast(
      `Matched ${worldCountry.name}: ${toolkit.defaultCurrency} & ${primaryLanguageLabel} (previously ${prevCurrency}/${prevLang.toUpperCase()})`
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`${worldCountry.name} Marketplace Toolkit`}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bk-surface flex max-h-[90dvh] w-full sm:max-w-3xl flex-col rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
      >
        {/* Clean Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bk-primary-soft border shrink-0">
              <Globe className="h-5 w-5 bk-primary-text" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
                {worldCountry.name} Tools, Units &amp; Payments
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {toolkit.defaultCurrency} · {toolkit.distanceUnit.toUpperCase()} · {toolkit.phoneExample}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <select
              value={activeCountry}
              onChange={(e) => setActiveCountry(e.target.value)}
              aria-label="Select country toolkit"
              className="bk-inset rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 min-h-[40px] cursor-pointer"
            >
              {ALL_WORLD_COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name} ({c.code})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close toolkit"
              className="bk-control inline-flex h-10 w-10 items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* 1-Tap Country Quick Switch + Section Tabs */}
        <div className="border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-2.5 space-y-2.5 bg-slate-50/70 dark:bg-slate-900/40">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {FEATURED_TOOL_COUNTRIES.map((code) => {
              const active = activeCountry === code;
              const cObj = getWorldCountry(code);
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => setActiveCountry(code)}
                  className={`bk-control px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors min-h-[32px] ${
                    active
                      ? 'bk-btn-primary'
                      : 'bk-surface border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-slate-300'
                  }`}
                >
                  {cObj.code} · {cObj.name}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'tools', label: 'Unit & Budget Tools', icon: Calculator },
                { id: 'safety', label: 'Buyer Checklists', icon: ShieldCheck },
                { id: 'payments', label: 'Payments & Couriers', icon: CreditCard },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`bk-control flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-semibold cursor-pointer min-h-[40px] transition-colors ${
                    active
                      ? 'bk-active-primary border'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-5">
          {/* 1-Tap Country Auto-Match Banner */}
          <div className="bk-inset rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0 space-y-0.5">
              <p className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                <Sparkles className="h-3.5 w-3.5 bk-accent-text shrink-0" />
                One-Tap {worldCountry.name} Setup
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Set currency to <strong className="font-mono-tabular">{toolkit.defaultCurrency}</strong>, recommended language ({primaryLanguageLabel}), and local {toolkit.landUnits[0]?.shortUnit || 'sq.ft'} / {toolkit.distanceUnit} units.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleMatchCountrySettings()}
              className="bk-btn-primary inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Apply {worldCountry.code} Defaults
            </button>
          </div>

          {activeTab === 'tools' && (
            <div className="space-y-5">
              {/* Tool 1: Country Land & Plot Size Converter */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-inset p-4 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                      <Ruler className="h-4 w-4 bk-primary-text" />
                      {worldCountry.name} Land &amp; Property Area Converter
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Convert instantly between local plot sizes used in {worldCountry.name}.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      Enter Area Value
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={areaInput}
                      onChange={(e) => setAreaInput(e.target.value)}
                      className="bk-surface w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 font-mono-tabular text-sm min-h-[42px]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      From Unit
                    </label>
                    <select
                      value={fromUnitId}
                      onChange={(e) => setFromUnitId(e.target.value)}
                      className="bk-surface w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm min-h-[42px] cursor-pointer"
                    >
                      {toolkit.landUnits.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {toolkit.landUnits.map((targetUnit) => {
                    const val = convertLandArea(numericArea, fromUnit.sqFtFactor, targetUnit.sqFtFactor);
                    const formatted =
                      val === 0
                        ? '0'
                        : val >= 100
                        ? Math.round(val).toLocaleString()
                        : val.toFixed(2);
                    const isSource = targetUnit.id === fromUnit.id;
                    return (
                      <div
                        key={targetUnit.id}
                        className={`rounded-xl border p-2.5 ${
                          isSource
                            ? 'bk-active-primary'
                            : 'bk-surface border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {targetUnit.shortUnit}
                        </p>
                        <p className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-white">
                          {formatted}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Tool 2: Monthly Payment & Currency Quick Estimator */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-inset p-4 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                      <Calculator className="h-4 w-4 bk-accent-text" />
                      Installment &amp; Currency Estimator ({priceCurrency})
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Plan car, bike, phone, or property payments and compare against {currency}.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      Item Price ({priceCurrency})
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={estimatePrice}
                      onChange={(e) => setEstimatePrice(e.target.value)}
                      className="bk-surface w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 font-mono-tabular text-sm min-h-[42px]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      Down Payment ({downPaymentPct}%)
                    </label>
                    <select
                      value={downPaymentPct}
                      onChange={(e) => setDownPaymentPct(Number(e.target.value))}
                      className="bk-surface w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm min-h-[42px] cursor-pointer"
                    >
                      {[0, 10, 20, 30, 50].map((pct) => (
                        <option key={pct} value={pct}>
                          {pct}% upfront
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      Split Term
                    </label>
                    <select
                      value={monthsTerm}
                      onChange={(e) => setMonthsTerm(Number(e.target.value))}
                      className="bk-surface w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm min-h-[42px] cursor-pointer"
                    >
                      {[3, 6, 12, 24, 36].map((m) => (
                        <option key={m} value={m}>
                          {m} months
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <div className="bk-surface rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Upfront Deposit</p>
                    <p className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-white">
                      {formatCurrency(downAmount, priceCurrency, priceCurrency)}
                    </p>
                  </div>
                  <div className="bk-surface rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Est. {monthsTerm} Monthly Payments
                    </p>
                    <p className="font-mono-tabular text-sm font-bold bk-primary-text">
                      {formatCurrency(monthlyInstallment, priceCurrency, priceCurrency)} / mo
                    </p>
                  </div>
                  <div className="bk-surface rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Total in {currency}
                    </p>
                    <p className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-white">
                      {formatCurrency(
                        convertCurrency(numericPrice, priceCurrency, currency),
                        currency,
                        currency
                      )}
                    </p>
                  </div>
                </div>
              </div>

              {/* Tool 3: Preferred Measurement System */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-inset p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                    <ArrowRightLeft className="h-3.5 w-3.5 bk-primary-text" />
                    Preferred Distance &amp; Plot Unit Display
                  </p>
                  <span className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                    Saved locally
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(
                    [
                      { id: 'auto', label: 'Auto by Country' },
                      { id: 'south_asia', label: 'Marla / Kanal · km' },
                      { id: 'metric', label: 'm² · km' },
                      { id: 'imperial', label: 'sq.ft / Acres · mi' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setUnitSystem(opt.id);
                        setStoredUnitSystem(opt.id);
                        showToast(`Units set to ${opt.label}`);
                      }}
                      className={`bk-control border px-2.5 py-2 text-xs font-semibold cursor-pointer min-h-[38px] ${
                        unitSystem === opt.id
                          ? 'bk-btn-primary border-transparent'
                          : 'bk-surface border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'safety' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: 'All Checks' },
                    { id: 'auto', label: 'Motors & Vehicles' },
                    { id: 'real_estate', label: 'Property & Plots' },
                    { id: 'products', label: 'Phones & Products' },
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setVerticalFilter(cat.id)}
                    className={`bk-control px-3 py-1.5 text-xs font-semibold cursor-pointer min-h-[34px] ${
                      verticalFilter === cat.id
                        ? 'bk-btn-primary'
                        : 'bk-inset border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              <div className="space-y-2.5">
                {filteredChecks.map((chk) => (
                  <div
                    key={chk.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-4 space-y-1"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                        <ShieldCheck className="h-4 w-4 bk-primary-text shrink-0" />
                        {chk.title}
                      </h3>
                      <span className="font-mono-tabular text-[11px] font-semibold bk-accent-text">
                        {chk.authority}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {chk.quickStep}
                    </p>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/20 p-4 space-y-1">
                <p className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                  <MapPin className="h-3.5 w-3.5" />
                  Safe Meetup Recommendation for {worldCountry.name}
                </p>
                <p className="text-xs text-emerald-900/80 dark:text-emerald-200/85">
                  {toolkit.safeMeetupHint}
                </p>
              </div>
            </div>
          )}

          {activeTab === 'payments' && (
            <div className="space-y-4">
              {/* Live Admin Availability Summary for Country */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  { label: 'Escrow Pay', on: escEnabled },
                  { label: 'COD Checkout', on: codEnabled },
                  { label: 'User Wallet', on: walletEnabled },
                  { label: 'Maps & Currency', on: mapsEnabled && currencySelectorEnabled },
                ].map((status) => (
                  <div
                    key={status.label}
                    className={`rounded-xl border p-2.5 text-xs ${
                      status.on
                        ? 'bk-inset border-slate-200 dark:border-slate-800'
                        : 'border-amber-200 dark:border-amber-900/50 bg-amber-50/50 dark:bg-amber-950/20'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-800 dark:text-slate-100">
                      {status.on ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                      )}
                      {status.label}
                    </span>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {status.on ? 'Active in country' : 'Paused by Admin'}
                    </p>
                  </div>
                ))}
              </div>

              {/* Local Payment Methods */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Supported Local Payment Channels in {worldCountry.name}
                </h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {toolkit.paymentRails.map((rail) => {
                    const Icon =
                      rail.kind === 'wallet'
                        ? Smartphone
                        : rail.kind === 'bank'
                        ? Landmark
                        : rail.kind === 'cod'
                        ? Banknote
                        : CreditCard;
                    return (
                      <div
                        key={rail.id}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-3 flex items-start gap-2.5"
                      >
                        <Icon className="h-4 w-4 bk-primary-text mt-0.5 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 dark:text-white">
                            {rail.label}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {rail.hint}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Couriers & Cash on Delivery */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                    <Truck className="h-4 w-4 bk-accent-text" />
                    {toolkit.codLabel}
                  </p>
                  <span className="text-[11px] font-semibold bk-primary-text">
                    {codEnabled ? 'Available' : 'Paused'}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">{toolkit.codHint}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Popular couriers: <strong className="text-slate-800 dark:text-slate-200">{toolkit.courierPartners.join(' · ')}</strong>
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-3 pb-safe flex items-center justify-between gap-3 bg-white dark:bg-slate-900">
          {onSwitchExploreCountry && activeCountry !== countryCode ? (
            <button
              type="button"
              onClick={() => {
                onSwitchExploreCountry(activeCountry);
                showToast(`Switched marketplace feed to ${worldCountry.name}`);
                onClose();
              }}
              className="bk-btn-accent px-4 py-2 text-xs font-semibold cursor-pointer min-h-[40px]"
            >
              Browse Listings in {worldCountry.name}
            </button>
          ) : (
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Bank format: {toolkit.ibanOrBankHint}
            </span>
          )}
          <button
            type="button"
            onClick={onClose}
            className="bk-control border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer min-h-[40px]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
