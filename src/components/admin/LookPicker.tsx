'use client'

import type { SelectFieldClientProps } from 'payload'
import { useField } from '@payloadcms/ui'
import { useState } from 'react'

import { thumbSrc } from '@/lib/visual-editor/gallery'

type Props = SelectFieldClientProps & { block: string }

const text = (v: unknown, fallback: string) => (typeof v === 'string' ? v : fallback)

/**
 * «Utseende» as pictures, one per look, photographed in the site's own theme (pnpm kit:editor-thumbnails),
 * instead of a dropdown. It saves the same value as the select it replaces.
 */
export function LookPicker({ field, path, readOnly, block }: Props) {
  const { value, setValue } = useField<string>({ path })
  // The field's default is «Nettstedets standard» (src/blocks/variants.ts lookField).
  const current = value ?? 'auto'
  const options = field.options.map((o) => (typeof o === 'string' ? { label: o, value: o } : o))
  const description = field.admin?.description

  return (
    <fieldset className="field-type" style={{ border: 0, padding: 0, margin: '0 0 var(--base)', minWidth: 0 }}>
      <legend className="field-label" style={{ padding: 0, marginBottom: 'calc(var(--base) / 2)' }}>
        {text(field.label, 'Utseende')}
      </legend>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(11rem, 1fr))', gap: 'calc(var(--base) / 2)' }}>
        {options.map((o) => {
          const checked = current === o.value
          return (
            <label
              key={o.value}
              style={{
                display: 'grid',
                gap: '0.375rem',
                padding: '0.375rem',
                minHeight: 44,
                borderRadius: 6,
                border: `2px solid ${checked ? 'var(--theme-success-500)' : 'var(--theme-elevation-150)'}`,
                cursor: readOnly ? 'default' : 'pointer',
              }}
            >
              <Picture src={thumbSrc(block, 'look', o.value)} />
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <input type="radio" name={path} value={o.value} checked={checked} disabled={readOnly} onChange={() => setValue(o.value)} />
                {text(o.label, o.value)}
              </span>
            </label>
          )
        })}
      </div>
      {typeof description === 'string' && (
        <div className="field-description" style={{ marginTop: 'calc(var(--base) / 2)' }}>
          {description}
        </div>
      )}
    </fieldset>
  )
}

/** A look without a picture yet (a new site, or a block of the site's own) shows the name alone. */
function Picture({ src }: { src: string }) {
  const [ok, setOk] = useState(true)
  if (!ok) return null
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" loading="lazy" onError={() => setOk(false)} style={{ width: '100%', aspectRatio: '8 / 5', objectFit: 'cover', objectPosition: 'top', borderRadius: 4, background: 'var(--theme-elevation-100)' }} />
}
