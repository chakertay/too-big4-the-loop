# Merge strategy: <delivery name>, layers <n–m>

Plan PRs are reviewed and merged into the base branch one by one, by a person,
in this order. `integrate` merges open PRs into the integration branch in the
same order, so conflicts show up there first.

## Waves

| Wave | PRs, in merge order | Why this order |
| -- | -- | -- |
| 1 | <#A (KEY-1), #B (KEY-2)> | <foundations: schema and shared contracts first> |
| 2 | | |

Inside a wave, follow each plan's Delivery order. A stacked PR always merges
after its base.

## Holds

PRs kept out of the integration branch until a condition is met.

| PR | Held until | Why |
| -- | -- | -- |

## Known conflicts

Every conflict a person resolved on the integration branch, so the same
resolution is applied when the PRs merge into the base branch.

| Files | PRs that collide | How it was resolved | Date |
| -- | -- | -- | -- |
