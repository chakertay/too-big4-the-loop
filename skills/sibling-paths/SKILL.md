---
name: sibling-paths
description: List every other path that reaches the state a change touches, and check whether the change reached it too. Use before opening a PR that adds or changes a guard, a state write, a status value, a predicate or a cleanup step, and as a review pass on such a PR. Invoke when the user says "/sibling-paths", "sibling paths", "what else reaches this", "did we miss a path", "every path that reaches this state", or from a review pass as a deep pass.
---

# Sibling paths

The largest group of review findings is often one bug shape: a change fixes or
guards one path into a state and misses a sibling that needs the same
treatment. Examples of the shape:

- A sandbox mode writes to the customer's real CRM, because only one of the two
  paths that reach the CRM got the sandbox guard.
- Several recovery paths (retry, regenerate, resume) re-queue work under the
  old owner after the main path was fixed, so the work goes out under the
  wrong account.
- Disconnecting an integration cascade-deletes records still in use, while the
  confirmation dialog promised the data stays.
- A record removed from a synced list and then re-added is never processed
  again, fixed on one sync path and broken again on another.

Lint and types catch a minority of these (a write that bypasses its single
writer, a status union that is not handled everywhere). The rest are found
only by someone listing the siblings on purpose. This skill is that list. It is
a procedure, not a judgement call: run every step, and write the table at the
end even when every row says "reached".

**Project facts.** This skill reads `factory.config.json` at the repo root:
`baseBranch`, `workspaces`.

## Step 1: name what the change protects

From the diff (`git diff origin/<base branch>...HEAD`, with the base branch
read from `baseBranch` in factory.config.json, or `gh pr diff <n>`), write one
line per change of these kinds:

| Kind | Example |
| -- | -- |
| A guard or check added or changed | "skip orders whose account is paused" |
| A write to a field that something else reads | "set `reviewRequired` when flagging" |
| A new value of a status-like field | "new order status `not_visible_in_source`" |
| A predicate or helper whose meaning changed | "what counts as a send" |
| A cleanup, revoke or reset step | "revoke the provider's access token on disconnect" |

If there are none, say so and stop.

## Step 2: find every sibling, mechanically

For each line from step 1, run the searches that apply and keep the raw list.
Search from the source roots of the workspaces the change touches
(`workspaces`) unless noted.

**Every writer of the field.** A guard on one writer protects nothing if
another writer exists.

```bash
rg -n "\b<field>\s*:" <source roots> --glob '!*.test.ts' --glob '!<generated files>/**'
rg -n "\.<field>\s*=" <source roots> --glob '!*.test.ts'
```

> **Adapt this to your stack.** If your project routes a field through one
> writer (and perhaps a lint rule bans direct writes around it), check the
> change goes through that writer and move on. A lint ban that matches object
> literals only misses a patch built in a variable first, so that case still
> needs this search.

**Every caller of the function you changed.**

```bash
rg -n "<functionName>\b" <source roots> --glob '!*.test.ts'
```

If callers reach the function through a generated reference or a registry
(an RPC name, a route table) rather than the bare name, search for that
reference too.

**Every reader of a new status value.** Find every place that lists or
compares values of the same field, then check each one handles the new value:

```bash
rg -n '"<an existing value of the same field>"' <source roots> --glob '!*.test.ts'
```

A reader that is a `switch` over the union is caught by typecheck only if it
has no `default` (unless an exhaustiveness lint rule is enabled, a `default`
hides a new value). A hand-written array or `Set` of some of the values is
caught by nothing: it must be a total `satisfies Record<Status, ...>` map or
derive from the canonical list of values.

**Every entry point that reaches the state.** List the public and internal
functions that can lead to it, then walk the five sibling families below. They
account for most misses of this shape:

| Family | Siblings to check |
| -- | -- |
| Lifecycle round trip | connect, disconnect, reconnect (same tenant and a different tenant), delete, restore, remove then re-add, pause then resume, redo |
| Manual vs automated | the scheduled or background path, and every operator action that reaches the same state: approve and send, don't send, edit, regenerate, retry, try again, wake, bulk retry, sync now |
| Integration parity | every integration that feeds the same data, e.g. CSV import and each CRM; the same rule usually applies to all of them |
| Create vs edit vs duplicate vs import | the create form, the edit form, duplicate, CSV import, seed scripts |
| Sandbox vs production | sandbox or simulation modes, replay tools, preview environments; each must either get the guard or be exempt on purpose |

**Every counter, cache or derived field fed by the state.** If the change adds
a row kind, status or link type, list what counts or summarises it (stats
rows, aggregates, cost rollups, dashboard tiles, chat or email snapshots,
in-app notifications) and check each.

## Step 3: classify each sibling

For every sibling found, decide one of:

- **Reached**: the change covers it. Cite the line.
- **Exempt on purpose**: it must not get the change. Say why in one sentence.
- **Missed**: it needs the change and does not have it. This is a finding.
- **Unknown**: you could not tell. This is also a finding; say what would settle it.

Do not mark a sibling "reached" because it calls a shared helper unless you
read the helper and the guard is inside it.

## Step 4: report

Write the table, then the findings. Keep the reader in mind: they have not
read the code, so give the context before the mechanism.

```markdown
### Sibling paths for: <one-line description of what the change protects>

| Sibling path | Family | Status | Evidence |
| -- | -- | -- | -- |
| Scheduled send | manual vs automated | reached | sendIntent.ts:42 calls the new guard |
| Operator "Approve and send" | manual vs automated | missed | reviewActions.ts:233 sends without the check |
| Sandbox send | sandbox vs prod | exempt | sandbox never sends to a real mailbox |

**Missed: operator approve-and-send skips the paused-account check.** An operator approving a draft on a paused account still sends it ... (symptom first, then the code, then `file:line`).
```

Every "missed" or "unknown" row gets a finding paragraph. If every row is
"reached" or "exempt", say "No sibling path missed" so the reader knows the pass
ran.

## When run from a review pass

Run it on each changed guard, write, status value, predicate and cleanup step
in the diff. Fold the "missed" and "unknown" rows into the review findings with
provenance: "introduced by this PR" when the PR added the guard and missed the
sibling, "pre-existing" when the sibling was already missing before the PR.
