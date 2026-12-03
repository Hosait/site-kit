/**
 * The admin in Norwegian (nb) and English (en). Kit config and admin components are written in
 * Norwegian; en.json holds the English text for each Norwegian string.
 * - Config: `adminLanguages` (a Payload plugin, run after the others) turns every label,
 *   description, placeholder, option label and nav group into a Payload label object { nb, en }.
 * - Components: `useAdminText()` (./client) or `tr(text, i18n.language)` on the server; `{name}`
 *   in a text is filled from vars.
 * Payload picks the language: the user's choice on their account page, else site/config.ts
 * `admin.language` (src/proxy.ts keeps the browser's language out of it).
 */
import type { Config, Plugin } from 'payload'

import en from './en.json'

export type AdminLanguage = 'nb' | 'en'

const EN: Readonly<Record<string, string>> = en

/** The English text for a Norwegian admin string, if there is one. */
export const english = (nb: string): string | undefined => EN[nb]

export type Vars = Record<string, string | number>
/** Admin text: takes the Norwegian text, with `{name}` for each value in vars. */
export type Translate = (nb: string, vars?: Vars) => string

const fill = (text: string, vars?: Vars) => (vars ? text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : text)

/** The text in the admin's language; the Norwegian text when there is no English. */
export function tr(nb: string, language: string | undefined, vars?: Vars): string {
  return fill(language === 'en' ? (EN[nb] ?? nb) : nb, vars)
}

/** Norwegian, for code that runs outside the admin (scripts, tests). */
export const norwegian: Translate = (nb, vars) => fill(nb, vars)

/** A Payload label object for a Norwegian string; the string itself when there is no English. */
export function nbEn(nb: string): string | Record<AdminLanguage, string> {
  const en = EN[nb]
  return en === undefined ? nb : { nb, en }
}

type Obj = Record<string, unknown>
type Fn = (text: string) => unknown
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)

function mapKeys(o: Obj, keys: readonly string[], fn: Fn): Obj {
  const out = { ...o }
  for (const k of keys) if (typeof o[k] === 'string') out[k] = fn(o[k])
  return out
}

function mapAdmin(o: Obj, fn: Fn): Obj {
  return isObj(o.admin) ? { ...o, admin: mapKeys(o.admin, ['description', 'placeholder', 'group'], fn) } : o
}

function mapFields(fields: unknown, fn: Fn): unknown {
  return Array.isArray(fields) ? fields.map((f) => (isObj(f) ? mapField(f, fn) : f)) : fields
}

function mapField(field: Obj, fn: Fn): Obj {
  const out = mapAdmin(mapKeys(field, ['label', 'description'], fn), fn)
  if (isObj(field.labels)) out.labels = mapKeys(field.labels, ['singular', 'plural'], fn)
  if (Array.isArray(field.options)) {
    out.options = field.options.map((o) => (isObj(o) ? mapKeys(o, ['label'], fn) : o))
  }
  if (Array.isArray(field.fields)) out.fields = mapFields(field.fields, fn)
  if (Array.isArray(field.tabs)) out.tabs = mapFields(field.tabs, fn)
  if (Array.isArray(field.blocks)) out.blocks = field.blocks.map((b) => (isObj(b) ? mapField(b, fn) : b))
  return out
}

/** Calls fn on every editor-facing string of the config's collections, globals and blocks, and puts back what it returns. */
export function mapLabels<T extends Pick<Config, 'collections' | 'globals' | 'blocks'>>(config: T, fn: Fn): T {
  const each = (list: unknown) => (Array.isArray(list) ? list.map((c) => (isObj(c) ? mapField(c, fn) : c)) : list)
  return { ...config, collections: each(config.collections), globals: each(config.globals), blocks: each(config.blocks) } as T
}

/** Every label in the config in Norwegian and English. Last in the plugin list, so labels the kit sets in plugin overrides get English too; a plugin's own labels are not in en.json and stay as they are. */
export const adminLanguages: Plugin = (config) => mapLabels(config, nbEn)
