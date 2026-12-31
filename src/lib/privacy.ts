import type {
  Contribution,
  InstallmentPayment,
  Member,
  MemberApplication,
  QarzInvestment,
  UserAccount,
} from '../types';
import { normalizeDigits } from './format';

export interface PrivateMemberScope {
  member: Member | null;
  application: MemberApplication | null;
  contributions: Contribution[];
  facilities: QarzInvestment[];
  installments: InstallmentPayment[];
}

export function resolveMemberForUser(
  user: UserAccount,
  members: Member[],
  applications: MemberApplication[]
): Member | null {
  if (user.linkedMemberId) {
    const byId = members.find((m) => m.id === user.linkedMemberId);
    if (byId) return byId;
  }

  const approvedApp = applications.find(
    (a) => a.userId === user.id && a.status === 'approved' && a.linkedMemberId
  );
  if (approvedApp?.linkedMemberId) {
    const byApp = members.find((m) => m.id === approvedApp.linkedMemberId);
    if (byApp) return byApp;
  }

  const cleanPhone = normalizeDigits(user.phone);
  if (cleanPhone.length >= 10) {
    const byPhone = members.find((m) => normalizeDigits(m.mobile) === cleanPhone);
    if (byPhone) return byPhone;
  }

  return null;
}

export function getPrivateMemberScope(
  user: UserAccount,
  members: Member[],
  applications: MemberApplication[],
  contributions: Contribution[],
  facilities: QarzInvestment[],
  installments: InstallmentPayment[]
): PrivateMemberScope {
  const member = resolveMemberForUser(user, members, applications);
  const userApps = applications
    .filter((a) => a.userId === user.id)
    .sort((a, b) => b.appliedAt.localeCompare(a.appliedAt) || b.id.localeCompare(a.id));
  const application = userApps[0] ?? null;

  if (!member) {
    return {
      member: null,
      application,
      contributions: [],
      facilities: [],
      installments: [],
    };
  }

  const myContributions = contributions.filter((c) => c.memberId === member.id);
  const myFacilities = facilities.filter((f) => f.memberId === member.id);
  const myFacilityIds = new Set(myFacilities.map((f) => f.id));
  const myInstallments = installments.filter((i) => myFacilityIds.has(i.facilityId));

  return {
    member,
    application,
    contributions: myContributions,
    facilities: myFacilities,
    installments: myInstallments,
  };
}
