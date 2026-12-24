<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->


## Maarif MUN release safety (owner-approved)
- Work on a separate Git branch and an isolated Supabase test project with fictional registration data. Preview deployments must have explicit test-only database credentials. Never fall back to the production database.
- Never send test emails to real participants, use real payment details, alter live registration data, or modify production configuration while developing or testing.
- Test the full affected flow, including mobile, database rules, payment, existing allocations and permissions. Report failures and untested areas honestly.
- Provide a preview link and test report; ask "Do you want me to publish this?" Publish only after the owner explicitly replies "publish".
- Before production release, verify a backup and use backward-compatible migrations. Verify live behaviour after release. Revert failures safely without deleting new registrations or payments.
- Preserve all confirmed/on-hold bookings, reserved delegation seats, prices, payment references, QR passes, attendance and access permissions unless the owner specifically approves a change.
