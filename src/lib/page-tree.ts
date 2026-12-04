/**
 * The page tree («Sidetre»): pages by `parent`, in the order the site shows them (`order`, then
 * title). Pure: the view draws it, and the move endpoint (src/collections/pageTree.ts) checks and
 * applies a move with planMove and updatesFor.
 */
export type TreePage = {
  id: number
  title: string
  path: string
  parent: number | null
  order: number | null
  isHome: boolean
  /** The newest version's status: «draft» also when a live page has changes not yet published. */
  status: 'draft' | 'published'
  site: string
}
export type TreeNode = TreePage & { children: TreeNode[] }
export type Position = 'before' | 'after' | 'inside'
export type MoveError = 'missing' | 'home' | 'site' | 'cycle'
export type MovePlan = { id: number; parent: number | null; siblings: number[] }

/** Why a move is refused, for the tree and the endpoint alike. */
export const MOVE_ERRORS: Record<MoveError, string> = {
  missing: 'Fant ikke siden.',
  home: 'Forsiden ligger alltid øverst.',
  site: 'Siden kan bare flyttes innenfor sitt eget nettsted.',
  cycle: 'En side kan ikke ligge under seg selv.',
}

/** As the site sorts siblings: the home page first, then `order` (empty last), then title. */
export function bySiteOrder(a: TreePage, b: TreePage): number {
  if (a.isHome !== b.isHome) return a.isHome ? -1 : 1
  if (a.order !== b.order) return a.order === null ? 1 : b.order === null ? -1 : a.order - b.order
  return a.title.localeCompare(b.title, 'nb')
}

/** A parent that is missing or on another site counts as none: the page shows at the top. */
const parentOf = (page: TreePage, byId: Map<number, TreePage>) => {
  const parent = page.parent === null ? undefined : byId.get(page.parent)
  return parent && parent.site === page.site ? parent.id : null
}

export function childrenOf(pages: TreePage[], parent: number | null, site: string): TreePage[] {
  const byId = new Map(pages.map((p) => [p.id, p]))
  return pages.filter((p) => p.site === site && parentOf(p, byId) === parent).sort(bySiteOrder)
}

export function buildTree(pages: TreePage[], site: string): TreeNode[] {
  const grow = (parent: number | null, seen: Set<number>): TreeNode[] =>
    childrenOf(pages, parent, site)
      .filter((p) => !seen.has(p.id))
      .map((p) => ({ ...p, children: grow(p.id, new Set([...seen, p.id])) }))
  return grow(null, new Set())
}

function isInside(pages: TreePage[], id: number, ancestor: number): boolean {
  const byId = new Map(pages.map((p) => [p.id, p]))
  const seen = new Set<number>()
  for (let at = byId.get(id); at && !seen.has(at.id); at = at.parent === null ? undefined : byId.get(at.parent)) {
    if (at.id === ancestor) return true
    seen.add(at.id)
  }
  return false
}

/** Where `id` lands when dropped before, after or inside `target`, with its new siblings in order. */
export function planMove(pages: TreePage[], id: number, target: number, position: Position): MovePlan | MoveError {
  const page = pages.find((p) => p.id === id)
  const at = pages.find((p) => p.id === target)
  if (!page || !at) return 'missing'
  if (page.isHome) return 'home'
  if (page.site !== at.site) return 'site'
  if (isInside(pages, target, id)) return 'cycle'
  // The home page stays first at the top, with nothing under it: a drop on it lands right after it.
  const where: Position = at.isHome ? 'after' : position
  const byId = new Map(pages.map((p) => [p.id, p]))
  const parent = where === 'inside' ? at.id : parentOf(at, byId)
  const siblings = childrenOf(pages, parent, page.site).filter((p) => p.id !== id && !p.isHome).map((p) => p.id)
  const index = where === 'inside' ? siblings.length : siblings.indexOf(at.id) + (where === 'after' ? 1 : 0)
  siblings.splice(Math.max(0, index), 0, id)
  return { id, parent, siblings }
}

/** The saves a move needs: the moved page's new parent, and `order` 10, 20, 30 … where it changed. */
export function updatesFor(pages: TreePage[], plan: MovePlan): { id: number; data: { parent?: number | null; order?: number } }[] {
  const byId = new Map(pages.map((p) => [p.id, p]))
  return plan.siblings.flatMap((id, i) => {
    const page = byId.get(id)
    if (!page) return []
    const data: { parent?: number | null; order?: number } = {}
    if (id === plan.id && parentOf(page, byId) !== plan.parent) data.parent = plan.parent
    if (page.order !== (i + 1) * 10) data.order = (i + 1) * 10
    return Object.keys(data).length ? [{ id, data }] : []
  })
}

/** The pages after a move, for the tree to show it before the server answers. */
export function applyMove(pages: TreePage[], plan: MovePlan): TreePage[] {
  const changes = new Map(updatesFor(pages, plan).map((u) => [u.id, u.data]))
  return pages.map((p) => (changes.has(p.id) ? { ...p, ...changes.get(p.id) } : p))
}

export type HomeError = 'missing' | 'already' | 'children' | 'unpublished'
export type HomeUpdate = { id: number; data: { isHome: boolean; parent?: null; order?: null } }

export const HOME_ERRORS: Record<HomeError, string> = {
  missing: 'Fant ikke siden.',
  already: 'Siden er allerede forsiden.',
  children: 'Flytt sidene under den først: forsiden har ingen sider under seg.',
  unpublished: 'Publiser siden og forsiden først: forsiden byttes på nettstedet med en gang.',
}

/**
 * The saves that make `id` its site's home page. The old home page comes first and becomes an
 * ordinary page at the top (its address is made from its title), so two pages never share the
 * empty address; the new one moves to the top. Both must be published as they are: the swap is
 * live at once, and a swap in a draft would leave the site with two home pages.
 */
export function planHome(pages: TreePage[], id: number): HomeUpdate[] | HomeError {
  const page = pages.find((p) => p.id === id)
  if (!page) return 'missing'
  if (page.isHome) return 'already'
  if (childrenOf(pages, id, page.site).length) return 'children'
  const old = pages.filter((p) => p.site === page.site && p.isHome)
  if ([page, ...old].some((p) => p.status !== 'published')) return 'unpublished'
  return [...old.map((p) => ({ id: p.id, data: { isHome: false } })), { id, data: { isHome: true, parent: null, order: null } }]
}
