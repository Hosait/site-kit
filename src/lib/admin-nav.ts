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
