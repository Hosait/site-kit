# @hosait/site-builder

Reads an existing website so it can be rebuilt on Hosait Site Kit. The steps that need no AI:

    site-builder assess https://www.example.com    # first: does the site fit? green, yellow or red
    site-builder crawl https://www.example.com     # → .site-builder/www.example.com/
    site-builder extract --out .site-builder/www.example.com
    site-builder theme   --out .site-builder/www.example.com
    site-builder style   --out .site-builder/www.example.com
    site-builder guide   --out .site-builder/www.example.com     # the design manual again, offline (style writes it too)
    site-builder report  --out .site-builder/www.example.com
    site-builder map     --out .site-builder/www.example.com     # in a Site Kit repository
    site-builder compare --out .site-builder/www.example.com --new https://preview.example.com
    site-builder qc      --out .site-builder/www.example.com --new https://preview.example.com
    site-builder learn   --out .site-builder/www.example.com     # the move report for Hosait; --send with the customer's yes

In a Site Kit repository: `pnpm site-builder:install` once, then `pnpm site-builder assess <url>`.

- **assess** decides, before anything is built, whether the site is a simple content site that
  Site Kit can rebuild. In at most 3 minutes and 40 pages (`--budget <minutes>`, `--max-pages`)
  it reads robots.txt (and obeys it) and every sitemap (same caps as crawl), counts pages,
  documents and images, and reads the home page, the main navigation and a spread across the
  sitemap (by path prefix and position, the same pages every time). It asks up to 5 documents
  and 5 images on the same site for their size (HEAD), and never fetches another site. It
  writes `assess.json` (class, reasons with evidence, counts, estimates, notes) and `assess.md`
  for the customer. Document, image and size figures are estimates from the pages read.
  - **red**, decline: a web shop (priced Product/Offer markup, cart, checkout or add-to-cart
    links and forms, robots.txt rules for cart actions, a shop system), a payment service, a
    product catalogue (Product markup on many pages, or product addresses in the sitemap), a
    login or member area (password fields, login forms and links), more than 500 pages in the
    largest language, more than 1500 pages in all languages together, or more than 500 articles.
    A link to the old CMS's own admin login (WordPress, Joomla, Drupal, Umbraco, Ghost) with plain
    admin wording («Logg inn», «Log in», «Admin», «Meta», or an icon) is a note, not a member
    area; member wording on it («Logg inn for medlemmer»), a member folder, registration or
    password reset, and a redirect outside wp-admin stay red. Account wording («Min side», «My
    account», «Mein Konto», «Mon compte», «Mi cuenta» …) is a login wherever it links; member
    wording alone («Bli medlem», «Våre medlemmer») is not, but with a login or area word («Medlemsinnlogging»,
    «Members area», «Logg inn for medlemmer») it is. WordPress's own password form for a
    protected post is a note; more than three such pages read is yellow.
  - **yellow**, possible with the customer's OK on scope and storage: more than 200 pages in
    the largest language, more than 500 pages (largest language) and articles together, more
    than 100 documents, more than 2 GB of documents and images, or built-in services (booking,
    feeds, embedded apps, forms sent elsewhere).
  - **yellow, not decided yet** (`not-enough-read`): too little could be read (the time budget,
    robots.txt, a home page that leads to another site, or a site that needs JavaScript). It is
    not accepted: the check runs again.
  - **green**: everything else.

  Pages are counted per language (a first path segment such as `/en/` or `/se/` is a language
  when the pages say so), and articles apart from pages: dated or news-section addresses, and
  pages whose JSON-LD is an Article, NewsArticle or BlogPosting (not `og:type`, which SEO plugins
  put on ordinary pages). A one-page site with text and only `#` links is enough to decide; the
  text counted is the page's `<main>` (or its body), without cookie or consent banners. A check
  dated in the future is refused by `crawl`, like one older than 7 days.

  The customer's limits (`src/scope.js`): `--exclude <path>` (repeatable) leaves a content part
  out of the move, that path and everything under it in any case. The path is written as it is,
  without `%` or `//`. What is left out is not moved or counted. A shop, a catalogue, payment and
  a member area stay red whatever is left out: the check always reads one or two pages of each
  excluded path (and others in its spread) for them, and counts product addresses across the
  whole sitemap. A shop, cart, catalogue or login path cannot be excluded. With fewer than 3
  sitemap pages left after the exclusions, the check has not read enough. `assess.json` keeps the
  limits (`scope`) and how many addresses were left out.

  The thresholds are `LIMITS` in `src/assess.js`. Exit code: 0 for green and yellow, 3 for red,
  2 for a usage error, 1 for other errors. A page that cannot be read is recorded and the others
  go on; a stop at the time budget is a note.
- **crawl** starts only when `assess.json` in its out folder is for the same site and not red;
  after yellow it also needs `--accepted-scope`, given once the customer has said yes, and after
  a check that could not read enough it does not start at all. Otherwise it exits 3 and says
  why. It leaves out what the check left out, from `assess.json`; it takes no limits of its own.
- **crawl** reads robots.txt and obeys it (when it answers with a server error, nothing is
  read), reads the sitemap, follows links on the same site (www and apex count as one), and
  stops at 500 pages or after 15 minutes (`--max`, `--budget <minutes>`), keeping what it has
  read. Two requests at a time, with a pause. It caches each page's HTML in `raw/`, lists media
  (up to 5,000), documents (up to 2,000), trackers, embeds and the CMS in `inventory.json`, and
  writes `urls.json` for Site Kit's `pnpm qa:urls`. `notes` in `inventory.json` says when a cap
  or the time budget was reached.
- **extract** writes `extract.json`: per page the title, meta, headings, main content, images
  and links, plus a template fingerprint, the navigation and the footer. This is what you (or
  your AI) map to Site Kit blocks in `seed/site-plan.json`. A page that cannot be read is listed
  under `errors`, and the others go on. `templates` lists the page layouts: pages whose structure
  is the same share one, named by role (home, article, page) and where its pages live
  (`Page (/tjenester/*)`), with its sections and up to three examples. Pages that differ only in
  their class names or wrappers can still get two templates; nothing merges near-identical ones.
- **theme** writes `theme.draft.json`. Copy `theme` into `site/theme.json`, use `fonts` in
  `site/fonts.ts`, and save the logo under `public/brand/`. Colours are already darkened where
  Site Kit's 4.5:1 contrast check needs it; `notes` lists each change.
- **style** measures the site's look in a real browser (sandboxed, through the filtering proxy, as
  for compare) on the home page and the first page of each template, at 1440 and 390 px. It reads:
  - heading and body text: size, line height, weight, letter spacing, case;
  - container and text-column widths;
  - section padding;
  - buttons, cards and link underline;
  - a hero panel near the top (a photo beside a tinted text box): the gap, where the text sits in
    the box, the photo's shape, and whether both reach the screen's edges on phones (`heroPanel`);
  - whether the large headings break words by themselves (`text.hyphens`).

  It adds them as Site Kit theme tokens (`typography`, `containers`, `spacing`, `button`, `card`,
  `link`, `heroPanel`, and the button radius) to `theme.draft.json`, keeping the colours from `theme`. It
  writes `style.json` with the measurements and, per template, each section's box (padding,
  background, width, first heading) and the space below the page's last content to the end of
  `main` (`trailing`), which the map step uses. Lengths are written the way
  `kit:theme-check` accepts them (`0.3125rem`, never `.3125rem`). Run it after `theme`.
- **map** writes a first site plan by rules: `seed/site-plan.draft.json` (`--plan` to change it), checked
  against the kit's own `schema/blocks.schema.json` and `schema/site-plan.schema.json` (`--schema-dir`).
  - **Page templates.** Each layout of two or more pages becomes a `pageTemplates` entry («Sidemal»):
    its first page's sections, options, images and links, with example text in place of every text
    field (`Eksempeltekst` or `Example text` by language), which `qa:launch` flags on a published page.
  - **Pages and languages.** Every old page becomes a plan page. Translations are paired through
    their `hreflang` alternates, or else by the path without its language segment. Each page keeps
    its old slug, under its parent in the tree, with its `<title>` (without the site name most
    titles end with) and its description.
  - **Articles.** Pages with JSON-LD Article/NewsArticle/BlogPosting and a date become `articles`:
    date, lead, hero image and text, without side content.
  - **Blocks.** Each page's main content is cut into sections, and ordered rules turn each section
    into a block. The rules recognise: a hero with eyebrow, lead, image and buttons; cards; stats;
    timeline; accordion; quote with author and role; people (as `people` refs); documents (as
    `documents` refs); image grid with captions (square pictures, by their size or an image CDN's
    `w` and `h`, keep the square look); one image; text with an image; an article list
    (`articleFeed`); video and map frames; and text. A block the kit does not have (or has with
    other fields) is never written: the rule falls back.
  - **Look.** With `style.json` from `style`, each block gets section spacing (the nearest step of
    the measured scale) and a background. The page's last block gets the old page's space below
    its last content as its bottom space: on many sites the gap above a closing band or the
    footer, which comes from wrappers around the sections and belongs to none of them.
  - **Refs, menus and redirects.** Images, people and documents become refs. Menus and footers are
    taken per language; phone and e-mail go into the contact settings. Every old address that
    lands elsewhere gets a redirect (never one to itself).
  - **Gaps and todos.** Forms and embedded pages are listed under `gaps`. Every section below 70 %
    confidence, and everything else to check (SVG or http images, Office files, articles whose
    address changes, menu links that are not pages), goes in the todo list in `map.json`, with the
    section's HTML. `map.html` shows each template's blocks and the todo list for review. That list
    is what the user's own Claude works through. Then come `kit:check-plan`, `kit:import`, and `qc`
    until it passes.
- **report** writes `report.md` for the customer.
- **compare** checks every old address that answered 200 on the new site: it must answer 200,
  or 301/308 to a page on the new site that does (at most 3 redirects). Four requests at a time.
  The old site's documents (PDFs and the like) are checked the same way if they still work there.
  It writes `compare.md` and `compare.json`, and exits 1 when an address fails. With Playwright
  installed it also takes old and new screenshots (the home page and the first page of each
  template, desktop and mobile) into `shots/`, side by side in `compare.html`. The browser runs
  only with its sandbox (without one there are no screenshots). It reaches the network only
  through a local filtering proxy (`src/filter-proxy.js`, loopback included), which resolves each
  name when it connects and refuses private addresses and ports other than 80 and 443, so
  redirects, frames, fetch and names that turn private (DNS rebinding) are caught too. Service
  workers, downloads and WebSockets are blocked. `--budget` (10 minutes by default) bounds the
  whole run: the address and document checks, then the screenshots; each page times out after
  30 seconds. With `--allow-private` only the new site's own host and port may be a private
  address: the old site and its documents are always fetched as public.
- **qc** is the parity gate before the domain moves. Every old page from `extract.json` is read on
  the new site (200, or permanent redirects to a 200) and scored against the old one. The scores:
  - text: the words of the main content, order aside (a failing page names the longest runs of
    words missing and added);
  - headings: by text and order (levels may differ);
  - images: by file name without CMS size suffixes, or by the same alt text;
  - links: an old link counts when the new page links to the same path or to where the new site
    moved it;
  - title, description, share image and canonical path.

  The menu and footer are scored once, from the home pages. The page count (the new sitemap) and
  the document count (`/api/documents`) must equal the old site's; images are counted for
  information. Then old and new are screenshotted, full page, at 1440 and 390 px wide: the home
  page and up to 3 pages per template (`--all-pages` for every page, `--max-shots`, default 40
  without `--all-pages`), four pages at a time, with animations off, lazy images loaded, and cookie
  and consent banners hidden on both sites. A screenshot waits for pictures still on their way and
  is taken again when some did not arrive (3 tries on the old site, 2 on the new): a blank picture
  on the old side otherwise reads as a fault of the new one. Pictures the new site refuses (4xx)
  are an `images` problem.
  The screenshots are compared pixel by pixel (`pixelmatch`), cut at the headings both pages share,
  and inside each such band with the rows lined up as a diff lines up text (each old row paired
  with a new one or left unmatched, in order), so a section pushed down by a taller header or a few
  pixels of extra margin only counts where it differs, and five cards where there were ten still
  count as missing. A row one side lacks is compared with white: content counts, white space does
  not. A failing screenshot names its least alike bands by their heading.
  On the new site, each screenshotted page is also checked with axe-core (WCAG 2.1 AA, serious and
  critical findings, as `pnpm qa:axe` in the kit): one site problem of kind `a11y` per rule, with
  how many pages and elements and an example.

  qc keeps its screenshots in `qc.cache.json` with `shots/qc/`: run it again in the same folder
  and the old site's screenshots are used again (`--fresh` takes everything anew), as is a new
  page's while its HTML is the same (inline scripts aside, which a framework rewrites on every
  build), with the score of a pair already compared. A capture missing pictures is never kept. So
  a round after a fix takes only the pages it touched, `--all-pages` stays affordable, and a run
  stopped by `--budget` goes on where it stopped. `qc.history.jsonl` keeps one line per round.

  With `--triage`, Claude (`claude-haiku-5-5`, or `--triage-model`) looks at the least alike band
  of each failing screenshot and names the kind of difference (`old-not-loaded`,
  `new-not-loaded`, `content-missing`, `content-extra`, `layout`, `style` or `same`) with a
  sentence, added to the problem: advice for the reviewer, never a score. At most 20 a run, about
  2,000 tokens each; it needs `ant auth login` or `ANTHROPIC_API_KEY`, and the screenshots of the
  public pages go to the Anthropic API. `--triage-model ollama:<model>` asks a local model with
  vision through Ollama's Anthropic-compatible API instead (`OLLAMA_HOST`, default
  `localhost:11434`): free and slower, and nothing leaves the machine. A model that ignores the
  JSON format may answer in plain text; the first verdict it names counts.
  With `style.json` in the crawl folder (run `style` first), the same probe then measures the new
  versions of the pages `style` measured, and each design difference is a site problem of kind
  `design` that names the token setting it: a heading's size (more than 12 % off), case or font
  role (a free look-alike in the same role is fine), the header layout, motion and button case.

  Default thresholds: text 98 %, headings, images, links, menu and footer 100 %, look 95 %. Change
  them, or hide regions that change by themselves (a news ticker, a slider), in `qc.config.json`
  in the crawl folder:
  `{ "thresholds": { "visual": 0.93 }, "masks": { "old": [".ticker"], "new": [] } }`.

  Differences agreed with the customer go in `qc.accept.json`:
  `[{ "page": "/about" or "*", "kind": "text|headings|images|links|meta|visual-desktop|visual-mobile|missing|nav|footer|count-pages|count-documents|design|a11y", "reason": "…" }]`.
  They pass, and the report lists them as accepted.

  It writes `qc.json`, `qc.md` (for the customer), `qc.html` (old | new | difference, worst first,
  by template) and `shots/qc/`. It exits 1 unless everything passes. A run stopped by `--budget`
  (20 minutes by default), or without a browser, cannot pass. The browser runs as for compare:
  sandboxed, through the filtering proxy, with `--allow-private` for the new site only. In a Site
  Kit repository, `pnpm qa:launch` refuses a rebuild whose `qc.json` is missing, failing, or for
  another address.

Private, loopback and link-local addresses are refused, and this is checked when connecting.
`--allow-private` is for your own local or intranet sites.
