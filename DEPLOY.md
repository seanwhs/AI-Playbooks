# Deploying AI Playbooks

The site is a pure static build — no server, no secrets. The canonical target is **GitHub
Pages**, deployed by `.github/workflows/deploy.yml` after all ten verification gates pass.

## GitHub Pages (project site, `https://<user>.github.io/<repo>/`)

1. Push this repository to GitHub (branch `main`).
2. In the repo: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Push (or run the **Deploy** workflow manually via *Actions → Deploy → Run workflow*).
4. The workflow runs: `npm ci → typecheck → lint → test → build → bundle-size → deploy`.

### `VITE_BASE_PATH`

Project pages serve the site under `/<repo>/`, so the build must know its base path. The
workflow sets it for you:

```yaml
- run: npm run build
  env:
    VITE_BASE_PATH: /${{ github.event.repository.name }}/
```

Building locally for a project site:

```bash
VITE_BASE_PATH=/my-repo/ npm run build
```

For user/org pages (`<user>.github.io`) or local preview, leave it unset (`/`).
`vite.config.ts` resolves `base: process.env.VITE_BASE_PATH || '/'`.

### Routing notes

The app uses `HashRouter` (§2), so nested routes work on Pages without server rewrites and
there are no 404 edge cases on refresh. Deep links take the form

```
https://<user>.github.io/<repo>/#/lessons/context-compaction?step=4
```

and the spec form `…/<repo>/?lesson=context-compaction&step=4` is rewritten into the hash
router by an inline script in `index.html`. `public/404.html` additionally routes raw path hits
into the app's `NotFound` screen with the attempted path preserved.

## Optional Clerk auth (`VITE_AUTH_ENABLED=true`)

Auth is **disabled by default** and 100% of learning content stays public either way; only
personal Notes/Bookmarks would ever be gated.

1. `npm install @clerk/react` (the single documented license-policy exception, §2.2).
2. Set environment variables at build time:
   ```bash
   VITE_AUTH_ENABLED=true
   VITE_CLERK_PUBLISHABLE_KEY=pk_live_…
   ```
3. Wrap the root in `<ClerkProvider publishableKey={…}>` behind the same env flag and
   lazy-load it so disabled builds carry zero Clerk overhead (see `src/lib/env.ts`, which
   already centralizes the flag).
4. **Failure mode (§4.1/§10):** if Clerk fails to initialize, the app renders in anonymous mode
   with the non-blocking banner *"Sign-in unavailable — learning content remains fully
   available."* (rendered by `AppShell` when the flag is on).

## Local production preview

```bash
npm run build
npx vite preview          # serves dist/ locally
```

Use `VITE_BASE_PATH=/` for local previews so asset URLs resolve.

## Custom domains

Add a `CNAME` file to `public/` with your domain, point DNS at Pages, and keep
`VITE_BASE_PATH=/` (custom domains serve from the root).

## Deployment checklist

- [ ] All ten gates green on `main` (`npm run verify` locally first).
- [ ] Pages source set to **GitHub Actions**.
- [ ] `VITE_BASE_PATH` matches the serving root (workflow default handles project sites).
- [ ] Snapshot files (`tests/__snapshots__/`) committed — any scene change must update them in
      the same PR (Gate V6).
