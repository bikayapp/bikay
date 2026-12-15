# Bikay Firestore Security Specification

## 1. Data Invariants
1. **Mandatory Listing Verification**: No standard user can create a listing with `status: "active"`; all newly created listings must enter `status: "pending_verification"`. Only verified admins can transition a listing to `"active"` or `"rejected"`.
2. **PII Isolation**: User emails, phone numbers, street addresses, and notification settings live exclusively in `/usersPrivate/{userId}`, readable and writable only by the owner or verified admins. Public seller cards read only `/usersPublic/{userId}`.
3. **Self-Verification Prevention**: Users cannot write `verificationStatus: "verified"` or alter `ratingAvg`, `ratingCount`, or `completedSales` on `/usersPublic/{userId}`.
4. **Master Gate Chat Isolation**: Messages in `/conversations/{conversationId}/messages/{messageId}` are strictly restricted to the `buyerId` or `sellerId` named on the parent `/conversations/{conversationId}` document.
5. **Terminal Order Locking**: Once an `/orders/{orderId}` reaches `"released"` or `"refunded"`, non-admin updates are strictly rejected.
6. **Verified Review Integrity**: A review in `/reviews/{reviewId}` requires an existing parent `/orders/{orderId}` owned by `request.auth.uid` as `buyerId`.
7. **Strict Server Timestamps & Immutable Keys**: All `createdAt` and `updatedAt` timestamps must equal `request.time`. Owner/seller/buyer IDs are immutable after creation.
8. **Zero Blanket List Queries**: Every `allow list` rule evaluates `resource.data` against status or participant UID so unauthorized scraping is blocked at the rule layer.

## 2. The "Dirty Dozen" Attack Payloads
1. **Direct Active Listing Bypass**: Seller attempts to create `/listings/l1` with `status: "active"`. -> `PERMISSION_DENIED`
2. **Ghost Field Shadow Update**: Seller updates `/listings/l1` including an extra key `isPromoted: true`. -> `PERMISSION_DENIED`
3. **Self-Verification Escalation**: User updates `/usersPublic/u1` setting `verificationStatus: "verified"`. -> `PERMISSION_DENIED`
4. **PII Blanket Read**: Signed-in User B calls `get` or `list` on `/usersPrivate/uA`. -> `PERMISSION_DENIED`
5. **Email Spoofing Without Verification**: Unverified auth token (`email_verified: false`) attempts admin moderation or write. -> `PERMISSION_DENIED`
6. **Seller ID Spoofing**: User A creates `/listings/l2` with `sellerId: "userB"`. -> `PERMISSION_DENIED`
7. **ID Poisoning**: Attacker creates `/listings/<2000-char-invalid-id>` with special characters. -> `PERMISSION_DENIED`
8. **Chat Eavesdropping**: User C (neither buyer nor seller) reads `/conversations/c1/messages/m1`. -> `PERMISSION_DENIED`
9. **Terminal Escrow Reopen**: User attempts to update `/orders/o1` from `"released"` back to `"held_in_escrow"`. -> `PERMISSION_DENIED`
10. **Fake Review Without Order**: Attacker creates `/reviews/r1` referencing a non-existent `orderId`. -> `PERMISSION_DENIED`
11. **Backdated Timestamp Spoofing**: User creates `/listings/l3` with a client-forged `createdAt` instead of `request.time`. -> `PERMISSION_DENIED`
12. **Notification Hijack**: User A attempts to list `/notifications` belonging to User B. -> `PERMISSION_DENIED`
13. **Service Provider Secret Injection / Hijack**: Non-SuperAdmin or unverified user attempts to write `/serviceProviders/*` or `/publicServiceRouting/*`, or inject an unauthorized secret field into Firestore. -> `PERMISSION_DENIED`

