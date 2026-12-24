import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  Globe2,
  Layers,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Store,
} from 'lucide-react';
import type {
  GlobalHubId,
  TaxonomyCategory,
  TaxonomyOverrideState,
  TaxonomyStatus,
  TaxonomyVersionRecord,
} from '../types/taxonomy';
import {
  GLOBAL_TAXONOMY_STATS,
  LEGACY_MIGRATION_MAPPINGS,
  SHOP_TYPES,
  TAXONOMY_VERSION,
} from '../data/globalTaxonomy';
import { COUNTRY_COVERAGE_STATS, MEASUREMENT_UNITS } from '../data/globalCountries';
import { LISTING_FORM_SCHEMAS, SEARCH_FILTER_SCHEMAS } from '../data/dynamicSchemas';
import {
  EMPTY_TAXONOMY_OVERRIDES,
  getAllCountryConfigs,
  getAllMergedCategories,
  getAllMergedHubs,
  validateTaxonomyTree,
} from '../lib/taxonomyEngine';
import {
  fetchTaxonomyOverrides,
  fetchTaxonomyVersions,
  saveTaxonomyOverrides,
} from '../lib/taxonomyFirestore';
import { useBikay } from '../context/BikayContext';
import { checkCategoryLegalCompliance, LEGAL_ONLY_NOTICE } from '../lib/legalCompliance';

type ManagerSubTab =
  | 'hubs'
  | 'categories'
  | 'countries'
  | 'schemas'
  | 'migration'
  | 'versions';

export const AdminTaxonomyManager: React.FC = () => {
  const { userPublic, listings } = useBikay();
  const [subTab, setSubTab] = useState<ManagerSubTab>('hubs');
  const [overrides, setOverrides] = useState<TaxonomyOverrideState>(EMPTY_TAXONOMY_OVERRIDES);
  const [versions, setVersions] = useState<TaxonomyVersionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [dirty, setDirty] = useState(false);
  const [publishSummary, setPublishSummary] = useState('');

  // Filters
  const [catQuery, setCatQuery] = useState('');
  const [catHubFilter, setCatHubFilter] = useState<GlobalHubId | 'all'>('all');
  const [countryQuery, setCountryQuery] = useState('');
  const [countryStatusFilter, setCountryStatusFilter] = useState<'all' | 'priority_configured' | 'global_fallback'>('all');

  // New custom category form
  const [newCatOpen, setNewCatOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatHub, setNewCatHub] = useState<GlobalHubId>('hub_products');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [newCatSchema, setNewCatSchema] = useState('schema_product_general');

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      const [ov, vers] = await Promise.all([
        fetchTaxonomyOverrides(),
        fetchTaxonomyVersions(),
      ]);
      if (!active) return;
      setOverrides(ov);
      setVersions(vers);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  const hubs = useMemo(() => getAllMergedHubs(overrides), [overrides]);
  const categories = useMemo(() => getAllMergedCategories(overrides), [overrides]);
  const countries = useMemo(() => getAllCountryConfigs(overrides), [overrides]);
  const treeCheck = useMemo(() => validateTaxonomyTree(categories), [categories]);

  const legacyUsageCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const l of listings) {
      map[l.category] = (map[l.category] || 0) + 1;
      if (l.categoryId) map[l.categoryId] = (map[l.categoryId] || 0) + 1;
    }
    return map;
  }, [listings]);

  const filteredCategories = useMemo(() => {
    const q = catQuery.trim().toLowerCase();
    return categories.filter((c) => {
      if (catHubFilter !== 'all' && c.hubId !== catHubFilter) return false;
      if (!q) return true;
      return (
        c.id.toLowerCase().includes(q) ||
        c.localizedNames.en.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q) ||
        c.subcategories.some((s) => s.localizedNames.en.toLowerCase().includes(q))
      );
    });
  }, [categories, catQuery, catHubFilter]);

  const filteredCountries = useMemo(() => {
    const q = countryQuery.trim().toLowerCase();
    return countries.filter((c) => {
      if (countryStatusFilter !== 'all' && c.launchStatus !== countryStatusFilter) return false;
      if (!q) return true;
      return (
        c.code.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.regionGroup.toLowerCase().includes(q) ||
        c.currency.toLowerCase().includes(q)
      );
    });
  }, [countries, countryQuery, countryStatusFilter]);

  const mutateOverrides = (fn: (prev: TaxonomyOverrideState) => TaxonomyOverrideState) => {
    setOverrides((prev) => fn(prev));
    setDirty(true);
    setNotice(null);
  };

  const toggleHubStatus = (hubId: string, current: TaxonomyStatus) => {
    mutateOverrides((prev) => ({
      ...prev,
      hubOverrides: {
        ...prev.hubOverrides,
        [hubId]: {
          ...(prev.hubOverrides[hubId] || {}),
          status: current === 'active' ? 'disabled' : 'active',
        },
      },
    }));
  };

  const moveHub = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= hubs.length) return;
    const copy = [...hubs];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    mutateOverrides((prev) => {
      const nextHubOv = { ...prev.hubOverrides };
      copy.forEach((h, i) => {
        nextHubOv[h.id] = { ...(nextHubOv[h.id] || {}), sortOrder: i + 1 };
      });
      return { ...prev, hubOverrides: nextHubOv };
    });
  };

  const toggleCategoryStatus = (cat: TaxonomyCategory) => {
    const usage =
      (legacyUsageCounts[cat.id] || 0) +
      cat.legacyCategoryNames.reduce((s, n) => s + (legacyUsageCounts[n] || 0), 0);
    if (cat.status === 'active' && usage > 0) {
      setNotice({
        kind: 'err',
        text: `"${cat.localizedNames.en}" has ${usage} active listing(s). It can be disabled cleanly without deleting listings.`,
      });
    }
    mutateOverrides((prev) => ({
      ...prev,
      categoryOverrides: {
        ...prev.categoryOverrides,
        [cat.id]: {
          ...(prev.categoryOverrides[cat.id] || {}),
          status: cat.status === 'active' ? 'disabled' : 'active',
        },
      },
    }));
  };

  const handleAddCustomCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newCatName.trim();
    if (cleanName.length < 3) {
      setNotice({ kind: 'err', text: 'Category name must be at least 3 characters.' });
      return;
    }
    const legalCheck = checkCategoryLegalCompliance(cleanName, newCatDesc.trim());
    if (!legalCheck.allowed) {
      setNotice({
        kind: 'err',
        text: `Blocked by Legal-Only Policy: ${legalCheck.reasons[0]}`,
      });
      return;
    }
    const slug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const id = `cat_custom_${slug.replace(/-/g, '_')}`;
    if (categories.some((c) => c.id === id)) {
      setNotice({ kind: 'err', text: `Category ID "${id}" already exists.` });
      return;
    }
    const newCat: TaxonomyCategory = {
      id,
      slug,
      parentId: null,
      hubId: newCatHub,
      localizedNames: { en: cleanName },
      description: newCatDesc.trim() || `${cleanName} listings`,
      iconKey: 'tag',
      sortOrder: categories.filter((c) => c.hubId === newCatHub).length + 1,
      status: 'active',
      countryAvailability: { mode: 'all' },
      schemaId: newCatSchema,
      filterSchemaId: newCatSchema.replace('schema_', 'filter_'),
      relatedCategoryIds: [],
      legacyCategoryNames: [],
      subcategories: [],
    };
    mutateOverrides((prev) => ({
      ...prev,
      customCategories: [...prev.customCategories, newCat],
    }));
    setNewCatName('');
    setNewCatDesc('');
    setNewCatOpen(false);
    setNotice({ kind: 'ok', text: `Added "${cleanName}" (${id}). Click Publish Version to persist.` });
  };

  const toggleCountryFlag = (
    code: string,
    flag: 'codEnabled' | 'escrowEnabled' | 'jobsHubEnabled' | 'servicesHubEnabled' | 'communityFreeEnabled' | 'regulatedFinancialServicesEnabled'
  ) => {
    const cur = countries.find((c) => c.code === code);
    if (!cur) return;
    mutateOverrides((prev) => ({
      ...prev,
      countryOverrides: {
        ...prev.countryOverrides,
        [code]: {
          ...(prev.countryOverrides[code] || {}),
          featureFlags: {
            ...cur.featureFlags,
            ...(prev.countryOverrides[code]?.featureFlags || {}),
            [flag]: !cur.featureFlags[flag],
          },
        },
      },
    }));
  };

  const handlePublish = async () => {
    setSaving(true);
    setNotice(null);
    const res = await saveTaxonomyOverrides(
      overrides,
      userPublic?.uid || 'admin',
      publishSummary || `Admin taxonomy update (${new Date().toISOString().slice(0, 10)})`
    );
    setSaving(false);
    if (res.ok) {
      setDirty(false);
      setPublishSummary('');
      setNotice({ kind: 'ok', text: `Published taxonomy version ${res.versionId} to Firestore.` });
      const vers = await fetchTaxonomyVersions();
      setVersions(vers);
    } else {
      setNotice({ kind: 'err', text: res.error || 'Could not publish taxonomy.' });
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify({ version: overrides.version, hubs, categories, countriesCount: countries.length, overrides }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bikay-taxonomy-${TAXONOMY_VERSION}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const tabs: Array<{ id: ManagerSubTab; label: string }> = [
    { id: 'hubs', label: `Hubs (${hubs.length})` },
    { id: 'categories', label: `Categories (${categories.length})` },
    { id: 'countries', label: `Countries (${countries.length})` },
    { id: 'schemas', label: `Schemas (${Object.keys(LISTING_FORM_SCHEMAS).length})` },
    { id: 'migration', label: `Migration & Shops` },
    { id: 'versions', label: `Versions` },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Global Taxonomy & Country Manager
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            Baseline v{TAXONOMY_VERSION} · {GLOBAL_TAXONOMY_STATS.hubs} hubs · {GLOBAL_TAXONOMY_STATS.categories} categories · {GLOBAL_TAXONOMY_STATS.subcategories} subcategories · {GLOBAL_TAXONOMY_STATS.productTypes} product types · {COUNTRY_COVERAGE_STATS.totalIsoCountries} ISO countries
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={handlePublish}
            disabled={saving || !treeCheck.valid}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-slate-900 dark:bg-sky-600 text-white hover:bg-slate-800 dark:hover:bg-sky-500 disabled:opacity-50 whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Publishing...' : dirty ? 'Publish Changes' : 'Sync Version'}
          </button>
        </div>
      </div>

      {/* Integrity strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-xs">
        <div className="flex items-center gap-2">
          {treeCheck.valid ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span className="text-slate-700 dark:text-slate-200">
            {treeCheck.valid
              ? 'Tree integrity OK · Legal categories only · No duplicates, circular refs, or prohibited entries.'
              : `Integrity issues detected: ${treeCheck.duplicateIds.length} duplicate IDs, ${treeCheck.circularIds.length} circular refs, ${treeCheck.prohibitedIds.length} prohibited/illegal items.`}
          </span>
        </div>
        <span className="text-slate-500 dark:text-slate-400 tabular-nums">
          {COUNTRY_COVERAGE_STATS.priorityConfigured} priority · {COUNTRY_COVERAGE_STATS.globalFallback} global fallback
        </span>
      </div>

      {/* Global legal-only policy reminder */}
      <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 text-xs text-emerald-900 dark:text-emerald-200">
        <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
        <span>{LEGAL_ONLY_NOTICE}</span>
      </div>

      {notice && (
        <div
          className={`px-3 py-2 rounded-lg border text-xs ${
            notice.kind === 'ok'
              ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
              : 'border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Sub-navigation */}
      <div className="flex items-center gap-1 overflow-x-auto pb-1 border-b border-slate-200 dark:border-slate-800">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`px-3 py-2 text-xs font-medium rounded-t-lg whitespace-nowrap shrink-0 border-b-2 transition-colors ${
              subTab === t.id
                ? 'border-sky-600 text-sky-700 dark:text-sky-400 bg-sky-50/50 dark:bg-sky-950/30'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400 inline-flex items-center gap-2">
          <RefreshCw className="w-4 h-4 animate-spin" />
          Loading taxonomy configuration...
        </div>
      ) : (
        <>
          {/* HUBS */}
          {subTab === 'hubs' && (
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-2.5 px-3 font-medium">Order</th>
                    <th className="py-2.5 px-3 font-medium">Hub</th>
                    <th className="py-2.5 px-3 font-medium">Permanent ID</th>
                    <th className="py-2.5 px-3 font-medium text-right">Categories</th>
                    <th className="py-2.5 px-3 font-medium">Status</th>
                    <th className="py-2.5 px-3 font-medium text-right">Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {hubs.map((hub, idx) => {
                    const catCount = categories.filter((c) => c.hubId === hub.id).length;
                    return (
                      <tr key={hub.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                        <td className="py-2.5 px-3 tabular-nums text-slate-600 dark:text-slate-400">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-slate-100">
                          {hub.localizedNames.en}
                          <div className="text-[11px] font-normal text-slate-500 dark:text-slate-400 truncate max-w-xs">
                            {hub.localizedNames.ur || hub.slug}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {hub.id}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums text-slate-700 dark:text-slate-300">
                          {catCount}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className={hub.status === 'active' ? 'text-emerald-700 dark:text-emerald-400 font-medium' : 'text-slate-400'}>
                            {hub.status === 'active' ? 'Active' : 'Disabled'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            aria-label="Move hub up"
                            disabled={idx === 0}
                            onClick={() => moveHub(idx, -1)}
                            className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white disabled:opacity-30"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label="Move hub down"
                            disabled={idx === hubs.length - 1}
                            onClick={() => moveHub(idx, 1)}
                            className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white disabled:opacity-30"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleHubStatus(hub.id, hub.status)}
                            className="ml-2 px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                          >
                            {hub.status === 'active' ? 'Disable' : 'Enable'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* CATEGORIES */}
          {subTab === 'categories' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[220px]">
                  <div className="relative flex-1 max-w-xs">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={catQuery}
                      onChange={(e) => setCatQuery(e.target.value)}
                      placeholder="Search category ID, name or subcategory..."
                      className="w-full min-h-[36px] pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <select
                    value={catHubFilter}
                    onChange={(e) => setCatHubFilter(e.target.value as GlobalHubId | 'all')}
                    className="min-h-[36px] px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  >
                    <option value="all">All Hubs</option>
                    {hubs.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.localizedNames.en}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => setNewCatOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-sky-600 text-white hover:bg-sky-500 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Category
                </button>
              </div>

              {newCatOpen && (
                <form
                  onSubmit={handleAddCustomCategory}
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60"
                >
                  <input
                    type="text"
                    required
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder="Category name"
                    className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  />
                  <select
                    value={newCatHub}
                    onChange={(e) => setNewCatHub(e.target.value as GlobalHubId)}
                    className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  >
                    {hubs.map((h) => (
                      <option key={h.id} value={h.id}>{h.localizedNames.en}</option>
                    ))}
                  </select>
                  <select
                    value={newCatSchema}
                    onChange={(e) => setNewCatSchema(e.target.value)}
                    className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  >
                    {Object.values(LISTING_FORM_SCHEMAS).map((s) => (
                      <option key={s.id} value={s.id}>{s.id}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={newCatDesc}
                    onChange={(e) => setNewCatDesc(e.target.value)}
                    placeholder="Short description"
                    className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="submit"
                    className="px-3 py-2 text-xs font-medium rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900"
                  >
                    Create
                  </button>
                </form>
              )}

              <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="py-2.5 px-3 font-medium">Category</th>
                      <th className="py-2.5 px-3 font-medium">Hub</th>
                      <th className="py-2.5 px-3 font-medium">Schema</th>
                      <th className="py-2.5 px-3 font-medium text-right">Subs / Types</th>
                      <th className="py-2.5 px-3 font-medium text-right">Listings</th>
                      <th className="py-2.5 px-3 font-medium">Status</th>
                      <th className="py-2.5 px-3 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredCategories.map((cat) => {
                      const ptCount = cat.subcategories.reduce((s, x) => s + x.productTypes.length, 0);
                      const usage =
                        (legacyUsageCounts[cat.id] || 0) +
                        cat.legacyCategoryNames.reduce((s, n) => s + (legacyUsageCounts[n] || 0), 0);
                      return (
                        <tr key={cat.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                          <td className="py-2 px-3">
                            <div className="font-medium text-slate-900 dark:text-slate-100">
                              {cat.localizedNames.en}
                              {cat.allowFreePrice && <span className="ml-1.5 text-[11px] font-normal text-sky-600 dark:text-sky-400">· Free $0</span>}
                            </div>
                            <div className="font-mono text-[10px] text-slate-400">{cat.id}</div>
                          </td>
                          <td className="py-2 px-3 text-slate-600 dark:text-slate-400">{cat.hubId.replace('hub_', '')}</td>
                          <td className="py-2 px-3 font-mono text-[11px] text-slate-500 dark:text-slate-400">{cat.schemaId}</td>
                          <td className="py-2 px-3 text-right tabular-nums text-slate-700 dark:text-slate-300">
                            {cat.subcategories.length} / {ptCount}
                          </td>
                          <td className="py-2 px-3 text-right tabular-nums text-slate-700 dark:text-slate-300">
                            {usage}
                          </td>
                          <td className="py-2 px-3">
                            <span className={cat.status === 'active' ? 'text-emerald-700 dark:text-emerald-400 font-medium' : 'text-slate-400'}>
                              {cat.status}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => toggleCategoryStatus(cat)}
                              className="px-2.5 py-1 text-xs rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              {cat.status === 'active' ? 'Disable' : 'Enable'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* COUNTRIES */}
          {subTab === 'countries' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 max-w-xs">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={countryQuery}
                    onChange={(e) => setCountryQuery(e.target.value)}
                    placeholder="Search ISO code, country, currency..."
                    className="w-full min-h-[36px] pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <select
                  value={countryStatusFilter}
                  onChange={(e) => setCountryStatusFilter(e.target.value as 'all' | 'priority_configured' | 'global_fallback')}
                  className="min-h-[36px] px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                >
                  <option value="all">All ISO Countries ({countries.length})</option>
                  <option value="priority_configured">Priority Local ({COUNTRY_COVERAGE_STATS.priorityConfigured})</option>
                  <option value="global_fallback">Global Fallback ({COUNTRY_COVERAGE_STATS.globalFallback})</option>
                </select>
              </div>

              <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="py-2.5 px-3 font-medium">Country</th>
                      <th className="py-2.5 px-3 font-medium">Currency / Lang</th>
                      <th className="py-2.5 px-3 font-medium">Default Unit</th>
                      <th className="py-2.5 px-3 font-medium">Status</th>
                      <th className="py-2.5 px-3 font-medium">Compliance</th>
                      <th className="py-2.5 px-3 font-medium">Feature Flags</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredCountries.slice(0, 60).map((c) => (
                      <tr key={c.code} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                        <td className="py-2 px-3">
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {c.flag} {c.name} <span className="font-mono text-[11px] text-slate-400">{c.code}</span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">{c.regionGroup}</div>
                        </td>
                        <td className="py-2 px-3 tabular-nums text-slate-700 dark:text-slate-300">
                          {c.currency} · {c.languages.join(', ')}
                        </td>
                        <td className="py-2 px-3 text-slate-600 dark:text-slate-400">
                          {MEASUREMENT_UNITS[c.defaultAreaUnit]?.shortLabel || c.defaultAreaUnit}
                        </td>
                        <td className="py-2 px-3">
                          <span className={c.launchStatus === 'priority_configured' ? 'text-sky-700 dark:text-sky-400 font-medium' : 'text-slate-500 dark:text-slate-400'}>
                            {c.launchStatus === 'priority_configured' ? 'Priority' : 'Fallback'}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-[11px] text-slate-600 dark:text-slate-400">
                          {c.complianceReviewStatus.replace(/_/g, ' ')}
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap space-x-1.5">
                          <button
                            type="button"
                            onClick={() => toggleCountryFlag(c.code, 'codEnabled')}
                            className={`px-2 py-0.5 text-[11px] rounded border ${c.featureFlags.codEnabled ? 'border-emerald-300 text-emerald-700 dark:text-emerald-400' : 'border-slate-200 dark:border-slate-700 text-slate-400'}`}
                          >
                            COD
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleCountryFlag(c.code, 'jobsHubEnabled')}
                            className={`px-2 py-0.5 text-[11px] rounded border ${c.featureFlags.jobsHubEnabled ? 'border-emerald-300 text-emerald-700 dark:text-emerald-400' : 'border-slate-200 dark:border-slate-700 text-slate-400'}`}
                          >
                            Jobs
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleCountryFlag(c.code, 'communityFreeEnabled')}
                            className={`px-2 py-0.5 text-[11px] rounded border ${c.featureFlags.communityFreeEnabled ? 'border-emerald-300 text-emerald-700 dark:text-emerald-400' : 'border-slate-200 dark:border-slate-700 text-slate-400'}`}
                          >
                            Free
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {filteredCountries.length > 60 && (
                  <p className="p-2.5 text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800">
                    Showing first 60 of {filteredCountries.length} ISO countries. Use search to inspect any specific country.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* SCHEMAS */}
          {subTab === 'schemas' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {Object.values(LISTING_FORM_SCHEMAS).map((schema) => {
                const filterSchema = SEARCH_FILTER_SCHEMAS[schema.id.replace('schema_', 'filter_')];
                return (
                  <div key={schema.id} className="border border-slate-200 dark:border-slate-800 rounded-lg p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">{schema.title}</span>
                      </div>
                      <span className="font-mono text-[10px] text-slate-400">v{schema.version}</span>
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-400">
                      Form fields: {schema.fields.map((f) => f.id).join(', ')}
                    </div>
                    {schema.countryOverrides && schema.countryOverrides.length > 0 && (
                      <div className="text-[11px] text-amber-700 dark:text-amber-400">
                        Country overrides: {schema.countryOverrides.map((o) => `${o.countryCode} (+${o.addFields?.length || 0})`).join(', ')}
                      </div>
                    )}
                    {filterSchema && (
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800 pt-1.5">
                        Filters: {filterSchema.filters.map((f) => f.fieldId).join(', ')}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* MIGRATION & SHOP TYPES */}
          {subTab === 'migration' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-2 inline-flex items-center gap-1.5">
                  <Store className="w-3.5 h-3.5 text-sky-600" />
                  Global Shop Types ({SHOP_TYPES.length})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {SHOP_TYPES.map((st) => (
                    <div key={st.id} className="border border-slate-200 dark:border-slate-800 rounded-lg p-2.5 text-xs">
                      <div className="font-medium text-slate-900 dark:text-slate-100">{st.localizedNames.en}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {st.allowedHubIds.length} hubs · {st.requiresBusinessVerification ? 'Verification required' : 'Standard'}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-2 inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  Legacy Category Migration Map ({GLOBAL_TAXONOMY_STATS.legacyCategoriesMapped} categories · {GLOBAL_TAXONOMY_STATS.legacySubcategoriesMapped} subcategories)
                </h3>
                <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="py-2 px-3 font-medium">Legacy Category</th>
                        <th className="py-2 px-3 font-medium">Target Hub</th>
                        <th className="py-2 px-3 font-medium">Target Category ID</th>
                        <th className="py-2 px-3 font-medium">Strategy</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {LEGACY_MIGRATION_MAPPINGS.filter((m) => !m.legacySubcategory).map((m) => (
                        <tr key={m.legacyCategory}>
                          <td className="py-2 px-3 font-medium text-slate-900 dark:text-slate-100">{m.legacyCategory}</td>
                          <td className="py-2 px-3 font-mono text-[11px] text-slate-500 dark:text-slate-400">{m.targetHubId}</td>
                          <td className="py-2 px-3 font-mono text-[11px] text-sky-700 dark:text-sky-400">{m.targetCategoryId}</td>
                          <td className="py-2 px-3 text-slate-600 dark:text-slate-400">{m.strategy}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* VERSIONS */}
          {subTab === 'versions' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={publishSummary}
                  onChange={(e) => setPublishSummary(e.target.value)}
                  placeholder="Optional change summary for next version snapshot..."
                  className="flex-1 min-w-[220px] px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={handlePublish}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-sky-600 text-white hover:bg-sky-500"
                >
                  <Globe2 className="w-3.5 h-3.5" />
                  Save Snapshot
                </button>
              </div>
              {versions.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
                  No published Firestore version snapshots yet. Running cleanly on bundled v{TAXONOMY_VERSION} baseline.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
                  {versions.map((v) => (
                    <div key={v.version} className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div>
                        <span className="font-mono font-medium text-slate-900 dark:text-slate-100">{v.version}</span>
                        <span className="ml-2 text-slate-500 dark:text-slate-400">{v.summary}</span>
                      </div>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {v.hubsCount} hubs · {v.categoriesCount} cats · {v.countriesCount} countries · {new Date(v.updatedAt).toLocaleDateString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
