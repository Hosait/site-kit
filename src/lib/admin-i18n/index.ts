/**
 * The admin in Norwegian (nb) and English (en). Kit config and admin components are written in
 * Norwegian; en.json holds the English text for each Norwegian string.
 * - Config: `adminLanguages` (a Payload plugin, run after the others) turns every label,
 *   description, placeholder, option label and nav group into a Payload label object { nb, en },
 *   and makes the messages of validate functions and hooks follow the request's language.
 * - Components: `useAdminText()` (./client) or `tr(text, i18n.language)` on the server; `{name}`
 *   in a text is filled from vars.
 * - Messages that server code sends on (endpoint replies, AI edit results): `msg(text, vars)`;
 *   `tr` and `t` translate them where they reach the editor, filled-in values included.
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

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
let patterns: { nb: string; re: RegExp }[] | undefined

/** English for a message filled in from a text with `{name}` holes; each filled-in value is translated too. */
function fromPattern(text: string): string | undefined {
  patterns ??= Object.keys(EN)
    .filter((nb) => /\{\w+\}/.test(nb) && /\p{L}/u.test(nb.replace(/\{\w+\}/g, '')))
    .sort((a, b) => b.length - a.length)
    .flatMap((nb) => {
      const source = nb.split(/(\{\w+\})/).map((part) => (/^\{\w+\}$/.test(part) ? `(?<${part.slice(1, -1)}>[\\s\\S]+?)` : escape(part)))
      try {
        return [{ nb, re: new RegExp(`^${source.join('')}$`) }]
      } catch {
        return [] // the same {name} twice
      }
    })
  for (const { nb, re } of patterns) {
    const groups = re.exec(text)?.groups
    if (groups) return fill(EN[nb], Object.fromEntries(Object.entries(groups).map(([k, v]) => [k, EN[v] ?? v])))
  }
  return undefined
}

/** The text in the admin's language; the Norwegian text when there is no English. */
export function tr(nb: string, language: string | undefined, vars?: Vars): string {
  if (language !== 'en') return fill(nb, vars)
  const en = EN[nb]
  return en !== undefined ? fill(en, vars) : vars ? fill(nb, vars) : (fromPattern(nb) ?? nb)
}

/** Norwegian, for code that runs outside the admin (scripts, tests). */
export const norwegian: Translate = (nb, vars) => fill(nb, vars)

/**
 * A message for the editor (a validation message, an error, an endpoint reply), filled in Norwegian.
 * Where it reaches the editor it is translated: by `adminLanguages` for validate functions and hooks,
 * by `tr`/`t` elsewhere. The admin-language test checks that each one has English.
 */
export const msg: Translate = norwegian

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

type Each = (item: Obj) => Obj

function mapFields(fields: unknown, fn: Fn, each?: Each): unknown {
  return Array.isArray(fields) ? fields.map((f) => (isObj(f) ? mapField(f, fn, each) : f)) : fields
}

function mapField(field: Obj, fn: Fn, each?: Each): Obj {
  const out = mapAdmin(mapKeys(field, ['label', 'description'], fn), fn)
  if (isObj(field.labels)) out.labels = mapKeys(field.labels, ['singular', 'plural'], fn)
  if (Array.isArray(field.options)) {
    out.options = field.options.map((o) => (isObj(o) ? mapKeys(o, ['label'], fn) : o))
  }
  if (Array.isArray(field.fields)) out.fields = mapFields(field.fields, fn, each)
  if (Array.isArray(field.tabs)) out.tabs = mapFields(field.tabs, fn, each)
  if (Array.isArray(field.blocks)) out.blocks = mapFields(field.blocks, fn, each)
  return each ? each(out) : out
}

/**
 * Calls fn on every editor-facing string of the config's collections, globals and blocks, and puts
 * back what it returns; `each`, if given, gets every collection, global, block and field after that.
 */
export function mapLabels<T extends Pick<Config, 'collections' | 'globals' | 'blocks'>>(config: T, fn: Fn, each?: Each): T {
  const all = (list: unknown) => mapFields(list, fn, each)
  return { ...config, collections: all(config.collections), globals: all(config.globals), blocks: all(config.blocks) } as T
}

const languageOf = (args: unknown): string | undefined => {
  const req = isObj(args) ? args.req : undefined
  return isObj(req) && isObj(req.i18n) && typeof req.i18n.language === 'string' ? req.i18n.language : undefined
}

type AnyFn = (...args: never[]) => unknown

/** A validate function whose messages follow the request's language. */
function validateInLanguage(validate: AnyFn): AnyFn {
  return ((value: unknown, options: unknown) => {
    const say = (r: unknown) => (typeof r === 'string' ? tr(r, languageOf(options)) : r)
    const r = (validate as (v: unknown, o: unknown) => unknown)(value, options)
    return r instanceof Promise ? r.then(say) : say(r)
  }) as AnyFn
}

/** A hook whose error message follows the request's language. */
function hookInLanguage(hook: unknown): unknown {
  if (typeof hook !== 'function') return hook
  return (args: unknown) => {
    const fail = (e: unknown): never => {
      if (e instanceof Error) e.message = tr(e.message, languageOf(args))
      throw e
    }
    try {
      const r = (hook as (a: unknown) => unknown)(args)
      return r instanceof Promise ? r.catch(fail) : r
    } catch (e) {
      return fail(e)
    }
  }
}

/** Validate functions and hooks of a collection, global, block or field, with messages in the request's language. */
const messagesInLanguage: Each = (item) => {
  const out = { ...item }
  if (typeof item.validate === 'function') out.validate = validateInLanguage(item.validate as AnyFn)
  if (isObj(item.hooks)) {
    out.hooks = Object.fromEntries(Object.entries(item.hooks).map(([k, list]) => [k, Array.isArray(list) ? list.map(hookInLanguage) : list]))
  }
  return out
}

/**
 * A label as a function of the request's language. Payload resolves collection and global labels
 * this way before they reach the browser, where some places print them as they are (the drawer
 * button's «Add new …» label).
 */
const asFunction = (label: unknown) =>
  isObj(label) && typeof label.nb === 'string' && typeof label.en === 'string'
    ? ({ i18n }: { i18n: { language: string } }) => (i18n.language === 'en' ? (label.en as string) : (label.nb as string))
    : label

/**
 * Every label in the config in Norwegian and English, and validation and hook messages in the
 * request's language. Last in the plugin list, so labels the kit sets in plugin overrides get English
 * too; a plugin's own labels are not in en.json and stay as they are.
 */
export const adminLanguages: Plugin = (config) => {
  const out = mapLabels(config, nbEn, messagesInLanguage)
  return {
    ...out,
    collections: out.collections?.map((c) => (c.labels ? { ...c, labels: { singular: asFunction(c.labels.singular), plural: asFunction(c.labels.plural) } } : c)),
    globals: out.globals?.map((g) => ({ ...g, label: asFunction(g.label) })),
  } as typeof config
}
