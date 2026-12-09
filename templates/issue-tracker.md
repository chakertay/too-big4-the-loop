# Issue tracker guide

Read by `plan-to-tickets`, `build-layer`, `build-pr`, `resolve-review` and
`pr-description` to find, read and write issues. The skills name Linear's MCP
tools; if your tracker is not Linear, fill in the mapping table at the end and
keep the rest.

- **Tracker:** <Linear>, team **<ENG>**, issue keys `<ENG>-<n>` (`tracker.team`,
  `tracker.issuePrefix` in factory.config.json). Reach it through the MCP server
  named in `tracker.mcpServer`. The GitHub remote is for code and PRs only;
  don't file work as GitHub issues (unless `tracker.kind` is `github`).
- **Statuses:** Backlog → Todo → In Progress → In Review → Done; also Canceled,
  Duplicate. An issue goes to In Progress when its branch is created and to In
  Review when its PR opens. Triage state is carried by labels.
- **Triage label:** `ready-for-agent` (`labels.readyForAgent`) marks an issue
  self-contained enough to build without further scoping.
- **The spec for a review** is the issue's "What to build" and "Acceptance
  criteria" sections, or, for an issue made by `plan-to-tickets`, the plan
  section its **Plan PR:** line names.
- **References in git:** put the key in the branch name
  (`feature/<ENG>-231-foo`) and, if your project adds one, a `Refs: <ENG>-231`
  commit trailer. PRs target the base branch (`baseBranch`), or the parent PR's
  branch when stacked; titles use Conventional Commit format.
- **Writing issues:** state the problem (symptom, reproduction, evidence,
  impact) and stop. No suggested fix unless the requester asks for one.
- **Built from an accepted plan:** `plan-to-tickets` makes one issue per PR of
  a `Plan:` document, under a `Build: <plan>` parent, each with a
  `**Plan PR:** <spec> · PR <k>` line. `build-layer` starts the ready ones;
  `build-pr` builds one into a draft PR. Unplanned work goes through your own
  process, outside this method.

## Conventions (Linear MCP tools)

- **Create an issue:** `save_issue` with `team`, `title`, `description`
  (Markdown, literal newlines).
- **Read an issue:** `get_issue` with `id: "<ENG>-123"` (add
  `includeRelations: true` for blockers), then `list_comments` for the thread.
- **List issues:** `list_issues` with `team`, filtered by `query`, `project`,
  `label`, `state`, `assignee`, `parentId` as needed. Results are paginated.
- **Comment:** `save_comment` with `issueId`, `body`.
- **Apply / remove labels:** `save_issue` with `id` and `addLabels` /
  `removeLabels` (never `labels`, which replaces the whole set).
- **Relations:** `save_issue` with `blockedBy: ["<ENG>-123"]`; read them with
  `get_issue` and `includeRelations: true`. An issue is unblocked when every
  blocker is Done or Canceled.
- **Documents (intents, specs, plans):** `get_document`, `save_document` in the
  spec project (`tracker.specProject`).
- **Close:** `save_issue` with `state: "Done"` (or `"Canceled"` /
  `"Duplicate"` + `duplicateOf`), after a closing comment.

## When a skill says "publish to the issue tracker"

Create an issue in the team above.

## When a skill says "fetch the relevant ticket"

`get_issue` with the key, plus `list_comments`.

## Another tracker

> **Adapt this to your stack.** Map each operation the skills use to your
> tracker's tool or command, and keep the semantics: labels added and removed
> one at a time, blocked-by relations, parent and child issues, comments, and
> documents for intents, specs and plans (or set `documents` to `repo`).

| Operation | Linear MCP | Your tracker |
| -- | -- | -- |
| Read an issue with its blockers | `get_issue` + `includeRelations` | |
| Read comments | `list_comments` | |
| List children of a parent | `list_issues` + `parentId` | |
| Search by text | `list_issues` + `query` | |
| Create or update | `save_issue` | |
| Add or remove one label | `save_issue` + `addLabels` / `removeLabels` | |
| Add a blocker | `save_issue` + `blockedBy` | |
| Comment | `save_comment` | |
| Read or write a document | `get_document` / `save_document` | |
| Reviews waiting on a person | `list_diffs` + `reviewer` + `reviewState` | GitHub: `gh api .../pulls/<N>/reviews` |
