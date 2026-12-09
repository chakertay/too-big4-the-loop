---
name: integrate
description: Keep a delivery's integration branch current while nothing merges into the base branch. Merges every open plan PR of the open layers into one branch (integrationBranch in factory.config.json), in merge-strategy order, resolves only mechanical conflicts, merges the base branch in, and keeps a do-not-merge draft PR to the base branch for combined CI and a preview. Invoke when the user says "/integrate", "update the integration branch", "merge the open PRs into integration", or when build-layer lists PRs to integrate. Never merges anything into the base branch.
---

# Keep the integration branch current

**Project facts.** This skill reads `factory.config.json` at the repo root:
`github.repo`, `tracker.guidePath`, `baseBranch`, `protectedBranches`,
`integrationBranch`, `labels.agentDone`, `labels.doNotMerge`,
`checks.typecheck`, `checks.codegen`, `changeFolder`, `layerMapPath`,
`mergeStrategyPath`, `ci.ignoredChecks`. `<owner>/<repo>`: read `github.repo`
from factory.config.json; if it is null, run
`gh repo view --json nameWithOwner --jq .nameWithOwner` once. Tool names are
Linear's; for another tracker use the mapping in the tracker guide
(`tracker.guidePath`).

**When `integrationBranch` is null, this skill does not apply.** Say so and
stop: the delivery has no integration branch, and build-pr's "Blockers on two
stacks" rule covers PRs that need several open stacks.

Plan PRs are reviewed and merged into the base branch (read `baseBranch` from
factory.config.json) one by one, by a person, in the order of the delivery's
merge strategy. Until that happens, PRs that need code from several open
stacks have no branch that holds it all. The integration branch is that
branch: the base branch plus every open plan PR of the open layers, merged
together. New PRs that need several stacks are built on it (`build-pr`, "Base:
base branch, stacked or integration"), and its draft PR to the base branch
gives the combined code a CI run and a preview.

It is a build aid, not a release path. It is never merged into the base
branch, and nobody reviews it. Each plan PR is still reviewed and merged on
its own.

The branch is `integrationBranch`; the merge strategy is the document at
`mergeStrategyPath`; the delivery map's **Integration:** line (`layerMapPath`)
names the branch and its draft PR.

## Rules

- **Only merge.** `git merge --no-ff` of PR branches and of
  `origin/<base branch>`. Never a rebase, a cherry-pick, a squash or a
  force-push. Never edit code on this branch, apart from the two mechanical
  resolutions below.
- **Never push to a protected branch (`protectedBranches`), and never merge a
  PR.** Push only the integration branch.
- **Never** add `agent-done` (`labels.agentDone`) to the integration PR, or
  mark it ready.
- If `gh pr` or `gh issue` is refused (some cloud sessions allow only the REST
  API), use `gh api`.

## What goes in

Every open PR whose tracker issue carries a **Plan PR:** line and a **Layer:**
line naming a layer that is open (`build-layer`'s gate), plus its own stack.
It doesn't need to be ready: a PR still being built is merged in as it
stands, and merged again when its branch moves. `build-pr` checks readiness
before it builds on anything.

**Order:** the merge strategy's waves; inside a wave, the plan's Delivery
order. A stacked PR always comes after its base. Merging a stacked PR's
branch brings its base's commits too; that is expected.

## Steps

1. **Check out the branch.** `git fetch origin`. If
   `origin/<integration branch>` exists, check it out; else create it from
   `origin/<base branch>` and push it with
   `git push -u origin <integration branch>`.
2. **Merge the base branch in** (`git merge --no-ff origin/<base branch>`), at
   least once a day.
3. **Check for a hold first.** Before merging a PR, read its plan section and
   its tracker issue for a hold ("kept out of the integration branch until …",
   for example plan 3 PR 2 waiting on a vendor approval). If the condition is
   not met, skip the PR (and any PR stacked on it) and report it as "held".
   **Merge each PR branch in order** that has commits the integration branch
   lacks (`git merge-base --is-ancestor origin/<pr branch> HEAD` fails):
   `git merge --no-ff origin/<pr branch> -m "chore(integration): merge #<N> (<KEY>-<n>)"`.
4. **Conflicts.** Resolve only these two kinds:
   - Generated files (`guard.generatedPaths`): take either side, then run the
     codegen step (`checks.codegen`) and stage the result.

     > **Adapt this to your stack.** Code generation must never run against a
     > shared deployment (development, staging or production): if your
     > codegen talks to a backend, point it at a local, throwaway one.

     If `checks.codegen` is null, a conflict in generated files is not
     mechanical: treat it as "any other conflict" below.
   - Copies of a plan or spec in `<changeFolder>/<spec-slug>/plan.md` or
     `spec.md` (older PRs added them; `build-pr` no longer does): keep the
     newest revision, or for the same revision the one with the title line.

   Any other conflict: `git merge --abort`, skip that PR and every PR stacked
   on it, carry on with the rest, and report the conflict with its files.
   A person resolves it, never this skill. Once a person has resolved a
   conflict on the integration branch, record the files and how each was
   resolved in the merge strategy's "Known conflicts" section
   (`mergeStrategyPath`): the same conflict comes back when the PRs merge into
   the base branch.
5. **Check it.** Run the typecheck of each workspace the merges touched
   (`checks.typecheck`), output in a file. A failure that a single PR doesn't
   have on its own is an integration failure: report it, with the two PRs
   that collide. Don't fix code here.
6. **Push** the integration branch (`git push origin <integration branch>`).
7. **The draft PR.** If none is open from the integration branch to the base
   branch, open one through REST, as a draft, titled
   `chore(integration): <delivery> integration (DO NOT MERGE)`, with a body
   that says: do not merge or review; lists the PRs it contains; links the
   merge strategy. Add the `do-not-merge` label (`labels.doNotMerge`) if the
   repo has it. Keep its body's list current at each run.
8. **Delivery map.** Make sure its **Integration:** line names the branch and
   the draft PR.

## Report

PRs skipped for a hold are listed as "held", with the condition they wait on.

The integration commit pushed; the PRs merged in this run, with their head
commits; the PRs skipped and why (conflict files, stacked on a skipped PR);
integration failures from step 5; the draft PR's CI state, the checks in
`ci.ignoredChecks` ignored (build-layer's layer gate).

## When merging into the base branch starts

The person merging follows the merge strategy, PR by PR. This skill keeps
merging the base branch in, so the integration branch stays a superset. When
every plan PR it holds is in the base branch, close the draft PR and say so;
the branch is deleted by a person.
