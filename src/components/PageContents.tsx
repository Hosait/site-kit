'use client'

import { useEffect, useState } from 'react'

import type { ContentsItem } from '@/lib/page-contents'
import { cn } from '@/utilities/ui'

// Inline, so a theme that underlines the links in the main content (link.underline) leaves these alone.
const NO_UNDERLINE = { textDecoration: 'none' } as const

/**
 * The page's contents list («Innholdsliste ved siden av teksten»): a strip of links under the
 * header on smaller screens (`bar`), a list beside the text on wide ones (`side`). The link to the
 * heading the visitor is reading is marked.
 */
export function PageContents({ items, label, variant }: { items: ContentsItem[]; label: string; variant: 'bar' | 'side' }) {
  const [active, setActive] = useState(items[0]?.id)
  useEffect(() => {
    const els = items.map((i) => document.getElementById(i.id)).filter((e): e is HTMLElement => Boolean(e))
    if (!els.length) return
    // The current heading: the last one above the upper third of the window.
    const onScroll = () => {
      const line = window.innerHeight / 3
      let current = els[0].id
      for (const el of els) if (el.getBoundingClientRect().top <= line) current = el.id
      setActive(current)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [items])

  if (variant === 'bar') {
    return (
      <nav
        aria-label={label}
        className="sticky top-[var(--header-h-mobile,4.0625rem)] z-30 bg-ink text-white md:top-[var(--header-h,5.0625rem)] xl:hidden"
      >
        <ul className="wrap-wide flex gap-6 overflow-x-auto [scrollbar-width:none]">
          {items.map((it) => (
            <li key={it.id} className="flex shrink-0">
              <a
                href={`#${it.id}`}
                aria-current={active === it.id ? 'location' : undefined}
                className={cn('t-eyebrow flex min-h-11 items-center border-b-2 text-white', active === it.id ? 'border-white' : 'border-transparent')}
                style={NO_UNDERLINE}
              >
                {it.text}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    )
  }

  return (
    <nav aria-label={label} className="sticky top-[calc(var(--header-h,5.0625rem)+1rem)] mx-auto w-full max-w-[19rem]">
      <h2 className="mb-4">{label}</h2>
      <ul className="divide-y divide-ink/20 border-y border-ink/20">
        {items.map((it) => (
          <li key={it.id}>
            <a
              href={`#${it.id}`}
              aria-current={active === it.id ? 'location' : undefined}
              className="t-small flex min-h-11 items-center gap-2 py-2 text-ink hover:text-brand"
              style={NO_UNDERLINE}
            >
              {active === it.id && <span aria-hidden="true">→</span>}
              {it.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
