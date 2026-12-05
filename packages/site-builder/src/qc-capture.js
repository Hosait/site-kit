// qc's screenshots: one full page as a visitor sees it, with the pictures that did not arrive, and
// on the new site axe-core's serious and critical WCAG 2.1 AA findings. A capture missing pictures
// that were slow or failed on the way is taken again; one whose pictures the server refused (4xx)
// shows the site as it is.
import axe from 'axe-core'

import { withGuardedPage } from './compare.js'

export const MAX_HEIGHT = 8000
export const A11Y_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']
const SETTLE_MS = 10_000

// Run in the page: hide cookie and consent banners (fixed or sticky, not the header) and the
// configured masks, then report the document height and where each h1–h3 is.
const PREPARE = (masks) => {
  const banner = /cookie|consent|informasjonskapsl|samtykke|gdpr/i
  const known = ['#CybotCookiebotDialog', '#onetrust-consent-sdk', '#usercentrics-root', '.cc-window', '#cookie-law-info-bar', '.cky-consent-container', '#cmplz-cookiebanner-container', '#moove_gdpr_cookie_info_bar']
  for (const el of document.querySelectorAll('body *')) {
    const pos = getComputedStyle(el).position
    if ((pos === 'fixed' || pos === 'sticky') && el.tagName !== 'HEADER' && !el.querySelector('nav')) {
      const text = `${el.id} ${el.getAttribute('class') ?? ''} ${el.getAttribute('aria-label') ?? ''} ${(el.textContent ?? '').slice(0, 400)}`
      if (banner.test(text)) el.style.setProperty('display', 'none', 'important')
    }
  }
  for (const sel of [...known, ...masks]) {
    try { for (const el of document.querySelectorAll(sel)) el.style.setProperty('visibility', 'hidden', 'important') } catch {}
  }
  const height = Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight ?? 0)
  const boxes = [...document.querySelectorAll('h1, h2, h3')]
    .filter((h) => h.getClientRects().length)
    .map((h) => ({ text: (h.textContent ?? '').trim().slice(0, 200), y: h.getBoundingClientRect().top + scrollY }))
    .filter((b) => b.text)
  return { height, boxes }
}

// Run in the page: pictures still unfinished, also those never asked for (no request to wait on).
const UNFINISHED = () => [...document.images].filter((i) => i.currentSrc && !i.currentSrc.startsWith('data:') && !i.complete).map((i) => i.currentSrc)

// Run in the page after axe-core's source: its serious and critical violations of these tags.
const AXE = async (tags) => {
  const r = await window.axe.run(document, { runOnly: { type: 'tag', values: tags }, resultTypes: ['violations'] })
  return r.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length, targets: v.nodes.slice(0, 3).map((n) => n.target.join(' ')) }))
}

/**
 * One full-page screenshot with animations off, lazy images loaded and banners hidden. transient:
 * pictures still loading, lost on the way or refused with a server error (5xx), worth another try;
 * broken: pictures the server answered 4xx for. a11y (when asked): axe-core's findings.
 */
export async function capture(browser, url, viewport, file, { guard, timeoutMs, masks, a11y = false, settleMs = SETTLE_MS }) {
  return withGuardedPage(browser, viewport, { guard, timeoutMs }, async (page) => {
    const pending = new Map()
    const failed = []
    page.on('request', (r) => { if (r.resourceType() === 'image') pending.set(r, r.url()) })
    page.on('requestfinished', async (r) => {
      if (!pending.delete(r)) return
      const res = await r.response().catch(() => null)
      if (res && res.status() >= 400) failed.push({ url: r.url(), status: res.status() })
    })
    // The page itself cancels a picture it no longer wants (another size from srcset): not a fault.
    page.on('requestfailed', (r) => { if (pending.delete(r) && !/ERR_ABORTED/.test(r.failure()?.errorText ?? '')) failed.push({ url: r.url(), error: r.failure()?.errorText ?? 'failed' }) })
    await page.goto(url, { waitUntil: 'load' })
    await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}' })
    // Lazy pictures load now, so the wait below sees every request: a scroll pass can miss one.
    await page.evaluate(() => { for (const img of document.querySelectorAll('img[loading="lazy"]')) img.loading = 'eager' })
    // Scroll through once so pictures a script loads on view load too, then back to the top.
    await page.evaluate(async () => {
      for (let y = 0; y < Math.min(document.documentElement.scrollHeight, 8000); y += innerHeight) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)) }
      scrollTo(0, 0)
    })
    await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {})
    for (const end = Date.now() + settleMs; pending.size && Date.now() < end; ) await new Promise((r) => setTimeout(r, 250))
    await page.evaluate(() => document.fonts?.ready)
    const unfinished = await page.evaluate(UNFINISHED)
    let violations
    if (a11y) {
      await page.evaluate(axe.source)
      violations = await page.evaluate(AXE, A11Y_TAGS)
    }
    const { height, boxes } = await page.evaluate(PREPARE, masks)
    const h = Math.max(1, Math.min(height, MAX_HEIGHT))
    await page.screenshot({ path: file, fullPage: true, animations: 'disabled', clip: { x: 0, y: 0, width: viewport.width, height: h } })
    const refused = (f) => f.status >= 400 && f.status < 500
    const unique = (list) => [...new Set(list)]
    return {
      boxes,
      truncated: height > MAX_HEIGHT,
      transient: unique([...pending.values(), ...unfinished, ...failed.filter((f) => !refused(f) && !/BLOCKED_BY_CLIENT/.test(f.error ?? '')).map((f) => f.url)]),
      broken: unique(failed.filter(refused).map((f) => f.url)),
      ...(a11y ? { a11y: violations ?? [] } : {}),
    }
  })
}

/** capture(), taken again (at most `tries` times in all) while pictures are missing for a while. */
export async function captureSettled(browser, url, viewport, file, opts, tries) {
  let got
  for (let i = 0; i < tries; i++) {
    got = await capture(browser, url, viewport, file, opts)
    if (!got.transient.length) break
  }
  return got
}

/**
 * Site problems from the accessibility findings of every screenshotted page, one per rule: how
 * many pages and elements, and an example. findings: [{ path, a11y: [...] }].
 */
export function a11yProblems(findings) {
  const rules = new Map()
  for (const { path, a11y } of findings) {
    for (const v of a11y ?? []) {
      const r = rules.get(v.id) ?? { ...v, pages: new Set(), nodes: 0, example: `${path}: ${v.targets[0] ?? ''}` }
      r.pages.add(path)
      r.nodes += v.nodes
      if (v.impact === 'critical') r.impact = 'critical'
      rules.set(v.id, r)
    }
  }
  return [...rules.values()]
    .sort((a, b) => (a.impact === b.impact ? b.pages.size - a.pages.size : a.impact === 'critical' ? -1 : 1))
    .map((r) => ({ kind: 'a11y', detail: `${r.id} (${r.impact}): ${r.help} — ${r.pages.size} page${r.pages.size === 1 ? '' : 's'}, ${r.nodes} element${r.nodes === 1 ? '' : 's'}, for example ${r.example}` }))
}
