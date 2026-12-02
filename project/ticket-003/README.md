# Ticket 003: Ignore vendor oqlts prepare hook in cql-runtime-server Dockerfile

- **ID**: ticket-003
- **Owner**: agent:antigravity
- **Status**: IN_PROGRESS
- **Workflow state**: EDIT
- **Created**: 2026-12-02

## Goal and scope

SESSION_EXECUTION_AUTHORIZATION: Fix `packages/cql-runtime-server/Dockerfile` build failure in `node:22-alpine`:

- `npm ci --prefix /app/vendor/oqlts` executes `@semcod/oqlts`'s `prepare` hook (`bash scripts/install-agent-hosts.sh`), which fails with `exit code 127 (sh: bash: not found)` in `node:22-alpine`.
- Pass `--ignore-scripts` to `npm ci --prefix /app/vendor/oqlts` before `npm run build --prefix /app/vendor/oqlts`.

## Acceptance criteria

- [x] AC-01: `packages/cql-runtime-server/Dockerfile` builds cleanly with vendored `@semcod/oqlts` in `node:22-alpine`.
- [x] AC-02: `./project/governance-check.sh` and `wellman check` pass.

## Tracking boundary

This directory contains the minimal reviewed intent. Optional participant prose
and raw command logs are not required delivery output.
