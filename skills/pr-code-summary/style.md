# Review Writing Style — Context First

How to write PR review findings and PR code summaries in this repo, so that a
reviewer can read them **without opening the code**.

This applies to: manual reviews posted in chat, the findings of a review pass,
and the summary document produced by the `pr-code-summary` skill
([`SKILL.md`](SKILL.md), in this folder).
It governs the *prose*; [`structure.md`](structure.md) governs the *document
structure* (sections, code blocks, severity table). Where they overlap, this
file wins on wording.

---

## Big picture

- **The reader has not memorized the codebase and will not open the files.**
  Write for someone who understands the product but has never seen this
  function. That single assumption generates every rule below.
- **Context before mechanism, always.** Explain what the thing *is* and what
  the reader would *see go wrong*, then explain the code that causes it. Never
  the reverse.
- **A symbol name is not an explanation.** `batchBudget` double-subtracts
  `scheduledInWindow` tells a stranger nothing. Neither do the codebase's own
  nouns — window, row, event, guard, bucket, the substitution.
- **Concrete numbers do the persuading.** One walked-through scenario with real
  values beats three paragraphs of description.
- **`file:line` is a pointer for the author, never the explanation.** It goes
  last, after the reader already understands the problem.
- **Why this exists:** reviews were repeatedly unreadable because they were
  written as if the identifiers carried the meaning. Treating unmemorized code
  as self-evident is the single most common failure mode of these reviews.

---

## The shape of one finding

Six parts, in this order. Parts 1–5 contain no code and no identifiers; part 6
may.

1. **What this part of the system does**, in plain words. Name the real-world
   thing: "the date range the user picked on the dashboard (say, Last 30 days)",
   "one line on the cloud provider's invoice", "one generated report".
2. **What the code did before this PR.**
3. **What this PR changed.**
4. **What now goes wrong** — a concrete scenario with real numbers. For
   example: "the job sends 60/day and runs every 4h, so 10 per run.
   Round 1 sends 3. Round 2 now thinks 4 are left instead of 7."
5. **Why it matters** — in business terms: over-sending, under-sending, spam
   risk, wasted LLM spend, stalled jobs, starved tenants, a wrong number
   on a customer's invoice.
6. **How to fix it**, then the `file:line` pointer.

Open with the user-visible symptom: *"the dashboard will show $36 of storage cost
when the provider actually billed $154, labelled as the real invoice"* — then the
mechanism. Never open with a snippet or with which `if` is missing a check.

---

## Rules

- **Never let a bare identifier do explanatory work.** Introduce the
  plain-English name first — "the per-run pacing budget" — then the variable
  name once, then keep using the plain-English name.
- **The codebase's own nouns are banned as explanation.** They read as
  self-evident to whoever just read the diff and as noise to everyone else. If
  a term is unavoidable, define it once in the reader's terms and reuse that
  definition.
- **Don't recycle the PR author's vocabulary.** A PR description — human- or
  AI-written — is full of house jargon. Quoting it back is not explaining it.
- **Label the provenance of every finding:** pre-existing bug, introduced by
  this PR, or made worse by this PR. This gets asked constantly.
- **Say what is still protected.** "The daily cap still holds — only the
  per-run pacing leaks." Scope prevents panic.
- **Numbers over adjectives.** "~4x under-reported" not "significantly
  under-reported".
- **If challenged, re-verify against the code before defending.** Concede
  plainly when the mechanism was described wrong.
- **Findings go in chat, not as PR comments** — never post review comments
  unless explicitly asked.

---

## Applying it to the PR code summary

The summary document is code-block-heavy and grouped by change, which pulls
against the rules above. Reconcile it like this:

- The **Big picture** section is pure part-1-through-5 prose. No identifiers, no
  file paths.
- Each numbered section's **context sentence** is the plain-English frame; the
  code block below it is then legible as *"this is the code that does what we
  just explained."* Details are allowed once the context is established — that
  ordering is the whole point.
- Inline comments in code blocks explain **why**, not what.
- **Known gaps table** rows read as symptoms, not code observations: "the cost
  dashboard under-reports storage spend by ~4x" — not "missing null check in the
  pricing lookup". Mechanism and `file:line` go in the row's detail or in the
  section above, never in the summary cell.
