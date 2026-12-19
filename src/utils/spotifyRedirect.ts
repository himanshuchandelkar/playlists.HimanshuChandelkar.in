import { sanitizeExternalUrl } from './crypto';

export const SPOTIFY_REDIRECT_PATHS = ['/follow'] as const;

export const DEFAULT_SPOTIFY_PROFILE_URL =
  'https://open.spotify.com/user/31k3rzl2pqg2l5ycjf7pnfzivryi';

export function isSpotifyRedirectPath(pathname: string): boolean {
  const clean = (pathname || '').replace(/\/+$/, '').toLowerCase();
  return (SPOTIFY_REDIRECT_PATHS as readonly string[]).includes(clean);
}

export function resolveSafeSpotifyProfileUrl(rawUrl?: string): string {
  const candidate = sanitizeExternalUrl(rawUrl || '');
  if (candidate.startsWith('https://') || candidate.startsWith('http://')) {
    return candidate;
  }
  return DEFAULT_SPOTIFY_PROFILE_URL;
}
