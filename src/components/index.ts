/**
 * Domain-grouped component barrel.
 * Prefer importing from `src/modules/<domain>` for new code.
 */

// Auth & Verification
export * from '../modules/auth';

// Marketplace, Listings & Activity
export * from '../modules/marketplace';

// Shops, Cart & Receipts
export * from '../modules/shops';

// Ads & Promotions
export * from '../modules/ads';

// Wallet
export { WalletModal } from './WalletModal';

// Profile & Social
export * from '../modules/social';

// Messaging
export { ChatWorkspace } from './ChatWorkspace';

// Location & Maps
export * from '../modules/location';

// Support & Safety
export * from '../modules/support';

// Admin & Governance
export * from '../modules/admin';

// Shared Shell & Controls
export * from '../modules/shared';
