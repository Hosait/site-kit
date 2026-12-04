import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { PayloadRequest } from 'payload'

import { callTool, imageName, TOOLS, type ToolContext } from '../../src/collections/mcp/tools'
import { bearerKey, hashKey, keyProblem, newKey } from '../../src/lib/mcp/keys'
import { KEY_DAYS, makeLimiter } from '../../src/lib/mcp/limits'
import { cleanMarkdown, safeLinks } from '../../src/lib/mcp/markdown'
import { handleMessage, PROTOCOL_VERSIONS, toolResult, type McpServer } from '../../src/lib/mcp/protocol'
import { checkSiteConfig } from '../../src/lib/site-config'
import { MCP_ENABLED } from '../../src/lib/sites'
import { STRING_LOCALES } from '../../src/lib/string-locales'
import { richText } from '../../src/lib/visual-editor/presets'
import { siteConfig } from '../../site/config'

// The site MCP (/api/mcp): an editor's own AI tool with a personal key. Fake Payload here: no
// database, no network and no model.

test('the site MCP is off unless site/config.ts turns it on', () => {
  assert.equal(MCP_ENABLED, false)
  assert.deepEqual(checkSiteConfig({ ...siteConfig, mcp: { enabled: true } }, STRING_LOCALES), [])
  assert.deepEqual(checkSiteConfig({ ...siteConfig, mcp: { enabled: 'yes' as never } }, STRING_LOCALES), ['mcp.enabled must be true or false'])
})

test('a key is shown once, stored as a hash, and works for 90 days unless revoked', () => {
  const now = new Date('2026-12-04T10:00:00Z')
  const k = newKey(now)
  assert.match(k.key, /^hsk_[A-Za-z0-9_-]{43}$/)
  assert.equal(k.prefix, k.key.slice(0, 12))
  assert.equal(k.hash, hashKey(k.key))
  assert.notEqual(k.hash, hashKey(newKey(now).key))
  assert.equal(new Date(k.expiresAt).getTime() - now.getTime(), KEY_DAYS * 86_400_000)
  assert.equal(bearerKey(`Bearer ${k.key}`), k.key)
  assert.equal(bearerKey(`JWT ${k.key}`), null)
  assert.equal(bearerKey('Bearer hsk_short'), null)
  assert.equal(keyProblem({ expiresAt: k.expiresAt }, now), null)
  assert.match(keyProblem({ expiresAt: k.expiresAt, revoked: true }, now)!, /revoked/)
  assert.match(keyProblem({ expiresAt: '2026-12-01T00:00:00Z' }, now)!, /expired/)
  assert.match(keyProblem(null, now)!, /Unknown/)
})

test('calls per key are limited per minute and per day', () => {
  const limit = makeLimiter(2, 3)
  const t = Date.parse('2026-12-04T10:00:00Z')
  assert.equal(limit('1', t), null)
  assert.equal(limit('1', t + 1), null)
  assert.match(limit('1', t + 2)!, /minute/)
  assert.equal(limit('2', t + 2), null, 'another key has its own count')
  assert.equal(limit('1', t + 61_000), null)
  assert.match(limit('1', t + 122_000)!, /day/)
  assert.equal(limit('1', Date.parse('2026-12-05T00:00:01Z')), null)
})

const server = (call: McpServer['call'] = async () => toolResult({ ok: true })): McpServer => ({ name: 'site-kit', title: 'Test', version: '1', instructions: 'Rules.', tools: TOOLS, call })

test('the protocol: initialize, tools, notifications, and errors the AI tool can read', async () => {
  const init = (await handleMessage({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } }, server())) as { result: Record<string, unknown> }
  assert.equal(init.result.protocolVersion, '2025-06-18')
  assert.equal(init.result.instructions, 'Rules.')
  assert.deepEqual(init.result.capabilities, { tools: { listChanged: false } })
  const newer = (await handleMessage({ jsonrpc: '2.0', id: 2, method: 'initialize', params: { protocolVersion: '2099-01-01' } }, server())) as { result: { protocolVersion: string } }
  assert.equal(newer.result.protocolVersion, PROTOCOL_VERSIONS[0])
  assert.equal(await handleMessage({ jsonrpc: '2.0', method: 'notifications/initialized' }, server()), null)
  const list = (await handleMessage({ jsonrpc: '2.0', id: 3, method: 'tools/list' }, server())) as { result: { tools: { name: string }[] } }
  assert.ok(list.result.tools.some((t) => t.name === 'edit_page'))
  const unknown = (await handleMessage({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'publish_page' } }, server())) as { error: { code: number } }
  assert.equal(unknown.error.code, -32602)
  const thrown = (await handleMessage({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'list_pages', arguments: {} } }, server(async () => { throw new Error('boom') }))) as { result: { isError: boolean } }
  assert.equal(thrown.result.isError, true)
  assert.equal(((await handleMessage([{ jsonrpc: '2.0', id: 6, method: 'ping' }], server())) as { error: { code: number } }).error.code, -32600)
  assert.equal(((await handleMessage({ jsonrpc: '2.0', id: 7, method: 'resources/list' }, server())) as { error: { code: number } }).error.code, -32601)
})

test('no tool publishes or deletes, and every write tool says it is not destructive', () => {
  const names = TOOLS.map((t) => t.name)
  assert.ok(!names.some((n) => /publish|delete|remove/.test(n)))
  for (const t of TOOLS) assert.equal(t.annotations?.destructiveHint ?? false, false, t.name)
})

test('article Markdown loses raw HTML, gets the editor\'s heading levels, and keeps only safe links', () => {
  const md = cleanMarkdown('# Tittel\n\n<script>alert(1)</script>Tekst <b>fet</b> <!-- skjult -->\n\n##### Liten\n\n1 < 2 og 3 > 2')
  assert.equal(md, '## Tittel\n\nalert(1)Tekst fet \n\n#### Liten\n\n1 < 2 og 3 > 2')
  const link = (url: string) => ({ type: 'link', fields: { url }, children: [{ type: 'text', text: url }] })
  const tree = { root: { children: [{ type: 'paragraph', children: [link('javascript:alert(1)'), link('https://abler.no'), link('mailto:a@b.no'), link('/om-oss'), link('//evil.example')] }] } }
  safeLinks(tree as never)
  const kids = tree.root.children[0].children as { type: string }[]
  assert.deepEqual(kids.map((k) => k.type), ['text', 'link', 'link', 'link', 'text'])
})

test('an uploaded picture is named after what it is', () => {
  assert.equal(imageName('bilde', 'image/jpeg'), 'bilde.jpg')
  assert.equal(imageName('foto.png', 'image/webp'), 'foto.webp')
  assert.equal(imageName('../../etc/passwd', 'image/png'), '..-..-etc-passwd.png')
})

// A small Payload: one page, one article, and a record of what was written.
function fakeContext(role = 'editor') {
  const writes: { op: string; collection: string; data?: Record<string, unknown>; draft?: boolean; overrideAccess?: boolean }[] = []
  const page = {
    id: 7, title: 'Om oss', path: '/om-oss', site: 'main', _status: 'published', workflow: null,
    layout: [
      { id: 'a', blockType: 'stats', heading: 'Nøkkeltall', items: [{ id: 'r1', value: '16,8 mill.', label: 'Kunder' }], look: 'auto' },
      { id: 'c', blockType: 'content', richText: richText('Første avsnitt.') },
    ],
  }
  const article = { id: 3, title: 'Nyhet', site: 'main', kind: 'news', slug: 'nyhet', _status: 'draft', content: { root: { children: [] } } }
  const payload = {
    findByID: async (o: { collection: string; id: number }) => {
      if (o.collection === 'pages' && o.id === 7) return structuredClone(page)
      if (o.collection === 'articles' && o.id === 3) return structuredClone(article)
      throw new Error('Not Found')
    },
    find: async (o: { collection: string }) => ({ docs: o.collection === 'pages' ? [page] : o.collection === 'articles' ? [article] : [], hasNextPage: false }),
    findGlobal: async () => ({}),
    update: async (o: { collection: string; data: Record<string, unknown>; draft?: boolean; overrideAccess?: boolean }) => {
      writes.push({ op: 'update', ...o })
      return { id: 1, ...o.data }
    },
    create: async (o: { collection: string; data: Record<string, unknown>; draft?: boolean; overrideAccess?: boolean }) => {
      writes.push({ op: 'create', ...o })
      return { id: 99, path: '/ny', layout: [], url: '/media/x.jpg', filename: 'x.jpg', ...o.data }
    },
    count: async () => ({ totalDocs: 0 }),
  }
  const ctx: ToolContext = {
    req: { payload, context: { via: 'mcp', aiKey: 'hsk_abcdefgh' } } as unknown as PayloadRequest,
    user: { id: 1, email: 'redaktor@example.no', role } as never,
    serverUrl: 'https://example.hosait.com',
    markdown: { toLexical: async (md) => ({ root: { children: [{ type: 'paragraph', children: [{ type: 'link', fields: { url: 'javascript:x' }, children: [{ type: 'text', text: md }] }] }] } }), toMarkdown: async () => 'Brødtekst' },
    fetchImage: async () => ({ data: Buffer.from([0xff, 0xd8, 0xff, 0x00]), mimetype: 'image/jpeg', name: 'foto' }),
  }
  return { ctx, writes }
}
const body = (r: { content: { text: string }[] }) => JSON.parse(r.content[0].text)

test('get_page shows the numbered sections, as the admin\'s own AI sees them', async () => {
  const { ctx } = fakeContext()
  const r = await callTool(ctx, 'get_page', { id: 7 })
  assert.equal(r.isError, undefined)
  const p = body(r)
  assert.equal(p.sections[0].section, 1)
  assert.equal(p.sections[0].text.heading, 'Nøkkeltall')
  assert.equal(p.adminUrl, 'https://example.hosait.com/admin/collections/pages/7')
  assert.match((await callTool(ctx, 'get_page', { id: 8 })).content[0].text, /No such page/)
})

test('edit_page saves a draft with the user\'s access and never touches the status', async () => {
  const { ctx, writes } = fakeContext()
  const r = await callTool(ctx, 'edit_page', { id: 7, summary: 'Ny overskrift', ops: [{ op: 'setText', block: 1, path: 'heading', text: 'Tallene våre' }] })
  assert.equal(r.isError, undefined, r.content[0].text)
  assert.equal(writes.length, 1)
  const w = writes[0]
  assert.equal(w.collection, 'pages')
  assert.equal(w.draft, true)
  assert.equal(w.overrideAccess, false)
  assert.ok(!('_status' in (w.data ?? {})))
  assert.equal(((w.data?.layout as { heading: string }[])[0]).heading, 'Tallene våre')
  assert.equal(body(r).changes[0].after, 'Tallene våre')
})

test('edit_page refuses bad ops, and style changes for a role that may not style', async () => {
  const { ctx, writes } = fakeContext()
  const bad = await callTool(ctx, 'edit_page', { id: 7, ops: [{ op: 'setText', block: 9, path: 'heading', text: 'x' }] })
  assert.equal(bad.isError, true)
  assert.match(bad.content[0].text, /Nothing was changed/)
  const style = await callTool(ctx, 'edit_page', { id: 7, ops: [{ op: 'setColor', token: 'brand', value: '#000000' }] })
  assert.equal(style.isError, true)
  assert.match(style.content[0].text, /Nothing was changed/)
  const token = await callTool(ctx, 'edit_page', { id: 7, ops: [{ op: 'setColor', token: 'primary', value: '#000000' }] })
  assert.match(token.content[0].text, /ops\/0 \(setColor\): \/token must be equal to one of the allowed values: ink, brand/)
  const shape = await callTool(ctx, 'edit_page', { id: 7, ops: [{ op: 'publish' }] })
  assert.match(shape.content[0].text, /unknown op "publish"/)
  assert.equal(writes.length, 0)
})

test('articles: Markdown in, links made safe, saved as drafts', async () => {
  const { ctx, writes } = fakeContext()
  const made = await callTool(ctx, 'create_article_draft', { title: 'Ny sak', markdown: 'Hei' })
  assert.equal(made.isError, undefined, made.content[0].text)
  const w = writes[0]
  assert.equal(w.data?._status, 'draft')
  assert.equal(w.draft, true)
  assert.equal(w.overrideAccess, false)
  assert.equal(JSON.stringify(w.data?.content).includes('"link"'), false, 'the javascript: link became text')
  const read = body(await callTool(ctx, 'get_article', { id: 3 }))
  assert.equal(read.markdown, 'Brødtekst')
  const nothing = await callTool(ctx, 'update_article_draft', { id: 3 })
  assert.match(nothing.content[0].text, /Nothing to change/)
  const changed = await callTool(ctx, 'update_article_draft', { id: 3, lead: 'Ingress' })
  assert.deepEqual(body(changed).changed, ['lead'])
})

test('upload_image takes pictures only and needs a description', async () => {
  const { ctx, writes } = fakeContext()
  assert.match((await callTool(ctx, 'upload_image', { url: 'https://example.com/a.jpg' })).content[0].text, /Invalid arguments/)
  assert.match((await callTool(ctx, 'upload_image', { url: 'http://example.com/a.jpg', alt: 'x' })).content[0].text, /Invalid arguments/)
  const ok = await callTool(ctx, 'upload_image', { url: 'https://example.com/foto', alt: 'Et lag i arbeid' })
  assert.equal(ok.isError, undefined, ok.content[0].text)
  assert.equal(body(ok).url, 'https://example.hosait.com/media/x.jpg')
  assert.equal((writes[0] as unknown as { file: { name: string } }).file.name, 'foto.jpg')
  const pdf = { ...ctx, fetchImage: async () => ({ data: Buffer.from('%PDF-'), mimetype: 'application/pdf', name: 'a.pdf' }) }
  assert.match((await callTool(pdf, 'upload_image', { url: 'https://example.com/a.pdf', alt: 'x' })).content[0].text, /Only pictures/)
})
