---
name: build-pr
description: Build one tracker issue that plan-to-tickets made from an accepted plan into a verified draft PR, on the base branch, stacked on the open PR it depends on, or on the integration branch when it needs several open stacks. Checks the issue's blockers and prerequisites, writes the tests first, implements the plan's steps in small increments, runs the repo gates and a self-review, verifies on the PR's preview, writes the PR description and leaves a handover. Invoke when the user says "/build-pr ENG-123", "build ENG-123", "build the next PR of the billing 1 plan", or when a build-layer dispatch prompt names it. Not for unplanned work, which goes through your own process outside this method.
---

# Build one PR from an accepted plan

One tracker issue in, one draft PR to the base branch out. The issue was made
by `plan-to-tickets` from one PR section of an accepted `Plan:` document. The
plan says what to build. CLAUDE.md and the code say how. People decide in two
places: they accepted the plan, and they review and merge the PR. Everything
in between is agent work, backed by evidence a reviewer can check.

Read [craft.md](craft.md) before you write the first test. It holds the
working practices for this skill (context, increments, tests first, debugging,
self-review).

**Project facts.** This skill reads `factory.config.json` at the repo root:
`github.repo`, `tracker.guidePath`, `tracker.issuePrefix`, `baseBranch`,
`integrationBranch`, `protectedBranches`, `skillsBranch`, `labels.readyForAgent`,
`labels.agentDone`, `checks`, `workspaces`, `verificationPlaybookPath`,
`changeFolder`, `layerMapPath`, `decisionLogPath`, `mergeStrategyPath`, `ci.ignoredChecks`,
`selfReviewRounds`, `gates`, `guard.protectedPaths`. `<owner>/<repo>` below:
read `github.repo` from factory.config.json; if null, run
`gh repo view --json nameWithOwner --jq .nameWithOwner`. Tool names are
Linear's; for another tracker use the mapping in the tracker guide
(`tracker.guidePath`).

## build-pr or unplanned work

| Work | Skill |
|---|---|
| An issue made by `plan-to-tickets` (its body has a **Plan PR:** line) | `build-pr` |
| A small change with no accepted plan: an issue, an idea, a production problem | your process for unplanned work (outside this method) |

If the issue has no **Plan PR:** line, stop and say that it is unplanned work,
not for this skill. If unplanned work turns out to be a step of an accepted
plan, it stops and points here.

## Inputs

- The issue key, `<KEY>-<n>` (the prefix is `tracker.issuePrefix`). Read it
  with `get_issue` (with `includeRelations: true`) and `list_comments`
  (the tracker guide, `tracker.guidePath`).
- From the issue body: the plan and its PR number, the spec, the branch, the
  base, the requirements it delivers, the merge-bar rows in scope, and the
  human prerequisites.
- The plan's section for this PR, read live from the tracker. If the plan's
  Status line has a revision newer than the one the issue names, read what
  changed and use the latest text.

## Where you run

- **Cloud session** (`CLAUDE_CODE_REMOTE=true`). The session may start on a
  clone of a different branch, so the dispatch prompt makes you fetch the base
  branch (read `baseBranch` from factory.config.json) and move the session's
  branch onto it before you read this file. If `git log -1` does not show
  `origin/<base branch>`'s commit, run
  `git fetch origin <base branch> && git checkout -B "$(git branch --show-current)" origin/<base branch>`,
  but only while the session's branch has no commits of its own. Then follow
  the verification playbook's §2 and §3 (`verificationPlaybookPath`).
  If `gh pr` or `gh issue` is refused (some cloud sessions allow only the REST
  API), use `gh api` for every PR, label and comment. The invocation is the
  go-ahead to commit and to push the issue's own branch.
- **Skills from a branch.** While the skills are not in the base branch
  (`skillsBranch` is set), the dispatch prompt checks out the skills branch
  into `/tmp/build-skills`. Then read this skill, every skill it names, and
  every doc they link (the playbook, the tracker guide, `craft.md`) from
  `/tmp/build-skills`, not from your checkout: relative links resolve inside
  that tree. Do all work in your checkout. Never edit, commit or push anything
  under `/tmp/build-skills`, and never copy its files into your branch. Scripts
  and CLAUDE.md come from your checkout. Stage files by path
  (`git add <paths>`), never `git add -A`.
- **Local session.** Make a worktree:
  `git fetch origin <base branch>`, then
  `git worktree add .claude/worktrees/<slug> -b <branch> --no-track origin/<base>`.
  Link the main checkout's dependencies in; never install in a worktree.
  Ask before the first commit and push.

Never push to a protected branch (`protectedBranches`). Never force-push.
Never merge, approve or close a PR, delete a branch, or push a tag.

## Base: base branch, stacked or integration

A PR never waits for its blockers to merge. It opens on its own when nothing
it needs is unmerged, and stacks on the PR it needs when that PR is still
open. Work out the base from the blockers whose PRs are not merged yet:

| Blockers not merged | Base |
|---|---|
| none | the base branch. The PR opens on its own, in parallel with any other |
| one | that blocker's branch. The PR is stacked on it |
| several, all on one chain: each is contained in the top one (`git merge-base --is-ancestor origin/<b> origin/<top>`) | the top one |
| several on separate branches | **the integration branch** (read `integrationBranch` from factory.config.json; the layer map's **Integration:** line names it too), once it holds every blocker's latest commit: `git merge-base --is-ancestor origin/<blocker branch> origin/<integration branch>` for each. If one is missing, report "waiting for integration" and stop: `build-layer` prints the `integrate` prompt. If `integrationBranch` is null, see "Blockers on two stacks" below |

**On a PR built on the integration branch** (the `integrate` skill and the
delivery's merge strategy, `mergeStrategyPath`):
- Create the branch from `origin/<integration branch>`, and open the PR
  against the integration branch, so the reviewer sees only this PR's change.
  The PR body starts with
  `Built on the integration branch. Needs #<A>, #<B>, ... in <base branch> before it is retargeted and merged.`
- Read every `origin/<base branch>` in this skill and the skills it calls as
  `origin/<integration branch>`, as for a stacked PR.
- **Keep in step** by merging `origin/<integration branch>` in. Never rebase.
- **Retarget** to the base branch only when every PR it needs is in the base
  branch; then merge `origin/<base branch>` in, push, and remove the "Built on
  the integration branch" line. `build-layer` lists it under "To restack".
- **The preview.** Its own PR gets none. Once `integrate` has merged this
  PR's last commit into the integration branch, run the preview rows on the
  integration draft PR's preview (`verify-on-preview`, "Inputs").
- It ends `READY (stacked)` like a stacked PR, and gets the done label
  (`labels.agentDone`) only after the retarget.

**Blockers on two stacks, with no integration branch.** Stack on the base the
table picks, and build every step that needs only that branch. Never merge or
copy code from the other blocker's branch. A step that needs code only the
other branch has waits until that PR is in the base branch: leave it out, and
write it in the handover under **Merge-blocked until #<M> is in `<base branch>`**,
with exactly what to do then (merge the base branch, the step, codegen, the
checks). The PR can still end `READY (stacked)`, but its body and its handover
say plainly that it must not merge before that step is done. `build-layer`
prints the prompt to finish it once #<M> merges.

**On a stacked PR:**
- Create the branch from `origin/<base>`, and open the PR with that branch as
  its base. The PR body starts with `Stacked on #<M> (<KEY>-<m>). Merge #<M> first.`
- Read every `origin/<base branch>` in this skill, and in the skills it calls
  (`sibling-paths`, `prove-tests-fail`, `red-on-base.mjs`, the self-review
  diff), as `origin/<base>`, so each one sees only this PR's change.
- **Keep in step.** When the base branch gets new commits, merge them in
  (`git merge origin/<base>`) and push. Never rebase a pushed branch.
- **When the base PR merges into the base branch,** retarget:
  `gh api -X PATCH repos/<owner>/<repo>/pulls/<N> -f base=<base branch>`, then
  `git merge origin/<base branch>`, push, and remove the "Stacked on" line from
  the body. GitHub retargets on its own when the merged branch is deleted;
  check `.base.ref` either way.
- **A stacked PR with no preview** checks its screen rows in its own session
  against a local backend with made-up data; rows that need a real third-party
  service are marked "exit check (shared environment)", run by a person, and
  do not block the done label (`labels.agentDone`). The first session that
  tries this reports whether the app runs in the session.

  > **Adapt this to your stack.** Say how a session starts a local backend
  > and seeds it with made-up data (the verification playbook, §3), and which
  > shared environment the person uses for the rows that need a real
  > third-party service. Agents never deploy to, read from or set
  > configuration on that shared environment; only its owner does, by hand.
- **The preview.** If no preview ran for the stacked PR, run the inner and
  middle loops, leave the preview rows for after the retarget, and say so in
  the handover. A person can review the draft meanwhile.

## Order of work

### 1. Preflight

Change nothing until all of these hold. When one fails, report BLOCKED with
the reason and stop: no branch, no PR, no tracker change.

1. The issue has a **Plan PR:** line and the ready label
   (`labels.readyForAgent`, default `ready-for-agent`), no **Built by:** a
   person line, and its status is Todo or Backlog.
2. The plan is Accepted. Its section for this PR exists.
3. **Every blocker has code to build on.** Its PR is merged into the base
   branch, or it is open and **ready**: labelled with the done label
   (`labels.agentDone`, default `agent-done`); or a stacked draft whose last
   handover reads `READY (stacked)`; or a person's PR marked ready for review.
   A blocker with no PR, or a draft still being built, stops the run. Check the
   PRs, not only the tracker:
   `gh api repos/<owner>/<repo>/pulls/<N> --jq '{merged_at, draft, state, labels: [.labels[].name], head: .head.ref}'`.
   Then pick the base as "Base: base branch, stacked or integration" says.
4. Every human prerequisite the issue lists as blocking the build is met. A
   prerequisite that blocks only the merge or the deploy (a screen recording,
   production credentials, a check on a shared environment run by a person)
   does not stop the build: carry it to the handover.
5. No other branch or PR exists for this key:
   `gh api "repos/<owner>/<repo>/pulls?state=all&per_page=100" --jq '.[] | select(.head.ref | test("<KEY>-<n>-")) | [.number, .state, .head.ref] | @tsv'`.
   An open one means another session owns it: stop, unless you were asked to
   resume it (see Resuming).
6. Every open question the plan ties to this PR is answered, or has a
   provisional choice recorded in the decision log (`decisionLogPath`). Build
   the provisional choice exactly as recorded, and list it in the handover.
7. **Gates** from the plan's header and from this PR's section:
   - **A new dependency** stops the run, unless the issue quotes the user's
     own words "install that dependency" for that package and version. A new
     dependency needs those words for that package and version; an approval
     "in principle" is not enough.
   - **A protected path** (`guard.protectedPaths`): the PR may not edit it.
     If the step needs it, write the needed edit into the PR description under
     "Needs a human edit" and carry on with the rest. The guard hook denies
     these in the cloud; never route around it.
   - **A new environment variable** follows the project's rule for
     environment variables in the same PR.

     > **Adapt this to your stack.** State the rule here, for example: every
     > variable is set by CI for every environment, or has a default in code
     > with the variable as an optional override; never a value typed by hand
     > into one environment.

### 2. Read

In this order (craft.md, "Context"):

1. Root CLAUDE.md, and the CLAUDE.md of each package the PR touches.
2. The plan's header (Facts, Standards applied, Gates), this PR's section,
   its seams, and its rows in Delivery order, Exit check and Risks.
3. The spec requirements this PR delivers, and its merge-bar rows.
4. The ADRs and modules the plan names, and the schema for indexes.
5. The code at `origin/<base branch>`. The plan was written against an older
   commit (its header says which). Check each fact this PR rests on against
   today's code. A moved file or a renamed function is a "how" change: adapt
   and note it. A fact that no longer holds and changes what the PR must do is
   a "what" change: see "When the build departs from the plan".

### 3. Branch, tracker, change folder

- **Branch:** `<type>/<KEY>-<n>-<rest>`, where `<type>` and `<rest>` come from
  the plan's branch name in Delivery order (`feature/billing-1-invoice-contract`
  becomes `feature/ENG-1340-billing-1-invoice-contract`). The issue body
  states the result. Create it from `origin/<base>` ("Base: base branch,
  stacked or integration").
- **Tracker:** move the issue to In Progress.
- **Change folder:** `<changeFolder>/<spec-slug>/` (read `changeFolder` from
  factory.config.json), as the issue's **Change folder:** line names it
  (`billing-1`; `billing-parent` for a parent plan).
  - **Write only `pr-<k>.md`, for this PR.** Its name is unique to the PR, so
    PRs of the same plan built side by side never touch the same file.
    Never add, edit or delete `spec.md` or `plan.md` in the change folder:
    two parallel PRs that each add them conflict when the second one merges,
    and the copies drift from the tracker. Copies that earlier PRs already
    committed stay as they are.
  - `pr-<k>.md` holds, in this order:
    - a first line linking the plan (with its revision) and the spec in
      the tracker, which stay the only source;
    - the requirements this PR delivers, each with its words from the spec;
    - **the verification table for this PR:** each row in scope, copied
      from the spec's table with its category, its setup or test data, and
      the evidence expected; plus any budget from the spec's
      non-functional requirements that this PR touches;
    - the human steps it leaves;
    - as you go, its deviations from the plan.
    `verify-on-preview` reads its verification table from this file.
  - If the spec's table gives a row no category the playbook covers, pick the
    category from the plan's **Tests** and **Verify** lines, mark it
    `(category from the plan)` in `pr-<k>.md`, and list it under
    "Decisions to confirm".

### 4. Tests first

From the plan's **Tests (seams)** list and the merge-bar rows in scope:

1. Write each test and run it. See it fail, and for the right reason: an
   assertion about the missing behaviour, not a syntax error in the test
   (craft.md, "Tests first").
2. Commit them (`test(<scope>): ...`, with `Refs: <KEY>-<n>` in a cloud
   session, where no hook adds it), together with the change folder.
3. Push with `git push -u origin <branch>`, then open a draft PR at once,
   because CI starts when the PR opens and a preview can take many minutes:
   ```bash
   gh api repos/<owner>/<repo>/pulls -f title='<type>(<scope>): <what the PR delivers>' \
     -f head=<branch> -f base=<base> -F draft=true -F body=@/tmp/pr-body.md --jq .number
   ```
   The placeholder body holds the "Stacked on" line when there is one,
   `Refs <KEY>-<n>`, the plan link and "Description to follow". The title
   follows Conventional Commits.
4. Move the issue to In Review (the tracker guide: In Review when the PR
   opens), and attach the PR to the issue.

### 5. Implement

Take the plan's numbered steps for this PR in order, in increments
(craft.md, "Increments"). After each edit, run that file's typecheck, lint and
related tests. After each finished increment:

- the workspace typecheck, exactly as `checks.typecheck` in
  factory.config.json gives it;
- the codegen step (`checks.codegen`), if any, after any schema, function or
  shared-module change, and commit its output with it;

  > **Adapt this to your stack.** Code generation must never run against a
  > shared deployment (development, staging or production): run it against a
  > local backend, and never deploy to, read from or set configuration on a
  > shared environment that only its owner deploys to by hand.
- the workspace's lint and test suite (`checks.lint`, `checks.test`), run once
  with the output in a file;
- a commit and a push, so the preview stays on your latest code.

When anything unexpected happens, stop adding code and debug
(craft.md, "Debugging"). Do not push past a red test.

### 6. Repo gates

Run what the change touches. The plan's "Standards applied" says which apply;
the rows below are the floor.

| When | Run |
|---|---|
| Backend logic: a guard, a state write, a status value, a cleanup step | `sibling-paths`, then `prove-tests-fail` (`node .claude/skills/prove-tests-fail/red-on-base.mjs origin/<base branch> <workspace>`) |
| New tests in any workspace (`workspaces`) | `node .claude/skills/prove-tests-fail/red-on-base.mjs origin/<base branch> <workspace>` |
| Anything listed in `gates` (factory.config.json) | its `run` |
| UI | screenshots go to the proof |

With a global install, the script is under `~/.claude/skills/prove-tests-fail/`.

### 7. Self-review

Review your own diff, `git diff origin/<base branch>...HEAD`, as a reviewer
would (craft.md, "Self-review"): the five axes and the project's review
checklist (CLAUDE.md). Fix every Critical and High finding, then review again.
After the number of rounds in `selfReviewRounds` (default 3), a Critical or
High that is still open stops the run: report BLOCKED. Medium and Low findings
you leave go in the handover.

### 8. Verify

When every row that can be checked without the preview passes, run
`verify-on-preview` with `<changeFolder>/<spec-slug>/pr-<k>.md` as its scope.
Its stop rules apply. If CI goes red, use `fix-ci`. On a stacked PR with no
preview, run the preview rows on the integration draft PR's preview once it
holds your last commit; with no integration branch, they wait for the
retarget ("Base: base branch, stacked or integration").

### 9. Describe and hand over

1. Run `pr-description`. It writes `PR_DESCRIPTION.md` and never posts.
   Posting is this step's job: add `Refs <KEY>-<n>` and the plan and spec links
   if they are missing, then
   `gh api -X PATCH repos/<owner>/<repo>/pulls/<N> -F body=@PR_DESCRIPTION.md`.
   Never commit the file. For a PR a reviewer needs more than an hour for,
   say so in the handover: the plan should have split it.
2. Post the handover as a comment on the tracker issue, and link it from the
   PR. Use the template below.
3. **Done and ready.** Add the done label (`labels.agentDone`) only when all
   of these hold: the PR targets the base branch; CI is green on your last
   commit, apart from the checks in `ci.ignoredChecks` (normally none; see
   build-layer's layer gate); every in-scope row is PASS; no Critical or High
   finding is open; nothing in the PR waits on a human edit. A stacked PR stays
   a draft until its base merges, so it can never be merged out of order;
   reviewers can read it before.
   When a stacked or integration-based PR meets every other condition (CI green, every row that
   can run without the preview PASS, no Critical or High open, no human
   edit), end its handover with `READY (stacked)`. That counts as ready for
   the PRs stacked on it and for the layer gate in `build-layer`.
   ```bash
   gh api repos/<owner>/<repo>/issues/<N>/labels -f 'labels[]=<agentDone label>'
   ```
   A workflow then marks the draft ready for review (if your project has no
   such workflow, a person does). Otherwise leave it a draft, and say in the
   handover what stops it. The tracker issue stays In
   Review. A human reviews and merges.

## When the build departs from the plan

- **How it is built** (a file name, a helper reused, a test added, a fact in
  the plan that moved in the code): do it, and write it under Deviations in
  `pr-<k>.md` with the reason.
- **What it does** (a requirement changes, is dropped or is weakened; the PR
  must touch something outside its plan section; a fact the PR rests on no
  longer holds and that changes the outcome): stop that part. Don't decide.
  Report BLOCKED with a "Decision needed" section that names the options and
  the plan's decision rules that bear on them. A person updates the plan.
- **Every step is done, but the result is still wrong:** a requirement is
  missing. Don't patch around it. Name it, and stop as above.

## Resuming

If a branch and a PR already exist for the key and you were asked to resume:
check out that branch, read `pr-<k>.md`, the handover and the PR's comments,
and continue from the first unfinished step. Merge the base
(`origin/<base>`) into the branch if it is behind; never rebase a pushed
branch. If the PR is stacked and its base has merged, retarget it first
("Base: base branch, stacked or integration"), then run the preview rows that
waited.

## Stops

Report BLOCKED, naming the blocker and what would unblock it, when:

- preflight fails (a blocker with no ready PR is a wait, not a failure:
  report "waiting for <KEY>-<m>");
- a "what" deviation needs a decision;
- a Critical or High finding is open after `selfReviewRounds` review rounds;
- `verify-on-preview` or `fix-ci` reports BLOCKED;
- a credential is missing or rejected, or the session start hook reported a
  deploy key.

Don't stop for what a file, a query or a doc can answer. Don't pause between
steps to summarise.

## The handover

Post it on the tracker issue, stopped or finished:

```markdown
**build-pr handover: <KEY>-<n>, <plan> PR <k>**

**Where it ended:** <step>, <DONE (agent-done) | READY (stacked) | DRAFT | BLOCKED>: <why>
**PR:** <link> · **Branch:** `<branch>` · **Base:** `<base branch>` | `<branch>` (stacked on #<M>, merge it first) · **Last commit:** `<sha>`

**Delivered:** <requirements, each PASS / FAIL / BLOCKED, with the proof comment link>
**Deviations (how):** <each, with its reason>
**Decision needed (what):** <each, with options; only when BLOCKED>
**Built on provisional decisions:** <D-<n>, each with the choice built>
**Decisions to confirm:** <categories taken from the plan, anything else auto-decided>
**Left for a human:** <screen recording, protected-file edit, checks on a shared environment (run by its owner) or prod steps, merge order>
**Not verified:** <what, and why>
**Open review findings:** <Medium and Low left, each one line>
```
