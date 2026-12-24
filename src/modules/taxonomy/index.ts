/**
 * Global Taxonomy v4.0, Worldwide Countries (195 ISO), Dynamic Schemas & Legal-Only Policy Module.
 *
 * Single entrypoint for hubs, categories, subcategories, product/service types,
 * measurement conversions, country configs, dynamic forms/filters, and legal compliance guards.
 */

// UI Components
export { GlobalTaxonomyBrowser } from '../../components/GlobalTaxonomyBrowser';
export { DynamicSchemaFields } from '../../components/DynamicSchemaFields';
export { DynamicFilterPanel } from '../../components/DynamicFilterPanel';
export { AdminTaxonomyManager } from '../../components/AdminTaxonomyManager';

// Core Engines & Persistence
export * from '../../lib/taxonomyEngine';
export * from '../../lib/taxonomyFirestore';
export * from '../../lib/legalCompliance';

// Static Datasets
export {
  GLOBAL_HUBS,
  GLOBAL_CATEGORIES,
  GLOBAL_TAXONOMY_STATS,
  LEGACY_MIGRATION_MAPPINGS,
  SHOP_TYPES,
  TAXONOMY_VERSION,
} from '../../data/globalTaxonomy';
export {
  ALL_COUNTRY_CONFIGS,
  COUNTRY_CONFIG_MAP,
  COUNTRY_COVERAGE_STATS,
  MEASUREMENT_UNITS,
  PRIORITY_COUNTRY_CONFIGS,
} from '../../data/globalCountries';
export {
  LISTING_FORM_SCHEMAS,
  SCHEMA_VERSION,
  SEARCH_FILTER_SCHEMAS,
} from '../../data/dynamicSchemas';

// Shared Types
export * from '../../types/taxonomy';
