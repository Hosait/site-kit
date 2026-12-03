/**
 * The admin in Norwegian and English (src/lib/admin-i18n): every editor-facing text the kit writes
 * in Norwegian has English text in src/lib/admin-i18n/en.json. A failure names the texts without it:
 * add each to en.json.
 */
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'

import type { Config } from 'payload'

import { customBlocks } from '@site/blocks/custom/configs'
import themeJson from '@site/theme.json'

import { BLOCK_CATALOG, BLOCK_GROUPS } from '../../src/blocks/catalog'
import { COLOR_LABELS, HEADER_LABELS } from '../../src/lib/appearance'
import { adminLanguages, english, mapLabels, nbEn, tr } from '../../src/lib/admin-i18n'
import en from '../../src/lib/admin-i18n/en.json'
import { ACTION_LABELS, WORKFLOW_LABELS } from '../../src/lib/editorial/workflow'
import { LOCALE_CONFIG, SITE_CONFIG } from '../../src/lib/sites'
import { BUTTON_SHAPES, FONT_ROLES, SLOT_SHORT } from '../../src/lib/visual-editor/style'
import { kitConfig } from '../../src/payload.config'

/**
 * No English needed: names the site sets in site/config.ts, the form builder's own examples, and
 * the labels the SEO plugin already writes in English.
 */
const OWN_NAMES = new Set<string>([
  '',
  ...Object.values(SITE_CONFIG.sites).map((s) => s.name),
  ...Object.values(LOCALE_CONFIG).map((l) => l.label),
  '"Email Sender" <sender@email.com>',
  '"Reply To" <reply-to@email.com>',
  '"Email From" <email-from@email.com>',
  'Overview',
  'Meta Image',
  'Maximum upload file size: 12MB. Recommended file size for images is <500KB.',
  'Preview',
])

/** A value from site/theme.json shown as a placeholder (a color, a length, a number): the same in both languages. */
const THEME_VALUE = /^(#[0-9a-f]{3,8}|-?\d*\.?\d+(px|rem|em|%)?)$/i
/** The section settings list site/theme.json's style classes by the site's own names. */
const styleClasses = (themeJson as { styleClasses?: { name: string; label: string }[] }).styleClasses ?? []
OWN_NAMES.add(styleClasses.map((c) => `${c.name} = ${c.label}`).join(', '))

const without = (texts: Iterable<string>) => [...new Set(texts)].filter((s) => !OWN_NAMES.has(s) && !THEME_VALUE.test(s) && english(s) === undefined)

function labelsOf(config: Pick<Config, 'collections' | 'globals' | 'blocks'>): Set<string> {
  const found = new Set<string>()
  mapLabels(config, (s) => found.add(s))
  return found
}

test('every label, description and option in the kit config has English text', async () => {
  // As Payload gets it: after the plugins, whose overrides carry the kit's labels for forms and redirects.
  let config = kitConfig
  for (const plugin of (kitConfig.plugins ?? []).filter((p) => p !== adminLanguages)) config = await plugin(config)
  // A site's own blocks (site/blocks/custom) may give { nb, en } themselves.
  const own = labelsOf({ blocks: customBlocks })
  const missing = without([...labelsOf(config)].filter((s) => !own.has(s)))
  assert.deepEqual(missing, [], `no English in src/lib/admin-i18n/en.json for:\n${missing.join('\n')}`)
})

/** Texts the kit's admin components pass to t(…), and the label maps they translate. */
function componentTexts(): string[] {
  const dirs = ['src/components/admin', 'src/components/visual-editor']
  const files = dirs.flatMap((d) => readdirSync(d).filter((f) => /\.tsx?$/.test(f)).map((f) => path.join(d, f)))
  const texts: string[] = []
  for (const file of [...files, 'src/components/analytics/admin/AnalyticsNav.tsx', 'src/lib/appearance.ts', 'src/collections/Appearance.ts']) {
    const src = readFileSync(file, 'utf8')
    // t('…') and t('…', vars); other calls pass a text from the label constants below.
    for (const m of src.matchAll(/\btr?\(\s*'((?:[^'\\]|\\.)*)'/g)) texts.push(m[1])
    // Appearance's from(value, 'a sentence after the default')
    for (const m of src.matchAll(/\bfrom\([^\n]*?, '([^']+)'\)/g)) texts.push(m[1])
    // Label constants in the component files: `label: '…'` and the status texts.
    for (const m of src.matchAll(/\blabel: '([^']+)'/g)) texts.push(m[1])
    for (const block of src.matchAll(/const (?:STATUS_TEXT|KIND|VERB)\b[^=]*= \{([^}]*)\}/g)) {
      for (const m of block[1].matchAll(/: '([^']+)'/g)) texts.push(m[1])
    }
  }
  return texts
}

test('every text in the admin components has English text', () => {
  const maps = [WORKFLOW_LABELS, ACTION_LABELS, COLOR_LABELS, HEADER_LABELS, SLOT_SHORT].flatMap((m) => Object.values(m))
  const catalog = [...BLOCK_GROUPS, ...Object.values(BLOCK_CATALOG).map((e) => e.description)]
  const style = [...Object.values(FONT_ROLES).map((r) => r.label), ...BUTTON_SHAPES.map((b) => b.label)]
  const missing = without([...componentTexts(), ...maps, ...catalog, ...style])
  assert.deepEqual(missing, [], `no English in src/lib/admin-i18n/en.json for:\n${missing.join('\n')}`)
})

test('en.json has no empty texts and keeps the {placeholders} of each Norwegian text', () => {
  const holes = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',')
  for (const [nb, text] of Object.entries(en as Record<string, string>)) {
    assert.ok(text.trim(), `empty English for «${nb}»`)
    assert.equal(holes(text), holes(nb), `placeholders differ for «${nb}»`)
  }
})

test('labels become Payload label objects, and texts follow the language', () => {
  const [nb] = Object.keys(en)
  assert.deepEqual(nbEn(nb), { nb, en: english(nb) })
  assert.equal(nbEn('Ingen engelsk tekst for denne'), 'Ingen engelsk tekst for denne')
  assert.equal(tr(nb, 'nb'), nb)
  assert.equal(tr(nb, 'en'), english(nb))
  assert.equal(tr('Ferdig: {n} sider', 'nb', { n: 3 }), 'Ferdig: 3 sider')
})
