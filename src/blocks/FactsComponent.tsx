import type { FactsBlock } from '@/payload-types'

import type { BlockProps } from './components'
import { Section } from './Section'
import { siteLook } from './variants'

/** «Faktaboks»: label and value pairs, in a grey box or on one line («Fakta på én linje»). */
export function FactsComponent({ block }: BlockProps<FactsBlock>) {
  if (!block.items?.length) return null
  // «Fakta på én linje»: label over value, side by side under a line (one per line on phones), as a case's
  // client, country and year. A site styles its type through the facts-row class.
  if (siteLook('facts', block.look) === 'row') {
    return (
      <Section background={block.background} className="py-6 md:py-8">
        <div className="wrap-wide">
          {block.heading && <h2 className="t-h3 mb-6">{block.heading}</h2>}
          <dl className="facts-row t-small divide-y divide-ink/15 border-t border-ink/15 md:grid md:grid-flow-col md:auto-cols-fr md:gap-x-14 md:divide-y-0 md:pt-4">
            {block.items.map((it, i) => (
              <div key={it.id ?? i} className="py-3 md:py-0">
                <dt className="text-[0.75em] uppercase tracking-wide text-ink/70">{it.label}</dt>
                <dd className="mt-1">{it.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Section>
    )
  }
  return (
    <Section background={block.background}>
      <div className="wrap">
        <div className="rounded-2xl bg-muted p-6 md:p-10">
          {block.heading && <h2 className="t-h3 mb-6">{block.heading}</h2>}
          <dl className="grid gap-x-10 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
            {block.items.map((it, i) => (
              <div key={it.id ?? i} className="border-t border-ink/15 pt-3">
                <dt className="t-small text-ink/70">{it.label}</dt>
                <dd className="mt-1 text-lg font-medium">{it.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </Section>
  )
}
