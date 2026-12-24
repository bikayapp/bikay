# Security Summary

Bikay Marketplace's backend (`server.ts`, `server/`), frontend (`src/`), and Firestore access controls (`firestore.rules`) were organized into clear domain modules and hardened across authentication, server-side outbound request validation, rate limiting, client-side link/DOM safety, HTTP headers, and database authorization rules.

### Key Architectural & Security Improvements
- **Modular Codebase & Architecture Guide (`server/`, `src/lib/`, `ARCHITECTURE.md`)**: Separated the monolithic 2,566-line server into focused modules (`config/constants.ts`, `middleware/security.ts`, `lib/firebaseAuth.ts`, `lib/ssrf.ts`, `lib/cloudStorage.ts`, `state/vault.ts`, `routes/*`) alongside centralized client helpers (`src/lib/apiClient.ts`, `src/lib/urlSafety.ts`) and `ARCHITECTURE.md`.
- **Authenticated API Boundaries (`server/lib/firebaseAuth.ts`, `server/routes/*`, `src/lib/apiClient.ts`)**: Enforced verified Firebase Bearer ID token authentication on upload relays/presigners (`/api/uploads/*`), AI verification (`/api/ai/verify-listing`), spam checks (`/api/listings/check-spam`), payment intent creation (`/api/payments/*`), and OTP challenge routes (`/api/auth/*`), plus `feature_controls` parity in admin verification.
- **SSRF & DNS-Rebinding Protection (`server/lib/ssrf.ts`)**: Added DNS resolution verification (`dns.lookup` over all A/AAAA records) on top of strict `https:` syntax checks across cloud storage endpoints and every redirect hop of `/api/admin/feeds/fetch`, blocking loopback, private RFC1918, link-local metadata (`169.254.169.254`), CGNAT, and private IPv6 destinations.
- **Abuse, Replay & Injection Defense (`server/middleware/security.ts`, `server/routes/authOtp.ts`, `server/routes/seoAds.ts`)**: Added bounded rate limiters across sensitive endpoints, UID-bound single-use `jti` nonces with constant-time HMAC verification (`crypto.timingSafeEqual`) for phone OTP, Host-header sanitization and XML escaping for `/robots.txt` and `/sitemap.xml`, and defense-in-depth HTTP security headers (`X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, HSTS in production, and same-origin `/api` checks while preserving preview iframe compatibility).
- **Frontend DOM & Protocol Sanitization (`src/main.tsx`, `src/lib/urlSafety.ts`, UI components)**: Eliminated `rootEl.innerHTML` assignment in `src/main.tsx` and enforced strict `http:`/`https:`/safe-path checks via `toSafeExternalUrl` and `toSafeMediaUrl` on user- and feed-supplied links (`buyLink`, `targetUrl`, `sourceUrl`, `claimSourceUrl`, `handoverPhotoUrl`, support screenshots, and report evidence).
- **Tightened & Deployed Firestore Rules (`firestore.rules`)**: Scoped non-admin notification creation to valid user-owned/peer event types (blocking admin notification spoofing), enforced order-buyer/seller/listing consistency on `reviews` creation, blocked self-follows on `socialConnections`, and verified target listing existence on `listingEngagements`. Validated with `npx eslint firestore.rules` and deployed live.
- **Dependency Audit Status**: Audited workspace dependencies with `bun audit`. Remaining 6 advisories (`@grpc/grpc-js@1.9.16` via `firebase`, `glob@11.1.0` via `vite-plugin-pwa`, and `minimatch` via `eslint` / `workbox-build` / `@firebase/eslint-plugin-security-rules`) are pinned in transitive package trees with no untrusted direct runtime exposure.

---

## PoC Verification

1. **Unauthenticated Upload, AI Quota, Payment & OTP Endpoints Blocked (`401 Unauthorized`)**:
   - *Before*: Anonymous callers could `POST` directly to `/api/uploads/image`, `/api/uploads/presign`, `/api/ai/verify-listing`, `/api/payments/create-intent`, and `/api/auth/send-phone-otp` without credentials.
   - *Verification Trace*: Sending unauthenticated `POST` requests to all five endpoints against `http://localhost:3000` after refactoring returned `HTTP 401 {"error":"Authentication required. Please sign in."}`, while authenticated requests via `src/lib/apiClient.ts` (`apiFetch`) attach `Authorization: Bearer <idToken>`.

2. **Cross-Origin API Requests Denied (`403 Forbidden`)**:
   - *Before*: Cross-origin browser scripts targeting `/api/*` were not rejected at the origin layer.
   - *Verification Trace*: Requesting `GET http://localhost:3000/api/health` with header `Origin: https://evil.example.com` returned `HTTP 403` from `apiOriginGuard`.

3. **Untrusted Host Header & XML Injection Neutralized**:
   - *Before*: `/robots.txt` and `/sitemap.xml` interpolated `req.get('host')` directly without origin validation or XML escaping.
   - *Verification Trace*: Requesting `GET http://localhost:3000/robots.txt` with `Host: attacker.com/evil?x=1` returned `Sitemap: https://ais-dev-fyq65zyo2kii6pzh3k555h-278315783473.asia-east1.run.app/sitemap.xml` via `sanitizePublicOrigin`, and `<loc>` entries in `/sitemap.xml` pass through `escapeXml`.

4. **DNS-Rebinding SSRF & Raw DOM Sink Hardened**:
   - *Verification*: `resolveAndVerifyPublicHost` in `server/lib/ssrf.ts` rejects any domain resolving via `dns.lookup(..., { all: true })` to loopback, RFC1918, CGNAT, link-local, or private IPv6 ranges before outbound fetches occur. On the client, `src/main.tsx` constructs mount error UI strictly with `document.createElement` and `textContent`, and `src/lib/urlSafety.ts` blocks `javascript:` / `data:text/html` links across listing, shop, ad, profile claim, and support views.

5. **OTP Replay Prevention & Firestore Rule Validation**:
   - *Verification*: `POST /api/auth/verify-phone-otp` verifies `parsed.uid === auth.uid`, rejects already-consumed `jti` nonces via `consumedNonces`, and validates the HMAC-SHA256 digest with `crypto.timingSafeEqual`. `npx eslint firestore.rules` exited with code `0`, rules deployed successfully, and `npm run lint` (`tsc --noEmit`) + `npm run build` (`vite build`) + `node --check` across all 13 server modules passed cleanly.
