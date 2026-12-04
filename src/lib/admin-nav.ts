import type { Config } from 'payload'

import { rolesThatEdit, rolesThatPublish } from '@/lib/editorial/roles'

/**
 * The admin sidebar, grouped by task: what editors write first, then how the site looks, forms, and
 * settings last. Each role sees only what it can use (hiddenUnless); access rules stay as they are.
 */
export const NAV_GROUPS = ['Innhold', 'Utforming', 'Skjemaer', 'Innstillinger'] as const
export type NavGroup = (typeof NAV_GROUPS)[number]

type Who = { user: unknown }
const roleOf = ({ user }: Who) => (user as { role?: string } | null)?.role

/** For `admin.hidden`: hides a collection or global from the sidebar and admin routes of other roles. */
export const hiddenUnless = {
  /** Every role, reviewers too: what they are asked to approve (the menu, shared sections). */
  member: (who: Who) => !roleOf(who),
  editor: (who: Who) => !rolesThatEdit(roleOf(who)),
  publisher: (who: Who) => !rolesThatPublish(roleOf(who)),
  admin: (who: Who) => roleOf(who) !== 'admin',
}

const rank = (group: unknown) => {
  const i = NAV_GROUPS.indexOf(group as NavGroup)
  return i === -1 ? NAV_GROUPS.length : i
}

/** Sorts entities by their sidebar group (stable), so the groups show in NAV_GROUPS order. */
export function inNavOrder<T extends { admin?: { group?: unknown } }>(entities: T[]): T[] {
  return entities.map((e, i) => ({ e, i })).sort((a, b) => rank(a.e.admin?.group) - rank(b.e.admin?.group) || a.i - b.i).map(({ e }) => e)
}

/** Plugin: puts the collections, plugin ones included, in sidebar order. Runs before adminLanguages. */
export const navOrder = (config: Config): Config => ({ ...config, collections: inNavOrder(config.collections ?? []) })

/** «Enkel» in the top bar (Users.simpleMode): the user asked for fewer choices in the admin. */
export const inSimpleMode = ({ user }: Who) => Boolean((user as { simpleMode?: unknown } | null)?.simpleMode)

/** For `admin.condition`: a field only shown in «Avansert». */
export const advancedField = (_data: unknown, _sibling: unknown, { user }: Who) => !inSimpleMode({ user })

/**
 * System entries an everyday editor does not need: templates, saved sections, font files, AI keys and
 * requests, the change log, redirects and the move checklist. «Enkel» hides them from the sidebar.
 */
export const ADVANCED_ONLY = [
  'pageTemplates',
  'sectionPresets',
  'site-fonts',
  'ai-keys',
  'ai-requests',
  'content-audit-log',
  'redirects',
  'move-checklist',
] as const

/** Whether «Enkel» hides this collection or global from the user, so links to it would lead back to the dashboard. */
export const hiddenInSimpleMode = (who: Who, slug: string) => inSimpleMode(who) && (ADVANCED_ONLY as readonly string[]).includes(slug)

type Hidden = boolean | ((who: Who) => boolean) | undefined
const orSimple = (hidden: Hidden) => (who: Who) => (typeof hidden === 'function' ? hidden(who) : Boolean(hidden)) || inSimpleMode(who)
const simpler = <T extends { slug: string; admin?: { hidden?: unknown } }>(entity: T): T =>
  (ADVANCED_ONLY as readonly string[]).includes(entity.slug)
    ? { ...entity, admin: { ...entity.admin, hidden: orSimple(entity.admin?.hidden as Hidden) } }
    : entity

/** Plugin: «Enkel» hides ADVANCED_ONLY from the sidebar, plugin collections included; each role's rules stay. */
export const simpleNav = (config: Config): Config => ({
  ...config,
  collections: (config.collections ?? []).map(simpler),
  globals: (config.globals ?? []).map(simpler),
})
