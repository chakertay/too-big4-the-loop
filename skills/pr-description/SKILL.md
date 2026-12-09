---
name: pr-description
description: Write an optimized, reviewer-first PR description for the current branch — a one-paragraph frame, the changes with their reasoning, a verified test plan, plus only the optional sections this particular PR earns. Invoke when the user says "/pr-description", "write the PR description", "PR body", "describe this PR", or asks to prepare a branch for review. Not the same as /pr-code-summary (that one walks the reviewer through the code).
---

# PR Description (`/pr-description`)

Produce `PR_DESCRIPTION.md` at the repo root: the text that goes in the PR body,
written so a teammate can decide *whether the change is right* without opening
the diff first.

## Writing style

The rules below are the whole style. Do not import a style guide written for
another artifact — this repo's review-findings guide in particular bans
identifiers until the last part of a finding, which is right for telling someone
about a bug in code they have not opened, and wrong here. **A PR description is
the opposite situation: you are explaining your own work to someone who is about
to read the diff.**

**Who you are writing for.** A teammate who knows the product, has *not*
memorized this code, will read the diff next, and is deciding one thing: is this
change right? They will not open files to understand your sentences — but they
will open them right after, so pointing precisely is a service.

0. **Describe what the code does, not what you assume it was for.** Build every
   claim from observed evidence — the diff, the commits, the tests, the issue,
   what you watched run. Two failures to guard specifically: **do not promote an
   implementation detail into a business requirement** ("we cap at 5 to protect
   the customer experience" when the truth is "5 keeps the chat-notification
   payload under the provider's block limit"), and **when the implementation differs from the apparent
   intent, describe the implementation and flag the gap** rather than narrating
   the intent as though the code achieved it. A description that rationalizes is
   worse than one that is merely thin.

1. **Context before mechanism.** Say what the thing is and what goes wrong
   before the code that causes it. Never the reverse. Applies at every scale,
   including inside one paragraph: **a section's first sentence says what the
   change does, not which symbols it touches.** Opening with
   `buildFooPayload` / `sendFooAlert`, posted from `notifyFoo` makes a reader
   parse three unfamiliar names before learning what they are looking at — say
   what it now does, then name the parts.

2. **Name things. The identifier is usually the shortest true statement.**
   Functions, files, tables, indexes, validators, env vars, exceptions,
   thresholds. `jobs.markFailed` beats "the existing terminal-failure path
   already used everywhere else" on both length and precision. If you are
   spending a clause to avoid a name, use the name.

   **But name what the reviewer must find or judge — not everything you
   touched.** An identifier earns its place when the reader needs it to locate
   the code, or when the name *is* the fact (a renamed env var, a filter reading
   the wrong constant). It does not when the diff already shows it and nothing
   hinges on it. Three habits to avoid, in order of how much they bulk up a
   section:

   - **Inventory lists.** "Removed: `A`, `B`, `C`, `D`, `E`" — say the retry
     machinery is gone and let the diff enumerate it. One name as an example is
     plenty.
   - **A constant plus its value when only the value matters.** Write "waits 10
     minutes", not "`JOB_TIMEOUT_MS` — 10 minutes". Name the constant only
     when someone has to go change it.
   - **Fully-qualified paths where the short name is unambiguous.**
     `jobWatchdog.ts` in the heading, not the whole path from the repo
     root.

3. **Bind every technical fact to a consequence or a number.** That binding is
   what makes density read as clarity instead of noise. `refType: "exportJobs"`
   alone is trivia; "export holds use `refType: "exportJobs"` and the reaper
   filters to `reportGeneration`, so nothing ever released them" is the finding.

4. **A bare repo noun is not an explanation on first use.** The sweep, the
   guard, the window, the hold, the tick. Say what it sweeps, guards, spans, or
   holds — once — then use the short name freely.

5. **Concrete numbers persuade; adjectives don't.** One walked-through scenario
   with real values beats three paragraphs of characterization. "1 stuck job in
   180 days across 12,000 runs" is an argument. "This rarely happens" is not.

6. **Plain at the frame, precise in the body.** The opening paragraph carries no
   file paths or identifiers — it has to work for someone who has never seen the
   code. Everything after it is free to be as technical as the change is.

7. **Say the uncomfortable part plainly.** A residual risk, a test you couldn't
   run, a decision you're unsure about, a question for the reviewer. Burying it
   in hedges costs more review time than stating it costs credibility.

## This is not `/pr-code-summary`

| | `/pr-description` (this skill) | `/pr-code-summary` |
| --- | --- | --- |
| Answers | "Should this change exist, and is it safe?" | "What exactly does this code do, line by line?" |
| Output | `PR_DESCRIPTION.md` → the PR body | `docs/review-pr-<n>.md` → a review artifact |
| Contains code | Rarely; identifiers only where unavoidable | Yes, annotated blocks are the point |

They compose: a large PR can ship this description and link a code summary.
Never inline a code summary into the description.

---

## Mechanics

- **Arguments:** a PR number, a branch, or nothing (default: current branch).
- **Never switch branches.** If the target isn't checked out, say so and stop.
- **Establish the base branch first, don't assume it.** When a PR exists, take
  `baseRefName` from its metadata; otherwise default to the base branch (read
  `baseBranch` from factory.config.json); a release or promotion PR targets
  another branch, so a hard-coded base would silently produce a diff against
  the wrong branch.
- **Gather:** `git merge-base origin/<base> HEAD` for the diff base, then
  `git diff --stat` against it and `git log origin/<base>..HEAD --oneline`. For a
  large diff, write it to the scratchpad and read it in chunks — an inline diff
  will blow context. Read changed files from the working tree for the meaning
  behind the change; the diff alone only tells you what moved.
- **PR metadata if one exists:**
  `gh pr view <n> --json title,body,files,additions,deletions,baseRefName`.
  If `gh pr` is refused (some cloud sessions allow only the REST API), use
  `gh api` instead:
  `gh api repos/<owner>/<repo>/pulls/<n> --jq '{title,body,additions,deletions,base: .base.ref}'`
  and `gh api "repos/<owner>/<repo>/pulls/<n>/files?per_page=100" --jq '.[].filename'`.
  For `<owner>/<repo>`, read `github.repo` from factory.config.json; if it is
  null, `gh repo view --json nameWithOwner --jq .nameWithOwner`.
  A PR need not exist — this skill usually runs before the PR is opened.
- **Find the tracker issue, if there is one.** The key (prefix `tracker.issuePrefix`)
  is usually in the branch name (`fix/ENG-231-credit-charge`) or in a
  `Refs: ENG-231` commit trailer, if your project adds one. With the tracker's
  MCP server connected (`tracker.mcpServer`), read the issue for context; if you can't read it, cite
  the key and write the description from the diff and commits instead. **Plenty
  of PRs have no issue — that is normal.** Don't hunt for one, don't ask about
  one, and never guess a key.
- **Conversation context is evidence.** If this session did the work, reviewed
  it, or ran the tests, use what you actually saw rather than re-deriving it.

---

## Section menu

### Always present

1. **Title + header block.** Conventional-commit title
   (`<type>(<scope>): <description>`), then a short block of bolded label lines
   — `Branch:` head → base, `Issue:` the issue key when there is one (see
   below), and `Scope:` the areas touched (`<workspace>`, `infra/terraform`,
   the affected service) when the PR spans more than one. Add a relationship
   line only when there is one (stacked on, companion PR, reverts X).

2. **What this PR is about, in one paragraph.** The single most important
   section. Plain English, **no file paths and no identifiers** — if a reader
   can't get the goal, the approach, and the blast radius from this paragraph
   alone, it isn't done. For a bug or incident PR, this paragraph is the
   *problem statement*: what a user experienced, what caused it, how long it
   was happening.

   **Exception for genuinely trivial PRs.** When the change is a typo, a version
   bump, or a single config value, the identifier-free rule is ceremony — name
   the thing and be done in a sentence. Don't manufacture a plain-English frame
   for something that has no user-facing story.

3. **What changed.** Numbered subsections, one per coherent change — not one per
   file. **Put the primary file in the heading**, which is what makes the section
   self-locating and usually removes any need for a separate reviewer's guide:

   ```
   ### 1. Fail-hard retry policy — `src/jobs/scheduler.ts`
   ### 2. Result cache — `src/jobs/result_cache.ts` (new)
   ### 3. Alert recalibration — `alerts.tf` × 3 envs
   ```

   **Be technical in the body. Name things.** The functions, validators, indexes,
   env vars, tables, exceptions and thresholds a reviewer needs in order to judge
   the change *are* the content. Bind each to a consequence or a number and the
   density reads as clarity, not noise:

   > `chargeWithRetries` retries on **any** error — including
   > response-validation failure, which happens *after* the payment provider
   > charged. The catch block kept only `error.message` and discarded the
   > receipt, so an exhausted retry recorded $0 for up to 3 real charges.

   **Never circumlocute to avoid an identifier.** Writing "the existing
   terminal-failure path already used everywhere else" instead of
   `jobs.markFailed` is longer *and* less informative — the reviewer now has
   to go find it. Same for "a test-only escape hatch suppressing rescheduling
   whenever a magic key appeared in the payload" versus
   `__skipReschedule`. If you are spending a clause to avoid a name, use
   the name.

   **Break up anything over two paragraphs — but two or three sub-points, not
   six.** A change with several facets gets bolded sub-labels (`**Key:**`,
   `**Safety:**`, `**Observability:**`) or a table, rather than a wall of prose.
   The device stops working when it's overused: a section carrying five bolded
   sub-blocks is as heavy to read as the wall it replaced. When you have more
   than three, the extras usually belong somewhere else — a genuine trade-off
   goes in *Design notes*, a residual risk in *Known risks*, and a supporting
   number in *Evidence*.

   **The heading carries the plain meaning, so the body doesn't have to.** Add an
   explicit "In plain terms:" line only where the user-visible symptom genuinely
   isn't derivable from the heading and mechanism. Never state the same fact
   abstractly and then again concretely.

   **Consequences are not peer changes.** A doc corrected because the behavior
   changed, a renamed variable, a deleted CI line, a test rewrite that follows
   the new contract — fold each into the change that caused it. Promoting fallout
   to its own numbered section hides which changes are load-bearing.

   Reasoning goes inline, never in a separate "why" section. A trivial PR
   collapses this whole thing into a short bullet list.

4. **Test plan.** How a reviewer knows this works. Honesty rules below.

### Tracker issues — link it, then restate it

When the PR has an issue, reference it **and** make the description stand alone.
Assume the reviewer has not opened it and will not: "see ENG-231" is a pointer,
never a problem statement. When there is no issue, skip this entirely — nothing
below applies.

- **Put the key where it's findable** — one line in the header block beside the
  branch (`Closes ENG-231`, or `Refs: ENG-231` when it doesn't fully close it).
  It is a line, not a section.
- **Fold the issue's substance into the opening paragraph**, in your own words:
  what was reported, who it affected, what the expected behavior was. Do not add
  a separate "the ticket says…" section — for a bug or incident PR, that content
  *is* the problem statement.
- **Restate only what bears on reviewing this diff.** Triage chatter, priority
  and sprint labels, and rejected ideas stay in the tracker. If the issue is a
  one-line "add a button", there is nothing to restate and the link alone is
  enough — this is a judgment call, not a mandatory paragraph.
- **When the PR does less than the issue asks, say so and name what's left.**
  A bare link implies full coverage; that mismatch is the single most expensive
  thing for a reviewer to discover on their own.
- **Never paste an issue wholesale**, and never write a key you haven't actually
  seen in the branch, a commit trailer, or from the user.

### Conditional — include only when the trigger fires

A trigger firing means a section is *allowed*, not that it is required. There is
no quota either way: a PR that genuinely needs five of these takes five, and
cutting a section that carries real information (measured evidence, an
operational risk, a manual deploy step) to hit a number is the worse mistake.
What to watch instead is **the ratio** — if the framing (concepts + reviewer's
guide + design notes) outweighs the changes it frames, cut framing, never
substance.

| Section | Include when | Keep it to |
| --- | --- | --- |
| **Concepts you need to follow the rest of this** | The PR's correctness rests on a platform or domain behavior a competent teammate may not have loaded, **and** the test is met: you'd otherwise re-explain it in ≥2 change sections. Judge that from *this* PR — there is no standing list of topics that qualify | ≤5 concepts, ≤4 sentences each, bolded lead-in |
| **Reviewer's guide — where to start** | More than ~4 files a reviewer must actually *reason about*, **and** the file-named change headings don't already make the entry point obvious. Count files needing thought, not files touched — mechanical deletions, config moves, doc edits and follow-the-behavior test rewrites don't count | ≤3 files, each with a reason and rough size |
| **Schema changes** | **Mandatory** whenever the schema or a migration is touched | Table: table / change / why. State additive-vs-migration and whether a codegen step (`checks.codegen`) is needed |
| **Design notes — obvious approaches that don't work** | A reviewer would plausibly ask "why didn't you just do X?" about ≥2 decisions | Table: the obvious approach / why it isn't what shipped. Pre-empts review churn |
| **Deployment notes** | New or changed env var, secret, cron, feature flag, data migration, or a deploy-ordering constraint between services | Bullets. Name the exact variable and which environments |
| **Evidence** | Incident or investigation PRs | Measured numbers with source and date — log counts, dashboard figures, query output. Never round-numbers-from-memory |
| **Known risks / deliberately not done** | Shipping with a residual risk, a known limitation, or a deliberately scoped-out gap | Bullets, like *Deployment notes*. One or two sentences each: what can go wrong, who notices, why it's acceptable. See below |
| **Follow-ups** | This PR creates named next work | Merge into the section above when it's 1–2 items. Link tracker issues if known |
| **Known-unrelated failures** | CI or local is red for reasons this PR didn't cause | **Only** with proof of pre-existence (stash and re-run, or run on the base). Say how you verified |
| **Loom / screenshots** | **Mandatory for any UI change** (the project's PR conventions, CLAUDE.md) | Leave the placeholder for the human. Never claim a recording exists |

**Known risks is the section that bloats.** It is a list, not an essay — the
reviewer is scanning for anything that should block the merge, and each item has
to be judgeable in one read. Write it the way *Deployment notes* is written: a
bolded lead-in naming the risk, then one or two sentences for the blast radius
and why you accepted it. No sub-paragraphs, no walked-through mechanism, no
history of what you tried. Three tests:

- **If an item needs a paragraph to explain, it is in the wrong section.** The
  mechanism belongs in the change that causes it, with the risk bullet pointing
  back by name.
- **If it needs the reviewer's decision, say so in one clause** ("worth your
  call whether that's acceptable to ship") rather than building the case for
  them.
- **A limitation nobody would otherwise assume away is not a risk.** Cut it.

Six bullets of one sentence beat three of five. If the list runs past a screen,
the extras are either changes, follow-ups, or noise.

### The menu is a prompt, not a cage

**This list is not exhaustive, and it is not a template to fill in.** It exists
to stop you *forgetting* a section that matters — never to bound what you're
allowed to write. If this PR needs something not listed here, write it, give it
a heading that says what it is, and put it where it reads best.

Real PRs in this repo have opened with a policy-reversal callout, led with a
scope statement, inlined a question for the reviewer ("defaults are a product
call — please confirm"), banked an operational-lessons list, or dropped a
before/after threshold table into the middle of a change. None of those are on
the menu above. All of them were the right call. **Judge from the PR in front of
you**; the sections here are the common cases, not the permitted set.

### Updating an existing description — rewrite, never annotate

A description always describes the branch **as it stands now**, written as if
for the first time. Whatever prompted the update — a review pass, a reviewer
round, your own follow-up fix — a reader must not be able to tell the document
had an earlier draft.

- **No change-log markers.** No `⚠️ Review fix`, no "originally this did X", no
  "updated after review", no strikethrough, no diff-of-the-description. The
  reviewer is judging the code in front of them, not the history of your draft.
- **Fold new work into the section that owns it**, phrased the way every other
  change is phrased — what it does, then the mechanism. A fix that arrived third
  must read exactly like one that arrived first.
- **Most updates change nothing, and that is the right outcome.** A follow-up
  that doesn't alter what a reviewer has to judge — a lint fix, a rename, a test
  following a contract the description already states — earns no edit. Say the
  description still stands and stop. Only a change that moves the behaviour, the
  risk, the schema, the deploy steps, or the test results is worth a rewrite.
- **The existing draft is not a baseline to protect.** If new work makes a
  paragraph wrong, redundant or no longer worth its length, delete it. Re-run
  the length budget against the current diff, not the one you first described.
- **A bug a reviewer flagged and will look for is a fact about the code.** State
  it plainly inside the change section — "the window now excludes the end day" —
  with no marker and no reference to the review. Never a separate section.

---

## Length budget

Length tracks **how many decisions a reviewer has to judge**, not lines changed.
A 2,000-line dependency bump is one decision ("do we take this version?"). A
150-line change opening a new authorization path is three or four, all high-stakes.

**Count them before you draft**, so the number sets the budget rather than
ratifying a length you already wrote. Three things are *not* decisions, and
counting them is how a budget gets inflated: **a mechanical consequence** (a
corrected doc, a deleted CI line, a test rewrite following the behavior change);
**reusing an existing helper** rather than reimplementing it; and **leaving
something unchanged**, however good the reason.

| Decisions to judge | Sections | Soft ceiling |
| --- | --- | --- |
| 1 | The four required, changes as bullets | ~500 words |
| 2–3 | + whichever 1–2 conditionals genuinely trigger | ~1000 words |
| 4–5 | Most of what triggers is justified | ~1500 words |
| 6+ | Whatever genuinely earns its place | ~2000 words |

**Calibrated against real PRs here, and undershooting is a real failure too.** A
three-file backend fix carrying measured production evidence, an operational
risk and a manual deploy step landed at ~1700 words and read correctly — the
same PR at 1200 would have had to drop the evidence table or the risk, which is
the worse outcome. Trim redundancy and circumlocution, never substance.

**These are soft ceilings, not caps.** A PR that genuinely needs more room takes
it — a wide refactor or an incident writeup with real evidence may well run
past. But exceeding one is a decision you should be able to defend, never a side
effect of filling a range. **Shorter is always allowed and usually better.**

**The test:** if you cannot say what job a section does for the reviewer, delete
it. A section that would read "None" or "N/A" is deleted, not written empty.

---

## The test plan — honesty rules

Non-negotiable: **never check a box for a check you did not watch run.**

- **Reuse what this session already ran.** If the typecheck, lint, or test
  suites already ran in this conversation and nothing has changed since, those
  results stand — report them as-is. Do **not** re-run a green suite just to
  produce this file. Re-run only what you changed after the last run, or what
  was never run at all.
- **Otherwise run the cheap ones yourself** before writing the plan, with the
  exact commands from factory.config.json (agents routinely run the wrong one
  and "fix" non-bugs):
  - the typecheck (`checks.typecheck`)
  - the lint (`checks.lint`), on the changed files where the linter allows it
  - each touched test file (`checks.testFile`)

  > **Adapt this to your stack.** A check that cannot run locally (a service
  > whose dependencies are installed only in CI, a suite that times out on a
  > loaded machine): say so, say what you did instead (for example a syntax
  > check), and name the CI job as the real gate. Never print a fake result.
- `[x]` = observed passing, with the real number. `[ ]` = pending, manual, or
  unverifiable. Manual checks in a development environment stay `[ ]` unless the user says they ran them.
- **Report failures.** A red test goes in the plan as red, with the output. If a
  test is red for a pre-existing reason, prove it and put it under
  *Known-unrelated failures* — don't quietly drop it.
- Don't run anything slow, destructive, or network-dependent without asking.

---

## Anti-noise rules

The failure mode of a long description is that it stops being read.

- Never restate the diff file-by-file. If a bullet only says what the filename
  already says, cut it. **This is not a licence to go abstract** — the fix is to
  say what the change *does*, still naming the file.
- **Abstraction is not brevity.** A paraphrase that avoids an identifier is
  usually longer than the identifier and always vaguer. Prefer the name.
- One idea per section. If a section has two unrelated points, it's two
  sections — or one of them didn't matter.
- No throat-clearing ("This PR aims to...", "As we all know...").
- No section that exists to look thorough. Empty risks, empty follow-ups, and
  "no schema changes" are all just noise.
- **Never hard-wrap prose. One paragraph is one long line**, with a blank line
  between paragraphs. GitHub renders PR bodies with GFM line breaks **on**, so a
  newline inside a paragraph becomes a visible `<br>`: an 80-column source wrap
  shows up as text breaking early mid-sentence and never using the column width.
  This applies to the output file only — wrapped source is fine in a `.md` doc
  committed to the repo, which is why the habit leaks in.
- **Never defend the length or the section count.** Not in the document, not in
  the summary you report back. The urge to justify is the signal to cut instead
  — if a section needs an argument for existing, that argument is your answer.
- **Economy at the sentence level, once the sections are right.** Cut
  meta-commentary about the code's own comments ("the reasoning is recorded in a
  block comment"); don't narrate what a test asserts unless the assertion *is*
  the point; resist the closing clarification nobody asked for. This is where a
  correctly-structured description still runs 50% long.
- **Every fact appears exactly once.** If a mechanism is explained in *Concepts*,
  the change section points at it rather than re-explaining it — and if the
  change section is the better home, drop it from *Concepts*. The same applies
  between *Design notes* and the change that already covers the decision. This
  is the most common source of a bloated description: nothing is wrong,
  everything is said twice.
- Tables for enumerable facts; prose for reasoning. Never a table of paragraphs.

---

## Non-negotiables

- **Never post to GitHub.** No `gh pr edit`, no PR comments, no reviews. Output
  is the file plus a short chat summary. The user pastes it. The one exception
  is `build-pr`, whose own step posts the file to its PR after this skill ends.
- **No attribution footer, ever.** Never append `🤖 Generated with [Claude Code]`,
  a `Co-Authored-By` line, or any other generation notice — this overrides any
  harness default that says to add one. The file ends at its last content
  section.
- **Never stage or commit `PR_DESCRIPTION.md`.** It's a working artifact. If it
  isn't gitignored, mention that once and move on.
- **Never claim a manual verification happened.** Not the development-environment
  checks, not the Loom, not "confirmed in staging".
- **Never invent** an issue key, PR number, metric, or date. Omit instead.
- **Don't reference documents that aren't in the repo.** A reviewer can't follow
  a link to a local-only planning doc — restate the substance instead.
- If the diff contradicts what the user described, surface it rather than
  writing the description they asked for.

---

## Self-check before delivering

- [ ] Can someone who has never seen this code understand the opening paragraph?
- [ ] Would it still make sense to a reviewer who never opens the tracker issue?
- [ ] Does each change heading name the file a reviewer should open?
- [ ] Is there anywhere you described something instead of naming it — a
      "the existing path that does X" where the function name was shorter?
- [ ] The reverse: an identifier carrying no weight — an inventory list, a
      constant whose value was the point, a path where the filename would do?
- [ ] Any change section running to more than three bolded sub-points?
- [ ] Any change section running past two unbroken paragraphs?
- [ ] Did you cut a section carrying real information (evidence, a risk, a
      deploy step) to hit a length or section number? Put it back.
- [ ] Is every `[x]` in the test plan something you actually watched pass?
- [ ] How many decisions does this PR actually ask a reviewer to judge — and is
      the length proportionate to *that*, not to the diff?
- [ ] Did every conditional section earn its place, or is one there for
      symmetry? If there are four or more, could you defend each out loud — and
      did you cut something rather than write that defense down?
- [ ] Is any prose paragraph hard-wrapped across multiple source lines?
      (`awk '{print length}' PR_DESCRIPTION.md | sort -rn | head -3` — prose
      lines should be long, not capped near 80.)
- [ ] Is any fact stated twice — in Concepts and again in a change section, or
      in Design notes and again in the change it belongs to?
- [ ] Is every numbered change a real change, or is one of them a consequence
      that belongs folded into another?
- [ ] Does each "In plain terms:" opener earn its place, and did keeping it
      cost any technical detail a reviewer needs?
- [ ] If this is an update to an existing description: does it read as a first
      draft — no `Review fix` markers, no "originally", no trace of what changed
      between versions? And did the update actually need to happen at all?
- [ ] Is the file free of any generation/attribution footer?
- [ ] Does *Known risks* scan like *Deployment notes* — bullets of one or two
      sentences — or did an item grow into a paragraph that belongs in the
      change section it describes?
- [ ] Schema touched → schema section present? UI touched → Loom placeholder?
- [ ] Any reference to a file a reviewer cannot open?
