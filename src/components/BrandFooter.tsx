import React from 'react';
import { Heart, MessageCircle, RefreshCw } from 'lucide-react';
import { hapticTap } from '../lib/haptics';
import { APP_VERSION, openWhatsAppChat } from '../lib/updater';

interface BrandFooterProps {
  onOpenAbout: () => void;
  hasUpdate?: boolean;
}

export const BrandFooter: React.FC<BrandFooterProps> = ({ onOpenAbout, hasUpdate }) => {
  return (
    <footer className="no-print pt-5 pb-2 px-2 flex flex-col items-center gap-3 text-center">
      {/* Hairline Gradient Divider */}
      <div className="w-28 h-px bg-gradient-to-r from-transparent via-slate-300/90 to-transparent" />

      {/* Sleek Signature */}
      <div className="flex flex-col items-center gap-1">
        <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/75 backdrop-blur-md border border-white shadow-sm">
          <span className="text-[11px] font-bold tracking-tight text-slate-700">
            made by <span className="font-extrabold text-slate-900">karan</span> with love
          </span>
          <Heart className="w-3 h-3 text-rose-500 fill-rose-500" />
        </div>

        <div className="text-[9.5px] font-extrabold uppercase tracking-[0.22em] text-slate-400 pt-0.5">
          a product of Altumcore Corp. · v{APP_VERSION}
        </div>
      </div>

      {/* Minimalist Pill Actions */}
      <div className="flex items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => {
            hapticTap();
            openWhatsAppChat();
          }}
          className="btn-bouncy px-3.5 py-1.5 rounded-full bg-white/85 backdrop-blur-md border border-emerald-200/80 text-emerald-700 text-[11px] font-extrabold flex items-center gap-1.5 shadow-sm"
        >
          <MessageCircle className="w-3.5 h-3.5 text-[#25D366]" />
          Contact Dev
        </button>

        <button
          type="button"
          onClick={() => {
            hapticTap();
            onOpenAbout();
          }}
          className={`btn-bouncy px-3.5 py-1.5 rounded-full text-[11px] font-extrabold flex items-center gap-1.5 shadow-sm border ${
            hasUpdate
              ? 'bg-gradient-to-r from-emerald-500 to-sky-500 text-white border-transparent'
              : 'bg-white/85 backdrop-blur-md text-slate-600 border-slate-200/80'
          }`}
        >
          <RefreshCw className="w-3 h-3" />
          {hasUpdate ? 'Update Ready' : 'Updates'}
        </button>
      </div>
    </footer>
  );
};
