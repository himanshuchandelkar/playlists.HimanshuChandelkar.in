import React from 'react';
import { useCoverDominantColor } from '../utils/coverColor';

interface AmbientGlowCardProps {
  coverUrl?: string;
  fallbackHex?: string;
  /** Keep halo softly visible when card is featured or currently active */
  persistentGlow?: boolean;
  /** Optional wrapper layout classes (e.g., md:col-span-2 lg:col-span-2, h-full) */
  wrapperClassName?: string;
  /** Semantic element for the inner framed surface */
  as?: 'article' | 'aside' | 'div';
  /** Inner card surface classes (borders, background, flex layout) */
  className?: string;
  children: React.ReactNode;
}

/**
 * Renders a subtle, cover-art-reactive soft halo hugging the outer card border.
 * Stays quiet on idle cards and smoothly activates on hover, focus-within, active, or featured states.
 */
export const AmbientGlowCard: React.FC<AmbientGlowCardProps> = ({
  coverUrl,
  fallbackHex = '#1DB954',
  persistentGlow = false,
  wrapperClassName = '',
  as = 'article',
  className = '',
  children,
}) => {
  const { r, g, b } = useCoverDominantColor(coverUrl, fallbackHex);
  const Tag = as;

  const haloStyle: React.CSSProperties = {
    boxShadow: `0 0 0 1px rgba(${r}, ${g}, ${b}, 0.34), 0 0 24px -4px rgba(${r}, ${g}, ${b}, 0.42)`,
    background: `radial-gradient(85% 65% at 50% 0%, rgba(${r}, ${g}, ${b}, 0.16), transparent 72%)`,
  };

  return (
    <div className={`group relative rounded-2xl ${wrapperClassName}`}>
      {/* Dedicated non-interactive outer halo layer (compositor-only opacity transition) */}
      <div
        aria-hidden="true"
        style={haloStyle}
        className={`pointer-events-none absolute -inset-px rounded-[17px] transition-opacity duration-200 motion-reduce:transition-none ${
          persistentGlow
            ? 'opacity-70 group-hover:opacity-100 group-focus-within:opacity-100'
            : 'opacity-0 group-hover:opacity-90 group-focus-within:opacity-90'
        }`}
      />
      <Tag className={`relative z-10 h-full ${className}`}>{children}</Tag>
    </div>
  );
};
