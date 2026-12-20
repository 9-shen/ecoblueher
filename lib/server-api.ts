import { cookies } from 'next/headers';
import { apiFetch, type ApiFetchOptions } from './api-client';

/**
 * Server Component helper that forwards incoming HttpOnly auth cookies
 * to the NestJS backend API over API_INTERNAL_URL.
 */
export async function serverApiFetch<T>(
  path: string,
  options: ApiFetchOptions = {},
): Promise<T> {
  const cookieStore = await cookies();
  const cookieHeader = cookieStore
    .getAll()
    .map((c) => `${c.name}=${c.value}`)
    .join('; ');

  const headers = new Headers(options.headers);
  if (cookieHeader) {
    headers.set('Cookie', cookieHeader);
  }

  return apiFetch<T>(path, {
    ...options,
    headers,
    cache: options.cache ?? 'no-store',
  });
}
