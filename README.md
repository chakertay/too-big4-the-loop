# too-big4-the-loop

Claude Code skills for running software delivery as a pipeline of agents with
people at the gates. Work moves through **intent → spec → plan → tickets →
verified pull requests**. People decide in a few places: they accept the
intent, the spec and the plan, approve review verdicts, and review and merge
each PR. Agents do the work in between, and every claim they make comes with
evidence a reviewer can check.

> Read the write-up of the method: [When the feature is too big for the loop](https://chakertayeb.vercel.app/blog/when-the-feature-is-too-big-for-the-loop).

The package installs the skills, a guard hook that blocks the mistakes agents
keep making, and the document templates the skills read and write. One config
file, `factory.config.json`, holds your project's facts (tracker, branches,
check commands, paths, limits), so the skills themselves stay generic.

## Quickstart

```bash
npx too-big4-the-loop init
```

`init` asks a few questions: base branch, protected branches, tracker, check
commands. Then it writes:

| Where | What |
| -- | -- |
| `.claude/skills/` | the skills |
| `.claude/hooks/guard.cjs` | the guard hook, registered in `.claude/settings.json` (merged into your existing file, never replacing it) |
| `docs/factory/` | the templates and the config schema |
| `factory.config.json` | your answers |
| `.claude/.factory-manifest.json` | what the package installed, with hashes, so `update` knows what it may refresh |

Then fill in `docs/factory/verification-playbook.md` and
`docs/factory/issue-tracker.md`, check `factory.config.json`, and commit all
of it.

```bash
npx too-big4-the-loop init --yes        # take the detected defaults, ask nothing
npx too-big4-the-loop init --dry-run    # print every file it would write; write nothing
npx too-big4-the-loop init --global     # skills only, into ~/.claude/skills/ (no hook, no config)
npx too-big4-the-loop add sibling-paths prove-tests-fail
npx too-big4-the-loop list
npx too-big4-the-loop update            # refresh unedited files; edited ones are skipped
```

The CLI never deletes a file, and never replaces an existing one unless you
pass `--force`. `update` replaces only the files it installed that you haven't
edited since. An edited file is skipped with a warning (`--force` replaces it),
and a file you deleted is not brought back.

**Cloud agents only see committed skills.** A Claude Code cloud session loads
the skills committed to the repository's `.claude/skills/`, not the ones in
your home folder. For cloud agents, use project-scope `init` and commit the
result. `init --global` is for your own local sessions.

## The skills

### Specification and planning

| Skill | What it does |
| -- | -- |
| `grilling` | Interviews you round by round, each round asking every question whose prerequisites are settled, each with a recommended answer, until no decision is left assumed |
| `grill-me` | The command you type to start `grilling` |
| `sdlc-to-spec` | Turns an accepted intent into a spec with testable requirements. Open decisions are settled in a grill, and concerns are marked blocking or not. Stops at an explicit acceptance |
| `sdlc-plan` | Turns an accepted spec into a plan: facts checked against the code, steps, PR slices by review effort, delivery order, gates. Stops at an explicit acceptance |
| `plan-to-tickets` | Turns an accepted plan into one tracker issue per PR, under one parent, with blocked-by relations, human prerequisites and the `ready-for-agent` label. Shows the list first; re-running updates and never duplicates |

### Orchestration

| Skill | What it does |
| -- | -- |
| `build-layer` | Finds the issues of the current layer that can be built now and starts one build session per issue. The next layer opens only when every PR of this one is ready with CI green. Honours a work-in-progress limit |
| `integrate` | Keeps an integration branch: the base branch plus every open plan PR merged in strategy order, with a do-not-merge draft PR for combined CI. Resolves only mechanical conflicts |

### Execution

| Skill | What it does |
| -- | -- |
| `build-pr` | Builds one planned issue into a verified draft PR, on the base branch or stacked on its blocker. Steps: preflight, tests first, small increments, repo gates, self-review, verification, PR description, handover. Stops BLOCKED on any decision the plan does not make |
| `fix-ci` | Sorts each red check (caused by the PR, already red on the base branch, a flake, the preview, a credential), fixes the PR's own failures at the root with a test, and stops after a set number of rounds. Never weakens a check |
| `resolve-review` | Phase 1 checks every requested change for accuracy and grounding, works out its effects across stacked PRs and documents, and writes verdicts for an approver. Phase 2 applies only the approved rows |

### Verification

| Skill | What it does |
| -- | -- |
| `prove-tests-fail` | For each new test, finds the production line that makes it fail. It runs the branch's tests against the code the branch started from (`red-on-base.mjs`), then breaks the risky lines by hand |
| `sibling-paths` | Lists every other path into the state a change touches (lifecycle round trips, manual vs automated, integration parity, create/edit/import, sandbox vs production) and checks each one got the change |
| `verify-on-preview` | Checks a change criterion by criterion: inner loop locally, middle loop on the suites, outer loop on the PR's preview. Posts one proof comment per criterion |

### Delivery and guardrails

| Skill or file | What it does |
| -- | -- |
| `pr-description` | A reviewer-first PR description: a one-paragraph frame, the changes with their reasoning, and a test plan that only checks boxes it watched pass |
| `pr-code-summary` | A self-contained walkthrough a reviewer can read without opening the diff: big picture first, then annotated change groups, then known gaps as user-visible symptoms |
| guard hook | A PreToolUse hook that denies or asks before edits to protected or generated paths and before forbidden commands, all read from `factory.config.json`. In a cloud session every "ask" becomes "deny" |

## Order to adopt them

Each step is useful on its own. Each step after the first two leans on the ones before it.

1. **`grilling`, `pr-description`, `pr-code-summary`.** No config needed; they improve work you already do.
2. **`prove-tests-fail`, `sibling-paths`** and **the guard hook.** These cheap checks catch the two most common review findings, and the hook stops the most common agent mistakes.
3. **`sdlc-to-spec`, `sdlc-plan`.** Accepted specs and plans: the inputs everything after this needs.
4. **`plan-to-tickets`, `build-pr`, `fix-ci`, `verify-on-preview`.** One planned PR at a time, built by an agent. Run `build-pr` by hand on a few issues before you automate anything.
5. **`build-layer`, `integrate`, `resolve-review`.** Many PRs in parallel, layer by layer, and review rounds across a stack.

## Requirements

- [Claude Code](https://docs.claude.com/en/docs/claude-code), for local and cloud sessions.
- The [`gh` CLI](https://cli.github.com/), authenticated. The skills call the GitHub REST API through `gh api`.
- An issue tracker reachable through an MCP server. The skills name Linear's MCP tools. For another tracker, map the operations in `docs/factory/issue-tracker.md`.
- CI that runs on every PR, ideally with a preview deployment per PR. Without previews, `verify-on-preview` runs its local loops and marks preview rows BLOCKED with the reason.
- Node.js 18 or later, for the CLI, the hook and `red-on-base.mjs`.

## Configuration

`factory.config.json` lives at the repository root. It is described in full by
`factory.config.schema.json`, which `init` copies to
`docs/factory/factory.config.schema.json`; editors that read `$schema` will
validate it as you type. Each skill opens with a **Project facts** line
naming the keys it reads.

| Key | Default | Used for |
| -- | -- | -- |
| `github.repo` | `null` (resolved with `gh repo view`) | `gh api repos/<owner>/<repo>/...` |
| `tracker.kind`, `mcpServer`, `team`, `issuePrefix`, `specProject`, `guidePath` | `linear`, `linear`, `ENG`, `ENG`, `null`, `docs/factory/issue-tracker.md` | where issues and documents live, and how to reach them |
| `documents` | `tracker` | intents, specs and plans as tracker documents, or as files under `changeFolder` (`repo`) |
| `baseBranch` | `main` | the branch PRs target and agents branch from |
| `protectedBranches` | `["main"]` | branches no agent pushes to, force-pushes or merges into |
| `integrationBranch` | `null` | the branch `integrate` keeps. With `null`, `build-pr` uses its "two stacks" rule instead |
| `skillsBranch` | `null` | set only while the skills live on a branch not yet merged |
| `labels.readyForAgent`, `agentDone`, `doNotMerge` | `ready-for-agent`, `agent-done`, `do-not-merge` | the labels the skills set and read |
| `checks.typecheck`, `lint`, `test`, `testFile`, `codegen` | detected from `package.json` | the exact commands CI runs. Agents run these and nothing else |
| `workspaces`, `testRunner` | `["."]`, `vitest` | where `red-on-base.mjs` runs; it supports vitest. Any other runner falls back to the by-hand step |
| `verificationPlaybookPath`, `changeFolder`, `layerMapPath`, `decisionLogPath`, `mergeStrategyPath`, `reviewResolutionPath` | under `docs/factory/` and `docs/changes/` | where each document lives |
| `fixCi.maxRounds`, `runTimeoutMinutes`, `startTimeoutMinutes` | `3`, `45`, `10` | when `fix-ci` stops |
| `selfReviewRounds` | `3` | when `build-pr` stops on an open Critical or High finding |
| `wipLimit` | `null` (no limit) | the most agent PRs waiting for review before `build-layer` starts more |
| `ci.ignoredChecks`, `ci.previewWorkflow` | `[]`, `null` | checks known red on the base branch for reasons no PR can fix; the workflow that deploys previews |
| `roles.intentAcceptor`, `roles.approver` | `the project lead` | who accepts intents and specs, and who approves review verdicts |
| `owners` | `[]` | areas only a named person changes |
| `gates` | `[]` | project checks `build-pr` runs on top of the built-in ones, e.g. `{ "when": "a paid API call", "run": "the cost-metering skill" }` |
| `guard.protectedPaths`, `generatedPaths`, `forbiddenCommands` | see `templates/factory.config.json` | the hook's rules; more examples are in `examples/guard-rules.md` |

The default guard rules deny force-pushes, pushes to a protected branch, a
bare `npm install` and `gh pr merge`. They ask before edits to
`.github/CODEOWNERS`, `.github/workflows/`, `.claude/settings.json`,
`.claude/hooks/` and `factory.config.json`. The hook is a guardrail against
mistakes, not a security boundary: it reads command lines, so a script or a
variable gets past it. Use account permissions for anything that must not
happen.

## What you must adapt

The skills keep their rules and leave the stack-specific recipes to you.
Search the installed skills for **"Adapt this to your stack"**. Each such note
says what the original step was for, so you can write your equivalent.

- **`docs/factory/verification-playbook.md`.** `verify-on-preview` holds no
  recipes of its own; it follows this file's numbered sections. Fill in each
  "Fill in for your project" prompt: how to reach a PR's preview, seed it, log
  in, act as each role, and what each verification category means for you.
- **`docs/factory/issue-tracker.md`.** Statuses, labels and the tool calls for
  your tracker. Linear works as shipped; any other tracker needs the mapping
  table filled in.
- **`factory.config.json`.** Check commands exactly as CI runs them, any
  codegen step, `gates` for your own review rules, `owners`, and guard rules
  for your generated files and protected paths.
- **Your project instructions (`CLAUDE.md`).** The skills defer to them for
  how code is written: commit and PR conventions, known traps, what is out of
  bounds.
- **Previews.** Without a preview per PR, set `ci.previewWorkflow` to `null`
  and decide which checks a person runs before merge.

## Examples

- [`examples/walkthrough.md`](examples/walkthrough.md): a toy repository, from accepted plan to tickets to one built PR.
- [`examples/guard-rules.md`](examples/guard-rules.md): guard rules worth copying.
- [`examples/replay-pattern.md`](examples/replay-pattern.md): running real production cases through a PR's preview.

## Licence

MIT, see [LICENSE](LICENSE). Some skills adapt MIT-licensed work from
[addyosmani/agent-skills](https://github.com/addyosmani/agent-skills) and
[mattpocock/skills](https://github.com/mattpocock/skills). Their notices are in
[NOTICE](NOTICE).
