import React from 'react';
import { useSite } from '../context/SiteContext';

export const SiteFooter: React.FC = () => {
  const { config, parsedRoute, navigate } = useSite();
  const { brand } = config;
  const isLegal = parsedRoute.page === 'legal';

  const handleLegalClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    navigate('/legal');
  };

  return (
    <footer className="border-t border-zinc-800/80 bg-[#050505]">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-8 pb-[max(1.75rem,env(safe-area-inset-bottom))] space-y-3 text-xs text-zinc-500">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-4">
          <p className="break-words">{brand.footerCopyright}</p>
          <p className="break-words">{brand.footerSubline}</p>
        </div>
        <div className="pt-3 border-t border-zinc-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-4 text-[11px] text-zinc-500/90">
          <p className="break-words">
            Independent playlist archive. Not affiliated with or endorsed by Spotify AB. Spotify is
            a trademark of Spotify AB.
          </p>
          <a
            href="/legal"
            onClick={handleLegalClick}
            className={`shrink-0 whitespace-nowrap underline-offset-4 transition-colors duration-150 hover:text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 rounded-sm ${
              isLegal ? 'text-zinc-200 underline' : 'text-zinc-400 hover:underline'
            }`}
          >
            Legal &amp; Privacy
          </a>
        </div>
      </div>
    </footer>
  );
};
