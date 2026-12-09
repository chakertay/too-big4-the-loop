---
name: plan-to-tickets
description: Turn an accepted Plan document into tracker issues that build-pr can build, one per PR in the plan's Delivery order, under one parent issue, with blocked-by relations inside the plan and across plans, the human prerequisites, and the ready-for-agent label where the PR can be built now. Shows the list first and creates only on a yes. Re-running updates, never duplicates. Invoke when the user says "/plan-to-tickets", "ticket the billing 1 plan", "make the tickets for this plan", or before build-layer when a plan has no tickets yet. Not for specs, drafts or unplanned work.
---

# From an accepted plan to buildable issues

A `Plan:` document lists the PRs a spec needs, in a Delivery order
table, each with a section under Steps. This skill makes one tracker issue per
PR, so that `build-pr` can take one issue at a time and `build-layer` can see
which are ready. It makes no decision the plan does not make, and it never
changes what the plan says.

**Project facts.** This skill reads `factory.config.json` at the repo root:
`tracker.team`, `tracker.issuePrefix`, `tracker.specProject`, `tracker.guidePath`,
`documents`, `layerMapPath`, `decisionLogPath`, `baseBranch`, `changeFolder`,
`labels.readyForAgent`, `guard.protectedPaths`. Tool names are Linear's; for
another tracker use the mapping in the tracker guide (`tracker.guidePath`).

Tracker conventions: the tracker guide (read `tracker.guidePath` from
factory.config.json). Issue wording: the project's rules for writing issues
(CLAUDE.md). Short sentences, one term for one thing.

## Input

A layer of the delivery map (read `layerMapPath` from factory.config.json), or
one plan by its link or title, and the
layer to ticket. Tickets are made one layer at a time, when `build-layer`
opens that layer: ticket only the PRs that sit in it. A plan's PRs in a later
layer get their issues when that layer opens; the parent issue is made with
the plan's first ticketed layer and reused after. Read each plan with
`get_document` (or the file under `<changeFolder>/` when `documents` is repo).
Refuse, and say why, when:

- its Status line does not read Accepted;
- an open question the Delivery order names as a blocker has no answer and no
  provisional choice in the decision log (`decisionLogPath`);
- it has no Delivery order table.

Read its spec too: the issues quote the requirement ids and merge-bar rows.

The **spec slug** names the change folder that every PR of the plan shares:
`billing-<n>` for a numbered spec of a feature, `billing-parent` for the parent,
else a short kebab-case name of the spec's problem. Use the same slug in every
issue of the plan.

## What to read from the plan

For each row of Delivery order: the PR number, its title, its branch, its
base, its "Blocked by" cell and its requirements. From that PR's section under
Steps: the **Delivers** and **Blocked by** lines, the **Tests** and **Verify**
lines. From "What only a human can do" and "Exit check": every item that names
this PR.

Sort each "Blocked by" entry into one of four kinds:

| Kind | Example | Becomes |
|---|---|---|
| A PR of this plan | `2` | a blocked-by relation to that PR's issue. `build-pr` stacks on it while it is open |
| A PR of another plan | `parent 4`, `21 PR 2` | a relation to that plan's issue, if it is ticketed; else a line under "Waiting on other plans" |
| A question or decision | `Q14`, `D-<n> (provisional)` | answered or provisional: nothing; open: "Waiting on" and no `ready-for-agent` |
| A human step | `prod credentials (D-<n>)`, `ENG-123` | see below |

**Human steps.** Ask of each one: can the code and its tests be written and
pass CI without it? If yes (a Loom, production credentials, a staging run, a
deploy order), it blocks the merge or the deploy, not the build: list it under
"Before merge or deploy". If no, it blocks the build: link its issue as a
blocker when it has one (for example ENG-123), else list it under "Waiting
on", and leave off `ready-for-agent`. When unsure, it blocks the merge, not
the build: a draft PR waiting for a human step costs less than an idle plan.

**Protected files.** A PR whose steps change a protected path (read
`guard.protectedPaths` from factory.config.json; the plan marks it "out of
bounds") is built by a person: the guard hook denies those edits in a cloud
session. Make its
issue as usual, with `**Built by:** a person (protected files)`
under the **Plan PR:** line and no `ready-for-agent`. Issues it blocks stay
blocked until it is merged.

## The issues

**The parent issue,** one per plan. Title: `Build: <plan title without "Plan:">`.
Body: the plan and spec links, the Delivery order as a table with each PR's
issue key, and the plan's Exit check copied as a checklist. Status Todo.

**One child issue per PR,** with `parentId` set to the parent.

- **Title:** the plan's PR title as a task, prefixed with the spec's short
  name: `Billing 1 PR 3: create, verify and activate payment accounts`.
- **Status:** Todo when nothing blocks the build except other issues;
  Backlog when it waits on a question or a human step.
- **Labels:** `ready-for-agent` (`labels.readyForAgent`) when every build
  blocker is another issue (build-pr checks that those are Done) or is met.
  Add or remove labels with `addLabels` and `removeLabels`, never `labels`.
- **Relations:** `blockedBy` for each blocker issue.
- **Project:** the spec's tracker project, if it has one.
- **Body:**

```markdown
**Plan PR:** <spec short name> · PR <k>
**Layer:** <the delivery-map layer this PR sits in>
**Plan:** [<plan title>](<link>), revision <n> (<date>) · **Spec:** [<spec title>](<link>)
**Branch:** `<type>/<KEY>-<n>-<rest of the plan's branch name>` · **Base in the plan:** `<base branch>`, or the PR it stacks on as <KEY>-<m>
**Change folder:** `<changeFolder>/<spec slug>/`

**Delivers:** <requirement ids, each with its words from the spec, one line each>
**Merge-bar rows in scope:** <row names from the spec>

**Blocks the build:** <none, or each blocker with its link>
**Waiting on:** <open questions or human steps that stop the build; omit if none>
**Waiting on other plans:** <PRs of plans not yet ticketed; omit if none>
**Before merge or deploy:** <human steps, Loom for UI, production steps>
**Provisional decisions this PR builds:** <D-xxx: the choice; omit if none>

The plan's section for this PR is the build input. `build-pr` reads it live.
```

`<KEY>` is the issue prefix (`tracker.issuePrefix`); `<base branch>` is
`baseBranch`.

The **Plan PR:** line is how `build-pr` knows the issue came from a plan, and
how this skill finds its own issues again. Keep its form exactly.

Don't copy the plan's steps into the issue. The plan is the one source, and
copies drift. Don't add a suggested fix, a severity or an opinion.

## Order of work

1. **Find what already exists.** `list_issues` in the team (`tracker.team`) with
   `query: "Plan PR: <spec short name>"`, and the parent by its title. Match
   existing issues by their **Plan PR:** line.
2. **Show the list** before writing anything: a table of each PR with its
   title, status, label, blockers, "Waiting on", and whether it will be
   created, updated or left alone. Ask once for a yes. In an unattended run,
   don't create: post the table as a comment on the plan's parent issue if
   one exists, else report it, and stop.
3. **Create or update,** parent first, then the children in Delivery order,
   so each blocker exists before the issue that needs it. Create an issue
   first, then write its **Branch:** line, which needs its own key. Update an existing
   issue in place: its body, its relations, its label and its status (only
   from Backlog to Todo, or the reverse; never touch an issue In Progress or
   later).
4. **Link across plans.** Search the other plans' issues for any **Waiting on
   other plans** line that names a PR of this plan, and turn each into a
   blocked-by relation now that the issue exists. Do the same the other way
   for this plan's own lines.
5. **Read back** each issue you wrote and check its body, relations and
   label. A save can be undone by a race; write it again if so.
6. **Record on the plan:** add one line under its Status line,
   `**Tickets:** [<parent key>](<link>), made <date> by plan-to-tickets.`
   Add nothing else to the plan.

## Report

The parent link, then the table from step 2 with the final keys, then three
lists: the issues that are ready now, the issues waiting and on what, and the
cross-plan links still missing because the other plan has no issues yet.
