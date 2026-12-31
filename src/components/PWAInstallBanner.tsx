import { useState } from 'react';
import { Download, Smartphone, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../lib/usePWAInstall';
import { BottomSheet } from './BottomSheet';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          compact
            ? 'inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-[#DEE6E2] bg-white px-3 py-2 text-xs font-semibold text-[#0F5C46] transition-colors hover:bg-[#E9F3EF]'
            : 'inline-flex min-h-[44px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#0F5C46] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0B4736]'
        }
      >
        <Download className="h-4 w-4 shrink-0" />
        <span>{compact ? 'অ্যাপ ইনস্টল' : 'অ্যান্ড্রয়েড ফোনে অ্যাপ ইনস্টল করুন'}</span>
      </button>

      <BottomSheet
        open={showGuide}
        onClose={() => setShowGuide(false)}
        title={isIOS ? 'iPhone / iPad-এ ইনস্টল করুন' : 'অ্যান্ড্রয়েড ফোনে অ্যাপ ইনস্টল করুন'}
        subtitle="হোম স্ক্রিন থেকে সরাসরি অ্যাপের মতো ব্যবহার করুন"
      >
        <div className="space-y-4 text-[15px] leading-relaxed text-[#33463F]">
          <div className="flex items-start gap-3">
            <Smartphone className="mt-1 h-5 w-5 shrink-0 text-[#0F5C46]" />
            <p>
              {isIOS
                ? 'Safari ব্রাউজারের নিচে Share বাটনে ট্যাপ করুন, এরপর "Add to Home Screen" নির্বাচন করুন।'
                : 'Chrome ব্রাউজারের উপরের ডানদিকের মেনু (⋮) আইকনে ট্যাপ করে "Install app" অথবা "Add to Home screen" নির্বাচন করুন।'}
            </p>
          </div>
          <p className="border-t border-[#DEE6E2] pt-3 text-sm text-[#52645D]">
            ইনস্টল করার পর ইন্টারনেট ছাড়াই এই অ্যাপের সকল তথ্য দেখতে ও হিসাব সংরক্ষণ করতে পারবেন।
          </p>
          <button
            type="button"
            onClick={() => setShowGuide(false)}
            className="min-h-[44px] w-full rounded-xl bg-[#0F5C46] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0B4736]"
          >
            বুঝেছি
          </button>
        </div>
      </BottomSheet>
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-xl bg-[#A14F0B] px-4 py-2 text-xs font-medium text-white shadow-lg lg:bottom-5"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>অফলাইন মোড — সংরক্ষিত তথ্য দেখানো হচ্ছে</span>
    </div>
  );
}
