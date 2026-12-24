import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  AtSign,
  Globe,
  Loader2,
  Navigation,
  ShieldCheck,
  Store,
  Truck,
} from 'lucide-react';
import { countryHasIslands, getWorldCountry } from '../data/worldLocations';
import { useBikay } from '../context/BikayContext';
import { BLUEPRINT_LIMITS } from '../types/marketplace';
import { CascadingLocationSelector } from './CascadingLocationSelector';
import { ToggleSwitch } from './ToggleSwitch';

function sanitizeUsernameSlug(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 32);
}

/**
 * Registration Profile, Store & Location Setup Modal:
 * - Lets new members register their Display Name, @username, optional Seller Store (with COD),
 *   and exact State/Province -> City/Town -> Village/Locality within their local country.
 * - Full-viewport-safe scrollable layout on mobile (`100dvh`) and desktop (`max-h-[90dvh]`)
 *   with sticky header + sticky footer + Back button.
 */
export const RegistrationLocationModal: React.FC = () => {
  const {
    user,
    isSuperAdmin,
    pendingRegistrationCountry,
    runAutoLocationDetector,
    completeRegistrationLocation,
    cancelLocationRegistration,
    isUsernameReservedOrTaken,
    checkUsernameAvailabilityRemote,
    siteTheme,
    showToast,
  } = useBikay();

  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [countryCode, setCountryCode] = useState(pendingRegistrationCountry.countryCode);

  const country = useMemo(
    () => getWorldCountry(countryCode),
    [countryCode]
  );

  const brandName = siteTheme.brandName || 'Bikay';
  const defaultDisplay = user?.displayName || `${brandName} Member`;
  const [displayName, setDisplayName] = useState(defaultDisplay);
  const [username, setUsername] = useState(() =>
    sanitizeUsernameSlug(defaultDisplay.replace(/\s+/g, '_')).replace(/^_+|_+$/g, '')
  );

  const [hasStore, setHasStore] = useState(false);
  const [storeName, setStoreName] = useState('');
  const [storeTagline, setStoreTagline] = useState('');
  const [storeCodEnabled, setStoreCodEnabled] = useState(true);

  const [stateName, setStateName] = useState(
    pendingRegistrationCountry.stateName || country.states[0].name
  );
  const activeState =
    country.states.find((s) => s.name === stateName) || country.states[0];

  const [cityName, setCityName] = useState(
    pendingRegistrationCountry.cityName || activeState.cities[0].name
  );
  const activeCity =
    activeState.cities.find((c) => c.name === cityName) || activeState.cities[0];

  const [villageName, setVillageName] = useState(
    pendingRegistrationCountry.villageName || activeCity.villages[0]?.name || ''
  );
  const [islandName, setIslandName] = useState(pendingRegistrationCountry.islandName || '');

  const handleCountryChange = (nextCode: string) => {
    const c = getWorldCountry(nextCode);
    const s = c.states[0];
    const ct = s.cities[0];
    const vl = ct.villages[0]?.name || '';
    setCountryCode(c.code);
    setStateName(s.name);
    setCityName(ct.name);
    setVillageName(vl);
    setIslandName(ct.villages[0]?.isIsland ? ct.villages[0].name : '');
  };

  const handleGpsDetect = () => {
    setLocating(true);
    runAutoLocationDetector(true)
      .then((detected) => {
        const c = getWorldCountry(detected.countryCode);
        const s = c.states.find((st) => st.name === detected.stateName) || c.states[0];
        const ct = s.cities.find((ci) => ci.name === detected.cityName) || s.cities[0];
        const vl = detected.villageName || ct.villages[0]?.name || '';
        setCountryCode(c.code);
        setStateName(s.name);
        setCityName(ct.name);
        setVillageName(vl);
        setIslandName(detected.islandName || '');
        showToast(
          `Detected ${c.name} · ${s.name} · ${ct.name}${detected.islandName ? ` · ${detected.islandName}` : ''}`
        );
      })
      .finally(() => setLocating(false));
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const cleanedUsername = username.replace(/^_+|_+$/g, '');
    if (cleanedUsername && !BLUEPRINT_LIMITS.USERNAME_PATTERN.test(cleanedUsername)) {
      const msg = 'Username must be 3–32 characters using lowercase letters, numbers, or underscores.';
      setErrorMsg(msg);
      showToast(msg);
      return;
    }
    if (cleanedUsername && !isSuperAdmin) {
      const check = await checkUsernameAvailabilityRemote(cleanedUsername, user?.uid);
      if (!check.available) {
        const msg = check.reason || `Username @${cleanedUsername} is reserved or already taken.`;
        setErrorMsg(msg);
        showToast(msg);
        return;
      }
    }
    if (hasStore && storeName.trim().length < 2) {
      const msg = 'Enter your Store Name to register a Storefront.';
      setErrorMsg(msg);
      showToast(msg);
      return;
    }

    setSaving(true);
    try {
      await completeRegistrationLocation({
        countryCode: country.code,
        stateName: activeState.name,
        cityName: cityName.trim() || activeCity.name,
        villageName: villageName.trim() || activeCity.villages[0]?.name || activeCity.name,
        islandName: islandName.trim(),
        displayName: displayName.trim() || defaultDisplay,
        username: cleanedUsername,
        hasStore,
        storeName: storeName.trim(),
        storeTagline: storeTagline.trim(),
        storeCodEnabled,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not save your profile. Please retry.';
      setErrorMsg(msg);
      showToast('Could not complete profile setup. Check your details and try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Complete Account and Local Marketplace Setup"
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm sm:p-4"
    >
      <form
        onSubmit={(e) => void handleConfirm(e)}
        className="bk-surface flex h-[100dvh] sm:h-auto sm:max-h-[92dvh] w-full sm:max-w-xl flex-col overflow-hidden rounded-none border-0 sm:border border-slate-200 dark:border-slate-800"
      >
        {/* Sticky Top Header with Back Button */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-5 py-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => void cancelLocationRegistration()}
              aria-label="Go back to previous page"
              className="bk-control flex h-10 w-10 items-center justify-center border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <p className="text-[11px] font-semibold bk-primary-text">
                {country.name} Local Marketplace Setup
              </p>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Complete Your {brandName} Profile
              </h2>
            </div>
          </div>
          <div className="bk-icon-tile flex h-9 w-9 items-center justify-center bk-primary-text shrink-0">
            <ShieldCheck className="h-5 w-5" />
          </div>
        </div>

        {/* Scrollable Form Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {errorMsg && (
            <div
              role="alert"
              className="bk-control border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:text-red-300"
            >
              {errorMsg}
            </div>
          )}

          {/* Quick 1-2-3 Onboarding Checklist */}
          <div className="bk-control grid grid-cols-3 gap-2 border border-slate-200 dark:border-slate-800 bk-inset p-2.5 text-center text-[11px] font-semibold text-slate-700 dark:text-slate-200">
            <div className="bk-control bk-surface py-1.5 px-2 shadow-xs">
              1. Name &amp; @Handle
            </div>
            <div className="bk-control bk-surface py-1.5 px-2 shadow-xs">
              2. City &amp; Area
            </div>
            <div className="bk-control bk-surface py-1.5 px-2 shadow-xs">
              3. Optional Store
            </div>
          </div>

          {/* Detected Local Country Bar */}
          <div className="bk-control border border-slate-200 dark:border-slate-700 bk-inset p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="bk-icon-tile flex h-9 w-9 items-center justify-center bk-accent-text shrink-0">
                <Globe className="h-4 w-4" />
              </div>
              <div>
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Detected Country &amp; Currency
                </p>
                <p className="font-display text-base font-bold text-slate-900 dark:text-white">
                  {country.name} ({country.code}) · {country.currency}
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={locating}
              onClick={handleGpsDetect}
              className="bk-control inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 bk-surface px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0 min-h-[40px]"
            >
              <Navigation className="h-3.5 w-3.5 bk-accent-text" />
              {locating ? 'Detecting...' : 'Auto-Detect GPS'}
            </button>
          </div>

          {/* Identity: Name & @username */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                1. Full / Display Name *
              </label>
              <input
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.DISPLAY_NAME_MAX}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your name or shop name"
                className="bk-control mt-1.5 w-full border border-slate-300 dark:border-slate-700 bg-transparent px-3.5 py-2.5 text-sm min-h-[44px]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Username Handle
              </label>
              <div className="relative mt-1.5">
                <AtSign className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  maxLength={32}
                  value={username}
                  onChange={(e) => setUsername(sanitizeUsernameSlug(e.target.value))}
                  placeholder="your_handle"
                  className="bk-control w-full border border-slate-300 dark:border-slate-700 bg-transparent pl-9 pr-3 py-2.5 font-mono-tabular text-sm min-h-[44px]"
                />
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  @{username.replace(/^_+|_+$/g, '') || 'your_handle'}
                </span>
                {(() => {
                  const candidate = username.replace(/^_+|_+$/g, '');
                  if (!candidate) return null;
                  if (candidate.length < 3) {
                    return (
                      <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                        · Min 3 chars
                      </span>
                    );
                  }
                  const status = isUsernameReservedOrTaken(candidate, user?.uid);
                  if (status.blocked && !isSuperAdmin) {
                    return (
                      <span className="text-[11px] font-semibold text-red-600 dark:text-red-400">
                        · {status.reason || 'Reserved / unavailable'}
                      </span>
                    );
                  }
                  return (
                    <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      · Available
                    </span>
                  );
                })()}
                {displayName.trim() && (
                  <button
                    type="button"
                    onClick={() =>
                      setUsername(
                        sanitizeUsernameSlug(
                          `${displayName.trim()}_${country.code.toLowerCase()}`
                        ).replace(/^_+|_+$/g, '')
                      )
                    }
                    className="bk-control bk-primary-text border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-[10px] font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Auto-fill handle
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Exact Country -> Province -> City/Village -> Nearest Area -> Island */}
          <CascadingLocationSelector
            mode="form"
            countryCode={country.code}
            onChangeCountry={handleCountryChange}
            stateName={stateName}
            cityName={cityName}
            villageName={villageName}
            onChangeState={(s) => setStateName(s)}
            onChangeCity={(c) => setCityName(c)}
            onChangeVillage={(v) => setVillageName(v)}
            onPickQuickMatch={(match) => {
              const targetCountry = getWorldCountry(match.countryCode);
              setCountryCode(targetCountry.code);
              const targetState =
                targetCountry.states.find((s) => s.name === match.stateName) ||
                targetCountry.states[0];
              setStateName(targetState.name);
              setCityName(
                match.cityName !== 'ALL' ? match.cityName : targetState.cities[0]?.name || ''
              );
              setVillageName(
                match.villageName !== 'ALL'
                  ? match.villageName
                  : targetState.cities[0]?.villages[0]?.name || ''
              );
              setIslandName(match.islandName || '');
            }}
            showIslandField={countryHasIslands(countryCode)}
            islandName={islandName}
            onChangeIsland={setIslandName}
          />

          {/* Optional Seller Store Registration (for COD Products) */}
          <div className="bk-control border border-slate-200 dark:border-slate-800 bk-inset p-4 space-y-3">
            <ToggleSwitch
              checked={hasStore}
              onChange={() => setHasStore((v) => !v)}
              label="Register a Seller Store (Cash on Delivery)"
              description="Sell shop inventory with Cash on Delivery separately from personal used/new ads"
              icon={<Store className="h-4 w-4 bk-accent-text" />}
            />

            {hasStore && (
              <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Store Name
                  </label>
                  <input
                    type="text"
                    required={hasStore}
                    maxLength={BLUEPRINT_LIMITS.STORE_NAME_MAX}
                    value={storeName}
                    onChange={(e) => setStoreName(e.target.value)}
                    placeholder={`e.g. ${activeCity.name} Gadget Hub`}
                    className="bk-control mt-1.5 w-full border border-slate-300 dark:border-slate-700 bk-surface px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Store Tagline (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.STORE_TAGLINE_MAX}
                    value={storeTagline}
                    onChange={(e) => setStoreTagline(e.target.value)}
                    placeholder="Same-day dispatch · Authentic goods with warranty"
                    className="bk-control mt-1.5 w-full border border-slate-300 dark:border-slate-700 bk-surface px-3.5 py-2 text-sm"
                  />
                </div>
                <ToggleSwitch
                  checked={storeCodEnabled}
                  onChange={() => setStoreCodEnabled((v) => !v)}
                  label="Enable Cash on Delivery (COD)"
                  description="Allow local buyers to pay cash at doorstep delivery"
                  icon={<Truck className="h-4 w-4 bk-primary-text" />}
                />
              </div>
            )}
          </div>
        </div>

        {/* Sticky Bottom Footer (Always Visible on Mobile & Desktop) */}
        <div className="flex shrink-0 items-center gap-3 border-t border-slate-200 dark:border-slate-800 px-5 py-4 pb-safe">
          <button
            type="button"
            disabled={saving}
            onClick={() => void cancelLocationRegistration()}
            className="bk-control inline-flex items-center justify-center gap-1.5 border border-slate-300 dark:border-slate-700 px-4 py-3 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
          <button
            type="submit"
            disabled={saving}
            className="bk-btn-primary flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 text-sm font-semibold disabled:opacity-60 cursor-pointer"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {saving ? 'Creating Profile...' : `Join ${country.name} Marketplace`}
          </button>
        </div>
      </form>
    </div>
  );
};
