import { useState } from 'react';

interface AppLogoProps {
  size?: number;
  className?: string;
}

export function AppLogo({ size = 40, className = '' }: AppLogoProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`flex shrink-0 items-center justify-center rounded-xl bg-[#0F5C46] text-white ${className}`}
        aria-label="ইত্তেহাদুল ওলামা ফাউন্ডেশন লোগো"
      >
        <svg viewBox="0 0 64 64" className="h-[68%] w-[68%]" fill="none">
          <path
            d="M32 14C24 20 19 27 19 34C19 42 24.5 47 32 47C39.5 47 45 42 45 34C45 27 40 20 32 14Z"
            stroke="#FFFFFF"
            strokeWidth="4.2"
            strokeLinejoin="round"
          />
          <path
            d="M14 31C14 42 22 50 32 50C42 50 50 42 50 31"
            stroke="#FFFFFF"
            strokeWidth="4.2"
            strokeLinecap="round"
          />
        </svg>
      </div>
    );
  }

  return (
    <img
      src="/src/assets/images/app_logo_mark_1798641123547.jpg"
      alt="ইত্তেহাদুল ওলামা ফাউন্ডেশন"
      width={size}
      height={size}
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      style={{ width: size, height: size }}
      className={`shrink-0 rounded-xl object-cover ${className}`}
    />
  );
}
