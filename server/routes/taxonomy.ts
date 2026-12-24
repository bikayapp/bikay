import type { Express, Request, Response } from 'express';
import { verifyFirebaseAdminFromRequest } from '../lib/firebaseAuth.ts';
import { createRateLimiter } from '../middleware/security.ts';
import {
  GLOBAL_CATEGORIES,
  GLOBAL_HUBS,
  GLOBAL_TAXONOMY_STATS,
  LEGACY_MIGRATION_MAPPINGS,
  SHOP_TYPES,
  TAXONOMY_VERSION,
} from '../../src/data/globalTaxonomy.ts';
import {
  ALL_COUNTRY_CONFIGS,
  COUNTRY_CONFIG_MAP,
  COUNTRY_COVERAGE_STATS,
  MEASUREMENT_UNITS,
} from '../../src/data/globalCountries.ts';
import {
  LISTING_FORM_SCHEMAS,
  SEARCH_FILTER_SCHEMAS,
} from '../../src/data/dynamicSchemas.ts';
import { validateTaxonomyTree } from '../../src/lib/taxonomyEngine.ts';
import {
  checkCategoryLegalCompliance,
  getPublicLegalPolicySummary,
} from '../../src/lib/legalCompliance.ts';

const taxonomyReadLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 120,
  keyPrefix: 'taxonomy_read',
});
const taxonomyAdminLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 30,
  keyPrefix: 'taxonomy_admin',
});

export function registerTaxonomyRoutes(app: Express): void {
  app.get('/api/taxonomy/summary', taxonomyReadLimiter, (_req: Request, res: Response) => {
    res.json({
      version: TAXONOMY_VERSION,
      stats: GLOBAL_TAXONOMY_STATS,
      countryCoverage: COUNTRY_COVERAGE_STATS,
      shopTypesCount: SHOP_TYPES.length,
      migrationMappingsCount: LEGACY_MIGRATION_MAPPINGS.length,
    });
  });

  app.get('/api/taxonomy/hubs', taxonomyReadLimiter, (_req: Request, res: Response) => {
    res.json({ version: TAXONOMY_VERSION, hubs: GLOBAL_HUBS });
  });

  app.get('/api/taxonomy/policy', taxonomyReadLimiter, (req: Request, res: Response) => {
    const code = typeof req.query.countryCode === 'string' ? req.query.countryCode.trim().toUpperCase() : undefined;
    res.json(getPublicLegalPolicySummary(code));
  });

  app.get('/api/taxonomy/categories', taxonomyReadLimiter, (req: Request, res: Response) => {
    const hubId = typeof req.query.hubId === 'string' ? req.query.hubId.trim() : '';
    const list = hubId
      ? GLOBAL_CATEGORIES.filter((c) => c.hubId === hubId)
      : GLOBAL_CATEGORIES;
    res.json({ version: TAXONOMY_VERSION, count: list.length, categories: list });
  });

  app.get('/api/taxonomy/countries', taxonomyReadLimiter, (req: Request, res: Response) => {
    const filter = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const list = filter
      ? ALL_COUNTRY_CONFIGS.filter((c) => c.launchStatus === filter)
      : ALL_COUNTRY_CONFIGS;
    res.json({
      version: TAXONOMY_VERSION,
      stats: COUNTRY_COVERAGE_STATS,
      countries: list,
    });
  });

  app.get('/api/taxonomy/countries/:code', taxonomyReadLimiter, (req: Request, res: Response) => {
    const rawCode = String(req.params.code || '').toUpperCase().trim();
    if (!/^[A-Z]{2}$/.test(rawCode)) {
      return res.status(400).json({ error: 'Country code must be a valid 2-letter ISO 3166-1 alpha-2 code.' });
    }
    const cfg = COUNTRY_CONFIG_MAP[rawCode];
    if (!cfg) {
      return res.status(404).json({ error: `Country configuration not found for ${rawCode}.` });
    }
    return res.json({
      version: TAXONOMY_VERSION,
      country: cfg,
      areaUnits: cfg.areaUnits.map((id) => MEASUREMENT_UNITS[id]).filter(Boolean),
    });
  });

  app.get('/api/taxonomy/schemas/:schemaId', taxonomyReadLimiter, (req: Request, res: Response) => {
    const id = String(req.params.schemaId || '').trim();
    if (!/^[a-z0-9_]{3,64}$/.test(id)) {
      return res.status(400).json({ error: 'Invalid schema ID format.' });
    }
    const formSchema = LISTING_FORM_SCHEMAS[id];
    const filterSchema = SEARCH_FILTER_SCHEMAS[id];
    if (!formSchema && !filterSchema) {
      return res.status(404).json({ error: 'Schema not found.' });
    }
    return res.json({ formSchema: formSchema || null, filterSchema: filterSchema || null });
  });

  // Admin-protected integrity check endpoint
  app.post('/api/admin/taxonomy/validate', taxonomyAdminLimiter, async (req: Request, res: Response) => {
    const authResult = await verifyFirebaseAdminFromRequest(req);
    if (!authResult.ok) {
      return res.status(authResult.status).json({ error: authResult.error });
    }
    const customCategories = Array.isArray(req.body?.customCategories) ? req.body.customCategories : [];
    const safeCombined = [...GLOBAL_CATEGORIES];
    const prohibitedSubmissions: Array<{ id: string; reason: string }> = [];
    for (const item of customCategories.slice(0, 200)) {
      if (item && typeof item.id === 'string' && typeof item.slug === 'string' && typeof item.hubId === 'string') {
        const displayName =
          typeof item.localizedNames?.en === 'string' ? item.localizedNames.en : item.slug;
        const desc = typeof item.description === 'string' ? item.description : '';
        const legal = checkCategoryLegalCompliance(displayName, desc);
        if (!legal.allowed) {
          prohibitedSubmissions.push({ id: item.id, reason: legal.reasons[0] || 'Prohibited category' });
        }
        safeCombined.push(item);
      }
    }
    const report = validateTaxonomyTree(safeCombined);
    return res.json({
      checkedBy: authResult.uid,
      version: TAXONOMY_VERSION,
      totalCategoriesChecked: safeCombined.length,
      prohibitedSubmissions,
      report,
    });
  });
}
