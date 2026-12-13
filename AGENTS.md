# @talentgro/form-kit: agent rules

This repo is PUBLIC. Anything committed here can be read by anyone.

- Never commit a key, token, password, internal URL, server name, person's
  name or email, customer data, or business rules. Screen code only.
- Commits use the GitHub noreply address set in this clone's git config,
  never a real email.
- pnpm only. Checks before a PR: `pnpm lint`, `pnpm typecheck`, `pnpm test`,
  `pnpm build` (CI runs the same). The table package lives in
  `packages/data-grid` (its own README and rules); check it with
  `pnpm --filter @talentgro/data-grid lint|typecheck|test|build`.
- Branch + PR into `main`; merge only when CI is green. Name branches in full
  words (`date-picker-keyboard-fix`, not `dpk-fix`).
- The look is approved and final: change it only when the owner asks. The
  form rules are in RULES.md.
- Releases: bump `version`, merge, run the "Publish to npm" workflow (see
  README, "Release"). Never publish from a laptop or with a token.
