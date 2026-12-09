# Layer map: <delivery name>

The delivery map for one body of work. `build-layer` builds one layer at a
time: the next layer opens only when every PR of the current one is merged or
ready, with CI green. `plan-to-tickets` tickets one layer at a time, when it
opens.

**Integration:** <integration branch and its draft PR, or "none">.
**Status:** <current layer, and what holds the gate>.

## Layers

| Layer | Plans (and their PRs in this layer) | Exit check |
| -- | -- | -- |
| 0 | <parent plan: PRs 1–2> | <what is true when the layer is done> |
| 1 | <plan A: PRs 1–5>, <plan B: all> | |
| 2 | <plan C>, <plan D> | |
| pre-launch | <plans that must land before launch, whatever their layer> | |

A plan can have PRs in more than one layer; each issue's **Layer:** line says
which.

## Dependencies between plans

| Plan | Needs | Why |
| -- | -- | -- |

## Decisions recorded since the specs were accepted

Decisions here can amend a spec's requirement; plans follow the amended one.
Link each to its decision-log row.
