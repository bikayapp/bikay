import type { Express } from 'express';
import { registerAdminRoutes } from './admin.ts';
import { registerAiRoutes } from './ai.ts';
import { registerAuthOtpRoutes } from './authOtp.ts';
import { registerPaymentRoutes } from './payments.ts';
import { registerSeoAndAdRoutes } from './seoAds.ts';
import { registerTaxonomyRoutes } from './taxonomy.ts';
import { registerUploadRoutes } from './uploads.ts';

/**
 * Centralized backend route registry.
 *
 * Domain Route Modules:
 * - uploads.ts   -> /api/uploads/*, /uploads/:fileName
 * - admin.ts     -> /api/admin/* (health, storage/service vaults, feed proxy)
 * - ai.ts        -> /api/ai/*, /api/listings/check-spam
 * - payments.ts  -> /api/payments/* (escrow & checkout intents)
 * - authOtp.ts   -> /api/auth/* (HMAC-signed phone OTP challenge/verify)
 * - seoAds.ts    -> /api/health, /robots.txt, /sitemap.xml, /api/ads/*
 * - taxonomy.ts  -> /api/taxonomy/*, /api/admin/taxonomy/validate
 */
export function registerAllRoutes(app: Express): void {
  registerUploadRoutes(app);
  registerAdminRoutes(app);
  registerAiRoutes(app);
  registerPaymentRoutes(app);
  registerAuthOtpRoutes(app);
  registerSeoAndAdRoutes(app);
  registerTaxonomyRoutes(app);
}
