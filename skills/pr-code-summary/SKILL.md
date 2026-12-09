---
name: pr-code-summary
description: Produce a structured, self-contained code summary for a pull request so a human can review it without opening GitHub — big picture first, then numbered change groups with annotated code, then a known-gaps table. Invoke when the user says "/pr-code-summary", "summarize this PR", "write up this PR for review", "code summary", or asks for a reviewable writeup of a branch or PR number. Also used as a sub-step by a review pass.
---

# PR Code Summary

Produce `docs/review-pr-<number>.md`: a document a reviewer can read start to
finish **without opening GitHub and without opening the codebase**.

**Project facts.** This skill reads `factory.config.json` at the repo root:
`baseBranch`, `github.repo`.

## Read these two files first — they are the spec

1. **Document structure** — [`structure.md`](structure.md), in this skill's
   folder, defines the header, the review-time estimate, the mandatory
   `## Big picture` section, the numbered change groups, the `// BEFORE` /
   `// AFTER` / `// NEW` / `// REMOVED` code-block conventions, the
   trivial-repeated rule, the "not changed by this PR" callout, and the
   known-gaps severity table. structure.md defines the document; follow it
   exactly.
2. **Prose style** — [`style.md`](style.md), in this skill's folder, governs
   the wording: context before mechanism, plain-English frame before any
   identifier, the codebase's own nouns banned as explanation, concrete
   numbers, business blast radius, provenance labels, `file:line` last.

Where the two disagree on wording, the style doc wins. Where they disagree on
sections, the structure file wins.

## Mechanics

- **Arguments.** Accept a PR number, a branch name, or nothing. With nothing,
  target the current branch's PR (`gh pr view --json number`). If there is no
  PR yet, summarize the diff against the base branch (read `baseBranch` from
  factory.config.json) and name the output `docs/review-<branch>.md`.
- **Do not switch branches.** If the target PR is not the checked-out branch,
  say so and ask before checking anything out. Reviewing the wrong tree
  silently is the worst failure mode here.
- **Metadata:** `gh pr view <n> --json title,body,files,additions,deletions,baseRefName,headRefName`.
  If `gh pr` is refused (some cloud sessions allow only the REST API), use
  `gh api` instead: `gh api repos/<owner>/<repo>/pulls/<n>` for the metadata
  (`.base.ref`, `.head.ref`),
  `gh api "repos/<owner>/<repo>/pulls/<n>/files?per_page=100"` for the files,
  and `git diff origin/<base>...HEAD` for the diff. To find the current
  branch's PR there:
  `gh api "repos/<owner>/<repo>/pulls?head=<owner>:$(git branch --show-current)" --jq '.[0].number'`.
  For `<owner>/<repo>`, read `github.repo` from factory.config.json; if it is
  null, `gh repo view --json nameWithOwner --jq .nameWithOwner`.
- **Diff:** write it to the scratchpad first, then read it in chunks — a large
  diff inline will blow the context. Read changed files from the working tree
  for surrounding context; the diff alone tells you *what* changed, the file
  tells you what it means.

## Non-negotiables

- **Never post the summary to the PR.** It goes to the file, and its highlights
  go in chat. No PR comments, no reviews, unless the user explicitly asks.
- **The Big picture section carries no file paths and no identifiers.** If a
  reader cannot understand the PR's goal, approach, scope, and risk from that
  section alone, it is not done.
- **Every known-gaps row is a user-visible symptom**, not a code observation.
  "The cost dashboard under-reports storage spend by ~4x" — not "missing null
  check in the pricing lookup".
- **Label each gap's provenance:** pre-existing, introduced by this PR, or made
  worse by it.
- **Do not reproduce the whole diff.** Show only what needs a reviewer's eye,
  and collapse N identical call-site changes into one block plus a file list.

## Finishing

Report in chat: the output path, the estimated review time, and the known-gaps
rows ranked most severe first — each stated as a symptom, per the style doc.
Then stop. Do not fix the findings unless asked.
