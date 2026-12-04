import type { Block, Field } from 'payload'

const ITEM_LABEL = '/components/admin/RowLabels#ItemLabel'
const BLOCK_LABEL = '/components/admin/RowLabels#BlockLabel'

// clientProps must be serializable: a label function falls back to the field's name.
const serializable = (label: unknown, fallback: string) =>
  typeof label === 'string' || (typeof label === 'object' && label !== null) ? label : fallback

/**
 * Gives every array in `fields` (also inside groups, rows, collapsibles and tabs) a row header with
 * the row's name or first words (RowLabels.tsx). Arrays with a RowLabel of their own keep it;
 * blocks get theirs from withBlockLabel.
 */
export function withRowLabels(fields: Field[]): Field[] {
  return fields.map((f): Field => {
    if (f.type === 'array') {
      const singular = serializable(f.labels?.singular ?? f.label, f.name)
      const RowLabel = f.admin?.components?.RowLabel ?? { path: ITEM_LABEL, clientProps: { singular } }
      return { ...f, fields: withRowLabels(f.fields), admin: { ...f.admin, components: { ...f.admin?.components, RowLabel } } }
    }
    if (f.type === 'group' || f.type === 'row' || f.type === 'collapsible') return { ...f, fields: withRowLabels(f.fields) } as Field
    if (f.type === 'tabs') return { ...f, tabs: f.tabs.map((tab) => ({ ...tab, fields: withRowLabels(tab.fields) })) }
    return f
  })
}

/**
 * A section header with number, type and the section's first words, and named rows inside it. A
 * block whose label is a function (a plugin's, translated by Payload) gets the label from the field.
 */
export function withBlockLabel(block: Block): Block {
  const own = block.labels?.singular
  const blockLabel = typeof own === 'function' ? undefined : serializable(own, block.slug)
  const Label = block.admin?.components?.Label ?? { path: BLOCK_LABEL, clientProps: { blockLabel } }
  return { ...block, fields: withRowLabels(block.fields), admin: { ...block.admin, components: { ...block.admin?.components, Label } } }
}
