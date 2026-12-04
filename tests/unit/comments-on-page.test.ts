import assert from 'node:assert/strict'
import { test } from 'node:test'

import { pinsFor, threadsOf, type PageComment } from '../../src/lib/visual-editor/comments'

const layout = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
const c = (id: number, more: Partial<PageComment> = {}): PageComment => ({ id, text: `#${id}`, createdAt: `2026-12-04T08:0${id}:00Z`, ...more })

test('pins count open threads per section, by its place on the page', () => {
  const comments = [
    c(1, { blockId: 'b' }),
    c(2, { blockId: 'b' }),
    c(3, { blockId: 'b', parent: 1 }), // a reply is part of its thread
    c(4, { blockId: 'c', resolved: true }), // resolved threads have no pin
    c(5), // the whole page: no section to pin it on
    c(6, { blockId: 'gone' }), // a section that was removed
  ]
  assert.deepEqual(pinsFor(comments, layout), { 1: 2 })
})

test('threads: open first, in page order, replies under them oldest first', () => {
  const comments = [
    c(5, { blockId: 'c' }),
    c(4, { blockId: 'gone' }),
    c(3, { blockId: 'a' }),
    c(6, { parent: { id: 3 } }),
    c(2),
    c(1, { blockId: 'b', resolved: true }),
    c(7, { parent: 3 }),
  ]
  const { open, resolved } = threadsOf(comments, layout)
  assert.deepEqual(open.map((th) => th.comment.id), [2, 3, 5, 4])
  assert.deepEqual(open[1].replies.map((r) => r.id), [6, 7])
  assert.deepEqual(resolved.map((th) => th.comment.id), [1])
})
