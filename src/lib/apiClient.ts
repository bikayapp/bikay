import { auth } from './firebase';

/**
 * Centralized frontend API client for all `/api/*` backend requests.
 * Automatically attaches a fresh Firebase ID token (`Authorization: Bearer <idToken>`)
 * when a signed-in user session exists, ensuring consistent auth across upload,
 * AI, payment, OTP, and admin endpoints.
 */
export async function apiFetch(
  input: string,
  init: RequestInit = {},
  options: { requireAuth?: boolean } = {}
): Promise<Response> {
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body && !(init.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  const currentUser = auth.currentUser;
  if (currentUser && !headers.has('Authorization')) {
    try {
      const token = await currentUser.getIdToken();
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
    } catch {
      if (options.requireAuth) {
        throw new Error('Authentication session unavailable. Please sign in again.');
      }
    }
  } else if (options.requireAuth && !headers.has('Authorization')) {
    throw new Error('Please sign in with a verified account to perform this action.');
  }

  return fetch(input, {
    ...init,
    headers,
    credentials: 'same-origin',
  });
}

export async function apiPostJson<TResponse = Record<string, unknown>>(
  url: string,
  body: unknown,
  options: { signal?: AbortSignal; requireAuth?: boolean } = {}
): Promise<TResponse> {
  const res = await apiFetch(
    url,
    {
      method: 'POST',
      body: JSON.stringify(body),
      signal: options.signal,
    },
    { requireAuth: options.requireAuth }
  );
  const data = (await res.json().catch(() => ({}))) as TResponse & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}
