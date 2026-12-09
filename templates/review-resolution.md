# Review resolution: <reviewer>, <YYYY-MM-DD>

Written by `resolve-review` phase 1. Phase 2 applies only the rows the approver
has filled in the **Approver** column.

## Summary

- **PRs in the batch:** <links>. Left out: <closed or out-of-scope PRs, one line>.
- **Points found:** <n>: <a> accept as asked · <o> accept in another form · <p> push back · <q> ask the reviewer.
- **Rework:** <if every point is accepted as asked> against <the recommended set>.
- **"What" points that need the approver:** <P-ids>.

## Points

| Id | PRs and comment links | Accurate? | Grounded? | How / what | Effect on this PR | Effect on later PRs | Documents to change | Recommendation | Approver |
| -- | -- | -- | -- | -- | -- | -- | -- | -- | -- |
| P1 | | accurate \| outdated (commit) \| inaccurate \| unclear | grounded (cite) \| partly \| not grounded \| preference | how \| what | | none \| merge only \| adapt \| rebuild | | accept \| other form \| push back \| ask | <approved, date> |

## Per point

### P1: <the point in one line>

**Reasoning:** <accuracy, grounding, how or what, effects, with sources>.
**Draft reply:** <short, specific, citing the source>.

## Apply order

1. <lowest PR in the stack>: points <P..>.
2. <PR above it>: merge only | adapt (<points>).

## Lessons

<Points a rule in the build skills would have prevented. Proposed text only.>

## Done

<Each row marked done with its commit, once phase 2 has replied in the thread.>
