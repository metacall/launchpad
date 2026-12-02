# MetaCall FaaS Dashboard - TODO

## Snapshot

The dashboard already has a solid frontend base:

- Auth screens, protected routes, and the main app shell are in place.
- Dashboard, deployments list, deployment detail/function tester, logs viewer, settings, plans, and chat routes all exist (logs depend on the FaaS backend; plans and chat are UI-only).
- ZIP deploy and repository deploy flows are wired to backend calls.
- Unit tests and Playwright smoke tests are set up.


## Highest Priority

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

- [ ] Validate ZIP contents more clearly before deploy and surface better errors when `metacall.json` or generated config is wrong.
- [ ] Improve repository deployment feedback for invalid URLs, empty branches, rate limits, and provider-specific failures.
- [ ] Expose more deployment metadata in the detail page, especially environment variables, status history, and richer runtime info.
- [ ] Revisit the plan-to-launchpad logic on the dashboard so plan cards, free tier behavior, and deployment states feel consistent.

## Ui Standardize 

- [ ] Remove dead comments, rough edges, and placeholder copy across the UI.
- [ ] Tighten mobile behavior on deployment and settings screens.
- [x] Standardize loading, empty, and error states so they feel like one product. Shared
      `ErrorState`/`ErrorBanner` primitives and all loading helpers are exported from
      `src/shared/ui/index.ts`; deployments, wizard, repository and detail pages use them.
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

Still open:

- [x] Add a "Local mode — no account" empty state on the Settings page (shipped in #59 via `LocalModeSettings.tsx`)
- [x] Hide or disable the billing/CLI-token panels on Settings in local mode (shipped in #59 via `SettingsPage.tsx`)
- [ ] Add a "FaaS URL" field in Settings that writes to `localStorage['faas_url']`
      (`LS_FAAS_URL_KEY` in `src/shared/constants/index.ts` is read by `api-client.ts`
      but nothing in the UI writes to it yet).
- [ ] Decide what Dashboard plan slots and the Deploy wizard's plan gate should do in
      local mode (currently ungated by `isLocalMode()` anywhere).
- [x] Decide what the Logs page should show when FaaS returns its
      `"TODO: Implement Logs..."` stub instead of real log lines (fixed: FaaS controller reads `logs/app.log`, and `LogsViewer` displays a clean empty state).
