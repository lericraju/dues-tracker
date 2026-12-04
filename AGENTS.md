# Dues tracker — working agreement

Vite + React + TypeScript dashboard, no backend. All money state lives in a
single `payments` ledger in `src/store.tsx`; the verified monthly totals in
`src/seed.ts` are the source of truth.

Production: https://dues-tracker-six.vercel.app/ (project `dues-tracker`,
`prj_YEmRTu2V5QqHEd6ZRaGPs75eEyTH`). Source: `lericraju/dues-tracker`, `main`.

## Standing rule: every change ships

After finishing any change:

1. Run the build check: `npm run build` — never ship a failing build.
2. Put it on `main`: `npm run sync` (stages, commits, pushes).
3. Deploy it: trigger a production deployment from the new `main` commit.

`git config core.hooksPath .githooks` is set in this clone, so a plain
`git commit` on `main` also pushes automatically — step 2's push side is
automatic, the commit is not.

## Deployment reality (as of 2026-12-04)

The GitHub repository has **no webhooks**, so Vercel does *not* rebuild on push.
The production deployment has to be created explicitly from the pushed commit
(Vercel API `POST /v13/deployments` with `gitSource.repoId=1483467991`,
`ref=main`, `sha=<commit>`, `target=production`).

To make pushes build automatically, connect the repo once in the Vercel
dashboard: Project → Settings → Git → Connect Git Repository. After that, step 3
becomes unnecessary.

## Verifying what is live

Compare the asset hashes in the served HTML with a local build:

```bash
npm run build && ls dist/assets
curl -sS https://dues-tracker-six.vercel.app/ | grep assets/
```

If the filenames match, the live site is serving that exact build (Vite hashes
file contents), and the bytes can be confirmed with `sha256sum` against the
deployed `/assets/...` files.
