export type RouteId =
  | 'home'
  | 'members'
  | 'contributions'
  | 'investments'
  | 'installments'
  | 'ledger'
  | 'notices'
  | 'contact';

export type UserRole = 'super_admin' | 'admin' | 'member';

export interface UserAccount {
  id: string;
  name: string;
  phone: string;
  email: string;
  role: UserRole;
  createdAt: string;
  linkedMemberId?: string;
}

export type MemberApplicationStatus = 'pending' | 'approved' | 'rejected';

export interface MemberApplication {
  id: string;
  userId: string;
  name: string;
  fatherOrHusband?: string;
  address: string;
  nomineeName: string;
  nomineeRelation?: string;
  nomineeAddress: string;
  nid: string;
  mobile: string;
  monthlyDueAmount: number;
  notes?: string;
  status: MemberApplicationStatus;
  appliedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  linkedMemberId?: string;
  rejectReason?: string;
}

export interface Member {
  id: string;
  memberNo: string;
  ownerUid?: string;
  name: string;
  fatherOrHusband?: string;
  address: string;
  nomineeName: string;
  nomineeRelation?: string;
  nomineeAddress: string;
  nid: string;
  mobile: string;
  monthlyDueAmount: number;
  joinDate: string;
  status: 'active' | 'inactive';
  notes?: string;
}

export type ContributionKind = 'monthly_due' | 'donation';

export interface Contribution {
  id: string;
  memberId?: string;
  ownerUid?: string;
  memberName: string;
  kind: ContributionKind;
  month: string; // YYYY-MM (used for monthly dues, optional label for donations)
  amount: number;
  date: string; // YYYY-MM-DD
  method: 'cash' | 'bkash' | 'nagad' | 'bank';
  note?: string;
  receiptNo: string;
}

export type FacilityType = 'qarz' | 'investment';
export type FacilityStatus = 'active' | 'completed';

export interface QarzInvestment {
  id: string;
  memberId?: string;
  ownerUid?: string;
  recipientName: string;
  recipientMobile: string;
  type: FacilityType;
  purpose: string;
  principalAmount: number;
  profitRatePercent: number; // 0 for Qarz-e-Hasana
  expectedProfit: number;
  totalRepayable: number;
  paidPrincipal: number;
  paidProfit: number;
  installmentCount: number;
  installmentAmount: number;
  startDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  status: FacilityStatus;
  notes?: string;
}

export interface InstallmentPayment {
  id: string;
  facilityId: string;
  ownerUid?: string;
  recipientName: string;
  facilityType: FacilityType;
  installmentNo: number;
  principalPart: number;
  profitPart: number;
  totalAmount: number;
  date: string; // YYYY-MM-DD
  method: 'cash' | 'bkash' | 'nagad' | 'bank';
  note?: string;
  receiptNo: string;
}

export type LedgerEntryType = 'income' | 'expense';

export interface LedgerEntry {
  id: string;
  type: LedgerEntryType;
  category: string;
  title: string;
  amount: number;
  date: string; // YYYY-MM-DD
  referenceId?: string; // linked contribution/investment/installment id
  note?: string;
}

export interface NoticeItem {
  id: string;
  title: string;
  month: string; // YYYY-MM
  date: string; // YYYY-MM-DD
  body: string;
  author: string;
  pinned: boolean;
}

export interface ContactPerson {
  role: string;
  name: string;
  phone: string;
}

export interface SocietyProfile {
  name: string;
  tagline: string;
  registrationNo: string;
  address: string;
  email: string;
  officeHours: string;
  helplinePhone: string;
  defaultMonthlyDue: number;
  bkashNumber: string;
  nagadNumber: string;
  committee: ContactPerson[];
}

export type MemberAlertKind =
  | 'monthly_due_reminder'
  | 'installment_reminder'
  | 'payment_receipt'
  | 'payment_deduction';

export interface MemberAlert {
  id: string;
  memberId?: string;
  ownerUid?: string;
  memberName: string;
  memberMobile: string;
  kind: MemberAlertKind;
  title: string;
  message: string;
  monthOrRef: string;
  read: boolean;
  createdBy: string;
  date: string; // YYYY-MM-DD
}

export interface RecoveryCodeItem {
  id: string; // SHA-256 hex hash of the code
  label: string; // Friendly label + masked suffix (never plaintext)
  targetRole: 'admin' | 'super_admin';
  used: boolean;
  usedByUid: string;
  usedByEmail: string;
  createdByUid: string;
  createdAt: string;
}

export interface AppData {
  users: UserAccount[];
  members: Member[];
  applications: MemberApplication[];
  contributions: Contribution[];
  facilities: QarzInvestment[];
  installments: InstallmentPayment[];
  ledger: LedgerEntry[];
  notices: NoticeItem[];
  society: SocietyProfile;
}
