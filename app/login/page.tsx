'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { StorefrontShell } from '@/components/StorefrontShell';
import { ApiClientError } from '@/lib/api-client';
import { loginWithApi } from '@/lib/auth-api';
import { useApp } from '@/lib/store';

function LoginForm() {
  const searchParams = useSearchParams();
  const { syncAuthenticatedUser } = useApp();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const redirectAfterLogin = (role: string) => {
    const isAdminRole =
      role === 'super_admin' || role === 'manager' || role === 'support';
    const next = searchParams.get('next');
    let destination = isAdminRole ? '/admin' : '/account';

    if (next && next.startsWith('/') && !next.startsWith('//')) {
      const isAdminRoute = next === '/admin' || next.startsWith('/admin/');
      if (!isAdminRoute || isAdminRole) {
        destination = next;
      }
    }

    // Full navigation ensures the browser sends the newly set HttpOnly access_token cookie
    // to Next.js middleware without hitting a stale client router redirect cache.
    window.location.assign(destination);
  };

  const signIn = async (targetEmail: string, targetPassword: string) => {
    setError('');
    setLoading(true);
    try {
      const { user } = await loginWithApi(targetEmail, targetPassword);
      syncAuthenticatedUser(user);
      redirectAfterLogin(user.role);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Sign in failed. Please check your credentials and try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await signIn(email, password);
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-16">
      <div className="bg-white border border-slate-200 rounded-xl p-8">
        <h1 className="font-display text-2xl font-medium text-slate-900">Sign In</h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Access your orders, affiliate links, referral program, or store administration with
          secure HttpOnly JWT authentication.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-xs font-medium text-slate-700 mb-1">
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="webmaster@9-shen.com"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-md bg-white text-slate-900"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="block text-xs font-medium text-slate-700 mb-1">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-md bg-white text-slate-900"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-teal-800 hover:bg-teal-900 disabled:opacity-60 rounded-md transition-colors cursor-pointer"
          >
            {loading ? 'Signing In…' : 'Sign In'}
          </button>
        </form>

        <p className="mt-5 text-xs text-slate-600 text-center">
          New to ecoblueher?{' '}
          <Link href="/register" className="font-semibold text-teal-800 hover:underline">
            Create an account
          </Link>
        </p>

        <div className="mt-8 pt-6 border-t border-slate-200">
          <p className="text-xs font-semibold text-slate-900">Seeded Dev Account (PostgreSQL)</p>
          <p className="text-xs text-slate-500 mt-0.5">
            Authenticates against NestJS API (<span className="font-mono">POST /api/v1/auth/login</span>).
          </p>
          <div className="mt-3">
            <button
              type="button"
              disabled={loading}
              onClick={() => signIn('webmaster@9-shen.com', '1234567890')}
              className="w-full flex items-center justify-between px-4 py-2.5 text-left border border-slate-200 hover:border-teal-800 rounded-md transition-colors cursor-pointer disabled:opacity-60"
            >
              <div>
                <p className="text-sm font-medium text-slate-900">EcoBlueHer Super Admin</p>
                <p className="text-xs text-slate-500">Super Admin · webmaster@9-shen.com</p>
              </div>
              <span className="text-xs font-medium text-teal-800">Sign In →</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <StorefrontShell>
      <Suspense fallback={<div className="max-w-lg mx-auto px-4 py-16 text-sm text-slate-500">Loading…</div>}>
        <LoginForm />
      </Suspense>
    </StorefrontShell>
  );
}
