/**
 * @fileoverview Canonical types for BIKAY Global Marketplace Worldwide Category System v4.0.
 * All hierarchy links rely on permanent IDs rather than mutable display strings.
 */

import type { CurrencyCode, LanguageCode, MarketplaceVertical } from './marketplace';

export type GlobalHubId =
  | 'hub_products'
  | 'hub_motors'
  | 'hub_real_estate'
  | 'hub_jobs'
  | 'hub_services'
  | 'hub_business'
  | 'hub_agriculture'
  | 'hub_lifestyle'
  | 'hub_community';

export type TaxonomyStatus = 'active' | 'disabled' | 'review_required' | 'deprecated';

export type ComplianceReviewStatus =
  | 'approved'
  | 'pending_local_review'
  | 'restricted_features_disabled';

export type CountryLaunchStatus =
  | 'priority_configured'
  | 'regional_configured'
  | 'global_fallback';

export type MeasurementUnitId =
  | 'sqft'
  | 'sqyd'
  | 'sqm'
  | 'marla'
  | 'kanal'
  | 'acre'
  | 'hectare'
  | 'katha_bd'
  | 'decimal_bd'
  | 'ropani_np'
  | 'aana_np'
  | 'paisa_np'
  | 'daam_np'
  | 'bigha_np'
  | 'kattha_np'
  | 'dhur_np'
  | 'km'
  | 'mi';

export type LocalizedTextMap = Partial<Record<LanguageCode | 'ms' | 'ne' | 'fa' | 'ps' | 'ta', string>> & {
  en: string;
};

export interface CountryAvailabilityRule {
  /** 'all' enables globally except excludeCodes; 'allowlist' enables only in includeCodes. */
  mode: 'all' | 'allowlist';
  includeCodes?: string[];
  excludeCodes?: string[];
  requiresComplianceReview?: boolean;
}

export interface GlobalHub {
  id: GlobalHubId;
  slug: string;
  localizedNames: LocalizedTextMap;
  description: string;
  iconKey: string;
  sortOrder: number;
  status: TaxonomyStatus;
  /** Maps back to legacy 3-vertical model for non-destructive backward compatibility. */
  legacyVertical: MarketplaceVertical;
  countryAvailability: CountryAvailabilityRule;
  relatedHubIds: GlobalHubId[];
  adminEditable: boolean;
}

export interface TaxonomyProductType {
  id: string;
  slug: string;
  subcategoryId: string;
  categoryId: string;
  hubId: GlobalHubId;
  localizedNames: LocalizedTextMap;
  sortOrder: number;
  status: TaxonomyStatus;
  countryAvailability?: CountryAvailabilityRule;
  legacyKeywords?: string[];
}

export interface TaxonomySubcategory {
  id: string;
  slug: string;
  categoryId: string;
  hubId: GlobalHubId;
  localizedNames: LocalizedTextMap;
  sortOrder: number;
  status: TaxonomyStatus;
  countryAvailability?: CountryAvailabilityRule;
  productTypes: TaxonomyProductType[];
  legacyLabels?: string[];
}

export interface TaxonomyCategory {
  id: string;
  slug: string;
  parentId: string | null;
  hubId: GlobalHubId;
  localizedNames: LocalizedTextMap;
  description: string;
  iconKey: string;
  sortOrder: number;
  status: TaxonomyStatus;
  countryAvailability: CountryAvailabilityRule;
  schemaId: string;
  filterSchemaId: string;
  relatedCategoryIds: string[];
  /** Legacy ListingCategory string name(s) preserved for zero-loss compatibility. */
  legacyCategoryNames: string[];
  /** Allows price === 0 (e.g. Free Items, Giveaways, Lost & Found, Approved Charity). */
  allowFreePrice?: boolean;
  /** Marks categories requiring local regulatory / welfare / policy acknowledgement. */
  complianceFlag?: 'permitted_animals' | 'regulated_finance' | 'regulated_property' | 'regulated_vehicle' | 'charity_review';
  subcategories: TaxonomySubcategory[];
}

export type DynamicFieldType =
  | 'text'
  | 'number'
  | 'select'
  | 'multiselect'
  | 'boolean'
  | 'date'
  | 'area_with_unit';

export interface DynamicFieldOption {
  value: string;
  label: LocalizedTextMap;
}

export interface DynamicFieldShowCondition {
  fieldId: string;
  equals?: string | number | boolean;
  in?: Array<string | number | boolean>;
}

export interface DynamicFieldValidation {
  min?: number;
  max?: number;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
}

export interface DynamicFieldDef {
  id: string;
  type: DynamicFieldType;
  label: LocalizedTextMap;
  placeholder?: string;
  helpText?: string;
  required: boolean;
  /** Shown on listing creation/edit forms. */
  visibleInForm: boolean;
  /** Shown as key-value specification on listing detail pages. */
  visibleInDetails: boolean;
  /** Optional conditional visibility rule. */
  showWhen?: DynamicFieldShowCondition;
  /** Optional dependent dropdown parent field ID. */
  dependsOn?: string;
  options?: DynamicFieldOption[];
  optionsByParent?: Record<string, DynamicFieldOption[]>;
  /** Country-specific allowlist (if omitted, visible globally). */
  countryCodes?: string[];
  validation?: DynamicFieldValidation;
  /** Marks field as pending compliance review before enforcement. */
  requiresComplianceReview?: boolean;
  sortOrder: number;
}

export interface CountryFieldOverride {
  countryCode: string;
  /** Add extra localized fields or override existing field attributes for this country. */
  addFields?: DynamicFieldDef[];
  overrideFields?: Record<
    string,
    Partial<Pick<DynamicFieldDef, 'required' | 'visibleInForm' | 'label' | 'placeholder' | 'options' | 'helpText' | 'requiresComplianceReview'>>
  >;
  hideFieldIds?: string[];
}

export interface ListingFormSchema {
  id: string;
  version: string;
  title: string;
  fields: DynamicFieldDef[];
  countryOverrides?: CountryFieldOverride[];
}

export type SearchFilterWidget = 'select' | 'range' | 'boolean' | 'chips' | 'text';

export interface SearchFilterDef {
  id: string;
  fieldId: string;
  label: LocalizedTextMap;
  widget: SearchFilterWidget;
  options?: DynamicFieldOption[];
  rangeUnit?: string;
  min?: number;
  max?: number;
  step?: number;
  countryCodes?: string[];
  sortOrder: number;
}

export interface SearchFilterSchema {
  id: string;
  version: string;
  title: string;
  filters: SearchFilterDef[];
}

export interface LocationLevelDef {
  level: 1 | 2 | 3 | 4;
  key: 'admin1' | 'admin2' | 'admin3' | 'locality';
  label: LocalizedTextMap;
  required: boolean;
}

export interface MeasurementUnitDef {
  id: MeasurementUnitId;
  label: string;
  shortLabel: string;
  dimension: 'area' | 'distance';
  /** Base conversion factor: sq.ft for area, km for distance. */
  toBaseFactor: number;
  regionHint?: string;
}

export interface ShopTypeDef {
  id: string;
  slug: string;
  localizedNames: LocalizedTextMap;
  description: string;
  allowedHubIds: GlobalHubId[];
  requiresBusinessVerification: boolean;
  countryCodes?: string[];
}

export interface CountryCategoryOverride {
  categoryId: string;
  enabled?: boolean;
  sortOrder?: number;
  localName?: LocalizedTextMap;
  extraNotes?: string;
}

export interface CountryFeatureFlags {
  codEnabled: boolean;
  escrowEnabled: boolean;
  jobsHubEnabled: boolean;
  servicesHubEnabled: boolean;
  communityFreeEnabled: boolean;
  regulatedFinancialServicesEnabled: boolean;
  verifiedDealerProgramEnabled: boolean;
  localUnitConverterEnabled: boolean;
}

export interface CountryConfig {
  code: string;
  name: string;
  nativeName: string;
  flag: string;
  regionGroup: string;
  currency: CurrencyCode;
  languages: string[];
  defaultLanguage: string;
  defaultLocale: string;
  rtlLanguages: string[];
  timeZones: string[];
  addressFormat: string;
  locationLevels: LocationLevelDef[];
  areaUnits: MeasurementUnitId[];
  defaultAreaUnit: MeasurementUnitId;
  distanceUnit: 'km' | 'mi';
  priorityHubIds: GlobalHubId[];
  priorityCategoryIds: string[];
  categoryOverrides: CountryCategoryOverride[];
  localShopTypeIds: string[];
  featureFlags: CountryFeatureFlags;
  complianceReviewStatus: ComplianceReviewStatus;
  complianceNotes?: string;
  launchStatus: CountryLaunchStatus;
  localizationVerified: boolean;
}

export interface MigrationMappingRecord {
  legacyVertical: MarketplaceVertical;
  legacyCategory: string;
  legacySubcategory?: string;
  targetHubId: GlobalHubId;
  targetCategoryId: string;
  targetSubcategoryId?: string;
  strategy: 'direct' | 'reparented' | 'split' | 'merged' | 'alias';
  note: string;
}

export interface TaxonomyVersionRecord {
  version: string;
  updatedAt: number;
  updatedByUid?: string;
  summary: string;
  hubsCount: number;
  categoriesCount: number;
  countriesCount: number;
}

/**
 * Sparse admin overrides persisted in Firestore and merged cleanly over the
 * bundled v4 taxonomy baseline so zero existing data is ever broken.
 */
export interface TaxonomyOverrideState {
  version: string;
  updatedAt: number;
  hubOverrides: Record<string, Partial<Pick<GlobalHub, 'status' | 'sortOrder' | 'localizedNames' | 'countryAvailability'>>>;
  categoryOverrides: Record<
    string,
    Partial<Pick<TaxonomyCategory, 'status' | 'sortOrder' | 'localizedNames' | 'description' | 'relatedCategoryIds' | 'countryAvailability' | 'iconKey'>>
  >;
  customCategories: TaxonomyCategory[];
  countryOverrides: Record<
    string,
    Partial<Pick<CountryConfig, 'launchStatus' | 'complianceReviewStatus' | 'featureFlags' | 'categoryOverrides' | 'priorityCategoryIds' | 'complianceNotes'>>
  >;
  subcategoryOverrides: Record<string, { status?: TaxonomyStatus; sortOrder?: number; labelEn?: string }>;
  customProductTypes: TaxonomyProductType[];
}

export interface ResolvedListingAttributes {
  hubId?: GlobalHubId;
  categoryId?: string;
  subcategoryId?: string;
  productTypeId?: string;
  dynamicAttributes?: Record<string, string | number | boolean>;
  areaValue?: number;
  areaUnit?: MeasurementUnitId;
  schemaVersion?: string;
}
