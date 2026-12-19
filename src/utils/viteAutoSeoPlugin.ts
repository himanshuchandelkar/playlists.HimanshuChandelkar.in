import fs from 'fs';
import path from 'path';
import type { Plugin } from 'vite';
import type { SiteConfig } from '../types/site';
import { getPlaylistSlug } from './playlistSlug';
import {
  RouteSeoBundle,
  buildLlmsFullTxt,
  buildLlmsTxt,
  buildSitemapXml,
  escapeHtml,
  getCanonicalOrigin,
  getNormalizedDomain,
  resolveRouteSeo,
  safeJsonLdStringify,
} from './seo';
import {
  SPOTIFY_REDIRECT_PATHS,
  resolveSafeSpotifyProfileUrl,
} from './spotifyRedirect';

const FALLBACK_CURATOR_DEFAULTS = {
  profileTagline: 'Student',
  location: 'Betul, Madhya Pradesh, India',
  contactEmail: 'direct@himanshuchandelkar.in',
  websiteUrl: 'https://himanshuchandelkar.in',
  instagramUrl: 'https://www.instagram.com/himanshuchandelkar',
  linkedinUrl: 'https://www.linkedin.com/in/himanshuchandelkar',
};

function loadLiveSiteConfig(rootDir: string): SiteConfig | null {
  const configPath = path.resolve(rootDir, 'public/site-config.json');
  if (!fs.existsSync(configPath)) return null;
  try {
    const raw = fs.readFileSync(configPath, 'utf-8');
    const parsed = JSON.parse(raw) as SiteConfig;
    if (!parsed || !Array.isArray(parsed.playlists) || !parsed.brand || !parsed.hero || !parsed.theme) {
      return null;
    }
    return {
      ...parsed,
      curator: {
        ...FALLBACK_CURATOR_DEFAULTS,
        ...(parsed.curator || {}),
      },
    };
  } catch {
    return null;
  }
}

function replaceOrInsertTag(
  html: string,
  pattern: RegExp,
  replacement: string
): string {
  if (pattern.test(html)) {
    return html.replace(pattern, () => replacement);
  }
  return html.replace('</head>', () => `    ${replacement}\n  </head>`);
}

function removeTag(html: string, pattern: RegExp): string {
  return html.replace(pattern, '');
}

function renderRouteHtml(baseHtml: string, seo: RouteSeoBundle, domainName: string): string {
  let out = baseHtml;

  out = replaceOrInsertTag(
    out,
    /<title>[\s\S]*?<\/title>/i,
    `<title>${escapeHtml(seo.title)}</title>`
  );
  out = replaceOrInsertTag(
    out,
    /<link\s+rel=["']canonical["'][^>]*>/i,
    `<link rel="canonical" href="${escapeHtml(seo.canonicalUrl)}" />`
  );
  out = replaceOrInsertTag(
    out,
    /<meta\s+name=["']description["'][\s\S]*?\/>/i,
    `<meta name="description" content="${escapeHtml(seo.description)}" />`
  );
  out = replaceOrInsertTag(
    out,
    /<meta\s+name=["']keywords["'][\s\S]*?\/>/i,
    `<meta name="keywords" content="${escapeHtml(seo.keywords)}" />`
  );
  out = replaceOrInsertTag(
    out,
    /<meta\s+name=["']robots["'][\s\S]*?\/>/i,
    `<meta name="robots" content="${escapeHtml(seo.robotsDirective)}" />`
  );

  // OpenGraph social cards
  out = replaceOrInsertTag(
    out,
    /<meta\s+property=["']og:type["'][\s\S]*?\/>/i,
    `<meta property="og:type" content="${escapeHtml(seo.ogType)}" />`
  );
  out = replaceOrInsertTag(
    out,
    /<meta\s+property=["']og:site_name["'][\s\S]*?\/>/i,
    `<meta property="og:site_name" content="${escapeHtml(domainName)}" />`
  );
  out = replaceOrInsertTag(
    out,
    /<meta\s+property=["']og:url["'][\s\S]*?\/>/i,
    `<meta property="og:url" content="${escapeHtml(seo.canonicalUrl)}" />`
  );
  out = replaceOrInsertTag(
    out,
    /<meta\s+property=["']og:title["'][\s\S]*?\/>/i,
    `<meta property="og:title" content="${escapeHtml(seo.title)}" />`
  );
  out = replaceOrInsertTag(
    out,
    /<meta\s+property=["']og:description["'][\s\S]*?\/>/i,
    `<meta property="og:description" content="${escapeHtml(seo.description)}" />`
  );
  out = replaceOrInsertTag(
    out,
    /<meta\s+property=["']og:image["'][\s\S]*?\/>/i,
    `<meta property="og:image" content="${escapeHtml(seo.socialImage)}" />`
  );
  out = replaceOrInsertTag(
    out,
    /<meta\s+property=["']og:image:secure_url["'][\s\S]*?\/>/i,
    `<meta property="og:image:secure_url" content="${escapeHtml(seo.socialImage)}" />`
  );
  if (seo.socialImageType) {
    out = replaceOrInsertTag(
      out,
      /<meta\s+property=["']og:image:type["'][\s\S]*?\/>/i,
      `<meta property="og:image:type" content="${escapeHtml(seo.socialImageType)}" />`
    );
  } else {
    out = removeTag(out, /\s*<meta\s+property=["']og:image:type["'][\s\S]*?\/>/gi);
  }
  if (seo.socialImageWidth && seo.socialImageHeight) {
    out = replaceOrInsertTag(
      out,
      /<meta\s+property=["']og:image:width["'][\s\S]*?\/>/i,
      `<meta property="og:image:width" content="${seo.socialImageWidth}" />`
    );
    out = replaceOrInsertTag(
      out,
      /<meta\s+property=["']og:image:height["'][\s\S]*?\/>/i,
      `<meta property="og:image:height" content="${seo.socialImageHeight}" />`
    );
  } else {
    out = removeTag(out, /\s*<meta\s+property=["']og:image:width["'][\s\S]*?\/>/gi);
    out = removeTag(out, /\s*<meta\s+property=["']og:image:height["'][\s\S]*?\/>/gi);
  }
  out = replaceOrInsertTag(
    out,
    /<meta\s+property=["']og:image:alt["'][\s\S]*?\/>/i,
    `<meta property="og:image:alt" content="${escapeHtml(seo.socialImageAlt)}" />`
  );

  // Twitter / X social cards
  out = replaceOrInsertTag(
    out,
    /<meta\s+name=["']twitter:url["'][\s\S]*?\/>/i,
    `<meta name="twitter:url" content="${escapeHtml(seo.canonicalUrl)}" />`
  );
  out = replaceOrInsertTag(
    out,
    /<meta\s+name=["']twitter:title["'][\s\S]*?\/>/i,
    `<meta name="twitter:title" content="${escapeHtml(seo.title)}" />`
  );
  out = replaceOrInsertTag(
    out,
    /<meta\s+name=["']twitter:description["'][\s\S]*?\/>/i,
    `<meta name="twitter:description" content="${escapeHtml(seo.description)}" />`
  );
  out = replaceOrInsertTag(
    out,
    /<meta\s+name=["']twitter:image["'][\s\S]*?\/>/i,
    `<meta name="twitter:image" content="${escapeHtml(seo.socialImage)}" />`
  );
  out = replaceOrInsertTag(
    out,
    /<meta\s+name=["']twitter:image:alt["'][\s\S]*?\/>/i,
    `<meta name="twitter:image:alt" content="${escapeHtml(seo.socialImageAlt)}" />`
  );
  out = replaceOrInsertTag(
    out,
    /<meta\s+name=["']twitter:creator["'][\s\S]*?\/>/i,
    `<meta name="twitter:creator" content="@0x_HimanshuX" />`
  );

  // Schema.org JSON-LD block
  const jsonLdTag = seo.jsonLd
    ? `<script id="structured-data-jsonld" type="application/ld+json">\n${safeJsonLdStringify(
        seo.jsonLd
      )}\n    </script>`
    : '';
  out = replaceOrInsertTag(
    out,
    /<script\s+id=["']structured-data-jsonld["'][^>]*>[\s\S]*?<\/script>/i,
    jsonLdTag
  );

  // Crawlable non-JS semantic fallback
  const noscriptBlock = `<noscript>\n      ${seo.noscriptHtml}\n    </noscript>`;
  if (/<noscript>[\s\S]*?<\/noscript>/i.test(out)) {
    out = out.replace(/<noscript>[\s\S]*?<\/noscript>/i, () => noscriptBlock);
  } else {
    out = out.replace('<div id="root"></div>', () => `<div id="root"></div>\n    ${noscriptBlock}`);
  }

  return out;
}

function writeFileEnsuringDir(filePath: string, content: string) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf-8');
}

export function viteAutoSeoPlugin(): Plugin {
  let rootDir = process.cwd();
  let outDir = 'dist';

  return {
    name: 'vite-auto-seo-playlists',
    apply: 'build',
    configResolved(resolved) {
      rootDir = resolved.root;
      outDir = resolved.build.outDir || 'dist';
    },
    closeBundle() {
      const distPath = path.resolve(rootDir, outDir);
      const baseIndexPath = path.join(distPath, 'index.html');
      if (!fs.existsSync(baseIndexPath)) return;

      const config = loadLiveSiteConfig(rootDir);
      if (!config) return;

      const baseHtml = fs.readFileSync(baseIndexPath, 'utf-8');
      const origin = getCanonicalOrigin(config);
      const domainName = getNormalizedDomain(config);
      const visiblePlaylists = config.playlists.filter((p) => p.visible);

      // 1. Prerender Home (dist/index.html)
      const homeSeo = resolveRouteSeo(config, '/', origin);
      writeFileEnsuringDir(baseIndexPath, renderRouteHtml(baseHtml, homeSeo, domainName));

      // 2. Prerender All Playlists directory (dist/playlist/index.html)
      const playlistsSeo = resolveRouteSeo(config, '/playlist', origin);
      writeFileEnsuringDir(
        path.join(distPath, 'playlist', 'index.html'),
        renderRouteHtml(baseHtml, playlistsSeo, domainName)
      );

      // 3. Prerender Profile page (dist/about/index.html)
      const aboutSeo = resolveRouteSeo(config, '/about', origin);
      writeFileEnsuringDir(
        path.join(distPath, 'about', 'index.html'),
        renderRouteHtml(baseHtml, aboutSeo, domainName)
      );

      // 3b. Prerender Legal & Privacy page (dist/legal/index.html)
      const legalSeo = resolveRouteSeo(config, '/legal', origin);
      writeFileEnsuringDir(
        path.join(distPath, 'legal', 'index.html'),
        renderRouteHtml(baseHtml, legalSeo, domainName)
      );

      // 4. Prerender every visible playlist page (dist/playlist/<slug>/index.html)
      for (const playlist of visiblePlaylists) {
        const slug = getPlaylistSlug(playlist, visiblePlaylists);
        if (!slug) continue;
        const route = `/playlist/${slug}`;
        const playlistSeo = resolveRouteSeo(config, route, origin);
        writeFileEnsuringDir(
          path.join(distPath, 'playlist', slug, 'index.html'),
          renderRouteHtml(baseHtml, playlistSeo, domainName)
        );
      }

      // 5. Auto-generate dist/sitemap.xml, dist/llms.txt, and dist/llms-full.txt
      const lastmod = new Date().toISOString().slice(0, 10);
      writeFileEnsuringDir(
        path.join(distPath, 'sitemap.xml'),
        buildSitemapXml(config, origin, lastmod)
      );
      writeFileEnsuringDir(path.join(distPath, 'llms.txt'), buildLlmsTxt(config, origin));
      writeFileEnsuringDir(path.join(distPath, 'llms-full.txt'), buildLlmsFullTxt(config, origin));

      // 6. Auto-generate Cloudflare Pages _redirects + indexable static HTML fallback for /follow
      const safeSpotifyProfileUrl = resolveSafeSpotifyProfileUrl(config.brand.spotifyProfileUrl);
      const safeJsonUrl = JSON.stringify(safeSpotifyProfileUrl).replace(/</g, '\\u003c');
      const escapedSpotifyUrl = escapeHtml(safeSpotifyProfileUrl);
      const escapedCurator = escapeHtml(config.brand.curatorName || 'Spotify Profile');
      const ogImageUrl = escapeHtml(`${origin}/og-image.png`);

      const redirectLines = SPOTIFY_REDIRECT_PATHS.flatMap((routePath) => [
        `${routePath} ${safeSpotifyProfileUrl} 302`,
        `${routePath}/ ${safeSpotifyProfileUrl} 302`,
      ]);
      writeFileEnsuringDir(path.join(distPath, '_redirects'), `${redirectLines.join('\n')}\n`);

      for (const routePath of SPOTIFY_REDIRECT_PATHS) {
        const slug = routePath.replace(/^\/+/, '');
        const redirectSeo = resolveRouteSeo(config, routePath, origin);
        const escapedTitle = escapeHtml(redirectSeo.title);
        const escapedDesc = escapeHtml(redirectSeo.description);
        const escapedCanonical = escapeHtml(`${origin}${routePath}`);
        const escapedAlt = escapeHtml(redirectSeo.socialImageAlt);
        const redirectHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="robots" content="${escapeHtml(redirectSeo.robotsDirective)}" />
    <title>${escapedTitle}</title>
    <meta name="description" content="${escapedDesc}" />
    <link rel="canonical" href="${escapedCanonical}" />
    <meta property="og:type" content="website" />
    <meta property="og:title" content="${escapedTitle}" />
    <meta property="og:description" content="${escapedDesc}" />
    <meta property="og:url" content="${escapedCanonical}" />
    <meta property="og:image" content="${ogImageUrl}" />
    <meta property="og:image:type" content="image/png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${escapedAlt}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapedTitle}" />
    <meta name="twitter:description" content="${escapedDesc}" />
    <meta name="twitter:image" content="${ogImageUrl}" />
    <meta name="twitter:image:alt" content="${escapedAlt}" />
    <meta http-equiv="refresh" content="0; url=${escapedSpotifyUrl}" />
    <script>
      try {
        if (window.self === window.top) {
          window.location.replace(${safeJsonUrl});
        }
      } catch (e) {}
    </script>
  </head>
  <body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#050505;color:#f4f4f5;font-family:system-ui,-apple-system,sans-serif;text-align:center;padding:24px;">
    <main>
      <h1 style="font-size:20px;margin:0 0 8px;">Follow ${escapedCurator} on Spotify</h1>
      <p style="font-size:14px;color:#a1a1aa;margin:0 0 20px;">Redirecting you to ${escapedCurator}&apos;s Spotify profile.</p>
      <a href="${escapedSpotifyUrl}" rel="noopener noreferrer" style="display:inline-block;padding:12px 20px;border-radius:8px;background:#1db954;color:#050505;font-weight:600;text-decoration:none;font-size:14px;">Open on Spotify</a>
    </main>
  </body>
</html>
`;
        writeFileEnsuringDir(path.join(distPath, slug, 'index.html'), redirectHtml);
      }
    },
  };
}
