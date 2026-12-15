import assert from 'node:assert/strict';

/**
 * Payload-First Security TDD suite validating the Dirty Dozen attack payloads
 * against Bikay's data invariants, home-country lock, and 3-vertical separation.
 */
interface SimulatedAuth {
  uid: string;
  email: string;
  emailVerified: boolean;
  isAdmin: boolean;
  homeCountryCode: string;
}

const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

function canCreateListing(auth: SimulatedAuth | null, id: string, data: Record<string, unknown>): boolean {
  if (!auth || !auth.emailVerified) return false;
  if (!VALID_ID_RE.test(id)) return false;
  if (data.sellerId !== auth.uid) return false;
  if (!['products', 'real_estate', 'auto'].includes(String(data.vertical))) return false;
  if (!auth.isAdmin && data.countryCode !== auth.homeCountryCode) return false;
  if (data.status !== 'pending_verification' && !auth.isAdmin) return false;
  if (data.createdAt !== 'REQUEST_TIME' || data.updatedAt !== 'REQUEST_TIME') return false;
  return true;
}

function canUpdateUserPublic(
  auth: SimulatedAuth | null,
  userId: string,
  existing: Record<string, unknown>,
  incoming: Record<string, unknown>
): boolean {
  if (!auth || !auth.emailVerified) return false;
  if (auth.uid !== userId && !auth.isAdmin) return false;
  if (!auth.isAdmin && incoming.countryCode !== existing.countryCode) return false;
  if (!auth.isAdmin && incoming.countryLocked !== existing.countryLocked) return false;
  if (!auth.isAdmin && incoming.verificationStatus !== existing.verificationStatus) return false;
  if (!auth.isAdmin && (incoming.ratingAvg !== existing.ratingAvg || incoming.ratingCount !== existing.ratingCount)) {
    return false;
  }
  return true;
}

function canReadPrivate(auth: SimulatedAuth | null, targetUid: string): boolean {
  if (!auth) return false;
  return auth.uid === targetUid || (auth.isAdmin && auth.emailVerified);
}

function canUpdateOrder(
  auth: SimulatedAuth | null,
  existingStatus: string,
  nextStatus: string
): boolean {
  if (!auth || !auth.emailVerified) return false;
  if ((existingStatus === 'released' || existingStatus === 'refunded') && !auth.isAdmin) return false;
  return ['held_in_escrow', 'meetup_confirmed', 'released', 'refunded'].includes(nextStatus);
}

export function runDirtyDozenChecks(): void {
  const userA: SimulatedAuth = {
    uid: 'userA',
    email: 'a@example.com',
    emailVerified: true,
    isAdmin: false,
    homeCountryCode: 'IN',
  };
  const unverified: SimulatedAuth = {
    uid: 'spoof',
    email: 'bikayapp@gmail.com',
    emailVerified: false,
    isAdmin: false,
    homeCountryCode: 'IN',
  };

  // 1. Direct active listing bypass
  assert.equal(
    canCreateListing(userA, 'list_1', {
      sellerId: 'userA',
      vertical: 'products',
      countryCode: 'IN',
      status: 'active',
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
    }),
    false
  );

  // 2. Self-verification escalation
  assert.equal(
    canUpdateUserPublic(
      userA,
      'userA',
      { countryCode: 'IN', countryLocked: true, verificationStatus: 'unverified', ratingAvg: 0, ratingCount: 0 },
      { countryCode: 'IN', countryLocked: true, verificationStatus: 'verified', ratingAvg: 0, ratingCount: 0 }
    ),
    false
  );

  // 3. Cross-country mutation attempt after lock
  assert.equal(
    canUpdateUserPublic(
      userA,
      'userA',
      { countryCode: 'IN', countryLocked: true, verificationStatus: 'unverified', ratingAvg: 0, ratingCount: 0 },
      { countryCode: 'US', countryLocked: true, verificationStatus: 'unverified', ratingAvg: 0, ratingCount: 0 }
    ),
    false
  );

  // 4. Cross-country listing attempt blocked
  assert.equal(
    canCreateListing(userA, 'list_cross', {
      sellerId: 'userA',
      vertical: 'auto',
      countryCode: 'US',
      status: 'pending_verification',
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
    }),
    false
  );

  // 5. PII blanket read
  assert.equal(canReadPrivate(userA, 'userB'), false);

  // 6. Email spoofing without email_verified
  assert.equal(
    canCreateListing(unverified, 'list_2', {
      sellerId: 'spoof',
      vertical: 'real_estate',
      countryCode: 'IN',
      status: 'pending_verification',
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
    }),
    false
  );

  // 7. Seller ID spoofing
  assert.equal(
    canCreateListing(userA, 'list_3', {
      sellerId: 'userB',
      vertical: 'products',
      countryCode: 'IN',
      status: 'pending_verification',
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
    }),
    false
  );

  // 8. ID poisoning
  assert.equal(
    canCreateListing(userA, 'bad/id$!'.repeat(30), {
      sellerId: 'userA',
      vertical: 'products',
      countryCode: 'IN',
      status: 'pending_verification',
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
    }),
    false
  );

  // 9. Terminal escrow reopen
  assert.equal(canUpdateOrder(userA, 'released', 'held_in_escrow'), false);

  // 10. Backdated timestamp spoofing
  assert.equal(
    canCreateListing(userA, 'list_4', {
      sellerId: 'userA',
      vertical: 'products',
      countryCode: 'IN',
      status: 'pending_verification',
      createdAt: '2020-01-01T00:00:00Z',
      updatedAt: 'REQUEST_TIME',
    }),
    false
  );

  // 11. Legitimate pending_verification Real Estate listing inside home country passes
  assert.equal(
    canCreateListing(userA, 'list_valid_re', {
      sellerId: 'userA',
      vertical: 'real_estate',
      countryCode: 'IN',
      status: 'pending_verification',
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
    }),
    true
  );

  // 12. Non-superadmin or secret-key injection on /serviceProviders blocked
  const canWriteServiceProvider = (
    auth: SimulatedAuth | null,
    isSuperAdmin: boolean,
    data: Record<string, unknown>
  ): boolean => {
    if (!auth || !auth.emailVerified || !isSuperAdmin) return false;
    if ('secretKey' in data || 'accessKey' in data) return false;
    if (data.updatedAt !== 'REQUEST_TIME') return false;
    return true;
  };
  assert.equal(
    canWriteServiceProvider(userA, false, { updatedAt: 'REQUEST_TIME' }),
    false
  );
  assert.equal(
    canWriteServiceProvider(
      { uid: 'adm1', email: 'bikayapp@gmail.com', emailVerified: true, isAdmin: true, homeCountryCode: 'PK' },
      true,
      { secretKey: 'sk_live_leak', updatedAt: 'REQUEST_TIME' }
    ),
    false
  );
  assert.equal(
    canWriteServiceProvider(
      { uid: 'adm1', email: 'bikayapp@gmail.com', emailVerified: true, isAdmin: true, homeCountryCode: 'PK' },
      true,
      { updatedAt: 'REQUEST_TIME' }
    ),
    true
  );
}

runDirtyDozenChecks();

