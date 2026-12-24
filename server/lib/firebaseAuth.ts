import type { Request } from 'express';
import {
  ALL_ADMIN_PERMISSIONS,
  FIREBASE_CONFIG,
  SUPER_ADMIN_EMAIL,
} from '../config/constants.ts';

export type VerifiedUserResult =
  | { ok: true; uid: string; email: string; idToken: string }
  | { ok: false; status: number; error: string };

export type VerifiedAdminResult =
  | {
      ok: true;
      uid: string;
      email: string;
      isSuperAdmin: boolean;
      permissions: string[];
      hasExplicitPermissions: boolean;
    }
  | { ok: false; status: number; error: string };

/**
 * Verifies a Firebase Auth Bearer ID token via Google Identity Toolkit and ensures
 * the caller has a verified email address (matching Firestore security rules).
 */
export async function verifyFirebaseUserFromRequest(req: Request): Promise<VerifiedUserResult> {
  const authHeader = typeof req.headers.authorization === 'string' ? req.headers.authorization : '';
  const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  if (!idToken || idToken.length > 8192 || !FIREBASE_CONFIG.apiKey) {
    return { ok: false, status: 401, error: 'Authentication required. Please sign in.' };
  }

  try {
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_CONFIG.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        signal: AbortSignal.timeout(6000),
      }
    );
    if (!lookupRes.ok) {
      return { ok: false, status: 401, error: 'Invalid or expired authentication session.' };
    }
    const lookupJson = (await lookupRes.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean; disabled?: boolean }>;
    };
    const userInfo = lookupJson.users?.[0];
    if (
      !userInfo?.localId ||
      !userInfo?.email ||
      userInfo.emailVerified !== true ||
      userInfo.disabled === true
    ) {
      return { ok: false, status: 403, error: 'Verified email account required.' };
    }
    return {
      ok: true,
      uid: userInfo.localId,
      email: userInfo.email,
      idToken,
    };
  } catch {
    return { ok: false, status: 503, error: 'Unable to verify authentication session.' };
  }
}

/**
 * Verifies that the authenticated Firebase user holds an active Super Admin or
 * Admin Team role inside Firestore `/admins/{uid}`.
 */
export async function verifyFirebaseAdminFromRequest(req: Request): Promise<VerifiedAdminResult> {
  const userAuth = await verifyFirebaseUserFromRequest(req);
  if (userAuth.ok === false) {
    return userAuth;
  }

  if (userAuth.email.toLowerCase() === SUPER_ADMIN_EMAIL) {
    return {
      ok: true,
      uid: userAuth.uid,
      email: userAuth.email,
      isSuperAdmin: true,
      permissions: [...ALL_ADMIN_PERMISSIONS],
      hasExplicitPermissions: true,
    };
  }

  try {
    if (FIREBASE_CONFIG.projectId && FIREBASE_CONFIG.firestoreDatabaseId) {
      const adminDocUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        FIREBASE_CONFIG.projectId
      )}/databases/${encodeURIComponent(
        FIREBASE_CONFIG.firestoreDatabaseId
      )}/documents/admins/${encodeURIComponent(userAuth.uid)}`;

      const adminDocRes = await fetch(adminDocUrl, {
        headers: { Authorization: `Bearer ${userAuth.idToken}` },
        signal: AbortSignal.timeout(6000),
      });

      if (adminDocRes.ok) {
        const docJson = (await adminDocRes.json()) as {
          fields?: {
            active?: { booleanValue?: boolean };
            role?: { stringValue?: string };
            permissions?: { arrayValue?: { values?: Array<{ stringValue?: string }> } };
          };
        };
        if (docJson.fields?.active?.booleanValue === false) {
          return { ok: false, status: 403, error: 'Team member access is currently paused.' };
        }
        const roleVal = docJson.fields?.role?.stringValue || 'moderator';
        const hasExplicitPermissions = Boolean(docJson.fields?.permissions);
        const perms = (docJson.fields?.permissions?.arrayValue?.values || [])
          .map((v) => v.stringValue || '')
          .filter(Boolean);
        return {
          ok: true,
          uid: userAuth.uid,
          email: userAuth.email,
          isSuperAdmin: roleVal === 'admin',
          permissions: perms,
          hasExplicitPermissions,
        };
      }
    }

    return { ok: false, status: 403, error: 'Administrator privileges required.' };
  } catch {
    return { ok: false, status: 500, error: 'Unable to verify administrator session.' };
  }
}
