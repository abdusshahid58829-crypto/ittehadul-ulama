import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BookOpen,
  HandCoins,
  Home,
  LogOut,
  Menu,
  PhoneCall,
  ReceiptText,
  Users,
  Wallet,
} from 'lucide-react';
import type {
  AppData,
  Contribution,
  InstallmentPayment,
  LedgerEntry,
  Member,
  NoticeItem,
  QarzInvestment,
  RouteId,
  SocietyProfile,
  UserAccount,
} from './types';
import {
  clearAllAppData,
  loadAppData,
  loadSessionUserId,
  resetToSampleData,
  saveAppData,
  saveSessionUserId,
} from './lib/storage';
import { generateId } from './lib/format';
import { AppLogo } from './components/AppLogo';
import { AuthScreen } from './components/AuthScreen';
import { BottomSheet } from './components/BottomSheet';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallBanner';
import { HomeView } from './views/HomeView';
import { MembersView } from './views/MembersView';
import { ContributionsView } from './views/ContributionsView';
import { InvestmentsView } from './views/InvestmentsView';
import { InstallmentsView } from './views/InstallmentsView';
import { LedgerView } from './views/LedgerView';
import { NoticesView } from './views/NoticesView';
import { ContactView } from './views/ContactView';

const NAV_ITEMS: { id: RouteId; label: string; shortLabel: string; icon: typeof Home }[] = [
  { id: 'home', label: 'ড্যাশবোর্ড', shortLabel: 'হোম', icon: Home },
  { id: 'members', label: 'সদস্য নিবন্ধন ও তালিকা', shortLabel: 'সদস্য', icon: Users },
  { id: 'contributions', label: 'মাসিক চাঁদা ও অনুদান', shortLabel: 'চাঁদা', icon: Wallet },
  { id: 'investments', label: 'কর্জে হাসানা ও বিনিয়োগ', shortLabel: 'বিনিয়োগ', icon: HandCoins },
  { id: 'installments', label: 'কিস্তি আদায় ও পরিশোধ', shortLabel: 'কিস্তি', icon: ReceiptText },
  { id: 'ledger', label: 'আয়-ব্যয়ের হিসাব', shortLabel: 'আয়-ব্যয়', icon: BookOpen },
  { id: 'notices', label: 'মাসিক নোটিশ', shortLabel: 'নোটিশ', icon: Bell },
  { id: 'contact', label: 'যোগাযোগ ও সেটিংস', shortLabel: 'যোগাযোগ', icon: PhoneCall },
];

const DEMO_USER_ID = '__demo_guest__';

export default function App() {
  const [data, setData] = useState<AppData>(() => loadAppData());
  const [sessionUserId, setSessionUserId] = useState<string | null>(() => loadSessionUserId());
  const [route, setRoute] = useState<RouteId>('home');
  const [moreOpen, setMoreOpen] = useState(false);

  const [openMemberCreate, setOpenMemberCreate] = useState(false);
  const [preselectedFacilityId, setPreselectedFacilityId] = useState<string | null>(null);

  useEffect(() => {
    saveAppData(data);
  }, [data]);

  const currentUser = useMemo(() => {
    if (!sessionUserId) return null;
    if (sessionUserId === DEMO_USER_ID) {
      return { name: 'সমিতি পরিচালক (নমুনা)', role: 'admin' as const };
    }
    const found = data.users.find((u) => u.id === sessionUserId);
    if (!found) return null;
    return { name: found.name, role: found.role };
  }, [sessionUserId, data.users]);

  const navigate = useCallback((next: RouteId) => {
    setRoute(next);
    setMoreOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleAuthenticated = (user: UserAccount, isNewUser: boolean) => {
    if (isNewUser) {
      setData((prev) => ({ ...prev, users: [...prev.users, user] }));
    }
    setSessionUserId(user.id);
    saveSessionUserId(user.id);
    setRoute('home');
  };

  const handleDemoEnter = () => {
    setSessionUserId(DEMO_USER_ID);
    saveSessionUserId(DEMO_USER_ID);
    setRoute('home');
  };

  const handleLogout = () => {
    setSessionUserId(null);
    saveSessionUserId(null);
    setMoreOpen(false);
  };

  // --- Member CRUD ---
  const handleSaveMember = (member: Member, isNew: boolean) => {
    setData((prev) => ({
      ...prev,
      members: isNew
        ? [member, ...prev.members]
        : prev.members.map((m) => (m.id === member.id ? member : m)),
    }));
  };

  const handleDeleteMember = (memberId: string) => {
    setData((prev) => ({
      ...prev,
      members: prev.members.filter((m) => m.id !== memberId),
    }));
  };

  // --- Contributions + Ledger sync ---
  const handleAddContribution = (entry: Contribution) => {
    const ledgerRow: LedgerEntry = {
      id: generateId('led'),
      type: 'income',
      category: entry.kind === 'monthly_due' ? 'মাসিক চাঁদা' : 'অনুদান',
      title: `${entry.kind === 'monthly_due' ? 'মাসিক চাঁদা আদায়' : 'অনুদান'} — ${entry.memberName}`,
      amount: entry.amount,
      date: entry.date,
      referenceId: entry.id,
      note: entry.note,
    };
    setData((prev) => ({
      ...prev,
      contributions: [entry, ...prev.contributions],
      ledger: [ledgerRow, ...prev.ledger],
    }));
  };

  const handleDeleteContribution = (id: string) => {
    setData((prev) => ({
      ...prev,
      contributions: prev.contributions.filter((c) => c.id !== id),
      ledger: prev.ledger.filter((l) => l.referenceId !== id),
    }));
  };

  // --- Qarz-e-Hasana & Investment + Ledger sync ---
  const handleAddFacility = (facility: QarzInvestment) => {
    const ledgerRow: LedgerEntry = {
      id: generateId('led'),
      type: 'expense',
      category: facility.type === 'qarz' ? 'কর্জে হাসানা বিতরণ' : 'বিনিয়োগ বিতরণ',
      title: `${facility.type === 'qarz' ? 'কর্জে হাসানা প্রদান' : 'বিনিয়োগ প্রদান'} — ${facility.recipientName}`,
      amount: facility.principalAmount,
      date: facility.startDate,
      referenceId: facility.id,
      note: facility.purpose,
    };
    setData((prev) => ({
      ...prev,
      facilities: [facility, ...prev.facilities],
      ledger: [ledgerRow, ...prev.ledger],
    }));
  };

  const handleDeleteFacility = (id: string) => {
    setData((prev) => {
      const linkedInsIds = new Set(
        prev.installments.filter((i) => i.facilityId === id).map((i) => i.id)
      );
      return {
        ...prev,
        facilities: prev.facilities.filter((f) => f.id !== id),
        installments: prev.installments.filter((i) => i.facilityId !== id),
        ledger: prev.ledger.filter((l) => l.referenceId !== id && !linkedInsIds.has(l.referenceId ?? '')),
      };
    });
  };

  // --- Installments + Facility progress + Ledger sync ---
  const handleRecordInstallment = (payment: InstallmentPayment) => {
    const ledgerRow: LedgerEntry = {
      id: generateId('led'),
      type: 'income',
      category: payment.profitPart > 0 ? 'বিনিয়োগ মুনাফা' : 'কিস্তি আদায়',
      title: `${payment.facilityType === 'qarz' ? 'কিস্তি আদায়' : 'কিস্তি ও মুনাফা আদায়'} — ${payment.recipientName}`,
      amount: payment.totalAmount,
      date: payment.date,
      referenceId: payment.id,
      note: payment.note,
    };
    setData((prev) => ({
      ...prev,
      installments: [payment, ...prev.installments],
      facilities: prev.facilities.map((f) => {
        if (f.id !== payment.facilityId) return f;
        const paidPrincipal = f.paidPrincipal + payment.principalPart;
        const paidProfit = f.paidProfit + payment.profitPart;
        const completed = paidPrincipal + paidProfit >= f.totalRepayable;
        return {
          ...f,
          paidPrincipal,
          paidProfit,
          status: completed ? 'completed' : 'active',
        };
      }),
      ledger: [ledgerRow, ...prev.ledger],
    }));
  };

  const handleDeleteInstallment = (id: string) => {
    setData((prev) => {
      const target = prev.installments.find((i) => i.id === id);
      if (!target) return prev;
      return {
        ...prev,
        installments: prev.installments.filter((i) => i.id !== id),
        facilities: prev.facilities.map((f) => {
          if (f.id !== target.facilityId) return f;
          const paidPrincipal = Math.max(0, f.paidPrincipal - target.principalPart);
          const paidProfit = Math.max(0, f.paidProfit - target.profitPart);
          return {
            ...f,
            paidPrincipal,
            paidProfit,
            status: paidPrincipal + paidProfit >= f.totalRepayable ? 'completed' : 'active',
          };
        }),
        ledger: prev.ledger.filter((l) => l.referenceId !== id),
      };
    });
  };

  // --- Ledger manual entries ---
  const handleAddLedger = (entry: LedgerEntry) => {
    setData((prev) => ({ ...prev, ledger: [entry, ...prev.ledger] }));
  };

  const handleDeleteLedger = (id: string) => {
    setData((prev) => ({ ...prev, ledger: prev.ledger.filter((l) => l.id !== id) }));
  };

  // --- Notices ---
  const handleSaveNotice = (notice: NoticeItem, isNew: boolean) => {
    setData((prev) => ({
      ...prev,
      notices: isNew
        ? [notice, ...prev.notices]
        : prev.notices.map((n) => (n.id === notice.id ? notice : n)),
    }));
  };

  const handleDeleteNotice = (id: string) => {
    setData((prev) => ({ ...prev, notices: prev.notices.filter((n) => n.id !== id) }));
  };

  // --- Society Settings / Backup ---
  const handleUpdateSociety = (society: SocietyProfile) => {
    setData((prev) => ({ ...prev, society }));
  };

  const handleImportBackup = (imported: AppData) => {
    setData(imported);
  };

  const handleResetSample = () => {
    const fresh = resetToSampleData();
    setData((prev) => ({ ...fresh, users: prev.users }));
  };

  const handleClearAll = () => {
    setData((prev) => clearAllAppData(prev));
  };

  if (!currentUser) {
    return (
      <>
        <AuthScreen
          societyName={data.society.name}
          tagline={data.society.tagline}
          users={data.users}
          onAuthenticated={handleAuthenticated}
          onDemoEnter={handleDemoEnter}
        />
        <OfflineIndicator />
      </>
    );
  }

  const activeNavItem = NAV_ITEMS.find((i) => i.id === route) ?? NAV_ITEMS[0];
  const isMoreRoute = ['installments', 'ledger', 'notices', 'contact'].includes(route);

  return (
    <div className="min-h-dvh bg-[#F6F8F7] text-[#11221C]">
      {/* Desktop Left Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-[#DEE6E2] bg-white lg:flex">
        <div className="flex items-center gap-3 border-b border-[#E9EFEC] px-5 py-4">
          <AppLogo size={38} />
          <div className="min-w-0">
            <p className="truncate text-[15px] font-bold text-[#11221C]">{data.society.name}</p>
            <p className="truncate text-[11px] text-[#52645D]">{currentUser.name}</p>
          </div>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4" aria-label="প্রধান মেনু">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = route === id;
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
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-[#E9EFEC] p-3">
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={handleLogout}
            className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-medium text-[#9F2B2B] transition-colors hover:bg-[#FAEEEE]"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>লগআউট</span>
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="lg:pl-64">
        {/* Compact Mobile Sticky Top Bar (52px) */}
        <header className="sticky top-0 z-30 flex h-[52px] items-center justify-between gap-3 border-b border-[#DEE6E2] bg-white/95 px-4 backdrop-blur-md lg:hidden">
          <button
            type="button"
            onClick={() => navigate('home')}
            className="flex min-w-0 items-center gap-2.5 text-left"
          >
            <AppLogo size={32} className="rounded-lg" />
            <span className="truncate text-[15px] font-bold text-[#11221C]">
              {route === 'home' ? data.society.name : activeNavItem.label}
            </span>
          </button>
          <PWAInstallButton compact />
        </header>

        {/* Scrollable Workspace Content */}
        <main className="mx-auto w-full max-w-6xl px-4 py-5 pb-24 sm:px-6 lg:px-8 lg:py-8 lg:pb-10">
          {route === 'home' && (
            <HomeView
              data={data}
              currentUserName={currentUser.name}
              onNavigate={navigate}
              onQuickAddMember={() => {
                setOpenMemberCreate(true);
                navigate('members');
              }}
            />
          )}

          {route === 'members' && (
            <MembersView
              members={data.members}
              defaultMonthlyDue={data.society.defaultMonthlyDue}
              openCreateInitially={openMemberCreate}
              onConsumeInitialCreate={() => setOpenMemberCreate(false)}
              onSaveMember={handleSaveMember}
              onDeleteMember={handleDeleteMember}
            />
          )}

          {route === 'contributions' && (
            <ContributionsView
              societyName={data.society.name}
              members={data.members}
              contributions={data.contributions}
              onAddContribution={handleAddContribution}
              onDeleteContribution={handleDeleteContribution}
            />
          )}

          {route === 'investments' && (
            <InvestmentsView
              members={data.members}
              facilities={data.facilities}
              onAddFacility={handleAddFacility}
              onDeleteFacility={handleDeleteFacility}
              onJumpToInstallment={(facId) => {
                setPreselectedFacilityId(facId);
                navigate('installments');
              }}
            />
          )}

          {route === 'installments' && (
            <InstallmentsView
              societyName={data.society.name}
              facilities={data.facilities}
              installments={data.installments}
              preselectedFacilityId={preselectedFacilityId}
              onConsumePreselect={() => setPreselectedFacilityId(null)}
              onRecordInstallment={handleRecordInstallment}
              onDeleteInstallment={handleDeleteInstallment}
            />
          )}

          {route === 'ledger' && (
            <LedgerView
              ledger={data.ledger}
              onAddEntry={handleAddLedger}
              onDeleteEntry={handleDeleteLedger}
            />
          )}

          {route === 'notices' && (
            <NoticesView
              societyName={data.society.name}
              notices={data.notices}
              defaultAuthor={currentUser.name}
              onSaveNotice={handleSaveNotice}
              onDeleteNotice={handleDeleteNotice}
            />
          )}

          {route === 'contact' && (
            <ContactView
              data={data}
              currentUserName={currentUser.name}
              onUpdateSociety={handleUpdateSociety}
              onImportBackup={handleImportBackup}
              onResetSampleData={handleResetSample}
              onClearAllData={handleClearAll}
              onLogout={handleLogout}
            />
          )}
        </main>
      </div>

      {/* Android-style Mobile Bottom Navigation Bar (60px) */}
      <nav
        aria-label="মোবাইল নেভিগেশন"
        className="pb-safe fixed right-0 bottom-0 left-0 z-40 grid h-[60px] grid-cols-5 items-center border-t border-[#DEE6E2] bg-white/95 backdrop-blur-md lg:hidden"
      >
        {(
          [
            { id: 'home', label: 'হোম', icon: Home },
            { id: 'members', label: 'সদস্য', icon: Users },
            { id: 'contributions', label: 'চাঁদা', icon: Wallet },
            { id: 'investments', label: 'বিনিয়োগ', icon: HandCoins },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const active = route === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => navigate(id)}
              className={`flex h-full flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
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
          className={`flex h-full flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
            isMoreRoute || moreOpen ? 'font-semibold text-[#0F5C46]' : 'text-[#52645D]'
          }`}
        >
          <Menu className="h-5 w-5" />
          <span>আরও</span>
        </button>
      </nav>

      {/* Mobile "More" Drawer Sheet */}
      <BottomSheet
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        title="আরও সেবা ও মেনু"
        subtitle={currentUser.name}
      >
        <div className="divide-y divide-[#E9EFEC]">
          {NAV_ITEMS.filter((item) =>
            ['installments', 'ledger', 'notices', 'contact'].includes(item.id)
          ).map(({ id, label, icon: Icon }) => {
            const active = route === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => navigate(id)}
                className={`flex min-h-[54px] w-full items-center gap-3.5 px-2 text-left text-[15px] font-medium transition-colors ${
                  active ? 'text-[#0F5C46] font-semibold' : 'text-[#11221C]'
                }`}
              >
                <Icon className={`h-5 w-5 shrink-0 ${active ? 'text-[#0F5C46]' : 'text-[#52645D]'}`} />
                <span>{label}</span>
              </button>
            );
          })}

          <div className="pt-4">
            <button
              type="button"
              onClick={handleLogout}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[#E5C1C1] bg-[#FAEEEE] px-4 text-sm font-semibold text-[#9F2B2B]"
            >
              <LogOut className="h-4 w-4" />
              <span>লগআউট করুন</span>
            </button>
          </div>
        </div>
      </BottomSheet>

      <OfflineIndicator />
    </div>
  );
}
