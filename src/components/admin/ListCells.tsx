'use client'

import type { DefaultCellComponentProps } from 'payload'

import { useAdminText } from '@/lib/admin-i18n/client'
import { isWorkflowState, WORKFLOW_LABELS } from '@/lib/editorial/workflow'

/** A page's address as visitors see it: «/» for the front page instead of «<No Address>». */
export function AddressCell({ cellData }: DefaultCellComponentProps) {
  return <span>/{typeof cellData === 'string' ? cellData : ''}</span>
}

/**
 * The approval column says something only while a text is in the approval flow; «Ikke sendt» on
 * every row read as if published pages were drafts.
 */
export function WorkflowCell({ cellData }: DefaultCellComponentProps) {
  const { t } = useAdminText()
  return isWorkflowState(cellData) && cellData !== 'draft' ? <span>{t(WORKFLOW_LABELS[cellData])}</span> : null
}
