const BENGALI_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export const BENGALI_MONTHS = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

export function toBnDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => BENGALI_DIGITS[Number(d)] ?? d);
}

export function formatBDT(amount: number, showSymbol = true): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const formatted = new Intl.NumberFormat('en-IN').format(safe);
  const bn = toBnDigits(formatted);
  return showSymbol ? `৳ ${bn}` : bn;
}

export function formatMonthBn(ym: string): string {
  if (!ym || !/^\d{4}-\d{2}$/.test(ym)) return ym;
  const [year, month] = ym.split('-');
  const idx = Number(month) - 1;
  const name = BENGALI_MONTHS[idx] ?? month;
  return `${name} ${toBnDigits(year)}`;
}

export function formatDateBn(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [year, month, day] = isoDate.split('-');
  const mName = BENGALI_MONTHS[Number(month) - 1] ?? month;
  return `${toBnDigits(Number(day))} ${mName} ${toBnDigits(year)}`;
}

export function getTodayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getCurrentMonthISO(): string {
  return getTodayISO().slice(0, 7);
}

export function generateId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function generateReceiptNo(prefix: string): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  const ym = getCurrentMonthISO().replace('-', '').slice(2);
  return `${prefix}-${ym}-${num}`;
}

export function getPaymentMethodLabel(method: 'cash' | 'bkash' | 'nagad' | 'bank'): string {
  switch (method) {
    case 'bkash':
      return 'বিকাশ';
    case 'nagad':
      return 'নগদ';
    case 'bank':
      return 'ব্যাংক';
    default:
      return 'নগদ ক্যাশ';
  }
}

export async function hashPassword(password: string): Promise<string> {
  const salt = 'al_amanah_local_v1:';
  const data = new TextEncoder().encode(salt + password);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Fallback deterministic hash only if SubtleCrypto is unavailable
  let h = 2166136261;
  const str = salt + password;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fb_${(h >>> 0).toString(16)}`;
}

export function normalizeDigits(str: string): string {
  const map: Record<string, string> = {
    '০': '0',
    '১': '1',
    '২': '2',
    '৩': '3',
    '৪': '4',
    '৫': '5',
    '৬': '6',
    '৭': '7',
    '৮': '8',
    '৯': '9',
  };
  return str.replace(/[০-৯]/g, (ch) => map[ch] ?? ch);
}

export function parsePositiveNumber(input: string): number {
  const cleaned = normalizeDigits(input).replace(/[^0-9.]/g, '');
  const n = Number.parseFloat(cleaned);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export function copyTextSafe(text: string): Promise<boolean> {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard
      .writeText(text)
      .then(() => true)
      .catch(() => false);
  }
  return Promise.resolve(false);
}
