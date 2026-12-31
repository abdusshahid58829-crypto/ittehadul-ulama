import type { UserRole } from '../types';

export function getRoleLabel(role: UserRole): string {
  switch (role) {
    case 'super_admin':
      return 'সুপার অ্যাডমিন';
    case 'admin':
      return 'অ্যাডমিন';
    default:
      return 'সদস্য (শুধু দেখুন)';
  }
}

export function getShortRoleLabel(role: UserRole): string {
  switch (role) {
    case 'super_admin':
      return 'সুপার অ্যাডমিন';
    case 'admin':
      return 'অ্যাডমিন';
    default:
      return 'সদস্য';
  }
}

export function canWriteRole(role: UserRole): boolean {
  return role === 'super_admin' || role === 'admin';
}

export function isSuperAdminRole(role: UserRole): boolean {
  return role === 'super_admin';
}
