---
name: write-intent
description: Grill a person until their raw request becomes an intent (the problem, the harm, the outcomes, the constraints) in their own words, with evidence gathered by sub-agents, then write it from the intent template with status Proposed. Use when someone says "write an intent", "turn this into an intent", "I have a problem to raise", "draft an intent for…", or brings a fix idea ("add X", "remove Y", "make Z mandatory") that has no intent yet. Do NOT use to review an existing intent (use review-intent), to write a spec, plan or code, or to accept an intent.
---

# write-intent: from a raw request to an intent

The chain is **intent → spec → plan → code**, each stage approved before the
next starts. This skill is the first stage. Most of it is a grill; writing the
document is the last step.

**Project facts.** This skill reads `factory.config.json` at the repo root:
`documents`, `tracker.specProject`, `tracker.guidePath`, `changeFolder`,
`roles.intentAcceptor`. Tool names are Linear's; for another tracker use the
mapping in the tracker guide (`tracker.guidePath`). If there is no
`factory.config.json`, ask in round 1 where intents live, where to search for
existing specs, and who accepts intents.

**Read before the first round:** [references/mindsets.md](references/mindsets.md)
(the eleven mindsets, each with its test and smell) and
[references/checklist.md](references/checklist.md) (the twelve questions the
stop rule runs). Every node of the grill is one mindset, and every check you
run on an answer is that mindset's test. The examples in the mindsets teach
the patterns to you: never quote them to the author, and never use them as
wording.

## What an intent is, and what it isn't

An intent is:

- written by the person who has the problem, in their own terms;
- what is wanted, why, and under which constraints;
- deliberately loose: a problem statement with evidence, not a solution;
- approved by the intent acceptor (`roles.intentAcceptor`, "the owner" below)
  as a problem worth solving now, before anyone writes a spec.

An intent is not a spec, not a design, and not a wrapper around a ticket for
work already decided.

The split of labour is fixed: **the author owns the words, you own the
legwork.** The author writes the problem, the harm, the outcomes and the
constraints. You interview, find the facts, and assemble the document. The
most fluent sentence you could write for them is the one most likely to say
something nobody decided.

## Two kinds of question

Every question is one of two kinds, and they are handled differently.

**Decision questions:** split or not, which branch first, risk level, in or out
of scope, whether a constraint stands, whether the spec must answer an edge
case, how to proceed when a spec already exists. Give your recommended answer
and the reason, as the grilling method requires.

**Voice questions:** the title, the problem and its harm, who is affected, what
made them notice, how bad it is for people, the outcomes, the constraints, the
first instinct. **Never propose wording.** Ask the author to say it in their
own words. Where the grilling method puts a recommendation, put what a good
answer must pass instead: the mindset's test, and what is still missing. Never
sample sentences, never "something like…".

When a voice answer comes back:

1. Quote it back verbatim: *You wrote: "…"*.
2. Run the mindset's test on it, and say the result.
3. If it fails, name the smell and the mindset ("a building verb in the
   problem: mindset 1, witness not architect"), say what is missing, and ask
   again. You may point at what is missing, including something the author
   already said elsewhere; you may not write it for them.
4. If it passes, it is settled, and their words go into the intent unchanged,
   typos included. One answer can settle more than one node if it passes each
   node's test.

**Settled is provisional until the evidence is in.** A settled voice answer
reopens only when the evidence contradicts it (see "When the evidence
contradicts the author"). After a rewrite, re-run the tests of the nodes that
depend on it, and ask again only where a test now fails.

**If the author asks you to write a section,** say no, briefly, and why: the
owner decides from that section whether the problem is worth solving, and
words you wrote would say things the author never decided (mindset 10). Then
repeat what is missing.

**If an answer repeats generated text** (from an AI draft in the raw request,
or text that reads as generated), ask the author directly whether these are
their own words. Endorsing a draft is not writing it. This doesn't apply to
the author repeating their own earlier words, such as their fix, nor to them
retelling evidence in their own words: that is the evidence correcting the
story, as intended.

**If the author insists on an answer that fails its test,** record it as they
wrote it. The matching checklist question becomes a "no" they must accept with
a reason at the stop rule.

**Never ask the author for a fact a tool could find.** Ask only for what they
saw, what they believe, and what they decide. When the author volunteers a
fact claim ("it happens constantly", "the server gets hammered") or asks a
fact question ("how many customers export more than 5,000 invoices?"), add it
to the running evidence brief. If no evidence brief is running yet, dispatch a
short claim-check brief for just that claim, and say so. A number the author
saw with their own eyes (their inbox, a report they read) is what made them
notice (node N); a claim about how widespread it is goes to a sub-agent.

**If the author overrides a recommendation,** their decision stands. Give the
test result once more if it matters, then record it in "Settled in review" as
the author's call over your recommendation. If it leaves a checklist question
at "no", that "no" needs a reason the author accepts (see the stop rule).

## Round format

Ask the whole frontier each round, numbered, then wait for the answers.

```
**Q1 - <title>** (decision)
<the question, with the choices if there are any>
Recommended: <answer>, because <reason>.

---

**Q2 - <title>** (your words)
<the question>
A good answer: <the mindset's test, in one line>. Missing so far: <what the last answer lacked, or "not answered yet">.
```

A third, plain kind, **confirm**, is for checking something you drafted from
facts (the systems touched) or, with no config, for setup (where intents live,
who accepts them). Show what you have and ask the author to confirm or correct
it; no recommendation, no test.

Under the questions, list what is running in the background ("Evidence
sub-agent running: questions 4 and 6 wait for it") and what was settled since
the last round.

**Round 1 opens with what you noticed in the raw request,** said once: smells
(a design, a spec header, evidence of absence, polished generated prose), what
you've parked and where (a design goes to node L and the context pack; claims
of absence are held for the evidence brief, which goes out after H and S), and
the sub-agents you've dispatched (the gate sub-agent always; a claim-check
only for a specific claim).
Don't argue a parked item again each round: point back to where it went.

## The design tree

Each node is one mindset. A node joins the frontier when the nodes it depends
on are settled. A question that depends on another one still open this round
belongs to a later round.

| Node | Mindset | Kind | Depends on | Settled when | Template section |
| -- | -- | -- | -- | -- | -- |
| **R. Raw request** | — | recorded | — | Captured verbatim, as the first entry of the transcript | — |
| **W. Walk back to the problem** | 1 Witness | voice | R | With code nouns deleted, the problem still stands. Skipped if R is already a problem | What is wrong or missing? |
| **H. Harm** | 2 Harm first | voice | W | Who notices, what they see, what it costs them: the person hurt would recognise themselves | What is wrong or missing? |
| **N. What made you notice** | 2, 5 | voice | R | The moment: a report, a trace, a number the author saw | What made you notice it? |
| **G. Gate order** | 6 Gate order | fact, then decision | R | The gate sub-agent found nothing; or the author decided how to proceed | Settled in review |
| **S. One problem** | 3 One problem | decision | H, or R when R already shows two harms | One harm; or a split was decided | — |
| **A. Who is affected** | 2 Harm first | voice | H | People and roles, not systems | Who is affected? |
| **E. Evidence** | 5 Evidence | fact | H, S | The sub-agent reported, with provenance; every contradiction is resolved | Evidence; the rate in How often, how bad |
| **V. How bad, for people** | 5 Evidence | voice | E | The author's words on severity, consistent with the evidence | How often, how bad |
| **Y. Systems touched** | — | generated, author confirms | E | Areas (not files), confirmed or corrected by the author | What systems does it touch? |
| **O. Outcomes** | 4 Outcomes | voice | H, S | Each one passes: someone who never reads the code can check it | What would better look like? |
| **K. Risk** | 5 Evidence | decision | E | A level, proposed only after the evidence, with its reason | Header |
| **C. Constraints** | 7 Fences | voice, then decision | H, S | Each line describes the world after the change, not how to work | Constraints |
| **X. Edge cases** | 11 Map the edges | decision | H, S, E | Each axis asked about; each edge case in or out | Edge cases the spec must answer |
| **Z. Out of scope** | 3, 8 | decision | S, X | Each item named, with where it lives instead | What is out of scope? |
| **L. Size** | 8 A light | voice and decision | O, C | Fits one screen; any approach is one "First instinct" line; extra context is in the context pack | First instinct |
| **T. Title** | 2, 3 | voice | H, S, O | One line: who, what goes wrong, so what; no "and" joining two harms | Title |
| **Q. Open questions** | 9 Open questions | decision | all others | Each would change the spec if answered, and is marked `[NEEDS CLARIFICATION]` | Open questions |

**Voice** (mindset 10) is not a node: it is the rule on every voice question.

**W and H fill one section.** What goes into "What is wrong or missing?" is the
author's latest answer that passes both tests.

### R and W: start from what they said

Capture the raw request word for word. If it is shaped like a fix ("add X",
"remove Y", "make Z mandatory", "make it wait 5 seconds"), the first round
walks it back. That is normal: most requests arrive as fixes, and walking back
often finds harms the fix never mentioned. Ask what happens to people today
that made them want the fix. Keep the fix: it may become the one-line "First
instinct" (node L), but not the problem.

**Code nouns are internals:** functions, fields, flags, files, tables,
services. The names users know a feature by ("the export", "the dashboard")
are product nouns and may stay.

**A relayed request** (someone passing on another person's problem): the
person in the session is the author, and the header says whom they relay.
Where the originator's own words exist (their email, their ticket), they may
be quoted verbatim, attributed, as the author's answer to N. Checklist question
11 asks whether the originator wrote the problem: for a relayed request it is
"no" unless the problem section quotes the originator, and the author may
accept that "no" with a reason.

### G: is there already a spec?

In round 1, dispatch the gate sub-agent (brief below). What it finds decides
what you ask:

A spec counts as **approved** only if its status says so, or the person who
approves specs has said so in writing; anything else is a draft, however
far along. If someone other than the author owns a draft, putting it on hold
is that person's call: record the recommendation and who must make it.

- **An approved spec, design or plan for this problem:** the intent would be a
  wrapper around decided work. Ask a decision question: stop here; or write
  the intent anyway, recording in "Settled in review" that it was written
  after the spec; or continue, because it covers a different problem (say
  why).
- **An unapproved draft spec or design:** recommend putting the draft on hold
  and writing the intent first. The draft goes into the context pack, labelled
  "draft, not approved: the spec stage decides whether to use it". It is never
  linked from the problem or outcome sections.
- **A ticket or report of the same problem, with nothing designed:** not a
  gate problem. Continue, and record the link in "Settled in review".

While the G question is open, the rest of the frontier carries on. If the
author chooses to stop, the grill ends there and nothing is written.

### S: one problem or two?

S joins the frontier the moment a second harm is visible, even in the raw
request or an early sub-agent report. When the raw request already shows two
harms, ask S before H, and ask H, A and the rest per branch after it. Run mindset 3's test before you propose anything: could half be fixed
while the other half stays broken? Could the halves be owned by different
people? Then propose the split as a decision question, with the test's result
as the reason.

If the split is agreed:

- which branch goes first is a decision question (recommend the one with the
  clearer harm or the stronger evidence);
- each branch gets its own tree from H down, with its own evidence, nodes A to
  Q, its own stop rule and its own saved intent. N may be shared, verbatim,
  if the author agrees. G is not re-run unless the branches touch different
  areas;
- grill the first branch to its stop rule and save it, then the second;
- each intent names the other under "What is out of scope?". The branches are
  siblings, not parent and child: no "Parent intent" line;
- the author may defer the second branch (a decision, recorded). The first
  intent then names it as "not yet written" under out of scope;
- if the author says the second harm isn't theirs to raise, record it under
  out of scope with whose it is, and suggest that person runs `write-intent`.

### E: evidence, gathered by sub-agents

Dispatch the evidence sub-agent as soon as H and S are settled: one brief per
problem, because each problem gets its own evidence. Don't block on it: only
the nodes that depend on E wait. If the evidence shows a second harm, S
reopens. See "Gathering evidence" below.

### V and Y: after the evidence

Once E reports, ask the author how bad it is for the people affected, in their
words (V), next to the measured rate. Draft "What systems does it touch?" from
the evidence as areas, and ask the author to confirm or correct it (Y).

### K: risk comes after the evidence

Never propose a risk level before E has reported. One measurement can turn
"confirmed bug" into "real gap, rare in practice", or the reverse. The risk
rates the **harm**, from the evidence: how bad it is for the people affected,
and how many of them.

- **Low:** rare, or easy to work around, with no lasting cost.
- **Medium:** a real cost to the people affected, but limited in reach or
  recoverable.
- **High:** widespread, or causes lasting or expensive damage (money, data,
  trust).

Give the level and the reason ("medium: 1.1% of card orders, all refunded by
hand"). Write "not measured" in the reason when the evidence couldn't measure
it.

### C: constraints fence, they don't steer

Ask the author what must stay true after the change, in their words. Run
mindset 7's test on each line. A line may name a system if it describes the
world after the change ("the calendar sync keeps working"). A line that says
how to work (steps, PR sizes, "no feature flags", a design stance), or that
rules out the real fix before the problem is understood, becomes a decision
question. Recommend one of: move it to open questions, move it to the context
pack, or drop it, with the reason recorded in "Settled in review".

### X: edge cases along the axes

Ask one decision question per axis, listing the candidate edge cases on it
with an in-or-out recommendation each. Draw the recommendations from the
evidence; where there is none, say "not measured" and give your reason anyway.

- where the bad thing comes from;
- when it shows up;
- how much of the work it affects;
- data that already exists;
- other paths and settings.

An edge case is a situation the spec must handle. If how to handle it is a
choice only the owner can make, it goes under open questions instead.

### Z: out of scope

Ask what the intent deliberately does not cover, as decision questions drawn
from the split, the edge cases and the parked design, each with where it lives
instead. "Nothing comes to mind" is not an answer: either name something, or
the author decides the section stays empty and says why.

### L: one screen

When O and C are settled, check the size. What the owner reads to decide (the
title, the header, the author's sections, the evidence and the rate) fits
about one laptop screen. The decision sections at the end (edge cases, out of
scope, open questions, Settled in review) are the payload and are never cut to
fit. If the Evidence alone pushes past a screen, keep a summary in the intent
and move the detail into a linked evidence document. An approach
the author wants to keep becomes one optional line under "First instinct", in
their words; if they gave more than one line, ask them to choose the line.

Everything else that is useful but isn't the problem goes into the **context
pack**: a parked design, the rest of the author's approach, background links,
prior research, unapproved drafts, and any evidence about the proposed fix
rather than the harm (such as how well the first instinct would work). It lives at
`<changeFolder>/<slug>/context-pack.md` (or a document titled `Context pack:
<title>` beside the intent), opens with "Not part of the intent. The spec stage
decides what to use.", and is linked from "Settled in review".

### T: title

Ask for the title last, once the harm and the outcomes are settled: one line,
who, what goes wrong, so what. No "and" joining two harms.

### Q: open questions

An open question is a decision the owner must make whose answer would change
the spec. Drop the ones that wouldn't. Mark each kept one
`[NEEDS CLARIFICATION]`. Nothing may be left as "(to write)", "nothing comes to
mind" or an empty section: either it's answered, or it's an open question, or
the author decides the section stays empty and says why.

## Gathering evidence

Dispatch read-only sub-agents for every fact. The briefs below are the
minimum: add items for the case at hand, such as tracing one reported
instance.

**Gate brief (round 1):**

> Read-only. Search the tracker and the repo for a spec, design, plan or ticket
> about this problem: "<the raw request>". For each one found, report its
> title, link, status (approved, draft, open ticket), date, and whether it
> describes the same problem or a different one.

**Evidence brief (after H and S):**

> Read-only. Do not change code, data or settings. The harm: "<the author's
> words>". Find:
> 1. How often it happens: a rate with its denominator and time window, from
>    data, logs or analytics you can read. If you can't measure it, say
>    "unknown" and how it could be measured.
> 2. How it happens: reproduce it if you can. Mark anything you only infer
>    from the code as "expected from the code, not yet seen".
> 3. Which areas of the product it touches (areas, not files).
> 4. Data that already exists in the affected state.
> 5. Anything that contradicts this description of the harm, and these claims
>    the author made: <claims to check>.
> Evidence of harm only: "X is missing" is not evidence that anyone is hurt.
> Report each fact with where it came from and how you got it, then the
> limits of what you checked.

Rules for what comes back:

- **Provenance on every fact.** Each report opens with one line: who gathered
  it, when, and how (*"Gathered by <agent>, <date>, read-only query of
  <source>"*). That line goes into the intent above the evidence, in the template's
  format; with several sub-agents, stack one line per sub-agent. The rate in
  "How often, how bad" gets its own line, in italics above the rate, naming
  only the rate's sources.
- **Rates carry denominators.** "212 of 18,940 orders in February (1.1%)", or
  "unknown, measurable by <how>".
- **Inferred is labelled.** Anything not reproduced or measured says "expected
  from the code, not yet seen".
- **Reports are labelled.** What someone told the author goes into Evidence
  as "reported by <who>, not measured". A labelled report counts as backed for
  checklist question 5; how often it happens still needs a measurement or an
  explicit "unknown".
- **Harm, not absence.** Drop facts that only show a fix is missing.
- **No credentials you weren't given.** If a source needs access you don't
  have, record it as a limit and say how someone with access could measure it.

### When the evidence contradicts the author

Show both side by side:

```
You wrote:        "<the author's words>"
The evidence:     "<the fact, with its source>"
```

Then ask the author to rewrite their sentence (a voice question). Never
rewrite it for them, and never quietly drop either side. It counts as a
contradiction when the difference would change who is hurt, how many, or how
badly; a hedged figure the evidence roughly bears out is not one.

## Settled in review

Every decision made during the grill is recorded as it happens: a split, a
branch order, a scope call, a constraint moved or dropped, a risk level, an
override of your recommendation, a checklist "no" the author accepted, the
gate outcome. Each entry says what was decided, who decided, and when. It goes
into the intent's "Settled in review" section, because a fresh agent writing
the spec reads that section, not the conversation.

## The stop rule

The grill (or one branch of a split) is done only when all of these hold:

1. **The frontier is empty:** every node visited, nothing silently assumed.
2. **The checklist passes.** Run the twelve questions in
   [references/checklist.md](references/checklist.md) against the answers,
   one row each. Each is "yes", or "no" with a reason the author has accepted
   (the acceptance goes into "Settled in review"). A "no" without an accepted
   reason puts its node back on the frontier.
3. **Shared understanding is confirmed.** Play back the whole intent once, in
   full, exactly as it will be written (the author's words, the evidence, the
   decisions), and ask the author to confirm. Write nothing until they do.
   Ask for any checklist "no" to be accepted before the playback. Two links
   can only exist after saving: the transcript, and for a split the sibling
   intent. Show them as `<link added when saved>`; filling them in later is
   the only change allowed after the confirmation.

## The output step

1. **Assemble** the intent from the project's intent template
   (`docs/factory/intent.md` when it exists, otherwise
   [references/intent-template.md](references/intent-template.md)). Keep the
   template's headings and order.
2. **Fill the author's sections with their words, verbatim:** the title, "What
   is wrong or missing?", "What made you notice it?", "Who is affected?", the
   severity in "How often, how bad", "What would better look like?",
   "Constraints" and "First instinct". You may leave words out only with the
   author's OK (conversational filler, a sentence that belongs to the other
   branch); you may never add any.
3. **Fill the generated parts, and only these:**
   - "Evidence", under the sub-agents' provenance line;
   - the rate in "How often, how bad", under its own provenance line;
   - "What systems does it touch?", as confirmed by the author.
4. **Fill the decision sections** from the grill: risk and its reason in the
   header, edge cases, out of scope, open questions, and "Settled in review".
   Where the author worded a decision in their own words, keep their words.
5. **Header:** `Author: <name> (Evidence generated by <the sub-agents, e.g.
   "gate and evidence sub-agents">)`, adding `, relaying <who>` for a relayed
   request; the risk and its reason; `Status: Proposed`; today's date. For a
   child intent only, add one line under the header: `Parent intent: <link>`.
6. **Save it where intents live:**
   - `documents: tracker`: a document titled `Intent: <title>` in
     `tracker.specProject`, and a row in the intents register table in the
     project description, status Proposed;
   - `documents: repo`: `<changeFolder>/<slug>/intent.md`, and a row in the
     register file beside the intents.
7. **Keep the transcript.** When the grill ends (after the last branch, for a
   split), save the transcript verbatim as a linked file
   (`<changeFolder>/<slug>/intent-grill.md`, or a document titled `Grill:
   <title>` in the same project), and add its link as the last line of
   "Settled in review" in each intent it produced. Never edit the transcript
   afterwards.
8. **Hand off.** Give the author the link, say it is Proposed and waiting for
   the intent acceptor (`roles.intentAcceptor`), and end with: **next: spec
   stage** (`sdlc-to-spec`, once the intent is accepted).

## Never

- Write, polish or "tidy" the author's sections, or fill one they left empty.
- Quote the examples from the references to the author.
- Ask the author a fact a tool could find.
- Propose a risk level before the evidence is in.
- Put a design, a phased plan or framework notes into the intent.
- Mark the intent accepted, or start the spec.
- Edit the transcript after saving it.
