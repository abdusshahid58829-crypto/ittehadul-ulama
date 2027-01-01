import React, { useMemo, useState } from 'react';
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
import type { Contribution, ContributionKind, Member, MemberAlert } from '../types';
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
import {
  buildBulkMonthlyDueReminderText,
  buildBulkSmsHref,
  buildContributionDeductionSmsText,
  buildContributionSmsText,
  buildMonthlyDueReminderText,
  buildSmsHref,
  buildWhatsAppHref,
  hasValidMobile,
  launchSms,
  loadAutoSmsPref,
  saveAutoSmsPref,
} from '../lib/sms';
import { BottomSheet } from '../components/BottomSheet';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface ContributionsViewProps {
  societyName: string;
  currentUserName: string;
  members: Member[];
  contributions: Contribution[];
  canWrite: boolean;
  onAddContribution: (entry: Contribution, memberMobile?: string) => void;
  onDeleteContribution: (id: string) => void;
  onSendAlerts: (alerts: MemberAlert[]) => Promise<void>;
}

interface ReminderState {
  mode: 'single' | 'bulk';
  members: Member[];
  message: string;
  savedInApp: boolean;
}

interface DeductionNoticeState {
  entry: Contribution;
  mobile: string;
  message: string;
}

export function ContributionsView({
  societyName,
  currentUserName,
  members,
  contributions,
  canWrite,
  onAddContribution,
  onDeleteContribution,
  onSendAlerts,
}: ContributionsViewProps) {
  const [tab, setTab] = useState<'monthly_status' | 'monthly_due' | 'donation'>('monthly_status');
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthISO());

  const [formOpen, setFormOpen] = useState(false);
  const [kind, setKind] = useState<ContributionKind>('monthly_due');
  const [memberId, setMemberId] = useState('');
  const [customName, setCustomName] = useState('');
  const [customMobile, setCustomMobile] = useState('');
  const [month, setMonth] = useState(getCurrentMonthISO());
  const [amount, setAmount] = useState('1000');
  const [date, setDate] = useState(getTodayISO());
  const [method, setMethod] = useState<'cash' | 'bkash' | 'nagad' | 'bank'>('cash');
  const [note, setNote] = useState('');
  const [autoSms, setAutoSms] = useState<boolean>(() => loadAutoSmsPref());
  const [formError, setFormError] = useState<string | null>(null);

  const [receipt, setReceipt] = useState<{ entry: Contribution; mobile: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Contribution | null>(null);
  const [deductionNotice, setDeductionNotice] = useState<DeductionNoticeState | null>(null);
  const [reminderState, setReminderState] = useState<ReminderState | null>(null);
  const [sendingReminder, setSendingReminder] = useState(false);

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

  const unpaidMembers = useMemo(
    () => activeMembers.filter((m) => !paidMemberIdsForMonth.has(m.id)),
    [activeMembers, paidMemberIdsForMonth]
  );

  const paidCount = activeMembers.length - unpaidMembers.length;

  const lookupMemberMobile = (c: Contribution): string => {
    if (!c.memberId) return '';
    return members.find((m) => m.id === c.memberId)?.mobile ?? '';
  };

  const toggleAutoSms = (checked: boolean) => {
    setAutoSms(checked);
    saveAutoSmsPref(checked);
  };

  const openForm = (presetKind: ContributionKind, presetMember?: Member) => {
    if (!canWrite) return;
    setKind(presetKind);
    setMonth(selectedMonth);
    setDate(getTodayISO());
    setMethod('cash');
    setNote('');
    setCustomMobile('');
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
    const donorMobile = selectedMem ? selectedMem.mobile : customMobile.trim();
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
    onAddContribution(entry, donorMobile);
    setFormOpen(false);
    setReceipt({ entry, mobile: donorMobile });

    if (autoSms && hasValidMobile(donorMobile)) {
      const smsText = buildContributionSmsText(societyName, entry);
      launchSms(donorMobile, smsText);
    }
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    const mobile = lookupMemberMobile(target);
    const smsText = buildContributionDeductionSmsText(societyName, target);
    setDeleteTarget(null);
    onDeleteContribution(target.id);
    setDeductionNotice({ entry: target, mobile, message: smsText });
    if (autoSms && hasValidMobile(mobile)) {
      launchSms(mobile, smsText);
    }
  };

  const handleCopy = async (key: string, txt: string) => {
    const ok = await copyTextSafe(txt);
    if (ok) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    }
  };

  const openOneClickReminder = async (targetMembers: Member[], mode: 'single' | 'bulk') => {
    if (!canWrite || targetMembers.length === 0) return;
    const message =
      mode === 'single'
        ? buildMonthlyDueReminderText(
            societyName,
            targetMembers[0].name,
            selectedMonth,
            targetMembers[0].monthlyDueAmount
          )
        : buildBulkMonthlyDueReminderText(societyName, selectedMonth);

    setReminderState({ mode, members: targetMembers, message, savedInApp: false });
    setSendingReminder(true);
    try {
      const today = getTodayISO();
      const alerts: MemberAlert[] = targetMembers.map((m) => ({
        id: generateId('alt'),
        memberId: m.id,
        ownerUid: m.ownerUid,
        memberName: m.name,
        memberMobile: m.mobile,
        kind: 'monthly_due_reminder',
        title: `${formatMonthBn(selectedMonth)} — বকেয়া চাঁদার নোটিশ`,
        message: buildMonthlyDueReminderText(
          societyName,
          m.name,
          selectedMonth,
          m.monthlyDueAmount
        ),
        monthOrRef: selectedMonth,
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

  const listToRender = useMemo(() => {
    const targetKind = tab === 'donation' ? 'donation' : 'monthly_due';
    return [...contributions]
      .filter((c) => c.kind === targetKind)
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  }, [contributions, tab]);

  const receiptSmsText = receipt ? buildContributionSmsText(societyName, receipt.entry) : '';

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#11221C] sm:text-2xl">মাসিক চাঁদা ও অনুদান</h1>
          <p className="mt-0.5 text-sm text-[#52645D]">
            {formatMonthBn(selectedMonth)} — পরিশোধিত {toBnDigits(paidCount)} /{' '}
            {toBnDigits(activeMembers.length)} জন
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

      {/* One-click Bulk Overdue Notice Banner */}
      {canWrite && tab === 'monthly_status' && unpaidMembers.length > 0 && (
        <div className="flex flex-col gap-3 rounded-2xl border border-[#EBD2AE] bg-[#FCF4E8] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 text-[#7A3B06]">
            <Bell className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="text-sm font-bold">
                {formatMonthBn(selectedMonth)} — {toBnDigits(unpaidMembers.length)} জন সদস্যের চাঁদা বকেয়া
              </p>
              <p className="mt-0.5 text-xs">
                এক ক্লিকে সবার অ্যাপে নোটিশ পাঠান ও মোবাইলে SMS / WhatsApp তৈরি করুন।
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void openOneClickReminder(unpaidMembers, 'bulk')}
            className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#A14F0B] px-4 text-xs font-semibold text-white hover:bg-[#874108]"
          >
            <Send className="h-3.5 w-3.5" />
            <span>সবাইকে নোটিশ ({toBnDigits(unpaidMembers.length)} জন)</span>
          </button>
        </div>
      )}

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
                        {m.memberNo} <span aria-hidden="true">·</span> নির্ধারিত{' '}
                        {formatBDT(m.monthlyDueAmount)}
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
                        onClick={() => setReceipt({ entry: paid, mobile: m.mobile })}
                        className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#E9F3EF] px-3.5 py-2 text-xs font-semibold text-[#0F5C46] hover:bg-[#DCEBE5]"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>রশিদ</span>
                      </button>
                    ) : canWrite ? (
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void openOneClickReminder([m], 'single')}
                          aria-label={`${m.name}-কে নোটিশ পাঠান`}
                          className="inline-flex min-h-[40px] items-center gap-1 whitespace-nowrap rounded-xl border border-[#EBD2AE] bg-[#FCF4E8] px-2.5 py-2 text-xs font-semibold text-[#A14F0B] hover:bg-[#F7E9D3]"
                        >
                          <Bell className="h-3.5 w-3.5" />
                          <span>নোটিশ</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openForm('monthly_due', m)}
                          className="min-h-[40px] whitespace-nowrap rounded-xl bg-[#0F5C46] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0B4736]"
                        >
                          আদায়
                        </button>
                      </div>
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
                    onClick={() => setReceipt({ entry: c, mobile: lookupMemberMobile(c) })}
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
                        aria-label="কর্তন / মুছে ফেলুন"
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
        subtitle="সংরক্ষণের সাথে সাথে আয়-ব্যয় হিসাব ও সদস্যের রশিদ তৈরি হবে"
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
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium text-[#11221C]">
                  দাতা / ব্যক্তির নাম *
                </label>
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="যেমন: শুভাকাঙ্ক্ষী বা দাতার নাম"
                  className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] px-3.5 text-sm text-[#11221C] focus:border-[#0F5C46]"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-[#11221C]">
                  মোবাইল নম্বর (ঐচ্ছিক)
                </label>
                <input
                  type="tel"
                  value={customMobile}
                  onChange={(e) => setCustomMobile(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] px-3.5 font-mono text-sm text-[#11221C] focus:border-[#0F5C46]"
                />
              </div>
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

          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[#D4DFDA] bg-[#F5F9F7] px-3.5 py-2.5 text-xs font-medium text-[#11221C]">
            <input
              type="checkbox"
              checked={autoSms}
              onChange={(e) => toggleAutoSms(e.target.checked)}
              className="h-4 w-4 accent-[#0F5C46]"
            />
            <span>টাকা যোগ / কর্তন করার সাথে সাথে ফোনের SMS অ্যাপ খুলবে</span>
          </label>

          <button
            type="submit"
            className="min-h-[48px] w-full rounded-xl bg-[#0F5C46] px-4 text-sm font-semibold text-white hover:bg-[#0B4736]"
          >
            সংরক্ষণ করুন ও রশিদ / SMS তৈরি করুন
          </button>
        </form>
      </BottomSheet>

      {/* Receipt Preview Sheet */}
      <BottomSheet
        open={Boolean(receipt)}
        onClose={() => setReceipt(null)}
        title="আদায় রশিদ"
        subtitle={receipt?.entry.receiptNo}
      >
        {receipt && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#DEE6E2] bg-[#F8FBFA] p-4 text-sm">
              <p className="text-center text-base font-bold text-[#0F5C46]">{societyName}</p>
              <p className="mt-0.5 text-center text-xs text-[#52645D]">
                {receipt.entry.kind === 'monthly_due'
                  ? 'মাসিক চাঁদা আদায়ের রশিদ'
                  : 'অনুদান গ্রহণের রশিদ'}
              </p>
              <div className="mt-4 divide-y divide-[#E3ECE8]">
                <div className="flex justify-between py-2">
                  <span className="text-[#52645D]">রশিদ নং</span>
                  <span className="font-mono font-medium text-[#11221C]">
                    {receipt.entry.receiptNo}
                  </span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-[#52645D]">নাম</span>
                  <span className="font-semibold text-[#11221C]">{receipt.entry.memberName}</span>
                </div>
                {receipt.mobile && (
                  <div className="flex justify-between py-2">
                    <span className="text-[#52645D]">মোবাইল</span>
                    <span className="font-mono text-[#11221C]">{receipt.mobile}</span>
                  </div>
                )}
                <div className="flex justify-between py-2">
                  <span className="text-[#52645D]">মাস</span>
                  <span className="text-[#11221C]">{formatMonthBn(receipt.entry.month)}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-[#52645D]">তারিখ</span>
                  <span className="text-[#11221C]">{formatDateBn(receipt.entry.date)}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-[#52645D]">মাধ্যম</span>
                  <span className="text-[#11221C]">
                    {getPaymentMethodLabel(receipt.entry.method)}
                  </span>
                </div>
                <div className="flex justify-between py-2.5 text-base font-bold">
                  <span className="text-[#11221C]">মোট পরিমাণ</span>
                  <span className="font-mono text-[#0F5C46] tabular-nums">
                    {formatBDT(receipt.entry.amount)}
                  </span>
                </div>
              </div>
              {receipt.entry.note && (
                <p className="mt-2 border-t border-[#E3ECE8] pt-2 text-xs text-[#52645D]">
                  মন্তব্য: {receipt.entry.note}
                </p>
              )}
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
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#DEE6E2] bg-white px-4 text-sm font-semibold text-[#11221C] hover:bg-[#EEF3F1]"
            >
              {copiedKey === 'receipt' ? (
                <>
                  <Check className="h-4 w-4 text-[#0F5C46]" />
                  <span>রশিদ কপি হয়েছে</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  <span>রশিদ কপি করুন</span>
                </>
              )}
            </button>
          </div>
        )}
      </BottomSheet>

      {/* Deduction / Reversal SMS Sheet */}
      <BottomSheet
        open={Boolean(deductionNotice)}
        onClose={() => setDeductionNotice(null)}
        title="কর্তন / বাতিলের SMS নোটিশ"
        subtitle={deductionNotice?.entry.receiptNo}
      >
        {deductionNotice && (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-xl border border-[#E5C1C1] bg-[#FAEEEE] p-3.5 text-xs text-[#9F2B2B]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                {deductionNotice.entry.memberName}-এর হিসাব থেকে{' '}
                <strong>{formatBDT(deductionNotice.entry.amount)}</strong> কর্তন করা হয়েছে এবং সদস্যের নিজস্ব অ্যাপে নোটিশ পাঠানো হয়েছে।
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

      {/* Overdue Reminder Sheet (Single or Bulk) */}
      <BottomSheet
        open={Boolean(reminderState)}
        onClose={() => setReminderState(null)}
        title={
          reminderState?.mode === 'bulk'
            ? `এক ক্লিকে বকেয়া নোটিশ (${toBnDigits(reminderState.members.length)} জন)`
            : 'বকেয়া চাঁদার নোটিশ'
        }
        subtitle={formatMonthBn(selectedMonth)}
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
                  ? `সফলভাবে ${toBnDigits(reminderState.members.length)} জন সদস্যের অ্যাপে নোটিশ পৌঁছে গেছে। এবার চাইলে নিচে থেকে SMS / WhatsApp পাঠান।`
                  : 'নোটিশ প্রস্তুত হয়েছে।'}
            </div>

            <div className="rounded-xl border border-[#DEE6E2] bg-[#F8FBFA] p-3.5 text-xs leading-relaxed whitespace-pre-line text-[#11221C]">
              {reminderState.message}
            </div>

            {reminderState.mode === 'single' ? (
              <div className="grid grid-cols-2 gap-2.5">
                <a
                  href={buildSmsHref(reminderState.members[0]?.mobile ?? '', reminderState.message)}
                  className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#0F5C46] px-3 text-sm font-semibold text-white hover:bg-[#0B4736]"
                >
                  <MessageSquare className="h-4 w-4 shrink-0" />
                  <span>SMS পাঠান</span>
                </a>
                <a
                  href={buildWhatsAppHref(
                    reminderState.members[0]?.mobile ?? '',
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
                    reminderState.members.map((m) => m.mobile),
                    reminderState.message
                  )}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F5C46] px-4 text-sm font-semibold text-white hover:bg-[#0B4736]"
                >
                  <MessageSquare className="h-4 w-4 shrink-0" />
                  <span>সবাইকে একসাথে SMS পাঠান</span>
                </a>

                <div className="max-h-52 divide-y divide-[#E9EFEC] overflow-y-auto rounded-xl border border-[#DEE6E2]">
                  {reminderState.members.map((m) => {
                    const txt = buildMonthlyDueReminderText(
                      societyName,
                      m.name,
                      selectedMonth,
                      m.monthlyDueAmount
                    );
                    return (
                      <div
                        key={m.id}
                        className="flex items-center justify-between gap-2 px-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-[#11221C]">{m.name}</p>
                          <p className="font-mono text-[11px] text-[#52645D]">{m.mobile}</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <a
                            href={buildSmsHref(m.mobile, txt)}
                            className="inline-flex min-h-[34px] items-center rounded-lg bg-[#E9F3EF] px-2.5 text-[11px] font-semibold text-[#0F5C46]"
                          >
                            SMS
                          </a>
                          <a
                            href={buildWhatsAppHref(m.mobile, txt)}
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
        title="টাকা কর্তন / রেকর্ড বাতিল"
        message={`"${deleteTarget?.memberName ?? ''}"-এর ${formatBDT(deleteTarget?.amount ?? 0)} টাকা হিসাব থেকে কর্তন করলে আয়-ব্যয়ের হিসাব সমন্বয় হবে এবং সদস্যকে কর্তনের SMS / নোটিশ পাঠানো হবে।`}
        confirmLabel="কর্তন করুন ও SMS দিন"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
