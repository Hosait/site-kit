import type { PeopleBlock, Person } from '@/payload-types'

import { Section } from './Section'

/**
 * People as a two-column list of names and roles in grey boxes. The bio and contact details open
 * under the name (details/summary: works without script, keyboard and screen readers included).
 */
export function PeopleAccordion({ block }: { block: PeopleBlock }) {
  const people = (block.people ?? []).filter((p): p is Person => typeof p === 'object')
  return (
    <Section background={block.background}>
      <div className="wrap-wide">
        {block.heading && <h2 className="t-h3 mb-6">{block.heading}</h2>}
        {/* Columns fill top to bottom, as a printed list of names does. */}
        <ul className="people-accordion gap-3 md:columns-2 [&>li]:mb-3">
          {people.map((p) => {
            const name = (
              <span>
                <span className="block font-display uppercase">{p.name}</span>
                {p.role && <span className="t-small mt-2 block">{p.role}</span>}
              </span>
            )
            const more = Boolean(p.bio || p.phone || p.email)
            return (
              <li key={p.id} className="break-inside-avoid bg-muted">
                {more ? (
                  <details className="group">
                    <summary className="flex min-h-11 cursor-pointer list-none items-start justify-between gap-4 p-5 md:p-6 [&::-webkit-details-marker]:hidden">
                      {name}
                      <span aria-hidden className="text-2xl leading-none transition-transform group-open:rotate-45 motion-reduce:transition-none">
                        +
                      </span>
                    </summary>
                    <div className="t-small space-y-2 px-5 pb-6 md:px-6">
                      {p.bio && <p>{p.bio}</p>}
                      {p.phone && <a href={`tel:${p.phone.replace(/\s/g, '')}`} className="block w-fit">{p.phone}</a>}
                      {p.email && <a href={`mailto:${p.email}`} className="block w-fit break-all">{p.email}</a>}
                    </div>
                  </details>
                ) : (
                  <div className="p-5 md:p-6">{name}</div>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    </Section>
  )
}
