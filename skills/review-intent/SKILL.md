---
name: review-intent
description: Review an existing intent against the twelve-question intent checklist and leave one comment per "no", each citing the mindset and the smell, without editing the intent. Use when asked to "review this intent", "check this intent", "is this intent ready", or before an intent goes to its acceptor. Do NOT use to write or rewrite an intent (use write-intent), or to review a spec, plan or PR.
---

# review-intent: the checklist, one comment per "no"

**Project facts.** This skill reads `factory.config.json` at the repo root:
`documents`, `tracker.specProject`, `tracker.guidePath`, `changeFolder`. Tool
names are Linear's; for another tracker use the mapping in the tracker guide
(`tracker.guidePath`).

**Read first:** [the checklist](../write-intent/references/checklist.md) and
[the mindsets](../write-intent/references/mindsets.md), both in the
`write-intent` skill. Every comment you write cites one of them.

**You never edit the intent.** Not a typo, not a heading. The author owns
their words; your output is comments.

## Steps

1. **Find the intent and read everything it carries:** the whole document, its
   comments, any separate Evidence document or context pack it links, its
   "Settled in review" section and its grill transcript if one is linked.
   - `documents: tracker`: a document titled `Intent: …` in
     `tracker.specProject`.
   - `documents: repo`: `<changeFolder>/<slug>/intent.md`.
2. **Check the facts the questions depend on, with read-only sub-agents,** not
   by asking the author:
   - question 5: re-run or spot-check one or two of the evidence claims against
     their stated source;
   - question 7: search the tracker and the repo for a spec, design or plan for
     this problem, and its date compared with the intent's.
3. **Answer the twelve questions:** yes, no, or "can't tell". Question 11 (did
   the originator write it?) often can't be decided from the text. Look for the
   smell (polished prose on a full design, "drafted with…", empty "(to
   confirm)" sections), and when in doubt answer "can't tell" and ask the
   author rather than accusing them.
4. **Write one comment per "no"** (and one question per "can't tell"):
   - which checklist question, and the mindset's number and name;
   - the smell, quoting the exact words from the intent that show it;
   - what is missing, as a question for the author.

   Never write the replacement sentence. "The outcome names an artifact (mindset
   4): *'a working importer'*. What would a teacher see afterwards that they
   can't see today?" is a review comment. A rewritten outcome is not.

   Judge the questions as `write-intent` does: product nouns users know may
   stay in the problem (question 1), and a report labelled "reported by <who>,
   not measured" counts as backed (question 5).
5. **Contradictions:** where the evidence contradicts the prose (mindset 5),
   put both side by side in the comment and ask the author to rewrite the
   prose.
6. **Show the comments to the user before posting any.** Then:
   - `documents: tracker`: post each as a comment on the intent document,
     anchored to the text it quotes where the tracker allows it;
   - `documents: repo`: write them to `<changeFolder>/<slug>/intent-review.md`
     beside the intent. Don't touch `intent.md`.
7. **Summarise** in one table: the twelve questions with yes / no / can't tell,
   and a link to each comment. If every answer is yes, say the intent is ready
   for its acceptor. Accepting it is the acceptor's call, not yours.

## Never

- Edit the intent, or "fix" a section on the author's behalf.
- Mark it accepted or rejected.
- Post comments before the user has seen them.
- Ask the author for a fact a sub-agent could check.
