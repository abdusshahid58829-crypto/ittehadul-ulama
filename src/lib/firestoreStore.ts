import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import type { User as FirebaseUser } from 'firebase/auth';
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
  SocietyProfile,
  UserAccount,
  UserRole,
} from '../types';
import { OWNER_EMAIL, OperationType, db, handleFirestoreError } from './firebase';
import { generateId, getTodayISO } from './format';
import { generateRecoveryCode, hashRecoveryCode, maskRecoveryCode } from './recovery';
import {
  buildContributionDeductionSmsText,
  buildContributionSmsText,
  buildInstallmentDeductionSmsText,
  buildInstallmentSmsText,
} from './sms';

export const EMPTY_SOCIETY_PROFILE: SocietyProfile = {
  name: 'ইত্তেহাদুল ওলামা ফাউন্ডেশন',
  tagline: 'পারস্পরিক সহযোগিতা, কর্জে হাসানা ও হালাল বিনিয়োগ',
  registrationNo: '',
  address: '',
  email: '',
  officeHours: '',
  helplinePhone: '',
  defaultMonthlyDue: 1000,
  bkashNumber: '',
  nagadNumber: '',
  committee: [
    { role: 'সভাপতি', name: '', phone: '' },
    { role: 'সাধারণ সম্পাদক', name: '', phone: '' },
    { role: 'কোষাধ্যক্ষ', name: '', phone: '' },
  ],
};

// Defensive string sanitizer matching firebase-blueprint.json maxLength limits
function cleanStr(val: string | undefined | null, maxLen: number): string {
  return String(val ?? '').trim().slice(0, maxLen);
}

function cleanId(val: string | undefined | null): string {
  const cleaned = String(val ?? '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
  return cleaned.slice(0, 128);
}

function cleanNum(val: number | undefined | null, min = 0): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(1000000000, n));
}

function tsToIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string' && val) return val;
  return new Date().toISOString();
}

export function mapUserDoc(id: string, data: Record<string, unknown>): UserAccount {
  const rawRole = data.role;
  const role: UserRole =
    rawRole === 'super_admin' || rawRole === 'admin' || rawRole === 'member' ? rawRole : 'member';
  return {
    id,
    name: String(data.name ?? ''),
    phone: String(data.phone ?? ''),
    email: String(data.email ?? ''),
    role,
    linkedMemberId: data.linkedMemberId ? String(data.linkedMemberId) : undefined,
    createdAt: tsToIso(data.createdAt),
  };
}

export function mapSettingsDoc(data: Record<string, unknown>): SocietyProfile {
  const committee = Array.isArray(data.committee)
    ? data.committee.slice(0, 10).map((item) => {
        const c = (item ?? {}) as Record<string, unknown>;
        return {
          role: String(c.role ?? ''),
          name: String(c.name ?? ''),
          phone: String(c.phone ?? ''),
        };
      })
    : EMPTY_SOCIETY_PROFILE.committee;

  return {
    name: String(data.name ?? EMPTY_SOCIETY_PROFILE.name),
    tagline: String(data.tagline ?? EMPTY_SOCIETY_PROFILE.tagline),
    registrationNo: String(data.registrationNo ?? ''),
    address: String(data.address ?? ''),
    email: String(data.email ?? ''),
    officeHours: String(data.officeHours ?? ''),
    helplinePhone: String(data.helplinePhone ?? ''),
    defaultMonthlyDue: cleanNum(Number(data.defaultMonthlyDue ?? 1000), 0),
    bkashNumber: String(data.bkashNumber ?? ''),
    nagadNumber: String(data.nagadNumber ?? ''),
    committee,
  };
}

export function mapApplicationDoc(id: string, data: Record<string, unknown>): MemberApplication {
  const status = data.status === 'approved' || data.status === 'rejected' ? data.status : 'pending';
  return {
    id,
    userId: String(data.userId ?? ''),
    name: String(data.name ?? ''),
    fatherOrHusband: data.fatherOrHusband ? String(data.fatherOrHusband) : undefined,
    address: String(data.address ?? ''),
    nomineeName: String(data.nomineeName ?? ''),
    nomineeRelation: data.nomineeRelation ? String(data.nomineeRelation) : undefined,
    nomineeAddress: String(data.nomineeAddress ?? ''),
    nid: String(data.nid ?? ''),
    mobile: String(data.mobile ?? ''),
    monthlyDueAmount: cleanNum(Number(data.monthlyDueAmount ?? 1000), 0),
    notes: data.notes ? String(data.notes) : undefined,
    status,
    appliedAt: String(data.appliedAt ?? getTodayISO()),
    reviewedAt: data.reviewedAt ? String(data.reviewedAt) : undefined,
    reviewedBy: data.reviewedBy ? String(data.reviewedBy) : undefined,
    linkedMemberId: data.linkedMemberId ? String(data.linkedMemberId) : undefined,
    rejectReason: data.rejectReason ? String(data.rejectReason) : undefined,
  };
}

export function mapMemberDoc(id: string, data: Record<string, unknown>): Member {
  return {
    id,
    memberNo: String(data.memberNo ?? ''),
    ownerUid: data.ownerUid ? String(data.ownerUid) : undefined,
    name: String(data.name ?? ''),
    fatherOrHusband: data.fatherOrHusband ? String(data.fatherOrHusband) : undefined,
    address: String(data.address ?? ''),
    nomineeName: String(data.nomineeName ?? ''),
    nomineeRelation: data.nomineeRelation ? String(data.nomineeRelation) : undefined,
    nomineeAddress: String(data.nomineeAddress ?? ''),
    nid: String(data.nid ?? ''),
    mobile: String(data.mobile ?? ''),
    monthlyDueAmount: cleanNum(Number(data.monthlyDueAmount ?? 1000), 0),
    joinDate: String(data.joinDate ?? getTodayISO()),
    status: data.status === 'inactive' ? 'inactive' : 'active',
    notes: data.notes ? String(data.notes) : undefined,
  };
}

export function mapContributionDoc(id: string, data: Record<string, unknown>): Contribution {
  const method =
    data.method === 'bkash' || data.method === 'nagad' || data.method === 'bank'
      ? data.method
      : 'cash';
  return {
    id,
    memberId: data.memberId ? String(data.memberId) : undefined,
    ownerUid: data.ownerUid ? String(data.ownerUid) : undefined,
    memberName: String(data.memberName ?? ''),
    kind: data.kind === 'donation' ? 'donation' : 'monthly_due',
    month: String(data.month ?? ''),
    amount: cleanNum(Number(data.amount ?? 0), 0),
    date: String(data.date ?? ''),
    method,
    note: data.note ? String(data.note) : undefined,
    receiptNo: String(data.receiptNo ?? ''),
  };
}

export function mapFacilityDoc(id: string, data: Record<string, unknown>): QarzInvestment {
  return {
    id,
    memberId: data.memberId ? String(data.memberId) : undefined,
    ownerUid: data.ownerUid ? String(data.ownerUid) : undefined,
    recipientName: String(data.recipientName ?? ''),
    recipientMobile: String(data.recipientMobile ?? ''),
    type: data.type === 'investment' ? 'investment' : 'qarz',
    purpose: String(data.purpose ?? ''),
    principalAmount: cleanNum(Number(data.principalAmount ?? 0), 0),
    profitRatePercent: cleanNum(Number(data.profitRatePercent ?? 0), 0),
    expectedProfit: cleanNum(Number(data.expectedProfit ?? 0), 0),
    totalRepayable: cleanNum(Number(data.totalRepayable ?? 0), 0),
    paidPrincipal: cleanNum(Number(data.paidPrincipal ?? 0), 0),
    paidProfit: cleanNum(Number(data.paidProfit ?? 0), 0),
    installmentCount: cleanNum(Number(data.installmentCount ?? 1), 1),
    installmentAmount: cleanNum(Number(data.installmentAmount ?? 0), 0),
    startDate: String(data.startDate ?? ''),
    dueDate: String(data.dueDate ?? ''),
    status: data.status === 'completed' ? 'completed' : 'active',
    notes: data.notes ? String(data.notes) : undefined,
  };
}

export function mapInstallmentDoc(id: string, data: Record<string, unknown>): InstallmentPayment {
  const method =
    data.method === 'bkash' || data.method === 'nagad' || data.method === 'bank'
      ? data.method
      : 'cash';
  return {
    id,
    facilityId: String(data.facilityId ?? ''),
    ownerUid: data.ownerUid ? String(data.ownerUid) : undefined,
    recipientName: String(data.recipientName ?? ''),
    facilityType: data.facilityType === 'investment' ? 'investment' : 'qarz',
    installmentNo: cleanNum(Number(data.installmentNo ?? 1), 1),
    principalPart: cleanNum(Number(data.principalPart ?? 0), 0),
    profitPart: cleanNum(Number(data.profitPart ?? 0), 0),
    totalAmount: cleanNum(Number(data.totalAmount ?? 0), 0),
    date: String(data.date ?? ''),
    method,
    note: data.note ? String(data.note) : undefined,
    receiptNo: String(data.receiptNo ?? ''),
  };
}

export function mapLedgerDoc(id: string, data: Record<string, unknown>): LedgerEntry {
  return {
    id,
    type: data.type === 'expense' ? 'expense' : 'income',
    category: String(data.category ?? ''),
    title: String(data.title ?? ''),
    amount: cleanNum(Number(data.amount ?? 0), 0),
    date: String(data.date ?? ''),
    referenceId: data.referenceId ? String(data.referenceId) : undefined,
    note: data.note ? String(data.note) : undefined,
  };
}

export function mapNoticeDoc(id: string, data: Record<string, unknown>): NoticeItem {
  return {
    id,
    title: String(data.title ?? ''),
    month: String(data.month ?? ''),
    date: String(data.date ?? ''),
    body: String(data.body ?? ''),
    author: String(data.author ?? ''),
    pinned: Boolean(data.pinned),
  };
}

export function mapMemberAlertDoc(id: string, data: Record<string, unknown>): MemberAlert {
  const rawKind = data.kind;
  const kind =
    rawKind === 'monthly_due_reminder' ||
    rawKind === 'installment_reminder' ||
    rawKind === 'payment_receipt' ||
    rawKind === 'payment_deduction'
      ? rawKind
      : 'monthly_due_reminder';
  return {
    id,
    memberId: data.memberId ? String(data.memberId) : undefined,
    ownerUid: data.ownerUid ? String(data.ownerUid) : undefined,
    memberName: String(data.memberName ?? ''),
    memberMobile: String(data.memberMobile ?? ''),
    kind,
    title: String(data.title ?? ''),
    message: String(data.message ?? ''),
    monthOrRef: String(data.monthOrRef ?? ''),
    read: Boolean(data.read),
    createdBy: String(data.createdBy ?? ''),
    date: String(data.date ?? getTodayISO()),
  };
}

export function mapRecoveryCodeDoc(id: string, data: Record<string, unknown>): RecoveryCodeItem {
  return {
    id,
    label: String(data.label ?? ''),
    targetRole: data.targetRole === 'super_admin' ? 'super_admin' : 'admin',
    used: Boolean(data.used),
    usedByUid: String(data.usedByUid ?? ''),
    usedByEmail: String(data.usedByEmail ?? ''),
    createdByUid: String(data.createdByUid ?? ''),
    createdAt: tsToIso(data.createdAt),
  };
}

function serializeSocietySettings(profile: SocietyProfile) {
  return {
    name: cleanStr(profile.name, 160) || EMPTY_SOCIETY_PROFILE.name,
    tagline: cleanStr(profile.tagline, 240),
    registrationNo: cleanStr(profile.registrationNo, 100),
    address: cleanStr(profile.address, 400),
    email: cleanStr(profile.email, 160),
    officeHours: cleanStr(profile.officeHours, 160),
    helplinePhone: cleanStr(profile.helplinePhone, 40),
    defaultMonthlyDue: cleanNum(profile.defaultMonthlyDue, 0),
    bkashNumber: cleanStr(profile.bkashNumber, 40),
    nagadNumber: cleanStr(profile.nagadNumber, 40),
    committee: (profile.committee ?? []).slice(0, 10).map((c) => ({
      role: cleanStr(c.role, 80),
      name: cleanStr(c.name, 120),
      phone: cleanStr(c.phone, 40),
    })),
  };
}

function serializeMemberPayload(m: Member) {
  const id = cleanId(m.id);
  return {
    id,
    memberNo: cleanStr(m.memberNo, 32) || 'AM-001',
    ownerUid: cleanId(m.ownerUid),
    name: cleanStr(m.name, 120),
    fatherOrHusband: cleanStr(m.fatherOrHusband, 120),
    address: cleanStr(m.address, 400),
    nomineeName: cleanStr(m.nomineeName, 120),
    nomineeRelation: cleanStr(m.nomineeRelation, 80),
    nomineeAddress: cleanStr(m.nomineeAddress, 400),
    nid: cleanStr(m.nid, 30),
    mobile: cleanStr(m.mobile, 30),
    monthlyDueAmount: cleanNum(m.monthlyDueAmount, 0),
    joinDate: cleanStr(m.joinDate, 20) || getTodayISO(),
    status: m.status === 'inactive' ? 'inactive' : 'active',
    notes: cleanStr(m.notes, 500),
  };
}

function serializeContributionPayload(c: Contribution) {
  return {
    id: cleanId(c.id),
    memberId: cleanId(c.memberId),
    ownerUid: cleanId(c.ownerUid),
    memberName: cleanStr(c.memberName, 120),
    kind: c.kind === 'donation' ? 'donation' : 'monthly_due',
    month: cleanStr(c.month, 20),
    amount: cleanNum(c.amount, 1),
    date: cleanStr(c.date, 20) || getTodayISO(),
    method: c.method,
    note: cleanStr(c.note, 400),
    receiptNo: cleanStr(c.receiptNo, 64),
  };
}

function serializeFacilityPayload(f: QarzInvestment) {
  return {
    id: cleanId(f.id),
    memberId: cleanId(f.memberId),
    ownerUid: cleanId(f.ownerUid),
    recipientName: cleanStr(f.recipientName, 120),
    recipientMobile: cleanStr(f.recipientMobile, 30),
    type: f.type === 'investment' ? 'investment' : 'qarz',
    purpose: cleanStr(f.purpose, 300),
    principalAmount: cleanNum(f.principalAmount, 1),
    profitRatePercent: Math.min(100, cleanNum(f.profitRatePercent, 0)),
    expectedProfit: cleanNum(f.expectedProfit, 0),
    totalRepayable: cleanNum(f.totalRepayable, 1),
    paidPrincipal: cleanNum(f.paidPrincipal, 0),
    paidProfit: cleanNum(f.paidProfit, 0),
    installmentCount: Math.max(1, cleanNum(f.installmentCount, 1)),
    installmentAmount: cleanNum(f.installmentAmount, 0),
    startDate: cleanStr(f.startDate, 20) || getTodayISO(),
    dueDate: cleanStr(f.dueDate, 20) || getTodayISO(),
    status: f.status === 'completed' ? 'completed' : 'active',
    notes: cleanStr(f.notes, 500),
  };
}

function serializeInstallmentPayload(p: InstallmentPayment) {
  return {
    id: cleanId(p.id),
    facilityId: cleanId(p.facilityId),
    ownerUid: cleanId(p.ownerUid),
    recipientName: cleanStr(p.recipientName, 120),
    facilityType: p.facilityType === 'investment' ? 'investment' : 'qarz',
    installmentNo: Math.max(1, cleanNum(p.installmentNo, 1)),
    principalPart: cleanNum(p.principalPart, 0),
    profitPart: cleanNum(p.profitPart, 0),
    totalAmount: cleanNum(p.totalAmount, 1),
    date: cleanStr(p.date, 20) || getTodayISO(),
    method: p.method,
    note: cleanStr(p.note, 400),
    receiptNo: cleanStr(p.receiptNo, 64),
  };
}

function serializeLedgerPayload(l: LedgerEntry) {
  return {
    id: cleanId(l.id),
    type: l.type === 'expense' ? 'expense' : 'income',
    category: cleanStr(l.category, 80),
    title: cleanStr(l.title, 200),
    amount: cleanNum(l.amount, 1),
    date: cleanStr(l.date, 20) || getTodayISO(),
    referenceId: cleanId(l.referenceId),
    note: cleanStr(l.note, 400),
  };
}

function serializeNoticePayload(n: NoticeItem) {
  return {
    id: cleanId(n.id),
    title: cleanStr(n.title, 200),
    month: cleanStr(n.month, 20),
    date: cleanStr(n.date, 20) || getTodayISO(),
    body: cleanStr(n.body, 4000),
    author: cleanStr(n.author, 120),
    pinned: Boolean(n.pinned),
  };
}

function serializeMemberAlertPayload(a: MemberAlert) {
  return {
    id: cleanId(a.id),
    memberId: cleanId(a.memberId),
    ownerUid: cleanId(a.ownerUid),
    memberName: cleanStr(a.memberName, 120) || 'সদস্য',
    memberMobile: cleanStr(a.memberMobile, 30),
    kind: a.kind,
    title: cleanStr(a.title, 160) || 'বিজ্ঞপ্তি',
    message: cleanStr(a.message, 1000) || '-',
    monthOrRef: cleanStr(a.monthOrRef, 128),
    read: Boolean(a.read),
    createdBy: cleanStr(a.createdBy, 120),
    date: cleanStr(a.date, 20) || getTodayISO(),
  };
}

// --- User Profile Bootstrapping ---
export async function ensureUserProfile(fbUser: FirebaseUser): Promise<UserAccount> {
  const path = `users/${fbUser.uid}`;
  const ref = doc(db, 'users', fbUser.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return mapUserDoc(snap.id, snap.data());
    }
    const isBootstrappedOwner =
      fbUser.emailVerified && fbUser.email?.toLowerCase() === OWNER_EMAIL;
    const newProfile = {
      uid: cleanId(fbUser.uid),
      name: cleanStr(fbUser.displayName || fbUser.email?.split('@')[0] || 'ব্যবহারকারী', 120),
      phone: cleanStr(fbUser.phoneNumber || '', 30),
      email: cleanStr(fbUser.email || '', 160),
      role: isBootstrappedOwner ? ('super_admin' as UserRole) : ('member' as UserRole),
      linkedMemberId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, newProfile);
    return {
      id: fbUser.uid,
      name: newProfile.name,
      phone: newProfile.phone,
      email: newProfile.email,
      role: newProfile.role,
      linkedMemberId: undefined,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserOwnContact(uid: string, name: string, phone: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      name: cleanStr(name, 120) || 'ব্যবহারকারী',
      phone: cleanStr(phone, 30),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserRole(uid: string, role: UserRole): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      role,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUserAccount(uid: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Settings ---
export async function saveSocietySettings(profile: SocietyProfile): Promise<void> {
  const path = 'settings/public';
  const ref = doc(db, 'settings', 'public');
  try {
    const snap = await getDoc(ref);
    const payload = serializeSocietySettings(profile);
    if (snap.exists()) {
      await updateDoc(ref, { ...payload, updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Member Applications ---
export async function submitApplication(app: MemberApplication): Promise<void> {
  const id = cleanId(app.id) || generateId('app');
  const path = `applications/${id}`;
  try {
    await setDoc(doc(db, 'applications', id), {
      id,
      userId: cleanId(app.userId),
      name: cleanStr(app.name, 120),
      fatherOrHusband: cleanStr(app.fatherOrHusband, 120),
      address: cleanStr(app.address, 400),
      nomineeName: cleanStr(app.nomineeName, 120),
      nomineeRelation: cleanStr(app.nomineeRelation, 80),
      nomineeAddress: cleanStr(app.nomineeAddress, 400),
      nid: cleanStr(app.nid, 30),
      mobile: cleanStr(app.mobile, 30),
      monthlyDueAmount: cleanNum(app.monthlyDueAmount, 0),
      notes: cleanStr(app.notes, 500),
      status: 'pending',
      appliedAt: cleanStr(app.appliedAt, 20) || getTodayISO(),
      reviewedAt: '',
      reviewedBy: '',
      linkedMemberId: '',
      rejectReason: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function approveApplicationAtomic(
  app: MemberApplication,
  monthlyDueAmount: number,
  reviewerName: string,
  memberCount: number,
  customMemberNo?: string
): Promise<void> {
  const memberId = generateId('mem');
  const memberNo =
    cleanStr(customMemberNo, 32) || `AM-${String(memberCount + 1).padStart(3, '0')}`;
  const path = `applications/${app.id}`;
  try {
    const batch = writeBatch(db);
    const memberRef = doc(db, 'members', memberId);
    const newMember: Member = {
      id: memberId,
      memberNo,
      ownerUid: app.userId,
      name: app.name,
      fatherOrHusband: app.fatherOrHusband,
      address: app.address,
      nomineeName: app.nomineeName,
      nomineeRelation: app.nomineeRelation,
      nomineeAddress: app.nomineeAddress,
      nid: app.nid,
      mobile: app.mobile,
      monthlyDueAmount,
      joinDate: getTodayISO(),
      status: 'active',
      notes: app.notes,
    };
    batch.set(memberRef, {
      ...serializeMemberPayload(newMember),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.update(doc(db, 'applications', app.id), {
      status: 'approved',
      monthlyDueAmount: cleanNum(monthlyDueAmount, 0),
      reviewedAt: getTodayISO(),
      reviewedBy: cleanStr(reviewerName, 120),
      linkedMemberId: memberId,
      rejectReason: '',
      updatedAt: serverTimestamp(),
    });

    if (app.userId) {
      batch.update(doc(db, 'users', app.userId), {
        linkedMemberId: memberId,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function rejectApplication(
  appId: string,
  reason: string,
  reviewerName: string
): Promise<void> {
  const path = `applications/${appId}`;
  try {
    await updateDoc(doc(db, 'applications', appId), {
      status: 'rejected',
      reviewedAt: getTodayISO(),
      reviewedBy: cleanStr(reviewerName, 120),
      rejectReason: cleanStr(reason, 300),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// --- Members ---
export async function saveMember(member: Member, isNew: boolean): Promise<void> {
  const id = cleanId(member.id) || generateId('mem');
  const path = `members/${id}`;
  try {
    const payload = serializeMemberPayload({ ...member, id });
    if (isNew) {
      await setDoc(doc(db, 'members', id), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'members', id), {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteMember(memberId: string): Promise<void> {
  const path = `members/${memberId}`;
  try {
    await deleteDoc(doc(db, 'members', memberId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Contributions + Ledger + Personal Receipt Alert ---
export async function addContributionAtomic(
  entry: Contribution,
  societyName = EMPTY_SOCIETY_PROFILE.name,
  memberMobile = '',
  createdBy = 'অ্যাডমিন'
): Promise<void> {
  const id = cleanId(entry.id) || generateId('con');
  const ledgerId = generateId('led');
  const path = `contributions/${id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'contributions', id), {
      ...serializeContributionPayload({ ...entry, id }),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const ledgerRow: LedgerEntry = {
      id: ledgerId,
      type: 'income',
      category: entry.kind === 'monthly_due' ? 'মাসিক চাঁদা' : 'অনুদান',
      title: `${entry.kind === 'monthly_due' ? 'মাসিক চাঁদা আদায়' : 'অনুদান'} — ${entry.memberName}`,
      amount: entry.amount,
      date: entry.date,
      referenceId: id,
      note: entry.note,
    };
    batch.set(doc(db, 'ledger', ledgerId), {
      ...serializeLedgerPayload(ledgerRow),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    if (entry.ownerUid || entry.memberId || memberMobile) {
      const alertId = generateId('alt');
      const alertRow: MemberAlert = {
        id: alertId,
        memberId: entry.memberId,
        ownerUid: entry.ownerUid,
        memberName: entry.memberName,
        memberMobile,
        kind: 'payment_receipt',
        title: entry.kind === 'monthly_due' ? 'মাসিক চাঁদা জমা রশিদ' : 'অনুদান জমার রশিদ',
        message: buildContributionSmsText(societyName, { ...entry, id }),
        monthOrRef: entry.receiptNo || entry.month,
        read: false,
        createdBy,
        date: entry.date || getTodayISO(),
      };
      batch.set(doc(db, 'memberAlerts', alertId), {
        ...serializeMemberAlertPayload(alertRow),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteContributionAtomic(
  entry: Contribution,
  ledger: LedgerEntry[],
  societyName = EMPTY_SOCIETY_PROFILE.name,
  memberMobile = '',
  createdBy = 'অ্যাডমিন'
): Promise<void> {
  const path = `contributions/${entry.id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'contributions', entry.id));
    ledger
      .filter((l) => l.referenceId === entry.id)
      .forEach((l) => batch.delete(doc(db, 'ledger', l.id)));
    if (entry.ownerUid || entry.memberId || memberMobile) {
      const alertId = generateId('alt');
      const alertRow: MemberAlert = {
        id: alertId,
        memberId: entry.memberId,
        ownerUid: entry.ownerUid,
        memberName: entry.memberName,
        memberMobile,
        kind: 'payment_deduction',
        title: entry.kind === 'monthly_due' ? 'মাসিক চাঁদা কর্তন / বাতিল' : 'অনুদান কর্তন / বাতিল',
        message: buildContributionDeductionSmsText(societyName, entry),
        monthOrRef: entry.receiptNo || entry.month,
        read: false,
        createdBy,
        date: getTodayISO(),
      };
      batch.set(doc(db, 'memberAlerts', alertId), {
        ...serializeMemberAlertPayload(alertRow),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Facilities + Ledger ---
export async function addFacilityAtomic(facility: QarzInvestment): Promise<void> {
  const id = cleanId(facility.id) || generateId('fac');
  const ledgerId = generateId('led');
  const path = `facilities/${id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'facilities', id), {
      ...serializeFacilityPayload({ ...facility, id }),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const ledgerRow: LedgerEntry = {
      id: ledgerId,
      type: 'expense',
      category: facility.type === 'qarz' ? 'কর্জে হাসানা বিতরণ' : 'বিনিয়োগ বিতরণ',
      title: `${facility.type === 'qarz' ? 'কর্জে হাসানা প্রদান' : 'বিনিয়োগ প্রদান'} — ${facility.recipientName}`,
      amount: facility.principalAmount,
      date: facility.startDate,
      referenceId: id,
      note: facility.purpose,
    };
    batch.set(doc(db, 'ledger', ledgerId), {
      ...serializeLedgerPayload(ledgerRow),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteFacilityAtomic(
  id: string,
  installments: InstallmentPayment[],
  ledger: LedgerEntry[]
): Promise<void> {
  const path = `facilities/${id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'facilities', id));
    const linkedIns = installments.filter((i) => i.facilityId === id);
    const linkedInsIds = new Set(linkedIns.map((i) => i.id));
    linkedIns.forEach((i) => batch.delete(doc(db, 'installments', i.id)));
    ledger
      .filter((l) => l.referenceId === id || (l.referenceId && linkedInsIds.has(l.referenceId)))
      .forEach((l) => batch.delete(doc(db, 'ledger', l.id)));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Installments + Facility progress + Ledger + Personal Receipt Alert ---
export async function recordInstallmentAtomic(
  payment: InstallmentPayment,
  facility: QarzInvestment,
  societyName = EMPTY_SOCIETY_PROFILE.name,
  createdBy = 'অ্যাডমিন'
): Promise<void> {
  const id = cleanId(payment.id) || generateId('ins');
  const ledgerId = generateId('led');
  const path = `installments/${id}`;
  try {
    const paidPrincipal = facility.paidPrincipal + payment.principalPart;
    const paidProfit = facility.paidProfit + payment.profitPart;
    const completed = paidPrincipal + paidProfit >= facility.totalRepayable;
    const updatedFacility: QarzInvestment = {
      ...facility,
      paidPrincipal,
      paidProfit,
      status: completed ? 'completed' : 'active',
    };

    const batch = writeBatch(db);
    batch.set(doc(db, 'installments', id), {
      ...serializeInstallmentPayload({ ...payment, id }),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'facilities', facility.id), {
      paidPrincipal: cleanNum(paidPrincipal, 0),
      paidProfit: cleanNum(paidProfit, 0),
      status: completed ? 'completed' : 'active',
      updatedAt: serverTimestamp(),
    });
    const ledgerRow: LedgerEntry = {
      id: ledgerId,
      type: 'income',
      category: payment.profitPart > 0 ? 'বিনিয়োগ মুনাফা' : 'কিস্তি আদায়',
      title: `${payment.facilityType === 'qarz' ? 'কিস্তি আদায়' : 'কিস্তি ও মুনাফা আদায়'} — ${payment.recipientName}`,
      amount: payment.totalAmount,
      date: payment.date,
      referenceId: id,
      note: payment.note,
    };
    batch.set(doc(db, 'ledger', ledgerId), {
      ...serializeLedgerPayload(ledgerRow),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const alertId = generateId('alt');
    const alertRow: MemberAlert = {
      id: alertId,
      memberId: facility.memberId,
      ownerUid: facility.ownerUid,
      memberName: payment.recipientName,
      memberMobile: facility.recipientMobile,
      kind: 'payment_receipt',
      title: 'কিস্তি জমা রশিদ',
      message: buildInstallmentSmsText(societyName, { ...payment, id }, updatedFacility),
      monthOrRef: payment.receiptNo || facility.id,
      read: false,
      createdBy,
      date: payment.date || getTodayISO(),
    };
    batch.set(doc(db, 'memberAlerts', alertId), {
      ...serializeMemberAlertPayload(alertRow),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteInstallmentAtomic(
  payment: InstallmentPayment,
  facility: QarzInvestment | undefined,
  ledger: LedgerEntry[],
  societyName = EMPTY_SOCIETY_PROFILE.name,
  createdBy = 'অ্যাডমিন'
): Promise<void> {
  const path = `installments/${payment.id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'installments', payment.id));
    if (facility) {
      const paidPrincipal = Math.max(0, facility.paidPrincipal - payment.principalPart);
      const paidProfit = Math.max(0, facility.paidProfit - payment.profitPart);
      batch.update(doc(db, 'facilities', facility.id), {
        paidPrincipal: cleanNum(paidPrincipal, 0),
        paidProfit: cleanNum(paidProfit, 0),
        status: paidPrincipal + paidProfit >= facility.totalRepayable ? 'completed' : 'active',
        updatedAt: serverTimestamp(),
      });
    }
    ledger
      .filter((l) => l.referenceId === payment.id)
      .forEach((l) => batch.delete(doc(db, 'ledger', l.id)));
    if (facility?.ownerUid || facility?.memberId || facility?.recipientMobile || payment.ownerUid) {
      const alertId = generateId('alt');
      const alertRow: MemberAlert = {
        id: alertId,
        memberId: facility?.memberId,
        ownerUid: facility?.ownerUid ?? payment.ownerUid,
        memberName: payment.recipientName,
        memberMobile: facility?.recipientMobile ?? '',
        kind: 'payment_deduction',
        title: 'কিস্তি কর্তন / বাতিল',
        message: buildInstallmentDeductionSmsText(societyName, payment, facility),
        monthOrRef: payment.receiptNo || payment.facilityId,
        read: false,
        createdBy,
        date: getTodayISO(),
      };
      batch.set(doc(db, 'memberAlerts', alertId), {
        ...serializeMemberAlertPayload(alertRow),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Ledger ---
export async function addLedgerEntry(entry: LedgerEntry): Promise<void> {
  const id = cleanId(entry.id) || generateId('led');
  const path = `ledger/${id}`;
  try {
    await setDoc(doc(db, 'ledger', id), {
      ...serializeLedgerPayload({ ...entry, id }),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteLedgerEntry(id: string): Promise<void> {
  const path = `ledger/${id}`;
  try {
    await deleteDoc(doc(db, 'ledger', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Notices ---
export async function saveNotice(notice: NoticeItem, isNew: boolean): Promise<void> {
  const id = cleanId(notice.id) || generateId('not');
  const path = `notices/${id}`;
  try {
    const payload = serializeNoticePayload({ ...notice, id });
    if (isNew) {
      await setDoc(doc(db, 'notices', id), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'notices', id), {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteNotice(id: string): Promise<void> {
  const path = `notices/${id}`;
  try {
    await deleteDoc(doc(db, 'notices', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Personal Member Alerts (Payment Receipts & Overdue Reminders) ---
export async function sendMemberAlertsBatch(alerts: MemberAlert[]): Promise<void> {
  if (alerts.length === 0) return;
  try {
    for (let i = 0; i < alerts.length; i += 400) {
      const batch = writeBatch(db);
      alerts.slice(i, i + 400).forEach((item) => {
        const id = cleanId(item.id) || generateId('alt');
        batch.set(doc(db, 'memberAlerts', id), {
          ...serializeMemberAlertPayload({ ...item, id }),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'memberAlerts');
  }
}

export async function markMemberAlertRead(alertId: string): Promise<void> {
  const path = `memberAlerts/${alertId}`;
  try {
    await updateDoc(doc(db, 'memberAlerts', alertId), {
      read: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMemberAlert(alertId: string): Promise<void> {
  const path = `memberAlerts/${alertId}`;
  try {
    await deleteDoc(doc(db, 'memberAlerts', alertId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- One-time Admin Recovery Codes (SHA-256 hashed, never stored in plaintext) ---
export async function createRecoveryCode(
  targetRole: 'admin' | 'super_admin',
  noteLabel: string,
  createdByUid: string
): Promise<{ plainCode: string; item: RecoveryCodeItem }> {
  const plainCode = generateRecoveryCode();
  const codeHash = await hashRecoveryCode(plainCode);
  const label = maskRecoveryCode(plainCode, noteLabel);
  const path = `recoveryCodes/${codeHash}`;
  try {
    await setDoc(doc(db, 'recoveryCodes', codeHash), {
      id: codeHash,
      label: cleanStr(label, 120),
      targetRole,
      used: false,
      usedByUid: '',
      usedByEmail: '',
      createdByUid: cleanId(createdByUid),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      plainCode,
      item: {
        id: codeHash,
        label,
        targetRole,
        used: false,
        usedByUid: '',
        usedByEmail: '',
        createdByUid,
        createdAt: new Date().toISOString(),
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteRecoveryCode(codeHash: string): Promise<void> {
  const path = `recoveryCodes/${codeHash}`;
  try {
    await deleteDoc(doc(db, 'recoveryCodes', codeHash));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function redeemRecoveryCode(
  rawCode: string,
  userUid: string,
  userEmail: string
): Promise<'admin' | 'super_admin'> {
  const codeHash = await hashRecoveryCode(rawCode);
  const rolesToTry: ('super_admin' | 'admin')[] = ['super_admin', 'admin'];
  for (const candidateRole of rolesToTry) {
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'users', userUid), {
        role: candidateRole,
        lastRecoveryHash: codeHash,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'recoveryCodes', codeHash), {
        used: true,
        usedByUid: cleanId(userUid),
        usedByEmail: cleanStr(userEmail, 160),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return candidateRole;
    } catch {
      // Try next role or fall through to invalid code error
    }
  }
  throw new Error('INVALID_RECOVERY_CODE');
}

// --- Super Admin Bulk Utilities ---
const DATA_COLLECTIONS = [
  'members',
  'applications',
  'contributions',
  'facilities',
  'installments',
  'ledger',
  'notices',
  'memberAlerts',
] as const;

export async function clearAllCloudData(keepSociety: SocietyProfile): Promise<void> {
  try {
    for (const colName of DATA_COLLECTIONS) {
      const snap = await getDocs(query(collection(db, colName), limit(450)));
      if (snap.empty) continue;
      const batch = writeBatch(db);
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
    await saveSocietySettings({
      ...EMPTY_SOCIETY_PROFILE,
      name: keepSociety.name || EMPTY_SOCIETY_PROFILE.name,
      tagline: keepSociety.tagline || EMPTY_SOCIETY_PROFILE.tagline,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'all-collections');
  }
}

export async function importCloudDataset(dataset: AppData): Promise<void> {
  try {
    const ops: { col: string; id: string; data: Record<string, unknown> }[] = [];
    dataset.members.forEach((m) => {
      const id = cleanId(m.id) || generateId('mem');
      ops.push({ col: 'members', id, data: serializeMemberPayload({ ...m, id }) });
    });
    dataset.contributions.forEach((c) => {
      const id = cleanId(c.id) || generateId('con');
      ops.push({ col: 'contributions', id, data: serializeContributionPayload({ ...c, id }) });
    });
    dataset.facilities.forEach((f) => {
      const id = cleanId(f.id) || generateId('fac');
      ops.push({ col: 'facilities', id, data: serializeFacilityPayload({ ...f, id }) });
    });
    dataset.installments.forEach((p) => {
      const id = cleanId(p.id) || generateId('ins');
      ops.push({ col: 'installments', id, data: serializeInstallmentPayload({ ...p, id }) });
    });
    dataset.ledger.forEach((l) => {
      const id = cleanId(l.id) || generateId('led');
      ops.push({ col: 'ledger', id, data: serializeLedgerPayload({ ...l, id }) });
    });
    dataset.notices.forEach((n) => {
      const id = cleanId(n.id) || generateId('not');
      ops.push({ col: 'notices', id, data: serializeNoticePayload({ ...n, id }) });
    });

    // Chunk into safe Firestore writeBatch sizes (<= 400 writes each)
    for (let i = 0; i < ops.length; i += 400) {
      const batch = writeBatch(db);
      ops.slice(i, i + 400).forEach((item) => {
        batch.set(doc(db, item.col, item.id), {
          ...item.data,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    }

    if (dataset.society) {
      await saveSocietySettings(dataset.society);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'bulk-import');
  }
}
