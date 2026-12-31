import React, { useMemo, useState } from 'react';
import { ArrowRight, Plus, Trash2 } from 'lucide-react';
import type { FacilityType, Member, QarzInvestment } from '../types';
import {
  formatBDT,
  formatDateBn,
  generateId,
  getTodayISO,
  normalizeDigits,
  parsePositiveNumber,
  toBnDigits,
} from '../lib/format';
import { BottomSheet } from '../components/BottomSheet';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface InvestmentsViewProps {
  members: Member[];
  facilities: QarzInvestment[];
  canWrite: boolean;
  onAddFacility: (facility: QarzInvestment) => void;
  onDeleteFacility: (id: string) => void;
  onJumpToInstallment: (facilityId: string) => void;
}

export function InvestmentsView({
  members,
  facilities,
  canWrite,
  onAddFacility,
  onDeleteFacility,
  onJumpToInstallment,
}: InvestmentsViewProps) {
  const [filterType, setFilterType] = useState<'all' | FacilityType>('all');
  const [formOpen, setFormOpen] = useState(false);

  const [type, setType] = useState<FacilityType>('qarz');
  const [memberId, setMemberId] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [recipientMobile, setRecipientMobile] = useState('');
  const [purpose, setPurpose] = useState('');
  const [principalInput, setPrincipalInput] = useState('');
  const [profitRateInput, setProfitRateInput] = useState('0');
  const [installmentCountInput, setInstallmentCountInput] = useState('10');
  const [startDate, setStartDate] = useState(getTodayISO());
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 10);
    return d.toISOString().slice(0, 10);
  });
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<QarzInvestment | null>(null);

  const principalNum = parsePositiveNumber(principalInput);
  const rateNum = type === 'qarz' ? 0 : parsePositiveNumber(profitRateInput);
  const countNum = Math.max(1, Math.round(parsePositiveNumber(installmentCountInput) || 1));
  const expectedProfit = Math.round((principalNum * rateNum) / 100);
  const totalRepayable = principalNum + expectedProfit;
  const perInstallment = countNum > 0 ? Math.ceil(totalRepayable / countNum) : totalRepayable;

  const filtered = useMemo(() => {
    return facilities
      .filter((f) => filterType === 'all' || f.type === filterType)
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === 'active' ? -1 : 1;
        return b.startDate.localeCompare(a.startDate);
      });
  }, [facilities, filterType]);

  const totals = useMemo(() => {
    const qarzTotal = facilities
      .filter((f) => f.type === 'qarz')
      .reduce((s, f) => s + f.principalAmount, 0);
    const invTotal = facilities
      .filter((f) => f.type === 'investment')
      .reduce((s, f) => s + f.principalAmount, 0);
    const expectedProfitAll = facilities.reduce((s, f) => s + f.expectedProfit, 0);
    const paidProfitAll = facilities.reduce((s, f) => s + f.paidProfit, 0);
    return { qarzTotal, invTotal, expectedProfitAll, paidProfitAll };
  }, [facilities]);

  const openCreate = (presetType: FacilityType) => {
    if (!canWrite) return;
    setType(presetType);
    setMemberId('');
    setRecipientName('');
    setRecipientMobile('');
    setPurpose('');
    setPrincipalInput('');
    setProfitRateInput(presetType === 'qarz' ? '0' : '12');
    setInstallmentCountInput('10');
    setStartDate(getTodayISO());
    setNotes('');
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite) return;
    setFormError(null);
    const selectedMem = members.find((m) => m.id === memberId);
    const finalName = selectedMem ? selectedMem.name : recipientName.trim();
    const finalMobile = selectedMem
      ? selectedMem.mobile
      : normalizeDigits(recipientMobile.trim());

    if (!finalName) return setFormError('গ্রহীতার নাম নির্বাচন করুন অথবা লিখুন।');
    if (finalMobile.length < 10) return setFormError('গ্রহীতার সঠিক মোবাইল নম্বর দিন।');
    if (!purpose.trim()) return setFormError('উদ্দেশ্য বা প্রকল্পের বিবরণ লিখুন।');
    if (principalNum <= 0) return setFormError('সঠিক মূল টাকার পরিমাণ লিখুন।');

    const newFacility: QarzInvestment = {
      id: generateId('fac'),
      memberId: selectedMem?.id,
      ownerUid: selectedMem?.ownerUid,
      recipientName: finalName,
      recipientMobile: finalMobile,
      type,
      purpose: purpose.trim(),
      principalAmount: principalNum,
      profitRatePercent: rateNum,
      expectedProfit,
      totalRepayable,
      paidPrincipal: 0,
      paidProfit: 0,
      installmentCount: countNum,
      installmentAmount: perInstallment,
      startDate: startDate || getTodayISO(),
      dueDate: dueDate || getTodayISO(),
      status: 'active',
      notes: notes.trim() || undefined,
    };

    onAddFacility(newFacility);
    setFormOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#11221C] sm:text-2xl">কর্জে হাসানা, বিনিয়োগ ও মুনাফা</h1>
          <p className="mt-0.5 text-sm text-[#52645D]">
            সুদমুক্ত কল্যাণ ঋণ এবং হালাল মুনাফাভিত্তিক বিনিয়োগের পূর্ণ হিসাব
          </p>
        </div>
        {canWrite && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openCreate('qarz')}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#DEE6E2] bg-white px-3.5 py-2 text-sm font-semibold text-[#11221C] hover:bg-[#EEF3F1] sm:flex-none"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>কর্জে হাসানা</span>
            </button>
            <button
              type="button"
              onClick={() => openCreate('investment')}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#0F5C46] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0B4736] sm:flex-none"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>নতুন বিনিয়োগ</span>
            </button>
          </div>
        )}
      </div>

      {/* Summary metrics */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#DEE6E2] bg-white p-4">
          <p className="text-xs text-[#52645D]">মোট কর্জে হাসানা</p>
          <p className="mt-1.5 font-mono text-xl font-semibold text-[#11221C] tabular-nums">
            {formatBDT(totals.qarzTotal)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#DEE6E2] bg-white p-4">
          <p className="text-xs text-[#52645D]">মোট বিনিয়োগ (আসল)</p>
          <p className="mt-1.5 font-mono text-xl font-semibold text-[#11221C] tabular-nums">
            {formatBDT(totals.invTotal)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#DEE6E2] bg-white p-4">
          <p className="text-xs text-[#52645D]">প্রত্যাশিত মুনাফা</p>
          <p className="mt-1.5 font-mono text-xl font-semibold text-[#0F5C46] tabular-nums">
            {formatBDT(totals.expectedProfitAll)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#DEE6E2] bg-white p-4">
          <p className="text-xs text-[#52645D]">আদায়কৃত মুনাফা</p>
          <p className="mt-1.5 font-mono text-xl font-semibold text-[#0F5C46] tabular-nums">
            {formatBDT(totals.paidProfitAll)}
          </p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="inline-flex items-center gap-1 rounded-xl bg-[#E7EEEB] p-1">
        {(
          [
            { id: 'all', label: 'সকল' },
            { id: 'qarz', label: 'কর্জে হাসানা' },
            { id: 'investment', label: 'বিনিয়োগ ও মুনাফা' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilterType(item.id)}
            className={`min-h-[40px] rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors sm:text-sm ${
              filterType === item.id
                ? 'bg-white text-[#11221C] shadow-xs'
                : 'text-[#52645D] hover:text-[#11221C]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Facility list */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#DEE6E2] bg-white p-10 text-center text-sm text-[#52645D]">
          এই বিভাগে এখনো কোনো রেকর্ড নেই।
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filtered.map((f) => {
            const totalPaid = f.paidPrincipal + f.paidProfit;
            const remaining = Math.max(0, f.totalRepayable - totalPaid);
            const pct = f.totalRepayable > 0 ? Math.min(100, Math.round((totalPaid / f.totalRepayable) * 100)) : 0;

            return (
              <div
                key={f.id}
                className="flex flex-col justify-between rounded-2xl border border-[#DEE6E2] bg-white p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#52645D]">
                        {f.type === 'qarz' ? 'কর্জে হাসানা (সুদমুক্ত)' : `মুদারাবা বিনিয়োগ · ${toBnDigits(f.profitRatePercent)}% মুনাফা`}{' '}
                        <span aria-hidden="true">·</span>{' '}
                        {f.status === 'completed' ? 'পরিশোধিত' : 'চলমান'}
                      </p>
                      <h3 className="mt-1 truncate text-base font-bold text-[#11221C]">
                        {f.recipientName}
                      </h3>
                      <p className="mt-0.5 text-sm text-[#3D4F49]">{f.purpose}</p>
                    </div>
                    {canWrite && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(f)}
                        aria-label="মুছে ফেলুন"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#6B7E77] hover:bg-[#FAEEEE] hover:text-[#9F2B2B]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-3 border-t border-[#E9EFEC] pt-3.5 text-xs">
                    <div>
                      <p className="text-[#52645D]">মূল টাকা</p>
                      <p className="mt-0.5 font-mono text-sm font-semibold text-[#11221C] tabular-nums">
                        {formatBDT(f.principalAmount)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#52645D]">
                        {f.type === 'qarz' ? 'মোট পরিশোধিত' : 'মুনাফা (আদায়/লক্ষ্য)'}
                      </p>
                      <p className="mt-0.5 font-mono text-sm font-semibold text-[#0F5C46] tabular-nums">
                        {f.type === 'qarz'
                          ? formatBDT(f.paidPrincipal)
                          : `${formatBDT(f.paidProfit, false)} / ${formatBDT(f.expectedProfit)}`}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[#52645D]">বাকি আছে</p>
                      <p className="mt-0.5 font-mono text-sm font-semibold text-[#A14F0B] tabular-nums">
                        {formatBDT(remaining)}
                      </p>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="mt-3.5">
                    <div className="flex justify-between text-[11px] text-[#52645D] tabular-nums">
                      <span>পরিশোধের অগ্রগতি: {toBnDigits(pct)}%</span>
                      <span>
                        কিস্তি: {toBnDigits(f.installmentCount)} × {formatBDT(f.installmentAmount)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#E9EFEC]">
                      <div
                        className="h-full rounded-full bg-[#0F5C46] transition-transform"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[#E9EFEC] pt-3.5">
                  <p className="text-xs text-[#52645D]">
                    শুরু: {formatDateBn(f.startDate)}
                  </p>
                  {canWrite && f.status === 'active' && (
                    <button
                      type="button"
                      onClick={() => onJumpToInstallment(f.id)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#E9F3EF] px-3 py-1.5 text-xs font-semibold text-[#0F5C46] hover:bg-[#DCEBE5]"
                    >
                      <span>কিস্তি নিন</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Qarz-e-Hasana / Investment Sheet */}
      <BottomSheet
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={type === 'qarz' ? 'নতুন কর্জে হাসানা প্রদান' : 'নতুন বিনিয়োগ ও মুনাফা চুক্তি'}
        subtitle="বিতরণের সাথে সাথে আয়-ব্যয়ের হিসাবে ব্যয় হিসেবে যুক্ত হবে"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-[#E5C1C1] bg-[#FAEEEE] px-3.5 py-2.5 text-sm text-[#9F2B2B]">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#E7EEEB] p-1">
            <button
              type="button"
              onClick={() => {
                setType('qarz');
                setProfitRateInput('0');
              }}
              className={`min-h-[40px] rounded-lg text-sm font-semibold ${
                type === 'qarz' ? 'bg-white text-[#11221C] shadow-xs' : 'text-[#52645D]'
              }`}
            >
              কর্জে হাসানা (০%)
            </button>
            <button
              type="button"
              onClick={() => {
                setType('investment');
                if (profitRateInput === '0') setProfitRateInput('12');
              }}
              className={`min-h-[40px] rounded-lg text-sm font-semibold ${
                type === 'investment' ? 'bg-white text-[#11221C] shadow-xs' : 'text-[#52645D]'
              }`}
            >
              বিনিয়োগ ও মুনাফা
            </button>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-[#11221C]">সদস্য নির্বাচন (অথবা নিচে নাম লিখুন)</label>
            <select
              value={memberId}
              onChange={(e) => {
                const id = e.target.value;
                setMemberId(id);
                const m = members.find((item) => item.id === id);
                if (m) {
                  setRecipientName(m.name);
                  setRecipientMobile(m.mobile);
                }
              }}
              className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] bg-white px-3.5 text-sm text-[#11221C]"
            >
              <option value="">— নির্বাচন করুন / বহিরাগত গ্রহীতা —</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.memberNo} — {m.name}
                </option>
              ))}
            </select>
          </div>

          {!memberId && (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium text-[#11221C]">গ্রহীতার নাম *</label>
                <input
                  type="text"
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] px-3.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-[#11221C]">মোবাইল নম্বর *</label>
                <input
                  type="tel"
                  value={recipientMobile}
                  onChange={(e) => setRecipientMobile(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] px-3.5 font-mono text-sm tabular-nums"
                />
              </div>
            </div>
          )}

          <div>
            <label className="mb-1 block text-sm font-medium text-[#11221C]">
              {type === 'qarz' ? 'কর্জে হাসানার উদ্দেশ্য *' : 'ব্যবসা বা প্রকল্পের বিবরণ *'}
            </label>
            <input
              type="text"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder={type === 'qarz' ? 'যেমন: জরুরি চিকিৎসা বা শিক্ষা সহায়তা' : 'যেমন: মৌসুমি খাদ্যপণ্য ব্যবসা'}
              className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] px-3.5 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-[#11221C]">মূল টাকা (৳) *</label>
              <input
                type="text"
                inputMode="numeric"
                value={principalInput}
                onChange={(e) => setPrincipalInput(e.target.value)}
                placeholder="20000"
                className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] px-3.5 font-mono text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-[#11221C]">
                মুনাফার হার (%)
              </label>
              <input
                type="text"
                inputMode="decimal"
                disabled={type === 'qarz'}
                value={type === 'qarz' ? '0' : profitRateInput}
                onChange={(e) => setProfitRateInput(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] px-3.5 font-mono text-sm tabular-nums disabled:bg-[#F3F6F5] disabled:text-[#7E908A]"
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="mb-1 block text-sm font-medium text-[#11221C]">মোট কিস্তি সংখ্যা</label>
              <input
                type="text"
                inputMode="numeric"
                value={installmentCountInput}
                onChange={(e) => setInstallmentCountInput(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] px-3.5 font-mono text-sm tabular-nums"
              />
            </div>
          </div>

          {/* Live calculator preview */}
          <div className="rounded-xl border border-[#DCE6E1] bg-[#F5F9F7] p-3.5 text-sm">
            <div className="flex justify-between py-1">
              <span className="text-[#52645D]">প্রত্যাশিত মুনাফা</span>
              <span className="font-mono font-semibold text-[#0F5C46] tabular-nums">
                {formatBDT(expectedProfit)}
              </span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-[#52645D]">মোট ফেরতযোগ্য</span>
              <span className="font-mono font-semibold text-[#11221C] tabular-nums">
                {formatBDT(totalRepayable)}
              </span>
            </div>
            <div className="flex justify-between border-t border-[#DCE6E1] pt-1.5">
              <span className="text-[#52645D]">প্রতি কিস্তির পরিমাণ</span>
              <span className="font-mono font-bold text-[#0F5C46] tabular-nums">
                {formatBDT(perInstallment)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="mb-1 block text-sm font-medium text-[#11221C]">বিতরণের তারিখ</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-[#11221C]">সমাপ্তির সম্ভাব্য তারিখ</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] px-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-[#11221C]">চুক্তি / মন্তব্য (ঐচ্ছিক)</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="শর্তাবলী বা জামিনদারের তথ্য"
              className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] px-3.5 text-sm"
            />
          </div>

          <button
            type="submit"
            className="min-h-[48px] w-full rounded-xl bg-[#0F5C46] px-4 text-sm font-semibold text-white hover:bg-[#0B4736]"
          >
            অনুমোদন ও সংরক্ষণ করুন
          </button>
        </form>
      </BottomSheet>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="রেকর্ড মুছে ফেলুন"
        message={`"${deleteTarget?.recipientName ?? ''}"-এর ${formatBDT(deleteTarget?.principalAmount ?? 0)} টাকার চুক্তি এবং এর সাথে যুক্ত ব্যয় এন্ট্রি মুছে যাবে।`}
        confirmLabel="মুছে ফেলুন"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteFacility(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
