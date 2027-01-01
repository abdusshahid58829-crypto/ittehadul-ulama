import type { Contribution, InstallmentPayment, QarzInvestment } from '../types';
import {
  formatBDT,
  formatDateBn,
  formatMonthBn,
  getPaymentMethodLabel,
  normalizeDigits,
  toBnDigits,
} from './format';

const AUTO_SMS_PREF_KEY = 'ittehadul_auto_sms_v1';

export function loadAutoSmsPref(): boolean {
  try {
    const raw = window.localStorage.getItem(AUTO_SMS_PREF_KEY);
    if (raw === null) return true; // default ON so payment immediately opens SMS composer
    return raw === '1';
  } catch {
    return true;
  }
}

export function saveAutoSmsPref(enabled: boolean): void {
  try {
    window.localStorage.setItem(AUTO_SMS_PREF_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

export function cleanBdMobile(raw: string | undefined | null): string {
  if (!raw) return '';
  return normalizeDigits(raw).replace(/[^0-9+]/g, '');
}

export function hasValidMobile(raw: string | undefined | null): boolean {
  const digits = cleanBdMobile(raw).replace(/\D/g, '');
  return digits.length >= 10;
}

export function toWhatsAppPhone(raw: string | undefined | null): string {
  const digits = cleanBdMobile(raw).replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('880') && digits.length >= 13) return digits;
  if (digits.startsWith('01') && digits.length === 11) return `88${digits}`;
  if (digits.startsWith('1') && digits.length === 10) return `880${digits}`;
  return digits;
}

export function buildSmsHref(mobile: string, body: string): string {
  const num = cleanBdMobile(mobile);
  const encoded = encodeURIComponent(body);
  if (!num) return `sms:?body=${encoded}`;
  return `sms:${num}?body=${encoded}`;
}

export function buildBulkSmsHref(mobiles: string[], body: string): string {
  const unique = Array.from(
    new Set(mobiles.map((m) => cleanBdMobile(m)).filter((m) => m.replace(/\D/g, '').length >= 10))
  );
  const encoded = encodeURIComponent(body);
  if (unique.length === 0) return `sms:?body=${encoded}`;
  // Standard comma-separated recipients supported across Android Messages
  return `sms:${unique.join(',')}?body=${encoded}`;
}

export function buildWhatsAppHref(mobile: string | undefined | null, body: string): string {
  const phone = toWhatsAppPhone(mobile);
  const encoded = encodeURIComponent(body);
  if (!phone) return `https://wa.me/?text=${encoded}`;
  return `https://wa.me/${phone}?text=${encoded}`;
}

/**
 * Opens the device's native SMS app with the recipient & message pre-filled.
 * Avoids window.open/alert for strict PWA & iframe compatibility.
 */
export function launchSms(mobile: string, body: string): void {
  if (!hasValidMobile(mobile)) return;
  const href = buildSmsHref(mobile, body);
  window.location.href = href;
}

export function buildContributionSmsText(societyName: string, c: Contribution): string {
  const kindLabel = c.kind === 'monthly_due' ? 'মাসিক চাঁদা' : 'অনুদান';
  const lines = [
    `${societyName}`,
    `আসসালামু আলাইকুম, ${c.memberName}।`,
    `আপনার ${kindLabel} বাবদ ${formatBDT(c.amount)} সফলভাবে জমা হয়েছে।`,
    c.kind === 'monthly_due' ? `মাস: ${formatMonthBn(c.month)}` : null,
    `রশিদ নং: ${c.receiptNo}`,
    `মাধ্যম: ${getPaymentMethodLabel(c.method)}`,
    `তারিখ: ${formatDateBn(c.date)}`,
    c.note ? `মন্তব্য: ${c.note}` : null,
    'জাযাকাল্লাহু খাইরান।',
  ];
  return lines.filter(Boolean).join('\n');
}

export function buildInstallmentSmsText(
  societyName: string,
  p: InstallmentPayment,
  facility?: QarzInvestment
): string {
  const remaining = facility
    ? Math.max(0, facility.totalRepayable - (facility.paidPrincipal + facility.paidProfit))
    : undefined;
  const lines = [
    `${societyName}`,
    `আসসালামু আলাইকুম, ${p.recipientName}।`,
    `আপনার কিস্তি নং #${toBnDigits(p.installmentNo)} বাবদ মোট ${formatBDT(p.totalAmount)} জমা হয়েছে।`,
    `আসল: ${formatBDT(p.principalPart)}${p.profitPart > 0 ? `, মুনাফা: ${formatBDT(p.profitPart)}` : ''}`,
    remaining !== undefined ? `অবশিষ্ট বকেয়া: ${formatBDT(remaining)}` : null,
    `রশিদ নং: ${p.receiptNo}`,
    `মাধ্যম: ${getPaymentMethodLabel(p.method)}`,
    `তারিখ: ${formatDateBn(p.date)}`,
    'জাযাকাল্লাহু খাইরান।',
  ];
  return lines.filter(Boolean).join('\n');
}

export function buildMonthlyDueReminderText(
  societyName: string,
  memberName: string,
  month: string,
  amountDue: number
): string {
  return [
    `${societyName}`,
    `আসসালামু আলাইকুম, ${memberName}।`,
    `${formatMonthBn(month)} মাসের আপনার নির্ধারিত মাসিক চাঁদা ${formatBDT(amountDue)} এখনো জমা হয়নি।`,
    'অনুগ্রহ করে নির্ধারিত সময়ের মধ্যে পরিশোধ করার জন্য বিনীত অনুরোধ করা হলো।',
    'পরিশোধ করে থাকলে অনুগ্রহ করে এডমিনকে জানান। জাযাকাল্লাহু খাইরান।',
  ].join('\n');
}

export function buildBulkMonthlyDueReminderText(societyName: string, month: string): string {
  return [
    `${societyName}`,
    `আসসালামু আলাইকুম, সম্মানিত সদস্য।`,
    `${formatMonthBn(month)} মাসের মাসিক চাঁদা এখনো পরিশোধ হয়নি।`,
    'অনুগ্রহ করে দ্রুত আপনার নির্ধারিত চাঁদা জমা দিয়ে রশিদ সংগ্রহ করুন।',
    'পরিশোধ করে থাকলে অনুগ্রহ করে এডমিনকে জানান। জাযাকাল্লাহু খাইরান।',
  ].join('\n');
}

export function buildInstallmentReminderText(
  societyName: string,
  facility: QarzInvestment
): string {
  const paid = facility.paidPrincipal + facility.paidProfit;
  const remaining = Math.max(0, facility.totalRepayable - paid);
  const typeLabel = facility.type === 'qarz' ? 'কর্জে হাসানা' : 'বিনিয়োগ';
  return [
    `${societyName}`,
    `আসসালামু আলাইকুম, ${facility.recipientName}।`,
    `আপনার ${typeLabel}-এর নির্ধারিত কিস্তি (${formatBDT(facility.installmentAmount)}) পরিশোধের জন্য বিনীত অনুরোধ করা হলো।`,
    `বর্তমান মোট বাকি: ${formatBDT(remaining)}।`,
    'পরিশোধ করে থাকলে অনুগ্রহ করে এডমিনকে জানান। জাযাকাল্লাহু খাইরান।',
  ].join('\n');
}

export function buildBulkInstallmentReminderText(societyName: string): string {
  return [
    `${societyName}`,
    `আসসালামু আলাইকুম।`,
    'আপনার চলমান কর্জে হাসানা / বিনিয়োগের নির্ধারিত কিস্তি পরিশোধের সময় হয়েছে।',
    'অনুগ্রহ করে দ্রুত কিস্তি জমা দিয়ে রশিদ সংগ্রহ করুন। জাযাকাল্লাহু খাইরান।',
  ].join('\n');
}

export function buildContributionDeductionSmsText(
  societyName: string,
  c: Contribution
): string {
  const kindLabel = c.kind === 'monthly_due' ? 'মাসিক চাঁদা' : 'অনুদান';
  const lines = [
    `${societyName}`,
    `আসসালামু আলাইকুম, ${c.memberName}।`,
    `আপনার হিসাব থেকে ${kindLabel} বাবদ ${formatBDT(c.amount)} কর্তন / বাতিল করা হয়েছে।`,
    c.kind === 'monthly_due' ? `মাস: ${formatMonthBn(c.month)}` : null,
    `রশিদ নং: ${c.receiptNo}`,
    `তারিখ: ${formatDateBn(c.date)}`,
    'কোনো প্রশ্ন থাকলে অনুগ্রহ করে এডমিনের সাথে যোগাযোগ করুন।',
  ];
  return lines.filter(Boolean).join('\n');
}

export function buildInstallmentDeductionSmsText(
  societyName: string,
  p: InstallmentPayment,
  facility?: QarzInvestment
): string {
  const updatedRemaining = facility
    ? Math.max(
        0,
        facility.totalRepayable -
          (Math.max(0, facility.paidPrincipal - p.principalPart) +
            Math.max(0, facility.paidProfit - p.profitPart))
      )
    : undefined;
  const lines = [
    `${societyName}`,
    `আসসালামু আলাইকুম, ${p.recipientName}।`,
    `আপনার কিস্তি নং #${toBnDigits(p.installmentNo)} বাবদ ${formatBDT(p.totalAmount)} হিসাব থেকে কর্তন / বাতিল করা হয়েছে।`,
    updatedRemaining !== undefined ? `সমন্বয়কৃত মোট বাকি: ${formatBDT(updatedRemaining)}` : null,
    `রশিদ নং: ${p.receiptNo}`,
    `তারিখ: ${formatDateBn(p.date)}`,
    'কোনো প্রশ্ন থাকলে অনুগ্রহ করে এডমিনের সাথে যোগাযোগ করুন।',
  ];
  return lines.filter(Boolean).join('\n');
}
