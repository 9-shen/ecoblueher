'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { StorefrontShell } from '@/components/StorefrontShell';
import { ApiClientError } from '@/lib/api-client';
import { registerWithApi } from '@/lib/auth-api';
import { useApp } from '@/lib/store';

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { syncAuthenticatedUser, attribution } = useApp();

  const initialRef = searchParams.get('ref') ?? attribution?.code ?? '';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [referralCode, setReferralCode] = useState(initialRef);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { user } = await registerWithApi({
        name,
        email,
        phone: phone.trim() || undefined,
        password,
        referralCode: referralCode.trim() || undefined,
      });
      syncAuthenticatedUser(user);
      router.push('/account');
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Could not create account. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-16">
      <div className="bg-white border border-slate-200 rounded-xl p-8">
        <h1 className="font-display text-2xl font-medium text-slate-900">Create Account</h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Shop directly, join our Affiliate Program, or connect with your sponsor’s referral program.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="reg-name" className="block text-xs font-medium text-slate-700 mb-1">
              Full Name *
            </label>
            <input
              id="reg-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Amina El Mansouri"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-md"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="reg-email" className="block text-xs font-medium text-slate-700 mb-1">
                Email Address *
              </label>
              <input
                id="reg-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="amina@example.ma"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-md"
              />
            </div>
            <div>
              <label htmlFor="reg-phone" className="block text-xs font-medium text-slate-700 mb-1">
                Phone
              </label>
              <input
                id="reg-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+212 661 00 00 00"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-md"
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-password" className="block text-xs font-medium text-slate-700 mb-1">
              Password (min 6 characters) *
            </label>
            <input
              id="reg-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-md"
            />
          </div>

          <div>
            <label htmlFor="reg-ref" className="block text-xs font-medium text-slate-700 mb-1">
              Sponsor Referral Code (Optional)
            </label>
            <input
              id="reg-ref"
              type="text"
              value={referralCode}
              onChange={(e) => setReferralCode(e.target.value)}
              placeholder="e.g. ECO-ADMIN"
              className="w-full px-3.5 py-2.5 text-sm font-mono uppercase border border-slate-200 rounded-md"
            />
            <p className="mt-1 text-xs text-slate-500">
              Locks your referral sponsor at registration. Leave blank to join directly under store HQ.
            </p>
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
            {loading ? 'Creating Account…' : 'Create Account'}
          </button>
        </form>

        <p className="mt-5 text-xs text-slate-600 text-center">
          Already registered?{' '}
          <Link href="/login" className="font-semibold text-teal-800 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <StorefrontShell>
      <Suspense fallback={<div className="max-w-lg mx-auto px-4 py-16 text-sm text-slate-500">Loading…</div>}>
        <RegisterForm />
      </Suspense>
    </StorefrontShell>
  );
}
