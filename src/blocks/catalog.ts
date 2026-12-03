import type { Block } from 'payload'

/**
 * Where each block sits in the pickers, and what it is for, in Norwegian: the admin's block picker
 * (groups, and the visual editor's pictures as thumbnails) and the visual editor's section gallery.
 * The pictures are photographs of the blocks in the site's own theme (pnpm kit:editor-thumbnails).
 * No Payload runtime imports, so the browser can use the catalogue too.
 */
export const BLOCK_GROUPS = [
  'Topp og tekst',
  'Bilder og video',
  'Kort og oversikter',
  'Lister og tabeller',
  'Tall og omtaler',
  'Kontakt og handling',
  'Oppsett',
  'Nettstedets egne',
] as const
export type BlockGroup = (typeof BLOCK_GROUPS)[number]

/** Blocks in site/blocks/custom/ that are not in the catalogue. */
export const OWN_GROUP: BlockGroup = 'Nettstedets egne'

type Entry = { group: BlockGroup; description: string; labels?: { singular: string; plural: string }; noPicture?: true }

export const BLOCK_CATALOG: Record<string, Entry> = {
  hero: { group: 'Topp og tekst', description: 'Stor overskrift øverst på siden, gjerne med bilde og knapp.' },
  content: { group: 'Topp og tekst', description: 'Vanlig tekst med overskrifter, lister og lenker.' },
  textImage: { group: 'Topp og tekst', description: 'Tekst ved siden av et bilde.' },
  columns: { group: 'Topp og tekst', description: 'Innhold fordelt på to til fire kolonner.' },
  quote: { group: 'Topp og tekst', description: 'Et sitat som skiller seg ut, med navn.' },
  facts: { group: 'Topp og tekst', description: 'En boks med korte fakta eller viktige punkter.' },
  fullImage: { group: 'Bilder og video', description: 'Ett stort bilde, gjerne i full bredde.' },
  imageGrid: { group: 'Bilder og video', description: 'Flere bilder i et rutenett.' },
  carousel: { group: 'Bilder og video', description: 'Bilder som vises ett om gangen, med piler.' },
  video: { group: 'Bilder og video', description: 'En video på siden.' },
  embed: { group: 'Bilder og video', description: 'Et kart eller annet innhold fra en annen tjeneste.' },
  cards: { group: 'Kort og oversikter', description: 'Kort med bilde, tittel og lenke, to til fire i bredden.' },
  childPages: { group: 'Kort og oversikter', description: 'Kort som lenker til sidene under denne.' },
  articleFeed: { group: 'Kort og oversikter', description: 'De nyeste artiklene, som kort eller liste.' },
  people: { group: 'Kort og oversikter', description: 'Personer med bilde, tittel og kontaktinfo.' },
  documents: { group: 'Kort og oversikter', description: 'Dokumenter til nedlasting, som en liste.' },
  iconFeatures: { group: 'Kort og oversikter', description: 'Fordeler eller tjenester, hver med et ikon.' },
  pricing: { group: 'Kort og oversikter', description: 'Prisplaner side om side.' },
  accordion: { group: 'Lister og tabeller', description: 'Spørsmål og svar som åpnes ett om gangen.' },
  tabs: { group: 'Lister og tabeller', description: 'Innhold delt opp i faner.' },
  table: { group: 'Lister og tabeller', description: 'En tabell med rader og kolonner.' },
  timeline: { group: 'Lister og tabeller', description: 'Hendelser i rekkefølge, med år eller dato.' },
  stats: { group: 'Tall og omtaler', description: 'Store tall med en kort forklaring.' },
  logoWall: { group: 'Tall og omtaler', description: 'Logoer for kunder, partnere eller eiere.' },
  testimonials: { group: 'Tall og omtaler', description: 'Omtaler fra kunder, med navn.' },
  cta: { group: 'Kontakt og handling', description: 'En kort oppfordring med en tydelig knapp.' },
  buttonGroup: { group: 'Kontakt og handling', description: 'En eller flere knapper på rad.' },
  contactCard: { group: 'Kontakt og handling', description: 'Adresse, telefon og e-post samlet.' },
  newsletter: { group: 'Kontakt og handling', description: 'Påmelding til nyhetsbrevet.' },
  formBlock: { group: 'Kontakt og handling', description: 'Et skjema laget under «Skjemaer», for eksempel for kontakt.', labels: { singular: 'Skjema', plural: 'Skjemaer' } },
  banner: { group: 'Oppsett', description: 'En smal melding: informasjon, bekreftelse eller advarsel.' },
  divider: { group: 'Oppsett', description: 'En linje eller luft mellom seksjoner.' },
  globalSection: { group: 'Oppsett', description: 'En seksjon som er lik på flere sider og endres ett sted.' },
  freeform: { group: 'Oppsett', description: 'Tekst, bilder og knapper plassert fritt i et rutenett.' },
  // Only in the admin form; replaced by a copy of the saved section when the page is saved.
  preset: { group: 'Oppsett', description: 'En kopi av en seksjon fra «Lagrede seksjoner».', noPicture: true },
}

export const catalogEntry = (slug: string): Entry => BLOCK_CATALOG[slug] ?? { group: OWN_GROUP, description: '' }

/** The blocks with their group, picture and description for the admin's block picker. */
export function withCatalog(blocks: Block[]): Block[] {
  return blocks.map((b) => {
    const { group, description, labels, noPicture } = catalogEntry(b.slug)
    const thumbnail = { url: `/kit/editor/${b.slug}.webp`, alt: description || undefined }
    return {
      ...b,
      ...(labels ? { labels } : {}),
      admin: { ...b.admin, group, ...(noPicture ? {} : { images: { ...b.admin?.images, thumbnail } }) },
    } as Block
  })
}
