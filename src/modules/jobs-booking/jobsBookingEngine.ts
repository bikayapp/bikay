/**
 * @fileoverview Structured Jobs Application & Service Appointment Booking Engine.
 * Enforces BIKAY's global legal-only policy on every job post and service booking.
 */

import type { Listing } from '../../types/marketplace';
import { checkLegalCompliance } from '../../lib/legalCompliance';
import { toSafeExternalUrl } from '../../lib/urlSafety';

export type JobEmploymentType = 'full_time' | 'part_time' | 'contract' | 'internship' | 'remote';
export type ServiceLocationMode = 'onsite' | 'in_shop' | 'remote';

export interface JobPostingInput {
  title: string;
  companyName: string;
  description: string;
  employmentType: JobEmploymentType;
  salaryMin?: number | null;
  salaryMax?: number | null;
  currency?: string;
  countryCode?: string;
}

export interface JobApplicationDraft {
  listingId: string;
  applicantName: string;
  email: string;
  phone?: string;
  coverNote: string;
  portfolioOrCvUrl?: string;
}

export interface ServiceBookingDraft {
  listingId: string;
  serviceTitle: string;
  serviceDescription?: string;
  customerName: string;
  contactPhone: string;
  preferredDateIso: string;
  preferredTimeSlot: string;
  durationMinutes: number;
  locationMode: ServiceLocationMode;
  notes?: string;
  countryCode?: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  sanitizedUrl?: string;
}

export function isJobListing(listing: Pick<Listing, 'hubId' | 'category'>): boolean {
  return listing.hubId === 'hub_jobs' || /\bjobs?\b/i.test(listing.category || '');
}

export function isServiceListing(listing: Pick<Listing, 'hubId' | 'category'>): boolean {
  return listing.hubId === 'hub_services' || /\bservices?\b/i.test(listing.category || '');
}

export function validateJobPosting(input: JobPostingInput): ValidationResult {
  const errors: string[] = [];
  if (input.title.trim().length < 3) errors.push('Enter a clear job title (at least 3 characters).');
  if (input.companyName.trim().length < 2) errors.push('Enter a valid employer or company name.');
  if (input.description.trim().length < 20) {
    errors.push('Describe the lawful job duties and requirements (at least 20 characters).');
  }
  if (input.salaryMin != null && input.salaryMin < 0) errors.push('Minimum salary cannot be negative.');
  if (input.salaryMax != null && input.salaryMax < 0) errors.push('Maximum salary cannot be negative.');
  if (
    input.salaryMin != null &&
    input.salaryMax != null &&
    input.salaryMax < input.salaryMin
  ) {
    errors.push('Maximum salary must be greater than or equal to minimum salary.');
  }

  const legal = checkLegalCompliance({
    title: `${input.title} ${input.companyName}`,
    description: input.description,
    categoryName: 'Jobs',
    countryCode: input.countryCode,
  });
  if (!legal.allowed) {
    errors.push(legal.policyMessage);
  }

  return { valid: errors.length === 0, errors };
}

export function validateJobApplication(draft: JobApplicationDraft): ValidationResult {
  const errors: string[] = [];
  if (draft.applicantName.trim().length < 2) errors.push('Enter your full name.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) {
    errors.push('Enter a valid email address.');
  }
  if (draft.coverNote.trim().length < 15) {
    errors.push('Add a short cover note (at least 15 characters).');
  }

  let sanitizedUrl: string | undefined;
  if (draft.portfolioOrCvUrl?.trim()) {
    const safe = toSafeExternalUrl(draft.portfolioOrCvUrl.trim());
    if (!safe) {
      errors.push('Portfolio or CV link must be a valid https:// URL.');
    } else {
      sanitizedUrl = safe;
    }
  }

  return { valid: errors.length === 0, errors, sanitizedUrl };
}

export function validateServiceBooking(draft: ServiceBookingDraft): ValidationResult {
  const errors: string[] = [];
  if (draft.customerName.trim().length < 2) errors.push('Enter your name.');
  if (draft.contactPhone.trim().length < 7) errors.push('Enter a valid contact phone number.');

  const dateMs = Date.parse(draft.preferredDateIso);
  if (!Number.isFinite(dateMs)) {
    errors.push('Choose a valid appointment date.');
  } else {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    if (dateMs < todayStart.getTime()) {
      errors.push('Appointment date cannot be in the past.');
    }
  }

  if (!draft.preferredTimeSlot.trim()) errors.push('Select a preferred time slot.');
  if (!Number.isFinite(draft.durationMinutes) || draft.durationMinutes < 15 || draft.durationMinutes > 480) {
    errors.push('Service duration must be between 15 minutes and 8 hours.');
  }

  const legal = checkLegalCompliance({
    title: draft.serviceTitle,
    description: `${draft.serviceDescription || ''} ${draft.notes || ''}`,
    categoryName: 'Services',
    countryCode: draft.countryCode,
  });
  if (!legal.allowed) {
    errors.push(legal.policyMessage);
  }

  return { valid: errors.length === 0, errors };
}
