import { ArrowLeft, Mail, ShieldCheck } from 'lucide-react';
import React, { useEffect } from 'react';
import { useSite } from '../context/SiteContext';
import { getNormalizedDomain } from '../utils/seo';
import { ShowcaseHeader } from './ShowcaseHeader';
import { SiteFooter } from './SiteFooter';

export const LegalPage: React.FC = () => {
  const { config, navigate } = useSite();
  const domain = getNormalizedDomain(config);
  const curatorName = config.brand.curatorName || 'Himanshu Chandelkar';
  const contactEmail = (config.curator.contactEmail || 'direct@himanshuchandelkar.in')
    .trim()
    .toLowerCase();
  const accent = config.theme.accentColor || '#1DB954';

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  return (
    <div className="min-h-screen bg-[#050505] text-[#F4F4F5] flex flex-col">
      <ShowcaseHeader />

      <main className="flex-1 max-w-[760px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="mb-8">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigate('/');
            }}
            className="inline-flex items-center gap-2 text-xs sm:text-sm text-zinc-400 hover:text-zinc-100 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 rounded-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </a>
        </div>

        <header className="mb-12 pb-8 border-b border-zinc-800/80">
          <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.14em] text-zinc-400 mb-3">
            <ShieldCheck className="w-4 h-4" style={{ color: accent }} />
            <span>Site Information</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-white mb-4">
            Legal, Disclaimer &amp; Privacy
          </h1>
          <p className="text-sm sm:text-base leading-relaxed text-zinc-400">
            Plain-language summary of how <span className="text-zinc-200">{domain}</span> operates,
            its relationship to Spotify, and how visitor privacy is respected.
          </p>
          <p className="mt-3 text-xs font-mono text-zinc-500">Last updated: December 19, 2026</p>
        </header>

        <div className="space-y-10 text-sm sm:text-[15px] leading-relaxed text-zinc-300">
          <section className="space-y-3" aria-labelledby="disclaimer-heading">
            <h2
              id="disclaimer-heading"
              className="font-display text-xl font-medium text-white tracking-tight"
            >
              1. Independent Project Disclaimer
            </h2>
            <p>
              <strong className="font-medium text-white">{domain}</strong> is a personal,
              non-commercial playlist archive curated by {curatorName}. It is not authorized,
              sponsored, endorsed by, or officially affiliated with Spotify AB or any of its
              subsidiaries.
            </p>
            <p className="text-zinc-400">
              All playback takes place directly on Spotify&apos;s official platform via outbound
              links.
            </p>
          </section>

          <section className="space-y-3" aria-labelledby="trademarks-heading">
            <h2
              id="trademarks-heading"
              className="font-display text-xl font-medium text-white tracking-tight"
            >
              2. Trademarks &amp; Ownership
            </h2>
            <p>
              &ldquo;Spotify,&rdquo; the Spotify logo, and associated brand marks are registered
              trademarks of Spotify AB. References to Spotify on this site are used solely to
              identify where the curated playlists can be streamed.
            </p>
            <p className="text-zinc-400">
              Song titles, artist names, album metadata, and cover artwork belong exclusively to
              their respective copyright holders, artists, and record labels.
            </p>
          </section>

          <section className="space-y-3" aria-labelledby="privacy-heading">
            <h2
              id="privacy-heading"
              className="font-display text-xl font-medium text-white tracking-tight"
            >
              3. Privacy &amp; Zero-Tracking Notice
            </h2>
            <p>
              This website is built to collect no personal data from visitors. Specifically, this
              site uses:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-zinc-400">
              <li>No tracking or advertising cookies (no cookie banner required)</li>
              <li>No third-party analytics scripts, session recorders, or ad pixels</li>
              <li>No visitor accounts, comments, newsletter signups, or contact forms</li>
            </ul>
            <p className="text-zinc-400">
              Browser storage is used strictly on the site owner&apos;s own device for private
              playlist management and Spotify import sessions—not to track or profile visitors.
            </p>
          </section>

          <section className="space-y-3" aria-labelledby="third-party-heading">
            <h2
              id="third-party-heading"
              className="font-display text-xl font-medium text-white tracking-tight"
            >
              4. Third-Party Requests
            </h2>
            <p className="text-zinc-400">
              As with standard static websites, loading pages involves normal technical requests
              (which may transmit your IP address and browser user agent) to:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-zinc-400">
              <li>Cloudflare Pages for static hosting, HTTPS delivery, and edge security logs</li>
              <li>Spotify&apos;s CDN to display playlist cover artwork</li>
              <li>Google Fonts to load editorial typography</li>
            </ul>
          </section>

          <section className="space-y-3" aria-labelledby="copyright-heading">
            <h2
              id="copyright-heading"
              className="font-display text-xl font-medium text-white tracking-tight"
            >
              5. Copyright &amp; Removal Requests
            </h2>
            <p>
              No audio files or downloads are hosted on this site—only tracklist text, cover art
              references, and outbound links to Spotify.
            </p>
            <p className="text-zinc-400">
              If you are a rights holder or visitor with a privacy, attribution, or takedown
              request, please send an email and it will be addressed promptly.
            </p>
            <div className="pt-2">
              <a
                href={`mailto:${contactEmail}`}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-lg border border-zinc-800 bg-zinc-900/70 hover:bg-zinc-800 text-sm font-medium text-zinc-100 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400"
              >
                <Mail className="w-4 h-4" style={{ color: accent }} />
                <span>{contactEmail}</span>
              </a>
            </div>
          </section>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
};
