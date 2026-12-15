import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getStorage } from 'firebase/storage';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

let firestoreInstance: Firestore;
const isBrowserRuntime = typeof window !== 'undefined';
try {
  firestoreInstance = initializeFirestore(
    app,
    {
      ...(isBrowserRuntime ? { experimentalAutoDetectLongPolling: true } : {}),
      localCache: memoryLocalCache(),
    },
    firebaseConfig.firestoreDatabaseId
  );
} catch {
  firestoreInstance = getFirestore(app, firebaseConfig.firestoreDatabaseId);
}

export const db = firestoreInstance;
export const auth = getAuth(app);
export const storage = getStorage(app);
storage.maxUploadRetryTime = 5000;
storage.maxOperationRetryTime = 5000;
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const ADMIN_EMAIL = 'bikayapp@gmail.com';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

/**
 * Returns true when an error is a transient Firestore offline/unavailable connectivity issue
 * rather than a security rule or permission failure.
 */
export function isFirestoreOfflineError(error: unknown): boolean {
  const code = (error as { code?: string })?.code;
  if (code === 'unavailable' || code === 'failed-precondition') {
    const msg = error instanceof Error ? error.message : String(error);
    if (code === 'unavailable' || /offline|network|backend|transport/i.test(msg)) {
      return true;
    }
  }
  const message = error instanceof Error ? error.message : String(error ?? '');
  return /the client is offline|client is offline|could not reach cloud firestore|backend didn't respond|network request failed/i.test(
    message
  );
}

/**
 * Structured Firestore error handler surfacing rich auth and path diagnostics.
 */
export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function isFirestoreEndpointConfigured(): Promise<boolean> {
  if (
    !firebaseConfig.projectId ||
    !firebaseConfig.firestoreDatabaseId ||
    !firebaseConfig.apiKey
  ) {
    return false;
  }
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      firebaseConfig.projectId
    )}/databases/${encodeURIComponent(
      firebaseConfig.firestoreDatabaseId
    )}/documents/test/connection?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
    const res = await fetch(url, {
      method: 'GET',
      signal: typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal ? AbortSignal.timeout(5000) : undefined,
    });
    if (res.status === 400 || res.status === 404) {
      return false;
    }
    return true;
  } catch {
    // Network blockage or device offline is not a Firebase project configuration mistake.
    return true;
  }
}

/**
 * Validates initial Firestore server connectivity on application boot.
 */
export async function testConnection(): Promise<void> {
  if (!isBrowserRuntime) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }
  const runCheck = async (): Promise<void> => {
    await getDocFromServer(doc(db, 'test', 'connection'));
  };

  try {
    await runCheck();
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      // Allow long-polling auto-detection a brief grace window before checking endpoint health.
      await new Promise((resolve) => setTimeout(resolve, 2000));
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return;
      }
      try {
        await runCheck();
      } catch (retryError) {
        if (
          retryError instanceof Error &&
          retryError.message.includes('the client is offline')
        ) {
          const configured = await isFirestoreEndpointConfigured();
          if (!configured) {
            console.error('Please check your Firebase configuration.');
          }
        }
      }
    }
  }
}

void testConnection();
