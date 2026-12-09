---
name: "sdlc-plan"
description: "Turn an accepted spec into a reviewed implementation plan (facts, steps, PR slices, delivery order) for plan-to-tickets. Use when asked to plan an accepted spec. Not for intents, specs, tickets or code."
---

# SDLC Plan: spec to plan

Our chain is **intent → spec → plan → tickets → code**, each step approved before the next starts. `sdlc-to-spec` writes the spec, this skill writes the plan, `plan-to-tickets` publishes the tickets, and `build-pr` builds each one. **One accepted spec gives one plan.**

The plan answers three questions the spec leaves out on purpose: in what order the work is built, in which files, and in which PRs. It does not re-decide anything the spec settled, and it does not write code.

**Project facts.** This skill reads `factory.config.json` at the repo root: `documents`, `tracker.specProject`, `tracker.guidePath`, `changeFolder`, `layerMapPath`, `baseBranch`, `checks`, `gates`, `guard.protectedPaths`, `owners`. Tool names are Linear's; for another tracker use the mapping in the tracker guide (`tracker.guidePath`).

## Entry gate

1. **Find the spec.** It is a document titled `Spec: …` in the spec project (read `tracker.specProject` from factory.config.json), or `<changeFolder>/<path>/spec.md` in the repo.
2. **Check its status line.**
   - **Accepted:** proceed.
   - **Draft:** stop and tell the user. Proceed only if they say so. Then record it in the plan's Status line: *"Drafted while the spec was Draft, at <name>'s request, <date>."* A spec with an open **blocking** concern that changes a requirement can't be planned at all; say which concern and who owns it.
3. **Read everything the spec carries:** the whole document, its **comments**, its grill transcript, the intent it comes from, and every spec it lists under **Builds on** (for a child, the parent spec too).
4. **Read the delivery map** (read `layerMapPath` from factory.config.json) if the feature has one. It gives the layer, the dependencies between specs, the exit check of the layer, and decisions recorded since the spec was accepted. A later decision there can amend a spec's requirement; plan to the amended one and say so.
5. **Check for an existing plan** for the same spec (see *Never overwrite a plan*).

## Read the standards that constrain the build

- The root `CLAUDE.md`, and the package `CLAUDE.md` of every workspace the plan touches. In particular:
  - the check commands (`checks`); prove every new test can fail;
  - the project's review checklist and its PR sizing by review effort;
  - its rules on environment variables;
  - its known traps (CLAUDE.md);
  - its out-of-bounds actions: protected paths (`guard.protectedPaths`), and new dependencies, which need the user's own words "install that dependency" for that package and version.
- The project's ADRs, if any, for the area, including any that require extra proof for a part of the codebase.
- The project's own skills and `gates` (read `gates` from factory.config.json): for example a check for any paid AI call, or proof on production data.
- The project's review writing style, if it has one (the pr-code-summary skill ships `style.md`): context first, then the mechanism.

Never claim to have applied a standard you did not read.

## Procedure

Work read-only: no code, no branch, no schema change. The only writes are the plan document and, on request, its repo copy.

1. **Run the entry gate** and read the standards.
2. **Establish the facts the plan rests on.** Read the code each requirement touches: tables and indexes in the schema, the functions and helpers to extend, the patterns to copy (name the file that already does it). Dispatch sub-agents for broad searches. Mark anything inferred as *"expected from the code, not seen"*. For external APIs, read the provider's docs and date what you read.
3. **Name the seams from other specs.** For each spec under **Builds on**, write down exactly what this plan relies on from it (a table, a function, a check, an event). If that code is not merged yet, mark it *"from spec <n>, not merged"*: these lines are re-checked against the merged code before the build starts.
4. **Draw the dependency graph** and build bottom-up: schema and shared constants, then backend functions, then the web, then infra and CI. Put high-risk steps early so they fail fast.
5. **Slice vertically into PRs.** Each PR is a narrow but complete path (schema, functions, UI, tests) that is verifiable on its own, and each will become a ticket.
   - **Size by review effort,** not by file count (the project's PR sizing, CLAUDE.md): small takes under 15 minutes to review, medium is standard, large needs a reason, and more than an hour must be split. A ticket must also fit one fresh context window.
   - Split a PR that covers two independent subsystems, or whose title needs an "and".
   - A wide mechanical refactor is the exception: sequence it as expand, migrate in batches, contract.
   - Prefactoring comes first, in its own PR.
6. **Trace every requirement.** Each step cites the R-numbers it delivers. A requirement with no step is a gap; a step with no requirement is scope creep. Flag both; drop neither silently.
7. **Tag each PR** **safety** (its failure is irreversible: a message sent to someone who did not consent, lost data, a wrong charge) or **hygiene** (copy, formatting, cosmetics). Safety PRs name the merge-gate test that proves them.
8. **Run the gates for each PR** and write the answer, even when it is "none":
   - New dependency? Stop and ask the user: it needs their own words "install that dependency" for that package and version. Never plan one in on a general approval.
   - New environment variable? Say how every environment gets it.
     > **Adapt this to your stack.** A variable that only one deployment has, because someone set it by hand, silently breaks every other environment. Have CI set it, or give it a default in code with the variable as an override.
   - Schema change: additive, or a data migration? Check production shapes before calling it additive.
   - New public endpoint: which authorization check, and its input and output validation (never an untyped catch-all).
   - New or changed paid AI call, or a new paid provider: metered in the same PR, with its rate recorded where the project keeps rates (`gates`).
   - Anything on a protected path (`guard.protectedPaths`), or a major version bump: name it and who must approve (`owners`).
9. **Write the verification** per PR with the repo's real commands (below), and the staging check that proves the spec's merge bar.
10. **List what only a human can do:** secrets and variables to set, accounts and approvals with outside parties, seeding, flags per deployment, merge order.
11. **Write the plan** in the format below, publish it, and run the exit gate.

## Verification commands

Use exactly the check commands (read `checks` from factory.config.json), scoped to the workspaces each PR touches:

- `checks.typecheck`, `checks.lint` and `checks.test`: single files during the work (`checks.testFile`), the whole suite at the end. Tests that drive the real pipeline get an explicit timeout.
- `checks.codegen`, if set, before the typecheck when generated files are missing or stale.
- Every new test is shown to fail against broken code before it is trusted.

> **Adapt this to your stack.** Run exactly what CI runs, and nothing it doesn't: a step CI doesn't run (a production build, say) is not a gate. Say which checks run only in CI (a service whose tools are pinned in the workflow, not installable locally) and name that CI job as the real gate. Note any step that must run first (code generation before the typecheck), and any check that is fuller locally than in CI (a whole-workspace lint where CI lints only changed files).

## Plan format

The plan template is docs/factory/plan.md (`templates/plan.md`); the block below is its structure.

**Where it lives: next to its spec.** A spec in the tracker gets a document titled `Plan: <spec title without "Spec:">` in the same project, linked from the spec. A spec in the repo (`documents` is repo) gets `<changeFolder>/<path>/plan.md` beside it. A repo copy of a tracker plan is made only on request, the way `sdlc-to-spec` makes spec copies (branch `docs/<slug>-plan` off the base branch (`baseBranch`), `docs(<scope>): plan for <description>`, PR to the base branch).

```markdown
**Spec:** [Spec: <title>](<link>), Accepted <date> by <name>.
**Builds on:** <specs and PRs this plan relies on, or "None">. **Layer:** <from the delivery map, if any>.
**Status:** Draft, <YYYY-MM-DD>. Repo copy: <path or "none">.
**Standards applied:** <each project instruction, ADR and skill, and what it requires here>.
**Gates:** new dependency <no | which, approved by whom>; new env vars <none | which, and how CI sets them>; schema <none | additive | migration>; paid AI calls <none | which, metered where>.

## Facts this plan rests on
<What the code does today, the patterns to copy (with file names), external API facts with the date read. Mark anything not seen.>

## Seams from other specs
| From | What this plan uses | Merged? |
| -- | -- | -- |

## Steps
### PR 1: <title>  ·  safety | hygiene  ·  <S | M | L by review effort>
**Delivers:** R<n>, R<m>. **Blocked by:** <PR or ticket, or "none">.
1. <file or area>: <the change>
2. …
**Tests (seams):** <the pure function, integration or prompt test that proves each requirement, and how it is shown to fail>.
**Verify:** <the commands above that apply, plus the manual or staging check>.

### PR 2: …

## Delivery order
| # | PR | Branch | Base | Blocked by | Requirements |
| -- | -- | -- | -- | -- | -- |

## Exit check
<The spec's merge bar and the layer's exit check, as something someone can verify on staging, and which PR makes each part true.>

## Traceability
| Requirement | Step(s) |
| -- | -- |

## Risks
| Risk | Impact | Mitigation |
| -- | -- | -- |

## What only a human can do
<Numbered: secrets, outside approvals, seeding, flags, merge order. Also goes into the PR.>

## Open questions
<Each with its owner. A question that changes a requirement goes back to the spec as a concern; it is not answered here.>
```

File paths belong in the plan's steps. They stay out of tickets, which `plan-to-tickets` writes in behaviour terms.

## Never overwrite a plan

- **Draft plan for the same spec:** update it in place.
- **Accepted plan, or one whose tickets exist:** change it only when the user asks. Add a revision line to its Status (*"Revision <n>, <date>: <what changed>"*) and list the tickets the change affects.
- **Something else at the same path:** stop and ask.
- Never close, delete or rewrite another plan's tickets to make room.

## Parallel sessions

Plans for several specs of one layer, or of several layers, may be written at the same time. Each session plans only its own spec. Contracts come from the specs, never from another session's draft plan. When two plans need the same new table, function or file, the spec that owns it plans it and the other lists it under **Seams from other specs**; if no spec owns it, raise a concern against the parent spec instead of planning it twice.

## Exit gate

1. **Show the complete plan and ask exactly:**

   > <acceptor>, do you accept this plan?

   The acceptor is whoever accepted the spec, unless they name someone else.
2. **Accept only explicit approval.** Do not reinterpret an approval or start tickets or code on an implied one.
3. **A gap stops acceptance:** a requirement with no step, an unanswered gate, or a new dependency without the user's explicit words.
4. **On acceptance,** set the Status line to *"Accepted, <date>, by <name>."* and update the Plan column of the delivery map's tracker, if there is one.
5. **If changes are requested,** revise and repeat the exit gate.

## Handoff

Next comes `plan-to-tickets`: each PR in **Steps** becomes one ticket, with its blocking edges from **Delivery order**. Each ticket carries its branch and base, so `build-pr` knows each branch's base. Then `build-pr` builds each one. Before the first ticket of a plan starts, re-check every "not merged" line under **Seams from other specs** against the merged code.

Hand over the plan link, the standards consulted, and every open question with its owner. Never decide a question on behalf of its owner.
