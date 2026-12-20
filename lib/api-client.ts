export interface ApiErrorPayload {
  statusCode: number;
  error?: string;
  message: string | string[];
  path?: string;
  timestamp?: string;
}

export class ApiClientError extends Error {
  readonly statusCode: number;
  readonly details?: ApiErrorPayload;

  constructor(statusCode: number, message: string, details?: ApiErrorPayload) {
    super(message);
    this.name = 'ApiClientError';
    this.statusCode = statusCode;
    this.details = details;
  }
}

export function getApiBaseUrl(): string {
  if (typeof window === 'undefined') {
    return (
      process.env.API_INTERNAL_URL ||
      process.env.NEXT_PUBLIC_API_URL ||
      'http://localhost:4000'
    ).replace(/\/$/, '');
  }
  return (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000').replace(
    /\/$/,
    '',
  );
}

export interface ApiFetchOptions extends RequestInit {
  /** Optional Next.js fetch cache/revalidation config for RSC calls */
  next?: {
    revalidate?: number | false;
    tags?: string[];
  };
}

export async function apiFetch<T>(
  path: string,
  options: ApiFetchOptions = {},
): Promise<T> {
  const baseUrl = getApiBaseUrl();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${baseUrl}${normalizedPath}`;

  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: options.credentials ?? 'include',
  });

  if (!response.ok) {
    let payload: ApiErrorPayload | undefined;
    try {
      payload = (await response.json()) as ApiErrorPayload;
    } catch {
      // Non-JSON error body
    }
    const message = Array.isArray(payload?.message)
      ? payload.message.join('; ')
      : payload?.message || response.statusText || 'API request failed';

    throw new ApiClientError(response.status, message, payload);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}
