import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff, Lock, Phone, User, Mail } from 'lucide-react';
import type { MemberApplication, UserAccount } from '../types';
import { generateId, getTodayISO, hashPassword, normalizeDigits } from '../lib/format';
import { AppLogo } from './AppLogo';
import { PWAInstallButton } from './PWAInstallBanner';

interface AuthScreenProps {
  societyName: string;
  tagline: string;
  defaultMonthlyDue: number;
  users: UserAccount[];
  onAuthenticated: (
    user: UserAccount,
    isNewUser: boolean,
    application?: MemberApplication
  ) => void;
}

export function AuthScreen({
  societyName,
  tagline,
  defaultMonthlyDue,
  users,
  onAuthenticated,
}: AuthScreenProps) {
  const isFirstRun = users.length === 0 || !users.some((u) => u.role === 'super_admin');
  const [mode, setMode] = useState<'login' | 'register'>(isFirstRun ? 'register' : 'login');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  // Account fields
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);

  // Member application fields (when registering after initial Super Admin setup)
  const [fatherOrHusband, setFatherOrHusband] = useState('');
  const [address, setAddress] = useState('');
  const [nid, setNid] = useState('');
  const [nomineeName, setNomineeName] = useState('');
  const [nomineeRelation, setNomineeRelation] = useState('');
  const [nomineeAddress, setNomineeAddress] = useState('');
  const [notes, setNotes] = useState('');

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
            (u.email && u.email.toLowerCase() === identifier)) &&
          u.passwordHash === hash
      );
      if (!found) {
        setError('মোবাইল নম্বর অথবা পাসওয়ার্ড সঠিক নয়। নতুন হলে "সদস্য আবেদন" থেকে আবেদন করুন।');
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
    if (!name.trim()) return setError('আপনার পূর্ণ নাম লিখুন।');
    if (cleanPhone.length < 10) return setError('সঠিক মোবাইল নম্বর দিন (কমপক্ষে ১০ সংখ্যা)।');

    if (!isFirstRun) {
      const cleanNid = normalizeDigits(nid.trim());
      if (!address.trim()) return setError('আপনার বর্তমান ঠিকানা লিখুন।');
      if (cleanNid.length < 8) return setError('সঠিক এনআইডি (NID) নম্বর লিখুন।');
      if (!nomineeName.trim()) return setError('নমিনীর নাম লিখুন।');
      if (!nomineeAddress.trim()) return setError('নমিনীর ঠিকানা লিখুন।');
    }

    if (password.length < 4) return setError('পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে।');
    if (password !== confirmPassword) return setError('পাসওয়ার্ড দুটি মিলছে না।');

    const duplicate = users.some(
      (u) =>
        normalizeDigits(u.phone) === cleanPhone ||
        (email.trim() && u.email && u.email.toLowerCase() === email.trim().toLowerCase())
    );
    if (duplicate) {
      setError('এই মোবাইল নম্বর বা ইমেইল দিয়ে আগেই অ্যাকাউন্ট খোলা আছে।');
      return;
    }

    setSubmitting(true);
    try {
      const passwordHash = await hashPassword(password);
      const userId = generateId('usr');
      const newUser: UserAccount = {
        id: userId,
        name: name.trim(),
        phone: cleanPhone,
        email: email.trim().toLowerCase(),
        role: isFirstRun ? 'super_admin' : 'member',
        passwordHash,
        createdAt: new Date().toISOString(),
      };

      if (isFirstRun) {
        onAuthenticated(newUser, true);
        return;
      }

      const application: MemberApplication = {
        id: generateId('app'),
        userId,
        name: name.trim(),
        fatherOrHusband: fatherOrHusband.trim() || undefined,
        address: address.trim(),
        nomineeName: nomineeName.trim(),
        nomineeRelation: nomineeRelation.trim() || undefined,
        nomineeAddress: nomineeAddress.trim(),
        nid: normalizeDigits(nid.trim()),
        mobile: cleanPhone,
        monthlyDueAmount: defaultMonthlyDue,
        notes: notes.trim() || undefined,
        status: 'pending',
        appliedAt: getTodayISO(),
      };

      onAuthenticated(newUser, true, application);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#F6F8F7] lg:grid lg:grid-cols-12">
      {/* Desktop / tablet hero photography split */}
      <div className="relative hidden overflow-hidden bg-[#0F5C46] lg:col-span-5 lg:flex lg:flex-col lg:justify-between xl:col-span-6">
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
            <p className="text-xs text-white/80">সদস্য ও অ্যাডমিন ব্যবস্থাপনা</p>
          </div>
        </div>

        <div className="relative z-10 max-w-xl p-10 pb-14 text-white">
          <h1 className="text-4xl font-bold leading-tight text-balance">
            স্বচ্ছ হিসাব ও নিরাপদ সদস্য তথ্য ব্যবস্থাপনা
          </h1>
          <p className="mt-4 text-base leading-relaxed text-white/85">{tagline}</p>
          <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/20 pt-6 text-sm text-white/90">
            <span>সদস্য আবেদন ও অনুমোদন</span>
            <span aria-hidden="true">·</span>
            <span>ব্যক্তিগত গোপন হিসাব</span>
            <span aria-hidden="true">·</span>
            <span>অ্যাডমিন ও সুপার অ্যাডমিন নিয়ন্ত্রণ</span>
          </div>
        </div>
      </div>

      {/* Form panel */}
      <div className="flex min-h-dvh flex-col justify-between px-5 py-6 sm:px-8 lg:col-span-7 lg:justify-center lg:px-12 xl:col-span-6">
        <div className="mx-auto w-full max-w-lg">
          {/* Mobile header hero */}
          <div className="mb-5 overflow-hidden rounded-2xl bg-[#0F5C46] lg:hidden">
            <div className="relative h-32 w-full">
              {!heroImgFailed && (
                <img
                  src="/src/assets/images/login_hero_banner_1798641124007.jpg"
                  alt="ফাউন্ডেশনের প্রাঙ্গণ"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="h-full w-full object-cover"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#0A3025]/90 via-[#0A3025]/45 to-transparent" />
              <div className="absolute bottom-3.5 left-4 right-4 flex items-center gap-3">
                <AppLogo size={42} className="ring-1 ring-white/30" />
                <div className="min-w-0 text-white">
                  <h1 className="truncate text-lg font-bold leading-tight">{societyName}</h1>
                  <p className="truncate text-xs text-white/85">{tagline}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="mb-5 hidden lg:block">
            <h2 className="text-2xl font-bold text-[#11221C]">
              {mode === 'login'
                ? 'অ্যাকাউন্টে প্রবেশ করুন'
                : isFirstRun
                  ? 'সুপার অ্যাডমিন অ্যাকাউন্ট তৈরি'
                  : 'নতুন সদস্য হিসেবে আবেদন'}
            </h2>
            <p className="mt-1.5 text-sm text-[#52645D]">
              {isFirstRun && mode === 'register'
                ? 'প্রথম অ্যাকাউন্টটি সুপার অ্যাডমিন হিসেবে পুরো অ্যাপ নিয়ন্ত্রণ করবে।'
                : mode === 'register'
                  ? 'আপনার তথ্য দিয়ে আবেদন করুন; অ্যাডমিন যাচাই করে যুক্ত করবেন।'
                  : 'সদস্যরা শুধু নিজের ব্যক্তিগত তথ্য ও হিসাব দেখতে পারবেন।'}
            </p>
          </div>

          {/* Segmented mode switch */}
          <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-[#E7EEEB] p-1">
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
              {isFirstRun ? 'সুপার অ্যাডমিন শুরু' : 'সদস্য আবেদন'}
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
                {isFirstRun
                  ? 'এটি প্রথম অ্যাকাউন্ট — এটি স্বয়ংক্রিয়ভাবে সুপার অ্যাডমিন হবে। সব সদস্য আবেদন অনুমোদন ও লেনদেন যুক্ত করতে পারবেন।'
                  : 'আপনার তথ্য দিয়ে আবেদন জমা দিন। অ্যাডমিন/সুপার অ্যাডমিন অনুমোদন দিলে আপনি শুধু আপনার ব্যক্তিগত হিসাব ও তথ্য দেখতে পারবেন।'}
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label htmlFor="reg-name" className="mb-1 block text-sm font-medium text-[#11221C]">
                    পূর্ণ নাম *
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6B7E77]" />
                    <input
                      id="reg-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="যেমন: মোঃ আব্দুল্লাহ"
                      className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] bg-white py-2.5 pr-3 pl-10 text-sm text-[#11221C] focus:border-[#0F5C46]"
                    />
                  </div>
                </div>

                {!isFirstRun ? (
                  <div>
                    <label htmlFor="reg-father" className="mb-1 block text-sm font-medium text-[#11221C]">
                      পিতা / স্বামীর নাম
                    </label>
                    <input
                      id="reg-father"
                      type="text"
                      value={fatherOrHusband}
                      onChange={(e) => setFatherOrHusband(e.target.value)}
                      placeholder="ঐচ্ছিক"
                      className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] bg-white px-3.5 text-sm text-[#11221C] focus:border-[#0F5C46]"
                    />
                  </div>
                ) : (
                  <div>
                    <label htmlFor="reg-email-first" className="mb-1 block text-sm font-medium text-[#11221C]">
                      ইমেইল (ঐচ্ছিক)
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6B7E77]" />
                      <input
                        id="reg-email-first"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@mail.com"
                        className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] bg-white py-2.5 pr-3 pl-10 text-sm text-[#11221C] focus:border-[#0F5C46]"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label htmlFor="reg-phone" className="mb-1 block text-sm font-medium text-[#11221C]">
                    মোবাইল নম্বর *
                  </label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6B7E77]" />
                    <input
                      id="reg-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="017XXXXXXXX"
                      className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] bg-white py-2.5 pr-3 pl-10 font-mono text-sm text-[#11221C] focus:border-[#0F5C46]"
                    />
                  </div>
                </div>

                {!isFirstRun && (
                  <div>
                    <label htmlFor="reg-nid" className="mb-1 block text-sm font-medium text-[#11221C]">
                      এনআইডি (NID) নম্বর *
                    </label>
                    <input
                      id="reg-nid"
                      type="text"
                      inputMode="numeric"
                      value={nid}
                      onChange={(e) => setNid(e.target.value)}
                      placeholder="১০ / ১৩ / ১৭ সংখ্যার এনআইডি"
                      className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] bg-white px-3.5 font-mono text-sm text-[#11221C] tabular-nums focus:border-[#0F5C46]"
                    />
                  </div>
                )}
              </div>

              {!isFirstRun && (
                <>
                  <div>
                    <label htmlFor="reg-address" className="mb-1 block text-sm font-medium text-[#11221C]">
                      বর্তমান ঠিকানা *
                    </label>
                    <textarea
                      id="reg-address"
                      rows={2}
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="গ্রাম/বাসা, রোড, ডাকঘর, থানা, জেলা"
                      className="w-full rounded-xl border border-[#D4DFDA] bg-white px-3.5 py-2 text-sm text-[#11221C] focus:border-[#0F5C46]"
                    />
                  </div>

                  <div className="border-t border-[#E6ECE9] pt-3">
                    <p className="mb-2 text-xs font-semibold text-[#52645D]">নমিনীর তথ্য</p>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label htmlFor="reg-nominee" className="mb-1 block text-sm font-medium text-[#11221C]">
                          নমিনীর নাম *
                        </label>
                        <input
                          id="reg-nominee"
                          type="text"
                          value={nomineeName}
                          onChange={(e) => setNomineeName(e.target.value)}
                          placeholder="নমিনীর পূর্ণ নাম"
                          className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] bg-white px-3.5 text-sm text-[#11221C] focus:border-[#0F5C46]"
                        />
                      </div>
                      <div>
                        <label htmlFor="reg-nominee-rel" className="mb-1 block text-sm font-medium text-[#11221C]">
                          সম্পর্ক
                        </label>
                        <input
                          id="reg-nominee-rel"
                          type="text"
                          value={nomineeRelation}
                          onChange={(e) => setNomineeRelation(e.target.value)}
                          placeholder="যেমন: স্ত্রী, পিতা, ভাই"
                          className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] bg-white px-3.5 text-sm text-[#11221C] focus:border-[#0F5C46]"
                        />
                      </div>
                    </div>
                    <div className="mt-3">
                      <label htmlFor="reg-nominee-addr" className="mb-1 block text-sm font-medium text-[#11221C]">
                        নমিনীর ঠিকানা *
                      </label>
                      <input
                        id="reg-nominee-addr"
                        type="text"
                        value={nomineeAddress}
                        onChange={(e) => setNomineeAddress(e.target.value)}
                        placeholder="নমিনীর বর্তমান/স্থায়ী ঠিকানা"
                        className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] bg-white px-3.5 text-sm text-[#11221C] focus:border-[#0F5C46]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="reg-email" className="mb-1 block text-sm font-medium text-[#11221C]">
                        ইমেইল (ঐচ্ছিক)
                      </label>
                      <input
                        id="reg-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@mail.com"
                        className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] bg-white px-3.5 text-sm text-[#11221C] focus:border-[#0F5C46]"
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-notes" className="mb-1 block text-sm font-medium text-[#11221C]">
                        মন্তব্য (ঐচ্ছিক)
                      </label>
                      <input
                        id="reg-notes"
                        type="text"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="অতিরিক্ত কোনো তথ্য"
                        className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] bg-white px-3.5 text-sm text-[#11221C] focus:border-[#0F5C46]"
                      />
                    </div>
                  </div>
                </>
              )}

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label htmlFor="reg-pass" className="mb-1 block text-sm font-medium text-[#11221C]">
                    পাসওয়ার্ড *
                  </label>
                  <input
                    id="reg-pass"
                    type={showPass ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="কমপক্ষে ৪ অক্ষর"
                    className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] bg-white px-3.5 text-sm text-[#11221C] focus:border-[#0F5C46]"
                  />
                </div>
                <div>
                  <label htmlFor="reg-confirm" className="mb-1 block text-sm font-medium text-[#11221C]">
                    পুনরায় পাসওয়ার্ড *
                  </label>
                  <input
                    id="reg-confirm"
                    type={showPass ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="আবার লিখুন"
                    className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] bg-white px-3.5 text-sm text-[#11221C] focus:border-[#0F5C46]"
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
                <span>
                  {submitting
                    ? 'জমা হচ্ছে...'
                    : isFirstRun
                      ? 'সুপার অ্যাডমিন তৈরি ও প্রবেশ'
                      : 'আবেদন জমা দিন'}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          )}
        </div>

        <div className="mx-auto mt-6 w-full max-w-lg">
          <PWAInstallButton />
        </div>
      </div>
    </div>
  );
}
