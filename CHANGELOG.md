# Changelog

All notable changes to this package are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/).

## 0.1.2 - 2026-12-09

### Fixed

- `write-intent` now ships the intent template in its own `references/`, so it works after a `--global` install or in a repository where `init` never ran. A test keeps the copy identical to `templates/intent.md`.

## 0.1.1 - 2026-12-09

### Added

- `write-intent`: grills a raw request into an intent. Every node of the grill is one of eleven intent mindsets. The author writes the problem, harm, outcomes and constraints in their own words; sub-agents gather the evidence, with provenance; the grill stops only when its frontier is empty, the twelve-question checklist passes, and the author confirms.
- `review-intent`: runs the twelve-question checklist on an existing intent and writes one comment per "no", citing the mindset and the smell. It never edits the intent.
- `add` also installs the skills a named skill reads from (`grill-me` brings `grilling`, `review-intent` brings `write-intent`).

### Changed

- `templates/intent.md` is now intent template v0.3: outcomes required, the approach reduced to an optional one-line "First instinct", and new sections for measured frequency, edge cases and "Settled in review".
- `sdlc-to-spec` points to `write-intent` for writing intents.
- The README is rewritten for first-time readers, and links the article that explains the method.

## 0.1.0 - 2026-12-09

First release.

### Added

- 15 Claude Code skills, grouped by layer:
  - specification and planning: `grilling`, `grill-me`, `sdlc-to-spec`, `sdlc-plan`, `plan-to-tickets`;
  - orchestration: `build-layer`, `integrate`;
  - execution: `build-pr`, `fix-ci`, `resolve-review`;
  - verification: `prove-tests-fail` (with `red-on-base.mjs`), `sibling-paths`, `verify-on-preview`;
  - delivery: `pr-description`, `pr-code-summary`.
- `factory.config.json` and its JSON schema. Every project fact a skill needs (tracker, branches, labels, check commands, document paths, limits, roles, gates) is read from the config instead of being hard-coded.
- A PreToolUse guard hook that reads protected paths, generated paths and forbidden commands from the config. It fails open, and it turns "ask" into "deny" in cloud sessions.
- Templates: intent, spec, plan, decision log, layer map, merge strategy, review resolution, issue-tracker guide and verification playbook.
- The `too-big4-the-loop` CLI, with no runtime dependencies: `init`, `init --global`, `add`, `list` and `update`, plus `--dry-run`, `--force` and `--yes`. It never deletes a file and never overwrites one without `--force`. Installed files are tracked with hashes in `.claude/.factory-manifest.json`.
- Examples: an end-to-end walkthrough, extra guard rules, and the production-replay pattern.
