Review a pull request and produce a structured code summary for human review.

> **Document structure.** This file defines the document the `pr-code-summary`
> skill produces. The skill's `SKILL.md` holds the mechanics (arguments,
> metadata, where the diff comes from). Keep the structure here, not in the
> skill.

## Setup assumptions

- The user has **already checked out the PR branch locally**. Do not switch branches.
- Read local files with the file-reading tools; the branch is checked out, so the working tree is the source.
- If a diff or file output is large, write it to a temporary file first (the session's scratchpad), then read it back in chunks.

## Instructions

1. **Fetch PR metadata** — run `gh pr view --json title,body,files,additions,deletions,baseRefName,headRefName` to get the file list and branch info.
2. **Get the diff** — write `gh pr diff` to a temporary file, then read the file. For large diffs, read it in sections.
3. **Read changed files directly** from the local paths (the branch is already checked out). Only read files that contain non-trivial logic — skip files where the diff already tells the full story.
4. **Produce the summary file** at `docs/review-pr-<number>.md` using the structure below.

---

## Output structure

### Header

```
# PR <number> — <title> (<tracker issue if present>)

**Branch:** `<head>` → `<base>`
**Estimated review time:** ~X min
  (~Y min <area>, ~Z min <area>, ...)

**One-liner:** <single sentence describing what the PR does and why>
```

Estimate review time based on:
- 1 min per genuinely distinct logical change
- 0 min for trivial/repeated call-site swaps (just list the files)
- Add 5 min if there is a non-trivial data flow to trace (e.g. a value persisted through multiple layers)
- Add 5 min for any new backend schema/validator changes

---

### Big picture overview (always first)

Immediately after the header, add a short high-level section that explains the PR before diving into detailed change groups.

Use this exact heading:

```markdown
## Big picture
```

In this section, include:
- **What this PR is trying to do** (goal/outcome)
- **How it does it at a high level** (approach/architecture)
- **Scope boundaries** (what areas are intentionally in/out)
- **Risk focus** (what a reviewer should pay extra attention to)

Keep it concise (typically 4-8 bullet points or short paragraphs), and avoid file-by-file details here.

---

### Sections (one per logical change group)

Number them. For each section:

- **Title:** short description of what changed and why
- **Context sentence:** one sentence explaining the problem this solves (if not obvious)
- **Code block(s):** show the key before/after or new code with inline comments explaining intent. Use `// BEFORE` / `// AFTER` comments for replacements. Use `// NEW` for additions. Use `// REMOVED` for deletions. Abbreviate boilerplate with `{ ... }`.
- **"Trivial, repeated" rule:** if the same change appears in N files identically, show it once and list the affected files below the block. Do not repeat the block N times.
- **"Not changed" callout:** if an important file was *not* changed but is needed to understand the flow, show the relevant snippet with a `// NOT changed by this PR — shown for context` comment.

---

### Known gaps / review notes table

Always end with this table. Omit rows where there are no issues.

```markdown
| # | Issue | Severity |
|---|-------|----------|
| 1 | <description> | High / Medium / Low |
```

Severity guide:
- **High** — correctness bug or security issue introduced by this PR
- **Medium** — pre-existing issue this PR touches but doesn't fix, or a behavioural change with non-obvious side effects
- **Low** — code quality, duplication, naming, dead code

---

## Rules

- **Use the diff to understand what changed** — it tells you what lines were added/removed. Use local file reads only to get surrounding context that the diff alone doesn't make clear.
- **Never use `git show` or `git diff` to read files** — the branch is checked out, so just read the file directly.
- **Large diffs go to a temporary file first** — always write `gh pr diff` to a file and read from there. Never try to capture a large diff inline.
- Abstract away repeated/trivial changes — one example + file list is enough.
- Never pad with obvious observations ("this file was changed"). Every sentence must add information.
- Inline comments in code blocks must explain *why*, not *what* the code does.
- Do not reproduce the entire diff. Show only the parts that require a reviewer's attention.
- Keep the file self-contained — a reviewer should be able to read it without switching to GitHub.
- **Prose style is governed by [`style.md`](style.md)** — read it before writing. In short: context before mechanism; a plain-English frame before any identifier; the codebase's own nouns (window, row, event, guard) are banned as explanation; concrete numbers over adjectives; `file:line` is a pointer, never the explanation. Known-gaps rows read as user-visible symptoms, not code observations.
