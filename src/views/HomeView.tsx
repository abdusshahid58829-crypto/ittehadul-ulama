import {
  ArrowRight,
  Bell,
  BookOpen,
  HandCoins,
  PhoneCall,
  ReceiptText,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import type { AppData, RouteId } from '../types';
import { formatBDT, formatDateBn, formatMonthBn, getCurrentMonthISO, toBnDigits } from '../lib/format';

interface HomeViewProps {
  data: AppData;
  currentUserName: string;
  canWrite: boolean;
  pendingApplicationsCount: number;
  onNavigate: (route: RouteId) => void;
  onQuickAddMember: () => void;
  onReviewApplications: () => void;
}

export function HomeView({
  data,
  currentUserName,
  canWrite,
  pendingApplicationsCount,
  onNavigate,
  onQuickAddMember,
  onReviewApplications,
}: HomeViewProps) {
  const currentMonth = getCurrentMonthISO();

  const totalIncome = data.ledger
    .filter((e) => e.type === 'income')
    .reduce((sum, e) => sum + e.amount, 0);
  const totalExpense = data.ledger
    .filter((e) => e.type === 'expense')
    .reduce((sum, e) => sum + e.amount, 0);
  const cashBalance = totalIncome - totalExpense;

  const activeMembers = data.members.filter((m) => m.status === 'active');
  const monthDues = data.contributions
    .filter((c) => c.kind === 'monthly_due' && c.month === currentMonth)
    .reduce((sum, c) => sum + c.amount, 0);
  const monthDonations = data.contributions
    .filter((c) => c.kind === 'donation' && c.month === currentMonth)
    .reduce((sum, c) => sum + c.amount, 0);

  const activeQarzOutstanding = data.facilities
    .filter((f) => f.type === 'qarz' && f.status === 'active')
    .reduce((sum, f) => sum + Math.max(0, f.principalAmount - f.paidPrincipal), 0);

  const activeInvOutstanding = data.facilities
    .filter((f) => f.type === 'investment' && f.status === 'active')
    .reduce((sum, f) => sum + Math.max(0, f.totalRepayable - (f.paidPrincipal + f.paidProfit)), 0);

  const totalProfitCollected = data.facilities.reduce((sum, f) => sum + f.paidProfit, 0);

  const latestNotice = [...data.notices].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.date.localeCompare(a.date);
  })[0];

  const recentLedger = [...data.ledger]
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
    .slice(0, 5);

  const shortcuts: { id: RouteId; label: string; desc: string; icon: typeof Users }[] = [
    { id: 'members', label: 'সদস্য তালিকা', desc: 'নিবন্ধন ও তথ্য', icon: Users },
    { id: 'contributions', label: 'চাঁদা ও অনুদান', desc: 'মাসিক আদায়', icon: Wallet },
    { id: 'investments', label: 'কর্জে হাসানা', desc: 'বিনিয়োগ ও মুনাফা', icon: HandCoins },
    { id: 'installments', label: 'কিস্তি আদায়', desc: 'পরিশোধ ও বাকি', icon: ReceiptText },
    { id: 'ledger', label: 'আয়-ব্যয়', desc: 'ক্যাশবুক হিসাব', icon: BookOpen },
    { id: 'notices', label: 'মাসিক নোটিশ', desc: 'সভার ঘোষণা', icon: Bell },
    { id: 'contact', label: 'যোগাযোগ', desc: 'কমিটি ও ব্যাকআপ', icon: PhoneCall },
  ];

  return (
    <div className="space-y-6">
      {/* Primary Focal Anchor: Fund Balance Summary */}
      <section className="overflow-hidden rounded-2xl bg-[#0F5C46] p-6 text-white sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm text-white/80">আসসালামু আলাইকুম, {currentUserName}</p>
            <p className="mt-3 text-xs font-medium text-white/75">বর্তমান মোট তহবিল (নগদ স্থিতি)</p>
            <p className="mt-1 font-mono text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl">
              {formatBDT(cashBalance)}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/85">
              <span className="tabular-nums">মোট আয়: {formatBDT(totalIncome)}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">মোট ব্যয়: {formatBDT(totalExpense)}</span>
            </div>
          </div>

          {canWrite && (
            <div className="flex shrink-0 items-center gap-2.5">
              <button
                type="button"
                onClick={onQuickAddMember}
                className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-[#0F5C46] transition-colors hover:bg-[#E9F3EF]"
              >
                <UserPlus className="h-4 w-4 shrink-0" />
                <span>নতুন সদস্য</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('contributions')}
                className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/30 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/10"
              >
                <span>চাঁদা নিন</span>
              </button>
            </div>
          )}
        </div>
      </section>

      {canWrite && pendingApplicationsCount > 0 && (
        <button
          type="button"
          onClick={onReviewApplications}
          className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[#E6DFC5] bg-[#FCF9EE] px-5 py-4 text-left transition-colors hover:bg-[#F7F1DA]"
        >
          <div>
            <p className="text-sm font-bold text-[#6B5416]">
              {toBnDigits(pendingApplicationsCount)} টি নতুন সদস্য আবেদন অনুমোদনের অপেক্ষায়
            </p>
            <p className="mt-0.5 text-xs text-[#7D6320]">
              তথ্য যাচাই করে সদস্য তালিকায় যুক্ত করতে ট্যাপ করুন
            </p>
          </div>
          <ArrowRight className="h-5 w-5 shrink-0 text-[#6B5416]" />
        </button>
      )}

      {/* 4-column Key Metrics Row */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate('members')}
          className="rounded-2xl border border-[#DEE6E2] bg-white p-4 text-left transition-colors hover:border-[#0F5C46]/40 sm:p-5"
        >
          <p className="text-xs font-medium text-[#52645D]">সক্রিয় সদস্য</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#11221C] tabular-nums">
            {toBnDigits(activeMembers.length)} জন
          </p>
          <p className="mt-1 text-xs text-[#52645D]">মোট নিবন্ধিত {toBnDigits(data.members.length)} জন</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('contributions')}
          className="rounded-2xl border border-[#DEE6E2] bg-white p-4 text-left transition-colors hover:border-[#0F5C46]/40 sm:p-5"
        >
          <p className="text-xs font-medium text-[#52645D]">চলতি মাসের চাঁদা</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#11221C] tabular-nums">
            {formatBDT(monthDues)}
          </p>
          <p className="mt-1 text-xs text-[#52645D] tabular-nums">অনুদান: {formatBDT(monthDonations)}</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('investments')}
          className="rounded-2xl border border-[#DEE6E2] bg-white p-4 text-left transition-colors hover:border-[#0F5C46]/40 sm:p-5"
        >
          <p className="text-xs font-medium text-[#52645D]">বকেয়া কর্জে হাসানা</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#11221C] tabular-nums">
            {formatBDT(activeQarzOutstanding)}
          </p>
          <p className="mt-1 text-xs text-[#52645D]">সুদমুক্ত কল্যাণ ঋণ</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('installments')}
          className="rounded-2xl border border-[#DEE6E2] bg-white p-4 text-left transition-colors hover:border-[#0F5C46]/40 sm:p-5"
        >
          <p className="text-xs font-medium text-[#52645D]">বিনিয়োগ স্থিতি</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#11221C] tabular-nums">
            {formatBDT(activeInvOutstanding)}
          </p>
          <p className="mt-1 text-xs text-[#0F5C46] tabular-nums">আদায়কৃত মুনাফা: {formatBDT(totalProfitCollected)}</p>
        </button>
      </section>

      {/* Main 2-column split on desktop */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Quick navigation modules + Notice */}
        <div className="space-y-6 lg:col-span-7">
          <section className="rounded-2xl border border-[#DEE6E2] bg-white p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#11221C]">সকল সেবা</h2>
              <span className="text-xs text-[#52645D]">{formatMonthBn(currentMonth)}</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {shortcuts.map(({ id, label, desc, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onNavigate(id)}
                  className="flex min-h-[76px] flex-col items-start justify-between rounded-xl border border-[#E6ECE9] bg-[#F9FBFA] p-3.5 text-left transition-colors hover:border-[#0F5C46]/40 hover:bg-[#E9F3EF]"
                >
                  <Icon className="h-5 w-5 text-[#0F5C46]" />
                  <div className="mt-2.5">
                    <p className="text-sm font-semibold text-[#11221C]">{label}</p>
                    <p className="text-[11px] text-[#52645D]">{desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </section>

          {latestNotice && (
            <section className="rounded-2xl border border-[#DEE6E2] bg-white p-5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-medium text-[#52645D]">
                  মাসিক নোটিশ <span aria-hidden="true">·</span> {formatDateBn(latestNotice.date)}
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('notices')}
                  className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-[#0F5C46] hover:underline"
                >
                  <span>সব দেখুন</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <h3 className="mt-2 text-base font-semibold text-[#11221C]">{latestNotice.title}</h3>
              <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#3D4F49]">
                {latestNotice.body}
              </p>
              <p className="mt-3 text-xs text-[#52645D]">প্রকাশক: {latestNotice.author}</p>
            </section>
          )}
        </div>

        {/* Right: Recent Ledger entries */}
        <section className="rounded-2xl border border-[#DEE6E2] bg-white p-5 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-[#11221C]">সাম্প্রতিক আয়-ব্যয়</h2>
            <button
              type="button"
              onClick={() => onNavigate('ledger')}
              className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-[#0F5C46] hover:underline"
            >
              <span>সম্পূর্ণ হিসাব</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {recentLedger.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#52645D]">এখনো কোনো লেনদেন নেই।</p>
          ) : (
            <div className="divide-y divide-[#E9EFEC]">
              {recentLedger.map((entry) => (
                <div key={entry.id} className="flex items-start justify-between gap-3 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#11221C]">{entry.title}</p>
                    <p className="mt-0.5 text-xs text-[#52645D]">
                      {entry.category} <span aria-hidden="true">·</span> {formatDateBn(entry.date)}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p
                      className={`font-mono text-sm font-semibold tabular-nums ${
                        entry.type === 'income' ? 'text-[#0F5C46]' : 'text-[#9F2B2B]'
                      }`}
                    >
                      {entry.type === 'income' ? '+' : '−'} {formatBDT(entry.amount)}
                    </p>
                    <p className="text-[11px] text-[#52645D]">
                      {entry.type === 'income' ? 'আয়' : 'ব্যয়'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
