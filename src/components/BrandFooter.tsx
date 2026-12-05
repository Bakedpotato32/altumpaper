import React from 'react';
import { Heart, MessageCircle, RefreshCw } from 'lucide-react';
import { APP_VERSION, openWhatsAppChat } from '../lib/updater';

interface BrandFooterProps {
  onOpenAbout: () => void;
  hasUpdate?: boolean;
}

export const BrandFooter: React.FC<BrandFooterProps> = ({ onOpenAbout, hasUpdate }) => {
  return (
    <div className="no-print liquid-surface rounded-[26px] p-4 text-center space-y-2.5 mt-4">
      <div className="space-y-0.5">
        <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
          <span>made by karan with love</span>
          <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
        </div>
        <div className="text-[11px] font-bold text-slate-500">
          a product of Altumcore Corp. • v{APP_VERSION}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={openWhatsAppChat}
          className="btn-bouncy py-2.5 px-3 rounded-2xl bg-[#25D366] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm"
        >
          <MessageCircle className="w-4 h-4" /> Contact Dev
        </button>

        <button
          type="button"
          onClick={onOpenAbout}
          className={`btn-bouncy py-2.5 px-3 rounded-2xl text-xs font-extrabold flex items-center justify-center gap-1.5 border ${
            hasUpdate
              ? 'bg-gradient-to-r from-emerald-500 to-sky-500 text-white border-transparent shadow-sm'
              : 'bg-white text-slate-700 border-slate-200'
          }`}
        >
          <RefreshCw className="w-3.5 h-3.5" />
          {hasUpdate ? 'Update Ready!' : 'App Updates'}
        </button>
      </div>
    </div>
  );
};
