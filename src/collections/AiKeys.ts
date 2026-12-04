import type { Access, CollectionConfig, Endpoint, PayloadRequest } from 'payload'
import { addDataAndFileToRequest } from 'payload'

import { canEditContent, isAdmin } from '@/access/siteAccess'
import { hiddenUnless } from '@/lib/admin-nav'
import { newKey } from '@/lib/mcp/keys'
import { MAX_ACTIVE_KEYS } from '@/lib/mcp/limits'
import { MCP_ENABLED } from '@/lib/sites'
import type { User } from '@/payload-types'
import { msg } from '@/lib/admin-i18n'

const nobody = () => false
/** Admins see every key; everyone else only their own. */
const ownOrAdmin: Access = ({ req: { user } }) => {
  const u = user as User | null
  if (!u) return false
  return isAdmin(u) ? true : { user: { equals: u.id } }
}
const reply = (status: number, body: Record<string, unknown>) => Response.json(body, { status })

/**
 * POST /api/ai-keys/new with { name }: makes a personal key for the site MCP and returns it once.
 * Only its hash is kept. Only for users who may edit content, at most MAX_ACTIVE_KEYS in use.
 */
const newKeyEndpoint: Endpoint = {
  path: '/new',
  method: 'post',
  handler: async (req: PayloadRequest) => {
    const user = req.user as User | null
    if (!user) return reply(401, { error: msg('Logg inn for å fortsette.') })
    if (!MCP_ENABLED) return reply(404, { error: msg('AI-verktøy er ikke slått på for dette nettstedet.') })
    if (!canEditContent(user)) return reply(403, { error: msg('Rollen din kan ikke endre innhold.') })
    await addDataAndFileToRequest(req)
    const name = String((req.data as { name?: unknown } | undefined)?.name ?? '').trim().slice(0, 80)
    if (!name) return reply(400, { error: msg('Gi nøkkelen et navn, for eksempel verktøyet og maskinen.') })
    const now = new Date()
    const active = await req.payload.count({
      collection: 'ai-keys',
      where: { and: [{ user: { equals: user.id } }, { revoked: { not_equals: true } }, { expiresAt: { greater_than: now.toISOString() } }] },
      overrideAccess: true,
      req,
    })
    if (active.totalDocs >= MAX_ACTIVE_KEYS) return reply(409, { error: msg('Du har {n} nøkler i bruk. Trekk tilbake en før du lager en ny.', { n: MAX_ACTIVE_KEYS }) })
    const k = newKey(now)
    const doc = await req.payload.create({
      collection: 'ai-keys',
      data: { name, user: user.id, prefix: k.prefix, hash: k.hash, expiresAt: k.expiresAt },
      overrideAccess: true,
      req,
    })
    return reply(201, { id: doc.id, key: k.key, prefix: k.prefix, expiresAt: k.expiresAt })
  },
}

/**
 * «Nøkler for AI-verktøy»: personal keys an editor gives their own AI tool (Claude Code, Codex,
 * Cursor …) to work on the site through the site MCP (/api/mcp, src/collections/mcp/). A key acts
 * as its user, with that user's role, and every change it makes is a draft a person publishes.
 * Made only through the panel above the list (POST /api/ai-keys/new); revoked by ticking the box.
 */
export const AiKeys: CollectionConfig = {
  slug: 'ai-keys',
  labels: { singular: 'Nøkkel for AI-verktøy', plural: 'Nøkler for AI-verktøy' },
  access: { read: ownOrAdmin, create: nobody, update: ownOrAdmin, delete: ownOrAdmin },
  admin: {
    group: 'Innstillinger',
    useAsTitle: 'name',
    defaultColumns: ['name', 'prefix', 'user', 'expiresAt', 'lastUsedAt', 'revoked'],
    description: 'Personlige nøkler som lar ditt eget AI-verktøy lese nettstedet og lagre utkast. Alt det endrer, må en person godkjenne og publisere.',
    hidden: hiddenUnless.editor,
    components: { beforeListTable: ['/components/admin/AiKeyPanel#AiKeyPanel'] },
  },
  defaultSort: '-createdAt',
  endpoints: [newKeyEndpoint],
  fields: [
    { name: 'name', type: 'text', label: 'Navn', required: true },
    { name: 'user', type: 'relationship', relationTo: 'users', label: 'Bruker', index: true, access: { update: nobody } },
    { name: 'prefix', type: 'text', label: 'Begynner med', access: { update: nobody } },
    { name: 'hash', type: 'text', unique: true, index: true, admin: { hidden: true }, access: { read: nobody, update: nobody } },
    { name: 'expiresAt', type: 'date', label: 'Utløper', required: true, access: { update: nobody } },
    { name: 'lastUsedAt', type: 'date', label: 'Sist brukt', access: { update: nobody } },
    { name: 'revoked', type: 'checkbox', label: 'Trukket tilbake', defaultValue: false, admin: { description: 'Nøkkelen virker ikke lenger. Det kan ikke angres.' } },
  ],
  hooks: {
    // A revoked key stays revoked.
    beforeChange: [({ data, originalDoc }) => (originalDoc?.revoked ? { ...data, revoked: true } : data)],
  },
}
