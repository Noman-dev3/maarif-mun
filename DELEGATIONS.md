# Maarif MUN institutional registration

Candidate for Noman-dev3/maarif-mun at 4c7cd66993740ec5dc1a6e36d78c3cdd1903b8bd. The patch also synchronises the previously deployed Secretariat mail changes. Apply on a development branch with git apply --check followed by git apply. No real records, credentials or deployment configuration are included.

## Validation

Run from the project root with Node 22 or later, npm ci and test-only dependencies pg and jsdom. Use an empty disposable PostgreSQL cluster on loopback port 56437 with postgres as database and user. The database test creates roles, simplified fixtures and an admin stub. Never run it against an existing service.

```sh
node tests/teams-db.cjs
node tests/team-flow.cjs
node tests/team-ui.cjs
node tests/team-admin.cjs
npx eslint components app lib
npm run build -- --webpack
```

The flow tests substitute storage, email, auth and database responses. UI tests use a simulated DOM. PostgreSQL tests use the actual migration and concurrent connections. The separate Vercel demonstration has sample data only and must never be promoted.

## Integrated deployment still required

Use an isolated Supabase staging environment with the current production schema, synthetic committee content, test inboxes, private receipt storage and test accounts with MFA. Take a schema and data backup before release. Apply only the new teams migration to the current schema. Deploy payment, admin and register with their shared files and existing gateway settings. Set the preview Supabase URL and publishable key explicitly because defaults point to production. Verify real OTP, mail delivery, receipt privacy, staff and anonymous access, concurrent booking, cancellation, cash and bank confirmations, CSV export and responsive layout on devices. Check both legacy workflows and the hold timer. Only after staging passes, repeat against production and release the full frontend.

## Operating rules and recovery

One registration holds one fee. Seven participant rows share its reference through registration_id. Counts use seven participants and CSV lists the amount only on the first row. Cancellation releases seats and leaves verified gross payments recorded. Refunds require separate reconciliation. The two-team cap uses the normalised campus name. Duplicate checks use student numbers or name, age and campus. Verify identities against school records. Spelling differences can evade matching and namesakes can collide.

A team receipt awaits manual verification and the original hold deadline still applies. Review promptly. If an issue appears, run supabase/rollback/pause_delegations.sql to block new group inserts. Keep the ledger, seat checks and team-aware admin and payment services in place for existing groups. Before any teams exist, reverting to the previous Vercel deployment and previously deployed functions is also possible with the additive schema retained. Never drop the ledger or restore an older snapshot over registrations received since release.
