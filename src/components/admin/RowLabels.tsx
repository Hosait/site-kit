'use client'

import { Pill, useRowLabel } from '@payloadcms/ui'

import { useAdminText } from '@/lib/admin-i18n/client'
import { rowSummary } from '@/lib/row-summary'

const number = (rowNumber: number | undefined) => String((rowNumber ?? 0) + 1).padStart(2, '0')
const summaryStyle = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 } as const

/**
 * The header of a section in the admin: number, type and the section's first words, in place of
 * Payload's editable «Untitled» name. Set on every block by withSection (src/blocks/variants.ts).
 */
export function BlockLabel({ blockLabel, field }: { blockLabel?: unknown; field?: { blocks?: unknown[] } }) {
  const { data, rowNumber } = useRowLabel<{ blockType?: string }>()
  const { label } = useAdminText()
  const summary = rowSummary(data)
  // Payload passes the blocks field; its client config holds a plugin block's translated label.
  const own = (field?.blocks as { slug?: string; labels?: { singular?: unknown } }[] | undefined)?.find((b) => b?.slug === data?.blockType)?.labels?.singular
  return (
    <>
      <span className="blocks-field__block-number">{number(rowNumber)}</span>
      <Pill className="blocks-field__block-pill" pillStyle="white" size="small">
        {label(blockLabel ?? own, data?.blockType ?? '')}
      </Pill>
      {summary && <span style={summaryStyle}>{summary}</span>}
    </>
  )
}

/** The header of an array row: its name or first words, else Payload's «Nav 01». Set by withRowLabels. */
export function ItemLabel({ singular }: { singular?: unknown }) {
  const { data, rowNumber } = useRowLabel()
  const { label } = useAdminText()
  const summary = rowSummary(data)
  return <span style={summaryStyle}>{summary || `${label(singular)} ${number(rowNumber)}`.trim()}</span>
}
