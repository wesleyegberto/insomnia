@AGENTS.md


# Fork: offline-only, no telemetry

This repository is a fork of Insomnia that runs **fully offline and without telemetry**. Its goals are to work with no network dependency on Insomnia/Kong services and to keep the user's request collections and the values in them (environment variables, secrets, headers, auth, bodies, responses) private, on the user's machine only.

## What the fork removed

- Mandatory login, account session and the cloud mock/login IPC. A local on-disk organization replaces the cloud one.
- Insomnia Cloud Sync, collaboration, presence, and plan/upgrade flows.
- Telemetry: analytics, Sentry and Customer.io.
- The Kong Konnect integration.
- The `insomnia-api` cloud client.
- Git Sync login through GitHub/GitLab OAuth, stored access tokens and the Insomnia-hosted OAuth pages. Git Sync authenticates only through the **native** provider (credentials of the system git: credential manager, SSH agent, `.gitconfig`); the app stores no Git token. Legacy credentials are listed in Preferences > Credentials with a migration to the native credential (`src/main/git/migrations.ts`).

## Rules for any change

- **Never add outbound calls to Insomnia/Kong or third-party services on the app's own behalf**: no analytics, crash reporting, feature flags, update/version checks, remote config, or account/plan lookups. Network traffic must come only from requests the user explicitly sends.
- **Never send collection data, request/response content, environment values or secrets anywhere** (logs, error reports, telemetry events, cloud APIs). Keep them in the local NeDB store; Git sync to a remote the user configured is the only sharing path.
- Do not re-introduce a login wall, account/organization sync, or code that assumes an authenticated Insomnia account.
- Do not re-add Git providers other than `native` (no GitHub/GitLab API or OAuth, no token storage for Git).
- Do not re-add removed packages or integrations. `packages/insomnia-analytics` and `packages/insomnia-api` are leftovers from upstream that this fork has emptied or dropped; if they exist after a merge, they should not be wired back in.
- Don't upload sourcemaps or build artifacts to external services (Sentry etc.) in CI or release workflows.
- Prefer failing closed: if a feature needs the network to a service the fork doesn't control, remove or disable it instead of degrading silently.

## Merging from upstream (`develop`)

When merging upstream, resolve conflicts in favor of the offline/no-telemetry behavior:

- Keep our removal of telemetry, cloud sync, account/login, Konnect and the cloud API client, even when upstream changes those files.
- Upstream features that add telemetry events or cloud calls (for example telemetry for new features) must be merged **without** the telemetry/cloud part; keep the local functionality.
- After a merge, grep for re-introduced network or telemetry usage (`insomnia-analytics`, `insomnia-api`, `Sentry`, `segment`, `customer.io`, `konnect`, `insomniaFetch`) and confirm nothing runs at startup or on user actions.
- Run the validation commands from `AGENTS.md` and the offline smoke tests before considering the merge done.
