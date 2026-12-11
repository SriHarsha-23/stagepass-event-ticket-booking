import React, { useEffect, useRef, useState } from 'react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { User } from '../types';

type AuthMode = 'login' | 'register' | 'otp' | 'forgot';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (cfg: {
            client_id: string;
            callback: (res: { credential: string }) => void;
          }) => void;
          renderButton: (el: HTMLElement, options: Record<string, unknown>) => void;
        };
      };
    };
  }
}

export function AuthPage() {
  const { setSession } = useAuth();
  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const googleBtnRef = useRef<HTMLDivElement>(null);
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

  useEffect(() => {
    if (!googleClientId || !googleBtnRef.current || !window.google) return;

    window.google.accounts.id.initialize({
      client_id: googleClientId,
      callback: async ({ credential }) => {
        setError(null);
        setLoading(true);
        try {
          const res = await apiRequest<{ token: string; user: User }>('/auth/google', {
            method: 'POST',
            body: JSON.stringify({ credential })
          });
          setSession(res.token, res.user);
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Google Sign-In failed');
        } finally {
          setLoading(false);
        }
      }
    });

    window.google.accounts.id.renderButton(googleBtnRef.current, {
      theme: 'outline',
      size: 'large',
      width: 340
    });
  }, [googleClientId, setSession]);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setInfo(null);
    setOtp('');
    setOtpSent(false);
    setResetSent(false);
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const endpoint = mode === 'register' ? '/auth/register' : '/auth/login';
      const payload = mode === 'register' ? { name, email, password } : { email, password };
      const res = await apiRequest<{ token: string; user: User }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      setSession(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);

    try {
      if (!otpSent) {
        await apiRequest('/auth/otp/request', {
          method: 'POST',
          body: JSON.stringify({ email, ...(name ? { name } : {}) })
        });
        setOtpSent(true);
        setInfo('A 6-digit login code was sent to your email (check server console if SMTP is unconfigured).');
      } else {
        const res = await apiRequest<{ token: string; user: User }>('/auth/otp/verify', {
          method: 'POST',
          body: JSON.stringify({ email, otp })
        });
        setSession(res.token, res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OTP verification failed');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);

    try {
      if (!resetSent) {
        await apiRequest('/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email })
        });
        setResetSent(true);
        setInfo('If an account exists for this email, a 6-digit reset code has been sent.');
      } else {
        await apiRequest('/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify({ email, otp, newPassword })
        });
        switchMode('login');
        setInfo('Password updated. Sign in with your new password.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password reset failed');
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (role: 'admin' | 'user') => {
    switchMode('login');
    if (role === 'admin') {
      setEmail('admin@eventdesk.io');
      setPassword('Admin@1234');
    } else {
      setEmail('user@eventdesk.io');
      setPassword('User@1234');
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <div className="inline-flex items-center gap-2 mb-1">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#2563EB]" />
            <span className="text-lg font-semibold tracking-tight text-gray-900">EventDesk</span>
          </div>
          <p className="text-xs text-gray-500">Minimal Ticket Booking & Capacity Console</p>
        </div>

        <div className="bg-white border border-gray-200 rounded-sm p-6">
          {/* Primary Mode Tabs */}
          <div className="grid grid-cols-3 border-b border-gray-200 mb-5 text-xs font-medium">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`pb-2.5 border-b-2 cursor-pointer ${
                mode === 'login'
                  ? 'border-[#2563EB] text-[#2563EB]'
                  : 'border-transparent text-gray-500 hover:text-gray-800'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`pb-2.5 border-b-2 cursor-pointer ${
                mode === 'register'
                  ? 'border-[#2563EB] text-[#2563EB]'
                  : 'border-transparent text-gray-500 hover:text-gray-800'
              }`}
            >
              Register
            </button>
            <button
              type="button"
              onClick={() => switchMode('otp')}
              className={`pb-2.5 border-b-2 cursor-pointer ${
                mode === 'otp'
                  ? 'border-[#2563EB] text-[#2563EB]'
                  : 'border-transparent text-gray-500 hover:text-gray-800'
              }`}
            >
              Email OTP
            </button>
          </div>

          {error && (
            <div className="mb-4 text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-xs">
              {error}
            </div>
          )}

          {info && (
            <div className="mb-4 text-xs text-blue-800 bg-blue-50 border border-blue-200 px-3 py-2 rounded-xs">
              {info}
            </div>
          )}

          {(mode === 'login' || mode === 'register') && (
            <form onSubmit={handlePasswordSubmit} className="space-y-3.5">
              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Sri Harsha"
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xs focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xs focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-gray-700">Password</label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="text-[11px] text-[#2563EB] hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xs focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2 text-sm font-medium text-white bg-[#2563EB] hover:bg-blue-700 disabled:opacity-50 rounded-xs cursor-pointer"
              >
                {loading
                  ? 'Please wait...'
                  : mode === 'register'
                  ? 'Create Account'
                  : 'Sign In'}
              </button>
            </form>
          )}

          {mode === 'otp' && (
            <form onSubmit={handleOtpSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Email</label>
                <input
                  type="email"
                  required
                  disabled={otpSent}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xs disabled:bg-gray-50 focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              {!otpSent && (
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Name (optional for new accounts)
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Sri Harsha"
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xs focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
              )}

              {otpSent && (
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">6-Digit OTP</label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                    placeholder="123456"
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xs mono-num tracking-widest focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2 text-sm font-medium text-white bg-[#2563EB] hover:bg-blue-700 disabled:opacity-50 rounded-xs cursor-pointer"
              >
                {loading ? 'Processing...' : otpSent ? 'Verify & Sign In' : 'Send Login Code'}
              </button>
            </form>
          )}

          {mode === 'forgot' && (
            <form onSubmit={handleForgotSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Account Email</label>
                <input
                  type="email"
                  required
                  disabled={resetSent}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xs disabled:bg-gray-50 focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              {resetSent && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      6-Digit Reset Code
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={6}
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                      placeholder="123456"
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xs mono-num tracking-widest focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      New Password
                    </label>
                    <input
                      type="password"
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Min 8 chars, letter & number"
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xs focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2 text-sm font-medium text-white bg-[#2563EB] hover:bg-blue-700 disabled:opacity-50 rounded-xs cursor-pointer"
              >
                {loading ? 'Processing...' : resetSent ? 'Reset Password' : 'Send Reset Code'}
              </button>

              <button
                type="button"
                onClick={() => switchMode('login')}
                className="w-full text-xs text-gray-500 hover:text-gray-800 cursor-pointer"
              >
                Back to Sign In
              </button>
            </form>
          )}

          {/* Google OAuth Section */}
          {googleClientId && (
            <div className="mt-5 pt-4 border-t border-gray-100">
              <div ref={googleBtnRef} className="flex justify-center" />
            </div>
          )}

          {/* Quick Demo Credentials Helper */}
          <div className="mt-5 pt-4 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-500">
            <span>Seed accounts:</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => fillDemo('user')}
                className="px-2 py-0.5 border border-gray-200 rounded-xs hover:bg-gray-50 text-gray-700 cursor-pointer"
              >
                Fill User
              </button>
              <button
                type="button"
                onClick={() => fillDemo('admin')}
                className="px-2 py-0.5 border border-gray-200 rounded-xs hover:bg-gray-50 text-gray-700 cursor-pointer"
              >
                Fill Admin
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}