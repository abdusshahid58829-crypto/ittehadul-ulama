import React, { useState } from 'react';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { getShortRoleLabel } from '../lib/roles';

interface RecoveryCodeRedeemCardProps {
  onRedeem: (rawCode: string) => Promise<'admin' | 'super_admin'>;
  title?: string;
  subtitle?: string;
}

export function RecoveryCodeRedeemCard({
  onRedeem,
  title = 'অ্যাডমিন রিকভারি কোড',
  subtitle = 'সুপার অ্যাডমিনের দেওয়া ব্যক্তিগত কোড থাকলে এখানে দিয়ে পদ পুনরুদ্ধার করুন',
}: RecoveryCodeRedeemCardProps) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    const trimmed = code.trim();
    if (!trimmed) {
      setError('অনুগ্রহ করে আপনার ব্যক্তিগত রিকভারি কোডটি লিখুন।');
      return;
    }

    setSubmitting(true);
    try {
      const restoredRole = await onRedeem(trimmed);
      setCode('');
      setSuccessMsg(`সফল হয়েছে! আপনার অ্যাকাউন্ট ${getShortRoleLabel(restoredRole)} পদে পুনরুদ্ধার করা হয়েছে।`);
    } catch {
      setError('কোডটি সঠিক নয় অথবা আগে একবার ব্যবহার করা হয়েছে।');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="rounded-2xl border border-[#DEE6E2] bg-white p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-[#11221C]">
            <KeyRound className="h-4 w-4 shrink-0 text-[#0F5C46]" />
            <span>{title}</span>
          </h2>
          <p className="mt-0.5 text-xs text-[#52645D]">{subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setOpen((prev) => !prev);
            setError(null);
          }}
          className="min-h-[36px] shrink-0 whitespace-nowrap rounded-lg border border-[#D4DFDA] px-3 text-xs font-semibold text-[#0F5C46] hover:bg-[#E9F3EF]"
        >
          {open ? 'বন্ধ করুন' : 'কোড ব্যবহার'}
        </button>
      </div>

      {open && (
        <form onSubmit={handleSubmit} className="mt-4 space-y-3 border-t border-[#E9EFEC] pt-4">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-[#E5C1C1] bg-[#FAEEEE] px-3.5 py-2.5 text-xs font-medium text-[#9F2B2B]"
            >
              {error}
            </div>
          )}
          {successMsg && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-xl border border-[#C6DFD5] bg-[#E9F3EF] px-3.5 py-2.5 text-xs font-semibold text-[#0F5C46]"
            >
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <div>
            <label htmlFor="admin-recovery-code" className="mb-1 block text-xs font-medium text-[#11221C]">
              ব্যক্তিগত রিকভারি কোড
            </label>
            <input
              id="admin-recovery-code"
              type="text"
              autoComplete="off"
              spellCheck={false}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="IUF-XXXX-XXXX-XXXX-XXXX"
              className="min-h-[44px] w-full rounded-xl border border-[#D4DFDA] px-3.5 font-mono text-sm uppercase tracking-wider text-[#11221C] focus:border-[#0F5C46]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="min-h-[44px] w-full rounded-xl bg-[#0F5C46] px-4 text-sm font-semibold text-white hover:bg-[#0B4736] disabled:opacity-60"
          >
            {submitting ? 'যাচাই হচ্ছে...' : 'কোড যাচাই করে পদ পুনরুদ্ধার করুন'}
          </button>
        </form>
      )}
    </section>
  );
}
