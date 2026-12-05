import { postgresAdapter } from '@payloadcms/db-postgres'
import { nb } from '@payloadcms/translations/languages/nb'
import { en } from '@payloadcms/translations/languages/en'
import path from 'path'
import { buildConfig, type Config } from 'payload'
import sharp from 'sharp'
import { fileURLToPath } from 'url'

import { nodemailerAdapter } from '@payloadcms/email-nodemailer'

import { Articles } from './collections/Articles'
import { Comments } from './collections/Comments'
import { Releases } from './collections/Releases'
import { AiKeys } from './collections/AiKeys'
import { AiRequests } from './collections/AiRequests'
import { KitReports } from './collections/KitReports'
import { mcpEndpoints } from './collections/mcp/endpoint'
import { PlanRecords } from './collections/PlanRecords'
import { ContentAuditLog } from './collections/ContentAuditLog'
import { withAudit } from './collections/editorial/audit'
import { AnalyticsDaily, AnalyticsEvents, AnalyticsSalts, AnalyticsSettings, AuditLog, ConsentLog } from './collections/Analytics'
import { Appearance } from './collections/Appearance'
import { DesignGuide } from './collections/DesignGuide'
import { MoveChecklist } from './collections/MoveChecklist'
import { SiteFonts } from './collections/SiteFonts'
import { jobs } from './jobs'
import { migrations } from './migrations'
import { Documents } from './collections/Documents'
import { GlobalSections } from './collections/GlobalSections'
import { Media } from './collections/Media'
import { PageTemplates } from './collections/PageTemplates'
import { Pages } from './collections/Pages'
import { People } from './collections/People'
import { SearchIndex } from './collections/SearchIndex'
import { SectionPresets } from './collections/SectionPresets'
import { SiteSettings } from './collections/SiteSettings'
import { Users } from './collections/Users'
import { richTextEditor } from './fields/richText'
import { plugins } from './plugins'
import { adminLanguages } from './lib/admin-i18n'
import { dashboard } from './lib/admin-dashboard'
import { ADVANCED_ONLY, navOrder, simpleNav } from './lib/admin-nav'
import { getServerSideURL } from './utilities/getURL'
import { adminSearchEndpoint } from './lib/search/admin'
import { DEFAULT_LOCALE, FEATURES, LOCALE_CONFIG, LOCALES, SITE_CONFIG } from './lib/sites'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

/** The kit's config as written, before plugins; the admin-language test reads its labels. */
export const kitConfig: Config = {
  admin: {
    importMap: { baseDir: path.resolve(dirname) },
    user: Users.slug,
    // Feature switches in site/config.ts decide which admin panels exist.
    components: {
      // Leaves a hint so the live site shows signed-in users a pencil on each section (EditOnPage).
      providers: ['/components/visual-editor/EditHint#EditHint'],
      // Search the content (src/lib/search/admin.ts), and the admin language in one click; Payload's
      // content-language menu goes when there is only one.
      actions: [
        '/components/admin/AdminSearch#AdminSearch',
        { path: '/components/admin/AdminLanguage#AdminLanguage', clientProps: { oneContentLanguage: LOCALES.length === 1 } },
        // «Enkel» or «Avansert» for the whole admin (Users.simpleMode, also switched in the visual editor).
        { path: '/components/admin/AdminMode#AdminMode', clientProps: { advancedOnly: [...ADVANCED_ONLY] } },
      ],
      // The search index serves the admin's search on every site, and the visitors' where features.search is on.
      // Maintenance (admins only) goes below the content, so the dashboard starts with the editors' work.
      afterDashboard: ['/components/admin/SeedPanel#SeedPanel', '/components/admin/SearchPanel#SearchPanel'],
      // On a phone the language and «Enkel» switches move from the top bar into the ☰ menu (custom.scss).
      afterNavLinks: [
        ...(FEATURES.analytics === 'builtin' ? ['/components/analytics/admin/AnalyticsNav#AnalyticsNav'] : []),
        { path: '/components/admin/AdminLanguage#AdminLanguage', clientProps: { place: 'menu' } },
        { path: '/components/admin/AdminMode#AdminMode', clientProps: { advancedOnly: [...ADVANCED_ONLY], place: 'menu' } },
      ],
      views: {
        // «Visuell redigering»: the simple editor for pages (src/components/visual-editor).
        visualEditor: { Component: '/components/visual-editor/VisualEditorView#VisualEditorView', path: '/visual/pages/:id' },
        // «Sidetre»: pages as the site nests them, moved by drag or arrows (src/components/admin/page-tree).
        pageTree: { Component: '/components/admin/page-tree/PageTreeView#PageTreeView', path: '/page-tree' },
        // «Ny side»: the title first, then the visual editor (src/components/admin/new-page).
        newPage: { Component: '/components/admin/new-page/NewPageView#NewPageView', path: '/new-page' },
        ...(FEATURES.analytics === 'builtin'
          ? { analytics: { Component: '/components/analytics/admin/AnalyticsView#AnalyticsView', path: '/analytics' } }
          : {}),
      },
    },
    // The dashboard's work widgets and each role's starting layout (src/lib/admin-dashboard.ts).
    dashboard,
    meta: { titleSuffix: SITE_CONFIG.admin.titleSuffix },
    livePreview: {
      breakpoints: [
        { label: '375 × 812', name: 'mobile', width: 375, height: 812 },
        { label: '768 × 1024', name: 'tablet', width: 768, height: 1024 },
        { label: '1440 × 900', name: 'desktop', width: 1440, height: 900 },
      ],
    },
  },
  i18n: {
    supportedLanguages: { nb, en },
    fallbackLanguage: SITE_CONFIG.admin.language,
    // Payload calls the content language «Språk», the same word as the admin language.
    translations: {
      // Payload's sort buttons put the column's label in their name as is, and the kit's labels are { nb, en }: «Sorter etter [object Object]».
      // The buttons sit in the column's heading, so the direction is enough.
      // The account page's section with the language and the colour theme is «Payload-innstillinger»; editors do not know Payload.
      nb: { general: { locale: 'Innholdsspråk', sortByLabelDirection: 'Sorter: {{direction}}', payloadSettings: 'Innstillinger for administrasjonen' } },
      en: { general: { locale: 'Content language', sortByLabelDirection: 'Sort: {{direction}}', payloadSettings: 'Admin settings' } },
    } as NonNullable<Config['i18n']>['translations'],
  },
  localization: {
    locales: LOCALES.map((code) => ({ code, label: LOCALE_CONFIG[code].label })),
    defaultLocale: DEFAULT_LOCALE,
    fallback: false,
  },
  editor: richTextEditor,
  db: postgresAdapter({
    pool: { connectionString: process.env.DATABASE_URL || '' },
    // Skjemaendringer går via migrasjoner (pnpm payload migrate:create). I produksjon kjøres
    // nye migrasjoner automatisk ved oppstart; lokalt synkes skjemaet direkte (push).
    push: process.env.NODE_ENV !== 'production',
    prodMigrations: migrations,
  }),
  collections: [
    // Every change to these is written to the content audit log.
    ...[Pages, GlobalSections, PageTemplates, SectionPresets, Articles, People, Documents, Media, SiteFonts, SiteSettings, Users].map(withAudit),
    Releases,
    Comments,
    ContentAuditLog,
    AiRequests,
    KitReports,
    AiKeys,
    PlanRecords,
    SearchIndex,
    AnalyticsEvents,
    AnalyticsDaily,
    AnalyticsSalts,
    ConsentLog,
    AuditLog,
  ],
  globals: [AnalyticsSettings, Appearance, DesignGuide, MoveChecklist],
  // /api/admin-search: the search in the admin's top bar. /api/mcp: the site MCP for editors' own AI tools.
  endpoints: [adminSearchEndpoint, ...mcpEndpoints],
  cors: [getServerSideURL()].filter(Boolean),
  // navOrder sorts the sidebar by task (src/lib/admin-nav.ts), plugin collections included; simpleNav hides
  // system entries in «Enkel».
  // adminLanguages last, so it also gives English text to labels the kit sets in plugin overrides.
  plugins: [...plugins, navOrder, simpleNav, adminLanguages],
  // Folders stay in the media library; the sidebar's own «Bla gjennom etter mappe» link goes.
  folders: { browseByFolder: false },
  jobs,
  // E-post (kvitteringer fra kontaktskjema) når SMTP er satt opp; ellers skrives e-post til loggen.
  email: process.env.SMTP_HOST
    ? nodemailerAdapter({
        defaultFromAddress: process.env.SMTP_FROM || SITE_CONFIG.email.fromAddress,
        defaultFromName: SITE_CONFIG.email.fromName,
        transportOptions: {
          host: process.env.SMTP_HOST,
          port: Number(process.env.SMTP_PORT || 587),
          secure: process.env.SMTP_PORT === '465',
          auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
        },
      })
    : undefined,
  secret: process.env.PAYLOAD_SECRET || '',
  sharp,
  typescript: { outputFile: path.resolve(dirname, 'payload-types.ts') },
}

export default buildConfig(kitConfig)
