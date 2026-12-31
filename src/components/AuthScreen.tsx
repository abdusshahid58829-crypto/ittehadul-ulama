import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff, Lock, Phone, ShieldCheck, User, Mail } from 'lucide-react';
import type { UserAccount } from '../types';
import { generateId, hashPassword, normalizeDigits } from '../lib/format';
import { AppLogo } from './AppLogo';
import { PWAInstallButton } from './PWAInstallBanner';

interface AuthScreenProps {
  societyName: string;
  tagline: string;
  users: UserAccount[];
  onAuthenticated: (user: UserAccount, isNewUser: boolean) => void;
  onDemoEnter: () => void;
}

export function AuthScreen({
  societyName,
  tagline,
  users,
  onAuthenticated,
  onDemoEnter,
}: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>(users.length === 0 ? 'register' : 'login');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const identifier = normalizeDigits(phone.trim()).toLowerCase();
    if (!identifier || !password) {
      setError('মোবাইল নম্বর বা ইমেইল এবং পাসওয়ার্ড দিন।');
      return;
    }
    setSubmitting(true);
    try {
      const hash = await hashPassword(password);
      const found = users.find(
        (u) =>
          (normalizeDigits(u.phone).toLowerCase() === identifier ||
            u.email.toLowerCase() === identifier) &&
          u.passwordHash === hash
      );
      if (!found) {
        setError('তথ্য সঠিক নয়। নতুন হলে "নতুন অ্যাকাউন্ট" থেকে নিবন্ধন করুন অথবা নমুনা মোডে প্রবেশ করুন।');
        return;
      }
      onAuthenticated(found, false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanPhone = normalizeDigits(phone.trim());
    if (!name.trim()) {
      setError('আপনার পূর্ণ নাম লিখুন।');
      return;
    }
    if (cleanPhone.length < 10) {
      setError('সঠিক মোবাইল নম্বর দিন (কমপক্ষে ১০ সংখ্যা)।');
      return;
    }
    if (password.length < 4) {
      setError('পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে।');
      return;
    }
    if (password !== confirmPassword) {
      setError('পাসওয়ার্ড দুটি মিলছে না।');
      return;
    }
    const duplicate = users.some(
      (u) =>
        normalizeDigits(u.phone) === cleanPhone ||
        (email.trim() && u.email.toLowerCase() === email.trim().toLowerCase())
    );
    if (duplicate) {
      setError('এই মোবাইল নম্বর বা ইমেইল দিয়ে আগেই অ্যাকাউন্ট খোলা আছে।');
      return;
    }
    setSubmitting(true);
    try {
      const passwordHash = await hashPassword(password);
      const hasSuperAdmin = users.some((u) => u.role === 'super_admin');
      const newUser: UserAccount = {
        id: generateId('usr'),
        name: name.trim(),
        phone: cleanPhone,
        email: email.trim().toLowerCase(),
        role: users.length === 0 || !hasSuperAdmin ? 'super_admin' : 'member',
        passwordHash,
        createdAt: new Date().toISOString(),
      };
      onAuthenticated(newUser, true);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#F6F8F7] lg:grid lg:grid-cols-12">
      {/* Desktop / tablet hero photography split */}
      <div className="relative hidden overflow-hidden bg-[#0F5C46] lg:col-span-6 lg:flex lg:flex-col lg:justify-between xl:col-span-7">
        {!heroImgFailed && (
          <img
            src="/src/assets/images/login_hero_banner_1798641124007.jpg"
            alt="ইত্তেহাদুল ওলামা ফাউন্ডেশনের কার্যালয়"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            className="absolute inset-0 h-full w-full object-cover"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0A3025]/92 via-[#0A3025]/55 to-[#0A3025]/35" />

        <div className="relative z-10 flex items-center gap-3 p-10">
          <AppLogo size={44} className="ring-1 ring-white/25" />
          <div className="text-white">
            <p className="text-lg font-bold tracking-tight">{societyName}</p>
            <p className="text-xs text-white/80">অফলাইন-সক্ষম মোবাইল অ্যাপ</p>
          </div>
        </div>

        <div className="relative z-10 max-w-xl p-10 pb-14 text-white">
          <h1 className="text-4xl font-bold leading-tight text-balance">
            স্বচ্ছ হিসাব ও নিরাপদ কল্যাণ সমিতি ব্যবস্থাপনা
          </h1>
          <p className="mt-4 text-base leading-relaxed text-white/85">{tagline}</p>
          <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/20 pt-6 text-sm text-white/90">
            <span>সদস্য নিবন্ধন ও তালিকা</span>
            <span aria-hidden="true">·</span>
            <span>মাসিক চাঁদা ও অনুদান</span>
            <span aria-hidden="true">·</span>
            <span>কর্জে হাসানা ও বিনিয়োগ</span>
            <span aria-hidden="true">·</span>
            <span>কিস্তি ও আয়-ব্যয়</span>
          </div>
        </div>
      </div>

      {/* Form panel */}
      <div className="flex min-h-dvh flex-col justify-between px-5 py-6 sm:px-8 lg:col-span-6 lg:justify-center lg:px-14 xl:col-span-5">
        {/* Mobile header hero */}
        <div className="mx-auto w-full max-w-md">
          <div className="mb-6 overflow-hidden rounded-2xl bg-[#0F5C46] lg:hidden">
            <div className="relative h-36 w-full">
              {!heroImgFailed && (
                <img
                  src="/src/assets/images/login_hero_banner_1798641124007.jpg"
                  alt="সমিতির প্রাঙ্গণ"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="h-full w-full object-cover"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#0A3025]/90 via-[#0A3025]/45 to-transparent" />
              <div className="absolute bottom-4 left-4 right-4 flex items-center gap-3">
                <AppLogo size={44} className="ring-1 ring-white/30" />
                <div className="min-w-0 text-white">
                  <h1 className="truncate text-xl font-bold leading-tight">{societyName}</h1>
                  <p className="truncate text-xs text-white/85">{tagline}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="mb-6 hidden lg:block">
            <h2 className="text-2xl font-bold text-[#11221C]">
              {mode === 'login'
                ? 'অ্যাকাউন্টে প্রবেশ করুন'
                : users.length === 0
                  ? 'সুপার অ্যাডমিন অ্যাকাউন্ট খুলুন'
                  : 'নতুন সদস্য অ্যাকাউন্ট খুলুন'}
            </h2>
            <p className="mt-1.5 text-sm text-[#52645D]">
              {users.length === 0 && mode === 'register'
                ? 'প্রথম অ্যাকাউন্টটি সুপার অ্যাডমিন হবে (সব তথ্য লেখা ও পরিচালনার পূর্ণ ক্ষমতা)।'
                : 'নতুন সদস্যরা শুধু তথ্য দেখতে পারবেন; লেখার অনুমতি অ্যাডমিন বা সুপার অ্যাডমিন দেবেন।'}
            </p>
          </div>

          {/* Segmented mode switch */}
          <div className="mb-6 grid grid-cols-2 gap-1 rounded-xl bg-[#E7EEEB] p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`min-h-[44px] rounded-lg px-3 py-2 text-sm font-semibold whitespace-nowrap transition-colors ${
                mode === 'login'
                  ? 'bg-white text-[#11221C] shadow-xs'
                  : 'text-[#52645D] hover:text-[#11221C]'
              }`}
            >
              লগইন করুন
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`min-h-[44px] rounded-lg px-3 py-2 text-sm font-semibold whitespace-nowrap transition-colors ${
                mode === 'register'
                  ? 'bg-white text-[#11221C] shadow-xs'
                  : 'text-[#52645D] hover:text-[#11221C]'
              }`}
            >
              নতুন অ্যাকাউন্ট
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-[#E5C1C1] bg-[#FAEEEE] px-4 py-3 text-sm text-[#9F2B2B]"
            >
              {error}
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label htmlFor="login-phone" className="mb-1.5 block text-sm font-medium text-[#11221C]">
                  মোবাইল নম্বর অথবা ইমেইল
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6B7E77]" />
                  <input
                    id="login-phone"
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="যেমন: 017XXXXXXXX"
                    autoComplete="username"
                    className="min-h-[48px] w-full rounded-xl border border-[#D4DFDA] bg-white py-2.5 pr-4 pl-10 text-[15px] text-[#11221C] placeholder:text-[#869791] focus:border-[#0F5C46]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="login-pass" className="mb-1.5 block text-sm font-medium text-[#11221C]">
                  পাসওয়ার্ড
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6B7E77]" />
                  <input
                    id="login-pass"
                    type={showPass ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="আপনার পাসওয়ার্ড লিখুন"
                    autoComplete="current-password"
                    className="min-h-[48px] w-full rounded-xl border border-[#D4DFDA] bg-white py-2.5 pr-12 pl-10 text-[15px] text-[#11221C] placeholder:text-[#869791] focus:border-[#0F5C46]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label={showPass ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
                    className="absolute top-1/2 right-1.5 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-[#6B7E77] hover:bg-[#EEF3F1]"
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F5C46] px-4 py-3 text-[15px] font-semibold text-white transition-colors hover:bg-[#0B4736] disabled:opacity-60"
              >
                <span>{submitting ? 'যাচাই হচ্ছে...' : 'প্রবেশ করুন'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div className="rounded-xl border border-[#C6DFD5] bg-[#E9F3EF] px-3.5 py-2.5 text-xs leading-relaxed text-[#0F5C46]">
                {users.length === 0
                  ? 'এটি প্রথম অ্যাকাউন্ট — এটি স্বয়ংক্রিয়ভাবে সুপার অ্যাডমিন হবে এবং সব তথ্য যোগ ও পরিবর্তন করতে পারবে।'
                  : 'নতুন অ্যাকাউন্টটি সদস্য (শুধু দেখার অনুমতি) হিসেবে তৈরি হবে। প্রয়োজন হলে সুপার অ্যাডমিন পরে অ্যাডমিন করতে পারবেন।'}
              </div>
              <div>
                <label htmlFor="reg-name" className="mb-1 block text-sm font-medium text-[#11221C]">
                  পূর্ণ নাম
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6B7E77]" />
                  <input
                    id="reg-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="যেমন: মোঃ আব্দুল্লাহ"
                    className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] bg-white py-2.5 pr-4 pl-10 text-[15px] text-[#11221C] placeholder:text-[#869791] focus:border-[#0F5C46]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label htmlFor="reg-phone" className="mb-1 block text-sm font-medium text-[#11221C]">
                    মোবাইল নম্বর
                  </label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6B7E77]" />
                    <input
                      id="reg-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="017XXXXXXXX"
                      className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] bg-white py-2.5 pr-3 pl-10 text-[15px] text-[#11221C] placeholder:text-[#869791] focus:border-[#0F5C46]"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="reg-email" className="mb-1 block text-sm font-medium text-[#11221C]">
                    ইমেইল (ঐচ্ছিক)
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6B7E77]" />
                    <input
                      id="reg-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@mail.com"
                      className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] bg-white py-2.5 pr-3 pl-10 text-[15px] text-[#11221C] placeholder:text-[#869791] focus:border-[#0F5C46]"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label htmlFor="reg-pass" className="mb-1 block text-sm font-medium text-[#11221C]">
                    পাসওয়ার্ড
                  </label>
                  <input
                    id="reg-pass"
                    type={showPass ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="কমপক্ষে ৪ অক্ষর"
                    className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] bg-white px-3.5 py-2.5 text-[15px] text-[#11221C] placeholder:text-[#869791] focus:border-[#0F5C46]"
                  />
                </div>
                <div>
                  <label htmlFor="reg-confirm" className="mb-1 block text-sm font-medium text-[#11221C]">
                    পুনরায় পাসওয়ার্ড
                  </label>
                  <input
                    id="reg-confirm"
                    type={showPass ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="আবার লিখুন"
                    className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] bg-white px-3.5 py-2.5 text-[15px] text-[#11221C] placeholder:text-[#869791] focus:border-[#0F5C46]"
                  />
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-xs text-[#52645D]">
                <input
                  type="checkbox"
                  checked={showPass}
                  onChange={(e) => setShowPass(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#0F5C46]"
                />
                <span>পাসওয়ার্ড দেখান</span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F5C46] px-4 py-3 text-[15px] font-semibold text-white transition-colors hover:bg-[#0B4736] disabled:opacity-60"
              >
                <span>{submitting ? 'তৈরি হচ্ছে...' : 'অ্যাকাউন্ট তৈরি ও প্রবেশ'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          )}

          {/* Direct Demo Mode Entry */}
          <div className="mt-5 border-t border-[#DEE6E2] pt-5">
            <button
              type="button"
              onClick={onDemoEnter}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[#0F5C46]/30 bg-[#E9F3EF] px-4 py-2.5 text-sm font-semibold text-[#0F5C46] transition-colors hover:bg-[#DCEBE5]"
            >
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>নমুনা ডেটা দেখুন (শুধু দেখার অনুমতি)</span>
            </button>
            <p className="mt-3 text-center text-xs leading-relaxed text-[#52645D]">
              এই সংস্করণটি সম্পূর্ণ অফলাইন-সক্ষম ও আপনার ডিভাইসে ডেটা সংরক্ষণ করে। যোগাযোগ মেনু থেকে যেকোনো সময় ব্যাকআপ নিতে পারবেন।
            </p>
          </div>
        </div>

        <div className="mx-auto mt-6 w-full max-w-md">
          <PWAInstallButton />
        </div>
      </div>
    </div>
  );
}
