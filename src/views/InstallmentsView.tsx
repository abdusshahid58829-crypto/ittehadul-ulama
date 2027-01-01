import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Check,
  Copy,
  MessageCircle,
  MessageSquare,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import type { InstallmentPayment, MemberAlert, QarzInvestment } from '../types';
import {
  copyTextSafe,
  formatBDT,
  formatDateBn,
  generateId,
  generateReceiptNo,
  getPaymentMethodLabel,
  getTodayISO,
  parsePositiveNumber,
  toBnDigits,
} from '../lib/format';
import {
  buildBulkInstallmentReminderText,
  buildBulkSmsHref,
  buildInstallmentDeductionSmsText,
  buildInstallmentReminderText,
  buildInstallmentSmsText,
  buildSmsHref,
  buildWhatsAppHref,
  hasValidMobile,
  launchSms,
  loadAutoSmsPref,
  saveAutoSmsPref,
} from '../lib/sms';
import { BottomSheet } from '../components/BottomSheet';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface InstallmentsViewProps {
  societyName: string;
  currentUserName: string;
  facilities: QarzInvestment[];
  installments: InstallmentPayment[];
  canWrite: boolean;
  preselectedFacilityId?: string | null;
  onConsumePreselect?: () => void;
  onRecordInstallment: (payment: InstallmentPayment) => void;
  onDeleteInstallment: (id: string) => void;
  onSendAlerts: (alerts: MemberAlert[]) => Promise<void>;
}

interface ReminderState {
  mode: 'single' | 'bulk';
  facilities: QarzInvestment[];
  message: string;
  savedInApp: boolean;
}

interface DeductionNoticeState {
  payment: InstallmentPayment;
  mobile: string;
  message: string;
}

export function InstallmentsView({
  societyName,
  currentUserName,
  facilities,
  installments,
  canWrite,
  preselectedFacilityId,
  onConsumePreselect,
  onRecordInstallment,
  onDeleteInstallment,
  onSendAlerts,
}: InstallmentsViewProps) {
  const [tab, setTab] = useState<'active' | 'history'>('active');
  const [formOpen, setFormOpen] = useState(false);

  const [facilityId, setFacilityId] = useState('');
  const [principalPart, setPrincipalPart] = useState('');
  const [profitPart, setProfitPart] = useState('0');
  const [date, setDate] = useState(getTodayISO());
  const [method, setMethod] = useState<'cash' | 'bkash' | 'nagad' | 'bank'>('cash');
  const [note, setNote] = useState('');
  const [autoSms, setAutoSms] = useState<boolean>(() => loadAutoSmsPref());
  const [formError, setFormError] = useState<string | null>(null);

  const [receipt, setReceipt] = useState<{
    payment: InstallmentPayment;
    facility?: QarzInvestment;
    mobile: string;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<InstallmentPayment | null>(null);
  const [deductionNotice, setDeductionNotice] = useState<DeductionNoticeState | null>(null);
  const [reminderState, setReminderState] = useState<ReminderState | null>(null);
  const [sendingReminder, setSendingReminder] = useState(false);

  const activeFacilities = useMemo(
    () => facilities.filter((f) => f.status === 'active'),
    [facilities]
  );

  const toggleAutoSms = (checked: boolean) => {
    setAutoSms(checked);
    saveAutoSmsPref(checked);
  };

  const openCollect = (target?: QarzInvestment) => {
    if (!canWrite) return;
    const f = target ?? activeFacilities[0];
    if (!f) {
      setFormError('কোনো চলমান কর্জে হাসানা বা বিনিয়োগ নেই।');
      setFacilityId('');
      setPrincipalPart('');
      setProfitPart('0');
    } else {
      setFacilityId(f.id);
      const remPrincipal = Math.max(0, f.principalAmount - f.paidPrincipal);
      const remProfit = Math.max(0, f.expectedProfit - f.paidProfit);
      const estPrincipalPerInst = Math.min(
        remPrincipal,
        Math.round(f.principalAmount / Math.max(1, f.installmentCount))
      );
      const estProfitPerInst =
        f.type === 'qarz'
          ? 0
          : Math.min(remProfit, Math.round(f.expectedProfit / Math.max(1, f.installmentCount)));
      setPrincipalPart(String(estPrincipalPerInst));
      setProfitPart(String(estProfitPerInst));
      setFormError(null);
    }
    setDate(getTodayISO());
    setMethod('cash');
    setNote('');
    setFormOpen(true);
  };

  useEffect(() => {
    if (preselectedFacilityId) {
      if (canWrite) {
        const f = facilities.find((item) => item.id === preselectedFacilityId);
        if (f) openCollect(f);
      }
      onConsumePreselect?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preselectedFacilityId, canWrite]);

  const selectedFacility = facilities.find((f) => f.id === facilityId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite) return;
    setFormError(null);
    if (!selectedFacility) return setFormError('একটি চলমান অ্যাকাউন্ট নির্বাচন করুন।');

    const pAmt = parsePositiveNumber(principalPart);
    const prAmt = selectedFacility.type === 'qarz' ? 0 : parsePositiveNumber(profitPart);
    const total = pAmt + prAmt;
    if (total <= 0) return setFormError('সঠিক কিস্তির পরিমাণ লিখুন।');

    const existingCount = installments.filter((i) => i.facilityId === selectedFacility.id).length;

    const payment: InstallmentPayment = {
      id: generateId('ins'),
      facilityId: selectedFacility.id,
      ownerUid: selectedFacility.ownerUid,
      recipientName: selectedFacility.recipientName,
      facilityType: selectedFacility.type,
      installmentNo: existingCount + 1,
      principalPart: pAmt,
      profitPart: prAmt,
      totalAmount: total,
      date: date || getTodayISO(),
      method,
      note: note.trim() || undefined,
      receiptNo: generateReceiptNo('KS'),
    };
    const updatedFacSnapshot: QarzInvestment = {
      ...selectedFacility,
      paidPrincipal: selectedFacility.paidPrincipal + pAmt,
      paidProfit: selectedFacility.paidProfit + prAmt,
    };
    onRecordInstallment(payment);
    setFormOpen(false);
    setReceipt({
      payment,
      facility: updatedFacSnapshot,
      mobile: selectedFacility.recipientMobile,
    });

    if (autoSms && hasValidMobile(selectedFacility.recipientMobile)) {
      const smsText = buildInstallmentSmsText(societyName, payment, updatedFacSnapshot);
      launchSms(selectedFacility.recipientMobile, smsText);
    }
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    const fac = facilities.find((f) => f.id === target.facilityId);
    const mobile = fac?.recipientMobile ?? '';
    const smsText = buildInstallmentDeductionSmsText(societyName, target, fac);
    setDeleteTarget(null);
    onDeleteInstallment(target.id);
    setDeductionNotice({ payment: target, mobile, message: smsText });
    if (autoSms && hasValidMobile(mobile)) {
      launchSms(mobile, smsText);
    }
  };

  const openOneClickReminder = async (targetFacilities: QarzInvestment[], mode: 'single' | 'bulk') => {
    if (!canWrite || targetFacilities.length === 0) return;
    const message =
      mode === 'single'
        ? buildInstallmentReminderText(societyName, targetFacilities[0])
        : buildBulkInstallmentReminderText(societyName);

    setReminderState({ mode, facilities: targetFacilities, message, savedInApp: false });
    setSendingReminder(true);
    try {
      const today = getTodayISO();
      const alerts: MemberAlert[] = targetFacilities.map((f) => ({
        id: generateId('alt'),
        memberId: f.memberId,
        ownerUid: f.ownerUid,
        memberName: f.recipientName,
        memberMobile: f.recipientMobile,
        kind: 'installment_reminder',
        title: f.type === 'qarz' ? 'কর্জে হাসানা কিস্তির নোটিশ' : 'বিনিয়োগ কিস্তির নোটিশ',
        message: buildInstallmentReminderText(societyName, f),
        monthOrRef: f.id,
        read: false,
        createdBy: currentUserName,
        date: today,
      }));
      await onSendAlerts(alerts);
      setReminderState((prev) => (prev ? { ...prev, savedInApp: true } : null));
    } finally {
      setSendingReminder(false);
    }
  };

  const totalCollected = installments.reduce((s, i) => s + i.totalAmount, 0);
  const totalRemaining = activeFacilities.reduce(
    (s, f) => s + Math.max(0, f.totalRepayable - (f.paidPrincipal + f.paidProfit)),
    0
  );

  const handleCopy = async (key: string, txt: string) => {
    const ok = await copyTextSafe(txt);
    if (ok) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    }
  };

  const receiptSmsText = receipt
    ? buildInstallmentSmsText(societyName, receipt.payment, receipt.facility)
    : '';

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#11221C] sm:text-2xl">কিস্তি আদায় ও পরিশোধ</h1>
          <p className="mt-0.5 text-sm text-[#52645D]">
            চলমান কর্জে হাসানা ও বিনিয়োগের কিস্তি জমা, কর্তন ও বকেয়া নোটিশ
          </p>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={() => openCollect()}
            disabled={activeFacilities.length === 0}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#0F5C46] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0B4736] disabled:opacity-50"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>কিস্তি আদায়</span>
          </button>
        )}
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#DEE6E2] bg-white p-4">
          <p className="text-xs text-[#52645D]">মোট আদায়কৃত কিস্তি</p>
          <p className="mt-1.5 font-mono text-xl font-semibold text-[#0F5C46] tabular-nums">
            {formatBDT(totalCollected)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#DEE6E2] bg-white p-4">
          <p className="text-xs text-[#52645D]">মোট বকেয়া স্থিতি</p>
          <p className="mt-1.5 font-mono text-xl font-semibold text-[#A14F0B] tabular-nums">
            {formatBDT(totalRemaining)}
          </p>
        </div>
        <div className="col-span-2 rounded-2xl border border-[#DEE6E2] bg-white p-4 sm:col-span-1">
          <p className="text-xs text-[#52645D]">চলমান অ্যাকাউন্ট</p>
          <p className="mt-1.5 font-mono text-xl font-semibold text-[#11221C] tabular-nums">
            {toBnDigits(activeFacilities.length)} টি
          </p>
        </div>
      </div>

      {/* One-click Bulk Installment Reminder Banner */}
      {canWrite && tab === 'active' && activeFacilities.length > 0 && (
        <div className="flex flex-col gap-3 rounded-2xl border border-[#EBD2AE] bg-[#FCF4E8] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 text-[#7A3B06]">
            <Bell className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="text-sm font-bold">
                {toBnDigits(activeFacilities.length)} টি চলমান কিস্তি হিসাব রয়েছে
              </p>
              <p className="mt-0.5 text-xs">
                এক ক্লিকে সব বকেয়া কিস্তিধারীকে অ্যাপে নোটিশ ও SMS / WhatsApp পাঠান।
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void openOneClickReminder(activeFacilities, 'bulk')}
            className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#A14F0B] px-4 text-xs font-semibold text-white hover:bg-[#874108]"
          >
            <Send className="h-3.5 w-3.5" />
            <span>সবাইকে নোটিশ ({toBnDigits(activeFacilities.length)} জন)</span>
          </button>
        </div>
      )}

      <div className="inline-flex items-center gap-1 rounded-xl bg-[#E7EEEB] p-1">
        <button
          type="button"
          onClick={() => setTab('active')}
          className={`min-h-[40px] rounded-lg px-4 py-1.5 text-sm font-semibold whitespace-nowrap ${
            tab === 'active' ? 'bg-white text-[#11221C] shadow-xs' : 'text-[#52645D]'
          }`}
        >
          চলমান কিস্তি ({toBnDigits(activeFacilities.length)})
        </button>
        <button
          type="button"
          onClick={() => setTab('history')}
          className={`min-h-[40px] rounded-lg px-4 py-1.5 text-sm font-semibold whitespace-nowrap ${
            tab === 'history' ? 'bg-white text-[#11221C] shadow-xs' : 'text-[#52645D]'
          }`}
        >
          পরিশোধের ইতিহাস ({toBnDigits(installments.length)})
        </button>
      </div>

      {tab === 'active' ? (
        activeFacilities.length === 0 ? (
          <div className="rounded-2xl border border-[#DEE6E2] bg-white p-10 text-center text-sm text-[#52645D]">
            এই মুহূর্তে কোনো বকেয়া কিস্তি নেই।
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-[#DEE6E2] bg-white">
            <div className="divide-y divide-[#E9EFEC]">
              {activeFacilities.map((f) => {
                const paid = f.paidPrincipal + f.paidProfit;
                const rem = Math.max(0, f.totalRepayable - paid);
                const pct =
                  f.totalRepayable > 0
                    ? Math.min(100, Math.round((paid / f.totalRepayable) * 100))
                    : 0;
                return (
                  <div key={f.id} className="p-4 sm:p-5">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-[#52645D]">
                          {f.type === 'qarz' ? 'কর্জে হাসানা' : 'বিনিয়োগ ও মুনাফা'}{' '}
                          <span aria-hidden="true">·</span> {f.recipientMobile}
                        </p>
                        <p className="mt-0.5 truncate text-[15px] font-bold text-[#11221C]">
                          {f.recipientName}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#3D4F49] tabular-nums">
                          <span>মোট: {formatBDT(f.totalRepayable)}</span>
                          <span>পরিশোধিত: {formatBDT(paid)}</span>
                          <span className="font-semibold text-[#A14F0B]">বাকি: {formatBDT(rem)}</span>
                        </div>
                        <div className="mt-2 h-2 w-full max-w-md overflow-hidden rounded-full bg-[#E9EFEC]">
                          <div
                            className="h-full rounded-full bg-[#0F5C46]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                      {canWrite && (
                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void openOneClickReminder([f], 'single')}
                            className="inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#EBD2AE] bg-[#FCF4E8] px-3 py-2 text-xs font-semibold text-[#A14F0B] hover:bg-[#F7E9D3]"
                          >
                            <Bell className="h-3.5 w-3.5" />
                            <span>নোটিশ</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openCollect(f)}
                            className="min-h-[42px] whitespace-nowrap rounded-xl bg-[#0F5C46] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B4736]"
                          >
                            কিস্তি জমা নিন
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#DEE6E2] bg-white">
          <div className="divide-y divide-[#E9EFEC]">
            {installments.length === 0 ? (
              <p className="p-10 text-center text-sm text-[#52645D]">এখনো কোনো কিস্তি আদায় হয়নি।</p>
            ) : (
              [...installments]
                .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
                .map((p) => {
                  const fac = facilities.find((f) => f.id === p.facilityId);
                  return (
                    <div
                      key={p.id}
                      className="flex items-start justify-between gap-3 px-4 py-3.5 sm:px-5"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setReceipt({
                            payment: p,
                            facility: fac,
                            mobile: fac?.recipientMobile ?? '',
                          })
                        }
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="truncate text-[15px] font-semibold text-[#11221C]">
                          {p.recipientName} — কিস্তি #{toBnDigits(p.installmentNo)}
                        </p>
                        <p className="mt-0.5 text-xs text-[#52645D] tabular-nums">
                          {p.receiptNo} <span aria-hidden="true">·</span> আসল{' '}
                          {formatBDT(p.principalPart)}
                          {p.profitPart > 0 ? (
                            <>
                              {' '}
                              <span aria-hidden="true">·</span> মুনাফা {formatBDT(p.profitPart)}
                            </>
                          ) : null}{' '}
                          <span aria-hidden="true">·</span> {formatDateBn(p.date)}{' '}
                          <span aria-hidden="true">·</span> {getPaymentMethodLabel(p.method)}
                        </p>
                      </button>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="font-mono text-sm font-semibold text-[#0F5C46] tabular-nums">
                          {formatBDT(p.totalAmount)}
                        </span>
                        {canWrite && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(p)}
                            aria-label="কর্তন / মুছে ফেলুন"
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#6B7E77] hover:bg-[#FAEEEE] hover:text-[#9F2B2B]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
            )}
          </div>
        </div>
      )}

      {/* Collect Installment Sheet */}
      <BottomSheet
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title="কিস্তি আদায় ও পরিশোধ"
        subtitle="জমা হওয়ার সাথে সাথে বকেয়া, আয়-ব্যয় হিসাব ও সদস্যের রশিদ তৈরি হবে"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-[#E5C1C1] bg-[#FAEEEE] px-3.5 py-2.5 text-sm text-[#9F2B2B]">
              {formError}
            </div>
          )}

          <div>
            <label className="mb-1 block text-sm font-medium text-[#11221C]">
              অ্যাকাউন্ট নির্বাচন করুন *
            </label>
            <select
              value={facilityId}
              onChange={(e) => {
                const id = e.target.value;
                setFacilityId(id);
                const f = activeFacilities.find((item) => item.id === id);
                if (f) {
                  const remP = Math.max(0, f.principalAmount - f.paidPrincipal);
                  const remPr = Math.max(0, f.expectedProfit - f.paidProfit);
                  setPrincipalPart(
                    String(
                      Math.min(remP, Math.round(f.principalAmount / Math.max(1, f.installmentCount)))
                    )
                  );
                  setProfitPart(
                    f.type === 'qarz'
                      ? '0'
                      : String(
                          Math.min(
                            remPr,
                            Math.round(f.expectedProfit / Math.max(1, f.installmentCount))
                          )
                        )
                  );
                }
              }}
              className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] bg-white px-3.5 text-sm"
            >
              {activeFacilities.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.recipientName} — বাকি{' '}
                  {formatBDT(Math.max(0, f.totalRepayable - f.paidPrincipal - f.paidProfit))}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="mb-1 block text-sm font-medium text-[#11221C]">আসল অংশ (৳) *</label>
              <input
                type="text"
                inputMode="numeric"
                value={principalPart}
                onChange={(e) => setPrincipalPart(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] px-3.5 font-mono text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-[#11221C]">মুনাফা অংশ (৳)</label>
              <input
                type="text"
                inputMode="numeric"
                disabled={selectedFacility?.type === 'qarz'}
                value={selectedFacility?.type === 'qarz' ? '0' : profitPart}
                onChange={(e) => setProfitPart(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] px-3.5 font-mono text-sm tabular-nums disabled:bg-[#F3F6F5] disabled:text-[#7E908A]"
              />
            </div>
          </div>

          <div className="flex justify-between rounded-xl border border-[#DCE6E1] bg-[#F5F9F7] px-4 py-3 text-sm">
            <span className="text-[#52645D]">মোট জমা হচ্ছে</span>
            <span className="font-mono font-bold text-[#0F5C46] tabular-nums">
              {formatBDT(
                parsePositiveNumber(principalPart) +
                  (selectedFacility?.type === 'qarz' ? 0 : parsePositiveNumber(profitPart))
              )}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="mb-1 block text-sm font-medium text-[#11221C]">তারিখ</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-[#11221C]">পেমেন্ট মাধ্যম</label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value as 'cash' | 'bkash' | 'nagad' | 'bank')}
                className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] bg-white px-3 text-sm"
              >
                <option value="cash">নগদ ক্যাশ</option>
                <option value="bkash">বিকাশ</option>
                <option value="nagad">নগদ</option>
                <option value="bank">ব্যাংক</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-[#11221C]">মন্তব্য (ঐচ্ছিক)</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="যেমন: ৩য় কিস্তি পরিশোধ"
              className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] px-3.5 text-sm"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[#D4DFDA] bg-[#F5F9F7] px-3.5 py-2.5 text-xs font-medium text-[#11221C]">
            <input
              type="checkbox"
              checked={autoSms}
              onChange={(e) => toggleAutoSms(e.target.checked)}
              className="h-4 w-4 accent-[#0F5C46]"
            />
            <span>কিস্তি জমা / কর্তন করার সাথে সাথে ফোনের SMS অ্যাপ খুলবে</span>
          </label>

          <button
            type="submit"
            className="min-h-[48px] w-full rounded-xl bg-[#0F5C46] px-4 text-sm font-semibold text-white hover:bg-[#0B4736]"
          >
            কিস্তি জমা সংরক্ষণ করুন ও SMS তৈরি করুন
          </button>
        </form>
      </BottomSheet>

      {/* Receipt Preview */}
      <BottomSheet
        open={Boolean(receipt)}
        onClose={() => setReceipt(null)}
        title="কিস্তি আদায় রশিদ"
        subtitle={receipt?.payment.receiptNo}
      >
        {receipt && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#DEE6E2] bg-[#F8FBFA] p-4 text-sm">
              <p className="text-center text-base font-bold text-[#0F5C46]">{societyName}</p>
              <p className="mt-0.5 text-center text-xs text-[#52645D]">
                কিস্তি আদায় ও পরিশোধের রশিদ
              </p>
              <div className="mt-4 divide-y divide-[#E3ECE8]">
                <div className="flex justify-between py-2">
                  <span className="text-[#52645D]">রশিদ নং</span>
                  <span className="font-mono font-medium">{receipt.payment.receiptNo}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-[#52645D]">নাম</span>
                  <span className="font-semibold">{receipt.payment.recipientName}</span>
                </div>
                {receipt.mobile && (
                  <div className="flex justify-between py-2">
                    <span className="text-[#52645D]">মোবাইল</span>
                    <span className="font-mono">{receipt.mobile}</span>
                  </div>
                )}
                <div className="flex justify-between py-2">
                  <span className="text-[#52645D]">আসল</span>
                  <span className="font-mono tabular-nums">
                    {formatBDT(receipt.payment.principalPart)}
                  </span>
                </div>
                {receipt.payment.profitPart > 0 && (
                  <div className="flex justify-between py-2">
                    <span className="text-[#52645D]">মুনাফা</span>
                    <span className="font-mono tabular-nums">
                      {formatBDT(receipt.payment.profitPart)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between py-2.5 text-base font-bold">
                  <span>মোট জমা</span>
                  <span className="font-mono text-[#0F5C46] tabular-nums">
                    {formatBDT(receipt.payment.totalAmount)}
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[#C6DFD5] bg-[#E9F3EF] px-3.5 py-2.5 text-xs text-[#0F5C46]">
              সদস্যের নিজস্ব অ্যাপে রশিদ সংরক্ষিত হয়েছে। নিচে ট্যাপ করে ফোনের SMS বা WhatsApp-এ Send চাপুন।
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <a
                href={buildSmsHref(receipt.mobile, receiptSmsText)}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#0F5C46] px-3 text-sm font-semibold text-white hover:bg-[#0B4736]"
              >
                <MessageSquare className="h-4 w-4 shrink-0" />
                <span>SMS পাঠান</span>
              </a>
              <a
                href={buildWhatsAppHref(receipt.mobile, receiptSmsText)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#1A7F4B] px-3 text-sm font-semibold text-white hover:bg-[#15693E]"
              >
                <MessageCircle className="h-4 w-4 shrink-0" />
                <span>WhatsApp</span>
              </a>
            </div>

            <button
              type="button"
              onClick={() => handleCopy('receipt', receiptSmsText)}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#DEE6E2] bg-white px-4 text-sm font-semibold text-[#11221C]"
            >
              {copiedKey === 'receipt' ? (
                <Check className="h-4 w-4 text-[#0F5C46]" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              <span>{copiedKey === 'receipt' ? 'রশিদ কপি হয়েছে' : 'রশিদ কপি করুন'}</span>
            </button>
          </div>
        )}
      </BottomSheet>

      {/* Deduction / Reversal SMS Sheet */}
      <BottomSheet
        open={Boolean(deductionNotice)}
        onClose={() => setDeductionNotice(null)}
        title="কিস্তি কর্তন / বাতিলের SMS নোটিশ"
        subtitle={deductionNotice?.payment.receiptNo}
      >
        {deductionNotice && (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-xl border border-[#E5C1C1] bg-[#FAEEEE] p-3.5 text-xs text-[#9F2B2B]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                {deductionNotice.payment.recipientName}-এর কিস্তি{' '}
                <strong>{formatBDT(deductionNotice.payment.totalAmount)}</strong> হিসাব থেকে কর্তন করা হয়েছে এবং সদস্যের নিজস্ব অ্যাপে নোটিশ পাঠানো হয়েছে।
              </p>
            </div>

            <div className="rounded-xl border border-[#DEE6E2] bg-[#F8FBFA] p-3.5 text-xs leading-relaxed whitespace-pre-line text-[#11221C]">
              {deductionNotice.message}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <a
                href={buildSmsHref(deductionNotice.mobile, deductionNotice.message)}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#9F2B2B] px-3 text-sm font-semibold text-white hover:bg-[#822222]"
              >
                <MessageSquare className="h-4 w-4 shrink-0" />
                <span>SMS পাঠান</span>
              </a>
              <a
                href={buildWhatsAppHref(deductionNotice.mobile, deductionNotice.message)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#1A7F4B] px-3 text-sm font-semibold text-white hover:bg-[#15693E]"
              >
                <MessageCircle className="h-4 w-4 shrink-0" />
                <span>WhatsApp</span>
              </a>
            </div>

            <button
              type="button"
              onClick={() => handleCopy('deduction', deductionNotice.message)}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#DEE6E2] bg-white px-4 text-sm font-semibold text-[#11221C]"
            >
              {copiedKey === 'deduction' ? (
                <>
                  <Check className="h-4 w-4 text-[#0F5C46]" />
                  <span>কপি হয়েছে</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  <span>নোটিশ কপি করুন</span>
                </>
              )}
            </button>
          </div>
        )}
      </BottomSheet>

      {/* Installment Reminder Sheet (Single or Bulk) */}
      <BottomSheet
        open={Boolean(reminderState)}
        onClose={() => setReminderState(null)}
        title={
          reminderState?.mode === 'bulk'
            ? `এক ক্লিকে কিস্তি নোটিশ (${toBnDigits(reminderState.facilities.length)} জন)`
            : 'বকেয়া কিস্তির নোটিশ'
        }
      >
        {reminderState && (
          <div className="space-y-4">
            <div
              className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                reminderState.savedInApp
                  ? 'border-[#C6DFD5] bg-[#E9F3EF] text-[#0F5C46]'
                  : 'border-[#EBD2AE] bg-[#FCF4E8] text-[#7A3B06]'
              }`}
            >
              {sendingReminder
                ? 'সদস্যদের অ্যাপে নোটিশ পাঠানো হচ্ছে...'
                : reminderState.savedInApp
                  ? `সফলভাবে ${toBnDigits(reminderState.facilities.length)} জনের অ্যাপে নোটিশ পৌঁছে গেছে। নিচে থেকে SMS / WhatsApp পাঠান।`
                  : 'নোটিশ প্রস্তুত হয়েছে।'}
            </div>

            <div className="rounded-xl border border-[#DEE6E2] bg-[#F8FBFA] p-3.5 text-xs leading-relaxed whitespace-pre-line text-[#11221C]">
              {reminderState.message}
            </div>

            {reminderState.mode === 'single' ? (
              <div className="grid grid-cols-2 gap-2.5">
                <a
                  href={buildSmsHref(
                    reminderState.facilities[0]?.recipientMobile ?? '',
                    reminderState.message
                  )}
                  className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#0F5C46] px-3 text-sm font-semibold text-white hover:bg-[#0B4736]"
                >
                  <MessageSquare className="h-4 w-4 shrink-0" />
                  <span>SMS পাঠান</span>
                </a>
                <a
                  href={buildWhatsAppHref(
                    reminderState.facilities[0]?.recipientMobile ?? '',
                    reminderState.message
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#1A7F4B] px-3 text-sm font-semibold text-white hover:bg-[#15693E]"
                >
                  <MessageCircle className="h-4 w-4 shrink-0" />
                  <span>WhatsApp</span>
                </a>
              </div>
            ) : (
              <>
                <a
                  href={buildBulkSmsHref(
                    reminderState.facilities.map((f) => f.recipientMobile),
                    reminderState.message
                  )}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F5C46] px-4 text-sm font-semibold text-white hover:bg-[#0B4736]"
                >
                  <MessageSquare className="h-4 w-4 shrink-0" />
                  <span>সবাইকে একসাথে SMS পাঠান</span>
                </a>
                <div className="max-h-52 divide-y divide-[#E9EFEC] overflow-y-auto rounded-xl border border-[#DEE6E2]">
                  {reminderState.facilities.map((f) => {
                    const txt = buildInstallmentReminderText(societyName, f);
                    return (
                      <div
                        key={f.id}
                        className="flex items-center justify-between gap-2 px-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-[#11221C]">
                            {f.recipientName}
                          </p>
                          <p className="font-mono text-[11px] text-[#52645D]">
                            {f.recipientMobile}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <a
                            href={buildSmsHref(f.recipientMobile, txt)}
                            className="inline-flex min-h-[34px] items-center rounded-lg bg-[#E9F3EF] px-2.5 text-[11px] font-semibold text-[#0F5C46]"
                          >
                            SMS
                          </a>
                          <a
                            href={buildWhatsAppHref(f.recipientMobile, txt)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[34px] items-center rounded-lg bg-[#E8F5ED] px-2.5 text-[11px] font-semibold text-[#1A7F4B]"
                          >
                            WA
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            <button
              type="button"
              onClick={() => handleCopy('reminder', reminderState.message)}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#DEE6E2] bg-white px-4 text-sm font-semibold text-[#11221C]"
            >
              {copiedKey === 'reminder' ? (
                <>
                  <Check className="h-4 w-4 text-[#0F5C46]" />
                  <span>কপি হয়েছে</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  <span>নোটিশ কপি করুন</span>
                </>
              )}
            </button>
          </div>
        )}
      </BottomSheet>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="কিস্তি কর্তন / বাতিল"
        message={`"${deleteTarget?.recipientName ?? ''}"-এর ${formatBDT(deleteTarget?.totalAmount ?? 0)} টাকার কিস্তি কর্তন করলে বকেয়া পুনরায় সমন্বয় হবে এবং সদস্যকে কর্তনের SMS / নোটিশ পাঠানো হবে।`}
        confirmLabel="কর্তন করুন ও SMS দিন"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
