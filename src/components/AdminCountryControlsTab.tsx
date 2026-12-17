import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Globe,
  Layers,
  Loader2,
  MapPin,
  Plus,
  Power,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Trash2,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  ALL_WORLD_COUNTRIES,
  getCountriesByRegionGroup,
  getCountryGeoStats,
  getWorldCountry,
  type WorldRegionGroup,
} from '../data/worldLocations';
import {
  COUNTRY_PRESET_SUMMARIES,
  getCountryMarketToolkit,
  getTopBrandsForCountryVertical,
} from '../data/countryMarketPresets';
import { useBikay, type CountryFeaturePreset } from '../context/BikayContext';
import {
  FEATURE_CATALOG,
  type FeatureCatalogCategory,
  type FeatureKey,
  type GeoScopeType,
} from '../types/marketplace';
import { ToggleSwitch } from './ToggleSwitch';

const CATEGORIES: ('ALL' | FeatureCatalogCategory)[] = [
  'ALL',
  'Commerce & Verticals',
  'Payments & Wallet',
  'Ads & Media',
  'Trust, Security & Privacy',
  'Support, UI & Tools',
];

type SwitchboardTargetMode = 'market' | 'user';

/**
 * Super Admin & Admin Master ON/OFF Control Matrix:
 * Turn every marketplace feature, function, tool, option, and setting (29 controls) ON or OFF
 * globally, by Country / Region / State / City / Village / Island, OR individually for ANY user.
 */
export const AdminCountryControlsTab: React.FC = () => {
  const {
    homeCountry,
    featureToggleRules,
    setCountryFeatureToggle,
    applyCountryPreset,
    applyCountryPresetToMany,
    isFeatureEnabledForUser,
    setUserFeatureToggle,
    resetUserFeatureToggles,
    applyUserPreset,
    adminAllListings,
    adminAllUsers,
    isAdmin,
    isSuperAdmin,
    showToast,
  } = useBikay();

  const [targetMode, setTargetMode] = useState<SwitchboardTargetMode>(
    isSuperAdmin ? 'market' : 'user'
  );
  const [selectedCountry, setSelectedCountry] = useState<string>(homeCountry.code);
  const [countryRegionFilter, setCountryRegionFilter] = useState<'ALL' | WorldRegionGroup>('ALL');
  const [countrySearch, setCountrySearch] = useState('');
  const [selectedUserId, setSelectedUserId] = useState<string>(adminAllUsers[0]?.uid || '');
  const [memberSearch, setMemberSearch] = useState('');
  const [featureSearch, setFeatureSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | FeatureCatalogCategory>('ALL');
  const [switchStatusFilter, setSwitchStatusFilter] = useState<'all' | 'only_off' | 'overridden'>('all');
  const [showBulkApply, setShowBulkApply] = useState(false);
  const [bulkSelectedCountries, setBulkSelectedCountries] = useState<string[]>([homeCountry.code]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [presetBusy, setPresetBusy] = useState<string | null>(null);
  const [copySourceCountry, setCopySourceCountry] = useState<string>('GLOBAL');
  const [copying, setCopying] = useState(false);

  // Granular Sub-Geo Override state (Region / State / City / Village / Island / User)
  const [showGranularBuilder, setShowGranularBuilder] = useState(false);
  const [geoFeatureKey, setGeoFeatureKey] = useState<FeatureKey>('classified_ads_posting');
  const [geoScopeType, setGeoScopeType] = useState<GeoScopeType>(isSuperAdmin ? 'state' : 'user');
  const [geoCountryCode, setGeoCountryCode] = useState<string>(homeCountry.code);
  const [geoScopeValue, setGeoScopeValue] = useState<string>('');
  const [geoEnabled, setGeoEnabled] = useState<boolean>(false);
  const [geoNote, setGeoNote] = useState<string>('');
  const [geoRuleSearch, setGeoRuleSearch] = useState<string>('');
  const [savingGeoRule, setSavingGeoRule] = useState(false);

  const selectedCountryObj = useMemo(
    () => (selectedCountry === 'GLOBAL' ? null : getWorldCountry(selectedCountry)),
    [selectedCountry]
  );

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return adminAllUsers;
    return adminAllUsers.filter((u) =>
      `${u.displayName} ${u.username || ''} ${u.uid} ${u.countryCode} ${u.city || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [adminAllUsers, memberSearch]);

  const activeTargetUser = useMemo(
    () =>
      adminAllUsers.find((u) => u.uid === selectedUserId) ||
      filteredMembers[0] ||
      adminAllUsers[0] ||
      null,
    [adminAllUsers, filteredMembers, selectedUserId]
  );

  // Countries with active listings, users, or existing toggle rules appear in quick chips
  const quickCountries = useMemo(() => {
    const scoreMap = new Map<string, number>();
    adminAllListings.forEach((l) => {
      if (l.countryCode) scoreMap.set(l.countryCode, (scoreMap.get(l.countryCode) || 0) + 2);
    });
    adminAllUsers.forEach((u) => {
      if (u.countryCode) scoreMap.set(u.countryCode, (scoreMap.get(u.countryCode) || 0) + 2);
    });
    featureToggleRules.forEach((r) => {
      if (r.countryCode && r.countryCode !== 'GLOBAL') {
        scoreMap.set(r.countryCode, (scoreMap.get(r.countryCode) || 0) + 3);
      }
    });
    scoreMap.set(homeCountry.code, (scoreMap.get(homeCountry.code) || 0) + 10);
    ['US', 'GB', 'AE', 'IN', 'PK', 'AU', 'DE'].forEach((c) => {
      if (!scoreMap.has(c)) scoreMap.set(c, 1);
    });
    return Array.from(scoreMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([code]) => getWorldCountry(code));
  }, [adminAllListings, adminAllUsers, featureToggleRules, homeCountry.code]);

  const filteredCountriesList = useMemo(() => {
    const regionBase = getCountriesByRegionGroup(countryRegionFilter);
    const q = countrySearch.trim().toLowerCase();
    if (!q) return regionBase;
    return regionBase.filter((c) =>
      `${c.name} ${c.code} ${c.currency}`.toLowerCase().includes(q)
    );
  }, [countryRegionFilter, countrySearch]);

  // Resolve effective ON/OFF state either for the selected country/GLOBAL OR for the selected user
  const switchboardFeatureStates = useMemo(() => {
    if (targetMode === 'user') {
      return FEATURE_CATALOG.map((feat) => {
        const uid = activeTargetUser?.uid || '';
        const userRule = uid
          ? featureToggleRules.find(
              (r) =>
                r.featureKey === feat.key &&
                r.scopeType === 'user' &&
                r.scopeValue.trim() === uid
            )
          : undefined;
        const effectiveEnabled = activeTargetUser
          ? isFeatureEnabledForUser(feat.key, activeTargetUser)
          : true;
        const source: 'user' | 'country' | 'global' | 'default' = userRule
          ? 'user'
          : activeTargetUser
          ? 'country'
          : 'default';

        return {
          ...feat,
          effectiveEnabled,
          source,
          activeRuleId: userRule?.id,
          note: userRule?.note || '',
        };
      });
    }

    const cc = selectedCountry.toUpperCase();
    return FEATURE_CATALOG.map((feat) => {
      const countryRule = featureToggleRules.find(
        (r) =>
          r.featureKey === feat.key &&
          r.scopeType === 'country' &&
          (r.countryCode.toUpperCase() === cc || r.scopeValue.toUpperCase() === cc)
      );
      const globalRule = featureToggleRules.find(
        (r) => r.featureKey === feat.key && r.scopeType === 'global'
      );

      let effectiveEnabled = true;
      let source: 'user' | 'country' | 'global' | 'default' = 'default';
      if (cc === 'GLOBAL') {
        if (globalRule) {
          effectiveEnabled = globalRule.enabled;
          source = 'global';
        }
      } else if (countryRule) {
        effectiveEnabled = countryRule.enabled;
        source = 'country';
      } else if (globalRule) {
        effectiveEnabled = globalRule.enabled;
        source = 'global';
      }

      const activeRuleId = cc === 'GLOBAL' ? globalRule?.id : countryRule?.id;
      return {
        ...feat,
        effectiveEnabled,
        source,
        activeRuleId,
        note: (cc === 'GLOBAL' ? globalRule?.note : countryRule?.note) || '',
      };
    });
  }, [targetMode, activeTargetUser, selectedCountry, featureToggleRules, isFeatureEnabledForUser]);

  const enabledCount = useMemo(
    () => switchboardFeatureStates.filter((f) => f.effectiveEnabled).length,
    [switchboardFeatureStates]
  );

  const overrideCount = useMemo(
    () =>
      switchboardFeatureStates.filter((f) =>
        targetMode === 'user' ? f.source === 'user' : f.source !== 'default'
      ).length,
    [switchboardFeatureStates, targetMode]
  );

  const visibleFeatures = useMemo(() => {
    const q = featureSearch.trim().toLowerCase();
    return switchboardFeatureStates.filter((f) => {
      if (categoryFilter !== 'ALL' && f.category !== categoryFilter) return false;
      if (switchStatusFilter === 'only_off' && f.effectiveEnabled) return false;
      if (
        switchStatusFilter === 'overridden' &&
        (targetMode === 'user' ? f.source !== 'user' : f.source === 'default')
      ) {
        return false;
      }
      if (!q) return true;
      return `${f.label} ${f.description} ${f.category} ${f.controlKind} ${f.key}`
        .toLowerCase()
        .includes(q);
    });
  }, [switchboardFeatureStates, categoryFilter, switchStatusFilter, targetMode, featureSearch]);

  const marketReadiness = useMemo(() => {
    const cc = selectedCountry.toUpperCase();
    const usersCount =
      cc === 'GLOBAL'
        ? adminAllUsers.length
        : adminAllUsers.filter((u) => u.countryCode === cc).length;
    const listingsCount =
      cc === 'GLOBAL'
        ? adminAllListings.length
        : adminAllListings.filter((l) => l.countryCode === cc).length;
    const toolkit = getCountryMarketToolkit(cc === 'GLOBAL' ? 'US' : cc);
    const geoStats = getCountryGeoStats(cc === 'GLOBAL' ? 'US' : cc);
    const configuredBrands =
      getTopBrandsForCountryVertical(cc === 'GLOBAL' ? 'US' : cc, 'auto').length +
      getTopBrandsForCountryVertical(cc === 'GLOBAL' ? 'US' : cc, 'products').length;
    const stateMap = new Map(switchboardFeatureStates.map((s) => [s.key, s.effectiveEnabled]));
    return {
      usersCount,
      listingsCount,
      toolkit,
      geoStats,
      configuredBrands,
      previewCapabilities: [
        { label: 'Post Ads', on: stateMap.get('classified_ads_posting') ?? true },
        { label: 'COD Stores', on: stateMap.get('storefront_cod') ?? true },
        { label: 'Wallet', on: stateMap.get('wallet_payments') ?? true },
        { label: 'Escrow', on: stateMap.get('escrow_payments') ?? true },
        { label: 'Motors', on: stateMap.get('auto_vehicles_hub') ?? true },
        { label: 'Property', on: stateMap.get('real_estate_hub') ?? true },
        { label: 'Maps & GPS', on: stateMap.get('google_maps_view') ?? true },
        { label: 'AI Search', on: stateMap.get('ai_search_verify') ?? true },
      ],
    };
  }, [selectedCountry, adminAllUsers, adminAllListings, switchboardFeatureStates]);

  // Summarize every country that currently has explicit rules
  const countryOverrideSummary = useMemo(() => {
    const map = new Map<string, { on: number; off: number }>();
    featureToggleRules.forEach((r) => {
      if (r.scopeType !== 'country' && r.scopeType !== 'global') return;
      const code = r.scopeType === 'global' ? 'GLOBAL' : r.countryCode.toUpperCase();
      const cur = map.get(code) || { on: 0, off: 0 };
      if (r.enabled) cur.on += 1;
      else cur.off += 1;
      map.set(code, cur);
    });
    return Array.from(map.entries())
      .map(([code, counts]) => ({
        code,
        name: code === 'GLOBAL' ? 'Global Default' : getWorldCountry(code).name,
        ...counts,
      }))
      .sort((a, b) => b.off - a.off || b.on - a.on);
  }, [featureToggleRules]);

  // Summarize every user that currently has explicit per-user overrides
  const userOverrideSummary = useMemo(() => {
    const map = new Map<string, { on: number; off: number }>();
    featureToggleRules.forEach((r) => {
      if (r.scopeType !== 'user') return;
      const uid = r.scopeValue.trim();
      if (!uid) return;
      const cur = map.get(uid) || { on: 0, off: 0 };
      if (r.enabled) cur.on += 1;
      else cur.off += 1;
      map.set(uid, cur);
    });
    return Array.from(map.entries())
      .map(([uid, counts]) => {
        const u = adminAllUsers.find((m) => m.uid === uid);
        return {
          uid,
          displayName: u?.displayName || uid.slice(0, 12),
          countryCode: u?.countryCode || 'GLOBAL',
          ...counts,
        };
      })
      .sort((a, b) => b.off - a.off || b.on - a.on);
  }, [featureToggleRules, adminAllUsers]);

  const handleToggleSingle = async (featureKey: FeatureKey, nextEnabled: boolean) => {
    setBusyKey(featureKey);
    try {
      if (targetMode === 'user') {
        if (!activeTargetUser) {
          showToast('Select a member first.');
          return;
        }
        await setUserFeatureToggle(activeTargetUser.uid, featureKey, nextEnabled, {
          targetUser: activeTargetUser,
        });
      } else {
        await setCountryFeatureToggle(selectedCountry, featureKey, nextEnabled);
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleCountryPresetAction = async (preset: CountryFeaturePreset) => {
    setPresetBusy(preset);
    try {
      await applyCountryPreset(selectedCountry, preset);
    } finally {
      setPresetBusy(null);
    }
  };

  const handleUserPresetAction = async (
    preset: 'enable_all' | 'disable_all' | 'safe_restricted' | 'reset'
  ) => {
    if (!activeTargetUser) return;
    setPresetBusy(preset);
    try {
      if (preset === 'reset') {
        await resetUserFeatureToggles(activeTargetUser.uid);
      } else {
        await applyUserPreset(activeTargetUser.uid, preset, activeTargetUser);
      }
    } finally {
      setPresetBusy(null);
    }
  };

  const handleResetCountryOverrides = async () => {
    if (!isSuperAdmin) return;
    const cc = selectedCountry.toUpperCase();
    const targets = featureToggleRules.filter((r) =>
      cc === 'GLOBAL'
        ? r.scopeType === 'global'
        : r.scopeType === 'country' &&
          (r.countryCode.toUpperCase() === cc || r.scopeValue.toUpperCase() === cc)
    );
    if (targets.length === 0) {
      showToast(`No custom overrides stored for ${cc}`);
      return;
    }
    setPresetBusy('reset');
    try {
      const batch = writeBatch(db);
      targets.forEach((r) => batch.delete(doc(db, 'featureToggles', r.id)));
      await batch.commit();
      showToast(`Cleared ${targets.length} override(s) for ${cc} (all defaults ON)`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'featureToggles');
    } finally {
      setPresetBusy(null);
    }
  };

  const handleCopyFromCountry = async () => {
    if (!isSuperAdmin) return;
    const src = copySourceCountry.toUpperCase();
    const dst = selectedCountry.toUpperCase();
    if (src === dst) {
      showToast('Select a different source country to copy settings from');
      return;
    }
    setCopying(true);
    try {
      const scopeType = dst === 'GLOBAL' ? 'global' : 'country';
      const batch = writeBatch(db);
      FEATURE_CATALOG.forEach((feat) => {
        const srcRule = featureToggleRules.find((r) =>
          src === 'GLOBAL'
            ? r.featureKey === feat.key && r.scopeType === 'global'
            : r.featureKey === feat.key &&
              r.scopeType === 'country' &&
              r.countryCode.toUpperCase() === src
        );
        const enabledVal = srcRule ? srcRule.enabled : true;
        const ruleId = `country_${dst}_${feat.key}`;
        batch.set(doc(db, 'featureToggles', ruleId), {
          id: ruleId,
          featureKey: feat.key,
          scopeType,
          scopeValue: dst,
          countryCode: dst,
          enabled: enabledVal,
          note: `Copied from ${src} to ${dst}`,
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
      showToast(`Copied ${FEATURE_CATALOG.length} feature settings from ${src} to ${dst}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'featureToggles');
    } finally {
      setCopying(false);
    }
  };

  const geoSelectedCountryObj = useMemo(() => getWorldCountry(geoCountryCode), [geoCountryCode]);

  const granularRules = useMemo(() => {
    const q = geoRuleSearch.trim().toLowerCase();
    return featureToggleRules.filter((r) => {
      const matchesQuery =
        !q ||
        `${r.featureKey} ${r.scopeType} ${r.scopeValue} ${r.countryCode} ${r.note || ''}`
          .toLowerCase()
          .includes(q);
      return matchesQuery;
    });
  }, [featureToggleRules, geoRuleSearch]);

  const handleCreateGeoFeatureRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin && !(isAdmin && geoScopeType === 'user')) {
      showToast('Only Super Admins can add country or area exceptions.');
      return;
    }
    const resolvedCountry =
      geoScopeType === 'global' || geoScopeType === 'region_area'
        ? 'GLOBAL'
        : geoScopeType === 'user' && !/^[A-Z]{2}$/.test(geoCountryCode)
        ? 'GLOBAL'
        : geoCountryCode;

    const resolvedScopeValue =
      geoScopeType === 'global'
        ? 'GLOBAL'
        : geoScopeType === 'country'
        ? geoCountryCode
        : geoScopeValue.trim().slice(0, 128);

    if (!resolvedScopeValue) {
      showToast('Specify a target state, city, village, island, region, or user');
      return;
    }

    const ruleId =
      geoScopeType === 'user'
        ? `user_${resolvedScopeValue}_${geoFeatureKey}`
        : `ftr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const payload: Record<string, unknown> = {
      id: ruleId,
      featureKey: geoFeatureKey,
      scopeType: geoScopeType,
      scopeValue: resolvedScopeValue,
      countryCode: resolvedCountry,
      enabled: geoEnabled,
      updatedAt: serverTimestamp(),
    };
    if (geoNote.trim()) payload.note = geoNote.trim().slice(0, 200);

    setSavingGeoRule(true);
    try {
      await setDoc(doc(db, 'featureToggles', ruleId), payload);
      setGeoNote('');
      showToast(
        `${geoEnabled ? 'Enabled' : 'Disabled'} ${geoFeatureKey.replace(/_/g, ' ')} for ${geoScopeType}: ${resolvedScopeValue}`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `featureToggles/${ruleId}`);
    } finally {
      setSavingGeoRule(false);
    }
  };

  const handleToggleRuleEnabled = async (
    ruleId: string,
    scopeType: GeoScopeType,
    currentEnabled: boolean
  ) => {
    if (!isSuperAdmin && !(isAdmin && scopeType === 'user')) {
      showToast('Only Super Admins can modify geographic rules.');
      return;
    }
    setBusyKey(`rule_${ruleId}`);
    try {
      await updateDoc(doc(db, 'featureToggles', ruleId), {
        enabled: !currentEnabled,
        updatedAt: serverTimestamp(),
      });
      showToast(`Rule ${!currentEnabled ? 'enabled' : 'disabled'}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `featureToggles/${ruleId}`);
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteRule = async (ruleId: string, scopeType: GeoScopeType) => {
    if (!isSuperAdmin && !(isAdmin && scopeType === 'user')) {
      showToast('Only Super Admins can delete geographic rules.');
      return;
    }
    setBusyKey(`del_${ruleId}`);
    try {
      await deleteDoc(doc(db, 'featureToggles', ruleId));
      showToast('Rule removed');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `featureToggles/${ruleId}`);
    } finally {
      setBusyKey(null);
    }
  };

  const activeTargetLabel =
    targetMode === 'user'
      ? activeTargetUser?.displayName || 'Select User'
      : selectedCountry === 'GLOBAL'
      ? 'GLOBAL'
      : selectedCountry;

  return (
    <section className="space-y-6">
      {/* Top Master Switchboard Selector & Metrics */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <h2 className="inline-flex items-center gap-2 font-display text-lg font-bold text-slate-900 dark:text-white">
              <Globe className="h-5 w-5 bk-accent-text" />
              Global, Country &amp; Per-User Master Switchboard ({FEATURE_CATALOG.length} Controls)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Turn every feature, Wallet function (Deposit, Withdraw, P2P, Gifts &amp; Rewards), security tool, ad slot, and UI setting ON or OFF globally, by country/area, or individually for any member.
            </p>
            {/* Target Mode Switch: Country/Global vs Specific Member */}
            <div className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-1">
              <button
                type="button"
                onClick={() => setTargetMode('market')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors min-h-[36px] ${
                  targetMode === 'market'
                    ? 'bk-active-primary'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                <Globe className="h-3.5 w-3.5" />
                Country &amp; Global Markets
              </button>
              <button
                type="button"
                onClick={() => setTargetMode('user')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors min-h-[36px] ${
                  targetMode === 'user'
                    ? 'bk-active-primary'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                Specific Member ({adminAllUsers.length})
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bk-inset px-4 py-2 text-right">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate max-w-[140px]">
                Active for {activeTargetLabel}
              </p>
              <p className="font-mono-tabular text-lg font-bold bk-primary-text">
                {enabledCount} / {FEATURE_CATALOG.length} ON
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bk-inset px-4 py-2 text-right">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {targetMode === 'user' ? 'User Overrides' : 'Custom Overrides'}
              </p>
              <p className="font-mono-tabular text-lg font-bold text-slate-900 dark:text-white">
                {overrideCount}
              </p>
            </div>
          </div>
        </div>

        {targetMode === 'market' ? (
          <>
            {!isSuperAdmin && (
              <div className="flex items-center gap-2 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                <span>
                  Country &amp; Global switches are view-only for moderators. Switch to{' '}
                  <strong>Specific Member</strong> mode above to turn any of the {FEATURE_CATALOG.length} controls ON or OFF for individual users.
                </span>
              </div>
            )}

            {/* World Region Filter Strip */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {(
                ['ALL', 'South Asia', 'Middle East', 'Asia-Pacific', 'Europe', 'Americas', 'Africa'] as const
              ).map((reg) => {
                const active = countryRegionFilter === reg;
                return (
                  <button
                    key={reg}
                    type="button"
                    onClick={() => setCountryRegionFilter(reg)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'bk-active-primary'
                        : 'border border-slate-200 dark:border-slate-700 bk-inset text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {reg === 'ALL' ? `All Regions (${ALL_WORLD_COUNTRIES.length})` : reg}
                  </button>
                );
              })}
            </div>

            {/* Quick Market Chips + Searchable Country Picker */}
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
              <div className="lg:col-span-4 space-y-1.5">
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Filter {countryRegionFilter === 'ALL' ? 'World' : countryRegionFilter} Countries ({filteredCountriesList.length})
                </label>
                <div className="flex items-center rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 min-h-[44px]">
                  <Search className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  <input
                    type="search"
                    value={countrySearch}
                    onChange={(e) => setCountrySearch(e.target.value)}
                    placeholder="Search country name, code, currency..."
                    className="w-full bg-transparent px-2 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none"
                  />
                </div>
              </div>

              <div className="lg:col-span-5 space-y-1.5">
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Target Country or Global Default
                </label>
                <select
                  value={selectedCountry}
                  onChange={(e) => setSelectedCountry(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white cursor-pointer min-h-[44px]"
                >
                  <option value="GLOBAL">GLOBAL — Platform Baseline (All Countries Fallback)</option>
                  {filteredCountriesList.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name} ({c.code}) · {c.currency}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-3 space-y-1.5">
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Copy From Another Country
                </label>
                <div className="flex items-center gap-1.5">
                  <select
                    value={copySourceCountry}
                    onChange={(e) => setCopySourceCountry(e.target.value)}
                    className="flex-1 min-w-0 rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-2.5 py-2 text-xs text-slate-800 dark:text-slate-100 cursor-pointer min-h-[44px]"
                  >
                    <option value="GLOBAL">GLOBAL</option>
                    {ALL_WORLD_COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.name} ({c.code})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={copying || !isSuperAdmin}
                    onClick={() => void handleCopyFromCountry()}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 min-h-[44px] cursor-pointer disabled:opacity-50"
                  >
                    {copying ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Copy className="h-3.5 w-3.5" />}
                    Apply
                  </button>
                </div>
              </div>
            </div>

            {/* Quick Country Switcher Chips */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setSelectedCountry('GLOBAL')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  selectedCountry === 'GLOBAL'
                    ? 'bk-active-primary'
                    : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Globe className="h-3.5 w-3.5" />
                GLOBAL
              </button>
              {quickCountries.map((c) => {
                const active = selectedCountry === c.code;
                const summary = countryOverrideSummary.find((s) => s.code === c.code);
                return (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => setSelectedCountry(c.code)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'bk-active-primary font-semibold'
                        : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="font-mono-tabular">{c.code}</span>
                    <span>{c.name}</span>
                    {summary && summary.off > 0 && (
                      <span
                        className={`font-mono-tabular text-[10px] font-bold ${
                          active ? 'text-amber-200' : 'bk-accent-text'
                        }`}
                      >
                        ({summary.off} off)
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Market Readiness & What Users See Right Now */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    {selectedCountry === 'GLOBAL'
                      ? 'Global Baseline Preview'
                      : `${selectedCountryObj?.name} (${selectedCountry}) Market Overview`}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Currency: <strong className="font-mono-tabular">{marketReadiness.toolkit.defaultCurrency}</strong>
                    {' · '}Units: <strong>{marketReadiness.toolkit.landUnits[0]?.shortUnit || 'sq.ft'} / {marketReadiness.toolkit.distanceUnit}</strong>
                    {' · '}Payments: <strong>{marketReadiness.toolkit.paymentRails.map((r) => r.label.split('(')[0].trim()).slice(0, 3).join(', ')}</strong>
                  </p>
                  {selectedCountry !== 'GLOBAL' && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {marketReadiness.geoStats.regionGroup} ·{' '}
                      <strong>{marketReadiness.geoStats.statesCount}</strong> States/Provinces ·{' '}
                      <strong>{marketReadiness.geoStats.citiesCount}</strong> Cities ·{' '}
                      <strong>{marketReadiness.geoStats.villagesCount}</strong> Areas/Villages ·{' '}
                      <strong>{marketReadiness.geoStats.islandsCount}</strong> Islands · Lang:{' '}
                      <strong className="uppercase">{selectedCountryObj?.defaultLanguage || 'en'}</strong>
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-3 font-mono-tabular text-xs">
                  <span className="text-slate-700 dark:text-slate-200">
                    <strong>{marketReadiness.usersCount}</strong> members
                  </span>
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-700 dark:text-slate-200">
                    <strong>{marketReadiness.listingsCount}</strong> listings
                  </span>
                  <span className="text-slate-400">·</span>
                  <span className="bk-primary-text font-semibold">
                    {marketReadiness.configuredBrands} top brands
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-8">
                {marketReadiness.previewCapabilities.map((cap) => (
                  <div
                    key={cap.label}
                    className="bk-surface flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 text-[11px]"
                  >
                    <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                      {cap.label}
                    </span>
                    <span
                      className={`font-bold shrink-0 ${
                        cap.on
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {cap.on ? 'ON' : 'OFF'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* 1-Click Plain-English Country Preset Profiles + Multi-Country Bulk Apply */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  <strong className="text-slate-900 dark:text-white">
                    {selectedCountry === 'GLOBAL'
                      ? 'Global Default Baseline'
                      : `${selectedCountryObj?.name} (${selectedCountry})`}
                  </strong>{' '}
                  — 1-click operational presets (hover or read summary):
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={!isSuperAdmin}
                    onClick={() => setShowBulkApply((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                      showBulkApply
                        ? 'bk-active-primary'
                        : 'border-slate-300 dark:border-slate-700 bk-surface text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <Layers className="h-3.5 w-3.5" />
                    {showBulkApply ? 'Hide Multi-Country Bulk' : 'Multi-Country Bulk Apply'}
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(presetBusy) || !isSuperAdmin}
                    onClick={() => void handleResetCountryOverrides()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset Overrides
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {COUNTRY_PRESET_SUMMARIES.map((preset) => {
                  const isBusy = presetBusy === preset.id;
                  const isPrimary = preset.id === 'all_on';
                  const isWarn = preset.id === 'maintenance_readonly';
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      disabled={Boolean(presetBusy) || !isSuperAdmin}
                      onClick={() => void handleCountryPresetAction(preset.id)}
                      className={`flex flex-col justify-between gap-1.5 rounded-xl border p-3 text-left transition-colors cursor-pointer disabled:opacity-50 ${
                        isPrimary
                          ? 'bk-btn-primary border-transparent'
                          : isWarn
                          ? 'border-amber-300 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 hover:bg-amber-100/70'
                          : 'bk-surface border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-slate-400'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 w-full">
                        <span className="text-xs font-bold">{preset.title}</span>
                        {isBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                        ) : (
                          <Power className="h-3.5 w-3.5 shrink-0 opacity-80" />
                        )}
                      </div>
                      <p
                        className={`text-[11px] leading-snug ${
                          isPrimary
                            ? 'text-white/90'
                            : isWarn
                            ? 'text-amber-800 dark:text-amber-300'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {preset.shortDesc}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Multi-Country Bulk Apply Drawer */}
              {showBulkApply && isSuperAdmin && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bk-surface p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-slate-900 dark:text-white">
                      Select Countries for Bulk Preset ({bulkSelectedCountries.length} selected)
                    </p>
                    <div className="flex items-center gap-2 text-[11px]">
                      <button
                        type="button"
                        onClick={() =>
                          setBulkSelectedCountries(quickCountries.map((c) => c.code))
                        }
                        className="font-semibold bk-primary-text hover:underline cursor-pointer"
                      >
                        Select Top {quickCountries.length}
                      </button>
                      <span className="text-slate-400">·</span>
                      <button
                        type="button"
                        onClick={() => setBulkSelectedCountries([])}
                        className="font-medium text-slate-500 hover:underline cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {filteredCountriesList.slice(0, 36).map((c) => {
                      const checked = bulkSelectedCountries.includes(c.code);
                      return (
                        <button
                          key={c.code}
                          type="button"
                          onClick={() =>
                            setBulkSelectedCountries((prev) =>
                              prev.includes(c.code)
                                ? prev.filter((x) => x !== c.code)
                                : [...prev, c.code]
                            )
                          }
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                            checked
                              ? 'bk-btn-primary border-transparent'
                              : 'bk-inset border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {c.code} · {c.name}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {COUNTRY_PRESET_SUMMARIES.map((preset) => (
                      <button
                        key={`bulk-${preset.id}`}
                        type="button"
                        disabled={bulkBusy || bulkSelectedCountries.length === 0}
                        onClick={async () => {
                          setBulkBusy(true);
                          try {
                            await applyCountryPresetToMany(bulkSelectedCountries, preset.id);
                          } finally {
                            setBulkBusy(false);
                          }
                        }}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bk-inset px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-current bk-hover-primary cursor-pointer disabled:opacity-45"
                      >
                        {bulkBusy ? 'Applying...' : `Apply ${preset.title} to ${bulkSelectedCountries.length}`}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            {/* Per-User Target Picker & Quick Preset Actions */}
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
              <div className="lg:col-span-5 space-y-1.5">
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Search Any Marketplace Member ({adminAllUsers.length})
                </label>
                <div className="flex items-center rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 min-h-[44px]">
                  <Search className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  <input
                    type="search"
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    placeholder="Search name, @username, city, country, UID..."
                    className="w-full bg-transparent px-2 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none"
                  />
                </div>
              </div>

              <div className="lg:col-span-7 space-y-1.5">
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Target Member Account
                </label>
                <select
                  value={activeTargetUser?.uid || ''}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white cursor-pointer min-h-[44px]"
                >
                  {filteredMembers.length === 0 ? (
                    <option value="">No matching member found</option>
                  ) : (
                    filteredMembers.map((u) => (
                      <option key={u.uid} value={u.uid}>
                        {u.displayName} {u.username ? `(@${u.username})` : ''} · {u.countryCode}
                        {u.city ? ` / ${u.city}` : ''} · {u.subscriptionTier || 'free'}
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>

            {activeTargetUser && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-3.5">
                <div className="min-w-0 space-y-0.5 text-xs">
                  <p className="font-semibold text-slate-900 dark:text-white truncate">
                    {activeTargetUser.displayName}
                    {activeTargetUser.username ? ` (@${activeTargetUser.username})` : ''} ·{' '}
                    <span className="font-mono-tabular text-slate-500">
                      {activeTargetUser.countryCode}
                      {activeTargetUser.city ? ` · ${activeTargetUser.city}` : ''}
                    </span>
                  </p>
                  <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                    UID: {activeTargetUser.uid} · User-level overrides always supersede Country &amp; Global rules
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={Boolean(presetBusy) || !isAdmin}
                    onClick={() => void handleUserPresetAction('enable_all')}
                    className="inline-flex items-center gap-1.5 rounded-lg bk-btn-primary px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    {presetBusy === 'enable_all' ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Power className="h-3.5 w-3.5" />
                    )}
                    Enable All {FEATURE_CATALOG.length}
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(presetBusy) || !isAdmin}
                    onClick={() => void handleUserPresetAction('safe_restricted')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-3 py-2 text-xs font-semibold text-amber-800 dark:text-amber-300 hover:bg-amber-100 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    Safe Read-Only
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(presetBusy) || !isAdmin}
                    onClick={() => void handleUserPresetAction('disable_all')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 dark:border-red-800 bk-surface px-3 py-2 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-50 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    Disable All {FEATURE_CATALOG.length}
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(presetBusy) || !isAdmin}
                    onClick={() => void handleUserPresetAction('reset')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset User Overrides
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Categorized 29-Capability Master Switchboard */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-5 sm:p-6 space-y-5">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {CATEGORIES.map((cat) => {
                const active = categoryFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'bk-active-primary'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                    }`}
                  >
                    {cat === 'ALL' ? `All Controls (${FEATURE_CATALOG.length})` : cat}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bk-inset p-0.5">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'only_off', label: `Paused (${FEATURE_CATALOG.length - enabledCount})` },
                    { id: 'overridden', label: `Custom (${overrideCount})` },
                  ] as const
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setSwitchStatusFilter(st.id)}
                    className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                      switchStatusFilter === st.id
                        ? 'bk-btn-primary'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 min-h-[40px] w-full sm:w-64">
                <Search className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <input
                  type="search"
                  value={featureSearch}
                  onChange={(e) => setFeatureSearch(e.target.value)}
                  placeholder="Search feature, wallet, tool, setting..."
                  className="w-full bg-transparent px-2 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {visibleFeatures.map((feat) => {
            const busy = busyKey === feat.key;
            const canToggle = targetMode === 'user' ? isAdmin && Boolean(activeTargetUser) : isSuperAdmin;
            return (
              <div
                key={feat.key}
                className={`flex items-start justify-between gap-3 rounded-xl border p-4 transition-colors ${
                  feat.effectiveEnabled
                    ? 'border-slate-200 dark:border-slate-800 bk-inset'
                    : 'border-amber-200 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/10'
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-mono-tabular font-semibold uppercase tracking-wide bk-primary-text">
                      {feat.controlKind}
                    </span>
                    <span className="text-[11px] text-slate-400">·</span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {feat.category}
                    </span>
                    {targetMode === 'user' && feat.source === 'user' && (
                      <span className="text-[10px] font-semibold bk-accent-text">
                        · User Override
                      </span>
                    )}
                    {targetMode === 'user' && feat.source !== 'user' && activeTargetUser && (
                      <span className="text-[10px] font-medium text-slate-500">
                        · Market Default ({activeTargetUser.countryCode})
                      </span>
                    )}
                    {targetMode === 'market' && feat.source === 'country' && (
                      <span className="text-[10px] font-semibold bk-accent-text">
                        · {selectedCountry} Override
                      </span>
                    )}
                    {targetMode === 'market' && feat.source === 'global' && selectedCountry !== 'GLOBAL' && (
                      <span className="text-[10px] font-medium text-slate-500">
                        · Inherited Global
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {feat.label}
                  </p>
                  <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    {feat.description}
                  </p>
                </div>

                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={busy || !canToggle}
                    onClick={() => void handleToggleSingle(feat.key, !feat.effectiveEnabled)}
                    aria-label={`${feat.effectiveEnabled ? 'Turn off' : 'Turn on'} ${feat.label} for ${activeTargetLabel}`}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[40px] transition-colors disabled:opacity-50 ${
                      feat.effectiveEnabled
                        ? 'bk-btn-primary'
                        : 'border border-red-300 dark:border-red-800 bk-surface text-red-700 dark:text-red-300 hover:bg-red-50'
                    }`}
                  >
                    {busy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : feat.effectiveEnabled ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5" />
                    )}
                    {feat.effectiveEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Active Country & User Overrides Summary */}
      {(countryOverrideSummary.length > 0 || userOverrideSummary.length > 0) && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-5 sm:p-6 space-y-5">
          {countryOverrideSummary.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h3 className="inline-flex items-center gap-2 font-display text-sm font-bold text-slate-900 dark:text-white">
                  <Layers className="h-4 w-4 bk-primary-text" />
                  Markets With Custom Rules ({countryOverrideSummary.length})
                </h3>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Click any country to inspect its {FEATURE_CATALOG.length} switches
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {countryOverrideSummary.map((entry) => (
                  <button
                    key={entry.code}
                    type="button"
                    onClick={() => {
                      setTargetMode('market');
                      setSelectedCountry(entry.code);
                    }}
                    className={`flex items-center justify-between gap-2 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                      targetMode === 'market' && selectedCountry === entry.code
                        ? 'bk-border-primary bk-primary-soft'
                        : 'border-slate-200 dark:border-slate-800 bk-inset hover:border-slate-300'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                        {entry.name}
                      </p>
                      <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                        {entry.code}
                      </p>
                    </div>
                    <div className="font-mono-tabular text-right text-[11px] shrink-0">
                      <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                        {entry.on} ON
                      </span>
                      {entry.off > 0 && (
                        <span className="ml-2 font-semibold bk-accent-text">{entry.off} OFF</span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {userOverrideSummary.length > 0 && (
            <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="inline-flex items-center gap-2 font-display text-sm font-bold text-slate-900 dark:text-white">
                  <UserCheck className="h-4 w-4 bk-accent-text" />
                  Members With Per-User Overrides ({userOverrideSummary.length})
                </h3>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Click any member to inspect or reset switches
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {userOverrideSummary.map((entry) => (
                  <button
                    key={entry.uid}
                    type="button"
                    onClick={() => {
                      setTargetMode('user');
                      setSelectedUserId(entry.uid);
                    }}
                    className={`flex items-center justify-between gap-2 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                      targetMode === 'user' && activeTargetUser?.uid === entry.uid
                        ? 'bk-border-primary bk-primary-soft'
                        : 'border-slate-200 dark:border-slate-800 bk-inset hover:border-slate-300'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                        {entry.displayName}
                      </p>
                      <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {entry.countryCode} · {entry.uid.slice(0, 10)}...
                      </p>
                    </div>
                    <div className="font-mono-tabular text-right text-[11px] shrink-0">
                      <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                        {entry.on} ON
                      </span>
                      {entry.off > 0 && (
                        <span className="ml-2 font-semibold bk-accent-text">{entry.off} OFF</span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Sub-Country Granular Overrides (Region / State / City / Village / Island / Individual User) */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="inline-flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-white">
              <MapPin className="h-4 w-4 bk-accent-text" />
              Sub-Country &amp; Per-User Exception Ledger ({featureToggleRules.length} total rules)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Override specific states, cities, villages, islands, world regions, or individual members. Priority: User &gt; Island &gt; Village &gt; City &gt; State &gt; Region &gt; Country &gt; Global.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowGranularBuilder((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
          >
            <Sliders className="h-3.5 w-3.5" />
            {showGranularBuilder ? 'Hide Exception Form' : 'Add City / State / User Exception'}
          </button>
        </div>

        {showGranularBuilder && (
          <form
            onSubmit={(e) => void handleCreateGeoFeatureRule(e)}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bk-inset p-4 space-y-3"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Capability ({FEATURE_CATALOG.length})
                </label>
                <select
                  value={geoFeatureKey}
                  onChange={(e) => setGeoFeatureKey(e.target.value as FeatureKey)}
                  className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs min-h-[40px]"
                >
                  {FEATURE_CATALOG.map((f) => (
                    <option key={f.key} value={f.key}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Target Scope
                </label>
                <select
                  value={geoScopeType}
                  onChange={(e) => {
                    const nextScope = e.target.value as GeoScopeType;
                    setGeoScopeType(nextScope);
                    if (nextScope === 'user' && adminAllUsers[0]) {
                      setGeoScopeValue(adminAllUsers[0].uid);
                    }
                  }}
                  className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs min-h-[40px]"
                >
                  <option value="user">Specific Member (Anyone)</option>
                  {isSuperAdmin && (
                    <>
                      <option value="state">State / Province</option>
                      <option value="city">City / Town</option>
                      <option value="village">Village / Locality</option>
                      <option value="island">Island / Special Zone</option>
                      <option value="region_area">World Region Area</option>
                    </>
                  )}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Country Context
                </label>
                <select
                  value={geoCountryCode}
                  disabled={geoScopeType === 'region_area'}
                  onChange={(e) => {
                    setGeoCountryCode(e.target.value);
                    const c = getWorldCountry(e.target.value);
                    if (geoScopeType === 'state') setGeoScopeValue(c.states[0]?.name || '');
                    else if (geoScopeType === 'city') setGeoScopeValue(c.states[0]?.cities[0]?.name || '');
                  }}
                  className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs disabled:opacity-50 min-h-[40px]"
                >
                  {ALL_WORLD_COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name} ({c.code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {geoScopeType === 'user' ? 'Select Member or UID' : 'Exact Target Value'}
                </label>
                {geoScopeType === 'user' && adminAllUsers.length > 0 ? (
                  <select
                    value={geoScopeValue}
                    onChange={(e) => setGeoScopeValue(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs min-h-[40px]"
                  >
                    <option value="">Choose member...</option>
                    {adminAllUsers.map((u) => (
                      <option key={u.uid} value={u.uid}>
                        {u.displayName} {u.username ? `(@${u.username})` : ''} · {u.countryCode}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    required
                    value={geoScopeValue}
                    onChange={(e) => setGeoScopeValue(e.target.value)}
                    placeholder={
                      geoScopeType === 'user'
                        ? 'Firebase User UID'
                        : geoScopeType === 'region_area'
                        ? 'e.g. South Asia, Europe'
                        : `e.g. ${geoSelectedCountryObj.states[0]?.name || 'State / City'}`
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs min-h-[40px]"
                  />
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-4">
                <ToggleSwitch
                  checked={geoEnabled}
                  onChange={() => setGeoEnabled((v) => !v)}
                  label={geoEnabled ? 'Enable Exception (ON)' : 'Disable Exception (OFF)'}
                />
                <input
                  type="text"
                  maxLength={200}
                  value={geoNote}
                  onChange={(e) => setGeoNote(e.target.value)}
                  placeholder="Optional admin note..."
                  className="rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs w-64"
                />
              </div>
              <button
                type="submit"
                disabled={savingGeoRule}
                className="inline-flex items-center gap-1.5 rounded-xl bk-btn-primary px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
              >
                {savingGeoRule ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                Save Exception Rule
              </button>
            </div>
          </form>
        )}

        {featureToggleRules.length > 0 && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                All Stored Governance Rules ({granularRules.length})
              </p>
              <input
                type="search"
                value={geoRuleSearch}
                onChange={(e) => setGeoRuleSearch(e.target.value)}
                placeholder="Filter stored rules by country, city, user, or feature..."
                className="w-64 rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 py-1.5 text-xs"
              />
            </div>
            <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
              {granularRules.map((rule) => {
                const canMutateRule = isSuperAdmin || (isAdmin && rule.scopeType === 'user');
                const matchedUser =
                  rule.scopeType === 'user'
                    ? adminAllUsers.find((u) => u.uid === rule.scopeValue)
                    : null;
                return (
                  <div
                    key={rule.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bk-inset px-4 py-2.5"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-xs font-bold ${
                            rule.enabled
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          {rule.enabled ? 'ON' : 'OFF'}
                        </span>
                        <span className="text-xs font-semibold text-slate-900 dark:text-white">
                          {rule.featureKey.replace(/_/g, ' ')}
                        </span>
                        <span className="font-mono-tabular text-[11px] text-slate-500">
                          · {rule.scopeType}:{' '}
                          {matchedUser ? `${matchedUser.displayName} (${rule.scopeValue.slice(0, 8)}...)` : rule.scopeValue}{' '}
                          ({rule.countryCode})
                        </span>
                      </div>
                      {rule.note && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{rule.note}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busyKey === `rule_${rule.id}` || !canMutateRule}
                        onClick={() =>
                          void handleToggleRuleEnabled(rule.id, rule.scopeType, rule.enabled)
                        }
                        className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-45"
                      >
                        Toggle {rule.enabled ? 'OFF' : 'ON'}
                      </button>
                      <button
                        type="button"
                        disabled={busyKey === `del_${rule.id}` || !canMutateRule}
                        onClick={() => void handleDeleteRule(rule.id, rule.scopeType)}
                        aria-label="Delete rule"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-red-200 dark:border-red-900 text-red-600 cursor-pointer disabled:opacity-45"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <ShieldCheck className="h-4 w-4 bk-primary-text shrink-0" />
        <span>
          Executive Super Admins govern Global, Country &amp; Regional switches. Both Admins and Super Admins can toggle all {FEATURE_CATALOG.length} features, tools, and Wallet functions ON or OFF for individual users.
        </span>
      </div>
    </section>
  );
};
