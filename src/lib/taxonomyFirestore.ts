/**
 * @fileoverview Quota-efficient Firestore persistence for Global Taxonomy v4.0 overrides.
 *
 * Uses a single compact configuration document (`taxonomy_meta/global_v4`) for
 * sparse admin overrides (1 read per session, zero polling) and versioned
 * audit records (`taxonomy_versions/{versionId}`) written only on admin publish.
 */

import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
  collection,
  getDocs,
  limit,
  query,
  orderBy,
} from 'firebase/firestore';
import { db, handleFirestoreError, isFirestoreOfflineError, OperationType } from './firebase';
import { EMPTY_TAXONOMY_OVERRIDES, validateTaxonomyTree, getAllMergedCategories } from './taxonomyEngine';
import type { TaxonomyOverrideState, TaxonomyVersionRecord } from '../types/taxonomy';
import { TAXONOMY_VERSION } from '../data/globalTaxonomy';
import { COUNTRY_COVERAGE_STATS } from '../data/globalCountries';

const META_COLLECTION = 'taxonomy_meta';
const META_DOC_ID = 'global_v4';
const VERSIONS_COLLECTION = 'taxonomy_versions';
const CACHE_KEY = 'bikay_taxonomy_overrides_v4';

export function readCachedTaxonomyOverrides(): TaxonomyOverrideState {
  if (typeof window === 'undefined') return EMPTY_TAXONOMY_OVERRIDES;
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return EMPTY_TAXONOMY_OVERRIDES;
    const parsed = JSON.parse(raw) as Partial<TaxonomyOverrideState>;
    return {
      ...EMPTY_TAXONOMY_OVERRIDES,
      ...parsed,
      hubOverrides: parsed.hubOverrides || {},
      categoryOverrides: parsed.categoryOverrides || {},
      customCategories: Array.isArray(parsed.customCategories) ? parsed.customCategories : [],
      countryOverrides: parsed.countryOverrides || {},
      subcategoryOverrides: parsed.subcategoryOverrides || {},
      customProductTypes: Array.isArray(parsed.customProductTypes) ? parsed.customProductTypes : [],
    };
  } catch {
    return EMPTY_TAXONOMY_OVERRIDES;
  }
}

export function writeCachedTaxonomyOverrides(state: TaxonomyOverrideState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota failures
  }
}

export async function fetchTaxonomyOverrides(): Promise<TaxonomyOverrideState> {
  const path = `${META_COLLECTION}/${META_DOC_ID}`;
  try {
    const snap = await getDoc(doc(db, META_COLLECTION, META_DOC_ID));
    if (!snap.exists()) {
      return readCachedTaxonomyOverrides();
    }
    const data = snap.data() as { payloadJson?: string; version?: string; updatedAtMs?: number };
    if (!data.payloadJson) {
      return readCachedTaxonomyOverrides();
    }
    const parsed = JSON.parse(data.payloadJson) as Partial<TaxonomyOverrideState>;
    const merged: TaxonomyOverrideState = {
      ...EMPTY_TAXONOMY_OVERRIDES,
      ...parsed,
      version: data.version || parsed.version || TAXONOMY_VERSION,
      updatedAt: data.updatedAtMs || parsed.updatedAt || Date.now(),
      hubOverrides: parsed.hubOverrides || {},
      categoryOverrides: parsed.categoryOverrides || {},
      customCategories: Array.isArray(parsed.customCategories) ? parsed.customCategories : [],
      countryOverrides: parsed.countryOverrides || {},
      subcategoryOverrides: parsed.subcategoryOverrides || {},
      customProductTypes: Array.isArray(parsed.customProductTypes) ? parsed.customProductTypes : [],
    };
    writeCachedTaxonomyOverrides(merged);
    return merged;
  } catch (err) {
    if (!isFirestoreOfflineError(err)) {
      const code = (err as { code?: string })?.code;
      if (code === 'permission-denied') {
        handleFirestoreError(err, OperationType.GET, path);
      }
    }
    return readCachedTaxonomyOverrides();
  }
}

export async function saveTaxonomyOverrides(
  overrides: TaxonomyOverrideState,
  adminUid: string,
  summary: string
): Promise<{ ok: boolean; versionId: string; error?: string }> {
  // Integrity guard: refuse to save duplicate IDs or circular trees
  const mergedCats = getAllMergedCategories(overrides);
  const check = validateTaxonomyTree(mergedCats);
  if (!check.valid) {
    return {
      ok: false,
      versionId: '',
      error: `Integrity check failed (duplicates: ${check.duplicateIds.length}, circular: ${check.circularIds.length}, orphans: ${check.orphanParentIds.length}, prohibited/illegal: ${check.prohibitedIds.length}).`,
    };
  }

  const now = Date.now();
  const nextVersion = `${TAXONOMY_VERSION}-${now.toString(36)}`;
  const payload: TaxonomyOverrideState = {
    ...overrides,
    version: nextVersion,
    updatedAt: now,
  };
  const payloadJson = JSON.stringify(payload);
  if (payloadJson.length > 450000) {
    return {
      ok: false,
      versionId: '',
      error: 'Taxonomy override payload exceeds compact document limit (450 KB).',
    };
  }

  const safeSummary = (summary || 'Updated global taxonomy configuration').trim().slice(0, 240);
  const safeUid = (adminUid || 'admin').slice(0, 128);

  try {
    await setDoc(doc(db, META_COLLECTION, META_DOC_ID), {
      id: META_DOC_ID,
      version: nextVersion,
      payloadJson,
      summary: safeSummary,
      updatedByUid: safeUid,
      updatedAtMs: now,
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, VERSIONS_COLLECTION, nextVersion.replace(/[^a-zA-Z0-9_-]/g, '_')), {
      id: nextVersion.replace(/[^a-zA-Z0-9_-]/g, '_'),
      version: nextVersion,
      summary: safeSummary,
      updatedByUid: safeUid,
      hubsCount: 9,
      categoriesCount: mergedCats.length,
      countriesCount: COUNTRY_COVERAGE_STATS.totalIsoCountries,
      updatedAtMs: now,
      createdAt: serverTimestamp(),
    });

    writeCachedTaxonomyOverrides(payload);
    return { ok: true, versionId: nextVersion };
  } catch (err) {
    // Still cache locally if user is testing offline, while surfacing honest error
    writeCachedTaxonomyOverrides(payload);
    const code = (err as { code?: string })?.code;
    if (code === 'permission-denied') {
      handleFirestoreError(err, OperationType.WRITE, `${META_COLLECTION}/${META_DOC_ID}`);
    }
    return {
      ok: false,
      versionId: nextVersion,
      error:
        err instanceof Error
          ? err.message
          : 'Could not save to Firestore. Saved locally for preview.',
    };
  }
}

export async function fetchTaxonomyVersions(): Promise<TaxonomyVersionRecord[]> {
  try {
    const q = query(
      collection(db, VERSIONS_COLLECTION),
      orderBy('updatedAtMs', 'desc'),
      limit(15)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        version: String(data.version || d.id),
        updatedAt: Number(data.updatedAtMs || Date.now()),
        updatedByUid: typeof data.updatedByUid === 'string' ? data.updatedByUid : undefined,
        summary: String(data.summary || ''),
        hubsCount: Number(data.hubsCount || 9),
        categoriesCount: Number(data.categoriesCount || 0),
        countriesCount: Number(data.countriesCount || 0),
      };
    });
  } catch {
    return [];
  }
}
