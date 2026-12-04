import { readFile } from 'node:fs/promises'

import { APIError, type CollectionBeforeOperationHook, type CollectionConfig } from 'payload'

import { hiddenUnless } from '@/lib/admin-nav'
import { canChangeAppearance } from '@/collections/Appearance'
import { fontUploadProblems } from '@/lib/site-fonts'
import { SINGLE_SITE } from '@/lib/sites'
import type { User } from '@/payload-types'
import { msg, tr } from '@/lib/admin-i18n'

/**
 * «Skriftfiler»: woff2/woff files for «Utseende for nettstedet». Served from the site itself
 * (/api/site-fonts/file/…), never from another host, and checked like public/brand/fonts/:
 * a real woff2 or woff, at most 1 MB. Only those who may change the look may upload.
 */
const mayChange = ({ req: { user } }: { req: { user: unknown } }) => canChangeAppearance(user as User | null, SINGLE_SITE)

// Before Payload reads the file: it takes a font's type from the browser, which may send
// application/octet-stream. The bytes decide, and then the type is set from them.
const checkFile: CollectionBeforeOperationHook = async ({ args, req }) => {
  const file = req.file as { data?: Buffer; tempFilePath?: string; name?: string; mimetype?: string } | undefined
  if (!file) return args
  const bytes = file.data?.length ? file.data : file.tempFilePath ? await readFile(file.tempFilePath) : Buffer.alloc(0)
  const problems = fontUploadProblems(bytes, file.name ?? '')
  if (problems.length) throw new APIError(problems.map((p) => tr(p, req.i18n?.language)).join(' '), 400, null, true)
  file.mimetype = file.name?.toLowerCase().endsWith('.woff2') ? 'font/woff2' : 'font/woff'
  return args
}

export const SiteFonts: CollectionConfig = {
  slug: 'site-fonts',
  labels: { singular: 'Skriftfil', plural: 'Skriftfiler' },
  access: { read: () => true, create: mayChange, update: mayChange, delete: mayChange },
  admin: {
    group: 'Utforming',
    hidden: hiddenUnless.admin,
    defaultColumns: ['filename', 'name', 'updatedAt'],
    description: 'Skrifter for «Utseende for nettstedet». Last opp woff2 (eller woff), høyst 1 MB per fil, og velg dem under «Skriftfiler» der.',
  },
  hooks: { beforeOperation: [checkFile] },
  fields: [
    { name: 'name', type: 'text', label: 'Navn', admin: { description: 'For eksempel «Untitled Serif, vanlig».' } },
    {
      name: 'licensed',
      type: 'checkbox',
      label: 'Vi har lisens til å bruke skriften på nettsider',
      defaultValue: false,
      validate: (v: unknown) => v === true || msg('Bekreft at dere har lisens til å bruke skriften på nettsider.'),
      admin: { description: 'En skrift kjøpt for trykk eller Office gjelder ofte ikke på nett. Sjekk lisensen (nettlisens, domene).' },
    },
  ],
  upload: {
    staticDir: 'uploads/fonts',
    mimeTypes: ['font/woff2', 'font/woff'],
  },
}
