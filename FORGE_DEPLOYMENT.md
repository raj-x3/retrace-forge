# Atlassian Forge Deployment Guide — ReTRACE (Codegeist 2026)

This guide covers everything required to package, register, deploy, install, and verify **ReTRACE** as a native Atlassian Forge **Jira Project Page** application after exporting the repository from Google AI Studio.

---

## 1. Required Prerequisites

- **Node.js**: Version `20.x` or `22.x` LTS (matching `app.runtime.name: nodejs22.x` in `manifest.yml`).
- **Package Manager**: `npm` (included with Node.js) or `bun` (`bun.lock` is included; `npm install` generates `package-lock.json` on first install).
- **Atlassian Cloud Site**: An Atlassian developer/sandbox site with **Jira Cloud** enabled (`https://<your-site>.atlassian.net`) where you have Jira Admin / App Installation privileges.
- **Atlassian API Token**: Needed for `forge login` (generated from [id.atlassian.com/manage-profile/security/api-tokens](https://id.atlassian.com/manage-profile/security/api-tokens)).
- **Docker (Optional)**: Only needed if you plan to run `forge tunnel` locally for live debugging.

---

## 2. Forge CLI Installation

Install the official Atlassian Forge CLI globally and verify it is available:

```bash
npm install -g @forge/cli
forge --version
```

---

## 3. Forge Login

Authenticate the CLI with your Atlassian account email and API token:

```bash
forge login
forge whoami
```

If using an environment-based token in CI or headless shells, export `FORGE_EMAIL` and `FORGE_API_TOKEN` before running Forge commands.

---

## 4. App Registration Instructions

`manifest.yml` ships with a placeholder `app.id` (`ari:cloud:ecosystem::app/00000000-0000-0000-0000-000000000000`). Register the app under your Atlassian developer account before deploying:

```bash
forge register
```

When prompted:
- Enter an application name (for example, `ReTRACE Calibration Impact`).
- `forge register` writes your real `ari:cloud:ecosystem::app/<uuid>` directly into `manifest.yml`.

Confirm `manifest.yml` contains:
- Module: `jira:projectPage` (`key: retrace-calibration-impact`, `resource: main`, `resolver.function: resolver`)
- Backend handler: `function` (`key: resolver`, `handler: index.handler` -> `src/index.ts`)
- Custom UI resource path: `resources` (`key: main`, `path: build/frontend`)
- Permissions scopes: `read:jira-work`, `write:jira-work`, `storage:app`
- Runtime: `nodejs22.x`, `memoryMB: 256`

---

## 5. Build and Lint Commands

Install dependencies, run unit tests, type-check, build the Custom UI bundle into `build/frontend`, and validate the Forge manifest:

```bash
npm install
npm test
npm run lint
npm run build:forge
forge lint
```

Verify the Custom UI build output exists and contains no external CSP dependencies:

```bash
ls -la build/frontend
ls -la build/frontend/assets
```

Expected files:
- `build/frontend/index.html` (referenced by `resources[0].path: build/frontend` in `manifest.yml`)
- `build/frontend/assets/forge-*.js` and `.css` (uses `@forge/bridge` directly with zero browser preview adapter code and no external font/stylesheet links).

---

## 6. Development Deployment

Deploy the backend resolver (`src/index.ts`) and Custom UI assets (`build/frontend`) to Atlassian's default `development` Forge environment:

```bash
forge deploy -e development
```

Check deployment status and recent logs at any time:

```bash
forge environments list
forge logs -e development
```

---

## 7. Jira Installation

Install the deployed app onto your Atlassian Jira Cloud site:

```bash
forge install --product jira --environment development
```

When prompted:
1. Select **Jira** as the product.
2. Enter your site URL (e.g., `your-site.atlassian.net`).
3. Review and approve the requested scopes (`read:jira-work`, `write:jira-work`, `storage:app`).

Whenever you change `manifest.yml` permissions or modules in later iterations, run:

```bash
forge deploy -e development
forge install --upgrade --product jira --environment development
```

---

## 8. Testing Instructions

### A. Automated Unit & Contract Tests (Local)

Run the deterministic reconstruction, repository persistence/reset, resolver authorization, and Jira REST API v3 contract tests:

```bash
npm test
```

This executes:
- `src/domain/reconstructionEngine.test.ts` — exact `equipmentId` + inclusive date window matching, duplicate detection, missing-evidence flagging, human review audit trail.
- `src/forge/jiraService.test.ts` — Jira REST API v3 `POST /rest/api/3/issue` ADF payload, `GET /rest/api/3/search/jql` JQL sanitization, `POST /rest/api/3/issue/{key}/comment`, HTTP 401/403/200-without-key rejection.
- `src/forge/repository.test.ts` — safe `CAL-014` / `INV-044` seed initialization, `cloudId` tenant isolation, and non-destructive `resetDemoData()` preserving user-created records.
- `src/forge/resolver.test.ts` — server-side rejection of unauthorized contexts missing `cloudId`/`accountId` and malformed RPC payloads.

### B. Live Jira End-to-End Verification (Inside Installed Jira Site)

Live Jira REST API integration (`@forge/api`) can only be verified inside an installed Forge app on Jira Cloud:

1. Open any Jira project on your installed site and click **ReTRACE Calibration Impact** in the left project sidebar.
2. **Verify Forge Runtime & Context**:
   - Confirm the top header displays **`Forge Jira Context`** (never `Preview adapter`), your Jira project key, and your Atlassian user label.
3. **Verify `@forge/kvs` Persistence & Demo Isolation**:
   - Confirm seeded `CAL-014` and `INV-044` records appear marked **`Demo seed`**.
   - Open **Equipment -> Register equipment**, create a new instrument (e.g., `CAL-501`, marked **`Live record`**), then refresh the Jira browser tab. Confirm `CAL-501` persists from `@forge/kvs`.
   - Click **Reset demo -> Reset demo data**. Confirm `INV-044` / `CAL-014` reset cleanly while `CAL-501` remains intact.
4. **Verify Live Jira Search (`read:jira-work`)**:
   - Open **Evidence**, enter a search term or existing issue key in **Search & Link Existing Jira Issue**, and click **Search Jira**.
   - Confirm real issues from your Jira project are returned (`GET /rest/api/3/search/jql`).
5. **Verify Live Jira Issue Creation (`write:jira-work`)**:
   - Under **Create Jira Investigation Issue**, verify the project key matches a project where your Atlassian account has **Create Issues** permission, select affected records, and click **Create Jira issue**.
   - Confirm the status banner reports **`Verified Jira issue <PROJECT>-<NUMBER> via Forge Jira REST API v3`** (`verified: true`, HTTP `201`), open `<PROJECT>-<NUMBER>` in Jira, and confirm the Atlassian Document Format (ADF) description lists the equipment ID, affected period, and matched usage records.
6. **Verify Live Jira Linking & Provenance Comment (`write:jira-work`)**:
   - Paste an existing issue key from your project into **Jira issue key**, optionally enter a record code (e.g., `WO-4839`), and click **Link to investigation**.
   - Confirm a provenance comment is appended to that Jira issue (`POST /rest/api/3/issue/{key}/comment`) and the link badge shows **`● Verified Jira`**.
7. **Inspect Backend Logs**:
   ```bash
   forge logs -e development --since 15m
   ```
   Confirm zero unhandled exceptions or authorization errors.

---

## 9. Troubleshooting

| Symptom | Likely Cause | Fix |
|---|---|---|
| `forge deploy` fails on missing `build/frontend` | `npm run build:forge` was not run or `vite.forge.config.ts` output was cleaned | Run `npm run build:forge` and verify `build/frontend/index.html` exists before `forge deploy`. |
| `forge deploy` complains about `app.id` `00000000-...` | App has not been registered with Atlassian | Run `forge register` so the CLI writes your real ARI into `manifest.yml`. |
| `403 Forbidden` when searching or creating Jira issues | Missing Jira project permission for the logged-in user, or manifest scope upgrade not applied | Verify user has `Browse Projects` / `Create Issues` / `Add Comments` in that Jira project, and run `forge install --upgrade --product jira`. |
| `401 Unauthorized` from resolver | Browser cache or missing Atlassian session context | Reload the Jira project page; verify `resolveTenantContext` receives `cloudId` and `accountId` in `forge logs`. |
| Blank Custom UI screen or CSP console error | Stale build artifact or external script/font reference | Ensure `forge.html` has no external `<link>` tags, run `npm run clean && npm run build:forge && forge deploy`. |
| `413` / KVS size limit error on large tenants | `@forge/kvs` single-key value limit (~240 KiB) approached on high-volume logs | Archive older closed investigations or migrate `RetraceRepository` from single-key tenant blob to Forge Custom Entity Store (`@forge/kvs` entity/query API). |

---

## 10. Production Deployment Considerations

- **Deploy to Staging & Production Environments**:
  ```bash
  npm test
  npm run lint
  npm run build:forge
  forge lint
  forge deploy -e staging
  forge install --product jira --environment staging
  # After staging verification:
  forge deploy -e production
  forge install --product jira --environment production
  ```
- **Data Residency & Tenant Isolation**: `RetraceRepository` namespaces every `@forge/kvs` key by the authenticated Atlassian `cloudId` (`tenant:<cloudId>:workspace_v1`). Forge KVS data stays within Atlassian's Forge-hosted storage boundary ("Runs on Atlassian" compatible with zero external egress in `manifest.yml`).
- **Per-Key KVS Capacity**: The current KVS driver stores each tenant's workspace document under one key (`tenant:<cloudId>:workspace_v1`). For enterprise plants accumulating hundreds of thousands of usage logs per site, partition usage logs by collection/entity key using `@forge/kvs` Custom Entities.
- **Jira Permission Enforcement**: All Jira REST API calls run via `api.asUser().requestJira(...)`, enforcing each user's live Jira project permissions rather than elevating privileges with `asApp()`.
- **Non-Destructive Demo Mode**: Seeded `CAL-014` / `INV-044` records are tagged `isDemoData: true`; triggering **Reset demo** restores only the seeded demonstration items and preserves all real equipment, usage logs, failure events, investigations, and Jira links created by operators.
