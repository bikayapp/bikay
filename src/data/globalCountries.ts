/**
 * @fileoverview Worldwide Country Configuration Engine & Measurement Units v4.0.
 *
 * Uses verified ISO 3166-1 alpha-2 codes from `ALL_ISO_REGION_CODES` / `Intl.DisplayNames`
 * and `WORLD_GEO_SUPPLEMENT` — never inventing fake country records.
 *
 * Priority local configurations: PK, ID, MY, SG, BD, AF, IN, NP, CN.
 * Remaining ISO countries use verified metadata + shared global taxonomy with
 * regulated features disabled and local customization marked pending review.
 */

import type {
  CountryConfig,
  GlobalHubId,
  LocationLevelDef,
  MeasurementUnitDef,
  MeasurementUnitId,
} from '../types/taxonomy';
import {
  ALL_ISO_REGION_CODES,
  getCountryRegionGroup,
  getWorldCountry,
} from './worldLocations';

// =========================================================================
// MEASUREMENT CONVERSION UNITS (VERIFIED STANDARD FACTORS)
// =========================================================================

export const MEASUREMENT_UNITS: Record<MeasurementUnitId, MeasurementUnitDef> = {
  sqft: { id: 'sqft', label: 'Square Feet (sq.ft)', shortLabel: 'sq.ft', dimension: 'area', toBaseFactor: 1, regionHint: 'Global / South Asia' },
  sqyd: { id: 'sqyd', label: 'Square Yards (sq.yd / Gaz)', shortLabel: 'sq.yd', dimension: 'area', toBaseFactor: 9, regionHint: 'PK / IN / UK' },
  sqm: { id: 'sqm', label: 'Square Meters (m²)', shortLabel: 'm²', dimension: 'area', toBaseFactor: 10.7639, regionHint: 'Global Metric' },
  marla: { id: 'marla', label: 'Marla (272.25 sq.ft)', shortLabel: 'Marla', dimension: 'area', toBaseFactor: 272.25, regionHint: 'Pakistan (Standard)' },
  kanal: { id: 'kanal', label: 'Kanal (20 Marla)', shortLabel: 'Kanal', dimension: 'area', toBaseFactor: 5445, regionHint: 'Pakistan' },
  acre: { id: 'acre', label: 'Acre', shortLabel: 'Acre', dimension: 'area', toBaseFactor: 43560, regionHint: 'Global / Agriculture' },
  hectare: { id: 'hectare', label: 'Hectare', shortLabel: 'ha', dimension: 'area', toBaseFactor: 107639.104, regionHint: 'Metric / Agriculture' },
  katha_bd: { id: 'katha_bd', label: 'Katha (BD · 720 sq.ft)', shortLabel: 'Katha', dimension: 'area', toBaseFactor: 720, regionHint: 'Bangladesh' },
  decimal_bd: { id: 'decimal_bd', label: 'Decimal (BD · 435.6 sq.ft)', shortLabel: 'Decimal', dimension: 'area', toBaseFactor: 435.6, regionHint: 'Bangladesh' },
  ropani_np: { id: 'ropani_np', label: 'Ropani (NP · 5,476 sq.ft)', shortLabel: 'Ropani', dimension: 'area', toBaseFactor: 5476, regionHint: 'Nepal (Hills)' },
  aana_np: { id: 'aana_np', label: 'Aana (NP · 342.25 sq.ft)', shortLabel: 'Aana', dimension: 'area', toBaseFactor: 342.25, regionHint: 'Nepal (Hills)' },
  paisa_np: { id: 'paisa_np', label: 'Paisa (NP · 85.56 sq.ft)', shortLabel: 'Paisa', dimension: 'area', toBaseFactor: 85.5625, regionHint: 'Nepal (Hills)' },
  daam_np: { id: 'daam_np', label: 'Daam (NP · 21.39 sq.ft)', shortLabel: 'Daam', dimension: 'area', toBaseFactor: 21.390625, regionHint: 'Nepal (Hills)' },
  bigha_np: { id: 'bigha_np', label: 'Bigha (NP · 72,900 sq.ft)', shortLabel: 'Bigha', dimension: 'area', toBaseFactor: 72900, regionHint: 'Nepal (Terai)' },
  kattha_np: { id: 'kattha_np', label: 'Kattha (NP · 3,645 sq.ft)', shortLabel: 'Kattha', dimension: 'area', toBaseFactor: 3645, regionHint: 'Nepal (Terai)' },
  dhur_np: { id: 'dhur_np', label: 'Dhur (NP · 182.25 sq.ft)', shortLabel: 'Dhur', dimension: 'area', toBaseFactor: 182.25, regionHint: 'Nepal (Terai)' },
  km: { id: 'km', label: 'Kilometers (km)', shortLabel: 'km', dimension: 'distance', toBaseFactor: 1 },
  mi: { id: 'mi', label: 'Miles (mi)', shortLabel: 'mi', dimension: 'distance', toBaseFactor: 1.60934 },
};

/** Converts an ISO 3166-1 alpha-2 code to a Unicode regional flag indicator. */
export function countryCodeToFlag(code: string): string {
  const upper = (code || '').toUpperCase();
  if (!/^[A-Z]{2}$/.test(upper)) return '🌐';
  return String.fromCodePoint(...[...upper].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65));
}

const DEFAULT_LOCATION_LEVELS: LocationLevelDef[] = [
  { level: 1, key: 'admin1', label: { en: 'State / Province / Region' }, required: true },
  { level: 2, key: 'admin2', label: { en: 'District / County' }, required: false },
  { level: 3, key: 'admin3', label: { en: 'City / Town' }, required: true },
  { level: 4, key: 'locality', label: { en: 'Area / Neighborhood' }, required: false },
];

const ALL_DEFAULT_HUBS: GlobalHubId[] = [
  'hub_products',
  'hub_motors',
  'hub_real_estate',
  'hub_jobs',
  'hub_services',
  'hub_business',
  'hub_agriculture',
  'hub_lifestyle',
  'hub_community',
];

const ALL_BASE_SHOP_TYPES = [
  'shop_individual',
  'shop_retail_store',
  'shop_brand_authorized',
  'shop_motors_dealer',
  'shop_real_estate_agency',
  'shop_service_provider',
  'shop_wholesale_supplier',
  'shop_farm_coop',
  'shop_recruitment_agency',
  'shop_travel_events',
  'shop_approved_charity',
];

// =========================================================================
// 9 PRIORITY COUNTRY CONFIGURATIONS (DETAILED LOCAL OVERRIDES)
// =========================================================================

export const PRIORITY_COUNTRY_CONFIGS: Record<string, CountryConfig> = {
  PK: {
    code: 'PK',
    name: 'Pakistan',
    nativeName: 'پاکستان',
    flag: countryCodeToFlag('PK'),
    regionGroup: 'South Asia',
    currency: 'PKR',
    languages: ['ur', 'en'],
    defaultLanguage: 'ur',
    defaultLocale: 'ur-PK',
    rtlLanguages: ['ur'],
    timeZones: ['Asia/Karachi'],
    addressFormat: '{locality}, {admin3}, {admin2}, {admin1}, Pakistan',
    locationLevels: [
      { level: 1, key: 'admin1', label: { en: 'Province / Region', ur: 'صوبہ / علاقہ' }, required: true },
      { level: 2, key: 'admin2', label: { en: 'District', ur: 'ضلع' }, required: false },
      { level: 3, key: 'admin3', label: { en: 'City', ur: 'شہر' }, required: true },
      { level: 4, key: 'locality', label: { en: 'Area / Sector / Phase', ur: 'علاقہ / سیکٹر' }, required: false },
    ],
    areaUnits: ['marla', 'kanal', 'sqft', 'sqyd', 'acre'],
    defaultAreaUnit: 'marla',
    distanceUnit: 'km',
    priorityHubIds: ['hub_products', 'hub_motors', 'hub_real_estate', 'hub_agriculture', 'hub_jobs', 'hub_services', 'hub_business', 'hub_lifestyle', 'hub_community'],
    priorityCategoryIds: [
      'cat_mobiles_tablets', 'cat_motorcycles', 'cat_cars', 'cat_commercial_vehicles',
      'cat_houses', 'cat_residential_plots', 'cat_solar_energy', 'cat_fashion_clothing',
      'cat_jobs_fulltime', 'cat_home_services', 'cat_commercial_supplies', 'cat_farm_machinery',
    ],
    categoryOverrides: [
      { categoryId: 'cat_commercial_vehicles', sortOrder: 3, localName: { en: 'Commercial Vehicles & Rickshaws', ur: 'کمرشل گاڑیاں، رکشہ اور چنگچی' } },
      { categoryId: 'cat_solar_energy', sortOrder: 2, localName: { en: 'Solar & Inverter Energy', ur: 'سولر پینل اور انورٹر' } },
    ],
    localShopTypeIds: [...ALL_BASE_SHOP_TYPES, 'shop_umkm'],
    featureFlags: {
      codEnabled: true,
      escrowEnabled: true,
      jobsHubEnabled: true,
      servicesHubEnabled: true,
      communityFreeEnabled: true,
      regulatedFinancialServicesEnabled: false,
      verifiedDealerProgramEnabled: true,
      localUnitConverterEnabled: true,
    },
    complianceReviewStatus: 'pending_local_review',
    complianceNotes: 'PTA DIRBS status displayed as seller declaration; regulated financial products disabled pending review.',
    launchStatus: 'priority_configured',
    localizationVerified: true,
  },

  ID: {
    code: 'ID',
    name: 'Indonesia',
    nativeName: 'Indonesia',
    flag: countryCodeToFlag('ID'),
    regionGroup: 'Southeast Asia',
    currency: 'IDR',
    languages: ['id', 'en'],
    defaultLanguage: 'id',
    defaultLocale: 'id-ID',
    rtlLanguages: [],
    timeZones: ['Asia/Jakarta', 'Asia/Makassar', 'Asia/Jayapura'],
    addressFormat: '{locality}, {admin3}, {admin2}, {admin1}, Indonesia',
    locationLevels: [
      { level: 1, key: 'admin1', label: { en: 'Province', id: 'Provinsi' }, required: true },
      { level: 2, key: 'admin2', label: { en: 'Regency / City', id: 'Kabupaten / Kota' }, required: true },
      { level: 3, key: 'admin3', label: { en: 'District', id: 'Kecamatan' }, required: false },
      { level: 4, key: 'locality', label: { en: 'Village', id: 'Kelurahan / Desa' }, required: false },
    ],
    areaUnits: ['sqm', 'sqft', 'hectare'],
    defaultAreaUnit: 'sqm',
    distanceUnit: 'km',
    priorityHubIds: ['hub_motors', 'hub_products', 'hub_real_estate', 'hub_business', 'hub_agriculture', 'hub_services', 'hub_jobs', 'hub_lifestyle', 'hub_community'],
    priorityCategoryIds: [
      'cat_motorcycles', 'cat_scooters', 'cat_cars', 'cat_mobiles_tablets',
      'cat_computers_electronics', 'cat_fashion_clothing', 'cat_wholesale_products',
      'cat_houses', 'cat_agricultural_produce', 'cat_furniture_home', 'cat_home_services',
    ],
    categoryOverrides: [
      { categoryId: 'cat_wholesale_products', localName: { en: 'UMKM & Wholesale Businesses', id: 'Bisnis UMKM & Grosir' } },
    ],
    localShopTypeIds: ['shop_umkm', ...ALL_BASE_SHOP_TYPES],
    featureFlags: {
      codEnabled: true,
      escrowEnabled: true,
      jobsHubEnabled: true,
      servicesHubEnabled: true,
      communityFreeEnabled: true,
      regulatedFinancialServicesEnabled: false,
      verifiedDealerProgramEnabled: true,
      localUnitConverterEnabled: true,
    },
    complianceReviewStatus: 'pending_local_review',
    complianceNotes: 'STNK/BPKB vehicle documents and SHM/HGB property ownership recorded as seller declarations.',
    launchStatus: 'priority_configured',
    localizationVerified: true,
  },

  MY: {
    code: 'MY',
    name: 'Malaysia',
    nativeName: 'Malaysia',
    flag: countryCodeToFlag('MY'),
    regionGroup: 'Southeast Asia',
    currency: 'MYR',
    languages: ['ms', 'en'],
    defaultLanguage: 'ms',
    defaultLocale: 'ms-MY',
    rtlLanguages: [],
    timeZones: ['Asia/Kuala_Lumpur', 'Asia/Kuching'],
    addressFormat: '{locality}, {admin3}, {admin2}, {admin1}, Malaysia',
    locationLevels: [
      { level: 1, key: 'admin1', label: { en: 'State', ms: 'Negeri' }, required: true },
      { level: 2, key: 'admin2', label: { en: 'District', ms: 'Daerah' }, required: false },
      { level: 3, key: 'admin3', label: { en: 'City', ms: 'Bandar' }, required: true },
      { level: 4, key: 'locality', label: { en: 'Area', ms: 'Kawasan' }, required: false },
    ],
    areaUnits: ['sqft', 'sqm', 'acre'],
    defaultAreaUnit: 'sqft',
    distanceUnit: 'km',
    priorityHubIds: ['hub_motors', 'hub_real_estate', 'hub_products', 'hub_business', 'hub_agriculture', 'hub_services', 'hub_jobs', 'hub_lifestyle', 'hub_community'],
    priorityCategoryIds: [
      'cat_cars', 'cat_motorcycles', 'cat_houses', 'cat_apartments',
      'cat_computers_electronics', 'cat_fashion_clothing', 'cat_furniture_home',
      'cat_business_equipment', 'cat_agricultural_produce', 'cat_home_services',
    ],
    categoryOverrides: [],
    localShopTypeIds: [...ALL_BASE_SHOP_TYPES, 'shop_umkm'],
    featureFlags: {
      codEnabled: true,
      escrowEnabled: true,
      jobsHubEnabled: true,
      servicesHubEnabled: true,
      communityFreeEnabled: true,
      regulatedFinancialServicesEnabled: false,
      verifiedDealerProgramEnabled: true,
      localUnitConverterEnabled: true,
    },
    complianceReviewStatus: 'pending_local_review',
    complianceNotes: 'Property tenure (Freehold/Leasehold) & furnishing enabled for Malaysia listings.',
    launchStatus: 'priority_configured',
    localizationVerified: true,
  },

  SG: {
    code: 'SG',
    name: 'Singapore',
    nativeName: 'Singapore / 新加坡 / Singapura',
    flag: countryCodeToFlag('SG'),
    regionGroup: 'Southeast Asia',
    currency: 'SGD',
    languages: ['en', 'ms', 'zh', 'ta'],
    defaultLanguage: 'en',
    defaultLocale: 'en-SG',
    rtlLanguages: [],
    timeZones: ['Asia/Singapore'],
    addressFormat: '{locality}, {admin3}, Singapore',
    locationLevels: [
      { level: 1, key: 'admin1', label: { en: 'Region', zh: '地区', ms: 'Wilayah' }, required: true },
      { level: 2, key: 'admin2', label: { en: 'Planning Area', zh: '规划区' }, required: false },
      { level: 3, key: 'admin3', label: { en: 'Town / District', zh: '市镇' }, required: true },
      { level: 4, key: 'locality', label: { en: 'Neighborhood', zh: '邻里' }, required: false },
    ],
    areaUnits: ['sqft', 'sqm'],
    defaultAreaUnit: 'sqft',
    distanceUnit: 'km',
    priorityHubIds: ['hub_products', 'hub_real_estate', 'hub_motors', 'hub_jobs', 'hub_services', 'hub_business', 'hub_lifestyle', 'hub_community', 'hub_agriculture'],
    priorityCategoryIds: [
      'cat_computers_electronics', 'cat_mobiles_tablets', 'cat_furniture_home',
      'cat_cars', 'cat_flats', 'cat_apartments', 'cat_jobs_fulltime',
      'cat_professional_services', 'cat_home_services',
    ],
    categoryOverrides: [
      { categoryId: 'cat_flats', localName: { en: 'HDB Flats', zh: '组屋 (HDB)', ms: 'Flat HDB' } },
      { categoryId: 'cat_apartments', localName: { en: 'Condominiums & Private Apartments', zh: '公寓 / 共管公寓' } },
      { categoryId: 'cat_houses', localName: { en: 'Landed Properties', zh: '有地住宅' } },
    ],
    localShopTypeIds: ALL_BASE_SHOP_TYPES,
    featureFlags: {
      codEnabled: false,
      escrowEnabled: true,
      jobsHubEnabled: true,
      servicesHubEnabled: true,
      communityFreeEnabled: true,
      regulatedFinancialServicesEnabled: false,
      verifiedDealerProgramEnabled: true,
      localUnitConverterEnabled: true,
    },
    complianceReviewStatus: 'pending_local_review',
    complianceNotes: 'COE-related vehicle fields and HDB eligibility disclosures require regulatory sign-off before production activation.',
    launchStatus: 'priority_configured',
    localizationVerified: true,
  },

  BD: {
    code: 'BD',
    name: 'Bangladesh',
    nativeName: 'বাংলাদেশ',
    flag: countryCodeToFlag('BD'),
    regionGroup: 'South Asia',
    currency: 'BDT',
    languages: ['bn', 'en'],
    defaultLanguage: 'bn',
    defaultLocale: 'bn-BD',
    rtlLanguages: [],
    timeZones: ['Asia/Dhaka'],
    addressFormat: '{locality}, {admin3}, {admin2}, {admin1}, Bangladesh',
    locationLevels: [
      { level: 1, key: 'admin1', label: { en: 'Division', bn: 'বিভাগ' }, required: true },
      { level: 2, key: 'admin2', label: { en: 'District', bn: 'জেলা' }, required: true },
      { level: 3, key: 'admin3', label: { en: 'Upazila', bn: 'উপজেলা' }, required: false },
      { level: 4, key: 'locality', label: { en: 'Local Area', bn: 'এলাকা' }, required: false },
    ],
    areaUnits: ['katha_bd', 'decimal_bd', 'sqft', 'acre'],
    defaultAreaUnit: 'katha_bd',
    distanceUnit: 'km',
    priorityHubIds: ['hub_products', 'hub_motors', 'hub_real_estate', 'hub_jobs', 'hub_services', 'hub_business', 'hub_agriculture', 'hub_lifestyle', 'hub_community'],
    priorityCategoryIds: [
      'cat_mobiles_tablets', 'cat_motorcycles', 'cat_computers_electronics',
      'cat_fashion_clothing', 'cat_wholesale_products', 'cat_agricultural_produce',
      'cat_flats', 'cat_residential_plots', 'cat_jobs_fulltime', 'cat_home_services',
    ],
    categoryOverrides: [
      { categoryId: 'cat_fashion_clothing', localName: { en: 'Garments & Fashion', bn: 'পোশাক ও ফ্যাশন' } },
    ],
    localShopTypeIds: [...ALL_BASE_SHOP_TYPES, 'shop_umkm'],
    featureFlags: {
      codEnabled: true,
      escrowEnabled: true,
      jobsHubEnabled: true,
      servicesHubEnabled: true,
      communityFreeEnabled: true,
      regulatedFinancialServicesEnabled: false,
      verifiedDealerProgramEnabled: true,
      localUnitConverterEnabled: true,
    },
    complianceReviewStatus: 'pending_local_review',
    complianceNotes: 'Katha (720 sq.ft) and Decimal (435.6 sq.ft) land unit conversions configured.',
    launchStatus: 'priority_configured',
    localizationVerified: true,
  },

  AF: {
    code: 'AF',
    name: 'Afghanistan',
    nativeName: 'افغانستان',
    flag: countryCodeToFlag('AF'),
    regionGroup: 'South Asia',
    currency: 'AFN',
    languages: ['fa', 'ps', 'en'],
    defaultLanguage: 'fa',
    defaultLocale: 'fa-AF',
    rtlLanguages: ['fa', 'ps', 'ur'],
    timeZones: ['Asia/Kabul'],
    addressFormat: '{locality}, {admin3}, {admin2}, {admin1}, Afghanistan',
    locationLevels: [
      { level: 1, key: 'admin1', label: { en: 'Province', fa: 'ولایت', ps: 'ولایت' }, required: true },
      { level: 2, key: 'admin2', label: { en: 'District', fa: 'ولسوالی', ps: 'ولسوالۍ' }, required: false },
      { level: 3, key: 'admin3', label: { en: 'City', fa: 'شهر', ps: 'ښار' }, required: true },
      { level: 4, key: 'locality', label: { en: 'Local Area', fa: 'محله / ناحیه', ps: 'ناحیه' }, required: false },
    ],
    areaUnits: ['sqm', 'sqft', 'acre'],
    defaultAreaUnit: 'sqm',
    distanceUnit: 'km',
    priorityHubIds: ['hub_agriculture', 'hub_products', 'hub_motors', 'hub_real_estate', 'hub_business', 'hub_services', 'hub_community', 'hub_jobs', 'hub_lifestyle'],
    priorityCategoryIds: [
      'cat_farm_machinery', 'cat_agricultural_equipment', 'cat_permitted_livestock',
      'cat_cars', 'cat_mobiles_tablets', 'cat_computers_electronics',
      'cat_houses', 'cat_construction_hardware', 'cat_home_services', 'cat_wholesale_products',
    ],
    categoryOverrides: [
      { categoryId: 'cat_business_opportunities', enabled: false },
    ],
    localShopTypeIds: [
      'shop_individual', 'shop_retail_store', 'shop_farm_coop',
      'shop_wholesale_supplier', 'shop_service_provider', 'shop_motors_dealer',
    ],
    featureFlags: {
      codEnabled: true,
      escrowEnabled: false,
      jobsHubEnabled: true,
      servicesHubEnabled: true,
      communityFreeEnabled: true,
      regulatedFinancialServicesEnabled: false,
      verifiedDealerProgramEnabled: false,
      localUnitConverterEnabled: true,
    },
    complianceReviewStatus: 'restricted_features_disabled',
    complianceNotes: 'Regulated financial services, escrow, and business investment listings remain disabled pending local compliance review.',
    launchStatus: 'priority_configured',
    localizationVerified: false,
  },

  IN: {
    code: 'IN',
    name: 'India',
    nativeName: 'भारत (India)',
    flag: countryCodeToFlag('IN'),
    regionGroup: 'South Asia',
    currency: 'INR',
    languages: ['hi', 'en', 'ta', 'bn'],
    defaultLanguage: 'hi',
    defaultLocale: 'en-IN',
    rtlLanguages: [],
    timeZones: ['Asia/Kolkata'],
    addressFormat: '{locality}, {admin3}, {admin2}, {admin1}, India',
    locationLevels: [
      { level: 1, key: 'admin1', label: { en: 'State / Union Territory', hi: 'राज्य / केंद्र शासित प्रदेश' }, required: true },
      { level: 2, key: 'admin2', label: { en: 'District', hi: 'ज़िला' }, required: false },
      { level: 3, key: 'admin3', label: { en: 'City', hi: 'शहर' }, required: true },
      { level: 4, key: 'locality', label: { en: 'Area / Locality', hi: 'क्षेत्र' }, required: false },
    ],
    areaUnits: ['sqft', 'sqyd', 'acre', 'sqm'],
    defaultAreaUnit: 'sqft',
    distanceUnit: 'km',
    priorityHubIds: ['hub_products', 'hub_motors', 'hub_real_estate', 'hub_jobs', 'hub_services', 'hub_agriculture', 'hub_business', 'hub_lifestyle', 'hub_community'],
    priorityCategoryIds: [
      'cat_mobiles_tablets', 'cat_motorcycles', 'cat_scooters', 'cat_cars',
      'cat_computers_electronics', 'cat_flats', 'cat_houses', 'cat_jobs_fulltime',
      'cat_farm_machinery', 'cat_fashion_clothing', 'cat_home_services', 'cat_wholesale_products',
    ],
    categoryOverrides: [
      { categoryId: 'cat_motorcycles', localName: { en: 'Two-Wheelers & Bikes', hi: 'दोपहिया और बाइक' } },
    ],
    localShopTypeIds: [...ALL_BASE_SHOP_TYPES, 'shop_umkm'],
    featureFlags: {
      codEnabled: true,
      escrowEnabled: true,
      jobsHubEnabled: true,
      servicesHubEnabled: true,
      communityFreeEnabled: true,
      regulatedFinancialServicesEnabled: false,
      verifiedDealerProgramEnabled: true,
      localUnitConverterEnabled: true,
    },
    complianceReviewStatus: 'pending_local_review',
    complianceNotes: 'Supports sq.ft, sq.yd (Gaz) and Acres; regional state units require verified local override before activation.',
    launchStatus: 'priority_configured',
    localizationVerified: true,
  },

  NP: {
    code: 'NP',
    name: 'Nepal',
    nativeName: 'नेपाल',
    flag: countryCodeToFlag('NP'),
    regionGroup: 'South Asia',
    currency: 'NPR',
    languages: ['ne', 'en'],
    defaultLanguage: 'ne',
    defaultLocale: 'ne-NP',
    rtlLanguages: [],
    timeZones: ['Asia/Kathmandu'],
    addressFormat: '{locality}, {admin3}, {admin2}, {admin1}, Nepal',
    locationLevels: [
      { level: 1, key: 'admin1', label: { en: 'Province', ne: 'प्रदेश' }, required: true },
      { level: 2, key: 'admin2', label: { en: 'District', ne: 'जिल्ला' }, required: true },
      { level: 3, key: 'admin3', label: { en: 'Municipality', ne: 'नगरपालिका' }, required: true },
      { level: 4, key: 'locality', label: { en: 'Ward', ne: 'वडा' }, required: false },
    ],
    areaUnits: ['ropani_np', 'aana_np', 'paisa_np', 'daam_np', 'bigha_np', 'kattha_np', 'dhur_np', 'sqft'],
    defaultAreaUnit: 'aana_np',
    distanceUnit: 'km',
    priorityHubIds: ['hub_motors', 'hub_products', 'hub_real_estate', 'hub_agriculture', 'hub_lifestyle', 'hub_services', 'hub_jobs', 'hub_business', 'hub_community'],
    priorityCategoryIds: [
      'cat_motorcycles', 'cat_scooters', 'cat_mobiles_tablets', 'cat_computers_electronics',
      'cat_houses', 'cat_residential_plots', 'cat_agricultural_produce', 'cat_tourism',
      'cat_sports_fitness', 'cat_home_services',
    ],
    categoryOverrides: [
      { categoryId: 'cat_sports_fitness', localName: { en: 'Outdoor, Trekking & Sports', ne: 'ट्रेकिङ र खेलकुद' } },
    ],
    localShopTypeIds: [...ALL_BASE_SHOP_TYPES, 'shop_umkm'],
    featureFlags: {
      codEnabled: true,
      escrowEnabled: true,
      jobsHubEnabled: true,
      servicesHubEnabled: true,
      communityFreeEnabled: true,
      regulatedFinancialServicesEnabled: false,
      verifiedDealerProgramEnabled: true,
      localUnitConverterEnabled: true,
    },
    complianceReviewStatus: 'pending_local_review',
    complianceNotes: 'Hill (Ropani/Aana/Paisa/Daam) and Terai (Bigha/Kattha/Dhur) measurement conversions included.',
    launchStatus: 'priority_configured',
    localizationVerified: true,
  },

  CN: {
    code: 'CN',
    name: 'China',
    nativeName: '中国',
    flag: countryCodeToFlag('CN'),
    regionGroup: 'East Asia',
    currency: 'CNY',
    languages: ['zh', 'en'],
    defaultLanguage: 'zh',
    defaultLocale: 'zh-CN',
    rtlLanguages: [],
    timeZones: ['Asia/Shanghai'],
    addressFormat: '{admin1} {admin2} {admin3} {locality}',
    locationLevels: [
      { level: 1, key: 'admin1', label: { en: 'Province-Level Division', zh: '省 / 直辖市 / 自治区' }, required: true },
      { level: 2, key: 'admin2', label: { en: 'Prefecture-Level Division', zh: '地级市 / 州' }, required: true },
      { level: 3, key: 'admin3', label: { en: 'County-Level Division', zh: '区 / 县' }, required: false },
      { level: 4, key: 'locality', label: { en: 'Local Area / Street', zh: '街道 / 社区' }, required: false },
    ],
    areaUnits: ['sqm', 'hectare'],
    defaultAreaUnit: 'sqm',
    distanceUnit: 'km',
    priorityHubIds: ['hub_business', 'hub_products', 'hub_motors', 'hub_real_estate', 'hub_services', 'hub_jobs', 'hub_agriculture', 'hub_lifestyle', 'hub_community'],
    priorityCategoryIds: [
      'cat_computers_electronics', 'cat_mobiles_tablets', 'cat_manufacturing_equipment',
      'cat_industrial_machinery', 'cat_wholesale_products', 'cat_electric_vehicles',
      'cat_cars', 'cat_commercial_property', 'cat_professional_services',
    ],
    categoryOverrides: [],
    localShopTypeIds: ALL_BASE_SHOP_TYPES,
    featureFlags: {
      codEnabled: false,
      escrowEnabled: false,
      jobsHubEnabled: true,
      servicesHubEnabled: true,
      communityFreeEnabled: true,
      regulatedFinancialServicesEnabled: false,
      verifiedDealerProgramEnabled: true,
      localUnitConverterEnabled: true,
    },
    complianceReviewStatus: 'restricted_features_disabled',
    complianceNotes: 'Data residency, hosting (ICP), and local payment rails require formal validation prior to launch.',
    launchStatus: 'priority_configured',
    localizationVerified: true,
  },
};

export const PRIORITY_COUNTRY_CODES = ['PK', 'ID', 'MY', 'SG', 'BD', 'AF', 'IN', 'NP', 'CN'] as const;

const RTL_LANG_CODES = new Set(['ar', 'ur', 'fa', 'ps', 'he']);

/**
 * Generates a verified global fallback CountryConfig for any ISO 3166-1 code
 * without fabricating unverified local restrictions or claims.
 */
function buildGlobalFallbackCountryConfig(code: string): CountryConfig {
  const upper = code.toUpperCase();
  const geo = getWorldCountry(upper);
  const lang = geo.defaultLanguage || 'en';
  const regionGroup = getCountryRegionGroup(upper);
  const imperial = upper === 'US' || upper === 'LR' || upper === 'MM';
  return {
    code: upper,
    name: geo.name,
    nativeName: geo.name,
    flag: countryCodeToFlag(upper),
    regionGroup,
    currency: geo.currency,
    languages: lang === 'en' ? ['en'] : [lang, 'en'],
    defaultLanguage: lang,
    defaultLocale: `${lang}-${upper}`,
    rtlLanguages: RTL_LANG_CODES.has(lang) ? [lang] : [],
    timeZones: [],
    addressFormat: '{locality}, {admin3}, {admin1}',
    locationLevels: DEFAULT_LOCATION_LEVELS,
    areaUnits: imperial ? ['sqft', 'acre', 'sqm'] : ['sqm', 'sqft', 'hectare'],
    defaultAreaUnit: imperial ? 'sqft' : 'sqm',
    distanceUnit: upper === 'US' || upper === 'GB' ? 'mi' : 'km',
    priorityHubIds: ALL_DEFAULT_HUBS,
    priorityCategoryIds: [
      'cat_mobiles_tablets',
      'cat_computers_electronics',
      'cat_cars',
      'cat_houses',
      'cat_flats',
      'cat_jobs_fulltime',
      'cat_home_services',
    ],
    categoryOverrides: [],
    localShopTypeIds: ALL_BASE_SHOP_TYPES,
    featureFlags: {
      codEnabled: false,
      escrowEnabled: false,
      jobsHubEnabled: true,
      servicesHubEnabled: true,
      communityFreeEnabled: true,
      regulatedFinancialServicesEnabled: false,
      verifiedDealerProgramEnabled: false,
      localUnitConverterEnabled: true,
    },
    complianceReviewStatus: 'pending_local_review',
    complianceNotes: 'Uses shared global taxonomy; local regulatory review and customization pending.',
    launchStatus: 'global_fallback',
    localizationVerified: false,
  };
}

/**
 * Complete ISO 3166-1 country configuration registry built strictly from
 * verified `ALL_ISO_REGION_CODES` (193 sovereign countries & territories).
 */
export const ALL_COUNTRY_CONFIGS: CountryConfig[] = ALL_ISO_REGION_CODES.map((code) => {
  const upper = code.toUpperCase();
  return PRIORITY_COUNTRY_CONFIGS[upper] || buildGlobalFallbackCountryConfig(upper);
}).sort((a, b) => {
  const aPri = PRIORITY_COUNTRY_CODES.indexOf(a.code as typeof PRIORITY_COUNTRY_CODES[number]);
  const bPri = PRIORITY_COUNTRY_CODES.indexOf(b.code as typeof PRIORITY_COUNTRY_CODES[number]);
  if (aPri !== -1 && bPri !== -1) return aPri - bPri;
  if (aPri !== -1) return -1;
  if (bPri !== -1) return 1;
  return a.name.localeCompare(b.name);
});

export const COUNTRY_CONFIG_MAP: Record<string, CountryConfig> = ALL_COUNTRY_CONFIGS.reduce(
  (acc, cfg) => {
    acc[cfg.code] = cfg;
    return acc;
  },
  {} as Record<string, CountryConfig>
);

export const COUNTRY_COVERAGE_STATS = {
  totalIsoCountries: ALL_COUNTRY_CONFIGS.length,
  priorityConfigured: ALL_COUNTRY_CONFIGS.filter((c) => c.launchStatus === 'priority_configured').length,
  globalFallback: ALL_COUNTRY_CONFIGS.filter((c) => c.launchStatus === 'global_fallback').length,
  restrictedPendingReview: ALL_COUNTRY_CONFIGS.filter(
    (c) => c.complianceReviewStatus === 'restricted_features_disabled'
  ).length,
};
