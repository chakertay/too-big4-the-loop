---
name: verify-on-preview
description: Verify a change against its spec's verification table, criterion by criterion, and post the proof on the PR. Runs the three loops (inner on a local backend, middle on the suites, outer on the PR's own preview), follows the project's verification playbook for every category, and stops BLOCKED when it cannot get evidence. Invoke when the user says "/verify-on-preview", "verify this PR", "prove the acceptance criteria", "post the proof", from /build-pr after implementation, or whenever a spec's verification table has to be checked on a preview.
---

# Verify on the preview

This skill holds no recipe of its own. Every command lives in the
verification playbook (read `verificationPlaybookPath` from
factory.config.json); read its §0 rules before anything else. This skill
decides the order, the proof format and when to stop.

**Project facts.** This skill reads `factory.config.json` at the repo root:
`verificationPlaybookPath`, `changeFolder`, `baseBranch`, `integrationBranch`,
`ci.previewWorkflow`, `labels.agentDone`, `github.repo`. For `<owner>/<repo>`,
read `github.repo`; if it is null, use
`gh repo view --json nameWithOwner --jq .nameWithOwner`.

## Inputs

- The verification table, from one of two places:
  - **A PR built by `build-pr`:** `<changeFolder>/<spec-slug>/pr-<k>.md`. Its
    verification table holds only the rows this PR delivers, copied from the
    spec with their categories, and the budgets it touches; its first line
    links the spec and plan in the tracker. Verify those rows. A category marked
    `(category from the plan)` was not in the spec: verify it, and keep the
    mark in the proof. Don't read a `spec.md` or `plan.md` copy in the
    folder; the tracker is the source.
  - **Otherwise:** the spec, `<changeFolder>/<spec-slug>/spec.md`. Its verification
    table gives each acceptance criterion a category, the setup or test data,
    and the evidence expected. Its non-functional requirements give budgets.
- The PR number `<N>` and its branch. **A stacked PR, or one built on the
  integration branch, gets no preview of its own** (the preview workflow,
  `ci.previewWorkflow`, runs only for PRs to the base branch). Run its preview
  rows on the integration draft PR's preview instead, once the integration
  branch (`integrationBranch`) holds the PR's last commit and that preview has
  deployed it. Each proof comment says so: "verified on the integration
  preview #<I> at <commit>". Post the proof on the PR itself, not on the
  integration PR.
- **No previews at all** (`ci.previewWorkflow` is null): run the inner and
  middle loops, and mark every preview row BLOCKED with the reason "the
  project has no PR previews".
- **A stacked PR with no preview** checks its screen rows in its own cloud
  session, against a local backend (playbook §3) with made-up data. Rows that
  need a real third-party service are marked "exit check (shared
  environment)", are run by a person, and are not a blocker for `agent-done`
  (`labels.agentDone`). The first session that tries this reports whether the
  app runs in the cloud session.

  > **Adapt this to your stack.** Never deploy to, read from or set
  > configuration on a shared environment that a person owns by hand. Only
  > that person deploys to it.
- Where you run: `CLAUDE_CODE_REMOTE=true` means a cloud session (playbook §2;
  the inner loop of §3 is available), anything else a local session.

## Order

1. **Read the table.** List every criterion with its category. A criterion with
   no category, or a category this playbook does not cover, is a spec gap: ask
   the author, do not invent a check.
2. **Static and new tests** (playbook §4, §6.1, §6.2): the suites with output in
   files, every new acceptance test shown red on the merge-base, `sibling-paths`
   on the state the change touches.
3. **Behaviour proof** (§6.3) when the change touches an area the playbook's
   §6.3 names.
4. **Wait for the preview of your commit** (§5.1) and handle its seed (§5.2).
5. **The outer-loop categories,** in the table's order: seed-and-run (§6.4),
   replay (§6.5), UI (§6.6), background services (§6.7), prod read (§6.8). Log in and
   switch roles as in §5.3 and §5.4.
6. **Performance and scale** (§6.9), last, because scale seeding fills the
   preview with data the other checks do not want.
7. **Post the proof** (§7), then re-check that every criterion has a comment.

Keep a running count of paid model calls and other paid jobs against the caps
(§0). After a fix round, re-run only what the fix can affect, plus the static
checks, and edit the existing comments in place.

## Proof format

One comment per criterion, found again by its marker:

```markdown
<!-- verify:AC-<n> -->

### AC-<n>: <the criterion, as the spec words it>

**Result:** PASS | FAIL | BLOCKED
**Category:** <category>

**What was done**
1. <exact command or step>
2. ...

**Evidence**
<output excerpt, row read back, or an image embedded from the proof branch>

**Gaps** (only if any): <what could not be checked and why>
```

One summary comment, marker `<!-- verify:summary -->`:

- a table: criterion, category, result, link to its comment;
- the static checks with their counts;
- the `sibling-paths` table;
- the budgets, each with its measured value;
- spend used against the caps;
- deviations from the spec (from `pr-<k>.md`, or `plan.md`), each with its reason;
- notes for any new or changed user flow;
- a link to `pr-<k>.md` and the tracker plan for a `build-pr` PR, else to `plan.md`.

Rules: the marker on its own line followed by a blank line; images only from the
`agent-proof/pr-<N>` branch as github.com blob URLs
(`https://github.com/<owner>/<repo>/blob/agent-proof/pr-<N>/...`); screenshots
cropped to the proving element, never a page showing a secret; long outputs
trimmed to what proves the point. Post and edit through `gh api` (REST), never
`gh pr`.

## Stop rules

Stop and report BLOCKED, naming the blocker and what you need, when any of
the playbook's §8 conditions holds. Do not weaken a criterion to make it pass,
drop one, or swap its category: that is the author's decision.
