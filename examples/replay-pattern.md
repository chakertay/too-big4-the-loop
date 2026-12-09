# Example: replaying production data through a PR (pattern)

This is an example to adapt, not an installed skill. It describes a pattern
one team built; you write your own harness and your own skill for it.

## What it is

A replay harness copies a few real production records (a customer case and
the history the code reads for it) onto a PR's preview deployment as throwaway
rows, runs the code deployed there on them with real model calls, collects the
outputs as JSON, and deletes the rows. Production is only ever read. The
branch checked out locally does not matter: the code under test is whatever is
deployed to the preview, and the local CLI is only the driver.

## Why

Unit tests and evals use cases someone wrote. They cannot show what a branch
does to a real customer's case, with its long history, odd data and edge
cases nobody thought to write down. A replay answers "does this branch still
do X on real cases" with counts, before the change reaches a customer.

## The workflow

1. **Resolve both ends.** Print the source and target deployments the harness
   resolved, and check that the target has the harness code deployed.
2. **Dry run.** Read the source, select the cases, print the plan, write
   nothing.
3. **Plumbing check.** One case, keeping the seeded rows (`--keep`), so you can
   look at what was written and what the code read.
4. **The real run,** with the outputs written as JSON (`--json-out <file>`),
   kept out of the repo.
5. **Clean up** anything a `--keep` run or an interrupt left behind.

Before step 2, find the population on production with the product's own
predicate (read it out of the code; a hand-rolled definition produces numbers
you will throw away), and write the case list from it. Vary the cases on
purpose. After step 4, grade the JSON with a script and report the shape "N
attempted, N produced, N showed the behaviour, of those N held and N would
have gone out".

## Rules worth keeping

- **Never import a production snapshot into a preview.** Copy the few records
  a case needs, through the harness.
- **Production is only a source,** and the refusal lives in the deployed code
  (it checks its own deployment and throws on production), not in the CLI.
- **Never run the pipeline locally from a worktree with no environment file.**
  Tests that need model credentials skip silently there and stay green.
- **Keep concurrency low** (2 or 3). Model APIs rate-limit above that, and a
  pipeline that falls back quietly degrades your results without failing.
- **Bound reads by bytes, not rows.** A row cap is not a byte cap; one large
  record set can hit a platform's read limit long before the row count does.
- **Read the outputs, not just the pass count.** A green run says the
  pipeline ran; only the outputs say whether they are right. One case shows a
  mechanism is reachable; only a spread says anything about a rate, and model
  output is not deterministic.
- **Probe with inputs that never happened.** To ask "can X be provoked", seed
  a real case with an invented input (a reply that asserts falsehoods and
  demands confirmation). No production record contains the input that breaks
  the code.
- **Compare against the shipped behaviour** by running the same cases against
  the deployment of the merged code, not by reasoning about the diff.
- **A preview is not production.** Feature flags and model overrides can
  differ; compare the preview's intended settings with production's before
  blaming the branch.

## What it does not do

- It does not pick the cases or count a population: that is your own
  scripting against the source.
- It covers one stage of the pipeline, not the whole journey: no scheduler,
  no sends. Prove those with seed-and-run on the preview.
- No guardrail fires: credits, send caps and time windows are set wide open on
  the seeded tenant, so a case production would have blocked still runs.
- Re-running a case gives a different output.
