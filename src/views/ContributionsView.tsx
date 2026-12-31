import React, { useMemo, useState } from 'react';
import { Check, Copy, Plus, Trash2 } from 'lucide-react';
import type { Contribution, ContributionKind, Member } from '../types';
import {
  copyTextSafe,
  formatBDT,
  formatDateBn,
  formatMonthBn,
  generateId,
  generateReceiptNo,
  getCurrentMonthISO,
  getPaymentMethodLabel,
  getTodayISO,
  parsePositiveNumber,
  toBnDigits,
} from '../lib/format';
import { BottomSheet } from '../components/BottomSheet';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface ContributionsViewProps {
  societyName: string;
  members: Member[];
  contributions: Contribution[];
  canWrite: boolean;
  onAddContribution: (entry: Contribution) => void;
  onDeleteContribution: (id: string) => void;
}

export function ContributionsView({
  societyName,
  members,
  contributions,
  canWrite,
  onAddContribution,
  onDeleteContribution,
}: ContributionsViewProps) {
  const [tab, setTab] = useState<'monthly_status' | 'monthly_due' | 'donation'>('monthly_status');
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthISO());

  const [formOpen, setFormOpen] = useState(false);
  const [kind, setKind] = useState<ContributionKind>('monthly_due');
  const [memberId, setMemberId] = useState('');
  const [customName, setCustomName] = useState('');
  const [month, setMonth] = useState(getCurrentMonthISO());
  const [amount, setAmount] = useState('1000');
  const [date, setDate] = useState(getTodayISO());
  const [method, setMethod] = useState<'cash' | 'bkash' | 'nagad' | 'bank'>('cash');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [receipt, setReceipt] = useState<Contribution | null>(null);
  const [copied, setCopied] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Contribution | null>(null);

  const activeMembers = useMemo(
    () => members.filter((m) => m.status === 'active'),
    [members]
  );

  const monthDuesTotal = useMemo(
    () =>
      contributions
        .filter((c) => c.kind === 'monthly_due' && c.month === selectedMonth)
        .reduce((s, c) => s + c.amount, 0),
    [contributions, selectedMonth]
  );

  const totalDonations = useMemo(
    () =>
      contributions
        .filter((c) => c.kind === 'donation')
        .reduce((s, c) => s + c.amount, 0),
    [contributions]
  );

  const paidMemberIdsForMonth = useMemo(() => {
    const map = new Map<string, Contribution>();
    contributions.forEach((c) => {
      if (c.kind === 'monthly_due' && c.month === selectedMonth && c.memberId) {
        map.set(c.memberId, c);
      }
    });
    return map;
  }, [contributions, selectedMonth]);

  const paidCount = activeMembers.filter((m) => paidMemberIdsForMonth.has(m.id)).length;

  const openForm = (presetKind: ContributionKind, presetMember?: Member) => {
    if (!canWrite) return;
    setKind(presetKind);
    setMonth(selectedMonth);
    setDate(getTodayISO());
    setMethod('cash');
    setNote('');
    setFormError(null);
    if (presetMember) {
      setMemberId(presetMember.id);
      setCustomName(presetMember.name);
      setAmount(String(presetMember.monthlyDueAmount));
    } else if (presetKind === 'monthly_due' && activeMembers[0]) {
      setMemberId(activeMembers[0].id);
      setCustomName(activeMembers[0].name);
      setAmount(String(activeMembers[0].monthlyDueAmount));
    } else {
      setMemberId('');
      setCustomName('');
      setAmount('');
    }
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite) return;
    setFormError(null);
    const parsedAmount = parsePositiveNumber(amount);
    if (parsedAmount <= 0) return setFormError('সঠিক টাকার পরিমাণ লিখুন।');

    const selectedMem = members.find((m) => m.id === memberId);
    const donorName = selectedMem ? selectedMem.name : customName.trim();
    if (!donorName) return setFormError('সদস্য বা দাতার নাম নির্বাচন করুন / লিখুন।');

    const entry: Contribution = {
      id: generateId('con'),
      memberId: selectedMem?.id,
      ownerUid: selectedMem?.ownerUid,
      memberName: donorName,
      kind,
      month: month || getCurrentMonthISO(),
      amount: parsedAmount,
      date: date || getTodayISO(),
      method,
      note: note.trim() || undefined,
      receiptNo: generateReceiptNo(kind === 'monthly_due' ? 'CD' : 'DN'),
    };
    onAddContribution(entry);
    setFormOpen(false);
    setReceipt(entry);
  };

  const handleCopyReceipt = async (c: Contribution) => {
    const txt = [
      societyName,
      c.kind === 'monthly_due' ? 'মাসিক চাঁদা আদায়ের রশিদ' : 'অনুদান গ্রহণের রশিদ',
      `রশিদ নং: ${c.receiptNo}`,
      `নাম: ${c.memberName}`,
      c.kind === 'monthly_due' ? `মাস: ${formatMonthBn(c.month)}` : null,
      `পরিমাণ: ${formatBDT(c.amount)}`,
      `মাধ্যম: ${getPaymentMethodLabel(c.method)}`,
      `তারিখ: ${formatDateBn(c.date)}`,
      c.note ? `মন্তব্য: ${c.note}` : null,
    ]
      .filter(Boolean)
      .join('\n');
    const ok = await copyTextSafe(txt);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const listToRender = useMemo(() => {
    const targetKind = tab === 'donation' ? 'donation' : 'monthly_due';
    return [...contributions]
      .filter((c) => c.kind === targetKind)
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  }, [contributions, tab]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#11221C] sm:text-2xl">মাসিক চাঁদা ও অনুদান</h1>
          <p className="mt-0.5 text-sm text-[#52645D]">
            {formatMonthBn(selectedMonth)} — পরিশোধিত {toBnDigits(paidCount)} / {toBnDigits(activeMembers.length)} জন
          </p>
        </div>
        {canWrite && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openForm('donation')}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#DEE6E2] bg-white px-3.5 py-2 text-sm font-semibold text-[#11221C] hover:bg-[#EEF3F1] sm:flex-none"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>অনুদান</span>
            </button>
            <button
              type="button"
              onClick={() => openForm('monthly_due')}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#0F5C46] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0B4736] sm:flex-none"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>চাঁদা আদায়</span>
            </button>
          </div>
        )}
      </div>

      {/* Summary row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#DEE6E2] bg-white p-4">
          <p className="text-xs text-[#52645D]">নির্বাচিত মাসের চাঁদা</p>
          <p className="mt-1.5 font-mono text-xl font-semibold text-[#0F5C46] tabular-nums sm:text-2xl">
            {formatBDT(monthDuesTotal)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#DEE6E2] bg-white p-4">
          <p className="text-xs text-[#52645D]">মোট সংগৃহীত অনুদান</p>
          <p className="mt-1.5 font-mono text-xl font-semibold text-[#11221C] tabular-nums sm:text-2xl">
            {formatBDT(totalDonations)}
          </p>
        </div>
        <div className="col-span-2 rounded-2xl border border-[#DEE6E2] bg-white p-4 sm:col-span-1">
          <label htmlFor="due-month-picker" className="block text-xs text-[#52645D]">
            মাস নির্বাচন করুন
          </label>
          <input
            id="due-month-picker"
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="mt-1.5 min-h-[40px] w-full rounded-lg border border-[#D4DFDA] px-3 text-sm font-medium text-[#11221C]"
          />
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex w-full items-center gap-1 rounded-xl bg-[#E7EEEB] p-1 sm:w-auto">
        {(
          [
            { id: 'monthly_status', label: 'মাসিক তালিকা' },
            { id: 'monthly_due', label: 'চাঁদার রশিদ' },
            { id: 'donation', label: 'অনুদান তালিকা' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`min-h-[40px] flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors sm:flex-none sm:px-4 sm:text-sm ${
              tab === item.id
                ? 'bg-white text-[#11221C] shadow-xs'
                : 'text-[#52645D] hover:text-[#11221C]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'monthly_status' ? (
        <div className="overflow-hidden rounded-2xl border border-[#DEE6E2] bg-white">
          <div className="divide-y divide-[#E9EFEC]">
            {activeMembers.length === 0 ? (
              <p className="p-8 text-center text-sm text-[#52645D]">কোনো সক্রিয় সদস্য নেই।</p>
            ) : (
              activeMembers.map((m) => {
                const paid = paidMemberIdsForMonth.get(m.id);
                return (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-semibold text-[#11221C]">{m.name}</p>
                      <p className="mt-0.5 text-xs text-[#52645D] tabular-nums">
                        {m.memberNo} <span aria-hidden="true">·</span> নির্ধারিত {formatBDT(m.monthlyDueAmount)}
                        {paid ? (
                          <>
                            {' '}
                            <span aria-hidden="true">·</span> পরিশোধিত {formatDateBn(paid.date)}
                          </>
                        ) : null}
                      </p>
                    </div>
                    {paid ? (
                      <button
                        type="button"
                        onClick={() => setReceipt(paid)}
                        className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#E9F3EF] px-3.5 py-2 text-xs font-semibold text-[#0F5C46] hover:bg-[#DCEBE5]"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>রশিদ</span>
                      </button>
                    ) : canWrite ? (
                      <button
                        type="button"
                        onClick={() => openForm('monthly_due', m)}
                        className="min-h-[40px] shrink-0 whitespace-nowrap rounded-xl bg-[#0F5C46] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0B4736]"
                      >
                        আদায় করুন
                      </button>
                    ) : (
                      <span className="shrink-0 whitespace-nowrap rounded-xl bg-[#FBF3E7] px-3 py-1.5 text-xs font-semibold text-[#A14F0B]">
                        বকেয়া
                      </span>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#DEE6E2] bg-white">
          <div className="divide-y divide-[#E9EFEC]">
            {listToRender.length === 0 ? (
              <p className="p-8 text-center text-sm text-[#52645D]">এখনো কোনো রেকর্ড যুক্ত হয়নি।</p>
            ) : (
              listToRender.map((c) => (
                <div
                  key={c.id}
                  className="flex items-start justify-between gap-3 px-4 py-3.5 sm:px-5"
                >
                  <button
                    type="button"
                    onClick={() => setReceipt(c)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="truncate text-[15px] font-semibold text-[#11221C]">
                      {c.memberName}
                    </p>
                    <p className="mt-0.5 text-xs text-[#52645D]">
                      {c.receiptNo} <span aria-hidden="true">·</span>{' '}
                      {c.kind === 'monthly_due' ? formatMonthBn(c.month) : 'অনুদান'}{' '}
                      <span aria-hidden="true">·</span> {formatDateBn(c.date)}{' '}
                      <span aria-hidden="true">·</span> {getPaymentMethodLabel(c.method)}
                    </p>
                    {c.note && <p className="mt-1 text-xs text-[#3D4F49]">{c.note}</p>}
                  </button>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="font-mono text-sm font-semibold text-[#0F5C46] tabular-nums">
                      {formatBDT(c.amount)}
                    </span>
                    {canWrite && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(c)}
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

      {/* Add Due / Donation Modal */}
      <BottomSheet
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={kind === 'monthly_due' ? 'মাসিক চাঁদা আদায়' : 'অনুদান গ্রহণ'}
        subtitle="সংরক্ষণের সাথে সাথে আয়-ব্যয়ের হিসাবেও যুক্ত হবে"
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
              onClick={() => setKind('monthly_due')}
              className={`min-h-[40px] rounded-lg text-sm font-semibold ${
                kind === 'monthly_due' ? 'bg-white text-[#11221C] shadow-xs' : 'text-[#52645D]'
              }`}
            >
              মাসিক চাঁদা
            </button>
            <button
              type="button"
              onClick={() => setKind('donation')}
              className={`min-h-[40px] rounded-lg text-sm font-semibold ${
                kind === 'donation' ? 'bg-white text-[#11221C] shadow-xs' : 'text-[#52645D]'
              }`}
            >
              অনুদান
            </button>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-[#11221C]">
              {kind === 'monthly_due' ? 'সদস্য নির্বাচন করুন *' : 'সদস্য (অথবা নিচে দাতার নাম লিখুন)'}
            </label>
            <select
              value={memberId}
              onChange={(e) => {
                const id = e.target.value;
                setMemberId(id);
                const found = members.find((m) => m.id === id);
                if (found) {
                  setCustomName(found.name);
                  if (kind === 'monthly_due') setAmount(String(found.monthlyDueAmount));
                }
              }}
              className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] bg-white px-3.5 text-sm text-[#11221C] focus:border-[#0F5C46]"
            >
              <option value="">— নির্বাচন করুন / বহিরাগত দাতা —</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.memberNo} — {m.name}
                </option>
              ))}
            </select>
          </div>

          {!memberId && (
            <div>
              <label className="mb-1 block text-sm font-medium text-[#11221C]">দাতা / ব্যক্তির নাম *</label>
              <input
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="যেমন: শুভাকাঙ্ক্ষী বা দাতার নাম"
                className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] px-3.5 text-sm text-[#11221C] focus:border-[#0F5C46]"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="mb-1 block text-sm font-medium text-[#11221C]">পরিমাণ (৳) *</label>
              <input
                type="text"
                inputMode="numeric"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="1000"
                className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] px-3.5 font-mono text-sm text-[#11221C] tabular-nums focus:border-[#0F5C46]"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-[#11221C]">কোন মাসের</label>
              <input
                type="month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] px-3 text-sm text-[#11221C] focus:border-[#0F5C46]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="mb-1 block text-sm font-medium text-[#11221C]">তারিখ</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] px-3 text-sm text-[#11221C] focus:border-[#0F5C46]"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-[#11221C]">পেমেন্ট মাধ্যম</label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value as 'cash' | 'bkash' | 'nagad' | 'bank')}
                className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] bg-white px-3 text-sm text-[#11221C] focus:border-[#0F5C46]"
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
              placeholder="যেমন: ট্রানজেকশন নম্বর বা উদ্দেশ্য"
              className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] px-3.5 text-sm text-[#11221C] focus:border-[#0F5C46]"
            />
          </div>

          <button
            type="submit"
            className="min-h-[48px] w-full rounded-xl bg-[#0F5C46] px-4 text-sm font-semibold text-white hover:bg-[#0B4736]"
          >
            সংরক্ষণ করুন ও রশিদ তৈরি করুন
          </button>
        </form>
      </BottomSheet>

      {/* Receipt Preview Sheet */}
      <BottomSheet
        open={Boolean(receipt)}
        onClose={() => setReceipt(null)}
        title="আদায় রশিদ"
        subtitle={receipt?.receiptNo}
      >
        {receipt && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#DEE6E2] bg-[#F8FBFA] p-4 text-sm">
              <p className="text-center text-base font-bold text-[#0F5C46]">{societyName}</p>
              <p className="mt-0.5 text-center text-xs text-[#52645D]">
                {receipt.kind === 'monthly_due' ? 'মাসিক চাঁদা আদায়ের রশিদ' : 'অনুদান গ্রহণের রশিদ'}
              </p>
              <div className="mt-4 divide-y divide-[#E3ECE8]">
                <div className="flex justify-between py-2">
                  <span className="text-[#52645D]">রশিদ নং</span>
                  <span className="font-mono font-medium text-[#11221C]">{receipt.receiptNo}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-[#52645D]">নাম</span>
                  <span className="font-semibold text-[#11221C]">{receipt.memberName}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-[#52645D]">মাস</span>
                  <span className="text-[#11221C]">{formatMonthBn(receipt.month)}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-[#52645D]">তারিখ</span>
                  <span className="text-[#11221C]">{formatDateBn(receipt.date)}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-[#52645D]">মাধ্যম</span>
                  <span className="text-[#11221C]">{getPaymentMethodLabel(receipt.method)}</span>
                </div>
                <div className="flex justify-between py-2.5 text-base font-bold">
                  <span className="text-[#11221C]">মোট পরিমাণ</span>
                  <span className="font-mono text-[#0F5C46] tabular-nums">{formatBDT(receipt.amount)}</span>
                </div>
              </div>
              {receipt.note && (
                <p className="mt-2 border-t border-[#E3ECE8] pt-2 text-xs text-[#52645D]">
                  মন্তব্য: {receipt.note}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => handleCopyReceipt(receipt)}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F5C46] px-4 text-sm font-semibold text-white hover:bg-[#0B4736]"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4" />
                  <span>রশিদ কপি হয়েছে</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  <span>SMS / WhatsApp-এর জন্য রশিদ কপি করুন</span>
                </>
              )}
            </button>
          </div>
        )}
      </BottomSheet>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="রেকর্ড মুছে ফেলুন"
        message={`"${deleteTarget?.memberName ?? ''}"-এর ${formatBDT(deleteTarget?.amount ?? 0)} টাকার রেকর্ড এবং এর সাথে যুক্ত আয়-ব্যয়ের এন্ট্রি মুছে যাবে।`}
        confirmLabel="মুছে ফেলুন"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteContribution(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
