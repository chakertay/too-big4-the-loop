// Run with: node --test hooks/guard.test.cjs
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { decide } = require("./guard.cjs");

// The guard finds a checkout by its `.git`, so the tests build their own instead of
// depending on where this file happens to be checked out (main checkout or worktree).
const FIXTURE = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), "repo-guard-")));
const ROOT = path.join(FIXTURE, "main");
const WORKTREE = path.join(ROOT, ".claude", "worktrees", "x");
const CLONE = path.join(FIXTURE, "second-clone");
const BARE = path.join(FIXTURE, "no-config");
fs.mkdirSync(path.join(ROOT, ".git"), { recursive: true });
fs.mkdirSync(WORKTREE, { recursive: true });
fs.writeFileSync(path.join(WORKTREE, ".git"), "gitdir: ../../../.git/worktrees/x\n"); // a worktree's .git is a file
fs.mkdirSync(path.join(CLONE, ".git"), { recursive: true });
fs.mkdirSync(path.join(BARE, ".git"), { recursive: true });
test.after(() => fs.rmSync(FIXTURE, { recursive: true, force: true }));

// The same kinds of rules the guard was first written for, with neutral paths.
const CONFIG = {
  guard: {
    generatedPaths: [{ path: "backend/generated/", regenerate: "npm run codegen --workspace=backend" }],
    protectedPaths: [
      { path: "infra/", reason: "infrastructure has an owner" },
      { path: ".github/CODEOWNERS", reason: "CODEOWNERS changes need explicit approval" },
      { path: "backend/auth.ts", reason: "auth files have an owner" },
      { path: "docs/site-map/", action: "deny", reason: "the site map is maintained by its owners" },
      { path: "docs/notes/", reason: "notes are reviewed", cloudAction: "allow" },
    ],
    forbiddenCommands: [
      {
        pattern: "^npm\\s+run\\s+typecheck\\b",
        unless: "(--workspace|\\s-w\\s)",
        cwd: ".",
        reason: "There is no typecheck script at the root. Use npm run typecheck --workspace=<ws>.",
      },
      {
        pattern: "^(npx\\s+)?tsc\\b",
        unless: "(-p|--project)\\s",
        cwd: "backend/",
        reason: "Bare tsc in backend picks up the wrong config. Use npx tsc -p backend/tsconfig.ci.json.",
      },
      {
        pattern: "^npm\\s+(install|i|add)((\\s+-\\S+)*)\\s*$",
        reason: "A bare npm install re-resolves every range. Use npm ci, or npm install <pkg>@<version>.",
      },
      { pattern: "^git\\s+push\\b.*\\s(--force|-f)\\b", reason: "Never force-push." },
      { pattern: "^npm\\s+publish\\b", action: "ask", reason: "Publishing needs the user." },
      { pattern: "^gh\\s+pr\\s+merge\\b", cloudOnly: true, reason: "Agents never merge in the cloud." },
      { pattern: "([", reason: "a broken rule is skipped" },
    ],
  },
};
fs.writeFileSync(path.join(ROOT, "factory.config.json"), JSON.stringify(CONFIG));

for (const k of ["CLAUDE_CODE_REMOTE"]) delete process.env[k];

const bash = (command, cwd = ROOT, config = CONFIG) =>
  decide({ tool_name: "Bash", tool_input: { command }, cwd }, ROOT, config);
const edit = (file_path, config = CONFIG) => decide({ tool_name: "Edit", tool_input: { file_path }, cwd: ROOT }, ROOT, config);
const verdict = (d) => d?.permissionDecision ?? "allow";

function inCloud(fn) {
  process.env.CLAUDE_CODE_REMOTE = "true";
  try {
    return fn();
  } finally {
    delete process.env.CLAUDE_CODE_REMOTE;
  }
}

test("edits to generated paths are denied, naming the regenerate command", () => {
  assert.equal(verdict(edit("backend/generated/api.d.ts")), "deny");
  assert.equal(verdict(edit(path.join(ROOT, "backend", "generated", "server.js"))), "deny");
  assert.match(edit("backend/generated/api.d.ts").permissionDecisionReason, /npm run codegen --workspace=backend/);
});

test("edits to protected paths ask the user", () => {
  assert.equal(verdict(edit("infra/environments/prod/main.tf")), "ask");
  assert.equal(verdict(edit(".github/CODEOWNERS")), "ask");
  assert.equal(verdict(edit(".github/codeowners")), "ask");
  assert.equal(verdict(edit("backend/auth.ts")), "ask");
  assert.equal(verdict(edit("docs/site-map/index.md")), "deny");
});

test("ordinary edits pass", () => {
  assert.equal(verdict(edit("backend/schema.ts")), "allow");
  assert.equal(verdict(edit("backend/authEmails.ts")), "allow");
  assert.equal(verdict(edit("web/src/app/page.tsx")), "allow");
  assert.equal(verdict(edit("/some/other/repo/backend/auth.ts")), "allow");
});

test("root typecheck is denied, scoped typecheck passes", () => {
  assert.equal(verdict(bash("npm run typecheck")), "deny");
  assert.equal(verdict(bash("npm run typecheck --workspace=web")), "allow");
  assert.equal(verdict(bash("cd web && npm run typecheck")), "allow");
  assert.equal(verdict(bash("npm run typecheck", path.join(ROOT, "web"))), "allow");
  // cd back to the root still counts as the root, in native and Git Bash form.
  assert.equal(verdict(bash(`cd "${ROOT}" && npm run typecheck`, path.join(ROOT, "web"))), "deny");
  if (process.platform === "win32") {
    const gitBashRoot = "/" + ROOT[0].toLowerCase() + ROOT.slice(2).split(path.sep).join("/");
    assert.equal(verdict(bash(`cd "${gitBashRoot}" && npm run typecheck`)), "deny");
  }
});

test("commands run outside the repo are left alone", () => {
  assert.equal(verdict(bash("cd .. && npm install")), "allow");
});

test("a rule's cwd limits where it fires", () => {
  assert.equal(verdict(bash("cd backend && npx tsc --noEmit")), "deny");
  assert.equal(verdict(bash("npx tsc --noEmit", path.join(ROOT, "backend", "src"))), "deny");
  assert.equal(verdict(bash("cd backend && npx tsc -p tsconfig.ci.json --noEmit")), "allow");
  assert.equal(verdict(bash("npx tsc --noEmit")), "allow");
  assert.equal(verdict(bash("npx tsc --noEmit", path.join(ROOT, "backend-tools"))), "allow");
});

test("bare npm install is denied, targeted install passes", () => {
  assert.equal(verdict(bash("npm install")), "deny");
  assert.equal(verdict(bash("npm i --legacy-peer-deps")), "deny");
  assert.equal(verdict(bash("git pull && npm install")), "deny");
  assert.equal(verdict(bash("npm install zod@3.25.0")), "allow");
  assert.equal(verdict(bash("npm install -D vitest@3.2.4 --workspace=web")), "allow");
  assert.equal(verdict(bash("npm ci")), "allow");
});

test("separators inside quotes do not split a command", () => {
  assert.equal(verdict(bash(`node -e "console.log('a; npm install')"`)), "allow");
  assert.equal(verdict(bash(`echo '{"note":"a;b|c"}' && npm install`)), "deny");
});

test("heredoc bodies are not treated as commands", () => {
  const body = "| Attempt | Result |\n| `npm run typecheck` at the root | denied |\nnpm install\n";
  assert.equal(verdict(bash(`gh pr create --body-file - <<'EOF'\n${body}EOF`)), "allow");
  assert.equal(verdict(bash(`git commit -F - <<EOF\n${body}EOF\nnpm install`)), "deny");
});

test("ask rules ask locally", () => {
  assert.equal(verdict(bash("npm publish")), "ask");
  assert.equal(verdict(bash("git push --force origin feature/x")), "deny");
  assert.equal(verdict(bash("git push origin feature/x")), "allow");
});

test("rules apply inside a worktree under .claude/worktrees", () => {
  assert.equal(verdict(edit(".claude/worktrees/x/backend/generated/api.d.ts")), "deny");
  assert.equal(verdict(edit(path.join(WORKTREE, "backend", "auth.ts"))), "ask");
  assert.equal(verdict(edit(".claude/worktrees/x/backend/schema.ts")), "allow");
  assert.equal(verdict(bash("cd .claude/worktrees/x && npm run typecheck")), "deny");
  assert.equal(verdict(bash("cd .claude/worktrees/x/backend && npx tsc --noEmit")), "deny");
  assert.equal(verdict(bash("npm run typecheck", WORKTREE)), "deny");
  assert.equal(verdict(bash("cd .claude/worktrees/x/web && npm run typecheck")), "allow");
});

test("rules apply in a second clone outside the project folder", () => {
  assert.equal(verdict(edit(path.join(CLONE, "backend", "generated", "api.d.ts"))), "deny");
  assert.equal(verdict(bash(`cd "${CLONE}" && npm run typecheck`)), "deny");
  assert.equal(verdict(bash("npm install", CLONE)), "deny");
});

test("cloud: an ask on a protected path becomes a deny", () => {
  inCloud(() => {
    assert.equal(verdict(edit("infra/environments/prod/main.tf")), "deny");
    assert.equal(verdict(edit(".github/CODEOWNERS")), "deny");
    assert.equal(verdict(edit("backend/auth.ts")), "deny");
    assert.match(edit("backend/auth.ts").permissionDecisionReason, /Nobody can approve/);
  });
});

test("cloud: cloudAction overrides the default", () => {
  assert.equal(verdict(edit("docs/notes/a.md")), "ask");
  inCloud(() => assert.equal(verdict(edit("docs/notes/a.md")), "allow"));
});

test("cloud: ask commands become deny, cloudOnly rules fire", () => {
  assert.equal(verdict(bash("gh pr merge 12")), "allow");
  inCloud(() => {
    assert.equal(verdict(bash("npm publish")), "deny");
    assert.equal(verdict(bash("gh pr merge 12")), "deny");
  });
});

test("the hook reads factory.config.json from the project when no config is passed", () => {
  const d = decide({ tool_name: "Bash", tool_input: { command: "npm install" }, cwd: ROOT }, ROOT);
  assert.equal(verdict(d), "deny");
  const e = decide({ tool_name: "Edit", tool_input: { file_path: path.join(ROOT, "backend", "auth.ts") }, cwd: ROOT }, path.join(ROOT, "web"));
  assert.equal(verdict(e), "ask");
});

test("no config, or a config without guard rules, allows everything", () => {
  const none = (command) => decide({ tool_name: "Bash", tool_input: { command }, cwd: BARE }, BARE);
  assert.equal(verdict(none("npm install")), "allow");
  assert.equal(verdict(decide({ tool_name: "Edit", tool_input: { file_path: ".github/CODEOWNERS" }, cwd: BARE }, BARE)), "allow");
  assert.equal(verdict(bash("npm install", ROOT, {})), "allow");
});

test("unrelated tools and commands pass", () => {
  assert.equal(verdict(bash("git status")), "allow");
  assert.equal(verdict(decide({ tool_name: "Read", tool_input: { file_path: "backend/generated/api.d.ts" } }, ROOT, CONFIG)), "allow");
});

test("the hook script prints a PreToolUse decision, and nothing for an allowed call", () => {
  const { execFileSync } = require("node:child_process");
  const run = (payload) =>
    execFileSync(process.execPath, [path.join(__dirname, "guard.cjs")], {
      input: JSON.stringify(payload),
      env: { ...process.env, CLAUDE_PROJECT_DIR: ROOT },
      encoding: "utf8",
    });
  const out = JSON.parse(run({ tool_name: "Bash", tool_input: { command: "npm install" }, cwd: ROOT }));
  assert.equal(out.hookSpecificOutput.hookEventName, "PreToolUse");
  assert.equal(out.hookSpecificOutput.permissionDecision, "deny");
  assert.equal(run({ tool_name: "Bash", tool_input: { command: "git status" }, cwd: ROOT }), "");
  assert.equal(run("not json"), "");
});
