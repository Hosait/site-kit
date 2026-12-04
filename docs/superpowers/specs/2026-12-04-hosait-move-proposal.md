# Proposal for Hosait: two ways to start a move, the domain switch, and AI editing afterwards

Status: proposal for Bjørn (Hosait). Nothing in Hosait is changed by Site Kit; this lists what
Hosait could add, and what Site Kit already gives it. Written 2026-12-04.

## What Site Kit has now

| Part | Where |
|---|---|
| Assessment with counts and page templates | `site-builder assess` → `assess.json`: `estimates` (pages per language, articles, documents, images, media size) and `site.templateList` (each layout with its role, page count and an example) |
| Templates named in the report, mapped once, imported as «Sidemaler» | `extract`, `report`, `map`; `pageTemplates` in the site plan |
| Intake answers before the agent starts | `.site-builder/<host>/intake.json` with answers to `site/questions.json` by id (AGENTS.md step 3) |
| Start prompt for the user's own agent | `docs/prompts/move-site.md`, with `{url}` and `{project}` |
| DNS before the switch: provider, zone contact, registrar, records that change and stay, CAA, TTL, checklist, mail to the DNS admin | `pnpm kit:dns` and «Flytteliste» in the admin (`src/lib/move/`) |
| The site MCP for editing afterwards | `/api/mcp` with personal keys («Nøkler for AI-verktøy»), drafts only; `docs/prompts/edit-site.md` |

## 1. Hosait runs the move (with Hosait's AI, billed)

1. The wizard asks for the old address and runs the same check as today (`get_project_status`
   readiness, spec 2026-11-15 §1b). It then runs `site-builder assess` in a sandbox and shows the
   price before anything else runs. Suggested units, all in `assess.json`: page layouts to map
   (`site.templateList.length`), pages to import (`estimates.largestLanguagePages`, times the
   number of languages), articles and documents (`estimates.articles`, `estimates.documents`),
   and media to move (`estimates.mediaBytes`). The user accepts the price, or chooses option 2.
2. The wizard asks the intake questions (`site/questions.json`, which the kit validates) and
   writes the answers to `.site-builder/<host>/intake.json`, so the agent asks nothing twice.
3. An agent in Hosait's sandbox makes the repository from the `Hosait/site-kit` template and
   follows AGENTS.md. Every step exits with a code and writes JSON, so the run can stop at the
   first failure and show it. The user reviews `report.md` and `map.html` (one example page per
   template) before the import.
4. Hosait meters the model calls of the run against the accepted price and stops when it is
   reached, as «Beskriv endringen» stops at `monthlyBudgetUsd`.

Open: who pays a run that fails half-way; whether a person at Hosait reviews the result before the
user sees it.

## 2. The user's own agent does the move

1. Wizard step 4 shows `docs/prompts/move-site.md` with `{url}` and `{project}` filled in, next to
   the connect commands Hosait already shows (`backend/ai-tools.js`).
2. The step waits for the agent-connected gate (§1b of the 2026-11-15 spec) before it lets the
   user go on, so the agent has the hosait tools when the prompt starts.
3. Optional: the wizard writes `intake.json` here too, from the same questions as option 1.

## 3. The domain switch

- **Expose the record targets.** `get_project_status` returns, per domain under Settings →
  Domains, the records Hosait wants (`@ A <address>`, `www CNAME <host>`) and whether each is
  verified. Then `kit:dns --target …` and «Flytteliste» fill the mail to the DNS admin with real
  values instead of a placeholder.
- **Link to the checklist.** Settings → Domains links to the site's `/admin/globals/move-checklist`
  for a Site Kit project, where the user sees what changes, what must stay (MX, SPF, DKIM, DMARC)
  and the mail to send.
- Nothing else: the kit switches to production by itself once the domain is verified and served.

## 4. AI editing after the move

- `get_project_status` gives the site's MCP address (`<origin>/api/mcp`) in `nextSteps` for a
  Site Kit project whose `site/config.ts` has `mcp.enabled`, with a pointer to «Nøkler for
  AI-verktøy» in the site's admin. Hosait holds no key: the editor makes one in the site's admin.
- A skill «Rediger nettstedet» in Hosait's plugin next to `hosait-sites`, with the prompt from
  `docs/prompts/edit-site.md` and the flow: read, change as a draft, submit for approval.
- Hosait does not pass MCP calls on to the site (option (c) in the 2026-11-15 spec): it would hold
  a write credential for every site.

## Questions for Bjørn

1. Is the price from `assess.json` (option 1) something Hosait wants to bill on, and in which units?
2. Can `get_project_status` carry the domain record targets and the site MCP address?
3. Where in the wizard should `intake.json` be written: into the new repository's first commit,
   or handed to the agent's sandbox?
