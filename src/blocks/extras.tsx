import type { Form as FormType } from '@payloadcms/plugin-form-builder/types'
import { Facebook, Instagram, Linkedin, Youtube } from 'lucide-react'
import type { ReactNode } from 'react'

import type { Locale } from '@/lib/sites'
import { cn } from '@/utilities/ui'

import { SOCIAL_NETWORKS, validateHttpsUrl } from './fields'
import { FormBlock } from './Form/Component'

/** Small optional parts of blocks: round social links, a form behind a button, and tags. */

type Network = keyof typeof SOCIAL_NETWORKS

/** The X mark, which lucide does not draw. */
function XMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden="true">
      <path d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z" />
    </svg>
  )
}

const ICONS: Record<Network, ReactNode> = {
  linkedin: <Linkedin className="size-5" aria-hidden="true" />,
  facebook: <Facebook className="size-5" aria-hidden="true" />,
  instagram: <Instagram className="size-5" aria-hidden="true" />,
  youtube: <Youtube className="size-5" aria-hidden="true" />,
  x: <XMark />,
}

type SocialLink = { network?: string | null; url?: string | null; id?: string | null }

/** Round icon links; a link with an unknown network or an address that is not https is left out. */
export function SocialLinks({ links, className }: { links?: SocialLink[] | null; className?: string }) {
  const shown = (links ?? []).filter(
    (l): l is SocialLink & { network: Network; url: string } => !!l.url && l.network! in ICONS && validateHttpsUrl(l.url) === true,
  )
  if (shown.length === 0) return null
  return (
    <ul className={cn('flex flex-wrap gap-2', className)}>
      {shown.map((l, i) => (
        <li key={l.id ?? i}>
          <a
            href={l.url}
            aria-label={SOCIAL_NETWORKS[l.network]}
            rel="noopener noreferrer"
            className="flex size-11 items-center justify-center rounded-full bg-ink text-white no-underline transition-transform hover:scale-105"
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
