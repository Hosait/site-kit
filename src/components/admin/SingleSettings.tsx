import { redirect } from 'next/navigation'
import type { Payload, TypedUser } from 'payload'

/**
 * Above the «Nettstedsinnstillinger» list: with exactly one settings document in reach (one site),
 * go straight to it, so the settings are one screen and not a list with one row named `main`.
 */
export async function SingleSettings({ payload, user }: { payload: Payload; user?: TypedUser | null }) {
  if (!user) return null
  const { docs, totalDocs } = await payload.find({ collection: 'site-settings', depth: 0, limit: 1, draft: true, select: { site: true }, overrideAccess: false, user })
  if (totalDocs === 1) redirect(`${payload.config.routes.admin}/collections/site-settings/${docs[0].id}`)
  return null
}
