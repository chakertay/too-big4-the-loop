---
name: "sdlc-to-spec"
description: Turn an accepted intent from the intents register into a reviewed spec (a "Spec:" document in the spec project, or a spec file in the repo), settling open decisions in a grill. Use when asked to spec or design an accepted intent. Do NOT use for writing intents, plans, code, PR review, deployment or production monitoring.
---

# SDLC Design: intent to spec

Our chain is **intent → spec → plan → code**, each step approved before the next starts. How to write an intent is described in the intent template (`templates/intent.md`, installed to docs/factory/intent.md). This skill is the spec step. **One intent gives one spec,** a parent intent included.

**Project facts.** This skill reads `factory.config.json` at the repo root: `documents`, `tracker.specProject`, `tracker.guidePath`, `changeFolder`, `baseBranch`, `protectedBranches`, `roles.intentAcceptor`, `guard.protectedPaths`, `gates`. Tool names are Linear's; for another tracker use the mapping in the tracker guide (`tracker.guidePath`).

## Purpose

Turn an accepted problem into testable requirements, settle every open decision with the person who owns it, and leave every remaining concern visible. Never solve or hide a concern silently.

## Entry gate

1. **Find the intent.** It is a document in the spec project (read `tracker.specProject` from factory.config.json), titled `Intent: …`, or `<changeFolder>/<path>/intent.md` when `documents` is repo. Its status is in the header line and in the register table in the project description (`get_project` on the spec project), or in the register file beside the intents when `documents` is repo.
2. **Check its status.**
   - **Accepted:** proceed.
   - **Proposed:** stop and tell the user. Proceed only if they say so. Then record it in the spec's Status line: *"Drafted while the intent was Proposed, at <name>'s request, <date>."*
   - **Rejected, or no intent:** stop. Intents are written with the intent template (docs/factory/intent.md) and `grill-me`, not by this skill.
3. **Read everything the intent carries.** That means the whole document, its **comments** (what is settled in comments is invisible otherwise; this was the main lesson of the first pilot), any separate Evidence document, and its **Settled in review** section.
4. **For a child intent,** also read the parent intent and the parent spec. If the parent spec is not Accepted, stop: child specs build on it.

## Read the standards that constrain the design

Read what applies. List each item in the spec's **Standards applied** line, with what it requires here:

- **Project instructions:**
  - the root `CLAUDE.md`, and the package `CLAUDE.md` of every workspace the change touches;
  - in particular the project's review checklist, its rules on environment variables, its known traps (CLAUDE.md), and its out-of-bounds actions: protected paths (`guard.protectedPaths`), and new dependencies, which need the user's own words "install that dependency" for that package and version.
- **The project's ADRs, if any,** for the area, including any that require extra proof for a part of the codebase.
- **Repo skills:**
  - the project's own skills and `gates` (read `gates` from factory.config.json): any extra check the project runs for paid AI calls, new packages or proof on production data;
  - `prove-tests-fail` and `sibling-paths` for every guard and state write.
- **Documents the intent cites as evidence or policy,** such as compliance reports or legal positions.
- **Writing style:** the project's review writing style, if it has one (the pr-code-summary skill ships `style.md`). Context first, then the mechanism; readable without opening the code.

If you expected a standard and could not find it, say so. Never claim to have applied something you did not read.

## Prior designs

Earlier designs, spikes or decision records for the same area may be read as input. They do not bind:

- Every requirement traces to the intent.
- Anything taken from a prior design goes to the owner as a decision in the grill, never as an assumption.

## Procedure

1. **Run the entry gate.**
2. **Read the standards.**
3. **Confirm the intent's premise against the code** (the project's rule on sanity-checking an issue's premise, CLAUDE.md). Finding facts is your job: dispatch sub-agents for broad searches. Mark anything inferred as *"expected from the code, not seen"*.
4. **List the open decisions:**
   - every `[NEEDS CLARIFICATION]` in the intent;
   - every edge case the intent says the spec must answer;
   - every design choice with more than one reasonable answer.
5. **Grill.** Run `grill-me` with the intent's author, unless the user names someone else: rounds, numbered questions, a recommendation for each.
   - Decisions only another owner can make (management, legal, operations, another team) are not answered by you or the author. They become **blocking concerns** naming that owner.
6. **Write the spec** in the format below.
7. **Trace the intent.** Every outcome, constraint and edge case in the intent (and the parent's, for a child) appears in "How each point in the intent is met". An outcome with no requirement is a gap: flag it, don't drop it.
8. **Apply the size guard.** Requirements fit on one to two screens.
   - Step order, file-by-file changes and PR sizes belong in the plan.
   - If the spec covers two harms that could ship separately, stop and propose splitting the intent.
9. **Publish and stop.** Create the spec document, show the user the complete spec, and run the exit gate.

## Parent and child intents

- **The parent spec is written first.** It owns the work the children share: anything two or more children need that no child owns. Each such requirement traces to one of the parent's outcomes or constraints.
- **A child spec builds on the parent.** It names the parent spec under **Builds on** and does not re-specify the parent's shared work. If it needs that work changed, it raises a concern against the parent spec.
- **Folders:** `<changeFolder>/<feature>/<nn>-<slug>/`, with the parent at `00-parent/`.
- **When the parent spec outgrows the size guard,** propose splitting a shared piece into a new child intent, written problem first. Never expand silently.

## Spec format

The spec template is docs/factory/spec.md (`templates/spec.md`); the block below is its structure.

- **Where it lives:** a document in the spec project (`tracker.specProject`), titled `Spec: <intent title without "Intent:">`, or `<changeFolder>/<path>/spec.md` when `documents` is repo.
- **Register:** don't add it to the register table, which lists intents only.

```markdown
**From:** [Intent: <title>](<link>) (<author>). Risk: <level from the intent>.
**Evidence:** <link to the intent's evidence section or document>.
**Builds on:** <parent spec, other specs or PRs this depends on, or "None">.
**Status:** Draft, <YYYY-MM-DD>. Decisions settled with <name> in a grill on <date>; transcript at the end. Repo copy: `<changeFolder>/<path>/spec.md`.
**Standards applied:** <each project instruction, ADR and skill that constrains this spec, and what it requires here>. <New dependency, env var or schema migration: yes or no, and which>.

## What goes wrong today
<The harm in plain words, from the intent and the code. Evidence stays in the intent; link it.>

## Who is affected, and what is still protected
<People affected, and the behaviour that must not change.>

## Requirements
<R1, R2, … grouped by area. Each one is testable and describes behaviour, not an implementation preference.>

## Not verified
<Claims this spec relies on that were not seen, and what would verify them.>

## Concerns
- <concern>: <why it matters>. **blocking** | **non-blocking**. Decision needed: <what>. Owner: <who>.

## Merge bar
| Layer | What | Proves |
| -- | -- | -- |

**Delivery:** <how many PRs, to which branch, stacked on what>.

## How each point in the intent is met
| Intent (outcome, constraint, edge case) | How it is met |
| -- | -- |

## Out of scope
<What this spec does not do, and where each item lives instead.>

## Grill transcript
<Rounds; questions condensed, answers verbatim, with the date.>
```

## Concern rules

- **Blocking:** the spec cannot be accepted, or the build cannot safely start, without a decision or approval. Example: a management decision the requirements depend on.
- **Non-blocking:** worth resolving, but the scoped change can ship without it. Example: a measurement only possible after release.

Flag both kinds:

- Don't downgrade a blocker because a workaround seems likely.
- Don't silently resolve an open question, policy collision, exception or risk.
- Every concern names the decision needed and its owner, when known.

## Exit gate

1. **Show the complete spec, every concern included, and ask exactly:**

   > <acceptor>, do you accept this scope and the concerns?

   The acceptor is whoever accepts intents: the intent acceptor (read `roles.intentAcceptor` from factory.config.json), or the area owner they name. The author's answers in the grill are not acceptance.
2. **Accept only explicit approval.** Do not reinterpret an approval, proceed on an implied response, or start the plan or code.
3. **Blockers stop acceptance.** A spec with an open blocking concern cannot be accepted. Say so, and say what would clear it.
4. **On acceptance,** set the spec's Status line to *"Accepted, <date>, by <name>."*
5. **If changes are requested,** revise, keep or update the concerns, and repeat the exit gate.

**Repo copy, only when the user asks** (when `documents` is repo, the spec file is the spec, and this is how it is proposed):

- Branch `docs/<slug>-spec` off the base branch (read `baseBranch` from factory.config.json).
- Add `<changeFolder>/<path>/intent.md` (headed *"Copied from the intent as of <date>"*) and `spec.md`, with the same status as the spec document.
- Commit with a Conventional Commit, `docs(<scope>): spec for <short description>`, and open a PR to the base branch.
- Never push to a protected branch (`protectedBranches`); never force-push.

## Handoff

The next step is the **plan** (`sdlc-plan`), in the format of the plan template (`templates/plan.md`, installed to docs/factory/plan.md):

- Facts this plan rests on;
- Steps;
- What the author does the next day.

After the plan come `plan-to-tickets`, then `build-pr` for each ticket.

Hand over the spec link, the standards consulted, and every open non-blocking concern. Never decide a blocker on behalf of its owner.
