---
name: build-layer
description: Find which plan issues of the current delivery-map layer can be built now and start one cloud build session per issue. Opens the next layer only when every PR of the current one is ready for review with CI green. Reads the issues plan-to-tickets made for the layer, keeps those whose blockers are merged or ready to stack on and that no session owns, and prints the prompt for each cloud session (by hand) or starts them (once automation is on). Also reports what is blocked, waiting for review, or stopped BLOCKED. Invoke when the user says "/build-layer", "what can we build now", "dispatch layer 1", "start the next builds", or on its schedule once automated.
---

# Dispatch builds

`plan-to-tickets` makes the issues. `build-pr` builds one. This skill decides
which to start, and starts them. It writes no code.

**Project facts.** This skill reads `factory.config.json` at the repo root:
`github.repo`, `tracker.guidePath`, `baseBranch`, `protectedBranches`,
`integrationBranch`, `skillsBranch`, `labels.readyForAgent`,
`labels.agentDone`, `layerMapPath`, `ci.ignoredChecks`, `wipLimit`.
`<owner>/<repo>`: read `github.repo` from factory.config.json; if it is null,
run `gh repo view --json nameWithOwner --jq .nameWithOwner` once. Tool names
are Linear's; for another tracker use the mapping in the tracker guide
(`tracker.guidePath`).

## Layer by layer

Building follows the delivery map's layers, one at a time. The map (read
`layerMapPath` from factory.config.json) is the source for the layer order and
for which plans, and which of their PRs, sit in each layer. For example: 0:
parent; 1: plans 1, 2; 2: plans 3, 4; pre-launch: plan 5. A plan can have PRs
in more than one layer (billing 1: PRs 1 to 5 in layer 1, the rest before
launch); each issue's **Layer:** line says which.

**The current layer** is the lowest layer with an issue that is not yet
ready. Only its issues are started. Inside it, PRs run in parallel and stack
on each other.

**The layer gate.** The next layer opens when every issue of the current
layer has a PR that is merged into the base branch (read `baseBranch` from
factory.config.json), or is **ready** (as build-pr's preflight item 3 defines
it: `agent-done` (`labels.agentDone`), `READY (stacked)`, or a person's PR
ready for review), **and** CI is green on that PR's latest commit, apart from
the checks in `ci.ignoredChecks` (normally none):

```bash
gh api "repos/<owner>/<repo>/commits/<head sha>/check-runs?per_page=100" \
  --jq '[.check_runs[] | select(.name as $n | [<ignored check names, quoted, comma-separated>] | index($n) | not) | select(.conclusion != "success" and .conclusion != "skipped" and .conclusion != "neutral")] | length'
```

`0` is green. **The checks in `ci.ignoredChecks` are ignored:** each fails on
the base branch itself, for a reason (its `reason` field) that no PR causes or
can fix. An ignored check's failure neither holds the gate nor stops
`agent-done`. Report it once in the layer's line, not per PR. Remove its entry
when the check is green on the base branch again. Issues marked **Built by:**
a person count too: the gate waits for their PRs as for any other. When the
gate opens, PRs of the next layer may stack on PRs of the current one that are
not merged yet.

When the gate opens, the next layer has no issues yet (tickets are made per
layer). Say so, list its plans, and ask to run `plan-to-tickets` for them. In
an unattended run, report it and stop: making issues needs a yes.

## Input

A layer of the delivery map (`billing layer 1`), or nothing for the current
layer. Asked for a layer above the current one, refuse and show what still
holds the gate.

And the mode: **by hand** (the default) or **start** (only once automation is
turned on; see the end of this file).

## 1. Find the frontier

For each plan in the current layer, list its parent's children
(`list_issues` with `parentId`) whose **Layer:** line names the current layer.
An issue is **ready to start** when all of these hold:

- it has the `ready-for-agent` label (`labels.readyForAgent`) and its status
  is Todo;
- each blocker's PR is merged into the base branch, or open and ready
  (`agent-done`, `READY (stacked)`, or a person's PR ready for review), and the
  unmerged ones either sit on one chain, so `build-pr` can stack on the top
  one, or are all already in the integration branch (read `integrationBranch`
  from factory.config.json; build-pr's "Base: base branch, stacked or
  integration" section). Unmerged blockers on separate stacks that the
  integration branch doesn't hold yet put the issue under "To integrate"
  first. With no integration branch (`integrationBranch` is null), build-pr's
  "Blockers on two stacks" rule applies instead;
  Issues with no unmerged blocker open in parallel on the base branch;
- no branch or PR exists for its key (the search in build-pr's preflight);
- no comment on it says `build-layer dispatched` within the last 2 hours. An
  older dispatch comment with no branch and no PR for the key means its
  session never started (a session pushes its branch within minutes): the
  issue is ready to start again, and the report lists it as "re-dispatched".

Order the ready issues by their plan's Delivery order. Plans marked safety
go before hygiene.

## 2. Work-in-progress limit

Read `wipLimit` from factory.config.json. When it is null (the default),
there is no limit on open agent PRs: every issue that is ready to start is
started. When it is a number N, count the agent PRs waiting for review (those
labelled `agent-done`, and drafts whose last handover ends `READY (stacked)`),
and start only as many ready issues, in the order above, as keep that count at
N or fewer; list the rest as "held by the WIP limit". Either way, review is
the slow step, so the report says how many agent PRs wait for review (list 3,
"Needs a person").

## 3. Start

Start nothing, and post nothing, while the layer gate holds the layer: an
issue of a layer that isn't open yet is never marked dispatched. For each
issue you start, post a comment on it just before you print or start its
prompt: `build-layer dispatched <date and time>, <by hand | started>`.

**Which prompt.** Read `skillsBranch` from factory.config.json. If it is
null, the skills are in the base branch: use the base-branch prompt below. If
it is set, check whether the skills have reached the base branch since:
`git fetch origin <base branch> && git cat-file -e origin/<base branch>:.claude/skills/build-pr/SKILL.md`.
If they have, use the base-branch prompt. If not, use the branch prompt, with
`<skills branch>` = `skillsBranch`.

**By hand.** Print, for each issue, the prompt to paste into a new Claude Code
cloud session on this repository:

```text
Build <KEY>-<n> with the build-pr skill.

The skill is on <base branch>. First run:
  git fetch origin <base branch> && git checkout -B "$(git branch --show-current)" origin/<base branch>
Then read .claude/skills/build-pr/SKILL.md and follow it for <KEY>-<n>.
Read the other skills it names from .claude/skills/ on this checkout.
You may commit and push the issue's own branch and open a draft PR, to <base branch>
or stacked on the PR it depends on, through gh api. Never push to <protected
branches>, and never merge.
```

The branch prompt:

```text
Build <KEY>-<n> with the build-pr skill.

The skills are on the branch <skills branch>, not on <base branch>. First run:
  git fetch origin <base branch> && git checkout -B "$(git branch --show-current)" origin/<base branch>
  git fetch origin <skills branch> && git worktree add /tmp/build-skills FETCH_HEAD
Read /tmp/build-skills/.claude/skills/build-pr/SKILL.md and follow it for <KEY>-<n>,
including its "Skills from a branch" rule: read every skill and doc it names from
/tmp/build-skills, work only in your checkout, never edit or commit anything under
/tmp/build-skills.
You may commit and push the issue's own branch and open a draft PR, to <base branch>
or stacked on the PR it depends on, through gh api. Never push to <protected
branches>, and never merge.
```

`<protected branches>` is the list in `protectedBranches`.

**Started.** Once automation is on, start the same prompt as a session
through the scheduled-task tools (a one-time run per issue), in the same
environment.

## 4. Report

Six lists, each issue with its key, plan PR and link:

0. **The layer:** the current layer, and the gate: each of its issues with
   its PR, ready or not, and CI green or not. Say "gate open" or what holds it.
1. **Started now,** then any "held by the WIP limit".
2. **Blocked,** with the first blocker of each: an issue not Done, a PR not
   merged, a question, a human step. Group the human steps by owner, so each
   person sees what only they can unblock.
3. **Needs a person:** agent PRs that are ready for review (label
   `agent-done`), drafts whose last handover says DRAFT or BLOCKED, PRs
   whose CI is red (offer `fix-ci`), and PRs whose latest review requests
   changes (state "changes requested", the check in resolve-review phase 1
   "Collect the batch"). Stacked drafts are listed with the PR
   they wait on, so a reviewer can read them early. Group the
   changes-requested PRs by reviewer and print one prompt per reviewer, with
   the same checkout lines as the start prompt, base branch or skills branch
   by the same check:

   ```text
   Resolve the requested changes from <reviewer> with the resolve-review skill.
   <checkout lines as the start prompt prints them>
   Read .claude/skills/resolve-review/SKILL.md and follow it, naming <reviewer>
   and these PRs: <PR numbers>. Phase 1 only: stop at the verdict document.
   ```

   With the skills on a branch, read
   `/tmp/build-skills/.claude/skills/resolve-review/SKILL.md` instead, as the
   branch prompt does.
4. **To restack or finish:** stacked agent PRs whose base PR has merged or
   has new commits, and PRs whose handover has a **Merge-blocked until #<M>
   is in `<base branch>`** step whose #<M> has now merged. For each, print the
   prompt `Resume <KEY>-<n> with build-pr: restack it and finish verification.`,
   with the same checkout lines as the start prompt, base branch or skills
   branch by the same check. Also PRs built on the integration branch whose
   needed PRs are now all in the base branch: they are retargeted.
5. **To integrate** (only when `integrationBranch` is set): open plan PRs of
   the open layers whose branch has commits the integration branch lacks
   (`git merge-base --is-ancestor origin/<pr branch> origin/<integration branch>`
   fails), and the base branch if it moved. Print one `integrate` prompt for
   them all:

   ```text
   Update the integration branch with the integrate skill.

   The skills are on the branch <skills branch>, not on <base branch>. First run:
     git fetch origin <skills branch> && git worktree add /tmp/build-skills FETCH_HEAD
   Read /tmp/build-skills/.claude/skills/integrate/SKILL.md and follow it, reading
   every skill and doc it names from /tmp/build-skills and never editing anything there.
   Merge into <integration branch>, in the merge strategy's order: <the PRs listed>.
   Push only <integration branch>. Never push to <protected branches>, and never merge a PR.
   ```

   With the skills on the base branch, drop the worktree line and read
   `.claude/skills/integrate/SKILL.md`.

## Turning automation on

Automation stays off until the pilot (the parent plan's first PR) and layer 1
have gone through by hand. To turn it on, a person creates a scheduled task
that runs `/build-layer <layer> start` each weekday, and, if wanted, a GitHub
trigger on a pull request merged into the base branch. Draft PRs start no
routine trigger, so a build session never triggers on its own drafts.
