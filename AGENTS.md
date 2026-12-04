# Dues tracker — working agreement

Vite + React + TypeScript dashboard, no backend. All money state lives in a
single `payments` ledger in `src/store.tsx`; the verified monthly totals in
`src/seed.ts` are the source of truth.

Production: https://dues-tracker-six.vercel.app/ (project `dues-tracker`,
`prj_YEmRTu2V5QqHEd6ZRaGPs75eEyTH`). Source: `lericraju/dues-tracker`, `main`.

## Standing rule: every change ships

After finishing any change:

1. Put it on `main`: `npm run sync` — it runs `npm run build` first and refuses
   to commit when the build fails, then commits and pushes.
2. That push deploys itself: `.github/workflows/deploy.yml` builds the commit
   on GitHub Actions and deploys it to Vercel production.

`git config core.hooksPath .githooks` is set in this clone, so a plain
`git commit` on `main` also pushes automatically — the hook does not run the
build, so prefer `npm run sync` for real changes.

## How deploys happen (as of 2026-12-04)

The Vercel project is **not** connected to the GitHub repo (no repo webhook, no
`link` on the project), so Vercel itself does not react to pushes. Instead,
`.github/workflows/deploy.yml` runs on every push to `main`:

- `npm ci` → `npm run build` — a failing build ends the job, nothing deploys.
- then `vercel deploy --prod` for that exact commit, using the repository secret
  `VERCEL_TOKEN` and the project's `VERCEL_ORG_ID` / `VERCEL_PROJECT_ID`.

Until `VERCEL_TOKEN` exists the workflow still builds and then skips the deploy
with a warning in the run log. Add the secret once under
Settings → Secrets and variables → Actions; a token from
<https://vercel.com/account/tokens> scoped to the `pablos-projects-335f1f26`
team is enough.

Alternative (no secret at all): connect the repo in the Vercel dashboard
(Project → Settings → Git → Connect Git Repository). Then Vercel builds on push
by itself and the workflow's deploy step is redundant.

## Verifying what is live

Compare the asset hashes in the served HTML with a local build:

```bash
npm run build && ls dist/assets
curl -sS https://dues-tracker-six.vercel.app/ | grep assets/
```

If the filenames match, the live site is serving that exact build (Vite hashes
file contents), and the bytes can be confirmed with `sha256sum` against the
deployed `/assets/...` files.
