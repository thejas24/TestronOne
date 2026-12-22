# Testron ONE - GitHub Copilot instructions

This repository is shared by several AI agents (Claude Code, Codex, GitHub Copilot).
The single shared rulebook is [AGENTS.md](../AGENTS.md). Read it first and follow it.

Essentials (details in AGENTS.md):
- Live checkpoint: `docs/specifications/SESSION_HANDOVER.md`. Update it in place at the end of each work session.
- All new documentation, decisions and status go under `docs/specifications/`.
- `docs/00-discovery` to `docs/06-planning` are FROZEN references. Never create, edit, rename, move or delete files there.
- Spec-first: register a feature in its module `SCREEN_REGISTRY.md` and get owner approval before writing frontend or backend code.
- Never touch real or preserved databases (`*.sqlite`), credentials, `.env`, production systems, or commit/stage/deploy without explicit owner approval.
- Preserve entity isolation, authorization, audit and quotation-revision integrity.
- Run affected tests first (`npm run quality` is the standard gate); never weaken tests to pass.
- Owner and approver: Thejas Dharmaraj.
