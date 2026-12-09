# Walkthrough: one change, from intent to merged PRs

This follows one small change through every stage, on a made-up repository:
`acme/invoices`, a TypeScript service with a web app, a Linear team `INV`, and
GitHub Actions running typecheck, lint and tests on every PR. The point is to
show what each skill takes in, what it leaves behind, and where a person
decides.

## 0. Install

```bash
cd invoices
npx too-big4-the-loop init
```

Answers given:

```
Base branch PRs target [main]:
Protected branches, comma-separated (agents never push to them) [main]:
Integration branch (- for none) []:
Issue tracker (linear, github, jira, other) [linear]:
Tracker team or project key [ENG]: INV
Issue key prefix (ENG for ENG-123; - for GitHub issues) [ENG]: INV
Typecheck command (- for none) [npm run typecheck]:
Lint command (- for none) [npm run lint]:
Test command (- for none) [npm test]:
```

Then the team fills in `docs/factory/verification-playbook.md`: how to reach
a PR's preview, which seed data exists, the test logins for each role. They
also add one project gate to `factory.config.json`:

```json
"gates": [
  { "when": "a change to how an invoice total is computed", "run": "the rounding fixture suite: npm test -- rounding" }
]
```

and commit `.claude/`, `docs/factory/` and `factory.config.json`.

## 1. Intent: `write-intent` turns a request into a problem

The request arrives as a fix: *"add a late fee field to customers"*.

```
/write-intent  add a late fee field to customers
```

The skill walks the fix back to the problem. It asks the person who raised it,
in their own words, who is hurt today and how, and it never writes those
sentences for them. Meanwhile a read-only sub-agent measures how often staff
add late fees by hand, and how often they get them wrong. Here is the intent
the author ends up with:

> **Late fees on overdue invoices.** Customers ask us to add a late fee to
> overdue invoices by hand, and they get it wrong. Add an optional late fee
> (fixed or percentage) per customer, applied once when an invoice becomes
> overdue, shown as its own line. Out of scope: compounding fees, and
> waiving a fee after it is applied.

`review-intent` checks it against twelve questions before the project lead
(`roles.intentAcceptor`) marks it accepted.

## 2. Spec: `sdlc-to-spec`

```
/sdlc-to-spec  INV late fees intent
```

The skill reads the intent and the code it touches, drafts testable
requirements, and lists what the intent leaves open. It settles those in a
`grilling` session, one round at a time, each question with a recommended
answer:

> **Q3.** Is a percentage fee computed on the invoice total including tax, or
> excluding it? *Recommended: excluding tax. The tax module recomputes tax on
> the fee line, so including tax would charge tax on tax.*

Answers go to the decision log (`docs/factory/decision-log.md`), one row per
ruling:

| # | Date | Question (sources) | Decision | Reason | Rule applied | Documents changed | How to reverse | Status |
| -- | -- | -- | -- | -- | -- | -- | -- | -- |
| D-1 | 2026-03-02 | Percentage fee on total incl. or excl. tax? (grill Q3; `tax/compute.ts`) | Excluding tax | Tax is recomputed on the fee line | — | spec R4 | Change R4 and the fee calculator | Active |

The spec ends with requirements R1–R6, a verification table saying how each
one will be proved, and concerns marked blocking or not. The skill stops until
the acceptor writes that the spec is accepted.

## 3. Plan: `sdlc-plan`

```
/sdlc-plan  INV late fees spec
```

The plan checks each fact it relies on against the code ("invoices become
overdue in `jobs/markOverdue.ts`, the only writer of `status: overdue`"),
then slices the work into PRs by review effort:

| PR | Scope | Blocked by | Layer |
| -- | -- | -- | -- |
| 1 | Schema: per-customer late-fee settings, with migration | — | 1 |
| 2 | Fee calculator (pure function) with tests | — | 1 |
| 3 | Apply the fee once in `markOverdue`, as its own line | 1, 2 | 2 |
| 4 | Settings UI for the fee | 1 | 2 |

The layer map (`docs/factory/layer-map.md`) records that layer 2 opens only
when PRs 1 and 2 are ready with CI green. Again, the skill stops until a
person accepts the plan.

## 4. Tickets: `plan-to-tickets`

```
/plan-to-tickets  INV late fees plan
```

It shows the four issues it will create first, then creates `INV-41` to
`INV-44` under one parent, with blocked-by relations, each issue's branch and
base, and the `ready-for-agent` label on the issues nothing blocks. Running it
again updates the same issues; it never duplicates them.

## 5. Build: `build-layer` and `build-pr`

```
/build-layer  INV late fees
```

Layer 1 has two buildable issues, so `build-layer` starts two sessions, each
running `build-pr` on one issue. For `INV-42`, the fee calculator:

1. **Preflight.** It reads the issue, the spec's R2–R4 and D-1, and checks
   that the base branch is `main` and that nothing blocks the issue.
2. **Tests first.** It writes a failing test per requirement: fixed fee,
   percentage fee excluding tax, zero-amount invoice, rounding to cents.
3. **Increments.** It writes the smallest code that makes each test pass, running
   `checks.typecheck`, `checks.lint` and `checks.test` exactly as configured.
4. **Gates.** The change computes an invoice total, so the project gate
   runs the rounding fixture suite. `prove-tests-fail` runs the new tests
   against the code the branch started from (`red-on-base.mjs`): all four go
   red there and green on the branch. `sibling-paths` lists the other ways a
   total gets computed (credit notes, the PDF export) and records that neither
   needs the fee, with the reason.
5. **Self-review.** Up to `selfReviewRounds` rounds. One High finding,
   "percentage of a negative total", gets a test and a fix.
6. **Verify.** `verify-on-preview` checks each criterion on the PR's
   preview and posts one proof comment per criterion.
7. **Hand over.** `pr-description` writes the PR body. The test plan checks
   only the boxes the agent watched pass. The PR goes up as a draft, the
   issue gets the `agent-done` label, and the session ends.

If CI goes red, `fix-ci` sorts each failing check: caused by the PR, already
red on `main`, a flake, the preview, or a missing credential. It fixes the
PR's own failures at the root, with a test, and stops after `fixCi.maxRounds`
rounds without weakening any check.

When both layer-1 PRs are ready and green, `build-layer` opens layer 2 and
starts `INV-43` and `INV-44`. `INV-43` is stacked on both blockers until they
merge.

## 6. Review: `resolve-review`

A reviewer asks for four changes on PR 3. `resolve-review` phase 1 checks
each one against the code and the spec:

| # | Request | Verdict | Why | Approver |
| -- | -- | -- | -- | -- |
| 1 | Apply the fee in a separate job | Decline | Spec R5 says once, at the moment of becoming overdue; a separate job opens a window where the invoice is overdue with no fee | Approved |
| 2 | Name the line "Late fee", not "Fee" | Accept | — | Approved |
| 3 | Guard against applying twice | Accept, already covered | Test `applies the fee once` in `markOverdue.test.ts` | Approved |
| 4 | Cap percentage fees at 25% | Ask | Not in the spec; a product decision | Pending |

The project lead (`roles.approver`) approves rows 1–3 and settles row 4 in the
decision log (D-5: no cap in this release). Phase 2 applies only the approved
rows, then re-runs the checks.

## 7. Merge

A person reviews and merges each PR, in the order of
`docs/factory/merge-strategy.md`. The guard hook makes sure no agent ever runs
`gh pr merge`, pushes to `main`, or force-pushes.

## Where people decided

1. Accepted the intent.
2. Answered the grill and accepted the spec.
3. Accepted the plan.
4. Approved the review verdicts and made one product ruling.
5. Reviewed and merged four PRs.

Everything else was agents, and every claim they made came with something to
check: a red-then-green test run, a proof comment, a sibling-paths list.
