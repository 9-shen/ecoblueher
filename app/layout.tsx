import type { Metadata } from 'next';
import './globals.css';
import { AppProvider } from '@/lib/store';

export const metadata: Metadata = {
  title: 'ecoblueher — Storefront, Affiliate & Referral Platform',
  description:
    'Self-hosted e-commerce storefront, customer portal, affiliate program, and tiered Referral Network commission dashboard.',
  icons: {
    icon: '/favicon.png',
    shortcut: '/favicon.png',
    apple: '/favicon.png',
  },
  openGraph: {
    title: 'ecoblueher — Storefront, Affiliate & Referral Platform',
    description:
      'Self-hosted e-commerce storefront, customer portal, affiliate program, and tiered Referral Network commission dashboard.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'ecoblueher',
    description:
      'Self-hosted e-commerce storefront, customer portal, affiliate program, and tiered Referral Network commission dashboard.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className="min-h-screen bg-[#FAFAFA] text-slate-900 dark:bg-slate-950 dark:text-slate-100 antialiased"
      >
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}
