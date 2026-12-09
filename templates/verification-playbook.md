# Verification playbook (template)

How to prove that a change does what its spec says, written once for humans and agents. The `verify-on-preview` skill runs a spec's verification table against this playbook and posts the proof; developers verifying by hand follow the same sections.

This is a template. Keep every numbered heading: `verify-on-preview` and `build-pr` refer to these sections by number (§0, §2, §3, §5.1–§5.4, §6.1–§6.9, §7, §8). Replace each "Fill in for your project" prompt with your project's real commands. A category your project does not have stays, with one line saying so; the skill then marks rows in it BLOCKED with that reason.

A spec's verification table gives each acceptance criterion a category. Each category has one section here (§6). Read §0 before any of them.

---

## 0. Rules for every run

- **Evidence or BLOCKED.** A check passes only with runtime evidence: the command and its output, a row read back, an HTTP response, a log line, a screenshot or a recording. Anything else is BLOCKED, with the blocker named. "It should work" is not evidence; neither is a green step that never ran the code.
- **Call public endpoints as a real user,** so authorization runs as it would in the app.
- **Never print a secret.** Never print a whole environment or configuration listing, even trimmed: a multi-line value (a service-account key) survives line trimming. Check that a variable is set by its length, not its value. Passwords go through a vault or stdin, never on a command line.
- **Production is read-only, and the credential is what makes it so.** A hook that blocks write commands is a second layer; the account the agent runs as must be unable to write to production. Everything that writes happens on the PR's preview.
- **The preview is your environment.** On your own PR's preview, create data and call internal functions freely. It is deleted when the PR closes.
- **Spend caps per PR, across all fix rounds:** a maximum number of paid model calls and other paid jobs, unless the spec's verification table asks for more. Reaching a cap means BLOCKED, not a smaller sample.
- **Where logs are.** Say, per environment, where its logs can be read.
- **Run a suite once, with its output in a file,** then search the file. Take the baseline on the unchanged code before changing anything.
- **Finish the diagnosis before re-running.** Re-running or dispatching a workflow replaces the evidence of why it did not run as expected.
- **Count with the product's own predicate.** Reproduce the query the screen uses before counting rows.

> **Fill in for your project:** the spend caps (for example "at most 100 paid model calls per PR"), how a real user's identity is passed to a CLI or API call, which account the agent's credential belongs to and why it cannot write to production, and where logs live for each environment.

## 1. Where each check runs: three loops

| Loop | When | What runs | Where |
| --- | --- | --- | --- |
| Inner | every edit, seconds | that file's typecheck, lint and related tests; for UI work, a development server with hot reload | the session itself: a local backend plus the development server (§3) |
| Middle | every finished piece, minutes | the full suites, any behaviour proof, acceptance tests going red to green | the session itself (§4) |
| Outer | each push | the spec's verification table criterion by criterion, then the performance budgets | the PR's own preview (§5, §6) |

Push as soon as the failing acceptance tests are committed: the preview takes time to build, and the inner loop's seeded data may come from it.

> **Fill in for your project:** how long a preview takes to build, and whether your project has previews at all (`ci.previewWorkflow` in factory.config.json; null means the outer loop does not exist and preview rows are BLOCKED).

## 2. Setting up

### In a Claude Code cloud session

> **Fill in for your project:** the cloud environment's setup script (runtimes, browser automation, any CLI the checks need), the variables a developer keeps in their own cloud environment (never a shared one), and what a session-start hook checks. Example: "the setup script installs the pinned Node version and a headless browser; it reads no secret."

If `gh pr` or `gh issue` is refused (some cloud sessions allow only the REST API), use `gh api repos/<owner>/<repo>/...`. The calls an agent PR needs:

```bash
# open a draft PR to the base branch (CI starts when the PR opens, not on an earlier push)
gh api repos/<owner>/<repo>/pulls -f title='<type>(<scope>): <summary>' \
  -f head=<branch> -f base=<base branch> -F draft=true -F body=@/tmp/pr-body.md --jq .number
# replace the PR's description
gh api -X PATCH repos/<owner>/<repo>/pulls/<N> -F body=@PR_DESCRIPTION.md
# add a label
gh api repos/<owner>/<repo>/issues/<N>/labels -f 'labels[]=agent-done'
# the checks on a commit, and a failed job's log
gh api "repos/<owner>/<repo>/commits/<sha>/check-runs?per_page=100" --jq '.check_runs[] | [.name, .status, .conclusion] | @tsv'
gh api repos/<owner>/<repo>/actions/jobs/<job id>/logs > /tmp/job.log
```

A draft cannot be marked ready through REST. If you want the `agent-done` label to mark a draft ready, add a small workflow that does it.

### In a local session

> **Fill in for your project:** how a developer authenticates locally, and where suites can run (for example "only in a checkout with node_modules; never install dependencies in a worktree"). Everything from §4 on is the same.

## 3. Inner loop: a local backend and the development server (cloud session)

### The local backend

> **Fill in for your project:** how to start a backend that is tied to no shared deployment, and the minimum configuration it needs to let a user log in. Example: "`docker compose up db api` with the test `.env`". Say which third-party services it does not have, so anything needing them is checked on the preview.

### Seeding it from the PR's preview

> **Fill in for your project:** how to copy the preview's data into the local backend, or how to seed it with made-up data when that is not possible. Until it is seeded, the inner loop runs on an empty backend (compile and render checks only).

### The development server against it

> **Fill in for your project:** the command that runs the app against the local backend, and any file it writes that must not be committed. Example: "`npm start` with `API_URL=http://localhost:8080`". Cloud background commands can end; check both servers are alive before each use.

## 4. Middle loop: suites, red-first tests, behaviour proof

Run the check commands from factory.config.json (`checks.typecheck`, `checks.lint`, `checks.test`), each with its output in a file, in the background, and search the files.

- **A red test file:** rerun it alone; a timeout under the full suite's load is not a failure. Still red: run that file on the merge-base. Red there too means pre-existing: record it in the proof, do not fix it. Green there means your change caused it: fix it.
- **Acceptance tests are shown red first:** the `prove-tests-fail` skill, which runs the branch's tests against the merge-base code. Run the `sibling-paths` skill on every guard, state write, status value or cleanup step the change touches.
- **Behaviour proof**, if your project has one for a critical area (§6.3).

> **Fill in for your project:** how many tests a healthy suite has and how many expected failures, so a broken run is recognisable; any test that must be excluded locally and why.

## 5. The PR's preview

### 5.1 Waiting for the preview of your commit

- After each push, wait for the preview built from the SHA you pushed, for at most 45 minutes.
- A failed build or deploy step is your own code to fix (a fix round). No run within 10 minutes of a push is BLOCKED ("the push did not trigger the preview").

> **Fill in for your project:** how a preview announces itself (for example a PR comment naming the commit, the web URL and the seed status) and the fallback (`gh api "repos/<owner>/<repo>/actions/runs?head_sha=<sha>"`).

### 5.2 The seed, and when it fails

| Seed status | What it means | What to do |
| --- | --- | --- |
| seeded | the data imported | carry on |
| skipped | the preview already had data | carry on |
| failed | | see below |
| anything else, or a second failure | | BLOCKED |

> **Fill in for your project:** each known seed failure, what causes it and the one recovery step for it. Example: "failed: a field the branch's schema lacks — the branch is behind the base branch; merge it and push." Never recover by a step that cannot fix the cause.

### 5.3 Logging in

> **Fill in for your project:** how an agent logs in to the preview without the password appearing in a command or a transcript (a browser vault reading from stdin), and how to tell a real login from a submitted form that failed (for example "continue only if the URL path starts with `/app`").

### 5.4 Acting as a role

> **Fill in for your project:** how to act as each role a criterion can name (seeded users per role, or an impersonation call), and how to stop.

### 5.5 The CLI on the preview

> **Fill in for your project:** the CLI's traps on a preview. Example: "a thrown error prints only 'Server Error'; read the preview's logs for the real one."

## 6. The categories

### 6.1 Static

Typecheck, lint and the existing suites (§4), with the exact commands in factory.config.json (`checks`). They are the only right ones.

### 6.2 New tests

Tests next to the file they test, shown to fail before the change (§4). Give a test that drives a real pipeline an explicit timeout with a comment saying why.

### 6.3 Behaviour proof

> **Fill in for your project:** the areas whose effects are pinned by a behaviour proof (a recorded set of effects compared on every change), the command that runs it, and what to record when it moves. If you have none, say so.

### 6.4 Seed-and-run on the preview

Create the data a criterion needs, drive the real entry point, then read the rows back.

> **Fill in for your project:** a table of entry points: what to call to make each kind of thing happen now, and what can stop it. Example row: "Run the nightly export now | `jobs:runExport {accountId}` | the account is paused". Also how a test proves a send without sending (a sandbox mode that records the would-be message), and how to make time pass.

### 6.5 Replay

Real production cases through the preview's code. See `examples/replay-pattern.md` in the too-big4-the-loop package for the pattern.

> **Fill in for your project:** the replay command, what it covers and does not, and the order: dry run, one-case plumbing check, then the real run with JSON output kept out of the repo. If you have no replay, say so.

### 6.6 UI on the preview

- **Find the feature:** route, role, preconditions and the element that proves it. When no map of the app's flows exists or it is out of date, use the spec's verification row and the code, and add a note to your proof describing the new or changed flow.
- **Log in and switch role** as in §5.3 and §5.4.
- **Capture proof** as in §7: a screenshot cropped to the element that proves the criterion, and a recording for anything interactive or multi-step.

### 6.7 Background services and workers

> **Fill in for your project:** how to check a change to a separate service or worker (does the PR get its own instance, or share one?), how to start a job as a real user and follow it, where its logs are, and which jobs count against the spend cap. Example: "never reproduce a render locally; run it on the PR's worker."

### 6.8 Prod read

Read-only checks of scope and scale (how many rows, how big the largest account is):

- Dump to a file and filter in a script; never page through output inline.
- Bound reads by bytes as well as rows.
- Before calling an external host dead from your own probe, check whether production has ever succeeded on it.
- Delete raw exports when done: they may carry personal data.

> **Fill in for your project:** the read-only commands allowed against production, and their limits.

### 6.9 Performance and scale

**Page load.** A budget is measured as the time from navigation until the feature's data-bearing element is visible, because pages often paint a skeleton before the data arrives.

- Load the page once and discard it, and report that cold time separately; it counts against a budget only when the requirement says "cold".
- Then 5 warm loads. The median must be within budget; report the worst too.
- Report the web vitals alongside. INP is the metric for an interaction budget.

**Backend functions.** Drive the scenario (at least 20 calls of each function in the budget) and report, per function: calls, median and 95th percentile duration, and the most rows and bytes read in one call.

**Seeding at scale.** When a requirement names a scale ("as the largest account's admin"), take the volume from a prod read (§6.8), then fill a preview account with synthetic data through the app's own import code, so counters match the rows.

> **Fill in for your project:** the commands for function statistics and for seeding at scale, and the largest volume one seed may create.

## 7. Proof on the PR

- **One comment per acceptance criterion:** the category, the exact commands or steps, the result and the evidence. Plus one summary comment: the pass/fail table, the static checks, the sibling-paths table, any deviations and a link to the plan.
- **Post and edit through REST:**
  ```bash
  gh api repos/<owner>/<repo>/issues/<N>/comments -F body=@/tmp/ac-3.md --jq .id
  gh api -X PATCH repos/<owner>/<repo>/issues/comments/<id> -F body=@/tmp/ac-3.md
  ```
  Each comment starts with a hidden marker, such as `<!-- verify:AC-3 -->`, **on its own line, followed by a blank line**; on the same line as text, GitHub shows the whole line raw. Later fix rounds find the comment by its marker and edit it in place.
- **Screenshots and GIFs go on a proof branch.** Images hosted outside github.com may show only as links. Push images to an orphan branch that holds nothing else, and embed them from github.com:
  ```bash
  B=agent-proof/pr-<N>
  if git fetch origin "$B" 2>/dev/null; then git worktree add -B "$B" /tmp/proof "origin/$B"
  else git worktree add --detach /tmp/proof && git -C /tmp/proof switch --orphan "$B"; fi
  cp /tmp/shots/*.png /tmp/shots/*.gif /tmp/proof/
  git -C /tmp/proof add -A && git -C /tmp/proof commit -m "chore(proof): verification images for PR <N>"
  git -C /tmp/proof push origin "$B"
  ```
  Embed as `![what it shows](https://github.com/<owner>/<repo>/blob/agent-proof/pr-<N>/<file>?raw=true)`. In a private repo, never `raw.githubusercontent.com`: it shows a broken image. PNG or GIF only; GitHub shows an SVG as a link.
- **Crop every screenshot** to the element that proves the criterion, and never capture a page that shows a key, token, secret or webhook URL: images land in git history.
- **Recordings,** for anything interactive or multi-step: record at a low frame rate, convert to a GIF under about 5 MB, and embed it from the proof branch.
- **Cleanup.** Delete `agent-proof/pr-<N>` some time after the PR closes (a scheduled workflow can do it). To keep these branches out of your own fetches: `git config --add remote.origin.fetch '^refs/heads/agent-proof/*'`.

## 8. Stop rules

Stop with BLOCKED, naming the blocker and what you need, when:

- the preview's seed still fails after §5.2's recovery;
- no preview run starts within 10 minutes of a push;
- a spend cap is reached;
- a credential is missing or rejected;
- a check has no runtime evidence and you cannot produce it.

> **Fill in for your project:** any stop rule of your own (for example "the session start hook reported a deploy key").

## 9. Known failure modes

| What you see | What it is |
| --- | --- |
| A test times out only in the full suite | load, not a failure: rerun the file alone |
| A proof image shows as a link | it is hosted outside github.com, or the marker shares its line with text (§7) |
| "Logged in" but the page is the login page | the login failed; read the page's error (§5.3) |

> **Fill in for your project:** add a row each time a session loses time to something that is not a code failure.
