# too-big4-the-loop

**Ship features that are too big for one AI chat.**

A coding agent does well with a small, clear task. Hand it a feature that
spans a schema change, three services and a UI, and it guesses its way
through the decisions nobody made, then tells you it's done.

This package gives Claude Code a way of working for those features. You make
the decisions; agents do the building. Every claim an agent makes ("tests
pass", "this can't break X") comes with proof you can check.

The thinking behind it: [When the feature is too big for the loop](https://chakertayeb.vercel.app/blog/when-the-feature-is-too-big-for-the-loop)

## How it works

A feature moves through five stages. You step in at each stage with a line
under it; agents do everything else.

```
 Intent --> Spec --> Plan --> Tickets --> Pull requests --> Merged
   |         |        |                        |               |
 you write  you      you                  you approve      you review
 what and   accept   accept               review           and merge
 why        it       it                   verdicts
```

1. **Intent.** You say what's wrong and who it hurts, in your own words. An
   agent interviews you until the problem is clear, and sub-agents gather the
   evidence. It never writes the problem for you.
2. **Spec.** An agent turns it into testable requirements. Anything left
   open, it asks you about, one round of questions at a time, each with a
   recommended answer.
3. **Plan.** An agent checks the spec against your code and slices the work
   into small pull requests, in an order that can be built.
4. **Tickets.** One issue per pull request in your tracker, with what blocks
   what.
5. **Pull requests.** Agents build the tickets in parallel, layer by layer.
   Each PR arrives with tests written first, proof those tests can fail, and
   a description a reviewer can trust.

## Try it

In the repository you want to use it in:

```bash
npx too-big4-the-loop init
```

It asks a few questions (your main branch, your issue tracker, how you run
tests and lint), then adds:

- the skills, in `.claude/skills/`
- a guard hook, in `.claude/hooks/`, that stops agents from force-pushing,
  pushing to your main branch or merging PRs
- document templates, in `docs/factory/`
- your answers, in `factory.config.json`

Then fill in the two templates the tool tells you about, and commit
everything.

**It's safe to run.** It never deletes anything, and it never replaces a
file that already exists unless you add `--force`. Add `--dry-run` to see
what it would do without writing anything.

> **Using Claude Code in the cloud?** Cloud sessions only see skills that are
> committed to the repository. Run `init` inside the project and commit the
> result.

## Use it

The loop, with what you type in Claude Code at each step:

1. **`/write-intent`** with your raw request ("add X", "this is broken"). It
   asks you questions until the problem, who it hurts and what better looks
   like are clear, in your words. You confirm before it saves anything.
2. **`/review-intent`** (optional) checks an intent someone else wrote
   against twelve questions, and leaves comments rather than edits.
3. **`/sdlc-to-spec`** turns the accepted intent into a spec, asking you
   about every open decision. You accept it.
4. **`/sdlc-plan`** checks the spec against the code and slices it into
   small PRs. You accept it.
5. **`/plan-to-tickets`** creates one issue per PR, with blockers.
6. **`/build-layer`** starts one agent per ready ticket (or **`/build-pr`**
   for one ticket). Each PR comes with tests written first and proof they
   can fail.
7. **`/resolve-review`** checks a reviewer's requested changes. You approve
   its verdicts before anything is applied. You review and merge.

<details>
<summary>All commands</summary>

```bash
npx too-big4-the-loop init              # set up this project (asks questions)
npx too-big4-the-loop init --yes        # same, using the detected answers
npx too-big4-the-loop init --dry-run    # show what would be written, write nothing
npx too-big4-the-loop init --global     # skills only, for all your projects (~/.claude/skills/)
npx too-big4-the-loop add sibling-paths prove-tests-fail   # just these skills, plus any they need
npx too-big4-the-loop list              # every skill, and where it's installed
npx too-big4-the-loop update            # get newer versions of the files
```

`update` only replaces files the package installed that you haven't changed.
If you edited a file, it's skipped with a warning (`--force` replaces it). If
you deleted one, it stays deleted.

</details>

## Start small

You don't need the whole pipeline on day one. Each step is useful on its own.

| Step | Skills | What you get |
| -- | -- | -- |
| 1 | `grilling`, `pr-description`, `pr-code-summary` | Better decisions and better PRs. No setup needed |
| 2 | `prove-tests-fail`, `sibling-paths`, the guard hook | Catch weak tests and missed code paths; block risky agent commands |
| 3 | `write-intent`, `review-intent`, `sdlc-to-spec`, `sdlc-plan` | Problems stated clearly before anyone designs, then specs and plans you've actually agreed to |
| 4 | `plan-to-tickets`, `build-pr`, `fix-ci`, `verify-on-preview` | An agent builds one planned PR at a time. Try it by hand on a few tickets first |
| 5 | `build-layer`, `integrate`, `resolve-review` | Many PRs in parallel, and review rounds across a stack of PRs |

## The skills

Run any skill in Claude Code by typing its name, like `/sdlc-plan`. Click a
name to read exactly what it does.

**Deciding what to build**

- [`grilling`](skills/grilling/SKILL.md) asks you questions until no decision is left assumed. [`grill-me`](skills/grill-me/SKILL.md) starts it.
- [`write-intent`](skills/write-intent/SKILL.md) interviews you until a raw request ("add X", "this is broken") becomes an intent: the problem, who it hurts and what better looks like, in your own words. Sub-agents gather the evidence; it never writes your sections for you.
- [`review-intent`](skills/review-intent/SKILL.md) checks an existing intent against twelve questions and leaves one comment per problem. It never edits the intent.
- [`sdlc-to-spec`](skills/sdlc-to-spec/SKILL.md) turns your intent into a spec with testable requirements, and waits for you to accept it.
- [`sdlc-plan`](skills/sdlc-plan/SKILL.md) turns the spec into a plan: facts checked against the code, PR slices, build order. It waits for you to accept it too.
- [`plan-to-tickets`](skills/plan-to-tickets/SKILL.md) creates one issue per PR, with blockers and labels. It shows you the list first, and running it again never makes duplicates.

**Running the build**

- [`build-layer`](skills/build-layer/SKILL.md) starts one agent per ticket that's ready to build. The next layer starts only when this one is green.
- [`integrate`](skills/integrate/SKILL.md) keeps one branch with every open PR merged in, so CI tests them together.

**Building one pull request**

- [`build-pr`](skills/build-pr/SKILL.md) builds one ticket into a draft PR: tests first, small steps, a self-review, then proof. It stops and asks when the plan doesn't answer a question.
- [`fix-ci`](skills/fix-ci/SKILL.md) works out why CI is red and fixes the real cause. It never weakens a check, and it stops after a few rounds.
- [`resolve-review`](skills/resolve-review/SKILL.md) checks each change a reviewer asked for. You approve its verdicts, and only then does it apply them.

**Proving it works**

- [`prove-tests-fail`](skills/prove-tests-fail/SKILL.md) shows that each new test fails without the change, so it really tests something.
- [`sibling-paths`](skills/sibling-paths/SKILL.md) finds the other places that do the same thing (the import path, the admin path, the retry path) and checks they got the fix too.
- [`verify-on-preview`](skills/verify-on-preview/SKILL.md) checks each requirement, locally and on the PR's preview, and posts the proof on the PR.

**Handing it over**

- [`pr-description`](skills/pr-description/SKILL.md) writes a PR description for the reviewer, whose test plan only ticks what actually passed.
- [`pr-code-summary`](skills/pr-code-summary/SKILL.md) writes a walkthrough a reviewer can read without opening the diff.

The **guard hook** runs before every file edit and shell command an agent
makes. It blocks or asks about the rules in `factory.config.json`. It catches
mistakes, not attacks: a determined script can get around it, so use real
account permissions for anything that must never happen.

## What you need

- [Claude Code](https://docs.claude.com/en/docs/claude-code)
- [GitHub](https://github.com) and the [`gh` CLI](https://cli.github.com/), logged in
- An issue tracker Claude can reach through an MCP server. Linear works as
  shipped; for anything else, fill in the mapping table in
  `docs/factory/issue-tracker.md`
- CI on every pull request. A preview deployment per PR is a bonus; without
  one, the preview checks are skipped and say why
- Node.js 18 or later

## Make it yours

The skills keep the rules and leave the details of your stack to you. Four
places to fill in:

1. **`docs/factory/verification-playbook.md`.** How to check a change in
   your project: how to reach a PR's preview, log in, and test each kind of
   change. `verify-on-preview` follows it.
2. **`docs/factory/issue-tracker.md`.** Your tracker's statuses, labels and
   commands.
3. **`factory.config.json`.** Your exact check commands, plus your own
   review rules (`gates`), code owners and guard rules.
4. **Your `CLAUDE.md`.** The skills follow it for how code is written in
   your project.

Search the installed skills for **"Adapt this to your stack"**. Each of
those notes says what a step is for, so you can write your own version.

<details>
<summary>Full <code>factory.config.json</code> reference</summary>

Every key is documented in `docs/factory/factory.config.schema.json`, and
editors that understand `$schema` check the file as you type. Each skill
starts with a **Project facts** line naming the keys it reads.

| Key | Default | What it's for |
| -- | -- | -- |
| `github.repo` | `null`, found with `gh repo view` | the repository the skills call the GitHub API on |
| `tracker.kind`, `mcpServer`, `team`, `issuePrefix`, `specProject`, `guidePath` | `linear`, `linear`, `ENG`, `ENG`, `null`, `docs/factory/issue-tracker.md` | where issues and documents live, and how to reach them |
| `documents` | `tracker` | keep intents, specs and plans in the tracker, or as files in the repo (`repo`) |
| `baseBranch` | `main` | the branch PRs target |
| `protectedBranches` | `["main"]` | branches no agent pushes to, force-pushes or merges into |
| `integrationBranch` | `null` | the branch `integrate` keeps. Leave it `null` if you don't use one |
| `skillsBranch` | `null` | only while the skills live on a branch that isn't merged yet |
| `labels.readyForAgent`, `agentDone`, `doNotMerge` | `ready-for-agent`, `agent-done`, `do-not-merge` | the labels the skills set and read |
| `checks.typecheck`, `lint`, `test`, `testFile`, `codegen` | detected from `package.json` | the exact commands your CI runs. Agents run these and nothing else |
| `workspaces`, `testRunner` | `["."]`, `vitest` | where `prove-tests-fail` runs its script. With a runner other than vitest, it checks by hand instead |
| `verificationPlaybookPath`, `changeFolder`, `layerMapPath`, `decisionLogPath`, `mergeStrategyPath`, `reviewResolutionPath` | under `docs/factory/` and `docs/changes/` | where each document lives |
| `fixCi.maxRounds`, `runTimeoutMinutes`, `startTimeoutMinutes` | `3`, `45`, `10` | when `fix-ci` gives up |
| `selfReviewRounds` | `3` | how many self-review rounds `build-pr` runs before it stops on a serious finding |
| `wipLimit` | `null`, no limit | the most agent PRs waiting for review before `build-layer` starts more |
| `ci.ignoredChecks`, `ci.previewWorkflow` | `[]`, `null` | checks that are red on your main branch for reasons no PR can fix; the workflow that deploys previews |
| `roles.intentAcceptor`, `roles.approver` | `the project lead` | who accepts intents and specs, and who approves review verdicts |
| `owners` | `[]` | parts of the code only a named person changes |
| `gates` | `[]` | your own checks for `build-pr`, e.g. `{ "when": "a paid API call", "run": "the cost-metering skill" }` |
| `guard.protectedPaths`, `generatedPaths`, `forbiddenCommands` | see below | the guard hook's rules. More examples in [`examples/guard-rules.md`](examples/guard-rules.md) |

Out of the box, the guard hook **blocks** force-pushes, pushes to a
protected branch, a bare `npm install` and `gh pr merge`. It **asks you
first** before an agent edits `.github/CODEOWNERS`, `.github/workflows/`,
`.claude/settings.json`, `.claude/hooks/` or `factory.config.json`. In a
cloud session, where nobody is there to answer, every "ask" becomes a block.

</details>

## Examples

- [**A full walkthrough**](examples/walkthrough.md): one feature on a
  made-up project, from intent to merged PRs, showing what each skill takes
  in and leaves behind.
- [**Guard rules**](examples/guard-rules.md) worth copying.
- [**Replaying real cases**](examples/replay-pattern.md): running real
  production cases through a PR's preview before you merge.

## Licence

MIT, see [LICENSE](LICENSE). Some skills build on MIT-licensed work from
[addyosmani/agent-skills](https://github.com/addyosmani/agent-skills) and
[mattpocock/skills](https://github.com/mattpocock/skills); their notices are
in [NOTICE](NOTICE).

The intent mindsets, checklist and template used by `write-intent` and
`review-intent` come from the guide "Writing an intent.md: mindsets, tests and
smells" by Iheb Ouelhazi, which builds on Anthropic's
[AI-native SDLC playbook](https://claude.com/resources/articles/the-ai-native-sdlc-playbook),
[intent.md](https://intent.md/) and GitHub's
[Spec Kit](https://github.com/github/spec-kit).
