import { Injectable, Logger } from '@nestjs/common';

export interface ExchangeRatesPayload {
  base: 'MAD';
  rates: {
    MAD: 1;
    EUR: number;
    USD: number;
  };
  provider: string;
  cached: boolean;
  fetchedAt: string;
}

const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes
const STATIC_FALLBACK = { MAD: 1 as const, EUR: 0.092, USD: 0.1 };

// Hardcoded allowlisted free FX providers (no SSRF)
const ALLOWLISTED_PROVIDERS = [
  {
    name: 'open.er-api.com',
    url: 'https://open.er-api.com/v6/latest/MAD',
    parse: (data: Record<string, unknown>) => {
      const rates = data?.rates as Record<string, number> | undefined;
      if (rates && Number.isFinite(rates.EUR) && Number.isFinite(rates.USD)) {
        return { EUR: rates.EUR, USD: rates.USD };
      }
      return null;
    },
  },
  {
    name: 'frankfurter.app',
    url: 'https://api.frankfurter.app/latest?from=MAD&to=EUR,USD',
    parse: (data: Record<string, unknown>) => {
      const rates = data?.rates as Record<string, number> | undefined;
      if (rates && Number.isFinite(rates.EUR) && Number.isFinite(rates.USD)) {
        return { EUR: rates.EUR, USD: rates.USD };
      }
      return null;
    },
  },
] as const;

@Injectable()
export class ExchangeRatesService {
  private readonly logger = new Logger(ExchangeRatesService.name);
  private cache: { expiresAt: number; payload: ExchangeRatesPayload } | null =
    null;

  async getRates(): Promise<ExchangeRatesPayload> {
    if (this.cache && Date.now() < this.cache.expiresAt) {
      return { ...this.cache.payload, cached: true };
    }

    for (const provider of ALLOWLISTED_PROVIDERS) {
      try {
        const res = await fetch(provider.url, {
          signal: AbortSignal.timeout(5000),
          headers: { Accept: 'application/json' },
        });
        if (!res.ok) continue;

        const json = (await res.json()) as Record<string, unknown>;
        const parsed = provider.parse(json);
        if (parsed && parsed.EUR > 0 && parsed.USD > 0) {
          const payload: ExchangeRatesPayload = {
            base: 'MAD',
            rates: { MAD: 1, EUR: parsed.EUR, USD: parsed.USD },
            provider: provider.name,
            cached: false,
            fetchedAt: new Date().toISOString(),
          };
          this.cache = { expiresAt: Date.now() + CACHE_TTL_MS, payload };
          return payload;
        }
      } catch (err) {
        this.logger.warn(
          `FX provider ${provider.name} failed: ${(err as Error).message}`,
        );
      }
    }

    const fallback: ExchangeRatesPayload = {
      base: 'MAD',
      rates: { ...STATIC_FALLBACK },
      provider: 'static-fallback',
      cached: false,
      fetchedAt: new Date().toISOString(),
    };
    this.cache = { expiresAt: Date.now() + 60_000, payload: fallback };
    return fallback;
  }
}
