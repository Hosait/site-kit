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
import { adminLanguages, english, mapLabels, msg, nbEn, tr } from '../../src/lib/admin-i18n'
import en from '../../src/lib/admin-i18n/en.json'
import { ACTION_LABELS, WORKFLOW_LABELS } from '../../src/lib/editorial/workflow'
import { HEALTH_CHECKS } from '../../src/lib/content-health'
import { HOME_ERRORS, MOVE_ERRORS } from '../../src/lib/page-tree'
import { RELEASE_ITEM_KINDS, RELEASE_STATUS_TEXT } from '../../src/lib/releases'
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

const sourceFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? sourceFiles(path.join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [path.join(dir, e.name)] : [],
  )

/**
 * Texts the kit passes to t(…), tr(…), msg(…) or say(…) anywhere in src (visitor texts are in
 * src/lib/i18n.ts, not here), and the label maps the admin components translate.
 */
function componentTexts(): string[] {
  const dirs = ['src/components/admin', 'src/components/visual-editor', 'src/components/analytics/admin']
  const labelFiles = [...dirs.flatMap(sourceFiles), 'src/lib/appearance.ts', 'src/collections/Appearance.ts']
  const files = sourceFiles('src').filter((f) => !/(^src\/migrations\/|payload-types\.ts$|^src\/lib\/i18n\.ts$)/.test(f))
  const texts: string[] = []
  for (const file of files) {
    const src = readFileSync(file, 'utf8')
    // t('…'), tr('…', language), msg('…', vars) and the AI edit's say('…'); other calls pass a text from the constants below.
    for (const m of src.matchAll(/\b(?:t|tr|msg|say)\(\s*'((?:[^'\\]|\\.)*)'/g)) texts.push(m[1])
    if (!labelFiles.includes(file)) continue
    // Appearance's from(value, 'a sentence after the default')
    for (const m of src.matchAll(/\bfrom\([^\n]*?, '([^']+)'\)/g)) texts.push(m[1])
    // Label constants in the component files: `label: '…'`, the status texts and the analytics maps.
    for (const m of src.matchAll(/\blabel: '([^']+)'/g)) texts.push(m[1])
    for (const block of src.matchAll(/const (?:STATUS_TEXT|KIND|VERB|CHANNEL|DEVICE|CONVERSION|CONSENT_ACTION|PERIOD_LABEL)\b[^=]*= \{([^}]*)\}/g)) {
      for (const m of block[1].matchAll(/: '([^']+)'/g)) texts.push(m[1])
    }
  }
  return texts
}

test('every text in the admin components has English text', () => {
  const maps = [WORKFLOW_LABELS, ACTION_LABELS, COLOR_LABELS, HEADER_LABELS, SLOT_SHORT].flatMap((m) => Object.values(m))
  const checks = [...HEALTH_CHECKS.map((c) => c.label), ...Object.values(MOVE_ERRORS), ...Object.values(HOME_ERRORS), ...Object.values(RELEASE_ITEM_KINDS), ...Object.values(RELEASE_STATUS_TEXT)]
  const catalog = [...BLOCK_GROUPS, ...Object.values(BLOCK_CATALOG).map((e) => e.description)]
  const style = [...Object.values(FONT_ROLES).map((r) => r.label), ...BUTTON_SHAPES.map((b) => b.label)]
  const missing = without([...componentTexts(), ...maps, ...checks, ...catalog, ...style])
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

test('a message filled in Norwegian reaches the editor in English, filled-in texts included', () => {
  const filled = msg('Stien «/{path}» er allerede i bruk på dette nettstedet.', { path: 'om-oss' })
  assert.equal(tr(filled, 'nb'), filled)
  assert.equal(tr(filled, 'en'), english('Stien «/{path}» er allerede i bruk på dette nettstedet.')!.replace('{path}', 'om-oss'))
  // A value that is itself a Norwegian text with English is translated too.
  const why = msg('Endring {n}: {why}.', { n: 2, why: 'ukjent knappeform' })
  assert.equal(tr(why, 'en'), english('Endring {n}: {why}.')!.replace('{n}', '2').replace('{why}', english('ukjent knappeform')!))
  assert.equal(tr('Ingen engelsk tekst for denne', 'en'), 'Ingen engelsk tekst for denne')
})

test('validation messages and hook errors follow the request language', async () => {
  const text = 'Adressen må begynne med https://.'
  const config = adminLanguages({
    collections: [
      {
        slug: 'things',
        fields: [{ name: 'url', type: 'text', validate: () => msg(text) }],
        hooks: {
          beforeChange: [
            () => {
              throw new Error(msg(text))
            },
          ],
        },
      },
    ],
  } as unknown as Config) as Config
  const things = config.collections![0] as unknown as {
    fields: { validate: (v: unknown, o: unknown) => unknown }[]
    hooks: { beforeChange: ((a: unknown) => unknown)[] }
  }
  const req = (language: string) => ({ req: { i18n: { language } } })
  assert.equal(things.fields[0].validate('x', req('en')), english(text))
  assert.equal(things.fields[0].validate('x', req('nb')), text)
  assert.throws(() => things.hooks.beforeChange[0](req('en')), { message: english(text) })
})
