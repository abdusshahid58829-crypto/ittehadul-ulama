import React, { useMemo, useState } from 'react';
import { Download, Plus, Trash2 } from 'lucide-react';
import type { LedgerEntry, LedgerEntryType } from '../types';
import {
  formatBDT,
  formatDateBn,
  generateId,
  getTodayISO,
  parsePositiveNumber,
} from '../lib/format';
import { BottomSheet } from '../components/BottomSheet';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface LedgerViewProps {
  ledger: LedgerEntry[];
  canWrite: boolean;
  onAddEntry: (entry: LedgerEntry) => void;
  onDeleteEntry: (id: string) => void;
}

const INCOME_CATEGORIES = [
  'মাসিক চাঁদা',
  'অনুদান',
  'বিনিয়োগ মুনাফা',
  'কিস্তি আদায়',
  'ভর্তি ফি',
  'অন্যান্য আয়',
];

const EXPENSE_CATEGORIES = [
  'কর্জে হাসানা বিতরণ',
  'বিনিয়োগ বিতরণ',
  'অফিস ও আপ্যায়ন',
  'সমাজ কল্যাণ সহায়তা',
  'ছাপা ও স্টেশনারি',
  'অন্যান্য ব্যয়',
];

export function LedgerView({ ledger, canWrite, onAddEntry, onDeleteEntry }: LedgerViewProps) {
  const [filterType, setFilterType] = useState<'all' | LedgerEntryType>('all');
  const [monthFilter, setMonthFilter] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [type, setType] = useState<LedgerEntryType>('expense');
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[2]);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LedgerEntry | null>(null);

  const filtered = useMemo(() => {
    return [...ledger]
      .filter((e) => {
        if (filterType !== 'all' && e.type !== filterType) return false;
        if (monthFilter && !e.date.startsWith(monthFilter)) return false;
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  }, [ledger, filterType, monthFilter]);

  const totalIncome = useMemo(
    () =>
      ledger
        .filter((e) => (!monthFilter || e.date.startsWith(monthFilter)) && e.type === 'income')
        .reduce((s, e) => s + e.amount, 0),
    [ledger, monthFilter]
  );

  const totalExpense = useMemo(
    () =>
      ledger
        .filter((e) => (!monthFilter || e.date.startsWith(monthFilter)) && e.type === 'expense')
        .reduce((s, e) => s + e.amount, 0),
    [ledger, monthFilter]
  );

  const balance = totalIncome - totalExpense;
  const maxBar = Math.max(1, totalIncome, totalExpense);

  const openCreate = (presetType: LedgerEntryType) => {
    if (!canWrite) return;
    setType(presetType);
    setCategory(presetType === 'income' ? INCOME_CATEGORIES[5] : EXPENSE_CATEGORIES[2]);
    setTitle('');
    setAmount('');
    setDate(getTodayISO());
    setNote('');
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite) return;
    setFormError(null);
    const num = parsePositiveNumber(amount);
    if (!title.trim()) return setFormError('বিবরণ লিখুন।');
    if (num <= 0) return setFormError('সঠিক টাকার পরিমাণ দিন।');

    const entry: LedgerEntry = {
      id: generateId('led'),
      type,
      category,
      title: title.trim(),
      amount: num,
      date: date || getTodayISO(),
      note: note.trim() || undefined,
    };
    onAddEntry(entry);
    setFormOpen(false);
  };

  const handleExportCSV = () => {
    const header = ['তারিখ', 'ধরন', 'খাত', 'বিবরণ', 'পরিমাণ (৳)', 'মন্তব্য'];
    const rows = filtered.map((e) => [
      e.date,
      e.type === 'income' ? 'আয়' : 'ব্যয়',
      e.category,
      e.title,
      String(e.amount),
      e.note ?? '',
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `samity-ledger-${getTodayISO()}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#11221C] sm:text-2xl">আয়-ব্যয়ের হিসাব</h1>
          <p className="mt-0.5 text-sm text-[#52645D]">
            সমিতির সকল আয়, ব্যয় এবং নিট তহবিলের স্বচ্ছ ক্যাশবুক
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#DEE6E2] bg-white px-3.5 py-2 text-sm font-medium text-[#11221C] hover:bg-[#EEF3F1]"
          >
            <Download className="h-4 w-4" />
            <span>CSV</span>
          </button>
          {canWrite && (
            <>
              <button
                type="button"
                onClick={() => openCreate('income')}
                className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#DEE6E2] bg-white px-3.5 py-2 text-sm font-semibold text-[#0F5C46] hover:bg-[#E9F3EF]"
              >
                <Plus className="h-4 w-4" />
                <span>আয়</span>
              </button>
              <button
                type="button"
                onClick={() => openCreate('expense')}
                className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#0F5C46] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0B4736]"
              >
                <Plus className="h-4 w-4" />
                <span>ব্যয়</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Summary & Visual Bar */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="grid grid-cols-3 gap-3 lg:col-span-7">
          <div className="rounded-2xl border border-[#DEE6E2] bg-white p-4">
            <p className="text-xs text-[#52645D]">মোট আয়</p>
            <p className="mt-1.5 font-mono text-lg font-semibold text-[#0F5C46] tabular-nums sm:text-xl">
              {formatBDT(totalIncome)}
            </p>
          </div>
          <div className="rounded-2xl border border-[#DEE6E2] bg-white p-4">
            <p className="text-xs text-[#52645D]">মোট ব্যয়</p>
            <p className="mt-1.5 font-mono text-lg font-semibold text-[#9F2B2B] tabular-nums sm:text-xl">
              {formatBDT(totalExpense)}
            </p>
          </div>
          <div className="rounded-2xl border border-[#DEE6E2] bg-white p-4">
            <p className="text-xs text-[#52645D]">নিট স্থিতি</p>
            <p
              className={`mt-1.5 font-mono text-lg font-semibold tabular-nums sm:text-xl ${
                balance >= 0 ? 'text-[#11221C]' : 'text-[#9F2B2B]'
              }`}
            >
              {formatBDT(balance)}
            </p>
          </div>
        </div>

        <div className="flex flex-col justify-center gap-3 rounded-2xl border border-[#DEE6E2] bg-white p-4 lg:col-span-5">
          <div>
            <div className="flex justify-between text-xs text-[#52645D] tabular-nums">
              <span>আয়</span>
              <span>{formatBDT(totalIncome)}</span>
            </div>
            <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-[#E9EFEC]">
              <div
                className="h-full rounded-full bg-[#0F5C46]"
                style={{ width: `${Math.round((totalIncome / maxBar) * 100)}%` }}
              />
            </div>
          </div>
          <div>
            <div className="flex justify-between text-xs text-[#52645D] tabular-nums">
              <span>ব্যয়</span>
              <span>{formatBDT(totalExpense)}</span>
            </div>
            <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-[#E9EFEC]">
              <div
                className="h-full rounded-full bg-[#9F2B2B]"
                style={{ width: `${Math.round((totalExpense / maxBar) * 100)}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex items-center gap-1 rounded-xl bg-[#E7EEEB] p-1">
          {(
            [
              { id: 'all', label: 'সকল লেনদেন' },
              { id: 'income', label: 'আয়' },
              { id: 'expense', label: 'ব্যয়' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilterType(t.id)}
              className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap ${
                filterType === t.id ? 'bg-white text-[#11221C] shadow-xs' : 'text-[#52645D]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <input
            type="month"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            aria-label="মাস অনুযায়ী ফিল্টার"
            className="min-h-[42px] rounded-xl border border-[#D4DFDA] bg-white px-3 text-sm"
          />
          {monthFilter && (
            <button
              type="button"
              onClick={() => setMonthFilter('')}
              className="min-h-[42px] whitespace-nowrap rounded-xl border border-[#DEE6E2] bg-white px-3 text-xs font-semibold text-[#52645D] hover:bg-[#EEF3F1]"
            >
              সব মাস
            </button>
          )}
        </div>
      </div>

      {/* Ledger entries */}
      <div className="overflow-hidden rounded-2xl border border-[#DEE6E2] bg-white">
        {filtered.length === 0 ? (
          <p className="p-10 text-center text-sm text-[#52645D]">কোনো লেনদেন পাওয়া যায়নি।</p>
        ) : (
          <div className="divide-y divide-[#E9EFEC]">
            {filtered.map((entry) => (
              <div
                key={entry.id}
                className="flex items-start justify-between gap-3 px-4 py-3.5 sm:px-5"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-semibold text-[#11221C]">{entry.title}</p>
                  <p className="mt-0.5 text-xs text-[#52645D]">
                    {entry.type === 'income' ? 'আয়' : 'ব্যয়'} <span aria-hidden="true">·</span>{' '}
                    {entry.category} <span aria-hidden="true">·</span> {formatDateBn(entry.date)}
                  </p>
                  {entry.note && <p className="mt-1 text-xs text-[#3D4F49]">{entry.note}</p>}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <span
                    className={`font-mono text-sm font-semibold tabular-nums ${
                      entry.type === 'income' ? 'text-[#0F5C46]' : 'text-[#9F2B2B]'
                    }`}
                  >
                    {entry.type === 'income' ? '+' : '−'} {formatBDT(entry.amount)}
                  </span>
                  {canWrite && (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(entry)}
                      aria-label="মুছে ফেলুন"
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-[#6B7E77] hover:bg-[#FAEEEE] hover:text-[#9F2B2B]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Income / Expense Sheet */}
      <BottomSheet
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={type === 'income' ? 'নতুন আয় যুক্ত করুন' : 'নতুন ব্যয় যুক্ত করুন'}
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
                setType('income');
                setCategory(INCOME_CATEGORIES[5]);
              }}
              className={`min-h-[40px] rounded-lg text-sm font-semibold ${
                type === 'income' ? 'bg-white text-[#11221C] shadow-xs' : 'text-[#52645D]'
              }`}
            >
              আয়
            </button>
            <button
              type="button"
              onClick={() => {
                setType('expense');
                setCategory(EXPENSE_CATEGORIES[2]);
              }}
              className={`min-h-[40px] rounded-lg text-sm font-semibold ${
                type === 'expense' ? 'bg-white text-[#11221C] shadow-xs' : 'text-[#52645D]'
              }`}
            >
              ব্যয়
            </button>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-[#11221C]">খাত নির্বাচন</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] bg-white px-3.5 text-sm"
            >
              {(type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-[#11221C]">বিবরণ *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={type === 'income' ? 'যেমন: ব্যাংক মুনাফা বা বিশেষ জমা' : 'যেমন: সাধারণ সভার আপ্যায়ন খরচ'}
              className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] px-3.5 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="mb-1 block text-sm font-medium text-[#11221C]">পরিমাণ (৳) *</label>
              <input
                type="text"
                inputMode="numeric"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] px-3.5 font-mono text-sm tabular-nums"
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
            <label className="mb-1 block text-sm font-medium text-[#11221C]">মন্তব্য (ঐচ্ছিক)</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="ভাউচার নম্বর বা নোট"
              className="min-h-[46px] w-full rounded-xl border border-[#D4DFDA] px-3.5 text-sm"
            />
          </div>

          <button
            type="submit"
            className="min-h-[48px] w-full rounded-xl bg-[#0F5C46] px-4 text-sm font-semibold text-white hover:bg-[#0B4736]"
          >
            হিসাবে যুক্ত করুন
          </button>
        </form>
      </BottomSheet>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="লেনদেন মুছে ফেলুন"
        message={`"${deleteTarget?.title ?? ''}" (${formatBDT(deleteTarget?.amount ?? 0)}) হিসাব থেকে মুছে ফেলতে চান?`}
        confirmLabel="মুছে ফেলুন"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteEntry(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
