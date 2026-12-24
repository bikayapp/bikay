/**
 * @fileoverview Unified Trust, Safety, Verification & Legal Compliance Engine.
 */

import type { Listing, UserPublic } from '../../types/marketplace';
import { checkLegalCompliance, getCountryLegalNote } from '../../lib/legalCompliance';

export interface TrustCheckItem {
  id: string;
  label: string;
  passed: boolean;
  critical?: boolean;
  note?: string;
}

export interface ListingTrustEvaluation {
  score: number; // 0-100
  status: 'trusted' | 'review_recommended' | 'blocked_illegal';
  legalAllowed: boolean;
  checks: TrustCheckItem[];
  countryNote: string;
}

export interface AccountSafetySummary {
  readyToPost: boolean;
  emailVerified: boolean;
  locationLocked: boolean;
  kycVerified: boolean;
  missingSteps: string[];
}

export function evaluateListingTrustScore(
  listing: Pick<
    Listing,
    'title' | 'description' | 'category' | 'price' | 'imageUrls' | 'city' | 'countryCode' | 'sellerVerified'
  >,
  countryCode?: string
): ListingTrustEvaluation {
  const effectiveCountry = (countryCode || listing.countryCode || '').toUpperCase();
  const legal = checkLegalCompliance({
    title: listing.title,
    description: listing.description,
    categoryName: listing.category,
    countryCode: effectiveCountry,
  });

  const checks: TrustCheckItem[] = [
    {
      id: 'legal_policy',
      label: 'Global legal-only compliance',
      passed: legal.allowed,
      critical: true,
      note: legal.allowed ? undefined : legal.reasons[0],
    },
    {
      id: 'seller_verified',
      label: 'Verified seller identity',
      passed: Boolean(listing.sellerVerified),
    },
    {
      id: 'media_present',
      label: 'Listing photos attached',
      passed: Array.isArray(listing.imageUrls) && listing.imageUrls.length > 0,
    },
    {
      id: 'description_quality',
      label: 'Clear item/service description',
      passed: (listing.description || '').trim().length >= 30,
    },
    {
      id: 'price_valid',
      label: 'Valid transparent pricing',
      passed: Number.isFinite(listing.price) && listing.price >= 0,
    },
    {
      id: 'location_present',
      label: 'Verified country & city',
      passed: Boolean(listing.countryCode && listing.city),
    },
  ];

  if (!legal.allowed) {
    return {
      score: 0,
      status: 'blocked_illegal',
      legalAllowed: false,
      checks,
      countryNote: getCountryLegalNote(effectiveCountry),
    };
  }

  let score = 30; // baseline for legal pass
  if (listing.sellerVerified) score += 25;
  if (Array.isArray(listing.imageUrls) && listing.imageUrls.length > 0) score += 15;
  if ((listing.description || '').trim().length >= 30) score += 12;
  if (Number.isFinite(listing.price) && listing.price >= 0) score += 8;
  if (listing.countryCode && listing.city) score += 10;

  return {
    score: Math.min(100, score),
    status: score >= 75 ? 'trusted' : 'review_recommended',
    legalAllowed: true,
    checks,
    countryNote: getCountryLegalNote(effectiveCountry),
  };
}

export function evaluateAccountSafetyState(input: {
  emailVerified: boolean;
  userPublic: UserPublic | null;
}): AccountSafetySummary {
  const emailVerified = Boolean(input.emailVerified);
  const locationLocked = Boolean(input.userPublic?.countryCode && input.userPublic?.countryLocked);
  const kycVerified = input.userPublic?.verificationStatus === 'verified';

  const missingSteps: string[] = [];
  if (!emailVerified) missingSteps.push('Verify your email address');
  if (!locationLocked) missingSteps.push('Confirm your home country & city');

  return {
    readyToPost: missingSteps.length === 0,
    emailVerified,
    locationLocked,
    kycVerified,
    missingSteps,
  };
}
