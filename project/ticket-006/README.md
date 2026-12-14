# Ticket 006: Align cql-runtime-server keepAliveTimeout above 630s nginx upstream

- **ID**: ticket-006
- **Owner**: agent:agy
- **Status**: IN_PROGRESS
- **Workflow state**: EDIT
- **Created**: 2026-12-14
- **Authorization**: SESSION_EXECUTION_AUTHORIZATION (explicit user instruction to prepare keepAliveTimeout fix for c2004-oql-runtime / oqlos/cql)

## Goal and scope

Set `server.keepAliveTimeout` (default `650000` ms, configurable via `OQL_RUNTIME_KEEPALIVE_TIMEOUT_MS`) and `server.headersTimeout` (strictly greater than `keepAliveTimeout`, default `660000` ms) in `packages/cql-runtime-server/src/server.ts` so Node.js does not reap idle upstream sockets after 5 seconds before `connect-scenario` nginx (`keepalive_timeout 630s`).

## Acceptance criteria

- [x] AC-01: `createOqlRuntimeServer()` sets `server.keepAliveTimeout` >= `650000` ms by default and `server.headersTimeout > server.keepAliveTimeout`, with positive integer env overrides via `OQL_RUNTIME_KEEPALIVE_TIMEOUT_MS` and `OQL_RUNTIME_HEADERS_TIMEOUT_MS`.
- [x] AC-02: `packages/cql-runtime-server` unit and HTTP keep-alive tests plus `./project/governance-check.sh` pass.

## Tracking boundary

This directory contains the minimal reviewed intent. Optional participant prose
and raw command logs are not required delivery output.
