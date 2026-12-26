# MetaCall FaaS Dashboard - TODO

## Snapshot

The dashboard already has a solid frontend base:

- Auth screens, protected routes, and the main app shell are in place.
- Dashboard, deployments list, deployment detail/function tester, logs viewer, settings, plans, and chat routes all exist (logs depend on the FaaS backend; plans and chat are UI-only).
- ZIP deploy and repository deploy flows are wired to backend calls.
- Unit tests and Playwright smoke tests are set up.


## Highest Priority

- [ ] Rebase/pull upstream `metacall/launchpad` `master` into local fork (local `review` branch is behind upstream `#54`, `#59`, `#77`, `#78`, `#84`, `#85`, `#86`, `#88`, `#89`, `#90`, `#98`, `#100`).
- [ ] Review and merge open upstream PRs to complete Launchpad v1:
  - `#79`: Restore 401 auto-logout after Axios removal
  - `#74`: Startup auth session validation via `GET /validate` (after scoping to auth changes)
  - `#75`: Account hardening & Settings cleanup (remove `handleCancelSubscription` no-op)
  - `#94`, `#95`, `#96`, `#103`, `#104`, `#106`: Open deploy/UI/test fixes (`delete` error handling, monitor deadline, `New Deploy` test locator, branch detection wait, skip empty ZIP configs, mobile responsiveness)
  - `#80`: Updated `docs/06-status-and-issues.md` audit (after syncing merged PRs & billing endpoints)
  - `#47`, `#48`, `#55`: `@metacall/launchpad` CLI wrapper, FaaS proxy, flags, and readiness probe
  - *(Note: PR `#105` / Issue `#62` for `VITE_AUTH_URL` in `.env.example` can be closed as won't-fix, matching `#63`.)*
- [ ] Align the auth story. The app stores auth in `localStorage`, while `VITE_FAAS_TOKEN` still appears in config and docs. Pick one clear development and runtime strategy.
- [x] Clean up the API layer. `src/lib/api/index.ts` now cleanly re-exports from `../api-client` (matching `@/lib/api-client`).
- [x] Make the README match reality. Setup, structure, scripts, and test counts are synced with the actual codebase.

## Product Gaps

- [ ] Finish the plan and billing flow. `PlanPage` is still a UI-only checkout experience with no real payment or subscription integration.
- [ ] Replace the simulated support chat with a real backend or assistant integration.
- [x] Wire real settings actions for password update (`api.changePassword`), CLI token refresh (`api.refresh`), and billing history (`api.listSubscriptionsDeploys`).
- [ ] Wire or remove remaining Settings no-ops: `handleCancelSubscription` only re-fetches data and `handleDeleteAccount` only clears `localStorage` and logs out.
- [x] Add a clear success/progress state after deployment (`DeploymentProgressCard` + `useDeploymentMonitor` show building, ready, and failed states).

## Deployment Flow Improvements

- [x] Validate ZIP contents more clearly before deploy, redact secrets/paths in errors, and guard duplicate submissions (shipped upstream in `#54`).
- [ ] Improve repository deployment feedback for invalid URLs, empty branches, rate limits, and provider-specific failures.
- [ ] Expose deployment environment variables and richer runtime info in the detail page Config panel (blocked on `metacall/faas` `/api/inspect` + `@metacall/protocol` `Deployment` type — Issue `#53`).
- [ ] Revisit the plan-to-launchpad logic on the dashboard so plan cards, free tier behavior, and local-mode slots (`isLocalMode()`) feel consistent.

## Ui Standardize 

- [ ] Remove dead comments, rough edges, and placeholder copy across the UI.
- [x] Add mobile tab navigation on the deployment detail page (shipped upstream in `#54`).
- [ ] Tighten mobile behavior on remaining settings/wizard screens.
- [x] Standardize loading, empty, and error states so they feel like one product (shipped upstream in `#85`; error dismissal & polling banners further fixed in `#98` and `#100`).
- [ ] Add lightweight toast or banner feedback for save, deploy, delete, and retry actions.

## Testing

- [x] Expand unit coverage beyond shared UI primitives (18 files, 127 tests covering `api-client`, `runtime`, `useAuth`, auth pages, dashboard, deployments, wizards, and settings).
- [ ] Add unit tests for `useLogs` / `LogsViewerPage` and `AppRouter` route guards.
- [ ] Grow Playwright coverage from smoke tests into full user journeys (including deploy create/delete and logs once backend supports it).
- [ ] Add a stable mock strategy for backend-dependent UI flows so tests do not rely on a live FaaS server for basic confidence.

## Repo Hygiene

- [x] Keep generated artifacts out of commits. `dist/`, `playwright-report/`, and `test-results/` are excluded in `.gitignore`.
- [x] Add a short contributor workflow for install, run, unit tests, and smoke tests.
- [x] Normalize naming and structure in docs so `Dashboard/` paths, scripts, and env usage are easy to follow.

## Local Triad / Launchpad Support

Part of the `metacall/faas` + `metacall/deploy` + `metacall/launchpad` local packaging
effort. Details: https://github.com/metacall/launchpad/issues/28. Full plan:
`../../Launchpad packaging implementation/LAUNCHPAD_LOCAL_MODE_PLAN.md`.

Shipped in #32 (`src/app/config/runtime.ts`, `src/app/config/env.ts`, `src/main.tsx`):

- [x] `main.tsx` bootstrap step fetches `/__launchpad/config` before the app renders.
- [x] FaaS URL resolution chain: launchpad config → `localStorage['faas_url']` →
      `VITE_FAAS_URL` → same-origin.
- [x] A 404/error/non-JSON response on `/__launchpad/config` falls through silently to
      today's behavior.
- [x] `localStorage['faas_token']` is seeded to `'local'` when runtime config says
      `mode: 'local'`, and only if no token is already stored (never overwrites a real
      login).
- [x] The hosted dashboard skips the config fetch entirely when the origin is
      `dashboard.metacall.io`, so its startup is unaffected.
- [x] The `/login` redirect is effectively skipped in local mode — not by changing
      `AppRouter.tsx`, but because `useAuth` (`src/features/auth/hooks/useAuth.tsx`)
      treats `isLocalMode()` as already signed in, so the route guard never redirects.

Still open / upstream sync status:

- [x] Add a "Local mode — no account" empty state on the Settings page (`LocalModeSettings.tsx`, shipped upstream in `#59`).
- [x] Hide or disable the billing/CLI-token panels on Settings in local mode (`SettingsPage.tsx`, shipped upstream in `#59`).
- [x] Add a "FaaS URL" field in Settings that writes to `localStorage['faas_url']` (shipped upstream in `#77`).
- [ ] Decide what Dashboard plan slots and the Deploy wizard's plan gate should do in
      local mode (currently ungated by `isLocalMode()` anywhere).
- [ ] Implement real logs in `metacall/faas` (`faas/src/controller/logs.ts` currently returns `"TODO: Implement Logs..."` on `master`/`config`; Launchpad Issue `#51`).
- [ ] Publish `@metacall/launchpad` CLI wrapper to npm (Issue `#44`, PRs `#47`, `#48`, `#55`).
