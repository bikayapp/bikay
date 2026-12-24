/**
 * @fileoverview Pure Reusable Resolution Engine for BIKAY Global Marketplace
 * Worldwide Category System v4.0.
 *
 * Single source of truth merging bundled v4 taxonomy with optional Firestore
 * admin overrides. Handles country availability, localization + RTL, circular
 * tree validation, measurement conversions, dynamic form/filter resolution,
 * lossless legacy mapping, and dynamic attribute filtering.
 */

import type { Listing, ListingCategory, MarketplaceVertical, Shop } from '../types/marketplace';
import type {
  CountryAvailabilityRule,
  CountryConfig,
  DynamicFieldDef,
  GlobalHub,
  GlobalHubId,
  LocalizedTextMap,
  MeasurementUnitId,
  SearchFilterDef,
  ShopTypeDef,
  TaxonomyCategory,
  TaxonomyOverrideState,
  TaxonomyProductType,
  TaxonomySubcategory,
} from '../types/taxonomy';
import {
  ALL_COUNTRY_CONFIGS,
  COUNTRY_CONFIG_MAP,
  MEASUREMENT_UNITS,
} from '../data/globalCountries';
import {
  GLOBAL_CATEGORIES,
  GLOBAL_HUBS,
  LEGACY_MIGRATION_MAPPINGS,
  SHOP_TYPES,
  TAXONOMY_VERSION,
} from '../data/globalTaxonomy';
import {
  LISTING_FORM_SCHEMAS,
  SCHEMA_VERSION,
  SEARCH_FILTER_SCHEMAS,
} from '../data/dynamicSchemas';
import { checkCategoryLegalCompliance } from './legalCompliance';

export const EMPTY_TAXONOMY_OVERRIDES: TaxonomyOverrideState = {
  version: TAXONOMY_VERSION,
  updatedAt: 0,
  hubOverrides: {},
  categoryOverrides: {},
  customCategories: [],
  countryOverrides: {},
  subcategoryOverrides: {},
  customProductTypes: [],
};

const RTL_LANGUAGES = new Set(['ar', 'ur', 'fa', 'ps', 'he']);

export function isRtlLanguage(lang?: string): boolean {
  if (!lang) return false;
  return RTL_LANGUAGES.has(lang.toLowerCase().split('-')[0]);
}

export function resolveLocalizedLabel(
  map: LocalizedTextMap | undefined,
  lang?: string,
  fallback = ''
): string {
  if (!map) return fallback;
  const code = (lang || 'en').toLowerCase().split('-')[0] as keyof LocalizedTextMap;
  return map[code] || map.en || fallback;
}

export function isAvailableInCountry(
  rule: CountryAvailabilityRule | undefined,
  countryCode: string
): boolean {
  if (!rule) return true;
  const upper = (countryCode || '').toUpperCase();
  if (rule.mode === 'allowlist') {
    return Array.isArray(rule.includeCodes) && rule.includeCodes.includes(upper);
  }
  if (Array.isArray(rule.excludeCodes) && rule.excludeCodes.includes(upper)) {
    return false;
  }
  return true;
}

// =========================================================================
// COUNTRY CONFIG & MEASUREMENT CONVERSION ENGINE
// =========================================================================

export function resolveCountryConfig(
  countryCode: string,
  overrides?: TaxonomyOverrideState | null
): CountryConfig {
  const upper = (countryCode || 'PK').toUpperCase();
  const base = COUNTRY_CONFIG_MAP[upper] || COUNTRY_CONFIG_MAP.US || ALL_COUNTRY_CONFIGS[0];
  const ov = overrides?.countryOverrides?.[upper];
  if (!ov) return base;
  return {
    ...base,
    ...ov,
    featureFlags: {
      ...base.featureFlags,
      ...(ov.featureFlags || {}),
    },
    categoryOverrides: ov.categoryOverrides ?? base.categoryOverrides,
    priorityCategoryIds: ov.priorityCategoryIds ?? base.priorityCategoryIds,
  };
}

export function getAllCountryConfigs(overrides?: TaxonomyOverrideState | null): CountryConfig[] {
  if (!overrides?.countryOverrides || Object.keys(overrides.countryOverrides).length === 0) {
    return ALL_COUNTRY_CONFIGS;
  }
  return ALL_COUNTRY_CONFIGS.map((c) => resolveCountryConfig(c.code, overrides));
}

export function convertMeasurement(
  value: number,
  fromUnit: MeasurementUnitId,
  toUnit: MeasurementUnitId
): number {
  if (!Number.isFinite(value)) return 0;
  if (fromUnit === toUnit) return value;
  const from = MEASUREMENT_UNITS[fromUnit];
  const to = MEASUREMENT_UNITS[toUnit];
  if (!from || !to || from.dimension !== to.dimension) return value;
  const inBase = value * from.toBaseFactor;
  return Math.round((inBase / to.toBaseFactor) * 1000) / 1000;
}

export function formatMeasurement(
  value: number,
  unit: MeasurementUnitId,
  locale?: string
): string {
  const meta = MEASUREMENT_UNITS[unit];
  if (!meta || !Number.isFinite(value)) return '';
  try {
    const formatted = new Intl.NumberFormat(locale || undefined, {
      maximumFractionDigits: value >= 100 ? 0 : 2,
    }).format(value);
    return `${formatted} ${meta.shortLabel}`;
  } catch {
    return `${value.toFixed(value >= 100 ? 0 : 2)} ${meta.shortLabel}`;
  }
}

// =========================================================================
// HUBS, CATEGORIES, SUBCATEGORIES & PRODUCT TYPES
// =========================================================================

export function getAllMergedHubs(overrides?: TaxonomyOverrideState | null): GlobalHub[] {
  const merged = GLOBAL_HUBS.map((hub) => {
    const ov = overrides?.hubOverrides?.[hub.id];
    if (!ov) return hub;
    return {
      ...hub,
      ...ov,
      localizedNames: ov.localizedNames ? { ...hub.localizedNames, ...ov.localizedNames } : hub.localizedNames,
    };
  });
  return merged.sort((a, b) => a.sortOrder - b.sortOrder);
}

export function getEnabledHubsForCountry(
  countryCode: string,
  overrides?: TaxonomyOverrideState | null
): GlobalHub[] {
  const country = resolveCountryConfig(countryCode, overrides);
  const priorityOrder = new Map(country.priorityHubIds.map((id, i) => [id, i]));
  return getAllMergedHubs(overrides)
    .filter((hub) => {
      if (hub.status !== 'active') return false;
      if (!isAvailableInCountry(hub.countryAvailability, country.code)) return false;
      if (hub.id === 'hub_jobs' && !country.featureFlags.jobsHubEnabled) return false;
      if (hub.id === 'hub_services' && !country.featureFlags.servicesHubEnabled) return false;
      if (hub.id === 'hub_community' && !country.featureFlags.communityFreeEnabled) return false;
      return true;
    })
    .sort((a, b) => {
      const pa = priorityOrder.get(a.id) ?? 99;
      const pb = priorityOrder.get(b.id) ?? 99;
      return pa !== pb ? pa - pb : a.sortOrder - b.sortOrder;
    });
}

export function getAllMergedCategories(overrides?: TaxonomyOverrideState | null): TaxonomyCategory[] {
  const custom = overrides?.customCategories || [];
  const customPtBySub = new Map<string, TaxonomyProductType[]>();
  for (const pt of overrides?.customProductTypes || []) {
    const arr = customPtBySub.get(pt.subcategoryId) || [];
    arr.push(pt);
    customPtBySub.set(pt.subcategoryId, arr);
  }

  const base = [...GLOBAL_CATEGORIES, ...custom].map((cat) => {
    const ov = overrides?.categoryOverrides?.[cat.id];
    const subs = cat.subcategories.map((sub) => {
      const subOv = overrides?.subcategoryOverrides?.[sub.id];
      const extraPts = customPtBySub.get(sub.id) || [];
      return {
        ...sub,
        status: subOv?.status ?? sub.status,
        sortOrder: subOv?.sortOrder ?? sub.sortOrder,
        localizedNames: subOv?.labelEn
          ? { ...sub.localizedNames, en: subOv.labelEn }
          : sub.localizedNames,
        productTypes: extraPts.length > 0 ? [...sub.productTypes, ...extraPts] : sub.productTypes,
      };
    });

    return {
      ...cat,
      ...(ov || {}),
      localizedNames: ov?.localizedNames
        ? { ...cat.localizedNames, ...ov.localizedNames }
        : cat.localizedNames,
      subcategories: subs.sort((a, b) => a.sortOrder - b.sortOrder),
    };
  });

  // Deduplicate by id (last wins never happens silently, validateTaxonomyTree also flags duplicates)
  const seen = new Set<string>();
  const unique: TaxonomyCategory[] = [];
  for (const c of base) {
    if (seen.has(c.id)) continue;
    seen.add(c.id);
    unique.push(c);
  }
  return unique.sort((a, b) => a.sortOrder - b.sortOrder);
}

export function getCategoriesForHub(
  hubId: GlobalHubId,
  countryCode: string,
  overrides?: TaxonomyOverrideState | null
): TaxonomyCategory[] {
  const country = resolveCountryConfig(countryCode, overrides);
  const ovMap = new Map(country.categoryOverrides.map((o) => [o.categoryId, o]));
  const priMap = new Map(country.priorityCategoryIds.map((id, i) => [id, i]));

  return getAllMergedCategories(overrides)
    .filter((cat) => cat.hubId === hubId)
    .filter((cat) => {
      if (cat.status !== 'active') return false;
      const cOv = ovMap.get(cat.id);
      if (cOv && cOv.enabled === false) return false;
      return isAvailableInCountry(cat.countryAvailability, country.code);
    })
    .map((cat) => {
      const cOv = ovMap.get(cat.id);
      if (!cOv) return cat;
      return {
        ...cat,
        sortOrder: cOv.sortOrder ?? cat.sortOrder,
        localizedNames: cOv.localName ? { ...cat.localizedNames, ...cOv.localName } : cat.localizedNames,
      };
    })
    .sort((a, b) => {
      const pa = priMap.get(a.id) ?? 999;
      const pb = priMap.get(b.id) ?? 999;
      return pa !== pb ? pa - pb : a.sortOrder - b.sortOrder;
    });
}

export function getCategoryById(
  categoryId: string | undefined,
  countryCode?: string,
  overrides?: TaxonomyOverrideState | null
): TaxonomyCategory | undefined {
  if (!categoryId) return undefined;
  const cat = getAllMergedCategories(overrides).find((c) => c.id === categoryId);
  if (!cat || !countryCode) return cat;
  const country = resolveCountryConfig(countryCode, overrides);
  const cOv = country.categoryOverrides.find((o) => o.categoryId === categoryId);
  if (!cOv) return cat;
  return {
    ...cat,
    localizedNames: cOv.localName ? { ...cat.localizedNames, ...cOv.localName } : cat.localizedNames,
  };
}

export function getSubcategoriesForCategoryId(
  categoryId: string | undefined,
  countryCode: string,
  overrides?: TaxonomyOverrideState | null
): TaxonomySubcategory[] {
  const cat = getCategoryById(categoryId, countryCode, overrides);
  if (!cat) return [];
  return cat.subcategories.filter(
    (s) => s.status === 'active' && isAvailableInCountry(s.countryAvailability, countryCode)
  );
}

export function getProductTypesForSubcategory(
  categoryId: string | undefined,
  subcategoryId: string | undefined,
  countryCode: string,
  overrides?: TaxonomyOverrideState | null
): TaxonomyProductType[] {
  if (!categoryId || !subcategoryId) return [];
  const sub = getSubcategoriesForCategoryId(categoryId, countryCode, overrides).find(
    (s) => s.id === subcategoryId
  );
  if (!sub) return [];
  return sub.productTypes.filter(
    (p) => p.status === 'active' && isAvailableInCountry(p.countryAvailability, countryCode)
  );
}

export function getRelatedCategories(
  categoryId: string | undefined,
  countryCode: string,
  overrides?: TaxonomyOverrideState | null
): TaxonomyCategory[] {
  const cat = getCategoryById(categoryId, countryCode, overrides);
  if (!cat) return [];
  return cat.relatedCategoryIds
    .map((id) => getCategoryById(id, countryCode, overrides))
    .filter((c): c is TaxonomyCategory => Boolean(c && c.status === 'active'));
}

export function getShopTypesForCountry(countryCode: string): ShopTypeDef[] {
  const upper = (countryCode || 'PK').toUpperCase();
  return SHOP_TYPES.filter(
    (st) => !st.countryCodes || st.countryCodes.includes(upper)
  );
}

// =========================================================================
// LEGACY <-> GLOBAL TAXONOMY COMPATIBILITY (100% NON-DESTRUCTIVE)
// =========================================================================

const LEGACY_CAT_MAP = new Map<string, { hubId: GlobalHubId; categoryId: string }>();
const LEGACY_SUB_MAP = new Map<string, { hubId: GlobalHubId; categoryId: string; subcategoryId?: string }>();
for (const m of LEGACY_MIGRATION_MAPPINGS) {
  if (!m.legacySubcategory) {
    LEGACY_CAT_MAP.set(m.legacyCategory, { hubId: m.targetHubId, categoryId: m.targetCategoryId });
  } else {
    LEGACY_SUB_MAP.set(`${m.legacyCategory}::${m.legacySubcategory}`, {
      hubId: m.targetHubId,
      categoryId: m.targetCategoryId,
      subcategoryId: m.targetSubcategoryId,
    });
  }
}

export function mapLegacyCategoryToTaxonomy(
  categoryName: string,
  subcategoryName?: string
): { hubId: GlobalHubId; categoryId: string; subcategoryId?: string } {
  if (subcategoryName) {
    const subHit = LEGACY_SUB_MAP.get(`${categoryName}::${subcategoryName}`);
    if (subHit) return subHit;
  }
  return LEGACY_CAT_MAP.get(categoryName) || { hubId: 'hub_products', categoryId: 'cat_computers_electronics' };
}

export function mapLegacyListingToTaxonomy(listing: Listing): {
  hubId: GlobalHubId;
  categoryId: string;
  subcategoryId?: string;
  productTypeId?: string;
} {
  if (listing.categoryId && listing.hubId) {
    return {
      hubId: listing.hubId,
      categoryId: listing.categoryId,
      subcategoryId: listing.subcategoryId,
      productTypeId: listing.productTypeId,
    };
  }
  return mapLegacyCategoryToTaxonomy(listing.category, listing.subcategory);
}

/**
 * Resolves a global (hubId, categoryId) back to the legacy Firestore allowlisted
 * (vertical, category) so writes remain 100% compatible with existing rules.
 */
export function mapTaxonomyToLegacyVerticalAndCategory(
  hubId: GlobalHubId,
  categoryId: string
): { vertical: MarketplaceVertical; category: ListingCategory } {
  const hub = GLOBAL_HUBS.find((h) => h.id === hubId);
  const cat = GLOBAL_CATEGORIES.find((c) => c.id === categoryId);
  const legacyCat = cat?.legacyCategoryNames?.[0];
  if (legacyCat) {
    if (hubId === 'hub_real_estate') {
      return { vertical: 'real_estate', category: legacyCat as ListingCategory };
    }
    if (hubId === 'hub_motors') {
      return { vertical: 'auto', category: legacyCat as ListingCategory };
    }
    return { vertical: 'products', category: legacyCat as ListingCategory };
  }
  if (hubId === 'hub_motors') return { vertical: 'auto', category: 'Cars & Sedans' };
  if (hubId === 'hub_real_estate') return { vertical: 'real_estate', category: 'Houses & Villas' };
  if (hubId === 'hub_jobs') return { vertical: 'products', category: 'Jobs & Freelance' };
  if (hubId === 'hub_services') return { vertical: 'products', category: 'Services & Repairs' };
  if (hubId === 'hub_business') return { vertical: 'products', category: 'Business & Industrial' };
  if (hubId === 'hub_agriculture') return { vertical: 'products', category: 'Agriculture & Solar' };
  return { vertical: hub?.legacyVertical || 'products', category: 'Electronics' };
}

// =========================================================================
// DYNAMIC FORM & SEARCH FILTER SCHEMA ENGINE
// =========================================================================

export function resolveListingFormSchema(
  categoryId: string | undefined,
  countryCode: string,
  overrides?: TaxonomyOverrideState | null
): { schemaId: string; version: string; title: string; fields: DynamicFieldDef[] } {
  const cat = getCategoryById(categoryId, countryCode, overrides);
  const schemaId = cat?.schemaId || 'schema_product_general';
  const base = LISTING_FORM_SCHEMAS[schemaId] || LISTING_FORM_SCHEMAS.schema_product_general;
  const upper = (countryCode || 'PK').toUpperCase();

  let fields = base.fields.map((f) => ({ ...f }));
  const override = base.countryOverrides?.find((o) => o.countryCode === upper);
  if (override) {
    if (override.hideFieldIds?.length) {
      const hidden = new Set(override.hideFieldIds);
      fields = fields.filter((f) => !hidden.has(f.id));
    }
    if (override.overrideFields) {
      fields = fields.map((f) =>
        override.overrideFields?.[f.id] ? { ...f, ...override.overrideFields[f.id] } : f
      );
    }
    if (override.addFields?.length) {
      fields = [...fields, ...override.addFields];
    }
  }

  fields = fields
    .filter((f) => f.visibleInForm && (!f.countryCodes || f.countryCodes.includes(upper)))
    .sort((a, b) => a.sortOrder - b.sortOrder);

  return { schemaId: base.id, version: base.version || SCHEMA_VERSION, title: base.title, fields };
}

export function shouldShowDynamicField(
  field: DynamicFieldDef,
  values: Record<string, string | number | boolean>
): boolean {
  if (!field.showWhen) return true;
  const actual = values[field.showWhen.fieldId];
  if (field.showWhen.equals !== undefined) return actual === field.showWhen.equals;
  if (field.showWhen.in) return field.showWhen.in.includes(actual as string | number | boolean);
  return true;
}

export function resolveSearchFilterSchema(
  categoryId: string | undefined,
  hubId: GlobalHubId | undefined,
  countryCode: string,
  overrides?: TaxonomyOverrideState | null
): SearchFilterDef[] {
  const upper = (countryCode || 'PK').toUpperCase();
  let filterSchemaId = 'filter_product_general';
  if (categoryId) {
    const cat = getCategoryById(categoryId, upper, overrides);
    if (cat?.filterSchemaId) filterSchemaId = cat.filterSchemaId;
  } else if (hubId) {
    const first = getCategoriesForHub(hubId, upper, overrides)[0];
    if (first?.filterSchemaId) filterSchemaId = first.filterSchemaId;
  }
  const schema = SEARCH_FILTER_SCHEMAS[filterSchemaId] || SEARCH_FILTER_SCHEMAS.filter_product_general;
  return schema.filters
    .filter((f) => !f.countryCodes || f.countryCodes.includes(upper))
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export function validateDynamicAttributes(
  fields: DynamicFieldDef[],
  values: Record<string, string | number | boolean>
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const field of fields) {
    if (!shouldShowDynamicField(field, values)) continue;
    const raw = values[field.id];
    const empty = raw === undefined || raw === null || String(raw).trim() === '';
    if (field.required && field.type !== 'area_with_unit' && empty) {
      errors[field.id] = `${field.label.en} is required.`;
      continue;
    }
    if (empty) continue;
    if (field.type === 'number') {
      const n = Number(raw);
      if (!Number.isFinite(n)) {
        errors[field.id] = `${field.label.en} must be a valid number.`;
      } else {
        if (field.validation?.min !== undefined && n < field.validation.min) {
          errors[field.id] = `${field.label.en} must be at least ${field.validation.min}.`;
        }
        if (field.validation?.max !== undefined && n > field.validation.max) {
          errors[field.id] = `${field.label.en} must be at most ${field.validation.max}.`;
        }
      }
    }
    if (typeof raw === 'string' && field.validation?.maxLength && raw.length > field.validation.maxLength) {
      errors[field.id] = `${field.label.en} exceeds ${field.validation.maxLength} characters.`;
    }
  }
  return errors;
}

export function filterListingsByDynamicAttributes(
  listings: Listing[],
  filters: Record<string, string | number | boolean>
): Listing[] {
  const activeEntries = Object.entries(filters).filter(
    ([, val]) => val !== undefined && val !== null && val !== '' && val !== 'All' && val !== false
  );
  if (activeEntries.length === 0) return listings;

  return listings.filter((item) => {
    const attrs: Record<string, string | number | boolean> = {
      ...(item.dynamicAttributes || {}),
    };
    if (item.listingIntent && attrs.listingIntent === undefined) attrs.listingIntent = item.listingIntent;
    if (typeof item.bedrooms === 'number' && attrs.bedrooms === undefined) attrs.bedrooms = item.bedrooms;
    if (typeof item.modelYear === 'number' && attrs.modelYear === undefined) attrs.modelYear = item.modelYear;
    if (typeof item.mileageKm === 'number' && attrs.mileageKm === undefined) attrs.mileageKm = item.mileageKm;
    if (item.fuelType && attrs.fuelType === undefined) attrs.fuelType = item.fuelType;

    for (const [key, filterVal] of activeEntries) {
      if (key.endsWith('__min')) {
        const baseKey = key.slice(0, -5);
        const actual = Number(attrs[baseKey]);
        if (!Number.isFinite(actual) || actual < Number(filterVal)) return false;
        continue;
      }
      if (key.endsWith('__max')) {
        const baseKey = key.slice(0, -5);
        const actual = Number(attrs[baseKey]);
        if (!Number.isFinite(actual) || actual > Number(filterVal)) return false;
        continue;
      }
      const actual = attrs[key];
      if (actual === undefined || actual === null || actual === '') {
        // Soft match against title/description for text filters on legacy listings
        if (typeof filterVal === 'string') {
          const needle = filterVal.toLowerCase();
          const hay = `${item.title} ${item.description} ${item.makeModel || ''}`.toLowerCase();
          if (!hay.includes(needle)) return false;
          continue;
        }
        return false;
      }
      if (typeof filterVal === 'boolean') {
        if (Boolean(actual) !== filterVal) return false;
      } else {
        if (String(actual).toLowerCase() !== String(filterVal).toLowerCase()) return false;
      }
    }
    return true;
  });
}

// =========================================================================
// SHOP CATEGORY INTEGRATION
// =========================================================================

export function getShopEligibleCategories(
  shop: Shop,
  countryCode: string,
  overrides?: TaxonomyOverrideState | null
): TaxonomyCategory[] {
  const ids = new Set<string>();
  if (shop.primaryCategoryId) ids.add(shop.primaryCategoryId);
  for (const id of shop.approvedCategoryIds || []) ids.add(id);
  if (ids.size === 0 && shop.category) {
    ids.add(mapLegacyCategoryToTaxonomy(shop.category).categoryId);
  }
  return Array.from(ids)
    .map((id) => getCategoryById(id, countryCode, overrides))
    .filter((c): c is TaxonomyCategory => Boolean(c));
}

// =========================================================================
// INTEGRITY VALIDATION (CIRCULAR TREE & DUPLICATE ID GUARD)
// =========================================================================

export function validateTaxonomyTree(categories: TaxonomyCategory[]): {
  valid: boolean;
  duplicateIds: string[];
  duplicateSlugs: string[];
  circularIds: string[];
  orphanParentIds: string[];
  prohibitedIds: string[];
} {
  const seenIds = new Set<string>();
  const duplicateIds: string[] = [];
  const seenSlugs = new Set<string>();
  const duplicateSlugs: string[] = [];
  const prohibitedIds: string[] = [];
  const byId = new Map<string, TaxonomyCategory>();

  for (const c of categories) {
    if (seenIds.has(c.id)) duplicateIds.push(c.id);
    seenIds.add(c.id);
    const slugKey = `${c.hubId}:${c.slug}`;
    if (seenSlugs.has(slugKey)) duplicateSlugs.push(slugKey);
    seenSlugs.add(slugKey);
    byId.set(c.id, c);

    if (!checkCategoryLegalCompliance(c.localizedNames.en, c.description).allowed) {
      prohibitedIds.push(c.id);
    }
    for (const sub of c.subcategories) {
      if (!checkCategoryLegalCompliance(sub.localizedNames.en).allowed) {
        prohibitedIds.push(sub.id);
      }
      for (const pt of sub.productTypes) {
        if (!checkCategoryLegalCompliance(pt.localizedNames.en).allowed) {
          prohibitedIds.push(pt.id);
        }
      }
    }
  }

  const circularIds: string[] = [];
  const orphanParentIds: string[] = [];

  for (const c of categories) {
    if (!c.parentId) continue;
    if (!byId.has(c.parentId)) {
      orphanParentIds.push(c.id);
      continue;
    }
    const visited = new Set<string>([c.id]);
    let cur: string | null = c.parentId;
    while (cur) {
      if (visited.has(cur)) {
        circularIds.push(c.id);
        break;
      }
      visited.add(cur);
      cur = byId.get(cur)?.parentId || null;
    }
  }

  return {
    valid:
      duplicateIds.length === 0 &&
      duplicateSlugs.length === 0 &&
      circularIds.length === 0 &&
      orphanParentIds.length === 0 &&
      prohibitedIds.length === 0,
    duplicateIds,
    duplicateSlugs,
    circularIds,
    orphanParentIds,
    prohibitedIds,
  };
}
