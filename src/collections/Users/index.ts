import { APIError, type CollectionConfig } from 'payload'

import { hiddenUnless } from '@/lib/admin-nav'
import { adminOnly, isAdmin } from '@/access/siteAccess'
import { authenticated } from '@/access/authenticated'
import { firstUserAllowed } from '@/lib/admin-claim'
import { ADMIN_LANGUAGE, SINGLE_SITE, SITE_OPTIONS } from '@/lib/sites'
import { audit } from '@/lib/analytics/audit'
import type { User } from '@/payload-types'
import { msg } from '@/lib/admin-i18n'

export const Users: CollectionConfig = {
  slug: 'users',
  labels: { singular: 'Bruker', plural: 'Brukere' },
  access: {
    admin: authenticated,
    create: adminOnly,
    delete: adminOnly,
    read: authenticated,
    // Brukere kan endre seg selv; bare admin kan endre andre.
    update: ({ req: { user }, id }) => isAdmin(user as User | null) || user?.id === id,
    // Unlocking an account after failed sign-ins is the admins' (Payload's default is anyone signed in), and never
    // their own: the account page offered «Tving opplåsing» to everyone. The unlock endpoint asks without an id.
    unlock: ({ req: { user }, id }) => isAdmin(user as User | null) && String(id ?? '') !== String(user?.id),
  },
  admin: {
    defaultColumns: ['name', 'email', 'role', 'sites'],
    useAsTitle: 'name',
    group: 'Innstillinger',
    // Others change their own account from the avatar menu.
    hidden: hiddenUnless.admin,
  },
  auth: true,
  fields: [
    { name: 'name', type: 'text', label: 'Navn' },
    {
      name: 'role',
      type: 'select',
      label: 'Rolle',
      required: true,
      defaultValue: 'editor',
      options: [
        { label: 'Administrator', value: 'admin' },
        { label: 'Utgiver (redigerer og publiserer)', value: 'publisher' },
        { label: 'Redaktør (bare utkast)', value: 'editor' },
        { label: 'Godkjenner (leser, kommenterer og godkjenner)', value: 'reviewer' },
      ],
      admin: { description: 'Utgivere publiserer; redaktører lagrer utkast som en utgiver eller godkjenner publiserer; godkjennere godkjenner eller ber om endringer.' },
      access: { update: ({ req: { user } }) => isAdmin(user as User | null) },
      saveToJWT: true,
    },
    {
      name: 'sites',
      type: 'select',
      label: 'Nettsteder',
      hasMany: true,
      options: SITE_OPTIONS,
      admin: { hidden: SINGLE_SITE, condition: (data) => data?.role !== 'admin' },
      access: { update: ({ req: { user } }) => isAdmin(user as User | null) },
      saveToJWT: true,
    },
    {
      name: 'analyticsAccess',
      type: 'checkbox',
      label: 'Tilgang til besøksanalyse',
      defaultValue: false,
      admin: { condition: (data) => data?.role !== 'admin', description: 'Administratorer har alltid tilgang.' },
      access: { update: ({ req: { user } }) => isAdmin(user as User | null) },
      saveToJWT: true,
    },
    {
      name: 'simpleMode',
      type: 'checkbox',
      label: 'Enkel modus',
      defaultValue: false,
      admin: {
        description: 'Færre valg i hele administrasjonen: systemvalg i menyen, avanserte felt i skjemaene og innstillinger i den visuelle editoren. Byttes også øverst («Enkel»).',
      },
    },
  ],
  hooks: {
    // Endringer i tilgang til besøksanalysen logges.
    afterChange: [
      async ({ doc, previousDoc, req, operation }) => {
        if (operation === 'update' && Boolean(doc.analyticsAccess) !== Boolean(previousDoc?.analyticsAccess)) {
          await audit(req.payload, req.user, doc.analyticsAccess ? msg('Ga tilgang til besøksanalyse') : msg('Fjernet tilgang til besøksanalyse'), {
            userId: doc.id,
            email: doc.email,
          })
        }
        return doc
      },
    ],
    // Første bruker som opprettes blir administrator. Over HTTP krever det lenken fra
    // Hosait når ADMIN_CLAIM_SECRET er satt (src/lib/admin-claim.ts); skript på serveren
    // (Local API) spørres ikke.
    beforeChange: [
      async ({ data, operation, req }) => {
        if (operation === 'create') {
          const { totalDocs } = await req.payload.count({ collection: 'users', req })
          if (totalDocs === 0) {
            const allowed = req.payloadAPI === 'local' || firstUserAllowed({
              secret: process.env.ADMIN_CLAIM_SECRET,
              cookieHeader: req.headers?.get('cookie') ?? null,
              nowMs: Date.now(),
            })
            if (!allowed) throw new APIError(ADMIN_LANGUAGE === 'nb'
              ? msg('Den første administratoren opprettes fra lenken på prosjektsiden i Hosait.')
              : 'The first admin user is created from the link on the project page in Hosait.', 403)
            data.role = 'admin'
          }
        }
        return data
      },
    ],
  },
  timestamps: true,
}
