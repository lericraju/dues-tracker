# Dues tracker — working agreement

Vite + React + TypeScript dashboard, no backend. All money state lives in a
single `payments` ledger in `src/store.tsx`; verified monthly totals in
`src/seed.ts` are the source of truth.

## Standing rule: every change ships

This project is deployed from `main` to Vercel (production alias
https://dues-tracker-six.vercel.app/). Any committed change on `main` triggers a
rebuild.

After finishing any change:

1. Run the build check: `npm run build`
2. Publish it: `npm run sync` (stages, commits, pushes to `main`)

`git config core.hooksPath .githooks` is set in this clone, so a plain
`git commit` on `main` also pushes automatically.

Do not push to `main` with a failing build — Vercel would keep serving the last
good deployment while the new one errors.
