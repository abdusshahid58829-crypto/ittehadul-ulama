import React, { useMemo, useState } from 'react';
import { Check, Copy, Edit3, Pin, Plus, Trash2 } from 'lucide-react';
import type { NoticeItem } from '../types';
import {
  copyTextSafe,
  formatDateBn,
  formatMonthBn,
  generateId,
  getCurrentMonthISO,
  getTodayISO,
} from '../lib/format';
import { BottomSheet } from '../components/BottomSheet';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface NoticesViewProps {
  societyName: string;
  notices: NoticeItem[];
  defaultAuthor: string;
  canWrite: boolean;
  onSaveNotice: (notice: NoticeItem, isNew: boolean) => void;
  onDeleteNotice: (id: string) => void;
}

export function NoticesView({
  societyName,
  notices,
  defaultAuthor,
  canWrite,
  onSaveNotice,
  onDeleteNotice,
}: NoticesViewProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<NoticeItem | null>(null);
  const [title, setTitle] = useState('');
  const [month, setMonth] = useState(getCurrentMonthISO());
  const [date, setDate] = useState(getTodayISO());
  const [author, setAuthor] = useState(defaultAuthor);
  const [body, setBody] = useState('');
  const [pinned, setPinned] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<NoticeItem | null>(null);

  const sorted = useMemo(
    () =>
      [...notices].sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.date.localeCompare(a.date);
      }),
    [notices]
  );

  const openCreate = () => {
    if (!canWrite) return;
    setEditing(null);
    setTitle('');
    setMonth(getCurrentMonthISO());
    setDate(getTodayISO());
    setAuthor(defaultAuthor || 'সাধারণ সম্পাদক');
    setBody('');
    setPinned(false);
    setError(null);
    setFormOpen(true);
  };

  const openEdit = (n: NoticeItem) => {
    if (!canWrite) return;
    setEditing(n);
    setTitle(n.title);
    setMonth(n.month);
    setDate(n.date);
    setAuthor(n.author);
    setBody(n.body);
    setPinned(n.pinned);
    setError(null);
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite) return;
    setError(null);
    if (!title.trim()) return setError('নোটিশের শিরোনাম লিখুন।');
    if (!body.trim()) return setError('নোটিশের বিস্তারিত বিবরণ লিখুন।');

    const saved: NoticeItem = {
      id: editing ? editing.id : generateId('not'),
      title: title.trim(),
      month: month || getCurrentMonthISO(),
      date: date || getTodayISO(),
      author: author.trim() || 'কমিটি',
      body: body.trim(),
      pinned,
    };
    onSaveNotice(saved, !editing);
    setFormOpen(false);
  };

  const handleCopy = async (n: NoticeItem) => {
    const text = `${societyName}\nমাসিক নোটিশ (${formatMonthBn(n.month)})\n\n${n.title}\n${n.body}\n\nপ্রকাশক: ${n.author}\nতারিখ: ${formatDateBn(n.date)}`;
    const ok = await copyTextSafe(text);
    if (ok) {
      setCopiedId(n.id);
      setTimeout(() => setCopiedId(null), 1800);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#11221C] sm:text-2xl">মাসিক নোটিশ বোর্ড</h1>
          <p className="mt-0.5 text-sm text-[#52645D]">
            সাধারণ সভা, চাঁদার সময়সূচি এবং গুরুত্বপূর্ণ ঘোষণা
          </p>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#0F5C46] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0B4736]"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>নতুন নোটিশ</span>
          </button>
        )}
      </div>

      {sorted.length === 0 ? (
        <div className="rounded-2xl border border-[#DEE6E2] bg-white p-10 text-center text-sm text-[#52645D]">
          এখনো কোনো নোটিশ প্রকাশ করা হয়নি।
        </div>
      ) : (
        <div className="space-y-4">
          {sorted.map((n) => (
            <article key={n.id} className="rounded-2xl border border-[#DEE6E2] bg-white p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#52645D]">
                    {n.pinned ? 'গুরুত্বপূর্ণ · ' : ''}
                    {formatMonthBn(n.month)} <span aria-hidden="true">·</span> {formatDateBn(n.date)}
                  </p>
                  <h2 className="mt-1.5 text-lg font-bold text-[#11221C]">{n.title}</h2>
                </div>
                {n.pinned && <Pin className="mt-1 h-4 w-4 shrink-0 text-[#0F5C46]" />}
              </div>

              <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-[#30423C]">
                {n.body}
              </p>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E9EFEC] pt-3.5">
                <p className="text-xs text-[#52645D]">প্রকাশক: {n.author}</p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleCopy(n)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#DEE6E2] px-3 py-1.5 text-xs font-semibold text-[#11221C] hover:bg-[#EEF3F1]"
                  >
                    {copiedId === n.id ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#0F5C46]" />
                        <span>কপি হয়েছে</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>কপি / শেয়ার</span>
                      </>
                    )}
                  </button>
                  {canWrite && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEdit(n)}
                        aria-label="সম্পাদনা"
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-[#52645D] hover:bg-[#E9F3EF] hover:text-[#0F5C46]"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(n)}
                        aria-label="মুছে ফেলুন"
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-[#52645D] hover:bg-[#FAEEEE] hover:text-[#9F2B2B]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <BottomSheet
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'নোটিশ সম্পাদনা' : 'নতুন মাসিক নোটিশ প্রকাশ'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-xl border border-[#E5C1C1] bg-[#FAEEEE] px-3.5 py-2.5 text-sm text-[#9F2B2B]">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1 block text-sm font-medium text-[#11221C]">শিরোনাম *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="যেমন: মাসিক সাধারণ সভার বিজ্ঞপ্তি"
              className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] px-3.5 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="mb-1 block text-sm font-medium text-[#11221C]">মাস</label>
              <input
                type="month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-[#11221C]">তারিখ</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] px-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-[#11221C]">প্রকাশক / পদবি</label>
            <input
              type="text"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] px-3.5 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-[#11221C]">বিস্তারিত নোটিশ *</label>
            <textarea
              rows={5}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="সদস্যদের উদ্দেশ্যে বিস্তারিত বার্তা লিখুন..."
              className="w-full rounded-xl border border-[#D4DFDA] px-3.5 py-2.5 text-sm leading-relaxed"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-sm text-[#11221C]">
            <input
              type="checkbox"
              checked={pinned}
              onChange={(e) => setPinned(e.target.checked)}
              className="h-4 w-4 rounded accent-[#0F5C46]"
            />
            <span>গুরুত্বপূর্ণ হিসেবে উপরে পিন করে রাখুন</span>
          </label>

          <button
            type="submit"
            className="min-h-[48px] w-full rounded-xl bg-[#0F5C46] px-4 text-sm font-semibold text-white hover:bg-[#0B4736]"
          >
            {editing ? 'আপডেট করুন' : 'নোটিশ প্রকাশ করুন'}
          </button>
        </form>
      </BottomSheet>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="নোটিশ মুছে ফেলুন"
        message={`"${deleteTarget?.title ?? ''}" নোটিশটি মুছে ফেলতে চান?`}
        confirmLabel="মুছে ফেলুন"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteNotice(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
