import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Disc3 } from 'lucide-react';
import { useSite } from '../context/SiteContext';
import { resolveSafeSpotifyProfileUrl } from '../utils/spotifyRedirect';

export const SpotifyRedirectPage: React.FC = () => {
  const { config, navigate } = useSite();
  const targetUrl = resolveSafeSpotifyProfileUrl(config.brand.spotifyProfileUrl);
  const accentColor = config.theme.accentColor || '#1DB954';
  const [inFrame, setInFrame] = useState(false);

  useEffect(() => {
    let embedded = false;
    try {
      embedded = window.self !== window.top;
    } catch {
      embedded = true;
    }
    setInFrame(embedded);

    if (!embedded) {
      window.location.replace(targetUrl);
    }
  }, [targetUrl]);

  return (
    <main className="min-h-[100dvh] bg-[#050505] text-[#F4F4F5] flex items-center justify-center p-4 sm:p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
      <div className="w-full max-w-md rounded-2xl border border-zinc-800/90 bg-[#0B0B0E] p-6 sm:p-8 text-center">
        <div
          className="mx-auto mb-5 w-12 h-12 rounded-xl border border-zinc-800 bg-zinc-950 flex items-center justify-center"
          style={{ color: accentColor }}
        >
          <Disc3 className={`w-6 h-6 ${inFrame ? '' : 'animate-spin'}`} />
        </div>

        <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-white">
          Opening Spotify Profile
        </h1>
        <p className="mt-2 text-sm text-zinc-400">
          {inFrame
            ? `Preview blocked automatic external navigation. Click below to open ${config.brand.curatorName} on Spotify.`
            : `Redirecting you straight to ${config.brand.curatorName} on Spotify.`}
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <a
            href={targetUrl}
            rel="noopener noreferrer"
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded-lg text-sm font-semibold text-[#050505] transition-opacity hover:opacity-90"
            style={{ backgroundColor: accentColor }}
          >
            <span>Open on Spotify</span>
            <ArrowUpRight className="w-4 h-4 shrink-0" />
          </a>

          <button
            type="button"
            onClick={() => navigate('/')}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg border border-zinc-800 bg-transparent hover:bg-zinc-900 text-sm font-medium text-zinc-300 hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>Back to Playlists</span>
          </button>
        </div>
      </div>
    </main>
  );
};
