import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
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
  MemberAlert,
  MemberApplication,
  NoticeItem,
  QarzInvestment,
  RecoveryCodeItem,
  RouteId,
  SocietyProfile,
  UserAccount,
  UserRole,
} from './types';
import {
  OWNER_EMAIL,
  OperationType,
  auth,
  db,
  handleFirestoreError,
  isQuotaExceededError,
} from './lib/firebase';
import {
  EMPTY_SOCIETY_PROFILE,
  addContributionAtomic,
  addFacilityAtomic,
  addLedgerEntry,
  approveApplicationAtomic,
  clearAllCloudData,
  createRecoveryCode,
  deleteContributionAtomic,
  deleteFacilityAtomic,
  deleteInstallmentAtomic,
  deleteLedgerEntry,
  deleteMember,
  deleteNotice,
  deleteRecoveryCode,
  deleteUserAccount,
  ensureUserProfile,
  importCloudDataset,
  mapApplicationDoc,
  mapContributionDoc,
  mapFacilityDoc,
  mapInstallmentDoc,
  mapLedgerDoc,
  mapMemberAlertDoc,
  mapMemberDoc,
  mapNoticeDoc,
  mapRecoveryCodeDoc,
  mapSettingsDoc,
  mapUserDoc,
  markMemberAlertRead,
  recordInstallmentAtomic,
  redeemRecoveryCode,
  rejectApplication,
  saveMember,
  saveNotice,
  saveSocietySettings,
  sendMemberAlertsBatch,
  submitApplication,
  updateUserRole,
} from './lib/firestoreStore';
import { resetToSampleData } from './lib/storage';
import { getPrivateMemberScope } from './lib/privacy';
import { canWriteRole, getRoleLabel, getShortRoleLabel, isSuperAdminRole } from './lib/roles';
import { AppLogo } from './components/AppLogo';
import { AuthScreen } from './components/AuthScreen';
import { BottomSheet } from './components/BottomSheet';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallBanner';
import { HomeView } from './views/HomeView';
import { MemberPortalView } from './views/MemberPortalView';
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

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [currentUid, setCurrentUid] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [cloudError, setCloudError] = useState<string | null>(null);

  const [users, setUsers] = useState<UserAccount[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [applications, setApplications] = useState<MemberApplication[]>([]);
  const [contributions, setContributions] = useState<Contribution[]>([]);
  const [facilities, setFacilities] = useState<QarzInvestment[]>([]);
  const [installments, setInstallments] = useState<InstallmentPayment[]>([]);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [memberAlerts, setMemberAlerts] = useState<MemberAlert[]>([]);
  const [recoveryCodes, setRecoveryCodes] = useState<RecoveryCodeItem[]>([]);
  const [society, setSociety] = useState<SocietyProfile>(EMPTY_SOCIETY_PROFILE);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [route, setRoute] = useState<RouteId>('home');
  const [moreOpen, setMoreOpen] = useState(false);
  const [openMemberCreate, setOpenMemberCreate] = useState(false);
  const [openMemberApps, setOpenMemberApps] = useState(false);
  const [preselectedFacilityId, setPreselectedFacilityId] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  }, []);

  const reportError = useCallback((err: unknown) => {
    if (isQuotaExceededError(err)) {
      setCloudError('আজকের ফ্রি ডেটাবেস সীমা পূর্ণ হয়েছে। আগামীকাল পুনরায় চালু হবে।');
    } else {
      setCloudError('ক্লাউড ডেটাবেসে সংরক্ষণে সমস্যা হয়েছে। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।');
    }
    setTimeout(() => setCloudError(null), 5000);
  }, []);

  const runAction = useCallback(
    async (task: () => Promise<void>) => {
      try {
        await task();
      } catch (err) {
        reportError(err);
      }
    },
    [reportError]
  );

  // 1. Auth readiness gate & automatic user profile bootstrap
  useEffect(() => {
    let active = true;
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!active) return;
      if (!fbUser) {
        setCurrentUid(null);
        setCurrentUser(null);
        setUsers([]);
        setMembers([]);
        setApplications([]);
        setContributions([]);
        setFacilities([]);
        setInstallments([]);
        setLedger([]);
        setNotices([]);
        setMemberAlerts([]);
        setRecoveryCodes([]);
        setAuthReady(true);
        return;
      }
      setCurrentUid(fbUser.uid);
      try {
        const profile = await ensureUserProfile(fbUser);
        if (active) {
          setCurrentUser(profile);
        }
      } catch (err) {
        if (active) reportError(err);
      } finally {
        if (active) setAuthReady(true);
      }
    });
    return () => {
      active = false;
      unsub();
    };
  }, [reportError]);

  // 2. Keep currentUser profile live-synced (single doc read)
  useEffect(() => {
    if (!authReady || !currentUid) return;
    const unsub = onSnapshot(
      doc(db, 'users', currentUid),
      (snap) => {
        if (snap.exists()) {
          setCurrentUser(mapUserDoc(snap.id, snap.data()));
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, `users/${currentUid}`)
    );
    return unsub;
  }, [authReady, currentUid]);

  const role = currentUser?.role ?? 'member';
  const canWrite = currentUser ? canWriteRole(role) : false;
  const isSuperAdmin = currentUser ? isSuperAdminRole(role) : false;

  // 3. Public settings & notices (readable by all verified users)
  useEffect(() => {
    if (!authReady || !currentUid) return;
    const unsubSettings = onSnapshot(
      doc(db, 'settings', 'public'),
      (snap) => {
        if (snap.exists()) {
          setSociety(mapSettingsDoc(snap.data()));
        } else {
          setSociety(EMPTY_SOCIETY_PROFILE);
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, 'settings/public')
    );

    const unsubNotices = onSnapshot(
      query(collection(db, 'notices'), limit(100)),
      (snap) => setNotices(snap.docs.map((d) => mapNoticeDoc(d.id, d.data()))),
      (error) => handleFirestoreError(error, OperationType.LIST, 'notices')
    );

    return () => {
      unsubSettings();
      unsubNotices();
    };
  }, [authReady, currentUid]);

  // 4. Role-strict live listeners (Admin gets full collections; Member gets strictly own docs)
  useEffect(() => {
    if (!authReady || !currentUid || !currentUser) return;

    const unsubs: (() => void)[] = [];

    if (canWrite) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'users'), limit(500)),
          (snap) => setUsers(snap.docs.map((d) => mapUserDoc(d.id, d.data()))),
          (error) => handleFirestoreError(error, OperationType.LIST, 'users')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'members'), limit(500)),
          (snap) => setMembers(snap.docs.map((d) => mapMemberDoc(d.id, d.data()))),
          (error) => handleFirestoreError(error, OperationType.LIST, 'members')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'applications'), limit(300)),
          (snap) => setApplications(snap.docs.map((d) => mapApplicationDoc(d.id, d.data()))),
          (error) => handleFirestoreError(error, OperationType.LIST, 'applications')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'contributions'), limit(500)),
          (snap) => setContributions(snap.docs.map((d) => mapContributionDoc(d.id, d.data()))),
          (error) => handleFirestoreError(error, OperationType.LIST, 'contributions')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'facilities'), limit(300)),
          (snap) => setFacilities(snap.docs.map((d) => mapFacilityDoc(d.id, d.data()))),
          (error) => handleFirestoreError(error, OperationType.LIST, 'facilities')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'installments'), limit(500)),
          (snap) => setInstallments(snap.docs.map((d) => mapInstallmentDoc(d.id, d.data()))),
          (error) => handleFirestoreError(error, OperationType.LIST, 'installments')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'ledger'), limit(500)),
          (snap) => setLedger(snap.docs.map((d) => mapLedgerDoc(d.id, d.data()))),
          (error) => handleFirestoreError(error, OperationType.LIST, 'ledger')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'memberAlerts'), limit(300)),
          (snap) => setMemberAlerts(snap.docs.map((d) => mapMemberAlertDoc(d.id, d.data()))),
          (error) => handleFirestoreError(error, OperationType.LIST, 'memberAlerts')
        )
      );
      if (isSuperAdmin) {
        unsubs.push(
          onSnapshot(
            query(collection(db, 'recoveryCodes'), limit(50)),
            (snap) => setRecoveryCodes(snap.docs.map((d) => mapRecoveryCodeDoc(d.id, d.data()))),
            (error) => handleFirestoreError(error, OperationType.LIST, 'recoveryCodes')
          )
        );
      } else {
        setRecoveryCodes([]);
      }
    } else {
      setRecoveryCodes([]);
      // Strictly scoped member queries — NEVER reads users, ledger, or other members' records
      setUsers([]);
      setLedger([]);
      unsubs.push(
        onSnapshot(
          query(collection(db, 'applications'), where('userId', '==', currentUid), limit(20)),
          (snap) => setApplications(snap.docs.map((d) => mapApplicationDoc(d.id, d.data()))),
          (error) => handleFirestoreError(error, OperationType.LIST, 'applications')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'members'), where('ownerUid', '==', currentUid), limit(5)),
          (snap) => setMembers(snap.docs.map((d) => mapMemberDoc(d.id, d.data()))),
          (error) => handleFirestoreError(error, OperationType.LIST, 'members')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'contributions'), where('ownerUid', '==', currentUid), limit(200)),
          (snap) => setContributions(snap.docs.map((d) => mapContributionDoc(d.id, d.data()))),
          (error) => handleFirestoreError(error, OperationType.LIST, 'contributions')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'facilities'), where('ownerUid', '==', currentUid), limit(50)),
          (snap) => setFacilities(snap.docs.map((d) => mapFacilityDoc(d.id, d.data()))),
          (error) => handleFirestoreError(error, OperationType.LIST, 'facilities')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'installments'), where('ownerUid', '==', currentUid), limit(200)),
          (snap) => setInstallments(snap.docs.map((d) => mapInstallmentDoc(d.id, d.data()))),
          (error) => handleFirestoreError(error, OperationType.LIST, 'installments')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'memberAlerts'), where('ownerUid', '==', currentUid), limit(100)),
          (snap) => setMemberAlerts(snap.docs.map((d) => mapMemberAlertDoc(d.id, d.data()))),
          (error) => handleFirestoreError(error, OperationType.LIST, 'memberAlerts')
        )
      );
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authReady, currentUid, currentUser?.id, canWrite, isSuperAdmin]);

  const data: AppData = useMemo(
    () => ({
      users,
      members,
      applications,
      contributions,
      facilities,
      installments,
      ledger,
      notices,
      society,
    }),
    [users, members, applications, contributions, facilities, installments, ledger, notices, society]
  );

  const pendingApplicationsCount = useMemo(
    () => applications.filter((a) => a.status === 'pending').length,
    [applications]
  );

  const navigate = useCallback((next: RouteId) => {
    setRoute(next);
    setMoreOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleLogout = async () => {
    setMoreOpen(false);
    await signOut(auth);
  };

  // --- Member Application Actions ---
  const handleSubmitMemberApplication = (application: MemberApplication) => {
    if (!currentUser) return;
    void runAction(() =>
      submitApplication({
        ...application,
        userId: currentUser.id,
        status: 'pending',
        linkedMemberId: undefined,
        reviewedAt: undefined,
        reviewedBy: undefined,
        rejectReason: undefined,
      })
    );
  };

  const handleApproveApplication = (
    app: MemberApplication,
    monthlyDueAmount: number,
    memberNo?: string
  ) => {
    if (!canWrite) return;
    void runAction(() =>
      approveApplicationAtomic(
        app,
        monthlyDueAmount,
        currentUser?.name ?? 'অ্যাডমিন',
        members.length,
        memberNo
      )
    );
  };

  const handleRejectApplication = (appId: string, reason: string) => {
    if (!canWrite) return;
    void runAction(() => rejectApplication(appId, reason, currentUser?.name ?? 'অ্যাডমিন'));
  };

  // --- Member CRUD ---
  const handleSaveMember = (member: Member, isNew: boolean) => {
    if (!canWrite) return;
    void runAction(() => saveMember(member, isNew));
  };

  const handleDeleteMember = (memberId: string) => {
    if (!canWrite) return;
    void runAction(() => deleteMember(memberId));
  };

  // --- Contributions + Ledger sync + Receipt Alert ---
  const handleAddContribution = (entry: Contribution, memberMobile = '') => {
    if (!canWrite) return;
    void runAction(() =>
      addContributionAtomic(entry, society.name, memberMobile, currentUser?.name ?? 'অ্যাডমিন')
    );
  };

  const handleDeleteContribution = (id: string) => {
    if (!canWrite) return;
    const target = contributions.find((c) => c.id === id);
    if (!target) return;
    const memberMobile = target.memberId
      ? members.find((m) => m.id === target.memberId)?.mobile ?? ''
      : '';
    void runAction(() =>
      deleteContributionAtomic(
        target,
        ledger,
        society.name,
        memberMobile,
        currentUser?.name ?? 'অ্যাডমিন'
      )
    );
  };

  // --- Qarz-e-Hasana & Investment + Ledger sync ---
  const handleAddFacility = (facility: QarzInvestment) => {
    if (!canWrite) return;
    void runAction(() => addFacilityAtomic(facility));
  };

  const handleDeleteFacility = (id: string) => {
    if (!canWrite) return;
    void runAction(() => deleteFacilityAtomic(id, installments, ledger));
  };

  // --- Installments + Facility progress + Ledger sync + Receipt Alert ---
  const handleRecordInstallment = (payment: InstallmentPayment) => {
    if (!canWrite) return;
    const fac = facilities.find((f) => f.id === payment.facilityId);
    if (!fac) return;
    void runAction(() =>
      recordInstallmentAtomic(payment, fac, society.name, currentUser?.name ?? 'অ্যাডমিন')
    );
  };

  const handleDeleteInstallment = (id: string) => {
    if (!canWrite) return;
    const target = installments.find((i) => i.id === id);
    if (!target) return;
    const fac = facilities.find((f) => f.id === target.facilityId);
    void runAction(() =>
      deleteInstallmentAtomic(target, fac, ledger, society.name, currentUser?.name ?? 'অ্যাডমিন')
    );
  };

  // --- Personal Member Alerts / Reminders ---
  const handleSendMemberAlerts = async (alerts: MemberAlert[]) => {
    if (!canWrite || alerts.length === 0) return;
    try {
      await sendMemberAlertsBatch(alerts);
      showToast(
        alerts.length === 1
          ? `${alerts[0].memberName}-এর অ্যাপে নোটিশ পাঠানো হয়েছে।`
          : `মোট ${alerts.length} জন সদস্যের অ্যাপে নোটিশ পাঠানো হয়েছে।`
      );
    } catch (err) {
      reportError(err);
    }
  };

  const handleMarkAlertRead = (alertId: string) => {
    void runAction(() => markMemberAlertRead(alertId));
  };

  // --- Ledger manual entries ---
  const handleAddLedger = (entry: LedgerEntry) => {
    if (!canWrite) return;
    void runAction(() => addLedgerEntry(entry));
  };

  const handleDeleteLedger = (id: string) => {
    if (!canWrite) return;
    void runAction(() => deleteLedgerEntry(id));
  };

  // --- Notices ---
  const handleSaveNotice = (notice: NoticeItem, isNew: boolean) => {
    if (!canWrite) return;
    void runAction(() => saveNotice(notice, isNew));
  };

  const handleDeleteNotice = (id: string) => {
    if (!canWrite) return;
    void runAction(() => deleteNotice(id));
  };

  // --- Society Settings / Backup / Super Admin Controls ---
  const handleUpdateSociety = (profile: SocietyProfile) => {
    if (!canWrite) return;
    void runAction(() => saveSocietySettings(profile));
  };

  const handleImportBackup = (imported: AppData) => {
    if (!isSuperAdmin) return;
    void runAction(() => importCloudDataset(imported));
  };

  const handleResetSample = () => {
    if (!isSuperAdmin) return;
    const fresh = resetToSampleData();
    void runAction(() => importCloudDataset(fresh));
  };

  const handleClearAll = () => {
    if (!isSuperAdmin) return;
    void runAction(() => clearAllCloudData(society));
  };

  const handleUpdateUserRole = (userId: string, nextRole: UserRole) => {
    if (!isSuperAdmin || userId === currentUser?.id) return;
    const target = users.find((u) => u.id === userId);
    if (!target || target.email.toLowerCase() === OWNER_EMAIL) return;
    const superCount = users.filter((u) => u.role === 'super_admin').length;
    if (target.role === 'super_admin' && nextRole !== 'super_admin' && superCount <= 1) return;
    void runAction(() => updateUserRole(userId, nextRole));
  };

  const handleDeleteUser = (userId: string) => {
    if (!isSuperAdmin || userId === currentUser?.id) return;
    const target = users.find((u) => u.id === userId);
    if (!target || target.email.toLowerCase() === OWNER_EMAIL) return;
    const superCount = users.filter((u) => u.role === 'super_admin').length;
    if (target.role === 'super_admin' && superCount <= 1) return;
    void runAction(() => deleteUserAccount(userId));
  };

  // --- One-time Admin Personal Recovery Codes ---
  const handleCreateRecoveryCode = async (
    targetRole: 'admin' | 'super_admin',
    noteLabel: string
  ): Promise<string | null> => {
    if (!isSuperAdmin || !currentUser) return null;
    try {
      const { plainCode } = await createRecoveryCode(targetRole, noteLabel, currentUser.id);
      showToast('নতুন পারসোনাল রিকভারি কোড তৈরি হয়েছে। এখনই কপি করে রাখুন।');
      return plainCode;
    } catch (err) {
      reportError(err);
      return null;
    }
  };

  const handleDeleteRecoveryCode = (codeHash: string) => {
    if (!isSuperAdmin) return;
    void runAction(async () => {
      await deleteRecoveryCode(codeHash);
      showToast('রিকভারি কোডটি বাতিল করা হয়েছে।');
    });
  };

  const handleRedeemRecoveryCode = async (rawCode: string): Promise<'admin' | 'super_admin'> => {
    if (!currentUser) throw new Error('NOT_SIGNED_IN');
    const restoredRole = await redeemRecoveryCode(rawCode, currentUser.id, currentUser.email);
    showToast(
      restoredRole === 'super_admin'
        ? 'সফল হয়েছে! আপনার সুপার অ্যাডমিন পদ পুনরুদ্ধার হয়েছে।'
        : 'সফল হয়েছে! আপনার অ্যাডমিন পদ পুনরুদ্ধার হয়েছে।'
    );
    return restoredRole;
  };

  if (!authReady) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-[#F6F8F7] text-[#11221C]">
        <AppLogo size={52} />
        <p className="text-sm font-medium text-[#52645D]">ক্লাউড সংযোগ যাচাই হচ্ছে...</p>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <>
        <AuthScreen societyName={society.name} tagline={society.tagline} />
        <OfflineIndicator />
      </>
    );
  }

  // Strict privacy isolation: regular members ONLY enter their personal portal
  if (!canWrite) {
    const scope = getPrivateMemberScope(
      currentUser,
      members,
      applications,
      contributions,
      facilities,
      installments
    );
    return (
      <>
        {cloudError && (
          <div
            role="alert"
            className="fixed top-3 left-4 right-4 z-50 mx-auto max-w-md rounded-xl border border-[#E5C1C1] bg-[#FAEEEE] px-4 py-3 text-center text-xs font-medium text-[#9F2B2B] shadow-md"
          >
            {cloudError}
          </div>
        )}
        {toastMsg && !cloudError && (
          <div
            role="status"
            className="fixed top-3 left-4 right-4 z-50 mx-auto max-w-md rounded-xl border border-[#BBD8CC] bg-[#E9F3EF] px-4 py-3 text-center text-xs font-semibold text-[#0F5C46] shadow-md"
          >
            {toastMsg}
          </div>
        )}
        <MemberPortalView
          user={currentUser}
          scope={scope}
          society={society}
          notices={notices}
          alerts={memberAlerts}
          onMarkAlertRead={handleMarkAlertRead}
          onSubmitApplication={handleSubmitMemberApplication}
          onRedeemRecoveryCode={handleRedeemRecoveryCode}
          onLogout={handleLogout}
        />
      </>
    );
  }

  const activeNavItem = NAV_ITEMS.find((i) => i.id === route) ?? NAV_ITEMS[0];
  const isMoreRoute = ['installments', 'ledger', 'notices', 'contact'].includes(route);

  return (
    <div className="min-h-dvh bg-[#F6F8F7] text-[#11221C]">
      {cloudError && (
        <div
          role="alert"
          className="fixed top-3 left-4 right-4 z-50 mx-auto max-w-md rounded-xl border border-[#E5C1C1] bg-[#FAEEEE] px-4 py-3 text-center text-xs font-medium text-[#9F2B2B] shadow-md"
        >
          {cloudError}
        </div>
      )}
      {toastMsg && !cloudError && (
        <div
          role="status"
          className="fixed top-3 left-4 right-4 z-50 mx-auto max-w-md rounded-xl border border-[#BBD8CC] bg-[#E9F3EF] px-4 py-3 text-center text-xs font-semibold text-[#0F5C46] shadow-md"
        >
          {toastMsg}
        </div>
      )}

      {/* Desktop Left Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-[#DEE6E2] bg-white lg:flex">
        <div className="flex items-center gap-3 border-b border-[#E9EFEC] px-5 py-4">
          <AppLogo size={38} />
          <div className="min-w-0">
            <p className="truncate text-[15px] font-bold text-[#11221C]">{society.name}</p>
            <p className="truncate text-[11px] text-[#52645D]">
              {currentUser.name} · {getShortRoleLabel(currentUser.role)}
            </p>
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
              {route === 'home' ? society.name : activeNavItem.label}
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
              canWrite={canWrite}
              pendingApplicationsCount={pendingApplicationsCount}
              onNavigate={navigate}
              onQuickAddMember={() => {
                if (!canWrite) return;
                setOpenMemberCreate(true);
                navigate('members');
              }}
              onReviewApplications={() => {
                setOpenMemberApps(true);
                navigate('members');
              }}
            />
          )}

          {route === 'members' && (
            <MembersView
              members={members}
              applications={applications}
              defaultMonthlyDue={society.defaultMonthlyDue}
              canWrite={canWrite}
              openCreateInitially={openMemberCreate}
              openApplicationsInitially={openMemberApps}
              onConsumeInitialCreate={() => setOpenMemberCreate(false)}
              onConsumeInitialApplications={() => setOpenMemberApps(false)}
              onSaveMember={handleSaveMember}
              onDeleteMember={handleDeleteMember}
              onApproveApplication={handleApproveApplication}
              onRejectApplication={handleRejectApplication}
            />
          )}

          {route === 'contributions' && (
            <ContributionsView
              societyName={society.name}
              currentUserName={currentUser.name}
              members={members}
              contributions={contributions}
              canWrite={canWrite}
              onAddContribution={handleAddContribution}
              onDeleteContribution={handleDeleteContribution}
              onSendAlerts={handleSendMemberAlerts}
            />
          )}

          {route === 'investments' && (
            <InvestmentsView
              members={members}
              facilities={facilities}
              canWrite={canWrite}
              onAddFacility={handleAddFacility}
              onDeleteFacility={handleDeleteFacility}
              onJumpToInstallment={(facId) => {
                if (!canWrite) return;
                setPreselectedFacilityId(facId);
                navigate('installments');
              }}
            />
          )}

          {route === 'installments' && (
            <InstallmentsView
              societyName={society.name}
              currentUserName={currentUser.name}
              facilities={facilities}
              installments={installments}
              canWrite={canWrite}
              preselectedFacilityId={preselectedFacilityId}
              onConsumePreselect={() => setPreselectedFacilityId(null)}
              onRecordInstallment={handleRecordInstallment}
              onDeleteInstallment={handleDeleteInstallment}
              onSendAlerts={handleSendMemberAlerts}
            />
          )}

          {route === 'ledger' && (
            <LedgerView
              ledger={ledger}
              canWrite={canWrite}
              onAddEntry={handleAddLedger}
              onDeleteEntry={handleDeleteLedger}
            />
          )}

          {route === 'notices' && (
            <NoticesView
              societyName={society.name}
              notices={notices}
              defaultAuthor={currentUser.name}
              canWrite={canWrite}
              onSaveNotice={handleSaveNotice}
              onDeleteNotice={handleDeleteNotice}
            />
          )}

          {route === 'contact' && (
            <ContactView
              data={data}
              currentUserId={currentUser.id}
              currentUserName={currentUser.name}
              currentUserRole={currentUser.role}
              canWrite={canWrite}
              isSuperAdmin={isSuperAdmin}
              recoveryCodes={recoveryCodes}
              onCreateRecoveryCode={handleCreateRecoveryCode}
              onDeleteRecoveryCode={handleDeleteRecoveryCode}
              onRedeemRecoveryCode={handleRedeemRecoveryCode}
              onUpdateSociety={handleUpdateSociety}
              onImportBackup={handleImportBackup}
              onResetSampleData={handleResetSample}
              onClearAllData={handleClearAll}
              onUpdateUserRole={handleUpdateUserRole}
              onDeleteUser={handleDeleteUser}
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
        subtitle={`${currentUser.name} · ${getRoleLabel(currentUser.role)}`}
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
