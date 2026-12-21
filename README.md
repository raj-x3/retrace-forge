# ReTRACE — Precision Calibration Impact Reconstruction & Jira Forge Application

ReTRACE combines two separated experiences:

1. **3D Metrology Laboratory Experience** (`src/scene/*`, `src/components/StoryHudOverlay.tsx`): Interactive architectural 3D facility walk-through with cinematic workstation monitor zoom & blackout transition.
2. **Atlassian Forge Operational Application** (`manifest.yml`, `src/index.ts`, `src/forge/*`, `src/components/app/*`): Jira Project Page Custom UI application for Equipment Registry, Usage Records, Calibration Failure Events, Deterministic Impact Reconstruction, Human Review Workflow, and Jira Issue Traceability.

---

## Architecture Overview

- **Forge Manifest (`manifest.yml`)**: Declares `jira:projectPage` module (`retrace-calibration-impact`), Node.js `nodejs22.x` resolver function (`index.handler`), Custom UI resource (`build/frontend`), and least-privilege scopes (`read:jira-work`, `write:jira-work`, `storage:app`).
- **Forge Backend (`src/index.ts`, `src/forge/resolver.ts`)**:
  - `@forge/resolver` backend handlers enforcing `context.cloudId` and `context.accountId` tenant isolation.
  - `@forge/kvs` persistence (`src/forge/storageDriver.ts`, `src/forge/repository.ts`) storing tenant-scoped workspace state (`tenant:<cloudId>:workspace_v1`).
  - `@forge/api` Jira REST API v3 client (`src/forge/jiraService.ts`) using `api.asUser().requestJira(route\`...\`)` for searching issues, linking provenance comments, and creating Jira investigation issues with Atlassian Document Format (ADF) descriptions.
- **Pure Domain Engine (`src/domain/*`)**:
  - `reconstructionEngine.ts`: Deterministic matching by exact `equipmentId` and inclusive `[affectedPeriodStart, discoveryDate]` bounds, duplicate usage detection, incomplete-evidence flagging without fabricating records, directed React Flow graph layout, and immutable human review audit entries.
  - `validators.ts`: Strict validation for equipment, usage records, calibration failure events, human review decisions, and Jira payloads.
  - `seedData.ts`: Resettable demonstration dataset centered on `CAL-014` (`Digital Bore Micrometer`, 27 matched usage records, 4 evidence artifacts, `INV-044`).
- **Frontend Bridge (`src/services/retraceApi.ts`)**: Automatically invokes `@forge/bridge` (`invoke`) when running inside Jira/Forge Custom UI, and falls back transparently to an explicit **Preview Adapter** (in-memory session repository — never `localStorage` as source of truth, and never fabricating live Jira issue creation) when running inside Google AI Studio preview or standalone Vite dev.

---

## Technology Stack

- **Atlassian Platform**: Atlassian Forge (`nodejs22.x`), `@forge/api`, `@forge/bridge`, `@forge/kvs`, `@forge/resolver`
- **Frontend & UI**: React 19, TypeScript, Tailwind CSS v4, `@xyflow/react` (interactive lineage graph), Lucide Icons, Sonner
- **3D Metrology Experience**: Three.js, `@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing`, GSAP, Motion
- **Build & Tooling**: Vite (`vite.forge.config.ts` for Custom UI `build/frontend`), Node.js native test runner (`tsx --test`)

---

## Screenshots

- `[Screenshot Placeholder: 3D Metrology Laboratory & CAL-014 Liquid Glass Callout]`
- `[Screenshot Placeholder: ReTRACE Investigation Overview & Equipment Registry in Jira]`
- `[Screenshot Placeholder: Interactive Impact Reconstruction Graph & Human Review Inspector]`
- `[Screenshot Placeholder: Live Jira Issue Creation & Provenance Linking]`

---

## Capability Status Matrix

| Capability | Status | Environment Notes |
| --- | --- | --- |
| Equipment Registry (Register, Edit, Detail, Calibration History) | Implemented & tested | Persists via `@forge/kvs` in Forge; in-memory session repository in Preview |
| Operational Usage Records & Duplicate/Missing Evidence Flags | Implemented & tested | Deterministic duplicate & incomplete-evidence checks |
| Calibration Failure Events & Validation | Implemented & tested | 3-group form with date ordering & deviation validation |
| Deterministic Historical Impact Reconstruction Engine | Implemented & unit-tested | Covered by `node:test` suite (`npm test`) |
| Investigation Workspace (Graph, Paginated Table, Timeline) | Implemented & verified | Interactive React Flow lineage graph + inspector |
| Human Review Workflow (`Pending`, `Under Investigation`, `Quarantined`, `Retest`, `Cleared`) | Implemented & tested | Requires reviewer, reason & supporting evidence; writes immutable audit history |
| Jira REST API v3 Search, Link & Issue Creation (`@forge/api`) | Implemented & unit-tested with mocked `requestJira` | Preview shows explicit Preview Adapter status; live execution requires `forge deploy` + Jira site install |

---

## Local Development & Verification

```bash
npm install
npm test          # Runs domain reconstruction, validator, Jira API, and transition unit tests
npm run lint      # Runs TypeScript type-checking (tsc --noEmit)
npm run build     # Builds full AI Studio preview bundle (dist/)
npm run build:forge  # Builds Forge Custom UI bundle (build/frontend/)
```

Append `?app=1` to the local preview URL (`http://localhost:3000/?app=1`) to open the enterprise application shell directly, or click **Launch application** from the 3D laboratory landing page.

## Exporting from Google AI Studio

- Export the workspace via **Download ZIP** or push directly to **GitHub** (`git init && git add . && git commit && git push`).
- Keep `manifest.yml`, `src/index.ts`, `src/forge/`, `src/domain/`, `src/components/app/`, `forge.html`, `vite.forge.config.ts`, and `package.json` intact.
- Follow `FORGE_DEPLOYMENT.md` to register, deploy, and install onto your Jira site for Codegeist 2026 verification.
