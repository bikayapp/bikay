/**
 * Master barrel for BIKAY domain modules.
 *
 * Modules:
 * - auth        (sign-in, registration location, verification ticks)
 * - marketplace   (explore feed, listing detail, sell modal, activity studio)
 * - search        (typo-tolerant suggestions, relevance ranking, dynamic filters)
 * - orders        (cart checkout, COD/escrow timeline, receipts, handover & disputes)
 * - notifications (categorized inbox, date grouping, priority & unread counts)
 * - compliance    (legal-only policy, trust scoring, URL safety, KYC readiness)
 * - reviews       (verified-order ratings, distributions, reputation tiers)
 * - analytics     (real seller performance & admin hub/country/category insights)
 * - jobs-booking  (lawful job applications & service appointment scheduling)
 * - taxonomy      (9 global hubs, 195 countries, dynamic schemas, filters, legal policy)
 * - shops         (multi-shop directory, QR flyer, cart, order receipts)
 * - ads           (banner slots, campaign creator, interstitial overlay)
 * - wallet        (digital wallet UI, vouchers, security helpers)
 * - social        (profiles, presence visuals, social links)
 * - messaging     (real-time buyer/seller chat)
 * - location      (cascading selectors, maps, country toolkit)
 * - support       (support center, abuse reports, legal compliance, error boundary)
 * - admin         (super admin console, team dashboard, governance & taxonomy tabs)
 * - shared        (header, slide drawer, role switcher, PWA & form controls)
 */

export * from './hooks';
export * as AuthModule from './auth';
export * as MarketplaceModule from './marketplace';
export * as SearchModule from './search';
export * as OrdersModule from './orders';
export * as NotificationsModule from './notifications';
export * as ComplianceModule from './compliance';
export * as ReviewsModule from './reviews';
export * as AnalyticsModule from './analytics';
export * as JobsBookingModule from './jobs-booking';
export * as TaxonomyModule from './taxonomy';
export * as ShopsModule from './shops';
export * as AdsModule from './ads';
export * as WalletModule from './wallet';
export * as SocialModule from './social';
export * as MessagingModule from './messaging';
export * as LocationModule from './location';
export * as SupportModule from './support';
export * as AdminModule from './admin';
export * as SharedModule from './shared';
