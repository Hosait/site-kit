/**
 * Block looks: the ways some blocks can be drawn. A block's `look` is "auto" (the site's choice in
 * site/theme.json `blocks`, else the kit's first look, which is how the block looked before looks
 * existed) or one of these. Both editors offer the same looks, so switching modes changes nothing.
 */
export const LOOKS = {
  stats: ['ruled', 'boxed', 'plain'],
  articleFeed: ['cards', 'list', 'editorial', 'featured', 'row', 'table', 'gallery'],
  logoWall: ['row', 'tiles'],
  cards: ['photo', 'logo'],
  imageGrid: ['photos', 'square', 'icons'],
  facts: ['box', 'row'],
  childPages: ['cards', 'list'],
} as const

export type LookBlock = keyof typeof LOOKS
export type Look<B extends LookBlock> = (typeof LOOKS)[B][number]
export type LookDefaults = Partial<Record<LookBlock, string>>

/** Editor labels (Norwegian, like the rest of the admin). */
export const LOOK_LABELS: Record<LookBlock, Record<string, string>> = {
  stats: { ruled: 'Strek over tallet', boxed: 'Tall i bokser', plain: 'Bare tall' },
  articleFeed: { cards: 'Kort med bilde', list: 'Liste uten bilder', editorial: 'To spalter, forskjøvet', featured: 'Én stor sak, resten ved siden av', row: 'Fire på rad', table: 'Tabell med dato og tittel', gallery: 'Tre på rad, hele bildet, uten dato' },
  logoWall: { row: 'Logoer på rad', tiles: 'Grå logoer på fliser' },
  cards: { photo: 'Bildet fyller toppen', logo: 'Hele bildet vises (logoer)' },
  imageGrid: { photos: 'Bilder i samme form', square: 'Kvadratiske bilder', icons: 'Hele bildet, flere på rad også på mobil (ikoner)' },
  facts: { box: 'Fakta i en boks', row: 'Fakta på én linje, uten boks' },
  childPages: { cards: 'Kort med bilde', list: 'Liste med lenker, uten bilder' },
}

/** The look to draw: the block's own, else the site default, else the kit's first. */
export function resolveLook<B extends LookBlock>(block: B, value: unknown, defaults: LookDefaults = {}): Look<B> {
  const list = LOOKS[block] as readonly string[]
  if (typeof value === 'string' && value !== 'auto' && list.includes(value)) return value as Look<B>
  const d = defaults[block]
  return (d && list.includes(d) ? d : list[0]) as Look<B>
}
