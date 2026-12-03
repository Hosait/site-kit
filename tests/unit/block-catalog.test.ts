import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { Block, Field } from 'payload'

import { BLOCK_GROUPS, OWN_GROUP, withCatalog } from '../../src/blocks/catalog'
import { pageBlocks } from '../../src/blocks/configs'
import { pageLayoutBlocks } from '../../src/blocks/layouts'
import { withSection } from '../../src/blocks/variants'
import { buildEditorConfig } from '../../src/lib/visual-editor/schema'
import { galleryGroups, variantsOf } from '../../src/lib/visual-editor/gallery'

// B3 and C3: one catalogue of groups and Norwegian descriptions for the admin's block picker and
// the visual editor's gallery. B2: «Utseende» as pictures, next to «Seksjonsoppsett».

const names = (fields: Field[]) => fields.map((f) => ('name' in f ? f.name : f.type))

test('every kit block has a group and a Norwegian description, and a picture from the editor thumbnails', () => {
  for (const b of pageBlocks) {
    const admin = b.admin as { group?: string; images?: { thumbnail?: { url: string; alt?: string } } }
    assert.ok((BLOCK_GROUPS as readonly string[]).includes(admin.group ?? ''), `${b.slug}: ${admin.group}`)
    assert.equal(admin.images?.thumbnail?.url, `/kit/editor/${b.slug}.webp`, b.slug)
    assert.match(admin.images?.thumbnail?.alt ?? '', /^[A-ZÆØÅ].{10,}\.$/, b.slug)
  }
})

test('a block of the site’s own, not in the catalogue, goes in its own group', () => {
  const [own] = withCatalog([{ slug: 'priceTicker', labels: { singular: 'Kurs', plural: 'Kurser' }, fields: [] }])
  assert.equal((own.admin as { group?: string }).group, OWN_GROUP)
  // «Sett inn lagret seksjon» (the form only) is grouped too, without a picture.
  const preset = pageLayoutBlocks.find((b) => b.slug === 'preset')!
  assert.equal((preset.admin as { group?: string }).group, 'Oppsett')
  assert.equal((preset.admin as { images?: unknown }).images, undefined)
})

test('the form block is called «Skjema» in the pickers', () => {
  const form = pageBlocks.find((b) => b.slug === 'formBlock')!
  assert.equal(form.labels?.singular, 'Skjema')
})

test('«Utseende» is a picture picker and sits just before «Seksjonsoppsett»', () => {
  for (const slug of ['stats', 'articleFeed', 'logoWall', 'cards']) {
    const b = pageBlocks.find((x) => x.slug === slug)!
    const order = names(b.fields)
    assert.equal(order.at(-1), 'section', slug)
    assert.equal(order.at(-2), 'look', slug)
    const look = b.fields.find((f) => 'name' in f && f.name === 'look') as { admin?: { components?: { Field?: { path: string; clientProps?: unknown } } } }
    assert.equal(look.admin?.components?.Field?.path, '/components/admin/LookPicker#LookPicker', slug)
    assert.deepEqual(look.admin?.components?.Field?.clientProps, { block: slug })
  }
  // A block without a look keeps its own order.
  const plain: Block = { slug: 'x', fields: [{ name: 'a', type: 'text' }] }
  assert.deepEqual(names(withSection([plain], [])[0].fields), ['a', 'section'])
})

test('the gallery lists the groups in order, each block once, with its description', () => {
  const cfg = buildEditorConfig(pageBlocks)
  const groups = galleryGroups(cfg)
  assert.deepEqual(
    groups.map((g) => g.label),
    BLOCK_GROUPS.filter((g) => groups.some((x) => x.label === g)),
  )
  const slugs = groups.flatMap((g) => g.blocks.map((b) => b.slug))
  assert.deepEqual([...slugs].sort(), [...cfg.library].sort())
  assert.ok(groups.flatMap((g) => g.blocks).every((b) => b.description.length > 10))
})

test('a block’s variants are its layouts and looks, without the one it starts with', () => {
  const cfg = buildEditorConfig(pageBlocks)
  const cards = variantsOf(cfg, 'cards')
  assert.deepEqual(
    cards.map((v) => `${v.field}=${v.value}`),
    ['columns=2', 'columns=4', 'look=photo', 'look=logo'],
  )
  assert.equal(cards[0].block.columns, '2')
  assert.equal(cards[0].block.blockType, 'cards')
  assert.equal(cards[0].thumb, '/kit/editor/cards--columns-2.webp')
  assert.equal(cards[2].label, 'Utseende: Bildet fyller toppen')
  assert.deepEqual(variantsOf(cfg, 'quote'), [])
})
