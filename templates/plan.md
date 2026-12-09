# Plan: <spec title without "Spec:">

**Spec:** [Spec: <title>](<link>), Accepted <date> by <name>.
**Builds on:** <specs and PRs this plan relies on, or "None">. **Layer:** <from the layer map, if any>.
**Status:** Draft, <YYYY-MM-DD>. Written against commit `<sha>`.
**Standards applied:** <each project instruction, ADR and skill, and what it requires here>.
**Gates:** new dependency <no | which, approved by whom>; new environment variables <none | which, and how CI sets them>; schema <none | additive | migration>; paid AI calls <none | which, metered where>.

## Facts this plan rests on
<What the code does today, the patterns to copy (with file names), external API facts with the date read. Mark anything not seen.>

## Seams from other specs
| From | What this plan uses | Merged? |
| -- | -- | -- |

## Steps
### PR 1: <title>  ·  safety | hygiene  ·  <S | M | L by review effort>
**Delivers:** R<n>, R<m>. **Blocked by:** <PR or ticket, or "none">.
1. <file or area>: <the change>
2. …
**Tests (seams):** <the test that proves each requirement, and how it is shown to fail>.
**Verify:** <the check commands that apply, plus the manual or staging check>.

### PR 2: …

## Delivery order
| # | PR | Branch | Base | Blocked by | Requirements |
| -- | -- | -- | -- | -- | -- |

## Exit check
<The spec's merge bar and the layer's exit check, as something someone can verify, and which PR makes each part true.>

## Traceability
| Requirement | Step(s) |
| -- | -- |

## Risks
| Risk | Impact | Mitigation |
| -- | -- | -- |

## What only a human can do
<Numbered: secrets, outside approvals, seeding, flags, merge order. Also goes into the PR.>

## Open questions
<Each with its owner. A question that changes a requirement goes back to the spec as a concern; it is not answered here.>
