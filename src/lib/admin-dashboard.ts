import type { Config, WidgetInstance, WidgetWidth } from 'payload'

import { rolesThatEdit, rolesThatPublish, rolesThatReview } from '@/lib/editorial/roles'
import { isProduction } from '@/lib/sites'

type DashboardConfig = NonNullable<NonNullable<Config['admin']>['dashboard']>

const W = '/components/admin/dashboard/Widgets#'

/**
 * The admin's dashboard: Payload's widget dashboard, which each user can rearrange («Rediger» in the
 * top bar), with the kit's work widgets (src/components/admin/dashboard/Widgets.tsx) in front.
 */
export const DASHBOARD_WIDGETS: DashboardConfig['widgets'] = [
  { slug: 'work-actions', Component: `${W}QuickActions`, label: { nb: 'Snarveier', en: 'Shortcuts' }, minWidth: 'medium' },
  { slug: 'work-review', Component: `${W}ReviewWidget`, label: { nb: 'Godkjenning', en: 'Approval' }, minWidth: 'small' },
  { slug: 'work-drafts', Component: `${W}DraftsWidget`, label: { nb: 'Ikke publisert', en: 'Not published' }, minWidth: 'small' },
  { slug: 'work-submissions', Component: `${W}SubmissionsWidget`, label: { nb: 'Nye innsendinger', en: 'New submissions' }, minWidth: 'small' },
  { slug: 'content-health', Component: `${W}HealthWidget`, label: { nb: 'Innholdssjekk', en: 'Content check' }, minWidth: 'small' },
  { slug: 'recent-changes', Component: `${W}ChangesWidget`, label: { nb: 'Siste endringer', en: 'Latest changes' }, minWidth: 'small' },
  { slug: 'move-checklist', Component: `${W}MoveWidget`, label: { nb: 'Flytteliste', en: 'Move checklist' }, minWidth: 'small' },
]

/** Where a role starts; Payload's «collections» tiles stay last. A user's own layout wins over this. */
export function dashboardLayout(role: string | null | undefined): WidgetInstance[] {
  const edit = rolesThatEdit(role)
  const slots: [string, WidgetWidth][] = []
  if (edit) slots.push(['work-actions', 'full'])
  if (edit || rolesThatReview(role)) slots.push(['work-review', 'medium'])
  if (edit) slots.push(['work-drafts', 'medium'], ['content-health', 'medium'], ['work-submissions', 'medium'])
  if (role === 'admin') slots.push(['recent-changes', 'medium'])
  // Until the site is served on its own domain, the move is part of the work.
  if (rolesThatPublish(role) && !isProduction()) slots.push(['move-checklist', 'medium'])
  slots.push(['collections', 'full'])
  return slots.map(([widgetSlug, width]) => ({ widgetSlug, width }) as WidgetInstance)
}

export const dashboard: DashboardConfig = {
  widgets: DASHBOARD_WIDGETS,
  defaultLayout: ({ req }) => dashboardLayout((req.user as { role?: string } | null)?.role),
}
