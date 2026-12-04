import type { Form as FormType } from '@payloadcms/plugin-form-builder/types'
import { Instagram, Youtube } from 'lucide-react'
import type { ReactNode } from 'react'

import type { Locale } from '@/lib/sites'
import { cn } from '@/utilities/ui'

import { SOCIAL_NETWORKS, validateHttpsUrl } from './fields'
import { FormBlock } from './Form/Component'

/** Small optional parts of blocks: round social links, a form behind a button, and tags. */

type Network = keyof typeof SOCIAL_NETWORKS

/** A filled mark in a 24-unit box, white on the round button and sized to it. */
export function Mark({ d, className = 'size-[60%]' }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d={d} />
    </svg>
  )
}

// Filled marks: lucide draws LinkedIn and Facebook as outlines and has no X, and filled marks read
// better at this size.
const X_MARK = 'M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z'
const LINKEDIN_MARK = 'M6.5 3.5a2 2 0 1 1 0 4 2 2 0 0 1 0-4ZM4.75 9h3.5v11h-3.5ZM10.5 9h3.35v1.55c.5-.9 1.7-1.85 3.55-1.85 3.4 0 4.1 2.2 4.1 5.1V20H18v-5.45c0-1.3-.05-2.95-1.8-2.95-1.8 0-2.1 1.4-2.1 2.85V20h-3.6Z'
const FACEBOOK_MARK = 'M13.6 21v-7.6h2.55l.4-3h-2.95V8.5c0-.85.25-1.45 1.45-1.45h1.6V4.4c-.3-.05-1.2-.1-2.3-.1-2.25 0-3.8 1.4-3.8 3.95v2.15H7.95v3h2.6V21Z'
/** An envelope, for sharing by e-mail. */
export const MAIL_MARK = 'M3 5h18a1 1 0 0 1 1 1v.35l-10 6.2-10-6.2V6a1 1 0 0 1 1-1Zm-1 3.7 9.47 5.87a1 1 0 0 0 1.06 0L22 8.7V18a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1Z'

/** The networks' marks, also on the article's share buttons. */
export const ICONS: Record<Network, ReactNode> = {
  linkedin: <Mark d={LINKEDIN_MARK} />,
  facebook: <Mark d={FACEBOOK_MARK} />,
  instagram: <Instagram className="size-5" aria-hidden="true" />,
  youtube: <Youtube className="size-5" aria-hidden="true" />,
  x: <Mark d={X_MARK} className="size-[45%]" />,
}

type SocialLink = { network?: string | null; url?: string | null; id?: string | null }

/** Round icon links; a link with an unknown network or an address that is not https is left out. */
export function SocialLinks({ links, className }: { links?: SocialLink[] | null; className?: string }) {
  const shown = (links ?? []).filter(
    (l): l is SocialLink & { network: Network; url: string } => !!l.url && l.network! in ICONS && validateHttpsUrl(l.url) === true,
  )
  if (shown.length === 0) return null
  return (
    // The same size as an article's share buttons (theme article.shareSize), never under 2.75rem.
    <ul className={cn('flex flex-wrap gap-[var(--share-gap,0.5rem)]', className)}>
      {shown.map((l, i) => (
        <li key={l.id ?? i}>
          <a
            href={l.url}
            aria-label={SOCIAL_NETWORKS[l.network]}
            rel="noopener noreferrer"
            className="flex size-[max(2.75rem,var(--share-size-mobile,2.75rem))] items-center justify-center rounded-full bg-ink text-white no-underline transition-transform hover:scale-105 md:size-[max(2.75rem,var(--share-size,2.75rem))]"
          >
            {ICONS[l.network]}
          </a>
        </li>
      ))}
    </ul>
  )
}

/** A form that opens under a button, so a short sign-up does not take up the section until asked for. */
export function FormButton({ form, label, locale, className }: { form: unknown; label?: string | null; locale: Locale; className?: string }) {
  if (!form || typeof form !== 'object') return null
  const f = form as FormType
  return (
    <details className={className}>
      <summary className="btn cursor-pointer list-none [&::-webkit-details-marker]:hidden">{label || f.title}</summary>
      {/* The form brings its own page-section padding and container; the section around it has them already. */}
      <div className="mt-6 text-left [&>div]:p-0">
        <FormBlock form={f} locale={locale} enableIntro={false} />
      </div>
    </details>
  )
}

/** Comma-separated tags as plain pills. */
export function Tags({ tags }: { tags?: string | null }) {
  const list = (tags ?? '').split(',').map((s) => s.trim()).filter(Boolean)
  if (list.length === 0) return null
  return (
    <ul className="flex flex-wrap gap-2">
      {list.map((tag) => (
        <li key={tag} className="kit-tag t-eyebrow rounded-full bg-tint px-4 py-1.5">
          {tag}
        </li>
      ))}
    </ul>
  )
}
