import { AuthResponse } from '@/types/api';
import { authStorage } from './auth-storage';
import { loadingBus } from './loading-bus';
import { sol9xFrontendLogger } from './sol9x-logger';

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

export class ApiError extends Error {
  statusCode: number;
  details?: unknown;

  constructor(message: string, statusCode: number, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.details = details;
  }
}

let refreshPromise: Promise<AuthResponse | null> | null = null;
let onSessionUpdated: ((auth: AuthResponse) => void) | null = null;
let onSessionExpired: (() => void) | null = null;

export function registerAuthCallbacks(callbacks: {
  onUpdated: (auth: AuthResponse) => void;
  onExpired: () => void;
}): void {
  onSessionUpdated = callbacks.onUpdated;
  onSessionExpired = callbacks.onExpired;
}

async function performRawFetch(
  path: string,
  options: RequestInit & { skipCompanyHeader?: boolean; skipAuth?: boolean } = {},
): Promise<Response> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body && typeof options.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }

  if (!options.skipAuth) {
    const token = authStorage.getAccessToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  if (!options.skipCompanyHeader) {
    const companyId = authStorage.getActiveCompanyId();
    if (companyId && !headers.has('x-company-id')) {
      headers.set('x-company-id', companyId);
    }
  }

  return fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });
}

export async function refreshSessionOnce(): Promise<AuthResponse | null> {
  if (refreshPromise) {
    return refreshPromise;
  }

  const refreshToken = authStorage.getRefreshToken();
  if (!refreshToken) {
    return null;
  }

  refreshPromise = (async () => {
    try {
      const res = await performRawFetch('/auth/refresh', {
        method: 'POST',
        body: JSON.stringify({ refreshToken }),
        skipAuth: true,
        skipCompanyHeader: true,
      });

      if (!res.ok) {
        authStorage.clear();
        onSessionExpired?.();
        return null;
      }

      const data = (await res.json()) as AuthResponse;
      authStorage.setTokens(data.tokens.accessToken, data.tokens.refreshToken);
      if (data.user.activeCompany?.companyId) {
        authStorage.setActiveCompanyId(data.user.activeCompany.companyId);
      }
      onSessionUpdated?.(data);
      return data;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & {
    skipAuth?: boolean;
    skipCompanyHeader?: boolean;
    silentLoader?: boolean;
  } = {},
): Promise<T> {
  const release = options.silentLoader ? () => {} : loadingBus.start();

  try {
    let response = await performRawFetch(path, options);

    if (response.status === 401 && !options.skipAuth && path !== '/auth/refresh') {
      const refreshed = await refreshSessionOnce();
      if (refreshed) {
        response = await performRawFetch(path, options);
      }
    }

    const text = await response.text();
    const parsed = text ? (JSON.parse(text) as Record<string, unknown>) : null;

    if (!response.ok) {
      const rawMessage = parsed?.message;
      const message = Array.isArray(rawMessage)
        ? rawMessage.join(', ')
        : typeof rawMessage === 'string'
          ? rawMessage
          : `Request failed with status ${response.status}`;

      if (response.status >= 500) {
        sol9xFrontendLogger.error(`Backend API returned ${response.status} on ${options.method ?? 'GET'} ${path}`, undefined, {
          httpMethod: options.method ?? 'GET',
          endpoint: path,
          statusCode: response.status,
          errorType: 'BackendServerError',
        });
      }

      throw new ApiError(message, response.status, parsed);
    }

    return parsed as T;
  } catch (err) {
    if (!(err instanceof ApiError)) {
      sol9xFrontendLogger.error(
        `Backend API unreachable on ${options.method ?? 'GET'} ${path}`,
        err,
        {
          httpMethod: options.method ?? 'GET',
          endpoint: path,
          errorType: 'BackendUnreachableError',
        },
      );
    }
    throw err;
  } finally {
    release();
  }
}
