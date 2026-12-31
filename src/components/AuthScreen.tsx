import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { Cloud, ShieldCheck } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { AppLogo } from './AppLogo';
import { PWAInstallButton } from './PWAInstallBanner';

interface AuthScreenProps {
  societyName: string;
  tagline: string;
}

export function AuthScreen({ societyName, tagline }: AuthScreenProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setError('লগইন বাতিল হয়েছে। আবার চেষ্টা করুন।');
      } else if (code === 'auth/popup-blocked') {
        setError('ব্রাউজার পপ-আপ ব্লক করেছে। পপ-আপ অনুমতি দিয়ে অথবা Chrome ব্রাউজারে খুলে চেষ্টা করুন।');
      } else if (code === 'auth/unauthorized-domain') {
        setError('এই ডোমেইনটি Firebase Authorized Domains-এ যুক্ত করা হয়নি। অ্যাডমিনকে জানান।');
      } else {
        setError('Google দিয়ে প্রবেশ করা যায়নি। ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#F6F8F7] lg:grid lg:grid-cols-12">
      {/* Desktop / tablet hero photography split */}
      <div className="relative hidden overflow-hidden bg-[#0F5C46] lg:col-span-5 lg:flex lg:flex-col lg:justify-between xl:col-span-6">
        {!heroImgFailed && (
          <img
            src="/src/assets/images/login_hero_banner_1798641124007.jpg"
            alt="ইত্তেহাদুল ওলামা ফাউন্ডেশনের কার্যালয়"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            className="absolute inset-0 h-full w-full object-cover"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0A3025]/92 via-[#0A3025]/55 to-[#0A3025]/35" />

        <div className="relative z-10 flex items-center gap-3 p-10">
          <AppLogo size={44} className="ring-1 ring-white/25" />
          <div className="text-white">
            <p className="text-lg font-bold tracking-tight">{societyName}</p>
            <p className="text-xs text-white/80">অনলাইন ক্লাউড সদস্য ব্যবস্থাপনা</p>
          </div>
        </div>

        <div className="relative z-10 max-w-xl p-10 pb-14 text-white">
          <h1 className="text-4xl font-bold leading-tight text-balance">
            স্বচ্ছ হিসাব ও নিরাপদ সদস্য তথ্য ব্যবস্থাপনা
          </h1>
          <p className="mt-4 text-base leading-relaxed text-white/85">{tagline}</p>
          <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/20 pt-6 text-sm text-white/90">
            <span>অনলাইন ক্লাউড সংরক্ষণ</span>
            <span aria-hidden="true">·</span>
            <span>ব্যক্তিগত গোপন হিসাব</span>
            <span aria-hidden="true">·</span>
            <span>অ্যাডমিন ও সুপার অ্যাডমিন নিয়ন্ত্রণ</span>
          </div>
        </div>
      </div>

      {/* Sign-in panel */}
      <div className="flex min-h-dvh flex-col justify-between px-5 py-6 sm:px-8 lg:col-span-7 lg:justify-center lg:px-12 xl:col-span-6">
        <div className="mx-auto w-full max-w-md">
          {/* Mobile header hero */}
          <div className="mb-6 overflow-hidden rounded-2xl bg-[#0F5C46] lg:hidden">
            <div className="relative h-36 w-full">
              {!heroImgFailed && (
                <img
                  src="/src/assets/images/login_hero_banner_1798641124007.jpg"
                  alt="ফাউন্ডেশনের প্রাঙ্গণ"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="h-full w-full object-cover"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#0A3025]/92 via-[#0A3025]/45 to-transparent" />
              <div className="absolute bottom-3.5 left-4 right-4 flex items-center gap-3">
                <AppLogo size={44} className="ring-1 ring-white/30" />
                <div className="min-w-0 text-white">
                  <h1 className="truncate text-lg font-bold leading-tight">{societyName}</h1>
                  <p className="truncate text-xs text-white/85">{tagline}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#DEE6E2] bg-white p-6 shadow-xs sm:p-7">
            <h2 className="text-xl font-bold text-[#11221C] sm:text-2xl">
              নিরাপদ প্রবেশ
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#52645D]">
              আপনার Google অ্যাকাউন্ট দিয়ে প্রবেশ করুন। সকল তথ্য অনলাইন ক্লাউড ডেটাবেসে নিরাপদে সংরক্ষিত থাকে এবং সব ফোনে সাথে সাথে হালনাগাদ হয়।
            </p>

            {error && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-[#E5C1C1] bg-[#FAEEEE] px-4 py-3 text-sm text-[#9F2B2B]"
              >
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="mt-5 flex min-h-[52px] w-full items-center justify-center gap-3 rounded-xl bg-[#0F5C46] px-4 py-3 text-[15px] font-semibold text-white transition-colors hover:bg-[#0B4736] disabled:opacity-60"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-5 w-5 shrink-0 rounded-full bg-white p-0.5"
              >
                <path
                  fill="#4285F4"
                  d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                />
              </svg>
              <span>{loading ? 'প্রবেশ করা হচ্ছে...' : 'Google দিয়ে প্রবেশ করুন'}</span>
            </button>

            <div className="mt-5 space-y-2.5 border-t border-[#E9EFEC] pt-4 text-xs leading-relaxed text-[#52645D]">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#0F5C46]" />
                <p>
                  নতুন সদস্যরা প্রবেশের পর নিজের তথ্য দিয়ে আবেদন জমা দেবেন। অ্যাডমিন বা সুপার অ্যাডমিন অনুমোদন দিলে শুধু নিজের হিসাব দেখতে পারবেন।
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <Cloud className="mt-0.5 h-4 w-4 shrink-0 text-[#0F5C46]" />
                <p>
                  অ্যাডমিন ও সুপার অ্যাডমিনদের লেখা সকল তথ্য রিয়েল-টাইমে নিরাপদ অনলাইন ডেটাবেসে সংরক্ষিত হয়।
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="mx-auto mt-6 w-full max-w-md">
          <PWAInstallButton />
        </div>
      </div>
    </div>
  );
}
