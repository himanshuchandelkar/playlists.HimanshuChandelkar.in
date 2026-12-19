import { useEffect, useState } from 'react';

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

const colorCache = new Map<string, RgbColor>();
const inflightCache = new Map<string, Promise<RgbColor | null>>();

function parseHexToRgb(hex: string): RgbColor | null {
  const clean = (hex || '').trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean) && !/^[0-9a-fA-F]{3}$/.test(clean)) {
    return null;
  }
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;

  if (max === min) return [0, 0, l];

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;

  if (max === rn) {
    h = (gn - bn) / d + (gn < bn ? 6 : 0);
  } else if (max === gn) {
    h = (bn - rn) / d + 2;
  } else {
    h = (rn - gn) / d + 4;
  }
  return [h / 6, s, l];
}

function hslToRgb(h: number, s: number, l: number): RgbColor {
  if (s === 0) {
    const v = Math.round(l * 255);
    return { r: v, g: v, b: v };
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (t: number) => {
    let tn = t;
    if (tn < 0) tn += 1;
    if (tn > 1) tn -= 1;
    if (tn < 1 / 6) return p + (q - p) * 6 * tn;
    if (tn < 1 / 2) return q;
    if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
    return p;
  };
  return {
    r: Math.round(hue2rgb(h + 1 / 3) * 255),
    g: Math.round(hue2rgb(h) * 255),
    b: Math.round(hue2rgb(h - 1 / 3) * 255),
  };
}

/**
 * Clamp extracted color so dark covers still yield a tasteful glow
 * and overly neon covers remain editorial and restrained.
 */
function tuneAmbientRgb(rgb: RgbColor): RgbColor {
  const [h, s, l] = rgbToHsl(rgb.r, rgb.g, rgb.b);
  const clampedS = Math.min(0.68, Math.max(0.24, s));
  const clampedL = Math.min(0.62, Math.max(0.42, l));
  return hslToRgb(h, clampedS, clampedL);
}

function extractDominantColorFromImage(url: string): Promise<RgbColor | null> {
  if (typeof window === 'undefined' || !url) return Promise.resolve(null);
  const cached = colorCache.get(url);
  if (cached) return Promise.resolve(cached);

  const pending = inflightCache.get(url);
  if (pending) return pending;

  const task = new Promise<RgbColor | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.decoding = 'async';

    img.onload = () => {
      try {
        const size = 28;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        // Weighted bucket sampling favoring vibrant mid-tone pixels over pure black/white
        const buckets = new Map<
          string,
          { weight: number; rSum: number; gSum: number; bSum: number }
        >();
        let fallbackR = 0;
        let fallbackG = 0;
        let fallbackB = 0;
        let fallbackCount = 0;

        for (let i = 0; i < data.length; i += 4) {
          const a = data[i + 3];
          if (a < 180) continue;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];

          fallbackR += r;
          fallbackG += g;
          fallbackB += b;
          fallbackCount += 1;

          const [, s, l] = rgbToHsl(r, g, b);
          if (l < 0.08 || l > 0.92) continue;

          const weight = 0.25 + s * 2.2 + (1 - Math.abs(l - 0.5) * 1.4);
          const key = `${r >> 5}-${g >> 5}-${b >> 5}`;
          const prev = buckets.get(key);
          if (prev) {
            prev.weight += weight;
            prev.rSum += r * weight;
            prev.gSum += g * weight;
            prev.bSum += b * weight;
          } else {
            buckets.set(key, {
              weight,
              rSum: r * weight,
              gSum: g * weight,
              bSum: b * weight,
            });
          }
        }

        let best: { weight: number; rSum: number; gSum: number; bSum: number } | null = null;
        for (const entry of buckets.values()) {
          if (!best || entry.weight > best.weight) {
            best = entry;
          }
        }

        let raw: RgbColor | null = null;
        if (best && best.weight > 0) {
          raw = {
            r: Math.round(best.rSum / best.weight),
            g: Math.round(best.gSum / best.weight),
            b: Math.round(best.bSum / best.weight),
          };
        } else if (fallbackCount > 0) {
          raw = {
            r: Math.round(fallbackR / fallbackCount),
            g: Math.round(fallbackG / fallbackCount),
            b: Math.round(fallbackB / fallbackCount),
          };
        }

        if (!raw) {
          resolve(null);
          return;
        }

        const tuned = tuneAmbientRgb(raw);
        colorCache.set(url, tuned);
        resolve(tuned);
      } catch {
        // Canvas tainted by CORS or unsupported format; fall back gracefully
        resolve(null);
      }
    };

    img.onerror = () => resolve(null);
    img.src = url;
  }).finally(() => {
    inflightCache.delete(url);
  });

  inflightCache.set(url, task);
  return task;
}

export function useCoverDominantColor(coverUrl?: string, fallbackHex = '#1DB954'): RgbColor {
  const fallback = tuneAmbientRgb(parseHexToRgb(fallbackHex) || { r: 29, g: 185, b: 84 });
  const [rgb, setRgb] = useState<RgbColor>(() =>
    coverUrl ? colorCache.get(coverUrl) || fallback : fallback
  );

  useEffect(() => {
    const cleanFallback = tuneAmbientRgb(parseHexToRgb(fallbackHex) || { r: 29, g: 185, b: 84 });
    if (!coverUrl) {
      setRgb(cleanFallback);
      return;
    }

    const cached = colorCache.get(coverUrl);
    if (cached) {
      setRgb(cached);
      return;
    }

    let cancelled = false;
    setRgb(cleanFallback);

    extractDominantColorFromImage(coverUrl).then((extracted) => {
      if (!cancelled && extracted) {
        setRgb(extracted);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [coverUrl, fallbackHex]);

  return rgb;
}
