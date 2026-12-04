import type { Endpoint, PayloadRequest } from 'payload'
import { addDataAndFileToRequest } from 'payload'

import { belongsToSite, canEditContent, canReview } from '@/access/siteAccess'
import { emailRequester, emailReviewers } from '@/lib/editorial/notify'
import { isWorkflowAction, stateOf, transition, type ReviewedCollection } from '@/lib/editorial/workflow'
import { SINGLE_SITE } from '@/lib/sites'
import type { User } from '@/payload-types'
import { msg } from '@/lib/admin-i18n'

type Slug = ReviewedCollection

// Errors are msg() texts; EditorialPanel shows them in the editor's language.
const reply = (status: number, body: Record<string, unknown>) => Response.json(body, { status })

/**
 * POST /api/{pages|articles|site-settings|globalSections}/:id/workflow with { action: 'submit' | 'approve' | 'request-changes',
 * message? }. The one way the `workflow` field changes. The rules are in src/lib/editorial/workflow.ts;
 * the save runs with the user's name (audit log, versions) but skips access control, because a
 * reviewer may approve without being allowed to edit the text.
 */
export const workflowEndpoint = (slug: Slug): Endpoint => ({
  path: '/:id/workflow',
  method: 'post',
  handler: async (req: PayloadRequest) => {
    const user = req.user as User | null
    if (!user) return reply(401, { error: msg('Logg inn for å fortsette.') })
    await addDataAndFileToRequest(req)
    const { action, message } = (req.data ?? {}) as { action?: unknown; message?: unknown }
    const out = await runWorkflow(req, user, slug, Number(req.routeParams?.id), action, message)
    return reply(out.status, out.body)
  },
})

/** A workflow step for `user` (also the site MCP's submit_for_approval): the HTTP status and the reply. */
export async function runWorkflow(
  req: PayloadRequest,
  user: User,
  slug: Slug,
  id: number,
  action: unknown,
  message: unknown,
): Promise<{ status: number; body: Record<string, unknown> }> {
  if (!isWorkflowAction(action)) return { status: 400, body: { error: msg('Ukjent handling.') } }
  if (!Number.isInteger(id)) return { status: 400, body: { error: msg('Mangler dokument.') } }

  const doc = await req.payload.findByID({ collection: slug, id, draft: true, depth: 0, overrideAccess: true, req }).catch(() => null)
  if (!doc || !belongsToSite(user, doc.site, SINGLE_SITE)) return { status: 404, body: { error: msg('Fant ikke dokumentet.') } }

  const step = transition(stateOf(doc.workflow), action, { edit: canEditContent(user), review: canReview(user) })
  if (!step.ok) return { status: step.reason === 'not-allowed' ? 403 : 409, body: { error: step.message } }

  const note = typeof message === 'string' ? message.trim().slice(0, 2000) : ''
  const submitter = typeof doc.submittedBy === 'object' ? doc.submittedBy?.id : doc.submittedBy
  await req.payload.update({
    collection: slug,
    id,
    data: { workflow: step.to, ...(action === 'submit' ? { submittedBy: user.id } : {}) },
    draft: true,
    depth: 0,
    overrideAccess: true,
    context: { workflowTransition: true },
    req,
  })
  if (note) {
    await req.payload.create({ collection: 'comments', data: { doc: { relationTo: slug, value: id }, text: note }, overrideAccess: true, req })
  }

  const target = { collection: slug, id, title: doc.title ?? String(id), site: doc.site }
  let notified = 0
  if (action === 'submit') notified = (await emailReviewers(req.payload, target, user)).sent
  else if (await emailRequester(req.payload, target, submitter, action === 'approve', user, note)) notified = 1
  return { status: 200, body: { ok: true, workflow: step.to, notified } }
}
