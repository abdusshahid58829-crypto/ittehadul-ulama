import React, { useRef, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Download,
  Edit3,
  KeyRound,
  LogOut,
  Mail,
  MapPin,
  Phone,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import type { AppData, RecoveryCodeItem, SocietyProfile, UserAccount, UserRole } from '../types';
import { copyTextSafe } from '../lib/format';
import { exportBackupJSON } from '../lib/storage';
import { OWNER_EMAIL } from '../lib/firebase';
import { getRoleLabel, getShortRoleLabel } from '../lib/roles';
import { BottomSheet } from '../components/BottomSheet';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { PWAInstallButton } from '../components/PWAInstallBanner';
import { RecoveryCodeRedeemCard } from '../components/RecoveryCodeRedeemCard';

interface ContactViewProps {
  data: AppData;
  currentUserId: string;
  currentUserName: string;
  currentUserRole: UserRole;
  canWrite: boolean;
  isSuperAdmin: boolean;
  recoveryCodes: RecoveryCodeItem[];
  onCreateRecoveryCode: (
    targetRole: 'admin' | 'super_admin',
    noteLabel: string
  ) => Promise<string | null>;
  onDeleteRecoveryCode: (codeHash: string) => void;
  onRedeemRecoveryCode: (rawCode: string) => Promise<'admin' | 'super_admin'>;
  onUpdateSociety: (profile: SocietyProfile) => void;
  onImportBackup: (imported: AppData) => void;
  onResetSampleData: () => void;
  onClearAllData: () => void;
  onUpdateUserRole: (userId: string, role: UserRole) => void;
  onDeleteUser: (userId: string) => void;
  onLogout: () => void;
}

export function ContactView({
  data,
  currentUserId,
  currentUserName,
  currentUserRole,
  canWrite,
  isSuperAdmin,
  recoveryCodes,
  onCreateRecoveryCode,
  onDeleteRecoveryCode,
  onRedeemRecoveryCode,
  onUpdateSociety,
  onImportBackup,
  onResetSampleData,
  onClearAllData,
  onUpdateUserRole,
  onDeleteUser,
  onLogout,
}: ContactViewProps) {
  const { society } = data;
  const [bannerFailed, setBannerFailed] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [draft, setDraft] = useState<SocietyProfile>(society);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [resetConfirm, setResetConfirm] = useState(false);
  const [clearConfirm, setClearConfirm] = useState(false);
  const [deleteUserTarget, setDeleteUserTarget] = useState<UserAccount | null>(null);
  const [newCodeRole, setNewCodeRole] = useState<'admin' | 'super_admin'>('super_admin');
  const [newCodeLabel, setNewCodeLabel] = useState('');
  const [generatedPlainCode, setGeneratedPlainCode] = useState<string | null>(null);
  const [creatingCode, setCreatingCode] = useState(false);
  const [codeCopied, setCodeCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleGenerateCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    setCreatingCode(true);
    setGeneratedPlainCode(null);
    try {
      const code = await onCreateRecoveryCode(newCodeRole, newCodeLabel.trim());
      if (code) {
        setGeneratedPlainCode(code);
        setNewCodeLabel('');
        setCodeCopied(false);
      }
    } finally {
      setCreatingCode(false);
    }
  };

  const handleCopyCode = async () => {
    if (!generatedPlainCode) return;
    const ok = await copyTextSafe(generatedPlainCode);
    if (ok) {
      setCodeCopied(true);
      setTimeout(() => setCodeCopied(false), 2000);
    }
  };

  const superAdminCount = data.users.filter((u) => u.role === 'super_admin').length;

  const openEdit = () => {
    if (!canWrite) return;
    setDraft(JSON.parse(JSON.stringify(society)) as SocietyProfile);
    setEditOpen(true);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite) return;
    onUpdateSociety(draft);
    setEditOpen(false);
    setFeedback('সমিতির যোগাযোগ ও তথ্য সফলভাবে হালনাগাদ হয়েছে।');
    setTimeout(() => setFeedback(null), 3000);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isSuperAdmin) return;
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const candidate = parsed?.data ?? parsed;
        if (!Array.isArray(candidate?.members) || !Array.isArray(candidate?.ledger)) {
          setFeedback('সঠিক ব্যাকআপ JSON ফাইল নির্বাচন করুন।');
          return;
        }
        onImportBackup({
          ...data,
          ...candidate,
          users: data.users, // Keep existing device accounts intact
        });
        setFeedback('ব্যাকআপ থেকে সকল তথ্য সফলভাবে পুনরুদ্ধার করা হয়েছে।');
      } catch {
        setFeedback('ফাইলটি পড়া যায়নি। অনুগ্রহ করে সঠিক ব্যাকআপ ফাইল দিন।');
      }
      e.target.value = '';
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#11221C] sm:text-2xl">যোগাযোগ ও সেটিংস</h1>
          <p className="mt-0.5 text-sm text-[#52645D]">
            কার্যনির্বাহী কমিটি, অফিস ঠিকানা, পেমেন্ট নম্বর ও ডেটা ব্যাকআপ
          </p>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={openEdit}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#DEE6E2] bg-white px-4 py-2 text-sm font-semibold text-[#11221C] hover:bg-[#EEF3F1]"
          >
            <Edit3 className="h-4 w-4" />
            <span>তথ্য সম্পাদনা</span>
          </button>
        )}
      </div>

      {feedback && (
        <div
          role="status"
          className="rounded-xl border border-[#C6DFD5] bg-[#E9F3EF] px-4 py-3 text-sm font-medium text-[#0F5C46]"
        >
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Office Hero + Contact details */}
        <section className="overflow-hidden rounded-2xl border border-[#DEE6E2] bg-white lg:col-span-7">
          {!bannerFailed && (
            <div className="bg-[#063A2B]">
              <div className="relative aspect-[16/9] max-h-64 w-full overflow-hidden">
                <img
                  src="/src/assets/images/quran_logo_banner_1798707102626.jpg"
                  alt="ইত্তেহাদুল ওলামা ফাউন্ডেশন — পবিত্র কুরআন লোগো"
                  referrerPolicy="no-referrer"
                  onError={() => setBannerFailed(true)}
                  className="h-full w-full object-contain object-center"
                />
              </div>
              <div className="border-t border-white/10 bg-[#084433] px-5 py-3.5 text-white">
                <h2 className="text-lg font-bold sm:text-xl">{society.name}</h2>
                {society.registrationNo && (
                  <p className="mt-0.5 text-xs text-white/85">নিবন্ধন নং: {society.registrationNo}</p>
                )}
              </div>
            </div>
          )}

          <div className="divide-y divide-[#E9EFEC] p-5 text-sm">
            <div className="flex items-start gap-3 pb-3.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#0F5C46]" />
              <div>
                <p className="text-xs text-[#52645D]">কার্যালয়ের ঠিকানা</p>
                <p className="mt-0.5 font-medium text-[#11221C]">
                  {society.address || 'যোগ করা হয়নি'}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 py-3.5">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#0F5C46]" />
              <div>
                <p className="text-xs text-[#52645D]">সাক্ষাৎ ও অফিস সময়</p>
                <p className="mt-0.5 font-medium text-[#11221C]">
                  {society.officeHours || 'যোগ করা হয়নি'}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 py-3.5">
              <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#0F5C46]" />
              <div>
                <p className="text-xs text-[#52645D]">হেল্পলাইন</p>
                {society.helplinePhone ? (
                  <a
                    href={`tel:${society.helplinePhone}`}
                    className="mt-0.5 inline-block font-mono font-semibold text-[#0F5C46] hover:underline"
                  >
                    {society.helplinePhone}
                  </a>
                ) : (
                  <p className="mt-0.5 text-[#52645D]">যোগ করা হয়নি</p>
                )}
              </div>
            </div>
            <div className="flex items-start gap-3 py-3.5">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#0F5C46]" />
              <div>
                <p className="text-xs text-[#52645D]">ইমেইল</p>
                {society.email ? (
                  <a
                    href={`mailto:${society.email}`}
                    className="mt-0.5 inline-block font-medium text-[#0F5C46] hover:underline"
                  >
                    {society.email}
                  </a>
                ) : (
                  <p className="mt-0.5 text-[#52645D]">যোগ করা হয়নি</p>
                )}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-3.5">
              <div>
                <p className="text-xs text-[#52645D]">বিকাশ নম্বর</p>
                <p className="mt-0.5 font-mono font-semibold text-[#11221C] tabular-nums">
                  {society.bkashNumber || '—'}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#52645D]">নগদ নম্বর</p>
                <p className="mt-0.5 font-mono font-semibold text-[#11221C] tabular-nums">
                  {society.nagadNumber || '—'}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Right: Committee + Backup + App Install + Logout */}
        <div className="space-y-5 lg:col-span-5">
          <section className="rounded-2xl border border-[#DEE6E2] bg-white p-5">
            <h2 className="mb-3 text-base font-semibold text-[#11221C]">কার্যনির্বাহী কমিটি</h2>
            <div className="divide-y divide-[#E9EFEC]">
              {society.committee.filter((p) => p.name.trim() || p.phone.trim()).length === 0 ? (
                <p className="py-4 text-sm text-[#52645D]">
                  এখনো কমিটির তথ্য যোগ করা হয়নি। উপরের <strong>“তথ্য সম্পাদনা”</strong> বাটনে চাপ দিয়ে যোগ করুন।
                </p>
              ) : (
                society.committee
                  .filter((p) => p.name.trim() || p.phone.trim())
                  .map((person, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-3 py-3">
                      <div>
                        <p className="text-sm font-semibold text-[#11221C]">{person.name || '—'}</p>
                        <p className="text-xs text-[#52645D]">{person.role}</p>
                      </div>
                      {person.phone && (
                        <a
                          href={`tel:${person.phone}`}
                          className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#E9F3EF] px-3 py-1.5 font-mono text-xs font-semibold text-[#0F5C46] hover:bg-[#DCEBE5]"
                        >
                          <Phone className="h-3.5 w-3.5" />
                          <span>{person.phone}</span>
                        </a>
                      )}
                    </div>
                  ))
              )}
            </div>
          </section>

          {isSuperAdmin && (
            <section className="space-y-3 rounded-2xl border border-[#DEE6E2] bg-white p-5">
              <div>
                <h2 className="flex items-center gap-1.5 text-base font-semibold text-[#11221C]">
                  <ShieldCheck className="h-4 w-4 text-[#0F5C46]" />
                  <span>অ্যাডমিন ও অনুমতি</span>
                </h2>
                <p className="mt-0.5 text-xs text-[#52645D]">
                  কেউ Google দিয়ে একবার প্রবেশ করলে তার নাম এখানে আসবে; এখান থেকে অ্যাডমিন বা সুপার অ্যাডমিন করতে পারবেন।
                </p>
              </div>

              <div className="divide-y divide-[#E9EFEC]">
                {data.users.length === 0 ? (
                  <p className="py-3 text-xs text-[#52645D]">কোনো নিবন্ধিত অ্যাকাউন্ট নেই।</p>
                ) : (
                  data.users.map((u) => {
                    const isSelf = u.id === currentUserId;
                    const isOwner = u.email.toLowerCase() === OWNER_EMAIL;
                    const isLastSuper = u.role === 'super_admin' && superAdminCount <= 1;
                    const locked = isSelf || isOwner || isLastSuper;
                    return (
                      <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[#11221C]">
                            {u.name} {isSelf ? '(আপনি)' : ''}
                          </p>
                          <p className="truncate text-xs text-[#52645D]">
                            {u.email || u.phone}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <select
                            aria-label={`${u.name}-এর অনুমতি`}
                            value={u.role}
                            disabled={locked}
                            onChange={(e) => {
                              const role = e.target.value as UserRole;
                              onUpdateUserRole(u.id, role);
                              setFeedback(`${u.name}-কে ${getShortRoleLabel(role)} করা হয়েছে।`);
                              setTimeout(() => setFeedback(null), 2500);
                            }}
                            className="min-h-[36px] rounded-lg border border-[#D4DFDA] bg-white px-2 text-xs font-medium text-[#11221C] disabled:bg-[#F3F6F5] disabled:text-[#6B7E77]"
                          >
                            <option value="member">সদস্য (শুধু দেখবে)</option>
                            <option value="admin">অ্যাডমিন</option>
                            <option value="super_admin">সুপার অ্যাডমিন</option>
                          </select>
                          {!locked && (
                            <button
                              type="button"
                              onClick={() => setDeleteUserTarget(u)}
                              aria-label={`${u.name}-কে মুছে ফেলুন`}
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
            </section>
          )}

          {isSuperAdmin ? (
            <section className="space-y-3 rounded-2xl border border-[#DEE6E2] bg-white p-5">
              <div>
                <h2 className="flex items-center gap-1.5 text-base font-semibold text-[#11221C]">
                  <KeyRound className="h-4 w-4 text-[#0F5C46]" />
                  <span>অ্যাডমিন পারসোনাল রিকভারি কোড</span>
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#52645D]">
                  অ্যাপ ডিলিট হলেও <strong>{OWNER_EMAIL}</strong> দিয়ে Google লগইন করলে আপনার পদ ঠিক থাকে। তবুও নতুন ফোন বা অন্য ইমেইল দিয়ে অ্যাডমিন পদ ফিরে পেতে একটি গোপন এককালীন কোড তৈরি করে নিরাপদে লিখে রাখুন।
                </p>
              </div>

              <form onSubmit={handleGenerateCode} className="space-y-2.5 border-t border-[#E9EFEC] pt-3">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <select
                    aria-label="কোন পদের কোড"
                    value={newCodeRole}
                    onChange={(e) => setNewCodeRole(e.target.value as 'admin' | 'super_admin')}
                    className="min-h-[42px] rounded-xl border border-[#D4DFDA] bg-white px-3 text-xs font-medium text-[#11221C]"
                  >
                    <option value="super_admin">সুপার অ্যাডমিন কোড</option>
                    <option value="admin">অ্যাডমিন কোড</option>
                  </select>
                  <input
                    type="text"
                    maxLength={40}
                    value={newCodeLabel}
                    onChange={(e) => setNewCodeLabel(e.target.value)}
                    placeholder="পরিচিতি (যেমন: সভাপতির কোড)"
                    className="min-h-[42px] rounded-xl border border-[#D4DFDA] px-3 text-xs text-[#11221C]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={creatingCode}
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#0F5C46] px-4 text-xs font-semibold text-white hover:bg-[#0B4736] disabled:opacity-60"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  <span>{creatingCode ? 'কোড তৈরি হচ্ছে...' : 'নতুন পারসোনাল কোড তৈরি করুন'}</span>
                </button>
              </form>

              {generatedPlainCode && (
                <div className="space-y-2 rounded-xl border border-[#C6DFD5] bg-[#E9F3EF] p-3.5">
                  <p className="text-[11px] font-semibold text-[#0F5C46]">
                    এই কোডটি শুধু একবার দেখানো হচ্ছে — এখনই কপি করে নিরাপদ জায়গায় লিখে রাখুন:
                  </p>
                  <p className="select-all rounded-lg bg-white px-3 py-2 text-center font-mono text-sm font-bold tracking-wider text-[#11221C]">
                    {generatedPlainCode}
                  </p>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#0F5C46] text-xs font-semibold text-white"
                  >
                    {codeCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{codeCopied ? 'কোড কপি হয়েছে' : 'কোড কপি করুন'}</span>
                  </button>
                </div>
              )}

              {recoveryCodes.length > 0 && (
                <div className="divide-y divide-[#E9EFEC] border-t border-[#E9EFEC] pt-1">
                  {recoveryCodes.map((rc) => (
                    <div key={rc.id} className="flex items-center justify-between gap-2 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[#11221C]">{rc.label}</p>
                        <p className="mt-0.5 text-[11px] text-[#52645D]">
                          {getShortRoleLabel(rc.targetRole)} ·{' '}
                          {rc.used ? `ব্যবহৃত (${rc.usedByEmail || 'ব্যবহৃত'})` : 'সক্রিয় (অব্যবহৃত)'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteRecoveryCode(rc.id)}
                        aria-label="কোড বাতিল করুন"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#6B7E77] hover:bg-[#FAEEEE] hover:text-[#9F2B2B]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          ) : (
            <RecoveryCodeRedeemCard onRedeem={onRedeemRecoveryCode} />
          )}

          <section className="space-y-3 rounded-2xl border border-[#DEE6E2] bg-white p-5">
            <div>
              <h2 className="text-base font-semibold text-[#11221C]">অ্যাকাউন্ট ও অ্যাপ</h2>
              <p className="mt-0.5 text-xs text-[#52645D]">
                {currentUserName} <span aria-hidden="true">·</span> {getRoleLabel(currentUserRole)}
              </p>
            </div>

            <PWAInstallButton />

            {canWrite && (
              <div className={isSuperAdmin ? 'grid grid-cols-2 gap-2.5' : 'grid grid-cols-1 gap-2.5'}>
                <button
                  type="button"
                  onClick={() => {
                    exportBackupJSON(data);
                    setFeedback('ব্যাকআপ ফাইল ডাউনলোড হয়েছে।');
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#DEE6E2] px-3 text-xs font-semibold text-[#11221C] hover:bg-[#EEF3F1]"
                >
                  <Download className="h-4 w-4 shrink-0" />
                  <span>ব্যাকআপ নিন</span>
                </button>
                {isSuperAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#DEE6E2] px-3 text-xs font-semibold text-[#11221C] hover:bg-[#EEF3F1]"
                    >
                      <Upload className="h-4 w-4 shrink-0" />
                      <span>রিস্টোর করুন</span>
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="application/json"
                      onChange={handleImportFile}
                      className="hidden"
                    />
                  </>
                )}
              </div>
            )}

            <div className="space-y-2.5 border-t border-[#E9EFEC] pt-3">
              {isSuperAdmin && (
                <button
                  type="button"
                  onClick={() => setClearConfirm(true)}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#E5C1C1] bg-[#FAEEEE] px-3 text-xs font-semibold text-[#9F2B2B] hover:bg-[#F5E0E0]"
                >
                  <Trash2 className="h-4 w-4 shrink-0" />
                  <span>সব তথ্য মুছে নতুন করে শুরু করুন</span>
                </button>
              )}
              <div className="flex items-center gap-2.5">
                {isSuperAdmin && (
                  <button
                    type="button"
                    onClick={() => setResetConfirm(true)}
                    className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#DEE6E2] px-3 text-xs font-medium text-[#52645D] hover:bg-[#EEF3F1]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>নমুনা ডেটা</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onLogout}
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#DEE6E2] px-3 text-xs font-semibold text-[#11221C] hover:bg-[#EEF3F1]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>লগআউট</span>
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Edit Society Profile Sheet */}
      <BottomSheet
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="সমিতির তথ্য ও যোগাযোগ সম্পাদনা"
      >
        <form onSubmit={handleSaveProfile} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-sm font-medium">সমিতির নাম</label>
            <input
              type="text"
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              className="min-h-[44px] w-full rounded-xl border border-[#D4DFDA] px-3.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">ঠিকানা</label>
            <input
              type="text"
              value={draft.address}
              onChange={(e) => setDraft({ ...draft, address: e.target.value })}
              className="min-h-[44px] w-full rounded-xl border border-[#D4DFDA] px-3.5 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium">হেল্পলাইন</label>
              <input
                type="tel"
                value={draft.helplinePhone}
                onChange={(e) => setDraft({ ...draft, helplinePhone: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#D4DFDA] px-3 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">ইমেইল</label>
              <input
                type="email"
                value={draft.email}
                onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#D4DFDA] px-3 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium">বিকাশ নম্বর</label>
              <input
                type="tel"
                value={draft.bkashNumber}
                onChange={(e) => setDraft({ ...draft, bkashNumber: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#D4DFDA] px-3 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">নগদ নম্বর</label>
              <input
                type="tel"
                value={draft.nagadNumber}
                onChange={(e) => setDraft({ ...draft, nagadNumber: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#D4DFDA] px-3 font-mono text-sm"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">অফিস সময়</label>
            <input
              type="text"
              value={draft.officeHours}
              onChange={(e) => setDraft({ ...draft, officeHours: e.target.value })}
              className="min-h-[44px] w-full rounded-xl border border-[#D4DFDA] px-3.5 text-sm"
            />
          </div>
          <div className="border-t border-[#E9EFEC] pt-3">
            <p className="mb-2 text-sm font-semibold">কমিটির যোগাযোগ</p>
            <div className="space-y-2.5">
              {draft.committee.map((p, idx) => (
                <div key={idx} className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={p.role}
                    onChange={(e) => {
                      const next = [...draft.committee];
                      next[idx] = { ...p, role: e.target.value };
                      setDraft({ ...draft, committee: next });
                    }}
                    placeholder="পদবি"
                    className="min-h-[42px] rounded-lg border border-[#D4DFDA] px-2.5 text-xs"
                  />
                  <input
                    type="text"
                    value={p.name}
                    onChange={(e) => {
                      const next = [...draft.committee];
                      next[idx] = { ...p, name: e.target.value };
                      setDraft({ ...draft, committee: next });
                    }}
                    placeholder="নাম"
                    className="min-h-[42px] rounded-lg border border-[#D4DFDA] px-2.5 text-xs"
                  />
                  <input
                    type="tel"
                    value={p.phone}
                    onChange={(e) => {
                      const next = [...draft.committee];
                      next[idx] = { ...p, phone: e.target.value };
                      setDraft({ ...draft, committee: next });
                    }}
                    placeholder="মোবাইল"
                    className="min-h-[42px] rounded-lg border border-[#D4DFDA] px-2.5 font-mono text-xs"
                  />
                </div>
              ))}
            </div>
          </div>
          <button
            type="submit"
            className="min-h-[48px] w-full rounded-xl bg-[#0F5C46] px-4 text-sm font-semibold text-white hover:bg-[#0B4736]"
          >
            পরিবর্তন সংরক্ষণ করুন
          </button>
        </form>
      </BottomSheet>

      <ConfirmDialog
        open={clearConfirm}
        title="সব তথ্য মুছে ফেলুন"
        message="এটি সদস্য তালিকা, চাঁদা, অনুদান, কর্জে হাসানা, কিস্তি, আয়-ব্যয়ের হিসাব, নোটিশ এবং কমিটির সব নমুনা তথ্য মুছে একদম নতুনভাবে খালি করে দেবে (আপনার লগইন অ্যাকাউন্ট ঠিক থাকবে)।"
        confirmLabel="হ্যাঁ, সব মুছুন"
        destructive
        onCancel={() => setClearConfirm(false)}
        onConfirm={() => {
          onClearAllData();
          setClearConfirm(false);
          setFeedback('সব পুরনো ও নমুনা তথ্য মুছে ফেলা হয়েছে। এখন নিজের তথ্য যুক্ত করুন।');
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteUserTarget)}
        title="ব্যবহারকারী মুছে ফেলুন"
        message={`আপনি কি "${deleteUserTarget?.name ?? ''}"-এর অ্যাকাউন্ট মুছে ফেলতে চান?`}
        confirmLabel="হ্যাঁ, মুছুন"
        destructive
        onCancel={() => setDeleteUserTarget(null)}
        onConfirm={() => {
          if (deleteUserTarget) onDeleteUser(deleteUserTarget.id);
          setDeleteUserTarget(null);
        }}
      />

      <ConfirmDialog
        open={resetConfirm}
        title="নমুনা ডেটা লোড"
        message="এটি দেখার জন্য প্রাথমিক নমুনা সদস্য ও হিসাব লোড করবে। আপনার আসল তথ্য থাকলে আগে ব্যাকআপ নিয়ে নিন।"
        confirmLabel="নমুনা লোড করুন"
        destructive
        onCancel={() => setResetConfirm(false)}
        onConfirm={() => {
          onResetSampleData();
          setResetConfirm(false);
          setFeedback('প্রাথমিক নমুনা ডেটা লোড হয়েছে।');
        }}
      />
    </div>
  );
}
