# Bikay Marketplace — Modular Architecture & Security Guide

This guide gives developers, designers, and AI assistants a clear map of how Bikay's frontend modules, backend API routes, Firestore database, and security layers are organized.

---

## 1. Repository Layout

```text
/
├── server.ts                      # Express + Vite/SPA startup entrypoint (port 3000)
├── server/                        # Modular Node.js (TypeScript) backend
│   ├── config/
│   │   └── constants.ts           # Categories, currencies, upload MIME maps, Firebase config
│   ├── middleware/
│   │   └── security.ts            # Security headers, same-origin API guard, rate limiters
│   ├── lib/
│   │   ├── firebaseAuth.ts        # Bearer ID token & Admin Team role verification
│   │   ├── ssrf.ts                # Public HTTPS URL + DNS IP validation & XML/Host sanitizers
│   │   └── cloudStorage.ts        # AWS SigV4, R2, S3, GCS, Bunny, Supabase, Cloudinary signers
│   ├── state/
│   │   └── vault.ts               # Runtime active/fallback storage & service provider vault
│   └── routes/
│       ├── index.ts               # Centralized registerAllRoutes(app) registry
│       ├── uploads.ts             # /api/uploads/* (auth + magic-byte checks) & /uploads/:fileName
│       ├── admin.ts               # /api/admin/* (diagnostics, cloud/service config, feed proxy)
│       ├── ai.ts                  # /api/ai/* (search assist, listing pre-check, spam guard)
│       ├── payments.ts            # /api/payments/* (escrow & checkout intents)
│       ├── authOtp.ts             # /api/auth/* (UID-bound, single-use HMAC phone OTP)
│       ├── taxonomy.ts            # /api/taxonomy/* (9 hubs, 195 countries, schemas, legal policy)
│       └── seoAds.ts              # /api/health, /robots.txt, /sitemap.xml, /api/ads/*
├── src/
│   ├── App.tsx                    # Root shell, theme, navigation, modal & switchboard routing
│   ├── main.tsx                   # Resilient React bootstrap & global runtime recovery
│   ├── app/                       # Shell-level helpers & loading primitives
│   │   ├── urlSync.ts             # Query param sync (?listing=, ?store=, ?seller=, ?shop=)
│   │   └── ViewSkeletonFallback.tsx
│   ├── modules/                   # Domain-driven feature entrypoints & hook facades
│   │   ├── index.ts               # Master module barrel
│   │   ├── hooks.ts               # Typed slices over BikayContext (useAuthModule, useShopsModule, etc.)
│   │   ├── lazyViews.ts           # Centralized React.lazy route/modal loaders & prefetchers
│   │   ├── auth/                  # AuthModal, RegistrationLocationModal, VerificationTicksBadge
│   │   ├── marketplace/           # Explore, ListingDetail, ListingVisual, SellListing, Activity, Taxonomy UI
│   │   ├── search/                # Typo-tolerant suggestions, relevance ranking & dynamic filter chips
│   │   ├── orders/                # CartDrawer, OrderReceiptModal, 4-stage escrow timeline & tracking rules
│   │   ├── notifications/         # Inbox grouping, priority metadata & per-category unread badges
│   │   ├── compliance/            # Legal-only policy, trust score engine, URL safety & KYC readiness
│   │   ├── reviews/               # Verified-order ratings, star distributions & reputation tiers
│   │   ├── analytics/             # Real seller performance & admin hub/country/category insights
│   │   ├── jobs-booking/          # Lawful job applications & service appointment booking validation
│   │   ├── taxonomy/              # Global hubs, 195 countries, dynamic schemas/filters & legal policy
│   │   ├── shops/                 # ShopsDirectoryView, StoreQrModal, CartDrawer, OrderReceiptModal
│   │   ├── ads/                   # AdBannerSlot, DynamicAdZone, CreateAdModal, InterstitialAdOverlay
│   │   ├── wallet/                # WalletModal + walletSecurity helpers
│   │   ├── social/                # ProfileSettingsView, PublicUserProfilePage, MediaVisuals, SocialIcons
│   │   ├── messaging/             # ChatWorkspace
│   │   ├── location/              # CascadingLocationSelector, CountryToolkit, Maps, LocationExplorer
│   │   ├── support/               # SupportCenterModal, ReportTargetModal, LegalPolicy, ErrorBoundary
│   │   ├── admin/                 # AdminDashboard, AdminTaxonomyManager, TeamDashboard & governance tabs
│   │   └── shared/                # Header, SlideMenuDrawer, RoleSwitcher, PWAInstallButton, ThemeIcon, ToggleSwitch
│   ├── context/
│   │   └── BikayContext.tsx       # Global marketplace state, Firestore listeners & mutations
│   ├── hooks/                     # Shared React hooks (index.ts barrel)
│   │   ├── index.ts
│   │   ├── useOnlineStatus.ts
│   │   ├── usePWAInstall.ts
│   │   └── useSpatialNavigation.ts
│   ├── lib/                       # Core utilities & API/Firebase wrappers (index.ts barrel)
│   │   ├── index.ts
│   │   ├── firebase.ts            # Firebase SDK initialization (Auth, Firestore, Storage)
│   │   ├── apiClient.ts           # Centralized `/api/*` fetch wrapper (auto Bearer token attach)
│   │   ├── urlSafety.ts           # Protocol sanitizer (`toSafeExternalUrl`, `toSafeMediaUrl`)
│   │   ├── imageUploader.ts       # Client compression, animated GIF/WebP preservation & cascade
│   │   ├── quickPostHelper.ts     # Smart templates, classification & price presets
│   │   ├── searchSuggestionsEngine.ts
│   │   ├── supportDiagnostics.ts
│   │   ├── legalCompliance.ts     # Global legal-only policy engine (blocks illegal items/jobs/services)
│   │   ├── taxonomyEngine.ts      # Merged hubs/categories, conversions, schemas & tree validation
│   │   ├── taxonomyFirestore.ts   # Compact single-doc Firestore override & version log persistence
│   │   └── walletSecurity.ts
│   ├── data/                      # Namespaced datasets & presets (index.ts barrel)
│   ├── types/                     # Shared TypeScript contracts (index.ts barrel)
│   │   ├── index.ts
│   │   ├── marketplace.ts         # Listings, users, shops, orders & governance contracts
│   │   └── taxonomy.ts            # Global hubs, categories, 195 countries & dynamic schema contracts
│   └── components/                # Underlying UI component implementations (index.ts domain barrel)
├── firestore.rules                # Default-deny Firebase Security Rules & per-collection validators
├── firebase-blueprint.json        # Canonical Firestore collection & field contract
└── public/                        # Static icons, PWA assets & user media attachments
```

---

## 2. Module Import Conventions

- **New Feature Code:** Import components and typed state hooks from `src/modules/<domain>` (for example, `import { ShopsDirectoryView, useShopsModule } from './modules/shops'`).
- **Lazy Views & Prefetching:** Register any new route/modal view inside `src/modules/lazyViews.ts` rather than inline in `src/App.tsx`.
- **Shared Hooks & Libs:** Import from `src/hooks`, `src/lib`, or namespaced `src/data` barrels.
- **Backend Routes:** Add new Express route modules under `server/routes/<domain>.ts` using explicit `.ts` import paths and register them inside `server/routes/index.ts`.

---

## 3. How Key Systems Work Together

### Backend Route Structure (`server/`)
- **Entry (`server.ts`)**: Wires security middleware first (`applySecurityMiddleware`, `/api` origin guard), sets scoped JSON body size limits (`10mb` on `/api/uploads`, `1mb` elsewhere), invokes `registerAllRoutes(app)`, and attaches either static `dist/` serving (`NODE_ENV=production`) or Vite dev middleware.
- **Node 22 Native Compatibility**: All `server/**/*.ts` files use explicit `.ts` import paths and erasable TypeScript syntax (`import type`, `interface`, `type`), ensuring both `npm run dev` (`tsx server.ts`) and `npm start` (`node server.ts`) run cleanly.

### Frontend Data & Security Conventions (`src/`)
- **Domain Hook Facades (`src/modules/hooks.ts`)**: Prefer domain hooks (`useAuthModule`, `useLocationModule`, `useMarketplaceModule`, `useShopsModule`, `useAdsModule`, `useWalletModule`, `useSocialModule`, `useMessagingModule`, `useSupportModule`, `useGovernanceModule`, `useAdminModule`) so modules express clear boundaries over global state.
- **All `/api/*` Requests**: Use `apiFetch` / `apiPostJson` from `src/lib/apiClient.ts` so signed-in users' Firebase ID tokens are automatically forwarded in `Authorization: Bearer <idToken>`.
- **External User/Feed URLs**: Always pass user- or feed-supplied `href`/`src` values through `toSafeExternalUrl` or `toSafeMediaUrl` (`src/lib/urlSafety.ts`).
- **Admin Switchboards**: Platform features, regional rules, tick badges, subscription limits, theme templates, and service routing are stored in Firestore and consumed cleanly through `useGovernanceModule()` / `isFeatureEnabled(...)`.

---

## 4. Defense-in-Depth Security Controls

1. **Authentication & Authorization**:
   - Sensitive `/api/uploads/*`, `/api/ai/verify-listing`, `/api/listings/check-spam`, `/api/payments/*`, `/api/auth/*`, and `/api/admin/*` endpoints verify Firebase ID tokens server-side (`emailVerified === true`); admin routes also verify active admin/team membership in Firestore `/admins/{uid}`.
   - Firestore enforces default-deny rules (`match /{document=**} { allow read, write: if false; }`), per-field schemas, immutable audit logs, and role/ownership checks.
2. **SSRF & DNS-Rebinding Protection**:
   - Outbound server requests validate strict public `https:` syntax AND resolve DNS records via `dns.lookup(..., { all: true })` (`server/lib/ssrf.ts`), rejecting loopback, RFC1918, CGNAT, link-local metadata, and private IPv6 ranges.
3. **Abuse, Replay & Injection Defense**:
   - Bounded fixed-window rate limiters protect upload, AI, payment, OTP, feed-fetch, and ad-tracking endpoints.
   - Phone OTP challenges bind HMAC-SHA256 signatures to `{uid, phone, jti, expiresAt}` and enforce single-use nonce consumption with constant-time comparison (`crypto.timingSafeEqual`).
   - `/robots.txt` and `/sitemap.xml` sanitize Host values and XML-escape generated entries.
4. **Global Legal-Only Compliance Policy**:
   - `src/lib/legalCompliance.ts` acts as the single source of truth blocking illegal categories, jobs, products, and services across `SellListingModal`, `AdminTaxonomyManager`, `taxonomyEngine.validateTaxonomyTree()`, `taxonomyFirestore.saveTaxonomyOverrides()`, `/api/admin/taxonomy/validate`, and `/api/listings/check-spam`.
