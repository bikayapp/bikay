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
  type FeatureControlKind,
  type FeatureKey,
  type FeatureToggleRule,
  type GeoScopeType,
} from '../types/marketplace';
import { ToggleSwitch } from './ToggleSwitch';

const CATEGORIES: ('ALL' | FeatureCatalogCategory)[] = [
  'ALL',
  'Pages & Site Status',
  'Commerce & Verticals',
  'Payments & Wallet',
  'Ads & Media',
  'Trust, Security & Privacy',
  'Support, UI & Tools',
];

type ControlTypeTab = 'ALL' | 'pages_site' | 'Feature' | 'Function' | 'Tool' | 'options_settings';

const CONTROL_TYPE_TABS: { id: ControlTypeTab; label: string }[] = [
  { id: 'ALL', label: 'All Controls' },
  { id: 'pages_site', label: 'Pages & Site Mode' },
  { id: 'Feature', label: 'Features' },
  { id: 'Function', label: 'Functions' },
  { id: 'Tool', label: 'Tools' },
  { id: 'options_settings', label: 'Options & Settings' },
];

const QUICK_PAGE_KEYS: { key: FeatureKey; shortLabel: string }[] = [
  { key: 'page_explore', shortLabel: 'Explore Feed' },
  { key: 'page_shops_directory', shortLabel: 'Shops & COD' },
  { key: 'page_sell_post', shortLabel: 'Sell / Post' },
  { key: 'page_messages', shortLabel: 'Messages' },
  { key: 'page_activity_hub', shortLabel: 'Activity' },
  { key: 'page_profile_settings', shortLabel: 'Profile' },
];

type SwitchboardTargetMode = 'market' | 'user';

interface AdminCountryControlsTabProps {
  workspaceMode?: 'super_admin' | 'team';
}

const matchesControlTypeTab = (kind: FeatureControlKind, tab: ControlTypeTab): boolean => {
  if (tab === 'ALL') return true;
  if (tab === 'pages_site') return kind === 'Online / Offline' || kind === 'Page';
  if (tab === 'options_settings') return kind === 'Option' || kind === 'Setting';
  return kind === tab;
};

/**
 * International-Standard Master Switchboard:
 * Turn any Online/Offline Site Mode, Page, Feature, Function, Tool, Option, or Setting
 * ON or OFF globally, by Country/Region/State/City/Village/Island, or per Member.
 */
export const AdminCountryControlsTab: React.FC<AdminCountryControlsTabProps> = ({
  workspaceMode = 'super_admin',
}) => {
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
    isTeamMember,
    hasTeamPermission,
    currentAdminRecord,
    logAdminAction,
    showToast,
  } = useBikay();

  const canManageControls =
    isSuperAdmin || (isTeamMember && hasTeamPermission('feature_controls'));

  const assignedCountries = useMemo(
    () => (currentAdminRecord?.assignedCountries || []).map((c) => c.toUpperCase()),
    [currentAdminRecord?.assignedCountries]
  );

  const hasAllCountriesScope =
    isSuperAdmin || assignedCountries.length === 0 || assignedCountries.includes('ALL');

  const isCountryAllowedInScope = (cc: string): boolean => {
    const code = cc.trim().toUpperCase();
    if (isSuperAdmin) return true;
    if (!canManageControls || !code || code === 'GLOBAL') return false;
    if (hasAllCountriesScope) return true;
    return assignedCountries.includes(code.slice(0, 2));
  };

  const defaultMarketCode = useMemo(() => {
    if (isSuperAdmin || hasAllCountriesScope) return homeCountry.code;
    if (assignedCountries.includes(homeCountry.code)) return homeCountry.code;
    return assignedCountries[0] || homeCountry.code;
  }, [isSuperAdmin, hasAllCountriesScope, assignedCountries, homeCountry.code]);

  const [targetMode, setTargetMode] = useState<SwitchboardTargetMode>('market');
  const [selectedCountry, setSelectedCountry] = useState<string>(defaultMarketCode);
  const [countryRegionFilter, setCountryRegionFilter] = useState<'ALL' | WorldRegionGroup>('ALL');
  const [countrySearch, setCountrySearch] = useState('');
  const [selectedUserId, setSelectedUserId] = useState<string>(adminAllUsers[0]?.uid || '');
  const [memberSearch, setMemberSearch] = useState('');
  const [featureSearch, setFeatureSearch] = useState('');
  const [controlTypeTab, setControlTypeTab] = useState<ControlTypeTab>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | FeatureCatalogCategory>('ALL');
  const [switchStatusFilter, setSwitchStatusFilter] = useState<'all' | 'only_on' | 'only_off' | 'overridden'>('all');
  const [offlineNoteDraft, setOfflineNoteDraft] = useState('');
  const [showBulkApply, setShowBulkApply] = useState(false);
  const [bulkSelectedCountries, setBulkSelectedCountries] = useState<string[]>([defaultMarketCode]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [presetBusy, setPresetBusy] = useState<string | null>(null);
  const [copySourceCountry, setCopySourceCountry] = useState<string>(
    isSuperAdmin ? 'GLOBAL' : defaultMarketCode
  );
  const [copying, setCopying] = useState(false);

  // Granular Sub-Geo Override state (Region / State / City / Village / Island / User)
  const [showGranularBuilder, setShowGranularBuilder] = useState(false);
  const [geoFeatureKey, setGeoFeatureKey] = useState<FeatureKey>('platform_online_status');
  const [geoScopeType, setGeoScopeType] = useState<GeoScopeType>('state');
  const [geoCountryCode, setGeoCountryCode] = useState<string>(defaultMarketCode);
  const [geoScopeValue, setGeoScopeValue] = useState<string>('');
  const [geoEnabled, setGeoEnabled] = useState<boolean>(false);
  const [geoNote, setGeoNote] = useState<string>('');
  const [geoRuleSearch, setGeoRuleSearch] = useState<string>('');
  const [savingGeoRule, setSavingGeoRule] = useState(false);

  const selectedCountryObj = useMemo(
    () => (selectedCountry === 'GLOBAL' ? null : getWorldCountry(selectedCountry)),
    [selectedCountry]
  );

  const scopedMembersList = useMemo(() => {
    if (isSuperAdmin || hasAllCountriesScope) return adminAllUsers;
    return adminAllUsers.filter((u) => assignedCountries.includes(u.countryCode.toUpperCase()));
  }, [adminAllUsers, isSuperAdmin, hasAllCountriesScope, assignedCountries]);

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return scopedMembersList;
    return scopedMembersList.filter((u) =>
      `${u.displayName} ${u.username || ''} ${u.uid} ${u.countryCode} ${u.city || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [scopedMembersList, memberSearch]);

  const activeTargetUser = useMemo(
    () =>
      scopedMembersList.find((u) => u.uid === selectedUserId) ||
      filteredMembers[0] ||
      scopedMembersList[0] ||
      null,
    [scopedMembersList, filteredMembers, selectedUserId]
  );

  const scopedCountriesBase = useMemo(() => {
    const regionBase = getCountriesByRegionGroup(countryRegionFilter);
    if (isSuperAdmin || hasAllCountriesScope) return regionBase;
    return regionBase.filter((c) => assignedCountries.includes(c.code));
  }, [countryRegionFilter, isSuperAdmin, hasAllCountriesScope, assignedCountries]);

  const quickCountries = useMemo(() => {
    const scoreMap = new Map<string, number>();
    adminAllListings.forEach((l) => {
      if (l.countryCode && isCountryAllowedInScope(l.countryCode)) {
        scoreMap.set(l.countryCode, (scoreMap.get(l.countryCode) || 0) + 2);
      }
    });
    adminAllUsers.forEach((u) => {
      if (u.countryCode && isCountryAllowedInScope(u.countryCode)) {
        scoreMap.set(u.countryCode, (scoreMap.get(u.countryCode) || 0) + 2);
      }
    });
    featureToggleRules.forEach((r) => {
      if (r.countryCode && r.countryCode !== 'GLOBAL' && isCountryAllowedInScope(r.countryCode)) {
        scoreMap.set(r.countryCode, (scoreMap.get(r.countryCode) || 0) + 3);
      }
    });
    if (isCountryAllowedInScope(defaultMarketCode)) {
      scoreMap.set(defaultMarketCode, (scoreMap.get(defaultMarketCode) || 0) + 10);
    }
    ['US', 'GB', 'AE', 'IN', 'PK', 'AU', 'DE'].forEach((c) => {
      if (isCountryAllowedInScope(c) && !scoreMap.has(c)) {
        scoreMap.set(c, 1);
      }
    });
    return Array.from(scoreMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([code]) => getWorldCountry(code));
  }, [
    adminAllListings,
    adminAllUsers,
    featureToggleRules,
    defaultMarketCode,
    isSuperAdmin,
    hasAllCountriesScope,
    assignedCountries,
    canManageControls,
  ]);

  const filteredCountriesList = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return scopedCountriesBase;
    return scopedCountriesBase.filter((c) =>
      `${c.name} ${c.code} ${c.currency}`.toLowerCase().includes(q)
    );
  }, [scopedCountriesBase, countrySearch]);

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

  const featureStateMap = useMemo(
    () => new Map(switchboardFeatureStates.map((s) => [s.key, s])),
    [switchboardFeatureStates]
  );

  const siteStatusState = featureStateMap.get('platform_online_status');
  const isTargetSiteOnline = siteStatusState?.effectiveEnabled ?? true;

  const enabledCount = useMemo(
    () => switchboardFeatureStates.filter((f) => f.effectiveEnabled).length,
    [switchboardFeatureStates]
  );

  const pausedCount = FEATURE_CATALOG.length - enabledCount;

  const overrideCount = useMemo(
    () =>
      switchboardFeatureStates.filter((f) =>
        targetMode === 'user' ? f.source === 'user' : f.source !== 'default'
      ).length,
    [switchboardFeatureStates, targetMode]
  );

  const controlTypeCounts = useMemo(() => {
    const counts: Record<ControlTypeTab, number> = {
      ALL: switchboardFeatureStates.length,
      pages_site: 0,
      Feature: 0,
      Function: 0,
      Tool: 0,
      options_settings: 0,
    };
    switchboardFeatureStates.forEach((f) => {
      if (matchesControlTypeTab(f.controlKind, 'pages_site')) counts.pages_site += 1;
      if (matchesControlTypeTab(f.controlKind, 'Feature')) counts.Feature += 1;
      if (matchesControlTypeTab(f.controlKind, 'Function')) counts.Function += 1;
      if (matchesControlTypeTab(f.controlKind, 'Tool')) counts.Tool += 1;
      if (matchesControlTypeTab(f.controlKind, 'options_settings')) counts.options_settings += 1;
    });
    return counts;
  }, [switchboardFeatureStates]);

  const visibleFeatures = useMemo(() => {
    const q = featureSearch.trim().toLowerCase();
    return switchboardFeatureStates.filter((f) => {
      if (!matchesControlTypeTab(f.controlKind, controlTypeTab)) return false;
      if (categoryFilter !== 'ALL' && f.category !== categoryFilter) return false;
      if (switchStatusFilter === 'only_on' && !f.effectiveEnabled) return false;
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
  }, [
    switchboardFeatureStates,
    controlTypeTab,
    categoryFilter,
    switchStatusFilter,
    targetMode,
    featureSearch,
  ]);

  const canToggleCurrentTarget = useMemo(() => {
    if (!canManageControls) return false;
    if (targetMode === 'user') {
      if (!activeTargetUser) return false;
      return isSuperAdmin || isCountryAllowedInScope(activeTargetUser.countryCode);
    }
    return isCountryAllowedInScope(selectedCountry);
  }, [
    canManageControls,
    targetMode,
    activeTargetUser,
    selectedCountry,
    isSuperAdmin,
    hasAllCountriesScope,
    assignedCountries,
  ]);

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
    return {
      usersCount,
      listingsCount,
      toolkit,
      geoStats,
      configuredBrands,
      previewCapabilities: [
        { label: 'Site Live', on: featureStateMap.get('platform_online_status')?.effectiveEnabled ?? true },
        { label: 'Explore', on: featureStateMap.get('page_explore')?.effectiveEnabled ?? true },
        { label: 'Shops', on: featureStateMap.get('page_shops_directory')?.effectiveEnabled ?? true },
        { label: 'Sell / Post', on: featureStateMap.get('page_sell_post')?.effectiveEnabled ?? true },
        { label: 'Messages', on: featureStateMap.get('page_messages')?.effectiveEnabled ?? true },
        { label: 'Wallet', on: featureStateMap.get('wallet_payments')?.effectiveEnabled ?? true },
        { label: 'Escrow', on: featureStateMap.get('escrow_payments')?.effectiveEnabled ?? true },
        { label: 'AI Search', on: featureStateMap.get('ai_search_verify')?.effectiveEnabled ?? true },
      ],
    };
  }, [selectedCountry, adminAllUsers, adminAllListings, featureStateMap]);

  const countryOverrideSummary = useMemo(() => {
    const map = new Map<string, { on: number; off: number }>();
    featureToggleRules.forEach((r) => {
      if (r.scopeType !== 'country' && r.scopeType !== 'global') return;
      const code = r.scopeType === 'global' ? 'GLOBAL' : r.countryCode.toUpperCase();
      if (!isSuperAdmin && code !== 'GLOBAL' && !isCountryAllowedInScope(code)) return;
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
  }, [featureToggleRules, isSuperAdmin, hasAllCountriesScope, assignedCountries, canManageControls]);

  const userOverrideSummary = useMemo(() => {
    const map = new Map<string, { on: number; off: number }>();
    featureToggleRules.forEach((r) => {
      if (r.scopeType !== 'user') return;
      const uid = r.scopeValue.trim();
      if (!uid) return;
      const matched = adminAllUsers.find((m) => m.uid === uid);
      if (!isSuperAdmin && matched && !isCountryAllowedInScope(matched.countryCode)) return;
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
  }, [featureToggleRules, adminAllUsers, isSuperAdmin, hasAllCountriesScope, assignedCountries, canManageControls]);

  const handleToggleSingle = async (
    featureKey: FeatureKey,
    nextEnabled: boolean,
    customNote?: string
  ) => {
    if (!canToggleCurrentTarget) {
      showToast(
        selectedCountry === 'GLOBAL'
          ? 'Global controls are managed by Executive Super Admin.'
          : 'You do not have permission to edit controls for this market.'
      );
      return;
    }
    setBusyKey(featureKey);
    try {
      if (targetMode === 'user') {
        if (!activeTargetUser) {
          showToast('Select a member first.');
          return;
        }
        await setUserFeatureToggle(activeTargetUser.uid, featureKey, nextEnabled, {
          targetUser: activeTargetUser,
          note: customNote,
        });
      } else {
        await setCountryFeatureToggle(selectedCountry, featureKey, nextEnabled, customNote);
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleClearSingleOverride = async (ruleId: string, label: string) => {
    setBusyKey(`clr_${ruleId}`);
    try {
      await deleteDoc(doc(db, 'featureToggles', ruleId));
      void logAdminAction({
        action: 'feature_toggle',
        targetType: 'setting',
        targetId: ruleId,
        countryCode: selectedCountry !== 'GLOBAL' ? selectedCountry : undefined,
        summary: `Cleared custom override for ${label} (${ruleId})`,
      });
      showToast(`Reset ${label} back to inherited default`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `featureToggles/${ruleId}`);
    } finally {
      setBusyKey(null);
    }
  };

  const handleCountryPresetAction = async (preset: CountryFeaturePreset) => {
    if (!canToggleCurrentTarget) return;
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
    if (!activeTargetUser || !canToggleCurrentTarget) return;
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
    if (!isCountryAllowedInScope(selectedCountry)) return;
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
      void logAdminAction({
        action: 'feature_toggle',
        targetType: 'setting',
        targetId: `reset_${cc}`,
        countryCode: cc !== 'GLOBAL' ? cc : undefined,
        summary: `Cleared ${targets.length} switch overrides for ${cc}`,
      });
      showToast(`Cleared ${targets.length} override(s) for ${cc} (all defaults ON)`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'featureToggles');
    } finally {
      setPresetBusy(null);
    }
  };

  const handleCopyFromCountry = async () => {
    if (!isCountryAllowedInScope(selectedCountry)) return;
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
      void logAdminAction({
        action: 'feature_toggle',
        targetType: 'setting',
        targetId: `copy_${src}_${dst}`,
        countryCode: dst !== 'GLOBAL' ? dst : undefined,
        summary: `Copied ${FEATURE_CATALOG.length} switches from ${src} to ${dst}`,
      });
      showToast(`Copied ${FEATURE_CATALOG.length} control settings from ${src} to ${dst}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'featureToggles');
    } finally {
      setCopying(false);
    }
  };

  const geoSelectedCountryObj = useMemo(() => getWorldCountry(geoCountryCode), [geoCountryCode]);

  const canMutateRule = (rule: FeatureToggleRule): boolean => {
    if (isSuperAdmin) return true;
    if (!canManageControls) return false;
    if (rule.scopeType === 'global' || rule.countryCode.toUpperCase() === 'GLOBAL') return false;
    return isCountryAllowedInScope(rule.countryCode);
  };

  const granularRules = useMemo(() => {
    const q = geoRuleSearch.trim().toLowerCase();
    return featureToggleRules.filter((r) => {
      if (!isSuperAdmin && r.countryCode !== 'GLOBAL' && !isCountryAllowedInScope(r.countryCode)) {
        return false;
      }
      if (!q) return true;
      return `${r.featureKey} ${r.scopeType} ${r.scopeValue} ${r.countryCode} ${r.note || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [
    featureToggleRules,
    geoRuleSearch,
    isSuperAdmin,
    hasAllCountriesScope,
    assignedCountries,
    canManageControls,
  ]);

  const handleCreateGeoFeatureRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageControls) {
      showToast('Requires feature switchboard permission.');
      return;
    }
    if (!isSuperAdmin && (geoScopeType === 'global' || geoScopeType === 'region_area')) {
      showToast('Only Super Admins can create global or world-region exceptions.');
      return;
    }
    const targetMember =
      geoScopeType === 'user'
        ? scopedMembersList.find((u) => u.uid === geoScopeValue) || null
        : null;
    const resolvedCountry =
      geoScopeType === 'global' || geoScopeType === 'region_area'
        ? 'GLOBAL'
        : geoScopeType === 'user'
        ? (targetMember?.countryCode || geoCountryCode).toUpperCase()
        : geoCountryCode.toUpperCase();

    if (!isCountryAllowedInScope(resolvedCountry)) {
      showToast(`Target country ${resolvedCountry} is outside your assigned Admin Team scope.`);
      return;
    }

    const resolvedScopeValue =
      geoScopeType === 'global'
        ? 'GLOBAL'
        : geoScopeType === 'country'
        ? resolvedCountry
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
      void logAdminAction({
        action: 'feature_toggle',
        targetType: 'setting',
        targetId: ruleId,
        countryCode: resolvedCountry !== 'GLOBAL' ? resolvedCountry : undefined,
        summary: `${geoEnabled ? 'Enabled' : 'Disabled'} ${geoFeatureKey} for ${geoScopeType}: ${resolvedScopeValue}`,
      });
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

  const handleToggleRuleEnabled = async (rule: FeatureToggleRule) => {
    if (!canMutateRule(rule)) {
      showToast('This rule is outside your Admin permission scope.');
      return;
    }
    setBusyKey(`rule_${rule.id}`);
    try {
      await updateDoc(doc(db, 'featureToggles', rule.id), {
        enabled: !rule.enabled,
        updatedAt: serverTimestamp(),
      });
      void logAdminAction({
        action: 'feature_toggle',
        targetType: 'setting',
        targetId: rule.id,
        countryCode: rule.countryCode !== 'GLOBAL' ? rule.countryCode : undefined,
        summary: `Toggled rule ${rule.id} ${!rule.enabled ? 'ON' : 'OFF'}`,
      });
      showToast(`Rule ${!rule.enabled ? 'enabled' : 'disabled'}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `featureToggles/${rule.id}`);
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteRule = async (rule: FeatureToggleRule) => {
    if (!canMutateRule(rule)) {
      showToast('This rule is outside your Admin permission scope.');
      return;
    }
    setBusyKey(`del_${rule.id}`);
    try {
      await deleteDoc(doc(db, 'featureToggles', rule.id));
      void logAdminAction({
        action: 'feature_toggle',
        targetType: 'setting',
        targetId: rule.id,
        countryCode: rule.countryCode !== 'GLOBAL' ? rule.countryCode : undefined,
        summary: `Deleted exception rule ${rule.id}`,
      });
      showToast('Rule removed');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `featureToggles/${rule.id}`);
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

  if (!canManageControls) {
    return (
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-6 sm:p-8 text-center space-y-2.5">
        <ShieldAlert className="mx-auto h-8 w-8 bk-accent-text" />
        <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
          Pages, Online/Offline &amp; Switches Restricted
        </h3>
        <p className="mx-auto max-w-md text-xs text-slate-500 dark:text-slate-400">
          Super Admin can grant the <strong>Pages, Online/Offline &amp; Switches</strong> queue permission in Team Access to unlock this switchboard for your assigned countries.
        </p>
      </section>
    );
  }

  return (
    <section className="space-y-5">
      {/* 1. MASTER PLATFORM ONLINE / OFFLINE + 6 QUICK PAGE SWITCHES */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-4 sm:p-6 space-y-4">
        <div
          className={`flex flex-col gap-4 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between ${
            isTargetSiteOnline
              ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/15'
              : 'border-rose-300 dark:border-rose-900 bg-rose-50/70 dark:bg-rose-950/25'
          }`}
        >
          <div className="min-w-0 space-y-1.5 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Power
                className={`h-4 w-4 shrink-0 ${
                  isTargetSiteOnline
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              />
              <span
                className={`font-mono-tabular text-xs font-bold uppercase tracking-wider ${
                  isTargetSiteOnline
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : 'text-rose-700 dark:text-rose-300'
                }`}
              >
                {isTargetSiteOnline ? 'PLATFORM ONLINE' : 'PLATFORM OFFLINE'} · {activeTargetLabel}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {isTargetSiteOnline
                ? 'Live for all visitors and mobile app users. Admins & Team always keep dashboard access even when turned offline.'
                : 'Visitors see your scheduled maintenance screen and cannot browse or transact. Admins keep full bypass access.'}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <input
                type="text"
                maxLength={180}
                value={offlineNoteDraft}
                onChange={(e) => setOfflineNoteDraft(e.target.value)}
                placeholder={
                  siteStatusState?.note &&
                  !siteStatusState.note.startsWith('Switchboard:') &&
                  !siteStatusState.note.startsWith('Preset ')
                    ? siteStatusState.note
                    : 'Optional visitor notice when offline (e.g. Upgrading server for 10 mins)...'
                }
                aria-label="Optional offline visitor notice"
                className="flex-1 min-w-[200px] rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs text-slate-900 dark:text-slate-100 min-h-[40px]"
              />
              {!isTargetSiteOnline && offlineNoteDraft.trim() && canToggleCurrentTarget && (
                <button
                  type="button"
                  disabled={busyKey === 'platform_online_status'}
                  onClick={() =>
                    void handleToggleSingle('platform_online_status', false, offlineNoteDraft.trim())
                  }
                  className="rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer min-h-[40px]"
                >
                  Save Notice
                </button>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={busyKey === 'platform_online_status' || !canToggleCurrentTarget}
            onClick={() =>
              void handleToggleSingle(
                'platform_online_status',
                !isTargetSiteOnline,
                !isTargetSiteOnline
                  ? undefined
                  : offlineNoteDraft.trim() || undefined
              )
            }
            className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors min-h-[44px] disabled:opacity-50 ${
              isTargetSiteOnline
                ? 'border border-rose-300 dark:border-rose-800 bk-surface text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30'
                : 'bg-emerald-600 text-white hover:bg-emerald-700'
            }`}
          >
            {busyKey === 'platform_online_status' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Power className="h-4 w-4" />
            )}
            {isTargetSiteOnline ? 'Take Site Offline' : 'Bring Site Online'}
          </button>
        </div>

        {/* Quick 1-Tap Page ON / OFF Switches */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              1-Tap Page Online / Offline ({activeTargetLabel})
            </p>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Instantly show or hide any core screen for visitors
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {QUICK_PAGE_KEYS.map((pg) => {
              const st = featureStateMap.get(pg.key);
              const isOn = st?.effectiveEnabled ?? true;
              const isBusy = busyKey === pg.key;
              return (
                <button
                  key={pg.key}
                  type="button"
                  disabled={isBusy || !canToggleCurrentTarget}
                  onClick={() => void handleToggleSingle(pg.key, !isOn)}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer min-h-[44px] disabled:opacity-50 ${
                    isOn
                      ? 'border-slate-200 dark:border-slate-800 bk-inset hover:border-slate-300'
                      : 'border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/25'
                  }`}
                >
                  <span className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                    {pg.shortLabel}
                  </span>
                  <span
                    className={`font-mono-tabular text-[11px] font-bold shrink-0 ${
                      isOn
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {isBusy ? '...' : isOn ? 'ON' : 'OFF'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 2. TARGET SCOPE SELECTOR (GLOBAL / COUNTRY / MEMBER) + QUICK PRESETS */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-4 sm:p-6 space-y-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2 max-w-2xl">
            <h2 className="inline-flex items-center gap-2 font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              <Globe className="h-5 w-5 bk-accent-text shrink-0" />
              <span>
                {workspaceMode === 'team' ? 'Team Scope Switchboard' : 'Master Governance Switchboard'}{' '}
                ({FEATURE_CATALOG.length} Controls)
              </span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Manage every Site Mode, Page, Feature, Function, Tool, Option &amp; Setting{' '}
              {isSuperAdmin
                ? 'globally, per country/region/area, or for any individual member.'
                : `inside your assigned country scope (${hasAllCountriesScope ? 'All Assigned Markets' : assignedCountries.join(', ')}).`}
            </p>
            <div className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-1">
              <button
                type="button"
                onClick={() => setTargetMode('market')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors min-h-[40px] ${
                  targetMode === 'market'
                    ? 'bk-active-primary'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                <Globe className="h-3.5 w-3.5" />
                {isSuperAdmin ? 'Country & Global Markets' : 'Assigned Countries'}
              </button>
              <button
                type="button"
                onClick={() => setTargetMode('user')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors min-h-[40px] ${
                  targetMode === 'user'
                    ? 'bk-active-primary'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                Specific Member ({scopedMembersList.length})
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:flex sm:items-center sm:gap-3">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bk-inset px-3 sm:px-4 py-2 text-center sm:text-right">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                ON ({activeTargetLabel})
              </p>
              <p className="font-mono-tabular text-base sm:text-lg font-bold text-emerald-700 dark:text-emerald-400">
                {enabledCount}/{FEATURE_CATALOG.length}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bk-inset px-3 sm:px-4 py-2 text-center sm:text-right">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Offline / OFF
              </p>
              <p
                className={`font-mono-tabular text-base sm:text-lg font-bold ${
                  pausedCount > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'
                }`}
              >
                {pausedCount}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bk-inset px-3 sm:px-4 py-2 text-center sm:text-right">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Overrides
              </p>
              <p className="font-mono-tabular text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                {overrideCount}
              </p>
            </div>
          </div>
        </div>

        {targetMode === 'market' ? (
          <>
            {!isSuperAdmin && (
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bk-inset px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-300">
                <ShieldCheck className="h-4 w-4 bk-primary-text shrink-0" />
                <span>
                  Team Switchboard Access: you can turn controls ON/OFF inside{' '}
                  <strong>{hasAllCountriesScope ? 'all regional countries' : assignedCountries.join(', ')}</strong>{' '}
                  and for members in those markets. <strong>GLOBAL</strong> defaults are read-only and reserved for Executive Super Admin.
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
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors min-h-[36px] ${
                      active
                        ? 'bk-active-primary'
                        : 'border border-slate-200 dark:border-slate-700 bk-inset text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {reg === 'ALL' ? `All Regions (${scopedCountriesBase.length})` : reg}
                  </button>
                );
              })}
            </div>

            {/* Searchable Country Picker + Copy Controls */}
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
              <div className="lg:col-span-4 space-y-1.5">
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Filter {countryRegionFilter === 'ALL' ? 'Markets' : countryRegionFilter} ({filteredCountriesList.length})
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
                  Target Country {isSuperAdmin ? 'or Global Default' : '(In Scope)'}
                </label>
                <select
                  value={selectedCountry}
                  onChange={(e) => setSelectedCountry(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white cursor-pointer min-h-[44px]"
                >
                  <option value="GLOBAL">
                    GLOBAL — Platform Baseline {isSuperAdmin ? '(All Countries Fallback)' : '(View Only)'}
                  </option>
                  {filteredCountriesList.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name} ({c.code}) · {c.currency}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-3 space-y-1.5">
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Copy Settings From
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
                    disabled={copying || !canToggleCurrentTarget}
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
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              <button
                type="button"
                onClick={() => setSelectedCountry('GLOBAL')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors min-h-[38px] ${
                  selectedCountry === 'GLOBAL'
                    ? 'bk-active-primary'
                    : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Globe className="h-3.5 w-3.5" />
                GLOBAL {!isSuperAdmin ? '(View)' : ''}
              </button>
              {quickCountries.map((c) => {
                const active = selectedCountry === c.code;
                const summary = countryOverrideSummary.find((s) => s.code === c.code);
                return (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => setSelectedCountry(c.code)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors min-h-[38px] ${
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

            {/* Market Overview */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    {selectedCountry === 'GLOBAL'
                      ? 'Global Baseline Preview'
                      : `${selectedCountryObj?.name} (${selectedCountry}) Market Snapshot`}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Currency: <strong className="font-mono-tabular">{marketReadiness.toolkit.defaultCurrency}</strong>
                    {' · '}Units: <strong>{marketReadiness.toolkit.landUnits[0]?.shortUnit || 'sq.ft'} / {marketReadiness.toolkit.distanceUnit}</strong>
                    {' · '}Payments: <strong>{marketReadiness.toolkit.paymentRails.map((r) => r.label.split('(')[0].trim()).slice(0, 3).join(', ')}</strong>
                  </p>
                  {selectedCountry !== 'GLOBAL' && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {marketReadiness.geoStats.regionGroup} ·{' '}
                      <strong>{marketReadiness.geoStats.statesCount}</strong> States ·{' '}
                      <strong>{marketReadiness.geoStats.citiesCount}</strong> Cities ·{' '}
                      <strong>{marketReadiness.geoStats.villagesCount}</strong> Areas ·{' '}
                      Lang: <strong className="uppercase">{selectedCountryObj?.defaultLanguage || 'en'}</strong>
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
                    {marketReadiness.configuredBrands} brands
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
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {cap.on ? 'ON' : 'OFF'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* 1-Click Presets + Multi-Country Bulk Apply */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  <strong className="text-slate-900 dark:text-white">
                    {selectedCountry === 'GLOBAL'
                      ? 'Global Default Baseline'
                      : `${selectedCountryObj?.name} (${selectedCountry})`}
                  </strong>{' '}
                  — 1-click operational presets:
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={!canManageControls}
                    onClick={() => setShowBulkApply((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[40px] disabled:opacity-50 ${
                      showBulkApply
                        ? 'bk-active-primary'
                        : 'border-slate-300 dark:border-slate-700 bk-surface text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <Layers className="h-3.5 w-3.5" />
                    {showBulkApply ? 'Hide Multi-Country Bulk' : 'Multi-Country Bulk'}
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(presetBusy) || !canToggleCurrentTarget}
                    onClick={() => void handleResetCountryOverrides()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer min-h-[40px] disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset All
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
                      disabled={Boolean(presetBusy) || !canToggleCurrentTarget}
                      onClick={() => void handleCountryPresetAction(preset.id)}
                      className={`flex flex-col justify-between gap-1.5 rounded-xl border p-3.5 text-left transition-colors cursor-pointer min-h-[76px] disabled:opacity-50 ${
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
              {showBulkApply && canManageControls && (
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
                          className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer min-h-[34px] ${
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
                        className="rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-current bk-hover-primary cursor-pointer min-h-[40px] disabled:opacity-45"
                      >
                        {bulkBusy ? 'Applying...' : `Apply ${preset.title} (${bulkSelectedCountries.length})`}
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
                  Search Member in Scope ({scopedMembersList.length})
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
                  <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    UID: {activeTargetUser.uid} · User overrides take priority over Country &amp; Global rules
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={Boolean(presetBusy) || !canToggleCurrentTarget}
                    onClick={() => void handleUserPresetAction('enable_all')}
                    className="inline-flex items-center gap-1.5 rounded-xl bk-btn-primary px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[40px] disabled:opacity-50"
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
                    disabled={Boolean(presetBusy) || !canToggleCurrentTarget}
                    onClick={() => void handleUserPresetAction('safe_restricted')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-3 py-2 text-xs font-semibold text-amber-800 dark:text-amber-300 hover:bg-amber-100 whitespace-nowrap shrink-0 cursor-pointer min-h-[40px] disabled:opacity-50"
                  >
                    Safe Read-Only
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(presetBusy) || !canToggleCurrentTarget}
                    onClick={() => void handleUserPresetAction('disable_all')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 dark:border-red-800 bk-surface px-3 py-2 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-50 whitespace-nowrap shrink-0 cursor-pointer min-h-[40px] disabled:opacity-50"
                  >
                    Disable All {FEATURE_CATALOG.length}
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(presetBusy) || !canToggleCurrentTarget}
                    onClick={() => void handleUserPresetAction('reset')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer min-h-[40px] disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset User
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* 3. WELL-ORGANIZED 39-CONTROL MATRIX (By Control Kind + Category + Search) */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-4 sm:p-6 space-y-4">
        {/* Control Kind Primary Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 border-b border-slate-200 dark:border-slate-800">
          {CONTROL_TYPE_TABS.map((tab) => {
            const active = controlTypeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setControlTypeTab(tab.id)}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors min-h-[40px] ${
                  active
                    ? 'bk-btn-primary'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {tab.label}{' '}
                <span className="font-mono-tabular opacity-80">({controlTypeCounts[tab.id]})</span>
              </button>
            );
          })}
        </div>

        {/* Domain Category + Status + Search Filters */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | FeatureCatalogCategory)}
              aria-label="Filter controls by category"
              className="rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer min-h-[42px]"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === 'ALL' ? 'All Categories' : cat}
                </option>
              ))}
            </select>

            <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bk-inset p-1">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'only_on', label: `ON (${enabledCount})` },
                  { id: 'only_off', label: `OFF (${pausedCount})` },
                  { id: 'overridden', label: `Custom (${overrideCount})` },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setSwitchStatusFilter(st.id)}
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors min-h-[34px] ${
                    switchStatusFilter === st.id
                      ? 'bk-btn-primary'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 min-h-[42px] w-full lg:w-72">
            <Search className="h-4 w-4 text-slate-400 shrink-0" />
            <input
              type="search"
              value={featureSearch}
              onChange={(e) => setFeatureSearch(e.target.value)}
              placeholder="Find page, feature, function, tool, setting..."
              className="w-full bg-transparent px-2 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none"
            />
          </div>
        </div>

        {visibleFeatures.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-xs text-slate-500 dark:text-slate-400">
            No controls match the active filters.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {visibleFeatures.map((feat) => {
              const busy = busyKey === feat.key;
              const isClearing = Boolean(feat.activeRuleId && busyKey === `clr_${feat.activeRuleId}`);
              const hasDirectOverride = Boolean(
                feat.activeRuleId &&
                  (targetMode === 'user'
                    ? feat.source === 'user'
                    : (selectedCountry === 'GLOBAL' && feat.source === 'global') ||
                      (selectedCountry !== 'GLOBAL' && feat.source === 'country'))
              );
              const isPageOrSite =
                feat.controlKind === 'Online / Offline' || feat.controlKind === 'Page';

              return (
                <div
                  key={feat.key}
                  className={`flex flex-col justify-between gap-3 rounded-xl border p-4 transition-colors sm:flex-row sm:items-start ${
                    feat.effectiveEnabled
                      ? 'border-slate-200 dark:border-slate-800 bk-inset'
                      : 'border-rose-200 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/15'
                  }`}
                >
                  <div className="min-w-0 space-y-1 flex-1">
                    <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px]">
                      <span className="font-mono-tabular font-bold uppercase tracking-wide bk-primary-text">
                        {feat.controlKind}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-500 dark:text-slate-400">{feat.category}</span>
                      {targetMode === 'user' && feat.source === 'user' && (
                        <span className="font-semibold bk-accent-text">· User Override</span>
                      )}
                      {targetMode === 'user' && feat.source !== 'user' && activeTargetUser && (
                        <span className="text-slate-500 dark:text-slate-400">
                          · Default ({activeTargetUser.countryCode})
                        </span>
                      )}
                      {targetMode === 'market' && feat.source === 'country' && (
                        <span className="font-semibold bk-accent-text">
                          · {selectedCountry} Override
                        </span>
                      )}
                      {targetMode === 'market' && feat.source === 'global' && selectedCountry !== 'GLOBAL' && (
                        <span className="text-slate-500 dark:text-slate-400">· Inherited Global</span>
                      )}
                    </p>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">{feat.label}</p>
                    <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      {feat.description}
                    </p>
                    {hasDirectOverride && canToggleCurrentTarget && feat.activeRuleId && (
                      <button
                        type="button"
                        disabled={isClearing}
                        onClick={() => void handleClearSingleOverride(feat.activeRuleId!, feat.label)}
                        className="inline-flex items-center gap-1 pt-0.5 text-[11px] font-semibold bk-primary-text hover:underline cursor-pointer disabled:opacity-50"
                      >
                        <RotateCcw className="h-3 w-3" />
                        {isClearing ? 'Resetting...' : 'Reset override to default'}
                      </button>
                    )}
                  </div>

                  <div className="flex items-center justify-end gap-2 shrink-0 pt-1 sm:pt-0">
                    <button
                      type="button"
                      disabled={busy || !canToggleCurrentTarget}
                      onClick={() => void handleToggleSingle(feat.key, !feat.effectiveEnabled)}
                      aria-label={`${feat.effectiveEnabled ? 'Turn off' : 'Turn on'} ${feat.label} for ${activeTargetLabel}`}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer min-h-[44px] transition-colors disabled:opacity-50 ${
                        feat.effectiveEnabled
                          ? 'bk-btn-primary'
                          : 'border border-rose-300 dark:border-rose-800 bk-surface text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30'
                      }`}
                    >
                      {busy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : feat.effectiveEnabled ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5" />
                      )}
                      {isPageOrSite
                        ? feat.effectiveEnabled
                          ? 'ONLINE · ON'
                          : 'OFFLINE · OFF'
                        : feat.effectiveEnabled
                        ? 'ON'
                        : 'OFF'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 4. ACTIVE COUNTRY & USER OVERRIDES SUMMARY */}
      {(countryOverrideSummary.length > 0 || userOverrideSummary.length > 0) && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-4 sm:p-6 space-y-5">
          {countryOverrideSummary.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="inline-flex items-center gap-2 font-display text-sm font-bold text-slate-900 dark:text-white">
                  <Layers className="h-4 w-4 bk-primary-text" />
                  Markets With Custom Rules ({countryOverrideSummary.length})
                </h3>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Tap any market to inspect its {FEATURE_CATALOG.length} switches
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
                    className={`flex items-center justify-between gap-2 rounded-xl border p-3 text-left transition-colors cursor-pointer min-h-[48px] ${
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
                        <span className="ml-2 font-semibold text-rose-600 dark:text-rose-400">
                          {entry.off} OFF
                        </span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {userOverrideSummary.length > 0 && (
            <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="inline-flex items-center gap-2 font-display text-sm font-bold text-slate-900 dark:text-white">
                  <UserCheck className="h-4 w-4 bk-accent-text" />
                  Members With Per-User Overrides ({userOverrideSummary.length})
                </h3>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Tap any member to inspect or reset switches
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
                    className={`flex items-center justify-between gap-2 rounded-xl border p-3 text-left transition-colors cursor-pointer min-h-[48px] ${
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
                        <span className="ml-2 font-semibold text-rose-600 dark:text-rose-400">
                          {entry.off} OFF
                        </span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 5. SUB-COUNTRY & PER-USER EXCEPTION LEDGER */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="inline-flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-white">
              <MapPin className="h-4 w-4 bk-accent-text" />
              Sub-Country &amp; Per-User Exception Ledger ({granularRules.length} rules)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Override specific states, cities, villages, islands, world regions, or members. Priority: User &gt; Island &gt; Village &gt; City &gt; State &gt; Region &gt; Country &gt; Global.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowGranularBuilder((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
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
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Control ({FEATURE_CATALOG.length})
                </label>
                <select
                  value={geoFeatureKey}
                  onChange={(e) => setGeoFeatureKey(e.target.value as FeatureKey)}
                  className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs min-h-[42px]"
                >
                  {FEATURE_CATALOG.map((f) => (
                    <option key={f.key} value={f.key}>
                      {f.controlKind}: {f.label}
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
                    if (nextScope === 'user' && scopedMembersList[0]) {
                      setGeoScopeValue(scopedMembersList[0].uid);
                    }
                  }}
                  className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs min-h-[42px]"
                >
                  <option value="state">State / Province</option>
                  <option value="city">City / Town</option>
                  <option value="village">Village / Locality</option>
                  <option value="island">Island / Special Zone</option>
                  <option value="user">Specific Member</option>
                  {isSuperAdmin && <option value="region_area">World Region Area</option>}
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
                  className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs disabled:opacity-50 min-h-[42px]"
                >
                  {(isSuperAdmin || hasAllCountriesScope
                    ? ALL_WORLD_COUNTRIES
                    : scopedCountriesBase
                  ).map((c) => (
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
                {geoScopeType === 'user' && scopedMembersList.length > 0 ? (
                  <select
                    value={geoScopeValue}
                    onChange={(e) => setGeoScopeValue(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs min-h-[42px]"
                  >
                    <option value="">Choose member...</option>
                    {scopedMembersList.map((u) => (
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
                    className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs min-h-[42px]"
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
                  className="rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs w-64 min-h-[40px]"
                />
              </div>
              <button
                type="submit"
                disabled={savingGeoRule}
                className="inline-flex items-center gap-1.5 rounded-xl bk-btn-primary px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
              >
                {savingGeoRule ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                Save Exception Rule
              </button>
            </div>
          </form>
        )}

        {granularRules.length > 0 && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Active Stored Rules ({granularRules.length})
              </p>
              <input
                type="search"
                value={geoRuleSearch}
                onChange={(e) => setGeoRuleSearch(e.target.value)}
                placeholder="Filter stored rules by country, city, user, or control..."
                className="w-full sm:w-72 rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2 text-xs min-h-[40px]"
              />
            </div>
            <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
              {granularRules.map((rule) => {
                const mutable = canMutateRule(rule);
                const matchedUser =
                  rule.scopeType === 'user'
                    ? adminAllUsers.find((u) => u.uid === rule.scopeValue)
                    : null;
                return (
                  <div
                    key={rule.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bk-inset px-4 py-2.5"
                  >
                    <div className="min-w-0 space-y-0.5 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`font-mono-tabular text-xs font-bold ${
                            rule.enabled
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {rule.enabled ? 'ON' : 'OFF'}
                        </span>
                        <span className="text-xs font-semibold text-slate-900 dark:text-white">
                          {rule.featureKey.replace(/_/g, ' ')}
                        </span>
                        <span className="font-mono-tabular text-[11px] text-slate-500">
                          · {rule.scopeType}:{' '}
                          {matchedUser
                            ? `${matchedUser.displayName} (${rule.scopeValue.slice(0, 8)}...)`
                            : rule.scopeValue}{' '}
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
                        disabled={busyKey === `rule_${rule.id}` || !mutable}
                        onClick={() => void handleToggleRuleEnabled(rule)}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-[11px] font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer min-h-[36px] disabled:opacity-45"
                      >
                        Toggle {rule.enabled ? 'OFF' : 'ON'}
                      </button>
                      <button
                        type="button"
                        disabled={busyKey === `del_${rule.id}` || !mutable}
                        onClick={() => void handleDeleteRule(rule)}
                        aria-label="Delete rule"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-red-200 dark:border-red-900 text-red-600 cursor-pointer disabled:opacity-45"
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
          Executive Super Admins govern Global defaults &amp; all markets; delegated Admin Team members with switchboard permission manage Pages, Online/Offline &amp; Switches inside their assigned countries.
        </span>
      </div>
    </section>
  );
};
