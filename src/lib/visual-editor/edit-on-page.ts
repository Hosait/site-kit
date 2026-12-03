/**
 * Editing while browsing (src/components/visual-editor/EditOnPage.tsx): the admin leaves a hint
 * cookie for signed-in users, and the live site then shows a pencil on each section. The cookie is
 * only a hint (readable by the page, holding the admin language): who may edit is still decided by
 * the admin, and the overlay asks /api/users/me before it shows anything.
 */
export const EDIT_HINT = 'kit-editor'

export type EditLanguage = 'nb' | 'en'

const AGE = 60 * 60 * 24 * 30

/** The Set-Cookie text for document.cookie: first-party, the whole site, 30 days. */
export function editHintCookie(language: string, secure: boolean): string {
  return `${EDIT_HINT}=${language === 'en' ? 'en' : 'nb'}; Path=/; Max-Age=${AGE}; SameSite=Lax${secure ? '; Secure' : ''}`
}

export function clearEditHintCookie(): string {
  return `${EDIT_HINT}=; Path=/; Max-Age=0; SameSite=Lax`
}

/** The admin language from the hint, or null when there is no hint (every visitor). */
export function readEditHint(cookie: string): EditLanguage | null {
  for (const part of cookie.split(';')) {
    const [name, value] = part.trim().split('=')
    if (name === EDIT_HINT && value) return value === 'en' ? 'en' : 'nb'
  }
  return null
}

/** Where the pencil goes: a page in the visual editor (at a section), an article in its form. */
export function editorHref({ kind, id, locale, section }: { kind: string; id: number; locale: string; section?: number }): string | null {
  if (!Number.isInteger(id)) return null
  const query = `?locale=${encodeURIComponent(locale)}`
  if (kind === 'page') return `/admin/visual/pages/${id}${query}${section === undefined ? '' : `&section=${section}`}`
  if (kind === 'article') return `/admin/collections/articles/${id}${query}`
  return null
}

/** The visual editor's `?section=`: a whole number, else nothing selected. */
export function sectionFromQuery(value: unknown): number | null {
  const first = Array.isArray(value) ? value[0] : value
  return typeof first === 'string' && /^\d+$/.test(first) ? Number(first) : null
}
