import { norwegian, tr, type Translate } from '@/lib/admin-i18n'

import { defaultsFor, newId, type EditorConfig } from './schema'

/** A Lexical rich-text value with one paragraph per string. */
export function richText(...paragraphs: string[]) {
  return {
    root: {
      type: 'root',
      format: '',
      indent: 0,
      version: 1,
      direction: 'ltr',
      children: paragraphs.map((text) => ({
        type: 'paragraph',
        format: '',
        indent: 0,
        version: 1,
        direction: 'ltr',
        textFormat: 0,
        children: [{ type: 'text', text, format: 0, detail: 0, mode: 'normal', style: '', version: 1 }],
      })),
    },
  }
}

const row = (data: Record<string, unknown>) => ({ id: newId(), ...data })

/**
 * Starting content for a new section, so there is text to click on and replace; t gives it in the page's language.
 * Blocks without a preset get the defaults from their schema (site blocks, new kit blocks).
 */
const PRESETS: Record<string, (t: Translate) => Record<string, unknown>> = {
  hero: (t) => ({ variant: 'text', heading: t('Skriv en tydelig overskrift'), text: t('En kort ingress som forteller hva siden handler om.') }),
  content: (t) => ({ richText: richText(t('Skriv teksten din her. Klikk på teksten for å endre den.')) }),
  textImage: (t) => ({ heading: t('Overskrift'), richText: richText(t('Fortell litt om bildet og hva du tilbyr.')) }),
  fullImage: (t) => ({ caption: t('Bildetekst') }),
  imageGrid: (t) => ({ heading: t('Bilder'), images: [] }),
  cards: (t) => ({
    heading: t('Det vi tilbyr'),
    items: [1, 2, 3].map((n) => row({ title: t('Kort {n}', { n }), text: t('En kort beskrivelse.') })),
  }),
  childPages: (t) => ({ heading: t('Les mer') }),
  cta: (t) => ({ heading: t('Klar for en prat?'), text: t('Ta kontakt, så hører du fra oss.'), links: [] }),
  quote: (t) => ({ quote: t('Et godt sitat fra en fornøyd kunde.'), author: t('Navn Navnesen'), role: t('Tittel') }),
  stats: (t) => ({
    heading: t('Nøkkeltall'),
    items: [row({ value: '25', label: t('år på markedet') }), row({ value: '120', label: t('kunder') }), row({ value: '98 %', label: t('fornøyde') })],
  }),
  facts: (t) => ({ heading: t('Fakta'), items: [row({ label: t('Adresse'), value: t('Gateveien 1, 0150 Oslo') })] }),
  articleFeed: (t) => ({ heading: t('Siste nytt'), limit: 3 }),
  people: (t) => ({ heading: t('Folkene våre') }),
  documents: (t) => ({ heading: t('Dokumenter') }),
  timeline: (t) => ({ heading: t('Historien vår'), items: [row({ year: '2020', title: t('Starten'), text: t('Hva som skjedde.') })] }),
  accordion: (t) => ({
    heading: t('Spørsmål og svar'),
    items: [row({ title: t('Et vanlig spørsmål?'), content: richText(t('Svaret på spørsmålet.')) })],
  }),
  video: (t) => ({ heading: t('Video') }),
  columns: (t) => ({
    layout: '1-1',
    columns: [t('Tekst i første kolonne.'), t('Tekst i andre kolonne.')].map((text) => row({ blocks: [{ id: newId(), blockType: 'content', richText: richText(text) }] })),
  }),
  tabs: (t) => ({
    heading: t('Faner'),
    items: [row({ label: t('Første fane'), content: richText(t('Innhold i første fane.')) }), row({ label: t('Andre fane'), content: richText(t('Innhold i andre fane.')) })],
  }),
  pricing: (t) => ({
    heading: t('Priser'),
    plans: [
      row({ name: t('Basis'), price: t('990 kr'), period: t('per måned'), description: t('For deg som skal i gang.'), features: [row({ text: t('Det viktigste') }), row({ text: t('Hjelp på e-post') })] }),
      row({ name: t('Pluss'), highlighted: true, badge: t('Mest valgt'), price: t('1 990 kr'), period: t('per måned'), description: t('For deg som vil ha mer.'), features: [row({ text: t('Alt i Basis') }), row({ text: t('Hjelp på telefon') })] }),
    ],
  }),
  logoWall: (t) => ({ heading: t('Kunder og partnere'), logos: [] }),
  testimonials: (t) => ({
    heading: t('Dette sier kundene'),
    items: [row({ quote: t('Et godt sitat fra en fornøyd kunde.'), author: t('Navn Navnesen'), role: t('Tittel') }), row({ quote: t('Enda et godt ord om oss.'), author: t('Kari Nordmann'), role: t('Daglig leder') })],
  }),
  carousel: (t) => ({ heading: t('Bilder'), slides: [] }),
  table: (t) => ({
    caption: t('Tabell'),
    header: [row({ text: t('Kolonne 1') }), row({ text: t('Kolonne 2') })],
    rows: [row({ cells: [row({ text: t('Verdi') }), row({ text: t('Verdi') })] })],
  }),
  contactCard: (t) => ({ heading: t('Kontakt oss'), name: t('Firmanavn AS'), address: t('Gateveien 1, 0150 Oslo'), phone: '22 00 00 00', hours: [row({ days: t('Mandag–fredag'), time: '08–16' })] }),
  newsletter: (t) => ({ heading: t('Nyhetsbrev'), text: t('Få nyheter fra oss på e-post.') }),
  iconFeatures: (t) => ({
    heading: t('Hvorfor velge oss'),
    items: [
      row({ icon: 'check', title: t('Enkelt'), text: t('En kort forklaring.') }),
      row({ icon: 'clock', title: t('Raskt'), text: t('En kort forklaring.') }),
      row({ icon: 'shield', title: t('Trygt'), text: t('En kort forklaring.') }),
    ],
  }),
  banner: (t) => ({ variant: 'info', title: t('Viktig beskjed'), text: t('Skriv beskjeden her.') }),
  buttonGroup: (t) => ({ links: [row({ link: { type: 'custom', url: '/', label: t('Les mer'), appearance: 'primary' } })] }),
  freeform: (t) => ({
    rowHeight: 'm',
    items: [
      freeformItem('shape', { x: 1, y: 1, w: 12, h: 7 }, {}, t),
      freeformItem('text', { x: 2, y: 2, w: 5, h: 2 }, { text: t('Fri plassering'), textStyle: 'heading' }, t),
      freeformItem('text', { x: 2, y: 4, w: 5, h: 2 }, { text: t('Dra elementene dit du vil ha dem, og endre størrelsen i hjørnet.'), textStyle: 'lead' }, t),
      freeformItem('button', { x: 2, y: 6, w: 3, h: 1 }, {}, t),
      freeformItem('image', { x: 8, y: 2, w: 4, h: 5 }, {}, t),
    ],
  }),
}

/** A new element for «Fri plassering» with starting content for its kind. */
export function freeformItem(
  kind: string,
  place: { x: number; y: number; w: number; h: number },
  extra: Record<string, unknown> = {},
  t: Translate = norwegian,
): { id: string } & Record<string, unknown> {
  const content: Record<string, Record<string, unknown>> = {
    text: { text: t('Ny tekst'), textStyle: 'body', align: 'left', valign: 'top' },
    image: { fit: 'cover' },
    button: { link: { type: 'custom', url: '/', label: t('Les mer'), appearance: 'primary' }, align: 'left', valign: 'top' },
    shape: { shapeColor: 'tint', shapeRadius: 'rounded', hideOnMobile: true },
  }
  return row({ kind, ...place, hideOnMobile: false, ...content[kind], ...extra })
}

/** Starting text in the page's language: Norwegian on a Norwegian page (locale `no`), English on the others. */
export const sampleFor =
  (locale: string): Translate =>
  (nb, vars) =>
    tr(nb, locale === 'no' ? 'nb' : 'en', vars)

/** A new block of type `slug`, ready to insert into `layout`; `t` gives its starting text (sampleFor). */
export function newBlock(slug: string, cfg: EditorConfig, t: Translate = norwegian): Record<string, unknown> {
  const def = cfg.blocks[slug]
  return { ...defaultsFor(def?.fields ?? []), ...(PRESETS[slug]?.(t) ?? {}), id: newId(), blockType: slug }
}

/** Gives a copy of a block (and every nested row and block) new ids, for «Dupliser». */
export function withNewIds<T>(value: T): T {
  if (Array.isArray(value)) return value.map(withNewIds) as T
  if (value && typeof value === 'object') {
    const o = value as Record<string, unknown>
    // Populated media and relations keep their ids; only rows and blocks (string ids) get new ones.
    const isRow = typeof o.id === 'string'
    const copy: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(o)) copy[k] = k === 'id' ? v : withNewIdsDeep(k, v)
    if (isRow) copy.id = newId()
    return copy as T
  }
  return value
}

const withNewIdsDeep = (key: string, v: unknown) => (key === 'root' ? v : withNewIds(v))
