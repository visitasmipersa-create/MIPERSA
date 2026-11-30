import { auth } from './firebase';
import { handleStaticBackend, resetStaticBackendCache } from './staticBackend';

// Session token is held strictly in JS memory (never localStorage/sessionStorage).
let memoryToken: string | null = null;
let useStaticMode = false;

const rawApiBase = String(import.meta.env.VITE_API_BASE_URL || '')
  .trim()
  .replace(/\/+$/, '');
const API_BASE_URL = /^https?:\/\//i.test(rawApiBase) ? rawApiBase : '';

export class ApiError extends Error {
  status: number;
  isMissingBackend: boolean;

  constructor(message: string, status: number, isMissingBackend = false) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.isMissingBackend = isMissingBackend;
  }
}

export function setAuthToken(token: string | null): void {
  memoryToken = token;
  if (!token) {
    resetStaticBackendCache();
  }
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  if (useStaticMode && url.startsWith('/api')) {
    return handleStaticBackend<T>(url, options);
  }

  const targetUrl =
    url.startsWith('/api') && API_BASE_URL ? `${API_BASE_URL}${url}` : url;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  let token = memoryToken;
  if (auth.currentUser) {
    token = (await auth.currentUser.getIdToken().catch(() => memoryToken)) || memoryToken;
    if (token) memoryToken = token;
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(targetUrl, {
      ...options,
      headers,
    });
  } catch (err) {
    if (!API_BASE_URL && url.startsWith('/api')) {
      useStaticMode = true;
      return handleStaticBackend<T>(url, options);
    }
    throw err;
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    const isMissing = res.status === 404 || res.status === 405 || res.ok;
    if (isMissing && !API_BASE_URL && url.startsWith('/api')) {
      useStaticMode = true;
      return handleStaticBackend<T>(url, options);
    }
    throw new ApiError(
      isMissing
        ? 'El servidor API (/api) no está activo en este hosting estático.'
        : `Error de solicitud (${res.status})`,
      res.status || 404,
      isMissing
    );
  }

  const data = (await res.json().catch(() => ({}))) as T & {
    error?: string;
    quotaExceeded?: boolean;
  };

  if (res.status === 429 || data.quotaExceeded) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }

  if (!res.ok) {
    const isMissing = res.status === 404 || res.status === 405;
    if (isMissing && !API_BASE_URL && url.startsWith('/api')) {
      useStaticMode = true;
      return handleStaticBackend<T>(url, options);
    }
    throw new ApiError(
      data.error || `Error de solicitud (${res.status})`,
      res.status,
      isMissing
    );
  }

  return data;
}
