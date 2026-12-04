import assert from 'node:assert/strict'
import { test } from 'node:test'

import { applyMove, buildTree, planHome, planMove, updatesFor, type TreeNode, type TreePage } from '../../src/lib/page-tree'

const page = (id: number, title: string, more: Partial<TreePage> = {}): TreePage => ({
  id,
  title,
  path: title.toLowerCase(),
  parent: null,
  order: null,
  isHome: false,
  status: 'published',
  site: 'a',
  ...more,
})

const PAGES: TreePage[] = [
  page(2, 'Om oss'),
  page(3, 'Kontakt'),
  page(4, 'Team', { parent: 2 }),
  page(5, 'Jobb', { parent: 2, order: 10 }),
  page(1, 'Hjem', { isHome: true, path: '' }),
  page(9, 'Annet nettsted', { site: 'b' }),
]

const shape = (nodes: TreeNode[]): unknown => nodes.map((n) => (n.children.length ? [n.id, shape(n.children)] : n.id))

test('the tree nests pages as the site does: home first, then order, then title', () => {
  assert.deepEqual(shape(buildTree(PAGES, 'a')), [1, 3, [2, [5, 4]]])
  assert.deepEqual(shape(buildTree(PAGES, 'b')), [9])
})

test('a parent on another site or missing counts as none', () => {
  assert.deepEqual(shape(buildTree([page(1, 'A', { parent: 9 }), page(9, 'B', { site: 'b' })], 'a')), [1])
})

test('a move lands before, after or inside the target', () => {
  assert.deepEqual(planMove(PAGES, 3, 2, 'after'), { id: 3, parent: null, siblings: [2, 3] })
  assert.deepEqual(planMove(PAGES, 3, 2, 'before'), { id: 3, parent: null, siblings: [3, 2] })
  assert.deepEqual(planMove(PAGES, 3, 2, 'inside'), { id: 3, parent: 2, siblings: [5, 4, 3] })
  assert.deepEqual(planMove(PAGES, 4, 5, 'before'), { id: 4, parent: 2, siblings: [4, 5] })
})

test('the home page stays first and takes nothing under it', () => {
  assert.equal(planMove(PAGES, 1, 3, 'after'), 'home')
  assert.deepEqual(planMove(PAGES, 2, 1, 'inside'), { id: 2, parent: null, siblings: [2, 3] })
  assert.deepEqual(planMove(PAGES, 2, 1, 'before'), { id: 2, parent: null, siblings: [2, 3] })
})

test('a page cannot move under itself or to another site', () => {
  assert.equal(planMove(PAGES, 2, 4, 'inside'), 'cycle')
  assert.equal(planMove(PAGES, 2, 2, 'after'), 'cycle')
  assert.equal(planMove(PAGES, 3, 9, 'after'), 'site')
  assert.equal(planMove(PAGES, 3, 99, 'after'), 'missing')
})

test('a move saves the new parent and only the orders that changed', () => {
  const plan = planMove(PAGES, 3, 2, 'inside')
  assert.ok(typeof plan !== 'string')
  assert.deepEqual(updatesFor(PAGES, plan), [
    { id: 4, data: { order: 20 } },
    { id: 3, data: { parent: 2, order: 30 } },
  ])
  assert.deepEqual(shape(buildTree(applyMove(PAGES, plan), 'a')), [1, [2, [5, 4, 3]]])
})

test('another page becomes the home page: the old one turns ordinary, the new one moves to the top', () => {
  // The old home page is saved first, so two pages never have the empty address at once.
  assert.deepEqual(planHome(PAGES, 3), [
    { id: 1, data: { isHome: false } },
    { id: 3, data: { isHome: true, parent: null, order: null } },
  ])
  // A page with pages under it, the home page itself or a page not found cannot.
  assert.equal(planHome(PAGES, 2), 'children')
  assert.equal(planHome(PAGES, 1), 'already')
  assert.equal(planHome(PAGES, 99), 'missing')
  // Both published as they are: the swap is live at once.
  assert.equal(planHome([...PAGES.filter((p) => p.id !== 3), page(3, 'Kontakt', { status: 'draft' })], 3), 'unpublished')
  assert.equal(planHome(PAGES.map((p) => (p.id === 1 ? { ...p, status: 'draft' as const } : p)), 3), 'unpublished')
  // On another site, only that site's home page changes.
  assert.deepEqual(planHome(PAGES, 9), [{ id: 9, data: { isHome: true, parent: null, order: null } }])
})
