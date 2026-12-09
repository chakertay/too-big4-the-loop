# The eleven mindsets

Each mindset has an idea, a test you can run on any intent, the smell that
gives a bad one away, and two invented examples: one done right, one done
wrong. The examples come from made-up products, so they teach the pattern
without pointing at anyone's work.

Adapted from "Writing an intent.md: mindsets, tests and smells" by Iheb
Ouelhazi (see NOTICE).

## 1. Be a witness, not an architect

Report what you saw go wrong, and for whom. Don't describe what you will build.

**Test:** delete every code noun from the problem: functions, fields, flags,
files, components, tables. If the problem survives, it's a problem. If nothing
is left, it was a design. The names users know a feature by ("the export",
"the dashboard") are product nouns, not code nouns, and may stay.

**Smell:** building verbs in the problem ("remove", "add", "make mandatory",
"make it wait"). Lists that begin "nothing would…".

- **Right:** "Receptionists book patients into slots the doctor has already
  blocked, and the patient arrives to a locked door."
- **Wrong:** "Add a lock on the slots table so blocked slots can't be booked."
  That is a decision, sitting where the problem should be.
- **Wrong:** "Nothing would stop the double booking, nothing would tell the
  doctor, nothing would log the override." That is a build list with "nothing"
  in front of each item.

## 2. Harm first, mechanism second

The first sentence names who notices and what it costs them. How it happens
goes in Evidence.

**Test:** would the person who is hurt recognise themselves in the first
paragraph?

**Smell:** the problem opens with a component ("The payment retry
middleware…") or with history ("Leftovers from last year's migration…").

- **Right:** "Shoppers who tap Pay on a slow connection are charged twice, and
  support refunds them by hand."
- **Wrong:** "When the gateway times out, the checkout service reissues the
  payment request, and the gateway doesn't deduplicate." Accurate, and a
  shopper would never recognise themselves in it.

## 3. One small, clear problem

**Test:** could half of this be fixed while the other half stays broken?
Could the halves be owned by different people? If so, split.

**Smells:**

- an "and" in the title joining two harms;
- a numbered list of gaps;
- "one intent or several?" under the open questions. When you write that
  sentence, the answer is usually "several".

- **Right:** "Members can't book classes at peak times and waitlisted members
  are never told a place opened" split into two intents: one about members
  who give up booking at 7am, one about members who miss places they were
  waiting for. Each can be measured and fixed on its own.
- **Wrong:** "Search misses new products and shows sold-out items first." Two
  harms, two causes, two fixes, one title.

## 4. Outcomes are observations, not deliverables

"What would better look like" says what would be true afterwards, in terms
someone who never reads the code can check.

**Test:** could a customer, or QA, verify this sentence without knowing how
it was built?

**Smell:** the outcome names an artifact ("a working importer", "the email
field being mandatory", "the old mode removed").

- **Right:** "A teacher who uploads a class list of 300 pupils sees every pupil
  in the register within a minute, and can see which rows were rejected and
  why."
- **Wrong:** "A working CSV importer with full parity with the old one." What
  is true for the teacher afterwards? It never says.

## 5. Evidence of harm, not evidence of absence. Let the evidence correct the story.

Evidence carries measured rates with their denominators, a line saying who
gathered it, when and how, and its limits. When the evidence contradicts the
prose, rewrite the prose.

**Test:**

- Is every claim in the problem backed by something reproduced or measured,
  with inferred claims marked?
- Does the evidence show harm, or only that a fix is missing?

**Smells:**

- evidence of absence: "There is no deduplication key", "40 endpoints lack
  rate limits";
- a problem section the evidence underneath it contradicts.

- **Right:** "*Gathered by a sub-agent, 2026-03-04, read-only query of the
  orders table and the payment provider's export:* 212 of 18,940 card orders in
  February (1.1%) were charged twice; support refunded 190 of them. Effect on
  repeat purchases: not measured."
- **Wrong:** the problem says "every slow payment is charged twice", and the
  evidence below it shows 1.1%. The prose was never rewritten.
- **Wrong:** the evidence opens with "The payment call has no idempotency key."
  That shows a fix is missing, not that anyone was hurt.

## 6. The problem comes before the solution in time

The gate exists so the owner approves the problem before anyone designs. An
intent written after its spec is a wrapper around a ticket: the gate was
skipped.

**Test:** is there an approved spec this intent links to and restates?

**Smells:** a header with spec, milestone or decision numbers; an approach that
says "follow the spec"; tool or component names in the title area.

- **Right:** "The fix is left to the spec, so it can be weighed properly. My
  own idea is the one line under First instinct."
- **Wrong:** a header reading "Spec: Payments v2 · Milestone 2 · Decisions 4–9",
  and an approach that says "follow the spec". The design was approved first;
  the intent describes it after the fact.

## 7. Constraints fence, they don't steer

A constraint says what must stay true. Steps, PR sizes and design stances
belong in the plan, or under open questions.

**Test:** does the line describe the world after the change, or how to work?

**Smells:** "one PR per provider"; "no feature flags"; a constraint that rules
out the real fix before the problem is understood.

- **Right:** "Shoppers who never save a card see no change at checkout."
  "Refunds already issued stay as they are."
- **Wrong:** "One PR per payment provider." That's how to work, so it belongs in
  the plan.
- **Wrong:** "Don't touch the retry logic." It may rule out the real fix before
  anyone knows where the fix is.

## 8. A light for the next step, not the map of the road

Keep the intent loose and about one screen. Any approach is optional, one
line, and labelled as a first instinct. Useful context goes into a linked
context pack.

**Test:** does it fit on one screen? Could a fresh agent write the spec from
it without inheriting a design?

**Smells:** "Fix now / Half now / Later / Not now"; a numbered architecture; a
long background section of links and framework notes.

- **Right:** First instinct: "Make a second tap on Pay harmless; work out the
  rest in the spec."
- **Wrong:** "Phase 1: add keys. Phase 2: reconcile nightly. Phase 3: backfill
  old orders. Not now: wallets." That's a plan, and it steers the spec before
  the spec has weighed anything else.

## 9. Open questions are the payload; what is settled in review lands in the doc

The open questions are the decisions the owner must make. Mark what's unclear
with `[NEEDS CLARIFICATION]`. What gets settled in comments has to land in
the intent, or the next stage can't see it.

**Test:**

- Would answering each open question change the spec?
- Is every decision from the comments now in the doc?

**Smells:** "(to write)"; "nothing comes to mind"; empty sections; review
questions nobody has answered.

- **Right:** "Should a duplicate charge be prevented, or detected and refunded
  automatically? `[NEEDS CLARIFICATION]`". Either answer gives a different
  spec. And under Settled in review: "Refunds older than 30 days are out of
  scope. Agreed by the author, 2026-03-06."
- **Wrong:** out of scope says "nothing specific comes to mind", two sections
  say "(to write)", and a reviewer's question from last week is still
  unanswered in the comments.

## 10. The originator's voice, AI's legwork

The person who felt the problem writes the problem. AI gathers the evidence
and acts as the interviewer. Evidence is the generated part.

**Test:** did the person who has the problem write the problem and outcome
sections?

**Smell:** "drafted with an assistant" on top of polished prose and a full
design, often with "(to confirm)" sections left empty.

- **Right:** the author's own rough words, "people get charged twice when the
  wifi is bad and we refund it by hand, its embarrassing", with generated
  evidence beneath them under a provenance line.
- **Wrong:** every section reads like a press release, there's a six-step
  design, and the outcome says "(author to confirm)". The evidence may be
  excellent. The failure is that the fluency filled in what the author never
  decided.

## 11. Map the edges before the spec does

List the edge cases along fixed axes:

- where the bad thing comes from;
- when it shows up;
- how much of the work it affects;
- data that already exists;
- other paths and settings.

**Test:** what would a reviewer ask "and what about…?" about? Is it already
listed?

**Smell:** the spec, or the build, discovers the edge cases.

- **Right**, for the double charge:
  - **where it comes from:** saved cards, new cards and wallets;
  - **when it shows up:** slow networks, the back button, two open tabs;
  - **how much:** single orders and subscriptions;
  - **existing data:** the 190 refunds already made;
  - **other paths:** the mobile app and the admin "charge again" button.
- **Wrong:** none listed, and the build finds out about subscriptions.

## Smells at a glance

| You see… | Mindset |
| -- | -- |
| "remove", "add", "make mandatory" in the problem | 1 Witness |
| "Nothing would check… record… limit…" | 1 Witness, 6 Gate order |
| A component or some history in the first sentence | 2 Harm first |
| "and" joining two harms in the title; a numbered list of gaps | 3 One problem |
| "a working integration", "the field being mandatory" | 4 Outcomes |
| "There is no X", "N endpoints lack Y" | 5 Evidence of harm |
| Prose the evidence contradicts | 5 Let the evidence correct the story |
| Spec, milestone or decision numbers in the header; "follow the spec" | 6 Gate order |
| "one PR per X", "no feature flags" under constraints | 7 Fences |
| "Fix now / Half now / Not now"; a numbered architecture | 8 A light, not a map |
| "(to write)", "nothing comes to mind", review questions unanswered | 9 Open questions |
| "drafted with an assistant" on a full design | 10 Originator's voice |
| No edge cases | 11 Map the edges |
