import React from 'react';
import { FIRESTORE_DATABASE_ID, FIREBASE_PROJECT_ID } from '../lib/firebase';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  isQuota: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '', isQuota: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const raw = error?.message || 'অপ্রত্যাশিত ত্রুটি ঘটেছে।';
    const isQuota = raw.includes('Quota exceeded') || raw.includes('resource-exhausted');
    return {
      hasError: true,
      errorMessage: raw,
      isQuota,
    };
  }

  componentDidCatch(error: Error): void {
    console.error('App ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      const upgradeUrl = `https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/firestore/databases/${FIRESTORE_DATABASE_ID}/data?openUpgradeDialog=true`;
      return (
        <div className="flex min-h-dvh items-center justify-center bg-[#F6F8F7] p-5 text-[#11221C]">
          <div className="w-full max-w-md rounded-2xl border border-[#E5C1C1] bg-white p-6 text-center shadow-xs">
            <h1 className="text-lg font-bold text-[#9F2B2B]">
              {this.state.isQuota ? 'দৈনিক ডেটাবেস সীমা শেষ হয়েছে' : 'ক্লাউড সংযোগে সমস্যা হয়েছে'}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#52645D]">
              {this.state.isQuota
                ? 'আজকের ফ্রি দৈনিক সীমা পূর্ণ হয়েছে। আগামীকাল সীমা স্বয়ংক্রিয়ভাবে পুনরায় চালু হবে।'
                : 'অনুগ্রহ করে ইন্টারনেট সংযোগ পরীক্ষা করুন অথবা পুনরায় লোড করুন।'}
            </p>
            {this.state.isQuota && (
              <a
                href={upgradeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#DEE6E2] px-4 text-xs font-semibold text-[#0F5C46] hover:bg-[#E9F3EF]"
              >
                Firebase Console-এ সীমা দেখুন
              </a>
            )}
            <div className="mt-4">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="min-h-[46px] w-full rounded-xl bg-[#0F5C46] px-4 text-sm font-semibold text-white hover:bg-[#0B4736]"
              >
                অ্যাপ পুনরায় লোড করুন
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
