/**
 * The visual editor's section gallery: the blocks grouped as in the admin's block picker
 * (src/blocks/catalog.ts), each with its description, and each layout or look as a picture of its own.
 */
import { BLOCK_GROUPS, catalogEntry, type BlockGroup } from '../../blocks/catalog'
import { newBlock } from './presets'
import type { EditorConfig } from './schema'
import { norwegian, type Translate } from '@/lib/admin-i18n'

/** A picture of a block (public/kit/editor/, made by pnpm kit:editor-thumbnails), or of one of its options. */
export const thumbSrc = (slug: string, field?: string, value?: string) => `/kit/editor/${field ? `${slug}--${field}-${value}` : slug}.webp`

export type GalleryBlock = { slug: string; label: string; description: string }
export type GalleryGroup = { label: BlockGroup; blocks: GalleryBlock[] }
export type Variant = { field: string; value: string; label: string; thumb: string; block: Record<string, unknown> }

export function galleryGroups(cfg: EditorConfig): GalleryGroup[] {
  return BLOCK_GROUPS.map((label) => ({
    label,
    blocks: cfg.library
      .filter((slug) => catalogEntry(slug).group === label)
      .map((slug) => ({ slug, label: cfg.blocks[slug]?.label ?? slug, description: catalogEntry(slug).description })),
  })).filter((g) => g.blocks.length > 0)
}

/** A block's other layouts and looks, each ready to insert. The one a new block starts with is left out. */
export function variantsOf(cfg: EditorConfig, slug: string, t: Translate = norwegian): Variant[] {
  const def = cfg.blocks[slug]
  if (!def) return []
  return def.variants.flatMap((name) => {
    const f = def.fields.find((x) => x.name === name)
    if (f?.kind !== 'select') return []
    const start = String(newBlock(slug, cfg, t)[name] ?? f.defaultValue ?? '')
    return f.options
      .filter((o) => o.value !== start)
      .map((o) => ({ field: name, value: o.value, label: `${f.label}: ${o.label}`, thumb: thumbSrc(slug, name, o.value), block: { ...newBlock(slug, cfg, t), [name]: o.value } }))
  })
}
