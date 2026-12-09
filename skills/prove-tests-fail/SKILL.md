---
name: prove-tests-fail
description: For every test a PR or branch adds, find the line of production code that makes it fail, and report the tests that would stay green if the change were reverted. Runs red-on-base.mjs from this skill's folder, checks every behaviour the change delivers has a test that fails without it, then breaks the risky lines by hand. Invoke when the user says "/prove-tests-fail", "can these tests fail", "would this test catch a revert", "which line makes this test fail", before opening a fix PR, or from a review when a PR adds or changes tests.
---

# Prove the tests can fail

The rule is "prove every new test can fail". It is the rule most often broken
in review findings about tests: tests that assert the helper while the bug was
in the caller, tests that pass on the old code, fixtures too small to reach the
bug. This skill turns the rule into a result per test.

The question for each new test is: **which line of production code makes this
test fail?** A test with no answer guards nothing.

**Project facts.** This skill reads `factory.config.json` at the repo root:
`baseBranch`, `workspaces`, `testRunner`, `checks.testFile`.

## 1. Where to run

A checkout with its dependencies installed (a fresh git worktree often has
none). For someone else's PR, fetch it there:

```bash
git fetch origin pull/<N>/head:pr-<N> && git checkout pr-<N>
```

Your own branch works as it is, committed or not.

## 2. Run the script for each workspace the PR touches

For each workspace in `workspaces` (read it from factory.config.json) that the
change touches, with the base branch (read `baseBranch` from
factory.config.json):

```bash
node <this skill's folder>/red-on-base.mjs origin/<base branch> <workspace>
```

The script sits beside this file: `.claude/skills/prove-tests-fail/red-on-base.mjs`
in a project install, `~/.claude/skills/prove-tests-fail/red-on-base.mjs` in a
global one.

It runs the branch's new and changed tests against the production code the
branch started from: the merge-base of `origin/<base branch>` and `HEAD`, not
today's base branch. Its source files are rolled back to that commit, its tests
are kept, and every file is put back exactly as it was afterwards, uncommitted
edits included. If the branch is behind the base branch it says by how much;
merge the base branch first when the gap touches the same files. It sorts each
test:

| Result | Meaning | What you do |
| -- | -- | -- |
| red | Fails on an assertion against the old code | Done. Name the assertion and the behaviour it pins. |
| error-only | Fails only because a helper the PR adds does not exist on the base | Step 3. The test may only exercise the helper. |
| green | Passes on the old code | Fine for a refactor or for behaviour that already worked. For the PR's fix, step 3. |

Limits: it only rolls back source files inside the workspace you name (a
shared-code change behind another workspace's test needs that workspace run
too), and it runs vitest only. If `testRunner` is not `vitest`, skip this step:
every new test goes to step 3. For a workspace whose checks run only in CI, go
straight to step 3, on the PR's CI rather than locally.

## 2b. Every behaviour the change delivers has a red test

List what the change is supposed to do: each acceptance criterion in the spec,
or for a bug fix, the expected behaviour the issue describes. For each one,
name the test that went **red** in step 2. A behaviour with no red test is a
gap: add a test that fails on the base and passes on the branch.

## 3. Break a production line by hand, safely

Use this for the error-only and green tests from step 2, and for step 3b.

1. **Snapshot first.** Copy the file you are about to break to a backup inside
   the checkout, under a name no other session uses:
   `cp src/billing/charge.ts src/billing/charge.ts.ptf-bak`.
   Never back up into a shared folder such as `/tmp`: parallel sessions share it
   and overwrite each other's files.
2. Find the production line the test claims to protect: the place the new
   helper is CALLED from (for example `checkout.submit` calling the gate, not
   the gate function itself), or the exact line of the fix.
3. Break only that line: delete the call, invert the condition, restore the
   old value. One change at a time.
4. Run only the test file, with the single-file command (`checks.testFile`)
   from the workspace dir.
5. Record red or green, then **restore from your snapshot** and delete it:
   `mv src/billing/charge.ts.ptf-bak src/billing/charge.ts`.
   Never restore with `git checkout HEAD -- <file>`: it resets the whole file to
   the last commit, so on a branch that is not committed yet it erases the fix,
   and `git status` then looks clean.

A test that stays green when its production line is broken does not guard
that line. Say so plainly, with the line.

## 3b. Then go the other way: the risky changed lines

Step 2b proves the behaviours. Some lines carry no behaviour a test would
notice, yet break production when wrong: an output-validation field that the
test harness never checks, a second branch of the same function, the `else` of
a new condition, a clear on one path only. For those, start from the code:

1. List the branch's changed production lines against the merge-base:
   `git diff $(git merge-base origin/<base branch> HEAD) -- <workspace> ':!*.test.ts'`.
2. Keep the risky ones: guards and checks, state writes and status values,
   money and credits, output validators, cleanup steps, and the review
   catalog's bug families (a swallowed error, an unindexed read, one state
   change split across two transactions). Leave out markup, copy, logging and
   types.
3. Break each risky line or group alone (step 3) and run the test files that
   cover that module.
4. A line or group that leaves every test green is **unguarded**. Add a test
   that drives that exact path through the public function, or say in the
   report why it needs none (for example: unreachable today, with the reason).

## 4. Report

One row per new test, context first:

| Test | Production line that makes it fail | Result |
| -- | -- | -- |
| plain-English name of what the test protects | `file:line`, or "none found" | red / stays green when broken |

Then one row per behaviour from step 2b with its red test, and one row per risky
line from step 3b that no test turned red: `file:line`, what it does, and the
test you added or why none is needed. Report what you broke and what went red;
never state "every line is covered" as a claim of its own.

Then one sentence on the PR as a whole: does anything in it fail if the fix is
reverted? If the answer is no for a bug-fix PR, that is a finding for the
review, not a nit.

## Do not

- Do not count a TypeError or a missing export as proof. It shows the helper
  is new, not that the production path is covered (a test of an id-format
  helper can fail on the base only because the helper did not exist yet;
  reverting the call site would have left it green).
- Do not edit the PR's tests to make them fail. You are measuring them.
- Do not leave a broken line or a `.ptf-bak` file behind. Before you finish,
  `git diff --stat` must match what it showed before you started.
