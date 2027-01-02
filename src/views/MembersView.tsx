import React, { useMemo, useState } from 'react';
import {
  Download,
  Edit3,
  Phone,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
  Copy,
  Check,
} from 'lucide-react';
import type { Member, MemberApplication } from '../types';
import {
  copyTextSafe,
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

interface MembersViewProps {
  members: Member[];
  applications: MemberApplication[];
  defaultMonthlyDue: number;
  canWrite: boolean;
  openCreateInitially?: boolean;
  openApplicationsInitially?: boolean;
  onConsumeInitialCreate?: () => void;
  onConsumeInitialApplications?: () => void;
  onSaveMember: (member: Member, isNew: boolean) => void;
  onDeleteMember: (memberId: string) => void;
  onApproveApplication: (app: MemberApplication, monthlyDueAmount: number, memberNo?: string) => void;
  onRejectApplication: (appId: string, reason: string) => void;
}

interface MemberFormState {
  memberNo: string;
  name: string;
  fatherOrHusband: string;
  address: string;
  nomineeName: string;
  nomineeRelation: string;
  nomineeAddress: string;
  nid: string;
  mobile: string;
  monthlyDueAmount: string;
  joinDate: string;
  status: 'active' | 'inactive';
  notes: string;
}

function suggestNextMemberNo(members: Member[]): string {
  let maxNum = 0;
  for (const m of members) {
    const match = normalizeDigits(m.memberNo).match(/(\d+)\s*$/);
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  const next = Math.max(maxNum, members.length) + 1;
  return `AM-${String(next).padStart(3, '0')}`;
}

function emptyForm(defaultDue: number, nextNo = 'AM-001'): MemberFormState {
  return {
    memberNo: nextNo,
    name: '',
    fatherOrHusband: '',
    address: '',
    nomineeName: '',
    nomineeRelation: '',
    nomineeAddress: '',
    nid: '',
    mobile: '',
    monthlyDueAmount: String(defaultDue),
    joinDate: getTodayISO(),
    status: 'active',
    notes: '',
  };
}

export function MembersView({
  members,
  applications,
  defaultMonthlyDue,
  canWrite,
  openCreateInitially,
  openApplicationsInitially,
  onConsumeInitialCreate,
  onConsumeInitialApplications,
  onSaveMember,
  onDeleteMember,
  onApproveApplication,
  onRejectApplication,
}: MembersViewProps) {
  const [viewTab, setViewTab] = useState<'list' | 'applications'>(
    openApplicationsInitially ? 'applications' : 'list'
  );
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  const [formOpen, setFormOpen] = useState(Boolean(openCreateInitially && canWrite));
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [form, setForm] = useState<MemberFormState>(() =>
    emptyForm(defaultMonthlyDue, suggestNextMemberNo(members))
  );
  const [formError, setFormError] = useState<string | null>(null);

  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Member | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [approveTarget, setApproveTarget] = useState<MemberApplication | null>(null);
  const [approveDue, setApproveDue] = useState(String(defaultMonthlyDue));
  const [approveMemberNo, setApproveMemberNo] = useState('');
  const [rejectTarget, setRejectTarget] = useState<MemberApplication | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const pendingApps = useMemo(
    () => applications.filter((a) => a.status === 'pending'),
    [applications]
  );
  const sortedApps = useMemo(
    () =>
      [...applications].sort((a, b) => {
        if (a.status === 'pending' && b.status !== 'pending') return -1;
        if (a.status !== 'pending' && b.status === 'pending') return 1;
        return b.appliedAt.localeCompare(a.appliedAt) || b.id.localeCompare(a.id);
      }),
    [applications]
  );

  React.useEffect(() => {
    if (openApplicationsInitially) {
      setViewTab('applications');
      onConsumeInitialApplications?.();
    }
  }, [openApplicationsInitially, onConsumeInitialApplications]);

  React.useEffect(() => {
    if (openCreateInitially) {
      if (canWrite) {
        setViewTab('list');
        setEditingMember(null);
        setForm(emptyForm(defaultMonthlyDue, suggestNextMemberNo(members)));
        setFormError(null);
        setFormOpen(true);
      }
      onConsumeInitialCreate?.();
    }
  }, [openCreateInitially, canWrite, defaultMonthlyDue, members, onConsumeInitialCreate]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const qDigits = normalizeDigits(q);
    return members.filter((m) => {
      if (statusFilter !== 'all' && m.status !== statusFilter) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.memberNo.toLowerCase().includes(q) ||
        m.mobile.includes(qDigits) ||
        m.nid.includes(qDigits) ||
        m.address.toLowerCase().includes(q) ||
        m.nomineeName.toLowerCase().includes(q)
      );
    });
  }, [members, search, statusFilter]);

  const openCreate = () => {
    if (!canWrite) return;
    setEditingMember(null);
    setForm(emptyForm(defaultMonthlyDue, suggestNextMemberNo(members)));
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (member: Member) => {
    if (!canWrite) return;
    setSelectedMember(null);
    setEditingMember(member);
    setForm({
      memberNo: member.memberNo,
      name: member.name,
      fatherOrHusband: member.fatherOrHusband ?? '',
      address: member.address,
      nomineeName: member.nomineeName,
      nomineeRelation: member.nomineeRelation ?? '',
      nomineeAddress: member.nomineeAddress,
      nid: member.nid,
      mobile: member.mobile,
      monthlyDueAmount: String(member.monthlyDueAmount),
      joinDate: member.joinDate,
      status: member.status,
      notes: member.notes ?? '',
    });
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite) return;
    setFormError(null);
    const cleanNo = form.memberNo.trim().slice(0, 32);
    const cleanNid = normalizeDigits(form.nid.trim());
    const cleanMobile = normalizeDigits(form.mobile.trim());

    if (!cleanNo) return setFormError('সদস্য নিবন্ধন নম্বর লিখুন (যেমন: AM-001)।');
    const duplicate = members.find(
      (m) =>
        m.id !== editingMember?.id &&
        m.memberNo.trim().toLowerCase() === cleanNo.toLowerCase()
    );
    if (duplicate) {
      return setFormError(
        `এই নিবন্ধন নম্বর (${cleanNo}) ইতিমধ্যে "${duplicate.name}"-এর নামে ব্যবহৃত হয়েছে।`
      );
    }
    if (!form.name.trim()) return setFormError('সদস্যের পূর্ণ নাম লিখুন।');
    if (!form.address.trim()) return setFormError('সদস্যের ঠিকানা লিখুন।');
    if (!form.nomineeName.trim()) return setFormError('নমিনীর নাম লিখুন।');
    if (!form.nomineeAddress.trim()) return setFormError('নমিনীর ঠিকানা লিখুন।');
    if (cleanNid.length < 8) return setFormError('সঠিক এনআইডি নম্বর দিন।');
    if (cleanMobile.length < 10) return setFormError('সঠিক মোবাইল নম্বর দিন।');

    const dueAmt = parsePositiveNumber(form.monthlyDueAmount) || defaultMonthlyDue;

    const saved: Member = {
      id: editingMember ? editingMember.id : generateId('mem'),
      memberNo: cleanNo,
      ownerUid: editingMember?.ownerUid,
      name: form.name.trim(),
      fatherOrHusband: form.fatherOrHusband.trim() || undefined,
      address: form.address.trim(),
      nomineeName: form.nomineeName.trim(),
      nomineeRelation: form.nomineeRelation.trim() || undefined,
      nomineeAddress: form.nomineeAddress.trim(),
      nid: cleanNid,
      mobile: cleanMobile,
      monthlyDueAmount: dueAmt,
      joinDate: form.joinDate || getTodayISO(),
      status: form.status,
      notes: form.notes.trim() || undefined,
    };

    onSaveMember(saved, !editingMember);
    setFormOpen(false);
    setEditingMember(null);
  };

  const handleExportCSV = () => {
    const header = [
      'সদস্য নং',
      'নাম',
      'পিতা/স্বামী',
      'ঠিকানা',
      'নমিনী',
      'সম্পর্ক',
      'নমিনীর ঠিকানা',
      'এনআইডি',
      'মোবাইল',
      'মাসিক চাঁদা',
      'যোগদানের তারিখ',
      'অবস্থা',
    ];
    const rows = members.map((m) => [
      m.memberNo,
      m.name,
      m.fatherOrHusband ?? '',
      m.address,
      m.nomineeName,
      m.nomineeRelation ?? '',
      m.nomineeAddress,
      `="${m.nid}"`,
      `="${m.mobile}"`,
      String(m.monthlyDueAmount),
      m.joinDate,
      m.status === 'active' ? 'সক্রিয়' : 'নিষ্ক্রিয়',
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `samity-members-${getTodayISO()}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleCopyMember = async (m: Member) => {
    const text = [
      `সদস্য নং: ${m.memberNo}`,
      `নাম: ${m.name}`,
      m.fatherOrHusband ? `পিতা/স্বামী: ${m.fatherOrHusband}` : null,
      `ঠিকানা: ${m.address}`,
      `মোবাইল: ${m.mobile}`,
      `এনআইডি: ${m.nid}`,
      `নমিনী: ${m.nomineeName}${m.nomineeRelation ? ` (${m.nomineeRelation})` : ''}`,
      `নমিনীর ঠিকানা: ${m.nomineeAddress}`,
      `মাসিক চাঁদা: ${formatBDT(m.monthlyDueAmount)}`,
    ]
      .filter(Boolean)
      .join('\n');
    const ok = await copyTextSafe(text);
    if (ok) {
      setCopiedId(m.id);
      setTimeout(() => setCopiedId(null), 1800);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header action strip */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#11221C] sm:text-2xl">সদস্য নিবন্ধন ও তালিকা</h1>
          <p className="mt-0.5 text-sm text-[#52645D] tabular-nums">
            মোট {toBnDigits(members.length)} জন সদস্য <span aria-hidden="true">·</span> সক্রিয়{' '}
            {toBnDigits(members.filter((m) => m.status === 'active').length)} জন
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#DEE6E2] bg-white px-3.5 py-2 text-sm font-medium text-[#11221C] transition-colors hover:bg-[#EEF3F1]"
          >
            <Download className="h-4 w-4 shrink-0" />
            <span>CSV</span>
          </button>
          {canWrite && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#0F5C46] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#0B4736] sm:flex-none"
            >
              <UserPlus className="h-4 w-4 shrink-0" />
              <span>সদস্য নিবন্ধন</span>
            </button>
          )}
        </div>
      </div>

      {/* Directory vs Pending Applications tabs */}
      <div className="inline-flex w-full items-center gap-1 rounded-xl bg-[#E7EEEB] p-1 sm:w-auto">
        <button
          type="button"
          onClick={() => setViewTab('list')}
          className={`min-h-[40px] flex-1 rounded-lg px-4 py-1.5 text-sm font-semibold whitespace-nowrap transition-colors sm:flex-none ${
            viewTab === 'list' ? 'bg-white text-[#11221C] shadow-xs' : 'text-[#52645D]'
          }`}
        >
          সদস্য তালিকা ({toBnDigits(members.length)})
        </button>
        <button
          type="button"
          onClick={() => setViewTab('applications')}
          className={`min-h-[40px] flex-1 rounded-lg px-4 py-1.5 text-sm font-semibold whitespace-nowrap transition-colors sm:flex-none ${
            viewTab === 'applications' ? 'bg-white text-[#11221C] shadow-xs' : 'text-[#52645D]'
          }`}
        >
          নতুন আবেদন ({toBnDigits(pendingApps.length)})
        </button>
      </div>

      {viewTab === 'applications' ? (
        <div className="space-y-3.5">
          {sortedApps.length === 0 ? (
            <div className="rounded-2xl border border-[#DEE6E2] bg-white px-6 py-12 text-center">
              <p className="text-base font-medium text-[#11221C]">কোনো নতুন সদস্য আবেদন নেই</p>
              <p className="mt-1 text-sm text-[#52645D]">
                কেউ সদস্য হিসেবে আবেদন করলে এখানে যাচাই ও অনুমোদনের জন্য দেখা যাবে।
              </p>
            </div>
          ) : (
            sortedApps.map((app) => (
              <div
                key={app.id}
                className="rounded-2xl border border-[#DEE6E2] bg-white p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-[#11221C]">{app.name}</h2>
                    <p className="mt-0.5 text-xs text-[#52645D]">
                      আবেদনের তারিখ: {formatDateBn(app.appliedAt)} ·{' '}
                      <span className="font-mono tabular-nums">{app.mobile}</span>
                    </p>
                  </div>
                  <span
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                      app.status === 'pending'
                        ? 'bg-[#FCF9EE] text-[#6B5416]'
                        : app.status === 'approved'
                          ? 'bg-[#E9F3EF] text-[#0F5C46]'
                          : 'bg-[#FAEEEE] text-[#9F2B2B]'
                    }`}
                  >
                    {app.status === 'pending'
                      ? 'অপেক্ষমাণ'
                      : app.status === 'approved'
                        ? 'অনুমোদিত'
                        : 'প্রত্যাখ্যাত'}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-2 border-t border-[#E9EFEC] pt-3 text-xs text-[#3D4F49] sm:grid-cols-2">
                  {app.fatherOrHusband && (
                    <p>
                      <span className="text-[#52645D]">পিতা/স্বামী:</span> {app.fatherOrHusband}
                    </p>
                  )}
                  <p>
                    <span className="text-[#52645D]">এনআইডি:</span>{' '}
                    <span className="font-mono tabular-nums">{app.nid}</span>
                  </p>
                  <p className="sm:col-span-2">
                    <span className="text-[#52645D]">ঠিকানা:</span> {app.address}
                  </p>
                  <p>
                    <span className="text-[#52645D]">নমিনী:</span> {app.nomineeName}
                    {app.nomineeRelation ? ` (${app.nomineeRelation})` : ''}
                  </p>
                  <p>
                    <span className="text-[#52645D]">নমিনীর ঠিকানা:</span> {app.nomineeAddress}
                  </p>
                  {app.notes && (
                    <p className="sm:col-span-2">
                      <span className="text-[#52645D]">মন্তব্য:</span> {app.notes}
                    </p>
                  )}
                  {app.rejectReason && (
                    <p className="text-[#9F2B2B] sm:col-span-2">
                      প্রত্যাখ্যানের কারণ: {app.rejectReason}
                    </p>
                  )}
                </div>

                {canWrite && app.status === 'pending' && (
                  <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-[#E9EFEC] pt-3.5">
                    <button
                      type="button"
                      onClick={() => {
                        setApproveTarget(app);
                        setApproveDue(String(app.monthlyDueAmount || defaultMonthlyDue));
                        setApproveMemberNo(suggestNextMemberNo(members));
                      }}
                      className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0F5C46] px-4 text-xs font-semibold text-white hover:bg-[#0B4736] sm:flex-none"
                    >
                      <UserCheck className="h-4 w-4" />
                      <span>অনুমোদন ও যুক্ত করুন</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRejectTarget(app);
                        setRejectReason('');
                      }}
                      className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#E5C1C1] bg-[#FAEEEE] px-4 text-xs font-semibold text-[#9F2B2B] hover:bg-[#F5E0E0]"
                    >
                      <UserX className="h-4 w-4" />
                      <span>প্রত্যাখ্যান</span>
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      ) : (
        <>
      {/* Search & filter controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6B7E77]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="নাম, মোবাইল, এনআইডি বা নমিনী দিয়ে খুঁজুন..."
            className="min-h-[44px] w-full rounded-xl border border-[#D4DFDA] bg-white py-2 pr-4 pl-10 text-sm text-[#11221C] placeholder:text-[#7E908A] focus:border-[#0F5C46]"
          />
        </div>

        <div className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#E7EEEB] p-1">
          {(
            [
              { id: 'all', label: 'সকল' },
              { id: 'active', label: 'সক্রিয়' },
              { id: 'inactive', label: 'নিষ্ক্রিয়' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                statusFilter === tab.id
                  ? 'bg-white text-[#11221C] shadow-xs'
                  : 'text-[#52645D] hover:text-[#11221C]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Member Directory List / Table */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#DEE6E2] bg-white px-6 py-12 text-center">
          <p className="text-base font-medium text-[#11221C]">কোনো সদস্য পাওয়া যায়নি</p>
          <p className="mt-1 text-sm text-[#52645D]">
            {canWrite
              ? 'নতুন সদস্য যুক্ত করতে "সদস্য নিবন্ধন" বাটনে ট্যাপ করুন।'
              : 'এখনো কোনো সদস্য যুক্ত করা হয়নি।'}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#DEE6E2] bg-white">
          {/* Desktop table view */}
          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#DEE6E2] bg-[#F7FAF9] text-xs font-semibold text-[#52645D]">
                <tr>
                  <th className="px-5 py-3.5">সদস্য ও আইডি</th>
                  <th className="px-4 py-3.5">ঠিকানা</th>
                  <th className="px-4 py-3.5">নমিনী ও ঠিকানা</th>
                  <th className="px-4 py-3.5">এনআইডি ও মোবাইল</th>
                  <th className="px-4 py-3.5 text-right">মাসিক চাঁদা</th>
                  {canWrite && <th className="px-5 py-3.5 text-right">অ্যাকশন</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9EFEC]">
                {filtered.map((m) => (
                  <tr
                    key={m.id}
                    onClick={() => setSelectedMember(m)}
                    className="cursor-pointer transition-colors hover:bg-[#F5F9F7]"
                  >
                    <td className="px-5 py-4 align-top">
                      <p className="font-semibold text-[#11221C]">{m.name}</p>
                      <p className="mt-0.5 text-xs text-[#52645D] tabular-nums">
                        {m.memberNo} <span aria-hidden="true">·</span>{' '}
                        {m.status === 'active' ? 'সক্রিয়' : 'নিষ্ক্রিয়'}
                      </p>
                    </td>
                    <td className="max-w-[220px] px-4 py-4 align-top text-[#364943]">
                      {m.address}
                    </td>
                    <td className="max-w-[230px] px-4 py-4 align-top">
                      <p className="font-medium text-[#11221C]">
                        {m.nomineeName}
                        {m.nomineeRelation ? ` (${m.nomineeRelation})` : ''}
                      </p>
                      <p className="mt-0.5 text-xs text-[#52645D]">{m.nomineeAddress}</p>
                    </td>
                    <td className="px-4 py-4 align-top font-mono text-xs tabular-nums">
                      <p className="font-medium text-[#11221C]">{m.mobile}</p>
                      <p className="mt-0.5 text-[#52645D]">NID: {m.nid}</p>
                    </td>
                    <td className="px-4 py-4 text-right align-top font-mono font-semibold text-[#0F5C46] tabular-nums">
                      {formatBDT(m.monthlyDueAmount)}
                    </td>
                    {canWrite && (
                      <td
                        className="px-5 py-4 text-right align-top"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(m)}
                            aria-label="সম্পাদনা"
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#52645D] hover:bg-[#E9F3EF] hover:text-[#0F5C46]"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(m)}
                            aria-label="মুছে ফেলুন"
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#52645D] hover:bg-[#FAEEEE] hover:text-[#9F2B2B]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile touch list cards */}
          <div className="divide-y divide-[#E9EFEC] lg:hidden">
            {filtered.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedMember(m)}
                className="block w-full p-4 text-left transition-colors active:bg-[#F2F7F5]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-semibold text-[#11221C]">{m.name}</p>
                    <p className="mt-0.5 text-xs text-[#52645D] tabular-nums">
                      {m.memberNo} <span aria-hidden="true">·</span> {m.mobile}{' '}
                      <span aria-hidden="true">·</span> {m.status === 'active' ? 'সক্রিয়' : 'নিষ্ক্রিয়'}
                    </p>
                  </div>
                  <p className="shrink-0 font-mono text-sm font-semibold text-[#0F5C46] tabular-nums">
                    {formatBDT(m.monthlyDueAmount)}
                  </p>
                </div>
                <div className="mt-2.5 grid grid-cols-1 gap-1 text-xs text-[#3D4F49]">
                  <p className="truncate">
                    <span className="text-[#52645D]">ঠিকানা:</span> {m.address}
                  </p>
                  <p className="truncate">
                    <span className="text-[#52645D]">নমিনী:</span> {m.nomineeName} ({m.nomineeAddress})
                  </p>
                  <p className="font-mono tabular-nums">
                    <span className="font-sans text-[#52645D]">এনআইডি:</span> {m.nid}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
        </>
      )}

      {/* Approve Application Sheet */}
      <BottomSheet
        open={Boolean(approveTarget)}
        onClose={() => setApproveTarget(null)}
        title="সদস্য আবেদন অনুমোদন"
        subtitle={approveTarget?.name}
      >
        {approveTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const due = parsePositiveNumber(approveDue) || defaultMonthlyDue;
              onApproveApplication(approveTarget, due, approveMemberNo.trim() || undefined);
              setApproveTarget(null);
            }}
            className="space-y-4"
          >
            <p className="text-sm text-[#3D4F49]">
              অনুমোদন দিলে <strong>{approveTarget.name}</strong> সদস্য তালিকায় যুক্ত হবেন এবং তিনি শুধু নিজের ব্যক্তিগত তথ্য ও লেনদেন দেখতে পারবেন।
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-sm font-medium text-[#11221C]">
                  নিবন্ধন নম্বর
                </label>
                <input
                  type="text"
                  maxLength={32}
                  value={approveMemberNo}
                  onChange={(e) => setApproveMemberNo(e.target.value)}
                  placeholder="AM-001"
                  className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] px-3.5 font-mono text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-[#11221C]">
                  মাসিক চাঁদা (৳)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={approveDue}
                  onChange={(e) => setApproveDue(e.target.value)}
                  className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] px-3.5 font-mono text-sm tabular-nums"
                />
              </div>
            </div>
            <button
              type="submit"
              className="min-h-[48px] w-full rounded-xl bg-[#0F5C46] text-sm font-semibold text-white hover:bg-[#0B4736]"
            >
              অনুমোদন সম্পন্ন করুন
            </button>
          </form>
        )}
      </BottomSheet>

      {/* Reject Application Sheet */}
      <BottomSheet
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="আবেদন প্রত্যাখ্যান"
        subtitle={rejectTarget?.name}
      >
        {rejectTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onRejectApplication(rejectTarget.id, rejectReason.trim());
              setRejectTarget(null);
            }}
            className="space-y-4"
          >
            <div>
              <label className="mb-1 block text-sm font-medium text-[#11221C]">
                কারণ (ঐচ্ছিক — আবেদনকারীকে দেখানো হবে)
              </label>
              <textarea
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="যেমন: এনআইডি নম্বর বা নমিনীর ঠিকানা অসম্পূর্ণ"
                className="w-full rounded-xl border border-[#D4DFDA] px-3.5 py-2.5 text-sm"
              />
            </div>
            <button
              type="submit"
              className="min-h-[48px] w-full rounded-xl bg-[#9F2B2B] text-sm font-semibold text-white hover:bg-[#842222]"
            >
              আবেদন প্রত্যাখ্যান করুন
            </button>
          </form>
        )}
      </BottomSheet>

      {/* Member Registration / Edit BottomSheet */}
      <BottomSheet
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingMember ? 'সদস্যের তথ্য হালনাগাদ' : 'নতুন সদস্য নিবন্ধন'}
        subtitle="সদস্য ও নমিনীর সঠিক তথ্য পূরণ করুন"
        maxWidthClass="sm:max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-[#E5C1C1] bg-[#FAEEEE] px-3.5 py-2.5 text-sm text-[#9F2B2B]">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-[#11221C]">
                নিবন্ধন নম্বর *
              </label>
              <input
                type="text"
                maxLength={32}
                value={form.memberNo}
                onChange={(e) => setForm({ ...form, memberNo: e.target.value })}
                placeholder="যেমন: AM-001"
                className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] px-3.5 font-mono text-sm font-semibold text-[#0F5C46] focus:border-[#0F5C46]"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-[#11221C]">সদস্যের নাম *</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="পূর্ণ নাম লিখুন"
                className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] px-3.5 text-sm text-[#11221C] focus:border-[#0F5C46]"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-[#11221C]">পিতা / স্বামীর নাম</label>
              <input
                type="text"
                value={form.fatherOrHusband}
                onChange={(e) => setForm({ ...form, fatherOrHusband: e.target.value })}
                placeholder="ঐচ্ছিক"
                className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] px-3.5 text-sm text-[#11221C] focus:border-[#0F5C46]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-[#11221C]">সদস্যের ঠিকানা *</label>
            <textarea
              rows={2}
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="গ্রাম/বাসা, রোড, ডাকঘর, থানা, জেলা"
              className="w-full rounded-xl border border-[#D4DFDA] px-3.5 py-2.5 text-sm text-[#11221C] focus:border-[#0F5C46]"
            />
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-[#11221C]">এনআইডি (NID) নম্বর *</label>
              <input
                type="text"
                inputMode="numeric"
                value={form.nid}
                onChange={(e) => setForm({ ...form, nid: e.target.value })}
                placeholder="১০ বা ১৩ বা ১৭ সংখ্যার এনআইডি"
                className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] px-3.5 font-mono text-sm text-[#11221C] tabular-nums focus:border-[#0F5C46]"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-[#11221C]">মোবাইল নম্বর *</label>
              <input
                type="tel"
                value={form.mobile}
                onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                placeholder="01XXXXXXXXX"
                className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] px-3.5 font-mono text-sm text-[#11221C] tabular-nums focus:border-[#0F5C46]"
              />
            </div>
          </div>

          <div className="border-t border-[#E6ECE9] pt-4">
            <h3 className="mb-3 text-sm font-semibold text-[#11221C]">নমিনীর তথ্য</h3>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium text-[#11221C]">নমিনীর নাম *</label>
                <input
                  type="text"
                  value={form.nomineeName}
                  onChange={(e) => setForm({ ...form, nomineeName: e.target.value })}
                  placeholder="নমিনীর পূর্ণ নাম"
                  className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] px-3.5 text-sm text-[#11221C] focus:border-[#0F5C46]"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-[#11221C]">সদস্যের সাথে সম্পর্ক</label>
                <input
                  type="text"
                  value={form.nomineeRelation}
                  onChange={(e) => setForm({ ...form, nomineeRelation: e.target.value })}
                  placeholder="যেমন: স্ত্রী, পিতা, সন্তান, ভাই"
                  className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] px-3.5 text-sm text-[#11221C] focus:border-[#0F5C46]"
                />
              </div>
            </div>
            <div className="mt-3.5">
              <label className="mb-1 block text-sm font-medium text-[#11221C]">নমিনীর ঠিকানা *</label>
              <textarea
                rows={2}
                value={form.nomineeAddress}
                onChange={(e) => setForm({ ...form, nomineeAddress: e.target.value })}
                placeholder="নমিনীর বর্তমান/স্থায়ী ঠিকানা"
                className="w-full rounded-xl border border-[#D4DFDA] px-3.5 py-2.5 text-sm text-[#11221C] focus:border-[#0F5C46]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 border-t border-[#E6ECE9] pt-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-[#11221C]">মাসিক চাঁদা (৳)</label>
              <input
                type="text"
                inputMode="numeric"
                value={form.monthlyDueAmount}
                onChange={(e) => setForm({ ...form, monthlyDueAmount: e.target.value })}
                className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] px-3.5 font-mono text-sm text-[#11221C] tabular-nums focus:border-[#0F5C46]"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-[#11221C]">যোগদানের তারিখ</label>
              <input
                type="date"
                value={form.joinDate}
                onChange={(e) => setForm({ ...form, joinDate: e.target.value })}
                className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] px-3.5 text-sm text-[#11221C] focus:border-[#0F5C46]"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-[#11221C]">অবস্থা</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as 'active' | 'inactive' })}
                className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] bg-white px-3.5 text-sm text-[#11221C] focus:border-[#0F5C46]"
              >
                <option value="active">সক্রিয়</option>
                <option value="inactive">নিষ্ক্রিয়</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-[#11221C]">মন্তব্য (ঐচ্ছিক)</label>
            <input
              type="text"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="অতিরিক্ত কোনো তথ্য থাকলে লিখুন"
              className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] px-3.5 text-sm text-[#11221C] focus:border-[#0F5C46]"
            />
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="min-h-[46px] flex-1 rounded-xl border border-[#DEE6E2] px-4 text-sm font-medium text-[#11221C] hover:bg-[#EEF3F1]"
            >
              বাতিল
            </button>
            <button
              type="submit"
              className="min-h-[46px] flex-1 rounded-xl bg-[#0F5C46] px-4 text-sm font-semibold text-white hover:bg-[#0B4736]"
            >
              {editingMember ? 'আপডেট সংরক্ষণ' : 'নিবন্ধন সম্পন্ন করুন'}
            </button>
          </div>
        </form>
      </BottomSheet>

      {/* Member Details Drawer */}
      <BottomSheet
        open={Boolean(selectedMember)}
        onClose={() => setSelectedMember(null)}
        title={selectedMember?.name ?? ''}
        subtitle={
          selectedMember
            ? `${selectedMember.memberNo} · ${selectedMember.status === 'active' ? 'সক্রিয় সদস্য' : 'নিষ্ক্রিয় সদস্য'}`
            : undefined
        }
      >
        {selectedMember && (
          <div className="space-y-4">
            <div className="divide-y divide-[#E9EFEC] text-sm">
              {selectedMember.fatherOrHusband && (
                <div className="flex justify-between gap-4 py-2.5">
                  <span className="text-[#52645D]">পিতা / স্বামী</span>
                  <span className="text-right font-medium text-[#11221C]">{selectedMember.fatherOrHusband}</span>
                </div>
              )}
              <div className="flex justify-between gap-4 py-2.5">
                <span className="shrink-0 text-[#52645D]">ঠিকানা</span>
                <span className="text-right font-medium text-[#11221C]">{selectedMember.address}</span>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <span className="text-[#52645D]">মোবাইল</span>
                <a
                  href={`tel:${selectedMember.mobile}`}
                  className="font-mono font-semibold text-[#0F5C46] tabular-nums hover:underline"
                >
                  {selectedMember.mobile}
                </a>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <span className="text-[#52645D]">এনআইডি</span>
                <span className="font-mono font-medium text-[#11221C] tabular-nums">{selectedMember.nid}</span>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <span className="text-[#52645D]">নমিনীর নাম</span>
                <span className="text-right font-medium text-[#11221C]">
                  {selectedMember.nomineeName}
                  {selectedMember.nomineeRelation ? ` (${selectedMember.nomineeRelation})` : ''}
                </span>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <span className="shrink-0 text-[#52645D]">নমিনীর ঠিকানা</span>
                <span className="text-right font-medium text-[#11221C]">{selectedMember.nomineeAddress}</span>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <span className="text-[#52645D]">মাসিক চাঁদা</span>
                <span className="font-mono font-semibold text-[#0F5C46] tabular-nums">
                  {formatBDT(selectedMember.monthlyDueAmount)}
                </span>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <span className="text-[#52645D]">যোগদানের তারিখ</span>
                <span className="font-medium text-[#11221C]">{formatDateBn(selectedMember.joinDate)}</span>
              </div>
              {selectedMember.notes && (
                <div className="py-2.5">
                  <span className="block text-xs text-[#52645D]">মন্তব্য</span>
                  <p className="mt-1 text-sm text-[#11221C]">{selectedMember.notes}</p>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <a
                href={`tel:${selectedMember.mobile}`}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#0F5C46] px-3 py-2 text-sm font-semibold text-white hover:bg-[#0B4736]"
              >
                <Phone className="h-4 w-4" />
                <span>কল করুন</span>
              </a>
              <button
                type="button"
                onClick={() => handleCopyMember(selectedMember)}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#DEE6E2] px-3 py-2 text-sm font-medium text-[#11221C] hover:bg-[#EEF3F1]"
              >
                {copiedId === selectedMember.id ? (
                  <>
                    <Check className="h-4 w-4 text-[#0F5C46]" />
                    <span>কপি হয়েছে</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    <span>তথ্য কপি</span>
                  </>
                )}
              </button>
            </div>

            {canWrite && (
              <div className="flex items-center gap-2.5 border-t border-[#E6ECE9] pt-3">
                <button
                  type="button"
                  onClick={() => openEdit(selectedMember)}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-[#DEE6E2] px-3 py-2 text-sm font-medium text-[#11221C] hover:bg-[#EEF3F1]"
                >
                  <Edit3 className="h-4 w-4" />
                  <span>সম্পাদনা</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const t = selectedMember;
                    setSelectedMember(null);
                    setDeleteTarget(t);
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#E5C1C1] px-4 py-2 text-sm font-medium text-[#9F2B2B] hover:bg-[#FAEEEE]"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>মুছুন</span>
                </button>
              </div>
            )}
          </div>
        )}
      </BottomSheet>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="সদস্য মুছে ফেলুন"
        message={`আপনি কি নিশ্চিত যে "${deleteTarget?.name ?? ''}"-কে সদস্য তালিকা থেকে মুছে ফেলতে চান?`}
        confirmLabel="হ্যাঁ, মুছুন"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteMember(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
