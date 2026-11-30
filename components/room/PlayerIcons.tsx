'use client';

import React from 'react';
import { motion } from 'framer-motion';

export interface ReactionMeta {
  id: string;
  emoji: string;
  label: string;
  twemojiUrl: string;
}

export const REACTION_LIST: ReactionMeta[] = [
  {
    id: 'popcorn',
    emoji: '🍿',
    label: 'Popcorn',
    twemojiUrl: 'https://cdn.jsdelivr.net/gh/jdecked/twemoji@latest/assets/svg/1f37f.svg',
  },
  {
    id: 'fire',
    emoji: '🔥',
    label: 'Fire',
    twemojiUrl: 'https://cdn.jsdelivr.net/gh/jdecked/twemoji@latest/assets/svg/1f525.svg',
  },
  {
    id: 'laugh',
    emoji: '😂',
    label: 'LOL',
    twemojiUrl: 'https://cdn.jsdelivr.net/gh/jdecked/twemoji@latest/assets/svg/1f602.svg',
  },
  {
    id: 'heart',
    emoji: '❤️',
    label: 'Love',
    twemojiUrl: 'https://cdn.jsdelivr.net/gh/jdecked/twemoji@latest/assets/svg/2764.svg',
  },
  {
    id: 'scream',
    emoji: '😱',
    label: 'Shocked',
    twemojiUrl: 'https://cdn.jsdelivr.net/gh/jdecked/twemoji@latest/assets/svg/1f631.svg',
  },
];

export function AnimatedEmojiArt({
  reaction,
  size = 22,
  floating = false,
}: {
  reaction: ReactionMeta;
  size?: number;
  floating?: boolean;
}) {
  const [imageError, setImageError] = React.useState(false);

  return (
    <span
      className="inline-flex items-center justify-center select-none shrink-0"
      style={{ width: size, height: size, fontSize: `${Math.round(size * 0.85)}px`, lineHeight: 1 }}
    >
      {!imageError ? (
        <motion.img
          src={reaction.twemojiUrl}
          alt={reaction.label}
          width={size}
          height={size}
          draggable={false}
          onError={() => setImageError(true)}
          className="select-none pointer-events-none object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]"
          animate={
            floating
              ? { rotate: [-8, 8, -5, 0], scale: [0.9, 1.15, 1] }
              : undefined
          }
          transition={floating ? { duration: 0.5, ease: 'easeOut' } : undefined}
        />
      ) : (
        <motion.span
          className="drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)] select-none"
          animate={
            floating
              ? { rotate: [-8, 8, -5, 0], scale: [0.9, 1.15, 1] }
              : undefined
          }
          transition={floating ? { duration: 0.5, ease: 'easeOut' } : undefined}
        >
          {reaction.emoji}
        </motion.span>
      )}
    </span>
  );
}

/**
 * Converts .srt subtitle text to a WebVTT Blob URL so HTML5 <video> <track> renders it natively.
 */
export function convertSubtitleFileToVttUrl(fileName: string, rawText: string): string {
  let vttContent = rawText;
  if (!fileName.toLowerCase().endsWith('.vtt')) {
    const normalized = rawText.replace(/\r+/g, '').trim();
    const converted = normalized.replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2');
    vttContent = `WEBVTT\n\n${converted}\n`;
  }
  const blob = new Blob([vttContent], { type: 'text/vtt' });
  return URL.createObjectURL(blob);
}
