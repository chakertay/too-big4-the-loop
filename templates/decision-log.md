# Decision log

Every decision that changes or settles what a spec, plan or PR does goes here,
one row per decision, numbered in order. Rows are never edited or deleted
after the fact: a later decision that changes an earlier one is a new row that
names the row it supersedes, and **the newest decision wins**. A provisional
decision is built exactly as recorded until it is confirmed or superseded.

| # | Date | Question (with sources) | Decision | Reason | Rule applied | Documents changed | How to reverse | Status |
| -- | -- | -- | -- | -- | -- | -- | -- | -- |
| D-1 | YYYY-MM-DD | <the question, with links to the comment, review thread or grill round that raised it> | <what was decided> | <why, in one or two sentences> | <the rule or principle that decided it, e.g. "the plan decides what, the code decides how"> | <spec, plan sections and PRs updated, each with its revision> | <what undoing it would take> | provisional \| accepted by <name> \| superseded by D-<n> |

## Columns

- **Question (with sources):** state it so someone who missed the discussion understands it; link every source.
- **Rule applied:** name the rule, so the same question gets the same answer next time. "Preference" is a valid answer; say so.
- **Documents changed:** a decision the documents don't reflect is a defect. List each change with its revision line.
- **How to reverse:** the cost of changing your mind, so a later reader knows whether reopening it is cheap.
- **Status:** `provisional` (a build may proceed on it), `accepted by <name>`, or `superseded by D-<n>`.
