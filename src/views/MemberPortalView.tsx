import React, { useState } from 'react';
import {
  Bell,
  Check,
  Clock,
  Copy,
  HandCoins,
  Home,
  LogOut,
  Mail,
  MapPin,
  Menu,
  Phone,
  PhoneCall,
  Pin,
  User,
  Wallet,
} from 'lucide-react';
import type {
  Contribution,
  InstallmentPayment,
  MemberAlert,
  MemberApplication,
  NoticeItem,
  SocietyProfile,
  UserAccount,
} from '../types';
import type { PrivateMemberScope } from '../lib/privacy';
import {
  copyTextSafe,
  formatBDT,
  formatDateBn,
  formatMonthBn,
  generateId,
  getPaymentMethodLabel,
  getTodayISO,
  normalizeDigits,
  toBnDigits,
} from '../lib/format';
import { AppLogo } from '../components/AppLogo';
import { BottomSheet } from '../components/BottomSheet';
import { OfflineIndicator, PWAInstallButton } from '../components/PWAInstallBanner';
import { RecoveryCodeRedeemCard } from '../components/RecoveryCodeRedeemCard';

type MemberTab = 'home' | 'profile' | 'contributions' | 'loans' | 'notices' | 'contact';

interface MemberPortalViewProps {
  user: UserAccount;
  scope: PrivateMemberScope;
  society: SocietyProfile;
  notices: NoticeItem[];
  alerts: MemberAlert[];
  onMarkAlertRead: (alertId: string) => void;
  onSubmitApplication: (application: MemberApplication) => void;
  onRedeemRecoveryCode: (rawCode: string) => Promise<'admin' | 'super_admin'>;
  onLogout: () => void;
}

const MEMBER_NAV: { id: MemberTab; label: string; shortLabel: string; icon: typeof Home }[] = [
  { id: 'home', label: 'আমার ড্যাশবোর্ড', shortLabel: 'হোম', icon: Home },
  { id: 'profile', label: 'আমার তথ্য ও আবেদন', shortLabel: 'আমার তথ্য', icon: User },
  { id: 'contributions', label: 'আমার চাঁদা ও অনুদান', shortLabel: 'আমার চাঁদা', icon: Wallet },
  { id: 'loans', label: 'আমার কর্জে হাসানা ও কিস্তি', shortLabel: 'আমার কিস্তি', icon: HandCoins },
  { id: 'notices', label: 'মাসিক নোটিশ', shortLabel: 'নোটিশ', icon: Bell },
  { id: 'contact', label: 'যোগাযোগ ও সেটিংস', shortLabel: 'যোগাযোগ', icon: PhoneCall },
];

export function MemberPortalView({
  user,
  scope,
  society,
  notices,
  alerts,
  onMarkAlertRead,
  onSubmitApplication,
  onRedeemRecoveryCode,
  onLogout,
}: MemberPortalViewProps) {
  const [tab, setTab] = useState<MemberTab>('home');
  const [moreOpen, setMoreOpen] = useState(false);
  const [bannerFailed, setBannerFailed] = useState(false);
  const [receiptItem, setReceiptItem] = useState<
    | { kind: 'contribution'; data: Contribution }
    | { kind: 'installment'; data: InstallmentPayment }
    | null
  >(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Re-apply / new application form (only when unlinked and not pending)
  const [appFormOpen, setAppFormOpen] = useState(false);
  const [name, setName] = useState(scope.application?.name ?? user.name);
  const [fatherOrHusband, setFatherOrHusband] = useState(scope.application?.fatherOrHusband ?? '');
  const [address, setAddress] = useState(scope.application?.address ?? '');
  const [nid, setNid] = useState(scope.application?.nid ?? '');
  const [mobile, setMobile] = useState(scope.application?.mobile ?? user.phone);
  const [nomineeName, setNomineeName] = useState(scope.application?.nomineeName ?? '');
  const [nomineeRelation, setNomineeRelation] = useState(scope.application?.nomineeRelation ?? '');
  const [nomineeAddress, setNomineeAddress] = useState(scope.application?.nomineeAddress ?? '');
  const [notes, setNotes] = useState(scope.application?.notes ?? '');
  const [formError, setFormError] = useState<string | null>(null);

  const navigate = (next: MemberTab) => {
    setTab(next);
    setMoreOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Personal totals ONLY — zero society-wide aggregates or member counts
  const myDuesPaid = scope.contributions
    .filter((c) => c.kind === 'monthly_due')
    .reduce((s, c) => s + c.amount, 0);
  const myDonationsPaid = scope.contributions
    .filter((c) => c.kind === 'donation')
    .reduce((s, c) => s + c.amount, 0);
  const myQarzRemaining = scope.facilities
    .filter((f) => f.type === 'qarz' && f.status === 'active')
    .reduce((s, f) => s + Math.max(0, f.principalAmount - f.paidPrincipal), 0);
  const myInvRemaining = scope.facilities
    .filter((f) => f.type === 'investment' && f.status === 'active')
    .reduce((s, f) => s + Math.max(0, f.totalRepayable - (f.paidPrincipal + f.paidProfit)), 0);

  const sortedNotices = [...notices].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.date.localeCompare(a.date);
  });
  const latestNotice = sortedNotices[0];

  const sortedAlerts = [...alerts].sort((a, b) => {
    if (a.read !== b.read) return a.read ? 1 : -1;
    return b.date.localeCompare(a.date) || b.id.localeCompare(a.id);
  });
  const unreadAlerts = sortedAlerts.filter((a) => !a.read);

  const myContributionsSorted = [...scope.contributions].sort(
    (a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)
  );
  const myInstallmentsSorted = [...scope.installments].sort(
    (a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)
  );

  const handleCopyText = async (key: string, text: string) => {
    const ok = await copyTextSafe(text);
    if (ok) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    }
  };

  const handleApplicationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleanNid = normalizeDigits(nid.trim());
    const cleanMobile = normalizeDigits(mobile.trim());
    if (!name.trim()) return setFormError('পূর্ণ নাম লিখুন।');
    if (!address.trim()) return setFormError('ঠিকানা লিখুন।');
    if (cleanNid.length < 8) return setFormError('সঠিক এনআইডি নম্বর দিন।');
    if (cleanMobile.length < 10) return setFormError('সঠিক মোবাইল নম্বর দিন।');
    if (!nomineeName.trim()) return setFormError('নমিনীর নাম লিখুন।');
    if (!nomineeAddress.trim()) return setFormError('নমিনীর ঠিকানা লিখুন।');

    onSubmitApplication({
      id: generateId('app'),
      userId: user.id,
      name: name.trim(),
      fatherOrHusband: fatherOrHusband.trim() || undefined,
      address: address.trim(),
      nomineeName: nomineeName.trim(),
      nomineeRelation: nomineeRelation.trim() || undefined,
      nomineeAddress: nomineeAddress.trim(),
      nid: cleanNid,
      mobile: cleanMobile,
      monthlyDueAmount: society.defaultMonthlyDue,
      notes: notes.trim() || undefined,
      status: 'pending',
      appliedAt: getTodayISO(),
    });
    setAppFormOpen(false);
    setTab('profile');
  };

  const renderStatusCard = () => {
    if (scope.member) return null;

    if (scope.application?.status === 'pending') {
      return (
        <div className="rounded-2xl border border-[#E6DFC5] bg-[#FCF9EE] p-5 text-[#6B5416]">
          <div className="flex items-start gap-3">
            <Clock className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <h2 className="text-base font-bold">আপনার সদস্য আবেদন পর্যালোচনাধীন</h2>
              <p className="mt-1 text-sm leading-relaxed">
                আবেদনের তারিখ: {formatDateBn(scope.application.appliedAt)}। অ্যাডমিন বা সুপার অ্যাডমিন যাচাই করে অনুমোদন দিলে আপনার ব্যক্তিগত হিসাব ও লেনদেন এখানে দেখা যাবে।
              </p>
            </div>
          </div>
        </div>
      );
    }

    if (scope.application?.status === 'rejected') {
      return (
        <div className="rounded-2xl border border-[#E5C1C1] bg-[#FAEEEE] p-5 text-[#9F2B2B]">
          <h2 className="text-base font-bold">আপনার আবেদনটি গৃহীত হয়নি</h2>
          {scope.application.rejectReason && (
            <p className="mt-1 text-sm">কারণ: {scope.application.rejectReason}</p>
          )}
          <p className="mt-1.5 text-xs">তথ্য সংশোধন করে পুনরায় আবেদন করতে পারেন।</p>
          <button
            type="button"
            onClick={() => setAppFormOpen(true)}
            className="mt-3 inline-flex min-h-[42px] items-center rounded-xl bg-[#9F2B2B] px-4 text-xs font-semibold text-white"
          >
            পুনরায় আবেদন করুন
          </button>
        </div>
      );
    }

    return (
      <div className="rounded-2xl border border-[#C6DFD5] bg-[#E9F3EF] p-5 text-[#0F5C46]">
        <h2 className="text-base font-bold">সদস্য হিসেবে আবেদন করুন</h2>
        <p className="mt-1 text-sm leading-relaxed">
          এখনো আপনার সদস্য তথ্য যুক্ত হয়নি। আপনার ও নমিনীর তথ্য দিয়ে আবেদন জমা দিন — অ্যাডমিন যাচাই করে আপনাকে যুক্ত করবেন।
        </p>
        <button
          type="button"
          onClick={() => setAppFormOpen(true)}
          className="mt-3 inline-flex min-h-[42px] items-center rounded-xl bg-[#0F5C46] px-4 text-xs font-semibold text-white hover:bg-[#0B4736]"
        >
          আবেদন ফর্ম খুলুন
        </button>
      </div>
    );
  };

  const activeNavItem = MEMBER_NAV.find((i) => i.id === tab) ?? MEMBER_NAV[0];

  return (
    <div className="min-h-dvh bg-[#F6F8F7] text-[#11221C]">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-[#DEE6E2] bg-white lg:flex">
        <div className="flex items-center gap-3 border-b border-[#E9EFEC] px-5 py-4">
          <AppLogo size={38} />
          <div className="min-w-0">
            <p className="truncate text-[15px] font-bold text-[#11221C]">{society.name}</p>
            <p className="truncate text-[11px] text-[#52645D]">{user.name} · সদস্য</p>
          </div>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4" aria-label="সদস্য মেনু">
          {MEMBER_NAV.map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => navigate(id)}
                className={`flex min-h-[44px] w-full items-center gap-3 whitespace-nowrap rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#E9F3EF] font-semibold text-[#0F5C46]'
                    : 'text-[#3D4F49] hover:bg-[#F3F7F5] hover:text-[#11221C]'
                }`}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" />
                <span className="flex-1 truncate text-left">{label}</span>
                {id === 'notices' && unreadAlerts.length > 0 && (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#A14F0B] px-1.5 text-[10px] font-bold text-white">
                    {toBnDigits(unreadAlerts.length)}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-[#E9EFEC] p-3">
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={onLogout}
            className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-medium text-[#9F2B2B] hover:bg-[#FAEEEE]"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>লগআউট</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-[52px] items-center justify-between gap-3 border-b border-[#DEE6E2] bg-white/95 px-4 backdrop-blur-md lg:hidden">
          <button
            type="button"
            onClick={() => navigate('home')}
            className="flex min-w-0 items-center gap-2.5 text-left"
          >
            <AppLogo size={32} className="rounded-lg" />
            <span className="truncate text-[15px] font-bold text-[#11221C]">
              {tab === 'home' ? society.name : activeNavItem.label}
            </span>
          </button>
          <PWAInstallButton compact />
        </header>

        <main className="mx-auto w-full max-w-4xl px-4 py-5 pb-24 sm:px-6 lg:px-8 lg:py-8 lg:pb-10">
          <div className="mb-4 rounded-xl border border-[#DCE6E1] bg-white px-4 py-2.5 text-xs text-[#52645D]">
            ব্যক্তিগত সদস্য হিসাব — এখানে শুধু আপনার নিজের তথ্য ও লেনদেন দেখানো হয়। সকল তথ্য অ্যাডমিন ও সুপার অ্যাডমিন হালনাগাদ করেন।
          </div>

          {tab === 'home' && (
            <div className="space-y-5">
              <section className="rounded-2xl bg-[#0F5C46] p-6 text-white">
                <p className="text-sm text-white/80">আসসালামু আলাইকুম, {user.name}</p>
                <p className="mt-2 text-xs text-white/75">
                  {scope.member
                    ? `সদস্য নং: ${scope.member.memberNo} · ${scope.member.status === 'active' ? 'সক্রিয় সদস্য' : 'নিষ্ক্রিয়'}`
                    : 'সদস্য অনুমোদনের অপেক্ষায়'}
                </p>
                <p className="mt-3 text-xs font-medium text-white/80">আমার মোট জমা (চাঁদা ও অনুদান)</p>
                <p className="mt-1 font-mono text-3xl font-semibold tabular-nums">
                  {formatBDT(myDuesPaid + myDonationsPaid)}
                </p>
              </section>

              {renderStatusCard()}

              {unreadAlerts.length > 0 && (
                <section className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-[#11221C]">
                      আমার নতুন নোটিশ ও রশিদ ({toBnDigits(unreadAlerts.length)})
                    </h2>
                    <button
                      type="button"
                      onClick={() => navigate('notices')}
                      className="text-xs font-semibold text-[#0F5C46] hover:underline"
                    >
                      সব দেখুন
                    </button>
                  </div>
                  {unreadAlerts.slice(0, 3).map((a) => {
                    const isDeduction = a.kind === 'payment_deduction';
                    const isReceipt = a.kind === 'payment_receipt';
                    const tone = isDeduction
                      ? 'border-[#E5C1C1] bg-[#FAEEEE] text-[#9F2B2B]'
                      : isReceipt
                        ? 'border-[#C6DFD5] bg-[#E9F3EF] text-[#0F5C46]'
                        : 'border-[#EBD2AE] bg-[#FCF4E8] text-[#7A3B06]';
                    const badgeLabel = isDeduction
                      ? 'কর্তন / বাতিল'
                      : isReceipt
                        ? 'জমার রশিদ'
                        : 'বকেয়া নোটিশ';
                    return (
                      <div key={a.id} className={`rounded-2xl border p-4 ${tone}`}>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-[11px] font-semibold">
                              {badgeLabel} · {formatDateBn(a.date)}
                            </p>
                            <h3 className="mt-0.5 text-sm font-bold">{a.title}</h3>
                          </div>
                          <button
                            type="button"
                            onClick={() => onMarkAlertRead(a.id)}
                            className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg bg-white/85 px-2.5 text-xs font-semibold text-[#11221C] hover:bg-white"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>পড়েছি</span>
                          </button>
                        </div>
                        <p className="mt-2 whitespace-pre-line text-xs leading-relaxed opacity-95">
                          {a.message}
                        </p>
                      </div>
                    );
                  })}
                </section>
              )}

              {scope.member && (
                <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <button
                    type="button"
                    onClick={() => navigate('contributions')}
                    className="rounded-2xl border border-[#DEE6E2] bg-white p-4 text-left hover:border-[#0F5C46]/40"
                  >
                    <p className="text-xs text-[#52645D]">আমার চাঁদা জমা</p>
                    <p className="mt-1.5 font-mono text-xl font-semibold text-[#0F5C46] tabular-nums">
                      {formatBDT(myDuesPaid)}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('contributions')}
                    className="rounded-2xl border border-[#DEE6E2] bg-white p-4 text-left hover:border-[#0F5C46]/40"
                  >
                    <p className="text-xs text-[#52645D]">আমার অনুদান</p>
                    <p className="mt-1.5 font-mono text-xl font-semibold text-[#11221C] tabular-nums">
                      {formatBDT(myDonationsPaid)}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('loans')}
                    className="rounded-2xl border border-[#DEE6E2] bg-white p-4 text-left hover:border-[#0F5C46]/40"
                  >
                    <p className="text-xs text-[#52645D]">বাকি কর্জে হাসানা</p>
                    <p className="mt-1.5 font-mono text-xl font-semibold text-[#A14F0B] tabular-nums">
                      {formatBDT(myQarzRemaining)}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('loans')}
                    className="rounded-2xl border border-[#DEE6E2] bg-white p-4 text-left hover:border-[#0F5C46]/40"
                  >
                    <p className="text-xs text-[#52645D]">বিনিয়োগ স্থিতি</p>
                    <p className="mt-1.5 font-mono text-xl font-semibold text-[#11221C] tabular-nums">
                      {formatBDT(myInvRemaining)}
                    </p>
                  </button>
                </section>
              )}

              {latestNotice && (
                <section className="rounded-2xl border border-[#DEE6E2] bg-white p-5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-[#52645D]">
                      সর্বশেষ নোটিশ <span aria-hidden="true">·</span> {formatDateBn(latestNotice.date)}
                    </p>
                    <button
                      type="button"
                      onClick={() => navigate('notices')}
                      className="text-xs font-semibold text-[#0F5C46] hover:underline"
                    >
                      সব নোটিশ
                    </button>
                  </div>
                  <h3 className="mt-2 text-base font-bold text-[#11221C]">{latestNotice.title}</h3>
                  <p className="mt-1.5 line-clamp-3 text-sm leading-relaxed text-[#3D4F49]">
                    {latestNotice.body}
                  </p>
                </section>
              )}
            </div>
          )}

          {tab === 'profile' && (
            <div className="space-y-5">
              <div>
                <h1 className="text-xl font-bold sm:text-2xl">আমার তথ্য ও আবেদন</h1>
                <p className="mt-0.5 text-sm text-[#52645D]">
                  তথ্যে কোনো পরিবর্তনের প্রয়োজন হলে অ্যাডমিনের সাথে যোগাযোগ করুন
                </p>
              </div>

              {renderStatusCard()}

              {(scope.member || scope.application) && (
                <section className="rounded-2xl border border-[#DEE6E2] bg-white p-5">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <h2 className="text-base font-bold text-[#11221C]">
                      {scope.member ? scope.member.name : scope.application?.name}
                    </h2>
                    <span
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                        scope.member
                          ? 'bg-[#E9F3EF] text-[#0F5C46]'
                          : scope.application?.status === 'pending'
                            ? 'bg-[#FCF9EE] text-[#6B5416]'
                            : 'bg-[#FAEEEE] text-[#9F2B2B]'
                      }`}
                    >
                      {scope.member
                        ? `অনুমোদিত (${scope.member.memberNo})`
                        : scope.application?.status === 'pending'
                          ? 'অনুমোদনের অপেক্ষায়'
                          : 'প্রত্যাখ্যাত'}
                    </span>
                  </div>

                  {(() => {
                    const info = scope.member ?? scope.application!;
                    return (
                      <div className="divide-y divide-[#E9EFEC] text-sm">
                        {info.fatherOrHusband && (
                          <div className="flex justify-between gap-4 py-2.5">
                            <span className="text-[#52645D]">পিতা / স্বামী</span>
                            <span className="text-right font-medium">{info.fatherOrHusband}</span>
                          </div>
                        )}
                        <div className="flex justify-between gap-4 py-2.5">
                          <span className="shrink-0 text-[#52645D]">ঠিকানা</span>
                          <span className="text-right font-medium">{info.address}</span>
                        </div>
                        <div className="flex justify-between gap-4 py-2.5">
                          <span className="text-[#52645D]">মোবাইল</span>
                          <span className="font-mono font-semibold tabular-nums">{info.mobile}</span>
                        </div>
                        <div className="flex justify-between gap-4 py-2.5">
                          <span className="text-[#52645D]">এনআইডি</span>
                          <span className="font-mono font-medium tabular-nums">{info.nid}</span>
                        </div>
                        <div className="flex justify-between gap-4 py-2.5">
                          <span className="text-[#52645D]">নমিনী</span>
                          <span className="text-right font-medium">
                            {info.nomineeName}
                            {info.nomineeRelation ? ` (${info.nomineeRelation})` : ''}
                          </span>
                        </div>
                        <div className="flex justify-between gap-4 py-2.5">
                          <span className="shrink-0 text-[#52645D]">নমিনীর ঠিকানা</span>
                          <span className="text-right font-medium">{info.nomineeAddress}</span>
                        </div>
                        <div className="flex justify-between gap-4 py-2.5">
                          <span className="text-[#52645D]">নির্ধারিত মাসিক চাঁদা</span>
                          <span className="font-mono font-semibold text-[#0F5C46] tabular-nums">
                            {formatBDT(info.monthlyDueAmount)}
                          </span>
                        </div>
                        {scope.member && (
                          <div className="flex justify-between gap-4 py-2.5">
                            <span className="text-[#52645D]">যোগদানের তারিখ</span>
                            <span className="font-medium">{formatDateBn(scope.member.joinDate)}</span>
                          </div>
                        )}
                        {info.notes && (
                          <div className="py-2.5">
                            <span className="block text-xs text-[#52645D]">মন্তব্য</span>
                            <p className="mt-1 text-sm">{info.notes}</p>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </section>
              )}
            </div>
          )}

          {tab === 'contributions' && (
            <div className="space-y-5">
              <div>
                <h1 className="text-xl font-bold sm:text-2xl">আমার চাঁদা ও অনুদান</h1>
                <p className="mt-0.5 text-sm text-[#52645D]">
                  শুধু আপনার নিজের পরিশোধিত চাঁদা ও অনুদানের রশিদ
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-[#DEE6E2] bg-white p-4">
                  <p className="text-xs text-[#52645D]">মোট মাসিক চাঁদা</p>
                  <p className="mt-1.5 font-mono text-xl font-semibold text-[#0F5C46] tabular-nums">
                    {formatBDT(myDuesPaid)}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#DEE6E2] bg-white p-4">
                  <p className="text-xs text-[#52645D]">মোট অনুদান</p>
                  <p className="mt-1.5 font-mono text-xl font-semibold text-[#11221C] tabular-nums">
                    {formatBDT(myDonationsPaid)}
                  </p>
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl border border-[#DEE6E2] bg-white">
                {myContributionsSorted.length === 0 ? (
                  <p className="p-8 text-center text-sm text-[#52645D]">
                    {scope.member
                      ? 'এখনো আপনার কোনো চাঁদা বা অনুদানের রশিদ যুক্ত করা হয়নি।'
                      : 'অ্যাডমিন আপনার আবেদন অনুমোদন করার পর এখানে আপনার হিসাব দেখা যাবে।'}
                  </p>
                ) : (
                  <div className="divide-y divide-[#E9EFEC]">
                    {myContributionsSorted.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setReceiptItem({ kind: 'contribution', data: c })}
                        className="flex w-full items-start justify-between gap-3 px-4 py-3.5 text-left hover:bg-[#F5F9F7] sm:px-5"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#11221C]">
                            {c.kind === 'monthly_due'
                              ? `মাসিক চাঁদা — ${formatMonthBn(c.month)}`
                              : 'অনুদান'}
                          </p>
                          <p className="mt-0.5 text-xs text-[#52645D]">
                            {c.receiptNo} <span aria-hidden="true">·</span> {formatDateBn(c.date)}{' '}
                            <span aria-hidden="true">·</span> {getPaymentMethodLabel(c.method)}
                          </p>
                        </div>
                        <span className="shrink-0 font-mono text-sm font-semibold text-[#0F5C46] tabular-nums">
                          {formatBDT(c.amount)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'loans' && (
            <div className="space-y-5">
              <div>
                <h1 className="text-xl font-bold sm:text-2xl">আমার কর্জে হাসানা ও কিস্তি</h1>
                <p className="mt-0.5 text-sm text-[#52645D]">
                  শুধু আপনার নিজের কর্জে হাসানা, বিনিয়োগ ও কিস্তি পরিশোধের হিসাব
                </p>
              </div>

              {scope.facilities.length === 0 ? (
                <div className="rounded-2xl border border-[#DEE6E2] bg-white p-8 text-center text-sm text-[#52645D]">
                  আপনার নামে বর্তমানে কোনো কর্জে হাসানা বা বিনিয়োগ নেই।
                </div>
              ) : (
                <div className="space-y-4">
                  {scope.facilities.map((f) => {
                    const paid = f.paidPrincipal + f.paidProfit;
                    const remaining = Math.max(0, f.totalRepayable - paid);
                    const pct =
                      f.totalRepayable > 0
                        ? Math.min(100, Math.round((paid / f.totalRepayable) * 100))
                        : 0;
                    return (
                      <div key={f.id} className="rounded-2xl border border-[#DEE6E2] bg-white p-5">
                        <p className="text-xs font-medium text-[#52645D]">
                          {f.type === 'qarz'
                            ? 'কর্জে হাসানা (সুদমুক্ত)'
                            : `বিনিয়োগ · ${toBnDigits(f.profitRatePercent)}% মুনাফা`}{' '}
                          <span aria-hidden="true">·</span>{' '}
                          {f.status === 'completed' ? 'পরিশোধিত' : 'চলমান'}
                        </p>
                        <h2 className="mt-1 text-base font-bold">{f.purpose}</h2>
                        <div className="mt-3 grid grid-cols-3 gap-3 text-xs">
                          <div>
                            <p className="text-[#52645D]">মূল টাকা</p>
                            <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums">
                              {formatBDT(f.principalAmount)}
                            </p>
                          </div>
                          <div>
                            <p className="text-[#52645D]">পরিশোধিত</p>
                            <p className="mt-0.5 font-mono text-sm font-semibold text-[#0F5C46] tabular-nums">
                              {formatBDT(paid)}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-[#52645D]">বাকি</p>
                            <p className="mt-0.5 font-mono text-sm font-semibold text-[#A14F0B] tabular-nums">
                              {formatBDT(remaining)}
                            </p>
                          </div>
                        </div>
                        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#E9EFEC]">
                          <div
                            className="h-full rounded-full bg-[#0F5C46]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <p className="mt-1.5 text-[11px] text-[#52645D] tabular-nums">
                          অগ্রগতি: {toBnDigits(pct)}% · কিস্তি: {toBnDigits(f.installmentCount)} ×{' '}
                          {formatBDT(f.installmentAmount)}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}

              {myInstallmentsSorted.length > 0 && (
                <section className="overflow-hidden rounded-2xl border border-[#DEE6E2] bg-white">
                  <h2 className="border-b border-[#E9EFEC] px-5 py-3.5 text-sm font-semibold">
                    আমার কিস্তি পরিশোধের ইতিহাস
                  </h2>
                  <div className="divide-y divide-[#E9EFEC]">
                    {myInstallmentsSorted.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setReceiptItem({ kind: 'installment', data: p })}
                        className="flex w-full items-start justify-between gap-3 px-4 py-3.5 text-left hover:bg-[#F5F9F7] sm:px-5"
                      >
                        <div>
                          <p className="text-sm font-semibold">
                            কিস্তি #{toBnDigits(p.installmentNo)} ({p.receiptNo})
                          </p>
                          <p className="mt-0.5 text-xs text-[#52645D]">
                            {formatDateBn(p.date)} · {getPaymentMethodLabel(p.method)}
                          </p>
                        </div>
                        <span className="font-mono text-sm font-semibold text-[#0F5C46] tabular-nums">
                          {formatBDT(p.totalAmount)}
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}

          {tab === 'notices' && (
            <div className="space-y-5">
              {sortedAlerts.length > 0 && (
                <section className="space-y-3">
                  <div>
                    <h1 className="text-xl font-bold sm:text-2xl">আমার ব্যক্তিগত নোটিশ ও রশিদ</h1>
                    <p className="mt-0.5 text-sm text-[#52645D]">
                      শুধু আপনার নিজস্ব জমা, কর্তন ও বকেয়া সংক্রান্ত বিজ্ঞপ্তি
                    </p>
                  </div>
                  {sortedAlerts.map((a) => {
                    const isDeduction = a.kind === 'payment_deduction';
                    const isReceipt = a.kind === 'payment_receipt';
                    const tone = a.read
                      ? 'border-[#DEE6E2] bg-white text-[#3D4F49]'
                      : isDeduction
                        ? 'border-[#E5C1C1] bg-[#FAEEEE] text-[#9F2B2B]'
                        : isReceipt
                          ? 'border-[#C6DFD5] bg-[#E9F3EF] text-[#0F5C46]'
                          : 'border-[#EBD2AE] bg-[#FCF4E8] text-[#7A3B06]';
                    const badgeLabel = isDeduction
                      ? 'কর্তন / বাতিল'
                      : isReceipt
                        ? 'জমার রশিদ'
                        : 'বকেয়া নোটিশ';
                    return (
                      <article key={a.id} className={`rounded-2xl border p-4 ${tone}`}>
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-[11px] font-semibold">
                              {badgeLabel} · {formatDateBn(a.date)}
                              {!a.read ? ' · নতুন' : ''}
                            </p>
                            <h2 className="mt-0.5 text-sm font-bold">{a.title}</h2>
                          </div>
                          {!a.read && (
                            <button
                              type="button"
                              onClick={() => onMarkAlertRead(a.id)}
                              className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg bg-white/90 px-2.5 text-xs font-semibold text-[#11221C] hover:bg-white"
                            >
                              <Check className="h-3.5 w-3.5" />
                              <span>পড়েছি</span>
                            </button>
                          )}
                        </div>
                        <p className="mt-2 whitespace-pre-line text-xs leading-relaxed">
                          {a.message}
                        </p>
                      </article>
                    );
                  })}
                </section>
              )}

              <div>
                <h2 className="text-xl font-bold sm:text-2xl">মাসিক নোটিশ বোর্ড</h2>
                <p className="mt-0.5 text-sm text-[#52645D]">সকল সাধারণ ঘোষণা ও সভার বিজ্ঞপ্তি</p>
              </div>
              {sortedNotices.length === 0 ? (
                <div className="rounded-2xl border border-[#DEE6E2] bg-white p-10 text-center text-sm text-[#52645D]">
                  এখনো কোনো নোটিশ প্রকাশ করা হয়নি।
                </div>
              ) : (
                sortedNotices.map((n) => (
                  <article key={n.id} className="rounded-2xl border border-[#DEE6E2] bg-white p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs text-[#52645D]">
                          {n.pinned ? 'গুরুত্বপূর্ণ · ' : ''}
                          {formatMonthBn(n.month)} · {formatDateBn(n.date)}
                        </p>
                        <h2 className="mt-1 text-lg font-bold">{n.title}</h2>
                      </div>
                      {n.pinned && <Pin className="h-4 w-4 shrink-0 text-[#0F5C46]" />}
                    </div>
                    <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-[#30423C]">
                      {n.body}
                    </p>
                    <div className="mt-4 flex items-center justify-between border-t border-[#E9EFEC] pt-3">
                      <span className="text-xs text-[#52645D]">প্রকাশক: {n.author}</span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyText(
                            n.id,
                            `${society.name}\n${n.title}\n\n${n.body}\n\nপ্রকাশক: ${n.author}`
                          )
                        }
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#DEE6E2] px-3 text-xs font-semibold hover:bg-[#EEF3F1]"
                      >
                        {copiedKey === n.id ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-[#0F5C46]" />
                            <span>কপি হয়েছে</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>কপি করুন</span>
                          </>
                        )}
                      </button>
                    </div>
                  </article>
                ))
              )}
            </div>
          )}

          {tab === 'contact' && (
            <div className="space-y-5">
              <div>
                <h1 className="text-xl font-bold sm:text-2xl">যোগাযোগ ও সেটিংস</h1>
                <p className="mt-0.5 text-sm text-[#52645D]">অফিস ঠিকানা ও কার্যনির্বাহী কমিটি</p>
              </div>

              <section className="overflow-hidden rounded-2xl border border-[#DEE6E2] bg-white">
                {!bannerFailed && (
                  <div className="bg-[#063A2B]">
                    <div className="relative aspect-[16/9] max-h-60 w-full overflow-hidden">
                      <img
                        src="/src/assets/images/quran_logo_banner_1798707102626.jpg"
                        alt="ইত্তেহাদুল ওলামা ফাউন্ডেশন — পবিত্র কুরআন লোগো"
                        referrerPolicy="no-referrer"
                        onError={() => setBannerFailed(true)}
                        className="h-full w-full object-contain object-center"
                      />
                    </div>
                    <div className="border-t border-white/10 bg-[#084433] px-5 py-3.5 text-white">
                      <h2 className="text-lg font-bold">{society.name}</h2>
                    </div>
                  </div>
                )}

                <div className="divide-y divide-[#E9EFEC] p-5 text-sm">
                  <div className="flex items-start gap-3 pb-3.5">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#0F5C46]" />
                    <div>
                      <p className="text-xs text-[#52645D]">কার্যালয়ের ঠিকানা</p>
                      <p className="mt-0.5 font-medium">{society.address || 'যোগ করা হয়নি'}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 py-3.5">
                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#0F5C46]" />
                    <div>
                      <p className="text-xs text-[#52645D]">অফিস সময়</p>
                      <p className="mt-0.5 font-medium">{society.officeHours || 'যোগ করা হয়নি'}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 py-3.5">
                    <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#0F5C46]" />
                    <div>
                      <p className="text-xs text-[#52645D]">হেল্পলাইন</p>
                      <p className="mt-0.5 font-mono font-semibold text-[#0F5C46]">
                        {society.helplinePhone || 'যোগ করা হয়নি'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 py-3.5">
                    <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#0F5C46]" />
                    <div>
                      <p className="text-xs text-[#52645D]">ইমেইল</p>
                      <p className="mt-0.5 font-medium">{society.email || 'যোগ করা হয়নি'}</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3 pt-3.5">
                    <div>
                      <p className="text-xs text-[#52645D]">বিকাশ নম্বর</p>
                      <p className="mt-0.5 font-mono font-semibold">{society.bkashNumber || '—'}</p>
                    </div>
                    <div>
                      <p className="text-xs text-[#52645D]">নগদ নম্বর</p>
                      <p className="mt-0.5 font-mono font-semibold">{society.nagadNumber || '—'}</p>
                    </div>
                  </div>
                </div>
              </section>

              <section className="space-y-3 rounded-2xl border border-[#DEE6E2] bg-white p-5">
                <h2 className="text-base font-semibold">কার্যনির্বাহী কমিটি</h2>
                <div className="divide-y divide-[#E9EFEC]">
                  {society.committee.filter((p) => p.name.trim() || p.phone.trim()).length === 0 ? (
                    <p className="py-2 text-sm text-[#52645D]">কমিটির তথ্য এখনো যোগ করা হয়নি।</p>
                  ) : (
                    society.committee
                      .filter((p) => p.name.trim() || p.phone.trim())
                      .map((person, idx) => (
                        <div key={idx} className="flex items-center justify-between gap-3 py-3">
                          <div>
                            <p className="text-sm font-semibold">{person.name || '—'}</p>
                            <p className="text-xs text-[#52645D]">{person.role}</p>
                          </div>
                          {person.phone && (
                            <a
                              href={`tel:${person.phone}`}
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#E9F3EF] px-3 font-mono text-xs font-semibold text-[#0F5C46]"
                            >
                              <Phone className="h-3.5 w-3.5" />
                              <span>{person.phone}</span>
                            </a>
                          )}
                        </div>
                      ))
                  )}
                </div>
              </section>

              <RecoveryCodeRedeemCard onRedeem={onRedeemRecoveryCode} />

              <section className="space-y-3 rounded-2xl border border-[#DEE6E2] bg-white p-5">
                <p className="text-xs text-[#52645D]">
                  {user.name} · সদস্য (ব্যক্তিগত হিসাব)
                </p>
                <PWAInstallButton />
                <button
                  type="button"
                  onClick={onLogout}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#E5C1C1] bg-[#FAEEEE] text-sm font-semibold text-[#9F2B2B]"
                >
                  <LogOut className="h-4 w-4" />
                  <span>লগআউট করুন</span>
                </button>
              </section>
            </div>
          )}
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav
        aria-label="সদস্য নেভিগেশন"
        className="pb-safe fixed right-0 bottom-0 left-0 z-40 grid h-[60px] grid-cols-5 items-center border-t border-[#DEE6E2] bg-white/95 backdrop-blur-md lg:hidden"
      >
        {(
          [
            { id: 'home', label: 'হোম', icon: Home },
            { id: 'profile', label: 'তথ্য', icon: User },
            { id: 'contributions', label: 'চাঁদা', icon: Wallet },
            { id: 'loans', label: 'কিস্তি', icon: HandCoins },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => navigate(id)}
              className={`flex h-full flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                active ? 'font-semibold text-[#0F5C46]' : 'text-[#52645D]'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          className={`relative flex h-full flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            tab === 'notices' || tab === 'contact' || moreOpen
              ? 'font-semibold text-[#0F5C46]'
              : 'text-[#52645D]'
          }`}
        >
          <Menu className="h-5 w-5" />
          <span>আরও</span>
          {unreadAlerts.length > 0 && (
            <span
              aria-label="নতুন নোটিশ"
              className="absolute top-2 right-4 h-2 w-2 rounded-full bg-[#A14F0B]"
            />
          )}
        </button>
      </nav>

      {/* Mobile More Sheet */}
      <BottomSheet
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        title="আরও মেনু"
        subtitle={`${user.name} · সদস্য`}
      >
        <div className="divide-y divide-[#E9EFEC]">
          {MEMBER_NAV.filter((i) => i.id === 'notices' || i.id === 'contact').map(
            ({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => navigate(id)}
                className="flex min-h-[52px] w-full items-center gap-3 px-2 text-left text-[15px] font-medium"
              >
                <Icon className="h-5 w-5 text-[#0F5C46]" />
                <span>{label}</span>
              </button>
            )
          )}
          <div className="pt-4">
            <button
              type="button"
              onClick={onLogout}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[#E5C1C1] bg-[#FAEEEE] text-sm font-semibold text-[#9F2B2B]"
            >
              <LogOut className="h-4 w-4" />
              <span>লগআউট করুন</span>
            </button>
          </div>
        </div>
      </BottomSheet>

      {/* Application Submit / Re-apply Sheet */}
      <BottomSheet
        open={appFormOpen}
        onClose={() => setAppFormOpen(false)}
        title="সদস্য আবেদন ফর্ম"
        subtitle="সঠিক তথ্য দিয়ে আবেদন জমা দিন — অ্যাডমিন যাচাই করে যুক্ত করবেন"
      >
        <form onSubmit={handleApplicationSubmit} className="space-y-3.5">
          {formError && (
            <div className="rounded-xl border border-[#E5C1C1] bg-[#FAEEEE] px-3.5 py-2.5 text-sm text-[#9F2B2B]">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium">পূর্ণ নাম *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#D4DFDA] px-3.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">পিতা / স্বামীর নাম</label>
              <input
                type="text"
                value={fatherOrHusband}
                onChange={(e) => setFatherOrHusband(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#D4DFDA] px-3.5 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">ঠিকানা *</label>
            <textarea
              rows={2}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full rounded-xl border border-[#D4DFDA] px-3.5 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium">এনআইডি (NID) *</label>
              <input
                type="text"
                inputMode="numeric"
                value={nid}
                onChange={(e) => setNid(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#D4DFDA] px-3.5 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">মোবাইল নম্বর *</label>
              <input
                type="tel"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#D4DFDA] px-3.5 font-mono text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium">নমিনীর নাম *</label>
              <input
                type="text"
                value={nomineeName}
                onChange={(e) => setNomineeName(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#D4DFDA] px-3.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">সম্পর্ক</label>
              <input
                type="text"
                value={nomineeRelation}
                onChange={(e) => setNomineeRelation(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#D4DFDA] px-3.5 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">নমিনীর ঠিকানা *</label>
            <input
              type="text"
              value={nomineeAddress}
              onChange={(e) => setNomineeAddress(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#D4DFDA] px-3.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">মন্তব্য (ঐচ্ছিক)</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#D4DFDA] px-3.5 text-sm"
            />
          </div>
          <button
            type="submit"
            className="min-h-[48px] w-full rounded-xl bg-[#0F5C46] text-sm font-semibold text-white hover:bg-[#0B4736]"
          >
            আবেদন জমা দিন
          </button>
        </form>
      </BottomSheet>

      {/* Receipt Preview */}
      <BottomSheet
        open={Boolean(receiptItem)}
        onClose={() => setReceiptItem(null)}
        title="ব্যক্তিগত রশিদ"
        subtitle={receiptItem?.data.receiptNo}
      >
        {receiptItem && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#DEE6E2] bg-[#F8FBFA] p-4 text-sm">
              <p className="text-center text-base font-bold text-[#0F5C46]">{society.name}</p>
              <div className="mt-3 divide-y divide-[#E3ECE8]">
                <div className="flex justify-between py-2">
                  <span className="text-[#52645D]">রশিদ নং</span>
                  <span className="font-mono font-medium">{receiptItem.data.receiptNo}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-[#52645D]">তারিখ</span>
                  <span>{formatDateBn(receiptItem.data.date)}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-[#52645D]">মাধ্যম</span>
                  <span>{getPaymentMethodLabel(receiptItem.data.method)}</span>
                </div>
                <div className="flex justify-between py-2 text-base font-bold">
                  <span>পরিমাণ</span>
                  <span className="font-mono text-[#0F5C46] tabular-nums">
                    {formatBDT(
                      receiptItem.kind === 'contribution'
                        ? receiptItem.data.amount
                        : receiptItem.data.totalAmount
                    )}
                  </span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                handleCopyText(
                  receiptItem.data.id,
                  `${society.name}\nরশিদ নং: ${receiptItem.data.receiptNo}\nতারিখ: ${formatDateBn(receiptItem.data.date)}\nপরিমাণ: ${formatBDT(
                    receiptItem.kind === 'contribution'
                      ? receiptItem.data.amount
                      : receiptItem.data.totalAmount
                  )}`
                )
              }
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F5C46] text-sm font-semibold text-white"
            >
              {copiedKey === receiptItem.data.id ? (
                <>
                  <Check className="h-4 w-4" />
                  <span>কপি হয়েছে</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  <span>রশিদ কপি করুন</span>
                </>
              )}
            </button>
          </div>
        )}
      </BottomSheet>

      <OfflineIndicator />
    </div>
  );
}
