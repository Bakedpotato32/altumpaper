import React, { useEffect, useState } from 'react';
import { Heart } from 'lucide-react';

interface SplashScreenProps {
  onDone: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onDone }) => {
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const fadeTimer = setTimeout(() => setFading(true), 950);
    const doneTimer = setTimeout(() => onDone(), 1350);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
    };
  }, [onDone]);

  return (
    <div
      className={`no-print fixed inset-0 z-[100] liquid-bg flex flex-col items-center justify-center transition-all duration-500 ${
        fading ? 'opacity-0 scale-105 pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      <div className="relative flex flex-col items-center animate-splash-pop">
        <div className="absolute -inset-6 rounded-[40px] bg-gradient-to-tr from-emerald-300/40 via-sky-300/40 to-pink-300/40 blur-2xl" />

        <div className="relative w-24 h-24 rounded-[30px] liquid-surface p-2.5 flex items-center justify-center shadow-2xl shadow-sky-900/10">
          <img
            src="./favicon.svg"
            alt="AltumPaper"
            className="w-full h-full rounded-[22px] shadow-sm"
          />
        </div>

        <div className="relative mt-5 text-center">
          <h1 className="text-2xl font-extrabold tracking-tight bg-gradient-to-r from-slate-900 via-sky-800 to-emerald-700 bg-clip-text text-transparent">
            AltumPaper
          </h1>
          <p className="text-xs font-bold text-slate-500 mt-0.5 tracking-wide">
            a product of Altumcore Corp.
          </p>
        </div>

        <div className="relative mt-5 w-28 h-1 rounded-full bg-white/70 overflow-hidden border border-white/80">
          <div className="h-full w-full bg-gradient-to-r from-emerald-400 via-sky-500 to-pink-500 animate-splash-bar rounded-full" />
        </div>
      </div>

      {/* Bottom Splash Signature */}
      <div className="absolute bottom-10 flex flex-col items-center gap-0.5 text-center">
        <div className="inline-flex items-center gap-1 text-xs font-extrabold text-slate-700">
          <span>made by karan with love</span>
          <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
        </div>
        <div className="text-[10px] font-bold text-slate-400">
          a product of Altumcore Corp.
        </div>
      </div>
    </div>
  );
};
