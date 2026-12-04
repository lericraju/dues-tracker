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

## How deploys happen

Vercel's own Git integration cannot be used here: the Vercel account's GitHub
app installation is authorised to a different GitHub identity than the repo
owner, so `POST /v9/projects/<id>/link` answers
`To link a GitHub repository, you need to install the GitHub integration first`
for `lericraju/dues-tracker` even with the app installed and the repo added on
the GitHub side. Do not re-litigate this; the token route below is the working
path.

`.github/workflows/deploy.yml` runs on every push to `main` and deploys exactly
once (Vercel never rebuilds what Actions produced):

- `npm ci` → `vercel pull` → **`vercel build --prod`** — the single build; a
  failure ends the job and nothing is uploaded.
- `vercel deploy --prebuilt --prod` uploads that build as production.

Auth is the repository secret `VERCEL_TOKEN` (plus `VERCEL_ORG_ID` /
`VERCEL_PROJECT_ID` in the workflow), which is configured: a push to `main`
deploys production on its own with no manual step. Without the secret the job
only warns and stops, so nothing deploys. Rotate it by creating a new token at
<https://vercel.com/account/tokens> scoped to `pablos-projects-335f1f26` and
replacing the secret.

Verify a push deployed by checking that a production deployment exists for that
commit SHA and is `READY` / `PROMOTED`, then compare asset hashes as below.

## Verifying what is live

Compare the asset hashes in the served HTML with a local build:

```bash
npm run build && ls dist/assets
curl -sS https://dues-tracker-six.vercel.app/ | grep assets/
```

If the filenames match, the live site is serving that exact build (Vite hashes
file contents), and the bytes can be confirmed with `sha256sum` against the
deployed `/assets/...` files.
