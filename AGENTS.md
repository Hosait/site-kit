# Building a site on Site Kit

For an AI agent (or a person) rebuilding an existing website on this template and publishing it
on Hosait. You fill in content, theme and configuration; you do not write front-end code. Where
no block fits a part of the old site, list it as a gap in the plan.

## Before you start

A move needs two things this template cannot give itself. Check both before step 0, and stop if
either is missing.

1. **The Hosait connection.** You need the tools of the `hosait` MCP server: at least
   `get_project_status` (step 0) and `connect_repository` (step 7). If you do not have them, stop
   and tell the user to connect Hosait to their AI tool first. In Claude Code that is
   `claude plugin install hosait --marketplace Hosait/claude-plugin`, then `/mcp`, choose hosait
   and sign in; hosait.com shows the commands for other AI tools when the user connects one to
   the project. Do not start the move without it, and do not read the old site some other way
   instead. When the tools are there, call `get_project_status`. If the project it returns is not
   the one the user means (another name or address), stop and ask: the connection points at the
   wrong project.
2. **The local tools.** Run

       node scripts/kit/preflight.mjs

   (the same as `pnpm kit:preflight`; plain Node, so it works before `pnpm install`). It checks
   Node.js, pnpm, git, Docker, the Site Kit packages, Playwright's Chromium and site-builder.
   It exits 1 when something is missing. Run the commands it lists under «Run yourself». Pass the
   ones under «Ask the user to» on to the user in plain words and wait for them. Run the check
   again until it says «All set».

## 0. Check that the site fits

Hosait Sites moves simple content websites: about, services, news, people and contact, up to
about 200 pages. Two checks decide, before anything else is set up, read or written.

First, Hosait's check. The user makes the Hosait project with «Flytt nettsiden din» on
hosait.com, which checks the site on Hosait's side. Read that project with the Hosait MCP tools
(`get_project_status`) and look at `project.siteMove`. Go on only when it is there, its `class`
is green (or yellow with `acceptedScope` true), its `assessedAt` is less than 7 days old and its
`url` is the site you are moving. Otherwise stop: tell the user plainly to run the check at
hosait.com → New project → «Flytt nettsiden din» first; nothing is built before Hosait's check
has said yes. Do not offer a way around it, and do not use the check below instead.

Then this check, the second one:

    pnpm site-builder:install
    pnpm site-builder assess https://www.example.com

In a few minutes it reads a sample of the site and writes `assess.md` (for the user) and
`assess.json` (class, reasons and evidence) in `.site-builder/<host>/`.

If the user has asked for parts of the site to be left out, pass them to `assess`:
`--exclude <path>` for each content part not to move, such as `--exclude /intranett` or
`--exclude /arkiv`. What is left out is not moved or counted, and `crawl` leaves out the same,
from `assess.json`. A shop, a catalogue, payment and a member area stay red whatever is left
out, and a shop, cart, catalogue or login path cannot be excluded; the size can change by leaving
out content pages. Use the limits only when the user asked for them before the check.

- **red** (the command exits 3): stop here. Tell the user plainly why, from `assess.md`: Hosait
  does not move web shops, product catalogues, sites with a login or member area, or sites of
  more than 500 pages (in one language; 1500 in all) or 500 articles. Do not offer to move part
  of the site, and do not go on to step 1.
- **yellow**: show the user `assess.md` and ask them to accept the scope and the storage it lists
  (more pages or documents than a standard move, a lot of media, or built-in services). Go on only when they say yes, and run `crawl` with `--accepted-scope`.
- **Not decided yet** (yellow, `not-enough-read`): do not ask the user to accept it. Run the
  check again, with a larger `--budget` or at the address a note names. If it still cannot read
  the site, stop and tell the user the site could not be checked.
- **green**: go on to step 1.

`crawl` starts only after a check of the same site that is not red, is less than 7 days old,
and could read enough, and after yellow only with `--accepted-scope`.

## 1. Set up

    pnpm install
    pnpm site-builder:install
    docker compose up -d          # local Postgres (port 5433)
    cp .env.example .env

## 2. Read the old site

    pnpm site-builder crawl https://www.example.com      # with --accepted-scope after a yes to yellow
    pnpm site-builder extract --out .site-builder/www.example.com
    pnpm site-builder theme   --out .site-builder/www.example.com
    pnpm site-builder style   --out .site-builder/www.example.com
    pnpm site-builder report  --out .site-builder/www.example.com

Read `report.md` with the customer. `extract.json` holds every page's content and its template.
Pages with the same structure share a template: `report.md` lists each one with its role (home
page, article or page), where its pages live (`/tjenester/*`), its sections and an example. Show
the customer the templates, not every page: a site of 200 pages often has fewer than ten.

## 3. Ask the intake questions

If `.site-builder/<host>/intake.json` exists, it holds answers given before you started (Hosait's
move wizard, or the user by hand): `{ "version": 1, "answers": { "<question id>": … } }`, with
the ids from `site/questions.json`. Use those answers, confirm the ones that look wrong or
unclear, and ask only the questions that are missing. Never take a secret from it.

Ask the questions in `site/questions.json`. Each answer says what it sets: a path in
`site/config.ts`, `report.*` (for the report and quote) or `cms.*` (entered in the admin after
the first deploy). If you change sites, locales, document types or article kinds in
`site/config.ts`, run `pnpm payload migrate:create <name>` and `pnpm generate:types`, then
`pnpm kit:schema`.

The admin is in Norwegian (`nb`) and English (`en`). `admin.language` in `site/config.ts` is the
language each user sees until they pick their own on their account page. Give the labels,
descriptions and options of the site's own blocks (`site/blocks/custom/`) as `{ nb: '…', en: '…' }`.

## 4. Theme

Run `pnpm site-builder style --out .site-builder/<host>` after `theme`: it measures the old site's
type, containers, section spacing, buttons, cards and links in a browser and adds them to the
draft as theme tokens. It also writes `design-guide.json`, the old site's design as a design manual
(colours as painted, fonts, type scale, spacing grid, layout, components, do/don't rules); `map` puts it in
the plan as `designGuide`, and the import fills the admin's «Designmanual» (Utforming), where the customer
reviews it and edits the look in place. `pnpm site-builder guide --out <dir>` writes it again from the
drafts without the network. Copy `theme` from `theme.draft.json` into `site/theme.json`, put the logo in `public/brand/`, set
the fonts in `site/fonts.ts`, and run `pnpm kit:theme-check` (every pair needs 4.5:1). Download the
old site's icon (`icon.src` in the draft, a PNG or ICO when the old site has one) into
`public/brand/` too, and set `icon.src` in `site/theme.json` to its `/brand/…` path (`.png`,
`.ico`, `.webp` or `.svg`). `kit:theme-check` refuses an icon over 100 KB, one whose content does
not match its extension, and an SVG with script, event handlers or outside links. If it cannot be
downloaded or does not pass, leave `icon` out: the kit's own icon is used.

To get closer to the old site's look, `site/theme.json` also takes optional tokens: `typography`
(`body`, `display`, `h2`, `h3`, `h4`, `lead`, `eyebrow`, `small`, `figure` (the numbers in
stats), `title` (article titles, when they differ from the headings)): `family`, `size`, `sizeMobile`, `lineHeight`, `weight`, `letterSpacing`, `transform`), `containers` (`text`, `content`, `wide`, and the side margin `gutterMobile` below 48rem and `gutter` from there up; kit default 1rem and 2rem),
`spacing` (`s`, `m`, `l`, `xl` for the section spacing choices), `button` (`paddingX`, `paddingY`,
`weight`, `transform`, `borderWidth`), `card` (`radius`, `shadow`: `none|sm|md|lg`, `borderWidth`)
and `link` (`underline`). Lengths are px or rem. Leave a token out and the kit's own value applies.
**Fonts.** A site has up to three: `text` (`siteFont` in `site/fonts.ts`), and optional `display`
and `accent` (`displayFont`, `accentFont`, see the comment there). A type style picks one with
`"family": "display"` or `"accent"`; without `family` it uses the text font. `style` measures the
old site's families, sets `family` where a heading or the big numbers (`figure`) differ from the body text, and lists the fonts
under `fonts` in the draft with a free look-alike for each. A commercial font may only be
self-hosted when the customer has a web licence: then put its woff2 (or woff) in
`public/brand/fonts/` and load it with `localFont` from there. Without a licence, install the
look-alike's @fontsource package and load it from `node_modules`. Ask the user which applies.
`kit:theme-check` refuses anything in `public/brand/fonts/` that is not a real woff2 or woff,
or is over 1 MB.
**Block looks.** Some blocks can be drawn more than one way; `blocks` in `site/theme.json` sets the
site's look for each: `stats` (`ruled`, `boxed`, `plain`), `articleFeed` (`cards`, `list`,
`editorial`, `featured` one large beside a list, `row` four in a row, `table` dates and headlines), `logoWall` (`row`, `tiles`), `cards` (`photo`, `logo`), `imageGrid` (`photos`, `icons`: whole pictures that stay several in a row on phones, for goal icons or badges). A block left at «Nettstedets
standard» takes it; an editor can pick another per block. Logos go in a `logoWall` or in `cards`
with the `logo` look, never cropped. A hero whose old page has a big name and no photo on top is
`variant: "wordmark"`, with the heading taken from the old page, never written new.
**Header and motion.** `header.layout` is `bar` (logo, menu and buttons in one row; the default),
`menu` (only the logo and a Menu button, which opens the whole menu on every screen size) or
`centered` (logo in the middle, the menu in a row under it). `motion: "fade"` fades sections in
as they scroll into view; it is CSS only and off for visitors who ask for reduced motion. `style`
measures both on the old site and puts them in the draft when they differ from the default.
`header` also takes the bar's `height`/`heightMobile` (with its bottom line), the inset of logo and
buttons from the window's edges `gutter`/`gutterMobile`, and `logoHeight`/`logoHeightMobile`;
`style` measures them (kit: 4rem/5rem, the page gutter, a 1.75rem/2rem logo).
**Page frame.** `pageTitle: "band"` puts the name of the page's top-level section in a grey band,
centred, instead of breadcrumbs (`plain` is the default); the band is the page's h1, and the page's
title or hero heading follows as h2. `footer.tone` is `dark` (the default)
or `light` (ink on the tint colour). `article.layout` is `stacked` (the default) or `aside` (image
and share links on the left, title and text on the right); `article.related: "hide"` drops the
three other articles under each one; `article.top`/`topMobile` is the space between the header and
the article, and `article.bottom`/`bottomMobile` the space below its text; in the aside layout `article.titleLift` raises the title block above the picture's middle,
and `article.shareSize`/`shareSizeMobile`/`shareGap` size the round share buttons and the «follow us»
icons (never under 2.75rem); `article.titleInset` indents the title block in its column,
`article.titleTopMobile` is the space between the picture and the title on phones, and
`article.shareTop`/`shareTopMobile` the space above the share buttons (below the picture; on phones
below the title block), and `article.textTop`/`textTopMobile` the space above the text, below the
share buttons. `panel.padding`/`paddingMobile` is the inner space of a tinted text box
beside an image. `text.trimFirst: true` takes away the space above a text block's first heading or
paragraph, for sites whose sections start with their text. A `textImage` takes `linksPlacement: "image"` (its links centred under the picture,
which links to the first of them, like a report cover with «Download») and `imageOnMobile: "below"`
(the text first on phones, as the old page has it when its text comes first); a link's `appearance`
can be `plain`, a link like those in running text. Articles
ticked «Øverst i lister» come first in article feeds; articles with the same date keep the order they
were added in. `titleBand.padding`/`paddingMobile` is the band's space above and below the title.
`link.color: "text"` gives links in running text the text's colour. `style` measures these, the
article `title` style (a second h1 style on the old site) and the `lead` (a larger paragraph under a heading). A hero with the photo on the left and the text in a tinted
box beside it is `variant: "panel"`; a team page listed as names with a «+» for the bio is a
`people` block with `layout: "accordion"`; `logoWall` takes `columns` (3–7) when the old page has
a set number of logos per row. `stats` takes a `note` (a footnote under the figures) and `links`
(e.g. a fact sheet button). An `articleFeed` with `paginate` shows `limit` articles and the rest
(up to 200) behind «Vis flere». A `cta` takes `social` (`network` linkedin, facebook, instagram,
youtube or x, and an https `url`) for round icon links, and `form` (`{ "$form": … }`) with
`formLabel` for a form that opens under a button, e.g. a «follow us» box with a newsletter sign-up.
`cards` items take `tags`, comma-separated, shown as pills (`kit-tag` in `site/styles.css`).
**After launch.** The customer changes colours, corners, type, header layout, page title, footer, articles, motion and block looks
in the admin under «Utseende for nettstedet», without a deploy; the main choices (fonts per role,
colours, button corners, header) are also in the visual editor's «Stil» panel. `site/theme.json` stays the
default: an empty field there keeps its value. A save is a draft the preview shows; publishing is
refused while text fails 4.5:1 contrast. Only an admin or a publisher (with several sites, only an
admin) may change it. Font files can be uploaded there too (Nettsted → Skriftfiler: woff2 or woff,
at most 1 MB, with the web licence confirmed); an uploaded font takes over its slot from `site/fonts.ts`.
Widths and side margins, section spacing, buttons, cards and links are there too (tab «Mål og komponenter»).

What the tokens cannot say goes in `site/styles.css`, loaded after the kit's CSS. Classes editors
may pick per section are listed in `styleClasses` (`[{ "name": "site-…", "label": "…" }]`) and
defined there. `kit:theme-check` refuses a styles file that imports other style files, loads from
another site, uses a backslash or is over 50 KB, and a listed class that the file does not define.

## 5. Write the site plan

Start from the rules: `pnpm site-builder map --out .site-builder/<host>` writes
`seed/site-plan.draft.json` and a todo list (`map.json`; `map.html` to review it). Work through
the todo list only: the sections the rules placed with low confidence (each with its HTML), the
gaps, and the notes on images, documents, menus and article addresses. Do not map everything again.
`map.html` groups the blocks by template: review one example of each, since the other pages of a
template were mapped by the same rules. Each layout that two or more pages share also becomes a
page template under `pageTemplates` (`{ "ref", "name", "layout" }`, «Sidemaler» in the admin): its
first page's sections with «Eksempeltekst» / "Example text" in place of the words, so editors start
new pages of that kind the same way. Give each a name the customer uses («Tjenesteside»), and
remove those nobody will make more of. `qa:launch` flags a published page that still has the
example text.
With `style.json` in the folder, the rules also set each block's `look` from the old site's measured
sections (framed figures are `boxed`, a featured article beside a list `editorial`, logos on tiles
`tiles`, logo images in cards `logo`), so keep those; when most blocks of a kind share a look, move
it to `blocks` in `site/theme.json` instead.
Then move the draft to `seed/site-plan.json`. The plan is written against
`schema/site-plan.schema.json`, and the blocks and their fields are in `schema/blocks.schema.json`.
What follows applies to everything you change or add by hand. Put
images and PDFs in `seed/media/` (or use public https URLs). Office files (Word, Excel,
PowerPoint), zip and DWG cannot be imported from a URL: download them into `seed/media/` and list
them under `documents`. SVG is not imported: the logo goes in `public/brand/` (step 4), and other
SVG graphics are a gap. Every file is checked by its first bytes, not its name. Link with
`$media`, `$page`, `$pageLink`, `$person`, `$document`, `$form`, `$globalSection`; rich text is `$html`. Every block
takes an optional `section`: `spaceTop` and `spaceBottom` (`auto|none|s|m|l|xl`), `width`
(`auto|text|content|wide|full`), `backgroundMedia` (`{ "$media": "<ref>" }`) with `overlay`
(`none|light|dark`), `anchor` (a slug, unique on the page), `hide` (`none|mobile|desktop`) and
`styleClass` (one of `styleClasses`). Leave it out where the block's own look fits. Besides the
first 19 blocks there are `columns` (`layout`: `1-1`, `2-1`, `1-2`, `1-1-1` or `1-1-1-1`, and exactly
that many `columns`, each `{ "blocks": [ … ] }` holding any block except `columns`, `formBlock`, `hero`
and `newsletter`), `tabs`, `pricing`, `logoWall`, `testimonials`, `carousel`, `table`, `contactCard`,
`newsletter` (`mode` `form` with `{ "$form": … }` for a form that has an e-mail field, or `embed` with an
https `embedUrl`), `iconFeatures` (`icon` is one of a fixed list in `schema/blocks.schema.json`), `banner`,
`buttonGroup` and `divider`; `seed/site-plan.json` has an example of each. Use `table` where the old
site has a real data table (`caption`, `header`, `rows[].cells`), and `contactCard` for address, phone, e-mail and
opening hours (its `mapUrl` is an https embed address). Forms go in
`forms`: their fields, the button text, the message shown after sending, and `retention` (days,
or `"keep"`) from the intake answer; left out, the site default in `site/config.ts` applies. A
`formBlock` points at one with `{ "$form": "<ref>" }`. Submissions are read in the admin and
deleted each night once older than the period; the privacy page says how long each form's
submissions are kept, with the same periods. A section that appears on several pages (a contact
section, a newsletter band, a shared call to action) goes once under `globalSections`
(`{ "ref", "title", "layout" }`, with `layout` per language like a page's), and each page that shows
it has a `globalSection` block with `{ "$globalSection": "<ref>" }`; the editor then changes it in
one place. One that ends every page (a «follow us» or newsletter band above the footer) is
`settings.footerSection: "<ref>"` instead, with no block on the pages; `settings.footerText` (HTML
per language) is the short text under the logo in the footer. A global section cannot contain another. Add `redirects` for every old URL that moves, and
`gaps` for anything no block matches (a form that must send e-mail or take payment is still a
gap). A gap's reason says what the kit was missing (a block, a field, a look), not only what the
old site has: the reasons are how Site Kit learns. Check it until it passes, then try it locally:

    pnpm kit:check-plan seed/site-plan.json
    pnpm kit:import seed/site-plan.json --reset
    pnpm dev

After a change to the plan, `pnpm kit:import seed/site-plan.json --sync` writes only what changed.

Then run qc (step 6) and fix the worst sections first (`qc.html` shows old, new and the
difference). Run map again only if you have not edited the plan; otherwise fix the plan itself.

## 6. Check

    pnpm typecheck
    pnpm lint
    pnpm test:unit

After the preview is up, run
`pnpm site-builder compare --out .site-builder/<host> --new <preview address>` (add
`--allow-private` for a local preview) and look at `compare.md` (old pages and the old site's
documents, PDFs and the like) and `compare.html` in that folder. Then run the parity check:

    pnpm site-builder qc --out .site-builder/<host> --new <preview address>

It scores every old page on the new site (text, headings, images, links, title and meta), the
menu, footer and counts, old and new screenshots pixel by pixel, desktop and mobile, and, since
`style` ran on the old site, the design measured the same way on both: each difference (a heading's
size, case or font, the header layout, motion) names the theme token that fixes it. Fix the
worst pages first (`qc.html` shows old, new and the difference), and run it again until it
passes. A difference the customer agrees to keep goes in `.site-builder/<host>/qc.accept.json`
with the reason, and with what the kit lacked if that is why; never accept one on the customer's
behalf. Then run the launch checks; fix every
error they report before the site moves to its own domain (`qa:launch` refuses a rebuild whose qc
has not passed against the address it checks):

- `pnpm qa:launch <preview address>` fails on a home page or a sitemap page that does not answer,
  an empty sitemap, placeholder or demo text (the seeded privacy page, «Nordlys Demo», example.com),
  a page without a title, a broken internal link, and an image (every size) or a document in
  storage that does not load. Its warnings (no description, no share image, images without alt
  text) go into the hand-off to the user.
- `pnpm qa:axe <preview address>` fails on serious accessibility errors on the site's own pages.
  It needs Playwright's Chromium (`pnpm exec playwright install chromium`).

Last, the move report, which is how Site Kit learns from the move:

    pnpm site-builder learn --out .site-builder/<host>

It writes `learn.md` and `learn.json`: the qc differences left and accepted, the gaps, the sections
the map rules placed with low confidence or that you changed, `site/styles.css` and the custom
blocks, and the HTML of the old pages and sections the kit did not match. Show the user `learn.md`.
Send it only when the customer answered yes to `kitReport` at intake: put that answer in
`.site-builder/<host>/intake.json` (`answers.kitReport`) if it is not there, then run the same
command with `--send`, which refuses without it. Never answer it for them.

## 7. Publish on Hosait

Push the repository and connect it to a blank Hosait project: the Hosait wizard, or the MCP tool
`connect_repository` when the hosait connection covers a blank project (the plugin's sign-in to a
blank project, or a project token with the `source` permission). The first deploy generates the
secrets and imports `seed/site-plan.json` into the empty database. Hosait's deploy result (and
`nextSteps` from `get_project_status`) says whether the import worked. If it failed, the import
removed what it wrote, and its reason is in the web service's log (`get_runtime_logs`, or Logs
on the project page; lines starting with `[seed]`). Fix the plan and push; then the user presses
"Run seed again" on the project page. A push alone does not run the seed again.
Never commit `.env` or any secret.

Right after the first deploy, the user creates the first admin user. Only the claim link can:
"Create your admin user" under Next steps on the project page in Hosait opens
`/next/admin-claim?code=…` (the code is the variable `ADMIN_CLAIM_SECRET`, which Hosait
generates), and that opens `/admin` for an hour. Without it `/admin` refuses the first user. If
the step opens plain `/admin`, the user copies `ADMIN_CLAIM_SECRET` from the project's Variables
and opens `<address>/next/admin-claim?code=<value>`. Never ask for the value. Once a user exists, an
import cut off part-way (the web service restarted during it) leaves pages that make "Run seed
again" refuse; the admin then replaces the content with «Erstatt alt» in the Testinnhold panel on
the admin dashboard. After the plan changes, «Oppdater innhold» there writes only what changed
(unchanged images are not uploaded again) and keeps form submissions; the plan still wins over
edits made in the admin.

The admin adds the site's other users under Brukere, each with a role (and, on a kit with several
sites, the sites they work on). **Utgiver** edits and publishes. **Redaktør** edits and saves
drafts only: the server refuses publishing, unpublishing and deleting a published page from an
editor, in the admin and the API alike, so an editor sends the page with «Send til godkjenning».
**Godkjenner** reads, comments and approves («Godkjenn» or «Be om endringer», which also tell the
editor by e-mail) but changes no text. A publisher then publishes the approved page. Users who
existed before the roles came are publishers, so they lose nothing. Hand the roles over in the
hand-off: they are the owner's decision, not part of the plan. The admin sidebar of a page or
article holds the approval buttons and the comments. Administratorer read «Endringslogg»: who
changed what and when (field names only), kept for two years.

Tell the user about «Visuell redigering»: each page has a button for it. At the top, each user
picks «Enkel» or «Avansert» (kept on their user): Enkel opens pages there directly and shows only
looks, background and pictures; Avansert opens pages in the form and shows every setting. Switching
changes nothing on the page. It edits the same
sections as the form, on the real page: drag sections in, click text to change it, drop an image
on an image. The section gallery groups the sections, says what each is for, and offers each
one's other layouts and looks («Flere utgaver»); blocks in `site/blocks/custom/` are there too,
under «Nettstedets egne». Its pictures, and those in the form's block picker and «Utseende»
pickers, are photographs of the blocks: once the theme is done, take them in the site's own theme
with `pnpm kit:editor-thumbnails` (dev server running, the local admin from `scripts/dev-admin.ts`,
`PREVIEW_SECRET` set). «Fri plassering» puts text, images, buttons and shapes where the user
wants them on a 12-column grid; on mobile they stack in the order set in the panel, which is
also the order screen readers follow. Saved sections («Lagrede seksjoner») are in the library,
and an editor sends the page with «Send til godkjenning» there.

«Beskriv endringen» (AI) is off. Turn it on only when the site owner asks, and tell them it costs
money: in `site/config.ts` set `ai: { enabled: true, monthlyBudgetUsd, perUserPerHour }`, and in
Hosait set `AI_PROVIDER=anthropic` and `ANTHROPIC_API_KEY` (their key; `AI_MODEL` defaults to
`claude-haiku-5-5`, about $0.001 per suggestion). An editor describes a change; the model returns
typed changes to sections, looks, section settings and (for those who may change «Utseende») the
site's colours, button corners and header. The kit checks them against the block schema (no HTML,
links only https, http and mailto, pictures and page links stay a person's choice) and saves them
as a draft, never published. The editor sees each change before and after and keeps it or presses
«Angre». The page text goes to Anthropic: say so in the hand-off. «Endringslogg» marks these saves
«via AI», and «AI-forslag» lists every request with its cost; the site stops asking for the month
when `monthlyBudgetUsd` is spent. Locally, `AI_PROVIDER=ollama` with `AI_MODEL` uses a free local
model.

Editors can also work on the site with their own AI tool (Claude Code, Codex, Cursor …) through
the site MCP at `/api/mcp`. It is off. Turn it on when the site owner asks, with
`mcp: { enabled: true }` in `site/config.ts`; it costs Hosait nothing (the editor's own tool does
the AI work). Each editor makes a personal key under «Nøkler for AI-verktøy» (Innstillinger),
shown once with the connect commands, and gives it to their tool. The tool reads pages and
articles, changes sections with the same checked ops as «Beskriv endringen», makes pages and
articles (Markdown), adds pictures from https addresses and sends drafts for approval. It never
publishes: a person does. Keys act as their user, expire after 90 days and can be revoked;
«Endringslogg» marks the changes «AI-verktøy med nøkkel». Give the editors
`docs/prompts/edit-site.md` in the hand-off.

Before the domain switch, run `pnpm site-builder compare` again with `--new` set to the site's
hosait.com address.

Then find out who runs the domain's DNS, and prepare the change with them, days before the switch:

    pnpm kit:dns <domain> --target @=A:<address> --target www=CNAME:<host> --when "<date and time>" --contact "<name, phone>"

The targets are the records Hosait shows under Settings → Domains once the user has added the
domain there (run it without `--target` first if the user has not; the mail then has a
placeholder). It writes `dns.md` (the DNS provider from the name servers, the zone's contact, the
registrar, the web records that change, the mail and verification records that must stay, CAA,
TTL, and the move checklist) and `mail.md` (the mail to the DNS admin, in Norwegian and English)
to `.site-builder/<domain>/`. Show the user both. **The user sends the mail**, or makes the change
themselves when they run the DNS; never send it. The first run is kept as `dns.baseline.json`: run
`kit:dns` again after the switch, and it checks that the domain points to the targets, that both
addresses answer over https, and that the mail records are as before. The same checklist is in the
admin under «Flytteliste» (Innstillinger, and on the dashboard until the domain is live), where the user ticks what they did and copies the mail.

When the site moves to its own domain (only once `pnpm qa:launch` and `pnpm qa:axe` pass on the
preview):

1. In `site/config.ts`, `origin` and `hosts` name the domain (and `www.` if it is used). Commit
   and push the change.
2. In Hosait, the user adds the domain under Settings → Domains and follows the DNS steps there.
   Each extra name (the bare domain next to `www.`, an old domain) gets "Serve the site here". The
   DNS change itself goes as ordered with the mail above; MX, SPF, DKIM and DMARC stay untouched.
3. Nothing to set. Once Hosait has verified the domain, the next deploy or restart serves it as
   the project's address (`HOSAIT_URL`), and because it is one of the `hosts` the site switches
   to production by itself: indexing on, canonical URLs and the sitemap on the domain, the seed
   route locked. If the domain was verified after the last deploy, the user redeploys in Hosait.
   Until then every page is `noindex` and `robots.txt` blocks search engines. The variable
   `SITE_ORIGINS` (`staging` or `production`) overrides this; leave it unset.
4. Once the domain answers, run `pnpm qa:launch https://<domain>`. On one of the site's own
   `hosts` it also fails while search engines are shut out: `robots.txt` blocks them, a page is
   `noindex`, or a canonical address is on another host. Then the site is still in staging: the
   user redeploys in Hosait, and you run the check again.
---

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
