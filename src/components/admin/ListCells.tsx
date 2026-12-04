'use client'

import { DefaultCell, useConfig } from '@payloadcms/ui'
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

const PUBLISH_LABELS = { draft: 'Utkast', published: 'Publisert', changed: 'Publisert med endringer' } as const
const FLOW_LABELS: Partial<Record<string, string>> = { 'in-review': 'til godkjenning', approved: 'godkjent', 'changes-requested': 'endringer ønskes' }

/**
 * One status per row instead of «Status» and «Godkjenning» side by side: published or not, published
 * with changes that are not live yet (Payload's `_displayStatus` «changed»), and where the text is in
 * the approval flow («Publisert med endringer · til godkjenning»).
 */
export function StatusCell({ cellData, rowData }: DefaultCellComponentProps) {
  const { t } = useAdminText()
  const shown = (rowData as { _displayStatus?: unknown } | undefined)?._displayStatus ?? cellData
  const publish: keyof typeof PUBLISH_LABELS = shown === 'changed' ? 'changed' : shown === 'published' ? 'published' : 'draft'
  const flow = isWorkflowState(rowData?.workflow) ? FLOW_LABELS[rowData.workflow] : undefined
  return (
    <span>
      {t(PUBLISH_LABELS[publish])}
      {flow && ` · ${t(flow)}`}
    </span>
  )
}

/**
 * A page's title in the list links to the visual editor, where pages are edited; «Alle felt» there
 * opens the form. Pickers (onClick) and the trash keep Payload's own behaviour.
 */
export function PageTitleCell(props: DefaultCellComponentProps) {
  const { config } = useConfig()
  const visual = props.link && !props.onClick && props.viewType !== 'trash' && props.rowData?.id != null
  return <DefaultCell {...props} linkURL={visual ? `${config.routes.admin}/visual/pages/${props.rowData.id}` : props.linkURL} />
}
