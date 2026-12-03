import { cn } from '@/utilities/ui'

/** A small label above a heading; `highlight` is the part drawn in the brand colour. */
export function Eyebrow({
  text,
  highlight,
  className,
  as: Tag = 'p',
}: {
  text?: string | null
  highlight?: string | null
  className?: string
  as?: 'p' | 'span'
}) {
  if (!text && !highlight) return null
  // «TODAY WE BUILD A BRIGHTER FUTURE» med «WE BUILD A BRIGHTER» i blått.
  const full = text ?? ''
  const idx = highlight ? full.toLowerCase().indexOf(highlight.toLowerCase()) : -1
  return (
    <Tag className={cn('t-eyebrow', Tag === 'span' && 'block', className)}>
      {idx >= 0 ? (
        <>
          {full.slice(0, idx)}
          <span className="text-brand-text">{full.slice(idx, idx + highlight!.length)}</span>
          {full.slice(idx + highlight!.length)}
        </>
      ) : (
        <>
          {full} {highlight && <span className="text-brand-text">{highlight}</span>}
        </>
      )}
    </Tag>
  )
}
