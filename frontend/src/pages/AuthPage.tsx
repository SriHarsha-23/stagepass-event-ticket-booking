import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Circle,
  Ticket,
  ShieldCheck,
  Lock,
  Mail,
  Smartphone,
  ArrowLeft,
  Calendar,
  MapPin,
  Eye,
  EyeOff,
  Sparkles,
  Wand2,
  Flame
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { User } from '../types';

type PrimaryTab = 'signin' | 'signup';
type SignInMethod = 'password' | 'email_otp' | 'phone_otp' | 'forgot';

interface ShowcaseSlide {
  id: string;
  tag: string;
  title: string;
  venue: string;
  date: string;
  price: string;
  seats: string;
  accentGradient: string;
  badgeColor: string;
  image: string;
}

const SHOWCASE_SLIDES: ShowcaseSlide[] = [
  {
    id: 'concert',
    tag: 'LIVE MUSIC · HYDERABAD',
    title: 'Deccan Indie & Synth Festival 2026',
    venue: 'Shilpakala Vedika, HITEC City',
    date: 'Dec 23, 2026 · 7:30 PM',
    price: '₹799',
    seats: '41 seats left',
    accentGradient: 'from-fuchsia-600 via-violet-600 to-indigo-600',
    badgeColor: 'bg-fuchsia-500/20 text-fuchsia-200 border-fuchsia-400/30',
    image:
      'https://images.unsplash.com/photo-1540039155733-5bb30b53aa14?auto=format&fit=crop&w=1400&q=85'
  },
  {
    id: 'conference',
    tag: 'TECH SUMMIT · BENGALURU',
    title: 'Distributed Systems & Rust Con',
    venue: 'NIMHANS Convention Centre',
    date: 'Dec 18, 2026 · 10:00 AM',
    price: '₹1,499',
    seats: '85 seats left',
    accentGradient: 'from-amber-500 via-orange-600 to-rose-600',
    badgeColor: 'bg-amber-500/20 text-amber-200 border-amber-400/30',
    image:
      'https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1400&q=85'
  },
  {
    id: 'sports',
    tag: 'CHAMPIONSHIP FINALS · ARENA',
    title: 'Southern Open Badminton Finals',
    venue: 'Gachibowli Indoor Stadium',
    date: 'Jan 04, 2027 · 6:00 PM',
    price: '₹650',
    seats: '140 seats left',
    accentGradient: 'from-emerald-500 via-teal-600 to-cyan-600',
    badgeColor: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30',
    image:
      'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=1400&q=85'
  }
];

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
  const [tab, setTab] = useState<PrimaryTab>('signin');
  const [method, setMethod] = useState<SignInMethod>('password');
  const [activeSlide, setActiveSlide] = useState(0);

  // Isolated Sign-In State (never leaks into Sign-Up)
  const [signInEmail, setSignInEmail] = useState('');
  const [signInPassword, setSignInPassword] = useState('');
  const [showSignInPwd, setShowSignInPwd] = useState(false);

  // Isolated Sign-Up State (never leaks into Sign-In)
  const [signUpName, setSignUpName] = useState('');
  const [signUpEmail, setSignUpEmail] = useState('');
  const [signUpPassword, setSignUpPassword] = useState('');
  const [signUpConfirm, setSignUpConfirm] = useState('');
  const [showSignUpPwd, setShowSignUpPwd] = useState(false);

  // OTP & Recovery State
  const [otpEmail, setOtpEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [forgotEmail, setForgotEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [devPreviewCode, setDevPreviewCode] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const googleBtnRef = useRef<HTMLDivElement>(null);
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

  // Auto-advance showcase carousel every 5 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % SHOWCASE_SLIDES.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const pwdChecks = [
    { label: 'At least 8 characters', ok: signUpPassword.length >= 8 },
    { label: 'One uppercase letter (A–Z)', ok: /[A-Z]/.test(signUpPassword) },
    { label: 'One lowercase letter (a–z)', ok: /[a-z]/.test(signUpPassword) },
    { label: 'One number (0–9)', ok: /[0-9]/.test(signUpPassword) },
    { label: 'One special character (!@#$...)', ok: /[^A-Za-z0-9]/.test(signUpPassword) }
  ];
  const allPwdValid = pwdChecks.every((c) => c.ok);
  const passwordsMatch = signUpPassword.length > 0 && signUpPassword === signUpConfirm;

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

  const clearAlerts = () => {
    setError(null);
    setInfo(null);
    setOtp('');
    setOtpSent(false);
    setResetSent(false);
    setDevPreviewCode(null);
  };

  const handleTabChange = (nextTab: PrimaryTab) => {
    setTab(nextTab);
    setMethod('password');
    clearAlerts();
  };

  const handleMethodChange = (nextMethod: SignInMethod) => {
    setMethod(nextMethod);
    clearAlerts();
  };

  const generateStrongPassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%';
    let generated = 'Sp@9';
    for (let i = 0; i < 8; i++) {
      generated += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setSignUpPassword(generated);
    setSignUpConfirm(generated);
    setShowSignUpPwd(true);
  };

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: User }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: signInEmail, password: signInPassword })
      });
      setSession(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setLoading(false);
    }
  };

  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!allPwdValid) {
      setError('Please complete all password strength rules below.');
      return;
    }
    if (!passwordsMatch) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: User }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: signUpName,
          email: signUpEmail,
          password: signUpPassword
        })
      });
      setSession(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const handleOtpAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);

    const targetEmail =
      method === 'phone_otp' ? `${phone.replace(/\D/g, '')}@mobile.stagepass.local` : otpEmail;

    try {
      if (!otpSent) {
        const res = await apiRequest<{ message: string; devOtp?: string }>('/auth/otp/request', {
          method: 'POST',
          body: JSON.stringify({
            email: targetEmail,
            ...(method === 'phone_otp' && phone ? { name: `Guest ${phone.slice(-4)}` } : {})
          })
        });
        setOtpSent(true);
        setInfo(res.message);
        if (res.devOtp) setDevPreviewCode(res.devOtp);
      } else {
        const res = await apiRequest<{ token: string; user: User }>('/auth/otp/verify', {
          method: 'POST',
          body: JSON.stringify({ email: targetEmail, otp })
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
        const res = await apiRequest<{ message: string; devOtp?: string }>(
          '/auth/forgot-password',
          {
            method: 'POST',
            body: JSON.stringify({ email: forgotEmail })
          }
        );
        setResetSent(true);
        setInfo(res.message);
        if (res.devOtp) setDevPreviewCode(res.devOtp);
      } else {
        await apiRequest('/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify({ email: forgotEmail, otp, newPassword })
        });
        setSignInEmail(forgotEmail);
        handleMethodChange('password');
        setInfo('Password updated. Sign in with your new password.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password reset failed');
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (role: 'admin' | 'user') => {
    setTab('signin');
    setMethod('password');
    clearAlerts();
    if (role === 'admin') {
      setSignInEmail('admin@eventdesk.io');
      setSignInPassword('Admin@1234');
    } else {
      setSignInEmail('user@eventdesk.io');
      setSignInPassword('User@1234');
    }
  };

  const slide = SHOWCASE_SLIDES[activeSlide];

  return (
    <div className="min-h-screen relative overflow-hidden bg-[#070913] text-white flex items-center justify-center p-4 sm:p-6 lg:p-10">
      {/* Vibrant Ambient Glow Orbs */}
      <div className="pointer-events-none absolute -top-32 -left-24 w-[34rem] h-[34rem] rounded-full bg-fuchsia-600/25 blur-[130px] transition-all duration-1000" />
      <div className="pointer-events-none absolute -bottom-32 right-0 w-[34rem] h-[34rem] rounded-full bg-indigo-600/30 blur-[130px]" />
      <div className="pointer-events-none absolute top-1/3 left-1/2 -translate-x-1/2 w-[26rem] h-[26rem] rounded-full bg-amber-500/15 blur-[120px]" />

      <div className="relative z-10 w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 rounded-[2rem] overflow-hidden border border-white/15 bg-white/[0.04] backdrop-blur-2xl shadow-[0_30px_90px_-15px_rgba(0,0,0,0.85)]">
        {/* LEFT: Interactive Visual Event Showcase Carousel */}
        <div className="hidden lg:flex lg:col-span-6 relative flex-col justify-between p-10 overflow-hidden min-h-[640px]">
          {/* Crossfading Background Cover Images */}
          {SHOWCASE_SLIDES.map((s, idx) => (
            <img
              key={s.id}
              src={s.image}
              alt={s.title}
              className={`absolute inset-0 w-full h-full object-cover transition-all duration-1000 ease-out ${
                idx === activeSlide ? 'opacity-55 scale-100' : 'opacity-0 scale-105'
              }`}
            />
          ))}
          <div className="absolute inset-0 bg-gradient-to-t from-[#070913] via-[#070913]/65 to-[#070913]/40" />

          {/* Top Brand Bar */}
          <div className="relative z-10 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-2xl bg-gradient-to-br ${slide.accentGradient} flex items-center justify-center font-bold text-sm text-white shadow-lg transition-all duration-700`}
              >
                SP
              </div>
              <div>
                <span className="font-semibold text-lg tracking-tight block leading-none">
                  StagePass
                </span>
                <span className="text-[11px] text-slate-300">Live Events & Experiences</span>
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium bg-white/10 backdrop-blur-md border border-white/15 px-3 py-1 rounded-full text-amber-200">
              <Flame className="w-3.5 h-3.5 text-amber-400" />
              <span>Trending Now</span>
            </span>
          </div>

          {/* Center Headline + Dynamic Slide Card */}
          <div className="relative z-10 space-y-6 my-auto pt-8">
            <div className="space-y-3">
              <h1 className="text-4xl font-semibold tracking-tight leading-[1.12] text-white">
                Unforgettable nights,{' '}
                <span
                  className={`bg-gradient-to-r ${slide.accentGradient} bg-clip-text text-transparent transition-all duration-700`}
                >
                  booked in seconds.
                </span>
              </h1>
              <p className="text-sm text-slate-300 leading-relaxed max-w-md">
                Explore concerts, tech summits, and arena finals with real-time seat lock, promo
                codes, and instant downloadable PDF entry passes.
              </p>
            </div>

            {/* Interactive Live Event Preview Card */}
            <div className="rounded-3xl border border-white/20 bg-slate-950/65 backdrop-blur-xl p-5 shadow-2xl space-y-4 transition-all duration-500">
              <div className="flex items-center justify-between">
                <span
                  className={`text-[10px] uppercase tracking-widest font-semibold border px-2.5 py-1 rounded-full ${slide.badgeColor}`}
                >
                  {slide.tag}
                </span>
                <span className="mono-num text-xs text-emerald-400 font-medium">
                  ● {slide.seats}
                </span>
              </div>

              <div>
                <h3 className="font-semibold text-lg text-white leading-snug">{slide.title}</h3>
                <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-indigo-400" />
                    {slide.venue}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-indigo-400" />
                    {slide.date}
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-white/10 flex items-center justify-between">
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-slate-400">
                    Passes From
                  </span>
                  <span className="mono-num text-base font-bold text-white">{slide.price}</span>
                </div>

                {/* Slide Selector Dots */}
                <div className="flex items-center gap-1.5">
                  {SHOWCASE_SLIDES.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setActiveSlide(idx)}
                      aria-label={`Preview ${s.title}`}
                      className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                        idx === activeSlide
                          ? 'w-7 bg-white'
                          : 'w-2 bg-white/35 hover:bg-white/60'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Trust Pills */}
          <div className="relative z-10 flex items-center gap-5 text-xs text-slate-300 pt-4">
            <span className="inline-flex items-center gap-1.5">
              <Ticket className="w-4 h-4 text-fuchsia-400" />
              Instant PDF Entry Pass
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              Atomic Seat Lock
            </span>
          </div>
        </div>

        {/* RIGHT: Clean Frosted Matte-Glass Auth Panel */}
        <div className="lg:col-span-6 bg-white/[0.97] backdrop-blur-2xl text-slate-900 p-6 sm:p-10 flex flex-col justify-center">
          <div className="w-full max-w-md mx-auto">
            {/* Mobile Brand Header */}
            <div className="mb-6 lg:hidden flex items-center justify-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-fuchsia-600 to-indigo-600 text-white flex items-center justify-center font-bold text-xs shadow-md">
                SP
              </div>
              <span className="text-lg font-semibold text-slate-900">StagePass</span>
            </div>

            {/* Animated Sliding 2-Tab Switcher (Sign In vs Sign Up) */}
            <div className="relative grid grid-cols-2 bg-slate-100 p-1 rounded-2xl mb-6 text-xs font-semibold">
              <div
                className={`absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-xl bg-white shadow-sm transition-transform duration-300 ease-out ${
                  tab === 'signup' ? 'translate-x-[calc(100%+4px)]' : 'translate-x-0'
                }`}
              />
              <button
                type="button"
                onClick={() => handleTabChange('signin')}
                className={`relative z-10 py-2.5 rounded-xl transition-colors cursor-pointer ${
                  tab === 'signin' ? 'text-slate-900' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => handleTabChange('signup')}
                className={`relative z-10 py-2.5 rounded-xl transition-colors cursor-pointer ${
                  tab === 'signup' ? 'text-slate-900' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Sign Up
              </button>
            </div>

            <div className="mb-5">
              <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
                {tab === 'signup'
                  ? 'Create your account'
                  : method === 'forgot'
                  ? 'Reset your password'
                  : 'Welcome back'}
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                {tab === 'signup'
                  ? 'Set up a fresh profile to book tickets and manage passes.'
                  : method === 'forgot'
                  ? 'We will send a 6-digit recovery code to your email.'
                  : 'Choose your preferred sign-in method below.'}
              </p>
            </div>

            {/* Contextual Sign-In Sub-Methods */}
            {tab === 'signin' && method !== 'forgot' && (
              <div className="grid grid-cols-3 gap-2 mb-5">
                <button
                  type="button"
                  onClick={() => handleMethodChange('password')}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-medium border transition-all duration-200 cursor-pointer ${
                    method === 'password'
                      ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white border-transparent shadow-sm'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Password</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleMethodChange('email_otp')}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-medium border transition-all duration-200 cursor-pointer ${
                    method === 'email_otp'
                      ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white border-transparent shadow-sm'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Email OTP</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleMethodChange('phone_otp')}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-medium border transition-all duration-200 cursor-pointer ${
                    method === 'phone_otp'
                      ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white border-transparent shadow-sm'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Mobile</span>
                </button>
              </div>
            )}

            {error && (
              <div className="mb-4 text-xs text-red-700 bg-red-50 border border-red-200 px-3.5 py-2.5 rounded-xl">
                {error}
              </div>
            )}

            {info && (
              <div className="mb-4 text-xs text-indigo-950 bg-indigo-50 border border-indigo-200 px-3.5 py-2.5 rounded-xl space-y-1">
                <p>{info}</p>
                {devPreviewCode && (
                  <p className="mono-num font-semibold text-indigo-700">
                    Dev OTP Code: {devPreviewCode}
                  </p>
                )}
              </div>
            )}

            {/* FORM 1: SIGN IN WITH PASSWORD */}
            {tab === 'signin' && method === 'password' && (
              <form onSubmit={handleSignInSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={signInEmail}
                    onChange={(e) => setSignInEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50/80 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-indigo-600 transition-colors"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-medium text-slate-700">Password</label>
                    <button
                      type="button"
                      onClick={() => handleMethodChange('forgot')}
                      className="text-[11px] font-medium text-indigo-600 hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showSignInPwd ? 'text' : 'password'}
                      required
                      value={signInPassword}
                      onChange={(e) => setSignInPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-slate-50/80 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-indigo-600 transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSignInPwd((v) => !v)}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {showSignInPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 hover:opacity-95 disabled:opacity-50 rounded-xl shadow-md shadow-indigo-500/20 cursor-pointer transition-all"
                >
                  {loading ? 'Signing in...' : 'Sign In to StagePass'}
                </button>
              </form>
            )}

            {/* FORM 2: SIGN UP (Completely Isolated Fields + Password Generator + Live Green Checklist) */}
            {tab === 'signup' && (
              <form onSubmit={handleSignUpSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={signUpName}
                    onChange={(e) => setSignUpName(e.target.value)}
                    placeholder="Sri Harsha"
                    className="w-full px-3.5 py-2 text-sm bg-slate-50/80 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-indigo-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={signUpEmail}
                    onChange={(e) => setSignUpEmail(e.target.value)}
                    placeholder="newuser@example.com"
                    className="w-full px-3.5 py-2 text-sm bg-slate-50/80 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-indigo-600"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-medium text-slate-700">
                      Create Password
                    </label>
                    <button
                      type="button"
                      onClick={generateStrongPassword}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:text-indigo-800 cursor-pointer"
                    >
                      <Wand2 className="w-3 h-3" />
                      <span>Suggest Strong</span>
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showSignUpPwd ? 'text' : 'password'}
                      required
                      value={signUpPassword}
                      onChange={(e) => setSignUpPassword(e.target.value)}
                      placeholder="Min 8 chars, A-Z, 0-9, symbol"
                      className="w-full pl-3.5 pr-10 py-2 text-sm bg-slate-50/80 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-indigo-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSignUpPwd((v) => !v)}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {showSignUpPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Confirm Password
                  </label>
                  <input
                    type={showSignUpPwd ? 'text' : 'password'}
                    required
                    value={signUpConfirm}
                    onChange={(e) => setSignUpConfirm(e.target.value)}
                    placeholder="Re-enter password"
                    className={`w-full px-3.5 py-2 text-sm bg-slate-50/80 border rounded-xl focus:bg-white focus:outline-none ${
                      signUpConfirm.length === 0
                        ? 'border-slate-200 focus:border-indigo-600'
                        : passwordsMatch
                        ? 'border-emerald-500'
                        : 'border-red-400'
                    }`}
                  />
                </div>

                <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {pwdChecks.map((rule) => (
                    <div
                      key={rule.label}
                      className={`flex items-center gap-1.5 text-[11px] transition-colors ${
                        rule.ok ? 'text-emerald-700 font-medium' : 'text-slate-500'
                      }`}
                    >
                      {rule.ok ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      ) : (
                        <Circle className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                      )}
                      <span>{rule.label}</span>
                    </div>
                  ))}
                  <div
                    className={`flex items-center gap-1.5 text-[11px] transition-colors ${
                      passwordsMatch ? 'text-emerald-700 font-medium' : 'text-slate-500'
                    }`}
                  >
                    {passwordsMatch ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    ) : (
                      <Circle className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                    )}
                    <span>Passwords match</span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 hover:opacity-95 disabled:opacity-50 rounded-xl shadow-md shadow-indigo-500/20 cursor-pointer transition-all"
                >
                  {loading ? 'Creating account...' : 'Create StagePass Account'}
                </button>
              </form>
            )}

            {/* FORM 3: SIGN IN WITH EMAIL OTP OR MOBILE OTP */}
            {tab === 'signin' && (method === 'email_otp' || method === 'phone_otp') && (
              <form onSubmit={handleOtpAuth} className="space-y-3.5">
                {method === 'email_otp' ? (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      disabled={otpSent}
                      value={otpEmail}
                      onChange={(e) => setOtpEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full px-3.5 py-2.5 text-sm bg-slate-50/80 border border-slate-200 rounded-xl disabled:opacity-60 focus:bg-white focus:outline-none focus:border-indigo-600"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Mobile Number
                    </label>
                    <input
                      type="tel"
                      required
                      disabled={otpSent}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full px-3.5 py-2.5 text-sm bg-slate-50/80 border border-slate-200 rounded-xl mono-num disabled:opacity-60 focus:bg-white focus:outline-none focus:border-indigo-600"
                    />
                  </div>
                )}

                {otpSent && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      6-Digit Verification Code
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={6}
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                      placeholder="123456"
                      className="w-full px-3.5 py-2.5 text-sm bg-slate-50/80 border border-slate-200 rounded-xl mono-num tracking-widest focus:bg-white focus:outline-none focus:border-indigo-600"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 hover:opacity-95 disabled:opacity-50 rounded-xl shadow-md shadow-indigo-500/20 cursor-pointer"
                >
                  {loading ? 'Processing...' : otpSent ? 'Verify & Sign In' : 'Send 6-Digit Code'}
                </button>
              </form>
            )}

            {/* FORM 4: FORGOT PASSWORD */}
            {tab === 'signin' && method === 'forgot' && (
              <form onSubmit={handleForgotSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Registered Email
                  </label>
                  <input
                    type="email"
                    required
                    disabled={resetSent}
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50/80 border border-slate-200 rounded-xl disabled:opacity-60 focus:bg-white focus:outline-none focus:border-indigo-600"
                  />
                </div>

                {resetSent && (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        6-Digit Reset Code
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={6}
                        value={otp}
                        onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                        placeholder="123456"
                        className="w-full px-3.5 py-2.5 text-sm bg-slate-50/80 border border-slate-200 rounded-xl mono-num tracking-widest focus:bg-white focus:outline-none focus:border-indigo-600"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        New Password
                      </label>
                      <input
                        type="password"
                        required
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Min 8 chars, letter & number"
                        className="w-full px-3.5 py-2.5 text-sm bg-slate-50/80 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-indigo-600"
                      />
                    </div>
                  </>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 hover:opacity-95 disabled:opacity-50 rounded-xl cursor-pointer"
                >
                  {loading ? 'Processing...' : resetSent ? 'Update Password' : 'Send Reset Code'}
                </button>

                <button
                  type="button"
                  onClick={() => handleMethodChange('password')}
                  className="w-full inline-flex items-center justify-center gap-1 text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  <ArrowLeft className="w-3 h-3" />
                  <span>Back to password sign in</span>
                </button>
              </form>
            )}

            {googleClientId && (
              <div className="mt-5 pt-4 border-t border-slate-100">
                <div ref={googleBtnRef} className="flex justify-center" />
              </div>
            )}

            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-indigo-500" />
                <span>Instant Demo Access:</span>
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => fillDemo('user')}
                  className="px-2.5 py-1 border border-slate-200 rounded-lg hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-700 text-slate-700 font-medium transition-colors cursor-pointer"
                >
                  User Demo
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('admin')}
                  className="px-2.5 py-1 border border-slate-200 rounded-lg hover:bg-fuchsia-50 hover:border-fuchsia-200 hover:text-fuchsia-700 text-slate-700 font-medium transition-colors cursor-pointer"
                >
                  Admin Demo
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}