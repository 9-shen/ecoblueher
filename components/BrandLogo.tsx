'use client';

import React, { useEffect } from 'react';
import { mergeStorefrontTheme } from '@/lib/storefront-theme';
import { useApp } from '@/lib/store';

export function useDynamicFavicon() {
  const { state } = useApp();
  const theme = mergeStorefrontTheme(state.settings.storefrontTheme);
  const faviconUrl = theme.faviconUrl || '/favicon.png';

  useEffect(() => {
    if (typeof document === 'undefined' || !faviconUrl) return;
    let link = document.querySelector<HTMLLinkElement>("link[rel='icon']");
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.href = faviconUrl;
  }, [faviconUrl]);
}

export function BrandLogo({
  maxHeight,
  compact = false,
  className = '',
  textClassName = 'font-display text-xl font-semibold tracking-tight text-slate-900 dark:text-white whitespace-nowrap',
}: {
  maxHeight?: number;
  compact?: boolean;
  className?: string;
  textClassName?: string;
}) {
  const { state } = useApp();
  const theme = mergeStorefrontTheme(state.settings.storefrontTheme);
  const logoUrl = (theme.logoUrl ?? '/logo.png').trim();
  const baseHeight = theme.logoHeight ?? 36;
  const resolvedHeight = maxHeight ? Math.min(baseHeight, maxHeight) : baseHeight;
  const showName = !compact && (theme.showStoreNameWithLogo || !logoUrl);

  return (
    <span className={`inline-flex items-center gap-2.5 min-w-0 ${className}`}>
      {logoUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logoUrl}
          alt={state.settings.storeName}
          style={{ height: `${resolvedHeight}px` }}
          className="w-auto max-w-[180px] object-contain shrink-0"
        />
      )}
      {showName && <span className={textClassName}>{state.settings.storeName}</span>}
    </span>
  );
}
