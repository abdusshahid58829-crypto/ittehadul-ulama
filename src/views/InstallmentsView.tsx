import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Plus, Trash2 } from 'lucide-react';
import type { InstallmentPayment, QarzInvestment } from '../types';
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
import { BottomSheet } from '../components/BottomSheet';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface InstallmentsViewProps {
  societyName: string;
  facilities: QarzInvestment[];
  installments: InstallmentPayment[];
  canWrite: boolean;
  preselectedFacilityId?: string | null;
  onConsumePreselect?: () => void;
  onRecordInstallment: (payment: InstallmentPayment) => void;
  onDeleteInstallment: (id: string) => void;
}

export function InstallmentsView({
  societyName,
  facilities,
  installments,
  canWrite,
  preselectedFacilityId,
  onConsumePreselect,
  onRecordInstallment,
  onDeleteInstallment,
}: InstallmentsViewProps) {
  const [tab, setTab] = useState<'active' | 'history'>('active');
  const [formOpen, setFormOpen] = useState(false);

  const [facilityId, setFacilityId] = useState('');
  const [principalPart, setPrincipalPart] = useState('');
  const [profitPart, setProfitPart] = useState('0');
  const [date, setDate] = useState(getTodayISO());
  const [method, setMethod] = useState<'cash' | 'bkash' | 'nagad' | 'bank'>('cash');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [receipt, setReceipt] = useState<InstallmentPayment | null>(null);
  const [copied, setCopied] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<InstallmentPayment | null>(null);

  const activeFacilities = useMemo(
    () => facilities.filter((f) => f.status === 'active'),
    [facilities]
  );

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
    onRecordInstallment(payment);
    setFormOpen(false);
    setReceipt(payment);
  };

  const totalCollected = installments.reduce((s, i) => s + i.totalAmount, 0);
  const totalRemaining = activeFacilities.reduce(
    (s, f) => s + Math.max(0, f.totalRepayable - (f.paidPrincipal + f.paidProfit)),
    0
  );

  const handleCopyReceipt = async (p: InstallmentPayment) => {
    const txt = [
      societyName,
      'কিস্তি আদায় ও পরিশোধের রশিদ',
      `রশিদ নং: ${p.receiptNo}`,
      `নাম: ${p.recipientName}`,
      `কিস্তি নং: ${toBnDigits(p.installmentNo)}`,
      `আসল: ${formatBDT(p.principalPart)}`,
      p.profitPart > 0 ? `মুনাফা: ${formatBDT(p.profitPart)}` : null,
      `মোট জমা: ${formatBDT(p.totalAmount)}`,
      `মাধ্যম: ${getPaymentMethodLabel(p.method)}`,
      `তারিখ: ${formatDateBn(p.date)}`,
    ]
      .filter(Boolean)
      .join('\n');
    const ok = await copyTextSafe(txt);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#11221C] sm:text-2xl">কিস্তি আদায় ও পরিশোধ</h1>
          <p className="mt-0.5 text-sm text-[#52645D]">
            চলমান কর্জে হাসানা ও বিনিয়োগের কিস্তি জমা এবং বকেয়া হিসাব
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
                  f.totalRepayable > 0 ? Math.min(100, Math.round((paid / f.totalRepayable) * 100)) : 0;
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
                        <button
                          type="button"
                          onClick={() => openCollect(f)}
                          className="min-h-[44px] shrink-0 whitespace-nowrap rounded-xl bg-[#0F5C46] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0B4736]"
                        >
                          কিস্তি জমা নিন
                        </button>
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
                .map((p) => (
                  <div
                    key={p.id}
                    className="flex items-start justify-between gap-3 px-4 py-3.5 sm:px-5"
                  >
                    <button
                      type="button"
                      onClick={() => setReceipt(p)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate text-[15px] font-semibold text-[#11221C]">
                        {p.recipientName} — কিস্তি #{toBnDigits(p.installmentNo)}
                      </p>
                      <p className="mt-0.5 text-xs text-[#52645D] tabular-nums">
                        {p.receiptNo} <span aria-hidden="true">·</span> আসল {formatBDT(p.principalPart)}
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
                          aria-label="মুছে ফেলুন"
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-[#6B7E77] hover:bg-[#FAEEEE] hover:text-[#9F2B2B]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
            )}
          </div>
        </div>
      )}

      {/* Collect Installment Sheet */}
      <BottomSheet
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title="কিস্তি আদায় ও পরিশোধ"
        subtitle="জমা হওয়ার সাথে সাথে বকেয়া ও আয়-ব্যয় হিসাব হালনাগাদ হবে"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-[#E5C1C1] bg-[#FAEEEE] px-3.5 py-2.5 text-sm text-[#9F2B2B]">
              {formError}
            </div>
          )}

          <div>
            <label className="mb-1 block text-sm font-medium text-[#11221C]">অ্যাকাউন্ট নির্বাচন করুন *</label>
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
                    String(Math.min(remP, Math.round(f.principalAmount / Math.max(1, f.installmentCount))))
                  );
                  setProfitPart(
                    f.type === 'qarz'
                      ? '0'
                      : String(Math.min(remPr, Math.round(f.expectedProfit / Math.max(1, f.installmentCount))))
                  );
                }
              }}
              className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] bg-white px-3.5 text-sm"
            >
              {activeFacilities.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.recipientName} — বাকি {formatBDT(Math.max(0, f.totalRepayable - f.paidPrincipal - f.paidProfit))}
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

          <button
            type="submit"
            className="min-h-[48px] w-full rounded-xl bg-[#0F5C46] px-4 text-sm font-semibold text-white hover:bg-[#0B4736]"
          >
            কিস্তি জমা সংরক্ষণ করুন
          </button>
        </form>
      </BottomSheet>

      {/* Receipt Preview */}
      <BottomSheet
        open={Boolean(receipt)}
        onClose={() => setReceipt(null)}
        title="কিস্তি আদায় রশিদ"
        subtitle={receipt?.receiptNo}
      >
        {receipt && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#DEE6E2] bg-[#F8FBFA] p-4 text-sm">
              <p className="text-center text-base font-bold text-[#0F5C46]">{societyName}</p>
              <p className="mt-0.5 text-center text-xs text-[#52645D]">কিস্তি আদায় ও পরিশোধের রশিদ</p>
              <div className="mt-4 divide-y divide-[#E3ECE8]">
                <div className="flex justify-between py-2">
                  <span className="text-[#52645D]">রশিদ নং</span>
                  <span className="font-mono font-medium">{receipt.receiptNo}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-[#52645D]">নাম</span>
                  <span className="font-semibold">{receipt.recipientName}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-[#52645D]">আসল</span>
                  <span className="font-mono tabular-nums">{formatBDT(receipt.principalPart)}</span>
                </div>
                {receipt.profitPart > 0 && (
                  <div className="flex justify-between py-2">
                    <span className="text-[#52645D]">মুনাফা</span>
                    <span className="font-mono tabular-nums">{formatBDT(receipt.profitPart)}</span>
                  </div>
                )}
                <div className="flex justify-between py-2.5 text-base font-bold">
                  <span>মোট জমা</span>
                  <span className="font-mono text-[#0F5C46] tabular-nums">
                    {formatBDT(receipt.totalAmount)}
                  </span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleCopyReceipt(receipt)}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F5C46] px-4 text-sm font-semibold text-white hover:bg-[#0B4736]"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              <span>{copied ? 'রশিদ কপি হয়েছে' : 'রশিদ কপি করুন'}</span>
            </button>
          </div>
        )}
      </BottomSheet>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="কিস্তি মুছে ফেলুন"
        message={`"${deleteTarget?.recipientName ?? ''}"-এর ${formatBDT(deleteTarget?.totalAmount ?? 0)} টাকার কিস্তি মুছে দিলে বকেয়া পুনরায় সমন্বয় করা হবে।`}
        confirmLabel="মুছে ফেলুন"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteInstallment(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
