# Move a website to Hosait with your own AI agent

The start prompt for moving a website to Site Kit on Hosait with the user's own AI agent (option 2
in `docs/superpowers/specs/2026-12-04-hosait-move-proposal.md`). Hosait's move wizard fills in
`{url}` and `{project}`; a person can fill them in by hand.

Before pasting it, connect Hosait to the agent (Claude Code:
`claude plugin install hosait --marketplace Hosait/claude-plugin`, then `/mcp`, choose hosait and
sign in) and make sure `{project}` is a blank project on hosait.com.

```text
Move the website {url} to Site Kit on Hosait, into the Hosait project "{project}".

1. Check that you have the hosait MCP tools and that get_project_status returns the project
   "{project}". If not, stop and tell me how to connect Hosait first.
2. Make a new repository from the GitHub template Hosait/site-kit, clone it and open AGENTS.md.
3. Follow AGENTS.md from "Before you start" to step 7, in order. If
   .site-builder/<host>/intake.json exists, it holds my answers to site/questions.json: use them
   and ask me only what is missing.
4. Stop and ask me before anything that costs money, before you push, and before the domain
   moves. Never put a password, token or other secret in the chat, the repository or the report.
5. When the site is on its hosait.com address, give me the report, the list of gaps, and the
   move checklist (pnpm kit:dns) with the mail for whoever runs our DNS. I send that mail myself.
```

The agent then works through AGENTS.md: it reads the old site with site-builder, asks the intake
questions, writes the site plan, checks it, publishes on Hosait and prepares the domain switch.
After the move, editors can use their own AI tool on the site through the site MCP
(`docs/prompts/edit-site.md`).
