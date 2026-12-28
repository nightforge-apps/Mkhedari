import React from 'react'
import { ArrowRight, BookOpen, Check, Star, ThumbsUp, X } from 'lucide-react'
import { t } from './i18n.mjs'

// Move classifications, in the order they appear in the game summary.
export const moveClasses = {
  brilliant: { headline: 'is brilliant', label: 'Brilliant', color: 'var(--move-brilliant)', glyph: '!!' },
  great: { headline: 'is a great move', label: 'Great', color: 'var(--move-great)', glyph: '!' },
  best: { headline: 'is best', label: 'Best', color: 'var(--move-best)', icon: Star },
  excellent: { headline: 'is excellent', label: 'Excellent', color: 'var(--move-excellent)', icon: ThumbsUp },
  good: { headline: 'is good', label: 'Good', color: 'var(--move-good)', icon: Check },
  book: { headline: 'is a book move', label: 'Book', color: 'var(--move-book)', icon: BookOpen },
  forced: { headline: 'is forced', label: 'Forced', color: 'var(--move-forced)', icon: ArrowRight },
  inaccuracy: { headline: 'is an inaccuracy', label: 'Inaccuracy', color: 'var(--move-inaccuracy)', glyph: '?!' },
  mistake: { headline: 'is a mistake', label: 'Mistake', color: 'var(--move-mistake)', glyph: '?' },
  miss: { headline: 'is a missed chance', label: 'Miss', color: 'var(--move-miss)', icon: X },
  blunder: { headline: 'is a blunder', label: 'Blunder', color: 'var(--move-blunder)', glyph: '??' }
}

export function ClassIcon({ cls, size = 18 }) {
  const meta = moveClasses[cls]
  if (!meta) return null
  const Icon = meta.icon
  return <span className="class-icon" style={{ background: meta.color, width: size, height: size, fontSize: size * 0.55 }}
    title={t(meta.label)} aria-label={t(meta.label)}>
    {Icon ? <Icon size={size * 0.62} strokeWidth={3} /> : meta.glyph}
  </span>
}
