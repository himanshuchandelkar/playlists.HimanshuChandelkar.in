import { Playlist, SiteConfig, Track } from '../types/site';
import { formatTotalDuration, sanitizeExternalUrl } from './crypto';
import { parseMoodTags } from './moodTags';
import { resolvePlaylistCategory } from './playlistCategory';
import { findPlaylistBySlug, getPlaylistPath } from './playlistSlug';
import { isSpotifyRedirectPath } from './spotifyRedirect';

const JSON_LD_SCRIPT_ID = 'structured-data-jsonld';

export interface RouteSeoBundle {
  title: string;
  description: string;
  keywords: string;
  canonicalUrl: string;
  ogType: 'website' | 'profile' | 'music.playlist';
  robotsDirective: string;
  socialImage: string;
  socialImageAlt: string;
  socialImageType?: string;
  socialImageWidth?: number;
  socialImageHeight?: number;
  jsonLd: Record<string, unknown> | null;
  noscriptHtml: string;
}

const VERIFIED_PROFILE_SAME_AS = [
  'https://himanshuchandelkar.in',
  'https://playlists.himanshuchandelkar.in',
  'https://open.spotify.com/user/31k3rzl2pqg2l5ycjf7pnfzivryi',
  'https://www.linkedin.com/in/himanshuchandelkar',
  'https://www.instagram.com/himanshuchandelkar',
  'https://x.com/0x_HimanshuX',
  'https://www.threads.com/@himanshuchandelkar',
  'https://www.youtube.com/@Himanshuchandelkar',
  'https://www.youtube.com/@himanshuyt2007',
  'https://substack.com/@himanshuchandelkar',
  'https://medium.com/@Himanshuchandelkar',
  'https://github.com/himanshuchandelkar',
  'https://www.kaggle.com/himanshuchandelkar',
  'https://www.reddit.com/user/himanshuchandelkar',
  'https://gravatar.com/himanshuchandelkar',
];

function normalizeSocialUrl(rawUrl: string): string {
  const clean = sanitizeExternalUrl(rawUrl).replace(/\/+$/, '');
  if (!clean.startsWith('http://') && !clean.startsWith('https://')) return '';
  return clean.replace(/^(https?:\/\/(?:www\.)?linkedin\.com)\/In\//i, '$1/in/');
}

export function escapeHtml(input: string): string {
  return String(input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function escapeXml(input: string): string {
  return String(input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function safeJsonLdStringify(payload: Record<string, unknown>): string {
  return JSON.stringify(payload, null, 2).replace(/</g, '\\u003c');
}

export function truncateAtWord(input: string, maxLen: number): string {
  const clean = (input || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, Math.max(0, maxLen - 3));
  const lastSpace = sliced.lastIndexOf(' ');
  const base = lastSpace > maxLen * 0.6 ? sliced.slice(0, lastSpace) : sliced;
  return `${base.replace(/[,;:.!?-]+$/, '').trimEnd()}...`;
}

export function extractTopArtists(tracks: Track[], limit = 8): string[] {
  const counts = new Map<string, { label: string; count: number }>();
  for (const track of tracks) {
    const rawArtists = (track.artist || '')
      .split(/,|&|\bfeat\.?\b|\bft\.?\b/i)
      .map((name) => name.trim())
      .filter((name) => name.length > 1);
    for (const artist of rawArtists) {
      const key = artist.toLowerCase();
      const existing = counts.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(key, { label: artist, count: 1 });
      }
    }
  }
  return Array.from(counts.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, limit)
    .map((entry) => entry.label);
}

export function toIso8601Duration(duration: string): string | undefined {
  const parts = (duration || '').trim().split(':').map(Number);
  if (parts.some((n) => Number.isNaN(n) || n < 0)) return undefined;
  if (parts.length === 2) {
    return `PT${parts[0]}M${parts[1]}S`;
  }
  if (parts.length === 3) {
    return `PT${parts[0]}H${parts[1]}M${parts[2]}S`;
  }
  return undefined;
}

export function getCanonicalOrigin(config: SiteConfig, explicitOrigin?: string): string {
  if (explicitOrigin) {
    return explicitOrigin.replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, '');
  }
  const cleanDomain = (config.brand.domainName || 'playlists.himanshuchandelkar.in')
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '')
    .toLowerCase();
  return `https://${cleanDomain}`;
}

export function getNormalizedDomain(config: SiteConfig): string {
  return (config.brand.domainName || 'playlists.himanshuchandelkar.in')
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '')
    .toLowerCase();
}

export function buildSeoTitle(config: SiteConfig): string {
  const curator = config.brand.curatorName?.trim() || getNormalizedDomain(config);
  const candidate = `${curator} | Curated Spotify Playlists`;
  if (candidate.length <= 60) return candidate;
  return `${getNormalizedDomain(config)} | Spotify Playlists`;
}

export function buildPlaylistSeoTitle(config: SiteConfig, playlist: Playlist): string {
  const curator = config.brand.curatorName?.trim() || getNormalizedDomain(config);
  const full = `${playlist.title} | Spotify Playlist by ${curator}`;
  if (full.length <= 64) return full;
  const medium = `${playlist.title} | ${curator} Spotify Playlist`;
  if (medium.length <= 64) return medium;
  return `${playlist.title} | ${curator}`;
}

function formatNameListWithinBudget(prefix: string, names: string[], maxLen: number): string {
  const cleanNames = names.map((n) => n.trim()).filter(Boolean);
  if (cleanNames.length === 0) return '';

  const formatJoin = (items: string[]) => {
    if (items.length === 1) return `${prefix}${items[0]}.`;
    return `${prefix}${items.slice(0, -1).join(', ')} & ${items[items.length - 1]}.`;
  };

  // Pick the most complete subset in order that stays cleanly under maxLen without trailing "..."
  const chosen: string[] = [];
  for (const name of cleanNames) {
    const trial = [...chosen, name];
    if (formatJoin(trial).length <= maxLen) {
      chosen.push(name);
    }
  }
  if (chosen.length > 0) {
    return formatJoin(chosen);
  }
  return truncateAtWord(`${prefix}${cleanNames[0]}.`, maxLen);
}

export function buildSeoDescription(config: SiteConfig): string {
  const visible = config.playlists.filter((p) => p.visible);
  const curator = config.brand.curatorName?.trim() || getNormalizedDomain(config);
  const titles = visible.map((p) => p.title);

  if (titles.length > 0) {
    return formatNameListWithinBudget(`Curated Spotify playlists by ${curator} - `, titles, 118);
  }

  return `Curated Spotify playlists and full tracklists by ${curator}.`;
}

export function buildPlaylistSeoDescription(config: SiteConfig, playlist: Playlist): string {
  const curator = config.brand.curatorName?.trim() || getNormalizedDomain(config);
  const topArtists = extractTopArtists(playlist.tracks, 3);
  const cleanDesc = (playlist.description || '').replace(/\s+/g, ' ').trim();
  const descSentence = cleanDesc
    ? /[.!?]$/.test(cleanDesc)
      ? cleanDesc
      : `${cleanDesc}.`
    : '';
  const trackLabel = `${playlist.tracks.length} ${playlist.tracks.length === 1 ? 'track' : 'tracks'}`;

  if (descSentence) {
    const withArtists =
      topArtists.length > 0
        ? `${descSentence} ${trackLabel} featuring ${topArtists.join(', ')} - curated by ${curator}.`
        : '';
    if (withArtists && withArtists.length <= 155) {
      return withArtists;
    }
    const withCurator = `${descSentence} ${trackLabel} curated by ${curator} on Spotify.`;
    if (withCurator.length <= 155) {
      return withCurator;
    }
    if (descSentence.length <= 155) {
      return descSentence;
    }
    return truncateAtWord(descSentence, 155);
  }

  if (topArtists.length > 0) {
    const candidate = `Stream ${playlist.title} on Spotify - ${trackLabel} featuring ${topArtists.join(', ')}, curated by ${curator}.`;
    if (candidate.length <= 155) return candidate;
  }
  return `Stream ${playlist.title} on Spotify - ${trackLabel} curated by ${curator}.`;
}

export function buildPlaylistKeywords(config: SiteConfig, playlist: Playlist): string {
  const curator = config.brand.curatorName?.trim() || config.brand.domainName;
  const category = resolvePlaylistCategory(playlist);
  const moodTags = parseMoodTags(playlist.mood);
  const topArtists = extractTopArtists(playlist.tracks, 6);
  const parts = Array.from(
    new Set(
      [
        playlist.title,
        `${playlist.title} Spotify playlist`,
        ...moodTags.map((tag) => `${tag} playlist`),
        ...moodTags,
        category ? `${category} Spotify playlist` : '',
        ...topArtists,
        curator,
        `${curator} Spotify playlists`,
        'Spotify playlist',
      ]
        .map((v) => (v || '').trim())
        .filter(Boolean)
    )
  );
  return parts.join(', ');
}

export function buildSiteKeywords(config: SiteConfig): string {
  const visible = config.playlists.filter((p) => p.visible);
  const curator = config.brand.curatorName?.trim() || config.brand.domainName;
  const topArtists = extractTopArtists(
    visible.flatMap((p) => p.tracks),
    8
  );
  const parts = Array.from(
    new Set(
      [
        curator,
        `${curator} Spotify playlists`,
        'Spotify playlists',
        'curated Spotify playlists',
        ...visible.map((p) => p.title),
        ...visible.flatMap((p) => parseMoodTags(p.mood)),
        ...topArtists,
      ]
        .map((v) => (v || '').trim())
        .filter(Boolean)
    )
  );
  return parts.join(', ');
}

function buildPlaylistSchema(
  playlist: Playlist,
  curatorId: string,
  origin: string,
  allVisible: Playlist[],
  maxTracks = 25
) {
  const category = resolvePlaylistCategory(playlist);
  const topArtists = extractTopArtists(playlist.tracks, 6);
  const genres = Array.from(
    new Set([category, ...parseMoodTags(playlist.mood)].map((v) => v?.trim()).filter(Boolean))
  );
  const pageUrl = `${origin}${getPlaylistPath(playlist, allVisible)}`;
  const spotifyUrl = sanitizeExternalUrl(playlist.spotifyUrl);

  return {
    '@type': 'MusicPlaylist',
    '@id': `${pageUrl}#playlist`,
    name: playlist.title,
    description: playlist.description,
    url: pageUrl,
    ...(spotifyUrl.startsWith('http') ? { sameAs: spotifyUrl } : {}),
    ...(playlist.coverUrl ? { image: playlist.coverUrl } : {}),
    numTracks: playlist.tracks.length,
    genre: genres,
    ...(playlist.year ? { datePublished: playlist.year } : {}),
    keywords: Array.from(new Set([...genres, ...topArtists, 'Spotify Playlist'])).join(', '),
    creator: { '@id': curatorId },
    track: playlist.tracks.slice(0, maxTracks).map((tr, index) => {
      const isoDuration = toIso8601Duration(tr.duration);
      return {
        '@type': 'MusicRecording',
        position: index + 1,
        name: tr.title,
        byArtist: {
          '@type': 'MusicGroup',
          name: tr.artist,
        },
        ...(isoDuration ? { duration: isoDuration } : {}),
        url: sanitizeExternalUrl(tr.spotifyTrackUrl || playlist.spotifyUrl),
      };
    }),
  };
}

function buildCuratorEntity(config: SiteConfig, origin: string) {
  const curatorId = `${origin}/#curator`;

  const seenSameAs = new Set<string>();
  const sameAsLinks: string[] = [];
  for (const rawUrl of [
    config.curator.websiteUrl || '',
    config.brand.spotifyProfileUrl,
    config.curator.linkedinUrl || '',
    config.curator.instagramUrl || '',
    ...VERIFIED_PROFILE_SAME_AS,
    ...config.curator.socialButtons
      .filter((b) => b.visible && b.actionType === 'link')
      .map((b) => b.url),
    ...config.hero.actionButtons
      .filter((b) => b.visible && b.actionType === 'link')
      .map((b) => b.url),
  ]) {
    const cleanUrl = normalizeSocialUrl(rawUrl);
    if (!cleanUrl) continue;
    const lower = cleanUrl.toLowerCase();
    if (
      lower === 'https://www.instagram.com' ||
      lower === 'https://instagram.com' ||
      lower === 'https://www.linkedin.com' ||
      lower === 'https://linkedin.com'
    ) {
      continue;
    }
    if (!seenSameAs.has(lower)) {
      seenSameAs.add(lower);
      sameAsLinks.push(cleanUrl);
    }
  }

  const curatorRole = config.brand.curatorRole?.trim() || 'Playlist Curator';
  const fullName = (config.brand.curatorName || 'Himanshu Chandelkar').trim();
  const nameParts = fullName.split(/\s+/).filter(Boolean);
  const givenName = nameParts[0] || fullName;
  const familyName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : undefined;

  const alternateNames = Array.from(
    new Set(
      [
        givenName,
        '0x_HimanshuX',
        config.brand.spotifyHandle?.trim() || '',
      ].filter((val) => val && val.toLowerCase() !== fullName.toLowerCase())
    )
  );

  const entityHomeUrl = normalizeSocialUrl(config.curator.websiteUrl || '') || `${origin}/about`;
  const cleanEmail = (config.curator.contactEmail || '').trim().toLowerCase();

  return {
    '@type': 'Person',
    '@id': curatorId,
    name: fullName,
    givenName,
    ...(familyName ? { familyName } : {}),
    alternateName: alternateNames,
    jobTitle: curatorRole,
    description: config.curator.bio,
    ...(config.brand.curatorAvatarUrl ? { image: config.brand.curatorAvatarUrl } : {}),
    url: entityHomeUrl,
    mainEntityOfPage: `${origin}/about`,
    ...(cleanEmail ? { email: `mailto:${cleanEmail}` } : {}),
    ...(config.curator.location
      ? {
          homeLocation: {
            '@type': 'Place',
            name: config.curator.location,
          },
        }
      : {}),
    sameAs: sameAsLinks,
    knowsAbout: ['Spotify Playlist Curation', 'Music Curation'],
  };
}

export function buildStructuredDataGraph(
  config: SiteConfig,
  canonicalUrl: string,
  explicitOrigin?: string
) {
  const origin = getCanonicalOrigin(config, explicitOrigin);
  const visiblePlaylists = config.playlists.filter((p) => p.visible);
  const curatorId = `${origin}/#curator`;
  const websiteId = `${origin}/#website`;
  const playlistListId = `${origin}/#playlists`;

  const featuredPlaylist =
    visiblePlaylists.find((p) => p.featured) || visiblePlaylists[0] || null;
  const totalTracks = visiblePlaylists.reduce((sum, p) => sum + p.tracks.length, 0);
  const topArtists = extractTopArtists(
    visiblePlaylists.flatMap((p) => p.tracks),
    12
  );

  const playlistNames = visiblePlaylists.map((p) => p.title).join(', ');
  const faqItems = [
    {
      '@type': 'Question',
      name: `What Spotify playlists does ${config.brand.curatorName} curate?`,
      acceptedAnswer: {
        '@type': 'Answer',
        text: visiblePlaylists.length
          ? `${config.brand.curatorName} curates ${visiblePlaylists.length} public Spotify playlists (${totalTracks} tracks total) on ${config.brand.domainName}: ${playlistNames}.`
          : `${config.brand.curatorName} curates hand-sequenced Spotify playlists on ${config.brand.domainName}.`,
      },
    },
    ...(featuredPlaylist
      ? [
          {
            '@type': 'Question',
            name: `What kind of music is on "${featuredPlaylist.title}"?`,
            acceptedAnswer: {
              '@type': 'Answer',
              text: `${featuredPlaylist.description} It includes ${featuredPlaylist.tracks.length} tracks curated by ${config.brand.curatorName} and can be streamed directly on Spotify.`,
            },
          },
        ]
      : []),
    {
      '@type': 'Question',
      name: `Which artists are featured in ${config.brand.curatorName}'s playlists?`,
      acceptedAnswer: {
        '@type': 'Answer',
        text: topArtists.length
          ? `Featured artists across ${config.brand.curatorName}'s Spotify playlists include ${topArtists.join(', ')}.`
          : `Browse each playlist on ${config.brand.domainName} to view every featured artist and track.`,
      },
    },
    {
      '@type': 'Question',
      name: `Where can I follow ${config.brand.curatorName} on Spotify?`,
      acceptedAnswer: {
        '@type': 'Answer',
        text: `You can follow ${config.brand.curatorName} (${config.brand.spotifyHandle}) directly on Spotify at ${sanitizeExternalUrl(
          config.brand.spotifyProfileUrl
        )} or browse every playlist and tracklist at ${origin}/playlist.`,
      },
    },
  ];

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': websiteId,
        url: `${origin}/`,
        name: getNormalizedDomain(config),
        alternateName: `${config.brand.curatorName} Spotify Playlists`,
        description: buildSeoDescription(config),
        inLanguage: 'en',
        publisher: { '@id': curatorId },
      },
      {
        '@type': 'ProfilePage',
        '@id': `${canonicalUrl}#profilepage`,
        url: canonicalUrl,
        name: buildSeoTitle(config),
        description: buildSeoDescription(config),
        isPartOf: { '@id': websiteId },
        mainEntity: { '@id': curatorId },
        hasPart: { '@id': playlistListId },
      },
      buildCuratorEntity(config, origin),
      {
        '@type': 'ItemList',
        '@id': playlistListId,
        name: `${config.brand.curatorName}'s Curated Spotify Playlists`,
        numberOfItems: visiblePlaylists.length,
        itemListElement: visiblePlaylists.map((pl, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          item: buildPlaylistSchema(pl, curatorId, origin, visiblePlaylists, 20),
        })),
      },
      {
        '@type': 'FAQPage',
        '@id': `${origin}/#faq`,
        mainEntity: faqItems,
      },
    ],
  };
}

function buildPlaylistsIndexGraph(
  config: SiteConfig,
  canonicalUrl: string,
  origin: string
) {
  const visiblePlaylists = config.playlists.filter((p) => p.visible);
  const curatorId = `${origin}/#curator`;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${canonicalUrl}#collection`,
        url: canonicalUrl,
        name: `All Playlists – ${config.brand.curatorName}`,
        description: buildSeoDescription(config),
        author: { '@id': curatorId },
        mainEntity: { '@id': `${origin}/playlist#itemlist` },
      },
      buildCuratorEntity(config, origin),
      {
        '@type': 'ItemList',
        '@id': `${origin}/playlist#itemlist`,
        name: `All Spotify Playlists by ${config.brand.curatorName}`,
        numberOfItems: visiblePlaylists.length,
        itemListElement: visiblePlaylists.map((pl, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          item: buildPlaylistSchema(pl, curatorId, origin, visiblePlaylists, 20),
        })),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
          { '@type': 'ListItem', position: 2, name: 'Playlists', item: `${origin}/playlist` },
        ],
      },
    ],
  };
}

function buildPlaylistDetailGraph(
  config: SiteConfig,
  playlist: Playlist,
  canonicalUrl: string,
  origin: string
) {
  const visiblePlaylists = config.playlists.filter((p) => p.visible);
  const curatorId = `${origin}/#curator`;
  const topArtists = extractTopArtists(playlist.tracks, 8);
  const runtime = formatTotalDuration(playlist.tracks.map((t) => t.duration));
  const spotifyUrl = sanitizeExternalUrl(playlist.spotifyUrl);

  const faqItems = [
    {
      '@type': 'Question',
      name: `What songs and artists are in "${playlist.title}"?`,
      acceptedAnswer: {
        '@type': 'Answer',
        text: topArtists.length
          ? `"${playlist.title}" includes ${playlist.tracks.length} tracks${
              runtime !== '0m' ? ` (${runtime} total)` : ''
            } featuring ${topArtists.join(', ')}. Curated by ${config.brand.curatorName}.`
          : `"${playlist.title}" is a ${playlist.tracks.length}-track Spotify playlist curated by ${config.brand.curatorName}.`,
      },
    },
    {
      '@type': 'Question',
      name: `What is "${playlist.title}" about?`,
      acceptedAnswer: {
        '@type': 'Answer',
        text: playlist.description?.trim()
          ? `"${playlist.title}" — ${playlist.description.trim()} (${playlist.tracks.length} tracks curated by ${config.brand.curatorName} on Spotify).`
          : `"${playlist.title}" is a ${playlist.tracks.length}-track Spotify playlist curated by ${config.brand.curatorName}.`,
      },
    },
    {
      '@type': 'Question',
      name: `Where can I stream "${playlist.title}" on Spotify?`,
      acceptedAnswer: {
        '@type': 'Answer',
        text: `Stream "${playlist.title}" directly on Spotify at ${spotifyUrl} or browse the full tracklist and mood profile at ${canonicalUrl}.`,
      },
    },
  ];

  return {
    '@context': 'https://schema.org',
    '@graph': [
      buildCuratorEntity(config, origin),
      buildPlaylistSchema(playlist, curatorId, origin, visiblePlaylists, 50),
      {
        '@type': 'FAQPage',
        '@id': `${canonicalUrl}#faq`,
        mainEntity: faqItems,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
          { '@type': 'ListItem', position: 2, name: 'Playlists', item: `${origin}/playlist` },
          { '@type': 'ListItem', position: 3, name: playlist.title, item: canonicalUrl },
        ],
      },
    ],
  };
}

function buildAboutProfileGraph(
  config: SiteConfig,
  canonicalUrl: string,
  origin: string
) {
  const curatorId = `${origin}/#curator`;
  const websiteId = `${origin}/#website`;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'ProfilePage',
        '@id': `${canonicalUrl}#aboutprofile`,
        url: canonicalUrl,
        name: `About ${config.brand.curatorName} – Profile & Playlists`,
        description: config.curator.bio,
        isPartOf: { '@id': websiteId },
        mainEntity: { '@id': curatorId },
      },
      buildCuratorEntity(config, origin),
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
          { '@type': 'ListItem', position: 2, name: 'Profile', item: canonicalUrl },
        ],
      },
    ],
  };
}

function buildHomeNoscriptHtml(config: SiteConfig, origin: string): string {
  const visible = config.playlists.filter((p) => p.visible);
  const items = visible
    .map((pl) => {
      const path = getPlaylistPath(pl, visible);
      const artists = extractTopArtists(pl.tracks, 5).join(', ');
      const category = resolvePlaylistCategory(pl);
      return `<li><a href="${escapeHtml(`${origin}${path}`)}" style="color:#1db954;">${escapeHtml(
        pl.title
      )}</a> — ${escapeHtml(category)} (${escapeHtml(pl.mood)}), ${pl.tracks.length} tracks. ${escapeHtml(
        pl.description
      )}${artists ? ` Featuring ${escapeHtml(artists)}.` : ''} <a href="${escapeHtml(
        sanitizeExternalUrl(pl.spotifyUrl)
      )}" style="color:#a1a1aa;">Listen on Spotify</a></li>`;
    })
    .join('\n          ');

  return `<main style="max-width:760px;margin:40px auto;padding:24px;font-family:sans-serif;color:#f4f4f5;">
        <h1>${escapeHtml(config.brand.curatorName)} — Curated Spotify Playlists</h1>
        <p>${escapeHtml(config.hero.subheadline)}</p>
        <p>
          <a href="${escapeHtml(`${origin}/playlist`)}" style="color:#1db954;">All Playlists</a> ·
          <a href="${escapeHtml(`${origin}/about`)}" style="color:#1db954;">Curator Profile</a> ·
          <a href="${escapeHtml(sanitizeExternalUrl(config.brand.spotifyProfileUrl))}" style="color:#1db954;">Spotify Profile</a>
        </p>
        <h2>Curated Playlists (${visible.length})</h2>
        <ul>
          ${items}
        </ul>
      </main>`;
}

function buildProfileNoscriptHtml(config: SiteConfig, origin: string): string {
  const visible = config.playlists.filter((p) => p.visible);
  const identity = [config.brand.curatorRole || 'Playlist Curator', config.curator.location]
    .filter(Boolean)
    .join(' · ');
  const links = [
    { label: 'Spotify Profile', url: sanitizeExternalUrl(config.brand.spotifyProfileUrl) },
    ...(config.curator.websiteUrl
      ? [{ label: 'HimanshuChandelkar.in', url: sanitizeExternalUrl(config.curator.websiteUrl) }]
      : []),
    ...(config.curator.instagramUrl
      ? [{ label: 'Instagram', url: sanitizeExternalUrl(config.curator.instagramUrl) }]
      : []),
    ...(config.curator.linkedinUrl
      ? [{ label: 'LinkedIn', url: sanitizeExternalUrl(config.curator.linkedinUrl) }]
      : []),
  ];

  return `<main style="max-width:760px;margin:40px auto;padding:24px;font-family:sans-serif;color:#f4f4f5;">
        <h1>${escapeHtml(config.brand.curatorName)}</h1>
        ${identity ? `<p>${escapeHtml(identity)}</p>` : ''}
        <p>${escapeHtml(config.curator.bio)}</p>
        ${
          config.curator.contactEmail
            ? `<p>Direct Email: <a href="mailto:${escapeHtml(config.curator.contactEmail)}" style="color:#1db954;">${escapeHtml(config.curator.contactEmail)}</a></p>`
            : ''
        }
        <ul>
          ${links
            .map(
              (item) =>
                `<li><a href="${escapeHtml(item.url)}" style="color:#1db954;">${escapeHtml(item.label)}</a></li>`
            )
            .join('\n          ')}
        </ul>
        <p><a href="${escapeHtml(`${origin}/playlist`)}" style="color:#1db954;">Browse all ${visible.length} curated Spotify playlists</a></p>
      </main>`;
}

function buildPlaylistNoscriptHtml(
  config: SiteConfig,
  playlist: Playlist,
  origin: string
): string {
  const visible = config.playlists.filter((p) => p.visible);
  const category = resolvePlaylistCategory(playlist);
  const runtime = formatTotalDuration(playlist.tracks.map((t) => t.duration));
  const spotifyUrl = sanitizeExternalUrl(playlist.spotifyUrl);

  const tracksHtml = playlist.tracks
    .map(
      (tr, i) =>
        `<li>${i + 1}. <a href="${escapeHtml(
          sanitizeExternalUrl(tr.spotifyTrackUrl || playlist.spotifyUrl)
        )}" style="color:#f4f4f5;">${escapeHtml(tr.title)}</a> — ${escapeHtml(tr.artist)}${
          tr.duration ? ` (${escapeHtml(tr.duration)})` : ''
        }</li>`
    )
    .join('\n          ');

  const otherPlaylistsHtml = visible
    .filter((p) => p.id !== playlist.id)
    .map((p) => {
      const path = getPlaylistPath(p, visible);
      return `<li><a href="${escapeHtml(`${origin}${path}`)}" style="color:#1db954;">${escapeHtml(p.title)}</a> (${p.tracks.length} tracks)</li>`;
    })
    .join('\n          ');

  return `<main style="max-width:760px;margin:40px auto;padding:24px;font-family:sans-serif;color:#f4f4f5;">
        <nav><a href="${escapeHtml(`${origin}/`)}" style="color:#a1a1aa;">Home</a> / <a href="${escapeHtml(`${origin}/playlist`)}" style="color:#a1a1aa;">Playlists</a> / ${escapeHtml(playlist.title)}</nav>
        <h1>${escapeHtml(playlist.title)} — Spotify Playlist by ${escapeHtml(config.brand.curatorName)}</h1>
        <p>${escapeHtml(category)} · ${escapeHtml(playlist.mood)} · ${escapeHtml(playlist.year)} · ${playlist.tracks.length} tracks${runtime !== '0m' ? ` · ${escapeHtml(runtime)}` : ''}</p>
        <p>${escapeHtml(playlist.description)}</p>
        ${playlist.curatorNote ? `<blockquote>${escapeHtml(playlist.curatorNote)}</blockquote>` : ''}
        <p><a href="${escapeHtml(spotifyUrl)}" style="color:#1db954;">Listen to ${escapeHtml(playlist.title)} on Spotify</a></p>
        <h2>Tracklist</h2>
        <ol>
          ${tracksHtml}
        </ol>
        ${
          otherPlaylistsHtml
            ? `<h2>More Playlists by ${escapeHtml(config.brand.curatorName)}</h2><ul>${otherPlaylistsHtml}</ul>`
            : ''
        }
      </main>`;
}

export function resolveRouteSeo(
  config: SiteConfig,
  route: string,
  explicitOrigin?: string
): RouteSeoBundle {
  const origin = getCanonicalOrigin(config, explicitOrigin);
  const cleanRoute = route.replace(/\/+$/, '') || '/';
  const isAdminRoute = cleanRoute === '/admin' || cleanRoute === '/adminlogin';
  const isRedirectRoute = isSpotifyRedirectPath(cleanRoute);
  const isLegalRoute =
    cleanRoute === '/legal' || cleanRoute === '/privacy' || cleanRoute === '/terms';
  const isProfileRoute =
    cleanRoute === '/about' || cleanRoute === '/profile' || cleanRoute === '/curator';
  const isPlaylistsIndex = cleanRoute === '/playlist' || cleanRoute === '/playlists';
  const isPlaylistDetail = cleanRoute.startsWith('/playlist/');

  const visiblePlaylists = config.playlists.filter((p) => p.visible);
  const matchedPlaylist = isPlaylistDetail
    ? findPlaylistBySlug(visiblePlaylists, cleanRoute.slice('/playlist/'.length))
    : null;

  let canonicalPath = '/';
  if (isAdminRoute || isRedirectRoute) {
    canonicalPath = cleanRoute;
  } else if (isLegalRoute) {
    canonicalPath = '/legal';
  } else if (isProfileRoute) {
    canonicalPath = '/about';
  } else if (isPlaylistsIndex) {
    canonicalPath = '/playlist';
  } else if (isPlaylistDetail && matchedPlaylist) {
    canonicalPath = getPlaylistPath(matchedPlaylist, visiblePlaylists);
  } else if (isPlaylistDetail) {
    canonicalPath = cleanRoute;
  }

  const canonicalUrl = `${origin}${canonicalPath}`;

  const normalizedDomain = getNormalizedDomain(config);
  const defaultOgImage = `${origin}/og-image.png`;

  let title = buildSeoTitle(config);
  let description = buildSeoDescription(config);
  let keywords = buildSiteKeywords(config);
  let ogType: RouteSeoBundle['ogType'] = 'website';
  let robotsDirective =
    'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
  let socialImage = defaultOgImage;
  let socialImageAlt = `${config.brand.curatorName} - Curated Spotify Playlists`;
  let socialImageType: string | undefined = 'image/png';
  let socialImageWidth: number | undefined = 1200;
  let socialImageHeight: number | undefined = 630;
  let jsonLd: Record<string, unknown> | null = null;
  let noscriptHtml = buildHomeNoscriptHtml(config, origin);

  if (isAdminRoute) {
    title = `Admin Studio | ${normalizedDomain}`;
    robotsDirective = 'noindex, nofollow';
    jsonLd = null;
  } else if (isRedirectRoute) {
    title = `Follow ${config.brand.curatorName} on Spotify`;
    description = `Follow ${config.brand.curatorName} directly on Spotify to stream curated playlists and updates.`;
    robotsDirective =
      'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
    socialImage = defaultOgImage;
    socialImageAlt = `Follow ${config.brand.curatorName} on Spotify`;
    socialImageType = 'image/png';
    socialImageWidth = 1200;
    socialImageHeight = 630;
    jsonLd = null;
  } else if (isLegalRoute) {
    const cleanEmail = (config.curator.contactEmail || 'direct@himanshuchandelkar.in')
      .trim()
      .toLowerCase();
    title = `Legal & Privacy | ${normalizedDomain}`;
    description = `Disclaimer, Spotify trademark notice, zero-tracking privacy summary, and removal contact for ${normalizedDomain}.`;
    socialImage = defaultOgImage;
    socialImageAlt = `Legal & Privacy - ${normalizedDomain}`;
    socialImageType = 'image/png';
    socialImageWidth = 1200;
    socialImageHeight = 630;
    jsonLd = null;
    noscriptHtml = `<main style="max-width:720px;margin:40px auto;padding:24px;font-family:sans-serif;color:#f4f4f5;"><h1>Legal &amp; Privacy Notice</h1><p>This website (${escapeHtml(normalizedDomain)}) is an independent personal playlist archive curated by ${escapeHtml(config.brand.curatorName)}. It is not affiliated with, endorsed by, or sponsored by Spotify AB. Spotify and related marks are trademarks of Spotify AB.</p><p>No tracking cookies, analytics scripts, ad pixels, or visitor contact forms are used. For privacy or content removal requests, contact <a href="mailto:${escapeHtml(cleanEmail)}" style="color:#1db954;">${escapeHtml(cleanEmail)}</a>.</p></main>`;
  } else if (isProfileRoute) {
    title = `About ${config.brand.curatorName} | Profile & Playlists`;
    ogType = 'profile';
    const roleLabel = config.brand.curatorRole?.trim() || 'Playlist Curator';
    const cleanEmail = (config.curator.contactEmail || '').trim().toLowerCase();
    description = cleanEmail
      ? `About ${config.brand.curatorName} - curated Spotify playlists, direct contact (${cleanEmail}), and official links.`
      : `About ${config.brand.curatorName} - curated Spotify playlists and official profile links.`;
    keywords = Array.from(
      new Set([
        config.brand.curatorName,
        roleLabel,
        config.curator.location || '',
        'Spotify Playlist Curator',
        normalizedDomain,
        'himanshuchandelkar.in',
      ])
    )
      .filter(Boolean)
      .join(', ');
    socialImage = defaultOgImage;
    socialImageAlt = `${config.brand.curatorName} - Curated Spotify Playlists & Profile`;
    socialImageType = 'image/png';
    socialImageWidth = 1200;
    socialImageHeight = 630;
    jsonLd = buildAboutProfileGraph(config, canonicalUrl, origin);
    noscriptHtml = buildProfileNoscriptHtml(config, origin);
  } else if (isPlaylistsIndex) {
    title = `All Playlists | ${config.brand.curatorName}`;
    description = `Browse all ${visiblePlaylists.length} curated Spotify playlists by ${config.brand.curatorName} with full tracklists and direct Spotify links.`;
    socialImage = defaultOgImage;
    socialImageAlt = `${config.brand.curatorName} - All Curated Spotify Playlists`;
    socialImageType = 'image/png';
    socialImageWidth = 1200;
    socialImageHeight = 630;
    jsonLd = buildPlaylistsIndexGraph(config, canonicalUrl, origin);
    noscriptHtml = buildHomeNoscriptHtml(config, origin);
  } else if (isPlaylistDetail) {
    if (matchedPlaylist) {
      title = buildPlaylistSeoTitle(config, matchedPlaylist);
      description = buildPlaylistSeoDescription(config, matchedPlaylist);
      keywords = buildPlaylistKeywords(config, matchedPlaylist);
      ogType = 'music.playlist';
      if (matchedPlaylist.coverUrl) {
        socialImage = matchedPlaylist.coverUrl;
        socialImageType = undefined;
        socialImageWidth = undefined;
        socialImageHeight = undefined;
      } else {
        socialImage = defaultOgImage;
        socialImageType = 'image/png';
        socialImageWidth = 1200;
        socialImageHeight = 630;
      }
      socialImageAlt = `${matchedPlaylist.title} - Spotify Playlist by ${config.brand.curatorName}`;
      jsonLd = buildPlaylistDetailGraph(config, matchedPlaylist, canonicalUrl, origin);
      noscriptHtml = buildPlaylistNoscriptHtml(config, matchedPlaylist, origin);
    } else {
      title = `Playlist Not Found | ${config.brand.curatorName}`;
      robotsDirective = 'noindex, follow';
      jsonLd = null;
    }
  } else {
    jsonLd = buildStructuredDataGraph(config, canonicalUrl, origin);
  }

  return {
    title,
    description,
    keywords,
    canonicalUrl,
    ogType,
    robotsDirective,
    socialImage,
    socialImageAlt,
    socialImageType,
    socialImageWidth,
    socialImageHeight,
    jsonLd,
    noscriptHtml,
  };
}

export function buildSitemapXml(
  config: SiteConfig,
  explicitOrigin?: string,
  lastmod = new Date().toISOString().slice(0, 10)
): string {
  const origin = getCanonicalOrigin(config, explicitOrigin);
  const visible = config.playlists.filter((p) => p.visible);

  interface SitemapUrlEntry {
    loc: string;
    changefreq: string;
    priority: string;
    image: string;
    imageTitle?: string;
  }

  const staticEntries: SitemapUrlEntry[] = [
    { loc: `${origin}/`, changefreq: 'weekly', priority: '1.0', image: '' },
    { loc: `${origin}/playlist`, changefreq: 'weekly', priority: '0.9', image: '' },
    { loc: `${origin}/about`, changefreq: 'monthly', priority: '0.85', image: '' },
    { loc: `${origin}/follow`, changefreq: 'monthly', priority: '0.7', image: '' },
    { loc: `${origin}/legal`, changefreq: 'yearly', priority: '0.4', image: '' },
  ];

  const playlistEntries: SitemapUrlEntry[] = visible.map((pl) => {
    const path = getPlaylistPath(pl, visible);
    const safeCover = pl.coverUrl?.startsWith('http') ? pl.coverUrl : '';
    return {
      loc: `${origin}${path}`,
      changefreq: 'weekly',
      priority: pl.featured ? '0.9' : '0.85',
      image: safeCover,
      imageTitle: `${pl.title} | Spotify Playlist by ${config.brand.curatorName}`,
    };
  });

  const aiEntries: SitemapUrlEntry[] = [
    { loc: `${origin}/llms.txt`, changefreq: 'weekly', priority: '0.8', image: '' },
    { loc: `${origin}/llms-full.txt`, changefreq: 'weekly', priority: '0.7', image: '' },
  ];

  const allUrls = [...staticEntries, ...playlistEntries, ...aiEntries]
    .map((entry) => {
      const imageBlock = entry.image
        ? `\n    <image:image>\n      <image:loc>${escapeXml(entry.image)}</image:loc>\n      <image:title>${escapeXml(
            entry.imageTitle || config.brand.curatorName
          )}</image:title>\n    </image:image>`
        : '';
      return `  <url>\n    <loc>${escapeXml(entry.loc)}</loc>\n    <lastmod>${escapeXml(
        lastmod
      )}</lastmod>\n    <changefreq>${entry.changefreq}</changefreq>\n    <priority>${entry.priority}</priority>${imageBlock}\n  </url>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${allUrls}\n</urlset>\n`;
}

export function buildLlmsTxt(config: SiteConfig, explicitOrigin?: string): string {
  const origin = getCanonicalOrigin(config, explicitOrigin);
  const visible = config.playlists.filter((p) => p.visible);
  const totalTracks = visible.reduce((sum, p) => sum + p.tracks.length, 0);
  const roleLabel = config.brand.curatorRole?.trim() || 'Playlist Curator';
  const identity = [roleLabel, config.curator.location].filter(Boolean).join(' · ');

  const playlistLines = visible
    .map((pl) => {
      const pageUrl = `${origin}${getPlaylistPath(pl, visible)}`;
      const spotifyUrl = sanitizeExternalUrl(pl.spotifyUrl);
      const topArtists = extractTopArtists(pl.tracks, 6).join(', ');
      const runtime = formatTotalDuration(pl.tracks.map((t) => t.duration));
      const cleanDesc = (pl.description || '').replace(/\s+/g, ' ').trim();
      const descText = cleanDesc
        ? /[.!?]$/.test(cleanDesc)
          ? cleanDesc
          : `${cleanDesc}.`
        : '';
      return `- [${pl.title}](${pageUrl}) ([Spotify](${spotifyUrl})) — ${pl.tracks.length} tracks${
        runtime !== '0m' ? ` (${runtime})` : ''
      }.${descText ? ` ${descText}` : ''}${topArtists ? ` Key artists: ${topArtists}.` : ''}`;
    })
    .join('\n');

  return `# ${config.brand.curatorName} — Curated Spotify Playlists

> Independent Spotify playlist archive curated by ${config.brand.curatorName}${
    identity ? ` (${identity})` : ''
  } at ${origin}/. ${visible.length} public playlists (${totalTracks} sequenced tracks) with full tracklists and direct Spotify links. Not affiliated with or endorsed by Spotify AB.

## Curator Identity
- Name: ${config.brand.curatorName}
- Role: ${roleLabel}
- Profile Page: ${origin}/about
- All Playlists Directory: ${origin}/playlist
- Legal & Disclaimer: ${origin}/legal
- Spotify Profile: ${sanitizeExternalUrl(config.brand.spotifyProfileUrl)}
${config.curator.websiteUrl ? `- Main Website: ${sanitizeExternalUrl(config.curator.websiteUrl)}\n` : ''}${
    config.curator.contactEmail ? `- Direct Email: ${config.curator.contactEmail}\n` : ''
  }
## Curated Spotify Playlists
${playlistLines}

## Machine-Readable Indexes
- [Full Tracklists & AI Context](${origin}/llms-full.txt): Complete song-by-song tracklists, artists, durations, and Spotify links for every playlist.
- [XML Sitemap](${origin}/sitemap.xml): Canonical index of all playlist pages and cover artwork.
`;
}

export function buildLlmsFullTxt(config: SiteConfig, explicitOrigin?: string): string {
  const origin = getCanonicalOrigin(config, explicitOrigin);
  const visible = config.playlists.filter((p) => p.visible);
  const totalTracks = visible.reduce((sum, p) => sum + p.tracks.length, 0);

  const sections = visible
    .map((pl, index) => {
      const pageUrl = `${origin}${getPlaylistPath(pl, visible)}`;
      const spotifyUrl = sanitizeExternalUrl(pl.spotifyUrl);
      const category = resolvePlaylistCategory(pl);
      const runtime = formatTotalDuration(pl.tracks.map((t) => t.duration));
      const topArtists = extractTopArtists(pl.tracks, 10).join(', ');
      const trackRows = pl.tracks
        .map(
          (tr, i) =>
            `${i + 1}. ${tr.title} — ${tr.artist}${tr.duration ? ` (${tr.duration})` : ''} | ${sanitizeExternalUrl(
              tr.spotifyTrackUrl || pl.spotifyUrl
            )}`
        )
        .join('\n');

      return `## ${index + 1}. ${pl.title}
- Dedicated Page: ${pageUrl}
- Spotify URL: ${spotifyUrl}
- Category: ${category}
- Mood / Chapter: ${pl.mood}
- Year: ${pl.year}
- Tracks: ${pl.tracks.length}${runtime !== '0m' ? ` (${runtime})` : ''}
- Featured Artists: ${topArtists || 'Various Artists'}
- Description: ${pl.description}
${pl.curatorNote ? `- Liner Notes: ${pl.curatorNote}\n` : ''}
### Tracklist
${trackRows}
`;
    })
    .join('\n---\n\n');

  const roleLabel = config.brand.curatorRole?.trim() || 'Playlist Curator';

  return `# ${config.brand.curatorName} — Complete Spotify Playlist Archive (${visible.length} Playlists, ${totalTracks} Tracks)

Curator: ${config.brand.curatorName} (${roleLabel})
Canonical Hub: ${origin}/
All Playlists: ${origin}/playlist
Curator Profile: ${origin}/about
Spotify Profile: ${sanitizeExternalUrl(config.brand.spotifyProfileUrl)}
${config.curator.websiteUrl ? `Main Website: ${sanitizeExternalUrl(config.curator.websiteUrl)}\n` : ''}${
    config.curator.contactEmail ? `Direct Contact: ${config.curator.contactEmail}\n` : ''
  }
---

${sections}`;
}

function upsertMeta(selector: string, attrs: Record<string, string>, content: string) {
  if (!content) return;
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, v);
    }
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string) {
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'canonical';
    document.head.appendChild(link);
  }
  link.href = href;
}

function removeMeta(selector: string) {
  const el = document.head.querySelector<HTMLMetaElement>(selector);
  if (el) el.remove();
}

export function syncDocumentSeo(config: SiteConfig, route: string) {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  const seo = resolveRouteSeo(config, route, window.location.origin);
  const normalizedDomain = getNormalizedDomain(config);

  document.title = seo.title;

  upsertMeta('meta[name="description"]', { name: 'description' }, seo.description);
  upsertMeta('meta[name="keywords"]', { name: 'keywords' }, seo.keywords);
  upsertMeta('meta[name="author"]', { name: 'author' }, config.brand.curatorName);
  upsertMeta('meta[name="robots"]', { name: 'robots' }, seo.robotsDirective);

  upsertCanonical(seo.canonicalUrl);

  // OpenGraph tags
  upsertMeta('meta[property="og:type"]', { property: 'og:type' }, seo.ogType);
  upsertMeta('meta[property="og:site_name"]', { property: 'og:site_name' }, normalizedDomain);
  upsertMeta('meta[property="og:url"]', { property: 'og:url' }, seo.canonicalUrl);
  upsertMeta('meta[property="og:title"]', { property: 'og:title' }, seo.title);
  upsertMeta('meta[property="og:description"]', { property: 'og:description' }, seo.description);
  if (seo.socialImage) {
    upsertMeta('meta[property="og:image"]', { property: 'og:image' }, seo.socialImage);
    upsertMeta(
      'meta[property="og:image:secure_url"]',
      { property: 'og:image:secure_url' },
      seo.socialImage
    );
    upsertMeta('meta[property="og:image:alt"]', { property: 'og:image:alt' }, seo.socialImageAlt);
    if (seo.socialImageType) {
      upsertMeta(
        'meta[property="og:image:type"]',
        { property: 'og:image:type' },
        seo.socialImageType
      );
    } else {
      removeMeta('meta[property="og:image:type"]');
    }
    if (seo.socialImageWidth && seo.socialImageHeight) {
      upsertMeta(
        'meta[property="og:image:width"]',
        { property: 'og:image:width' },
        String(seo.socialImageWidth)
      );
      upsertMeta(
        'meta[property="og:image:height"]',
        { property: 'og:image:height' },
        String(seo.socialImageHeight)
      );
    } else {
      removeMeta('meta[property="og:image:width"]');
      removeMeta('meta[property="og:image:height"]');
    }
  }

  // Twitter / X tags
  upsertMeta('meta[name="twitter:card"]', { name: 'twitter:card' }, 'summary_large_image');
  upsertMeta('meta[name="twitter:url"]', { name: 'twitter:url' }, seo.canonicalUrl);
  upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title' }, seo.title);
  upsertMeta('meta[name="twitter:description"]', { name: 'twitter:description' }, seo.description);
  upsertMeta('meta[name="twitter:creator"]', { name: 'twitter:creator' }, '@0x_HimanshuX');
  if (seo.socialImage) {
    upsertMeta('meta[name="twitter:image"]', { name: 'twitter:image' }, seo.socialImage);
    upsertMeta('meta[name="twitter:image:alt"]', { name: 'twitter:image:alt' }, seo.socialImageAlt);
  }

  // Schema.org JSON-LD graph
  let jsonLdScript = document.getElementById(JSON_LD_SCRIPT_ID) as HTMLScriptElement | null;
  if (!seo.jsonLd) {
    if (jsonLdScript) jsonLdScript.remove();
    return;
  }

  if (!jsonLdScript) {
    jsonLdScript = document.createElement('script');
    jsonLdScript.id = JSON_LD_SCRIPT_ID;
    jsonLdScript.type = 'application/ld+json';
    document.head.appendChild(jsonLdScript);
  }

  jsonLdScript.textContent = JSON.stringify(seo.jsonLd);
}
