# Ticket 010: Ignore __pycache__ under scripts/ (re-included by !scripts/**)

- **ID**: ticket-010
- **Owner**: unresolved:human
- **Status**: IN_PROGRESS
- **Workflow state**: PUBLICATION
- **Created**: 2026-12-17

## Goal and scope

Fleet defect PLF-29711. The governance unignore block added at the
new-project adoption contains `!scripts/**`. That negation re-includes
`scripts/__pycache__/`, which the general `__pycache__/` rule ignores, so
`git add -A` in a ticket worktree stages `.pyc` files after a test run. In
nlp2cmd this failed the CI-mode scope and budget gates (ticket-047). This
change re-ignores `scripts/**/__pycache__/` right after the negation, as
curllm ticket-028 and nlp2cmd ticket-048 did.

## Acceptance criteria

- [x] AC-01: `.pyc` files under `scripts/` are ignored, and tracked scripts are not.

## Tracking boundary

This directory contains the minimal reviewed intent. Optional participant prose
and raw command logs are not required delivery output.

## Verification

- `git check-ignore -v scripts/__pycache__/x.cpython-312.pyc` matches
  `scripts/**/__pycache__/`.
- `git ls-files scripts | git check-ignore --stdin --no-index` prints
  nothing.
