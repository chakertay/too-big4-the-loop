#!/usr/bin/env node
// PreToolUse guardrail for Claude Code sessions.
//
// Turns a project's "don't do this" rules into enforcement: instead of hoping
// the agent remembers them, the tool call is denied (or sent to the user for
// approval) with the reason and the command to run instead. The rules come
// from the `guard` section of factory.config.json at the project root:
//
//   protectedPaths     edits that need a person (ask) or never happen (deny)
//   generatedPaths     generated files: every hand edit is denied
//   forbiddenCommands  shell commands matched by a regular expression
//
// Contract: reads the hook payload as JSON on stdin and prints a PreToolUse
// decision as JSON on stdout. Prints nothing when the call is fine. Any
// internal error fails open, so a bug here never blocks a session; so does a
// missing or unreadable config.
//
// Cloud sessions (CLAUDE_CODE_REMOTE=true) turn every "ask" into a "deny",
// because nobody is there to answer it, unless a rule's cloudAction says
// otherwise.
//
// This is a guardrail against mistakes, not a security boundary. It reads the
// command line, so `sh -c`, a variable, a script or an HTTP call all get past
// it.

const fs = require("node:fs");
const path = require("node:path");

const CONFIG_FILE = "factory.config.json";
const EDIT_TOOLS = new Set(["Edit", "Write", "MultiEdit", "NotebookEdit"]);
const SHELL_TOOLS = new Set(["Bash", "PowerShell"]);

// The cloud VM sets this; it is never "true" on a laptop.
const isCloud = () => process.env.CLAUDE_CODE_REMOTE === "true";

// The checkout a path belongs to: the nearest ancestor with its own `.git`
// (a folder in the main checkout, a file in a worktree). Judging paths against
// CLAUDE_PROJECT_DIR instead would miss work done in .claude/worktrees/<name>/
// or in a second clone, where every rule's prefix stops matching.
function findRepoRoot(dir) {
  for (let d = dir; ; d = path.dirname(d)) {
    if (fs.existsSync(path.join(d, ".git"))) return d;
    if (path.dirname(d) === d) return null;
  }
}

// `target` is the directory to judge, or a file when `isFile` (it may not exist yet).
function toRepoPath(target, projectDir, isFile = false) {
  if (!target) return null;
  const abs = path.resolve(projectDir, target);
  const root = findRepoRoot(isFile ? path.dirname(abs) : abs);
  if (!root) return null; // outside any repo
  return path.relative(root, abs).split(path.sep).join("/");
}

function loadConfig(projectDir) {
  const root = findRepoRoot(projectDir) ?? projectDir;
  try {
    return JSON.parse(fs.readFileSync(path.join(root, CONFIG_FILE), "utf8"));
  } catch {
    return {};
  }
}

// A trailing / matches everything under it; otherwise the exact file.
// Compared in lower case on every platform: lowering only on Windows let a
// rule with capitals (`.github/CODEOWNERS`) through on Linux, where cloud
// sessions run.
function pathMatches(rule, key) {
  const p = String(rule).replace(/\\/g, "/").replace(/^\.\//, "").toLowerCase();
  return p.endsWith("/") ? key.startsWith(p) : key === p;
}

// What an action becomes in a cloud session, unless the rule says otherwise.
function resolve(action, cloudAction) {
  if (!isCloud()) return action;
  if (cloudAction) return cloudAction;
  return action === "ask" ? "deny" : action;
}

function checkEdit(input, projectDir, guard) {
  const rel = toRepoPath(input.file_path ?? input.notebook_path, projectDir, true);
  if (!rel) return null;
  const key = rel.toLowerCase();

  for (const g of guard.generatedPaths ?? []) {
    if (pathMatches(g.path, key)) {
      return deny(
        `${rel} is generated and must never be edited by hand. Change the source, then regenerate ` +
          `with \`${g.regenerate}\`.`,
      );
    }
  }
  for (const p of guard.protectedPaths ?? []) {
    if (!pathMatches(p.path, key)) continue;
    const base = p.action ?? "ask";
    const action = resolve(base, p.cloudAction);
    if (action === "deny" && base === "ask") {
      return deny(`${rel}: ${p.reason}. Nobody can approve the edit in a cloud session, so it is not allowed here.`);
    }
    if (action === "deny") return deny(`${rel}: ${p.reason}.`);
    if (action === "ask") return ask(`${rel}: ${p.reason}. This edit needs the user's explicit approval.`);
    return null; // cloudAction "allow"
  }
  return null;
}

// Heredoc bodies (PR descriptions, commit messages) are data, not commands.
function stripHeredocs(command) {
  return command.replace(/<<-?\s*(['"]?)(\w+)\1[^\n]*\n[\s\S]*?\n\s*\2[ \t]*(?=\n|$)/g, "");
}

// Split a shell line into the individual commands chained by && || ; |
// Separators inside quotes are data: JSON arguments can hold `;` or `|`.
function segments(command) {
  const s = stripHeredocs(command);
  const out = [""];
  let quote = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quote) {
      if (c === quote) quote = null;
      else if (c === "\\" && quote === '"') {
        out[out.length - 1] += c + (s[i + 1] ?? "");
        i++;
        continue;
      }
    } else if (c === "'" || c === '"') {
      quote = c;
    } else if (s.startsWith("&&", i) || s.startsWith("||", i)) {
      out.push("");
      i++;
      continue;
    } else if (c === ";" || c === "|" || c === "\n" || c === "\r") {
      out.push("");
      continue;
    }
    out[out.length - 1] += c;
  }
  return out.map((p) => p.trim()).filter(Boolean);
}

// Git Bash hands us /c/Users/...; Node on Windows wants C:/Users/...
function nativePath(p) {
  const m = process.platform === "win32" && p.match(/^\/([a-zA-Z])(\/.*)?$/);
  return m ? `${m[1]}:${m[2] ?? "/"}` : p;
}

// A rule whose regex does not compile is skipped (fail open), never fatal.
function compile(rules) {
  const out = [];
  for (const r of rules ?? []) {
    try {
      out.push({
        ...r,
        re: new RegExp(r.pattern, r.flags ?? ""),
        unlessRe: r.unless ? new RegExp(r.unless, r.flags ?? "") : null,
      });
    } catch {
      // skip a broken rule
    }
  }
  return out;
}

// `rel` is the directory the command runs in, relative to its own checkout:
// "" is the root.
function cwdMatches(ruleCwd, rel) {
  if (ruleCwd === undefined) return true;
  if (ruleCwd === "." || ruleCwd === "") return rel === "";
  const dir = ruleCwd.replace(/\\/g, "/").replace(/^\.\//, "").replace(/\/?$/, "/");
  return `${rel}/`.startsWith(dir);
}

// `rel` null means the command runs outside any repo: no rule applies there.
function checkCommand(segment, rel, rules) {
  if (rel === null) return null;
  for (const r of rules) {
    if (r.cloudOnly && !isCloud()) continue;
    if (!cwdMatches(r.cwd, rel)) continue;
    if (!r.re.test(segment)) continue;
    if (r.unlessRe && r.unlessRe.test(segment)) continue;
    return resolve(r.action ?? "deny") === "ask" ? ask(r.reason) : deny(r.reason);
  }
  return null;
}

function checkShell(command, cwd, projectDir, guard) {
  const rules = compile(guard.forbiddenCommands);
  if (rules.length === 0) return null;
  // Follow `cd` through the chain so each command is judged where it runs.
  let dir = cwd || projectDir;
  for (const p of segments(command)) {
    const cd = p.match(/^(?:cd|Set-Location|pushd)\s+["']?([^"']+?)["']?$/i);
    if (cd) {
      dir = path.resolve(dir, nativePath(cd[1]));
      continue;
    }
    const decision = checkCommand(p, toRepoPath(dir, projectDir), rules);
    if (decision) return decision;
  }
  return null;
}

function deny(reason) {
  return { permissionDecision: "deny", permissionDecisionReason: `[repo guard] ${reason}` };
}

function ask(reason) {
  return { permissionDecision: "ask", permissionDecisionReason: `[repo guard] ${reason}` };
}

// `config` is for tests; the hook reads factory.config.json from the project.
function decide(payload, projectDir, config = loadConfig(projectDir)) {
  const guard = config?.guard ?? {};
  const input = payload.tool_input ?? {};
  if (EDIT_TOOLS.has(payload.tool_name)) return checkEdit(input, projectDir, guard);
  if (SHELL_TOOLS.has(payload.tool_name) && typeof input.command === "string") {
    return checkShell(input.command, payload.cwd, projectDir, guard);
  }
  return null;
}

function main() {
  let raw = "";
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", (c) => (raw += c));
  process.stdin.on("end", () => {
    try {
      const payload = JSON.parse(raw);
      const projectDir = process.env.CLAUDE_PROJECT_DIR || payload.cwd || process.cwd();
      const decision = decide(payload, projectDir);
      if (decision) {
        process.stdout.write(
          JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", ...decision } }),
        );
      }
    } catch {
      // Fail open: a broken guard must not block work.
    }
    process.exit(0);
  });
}

if (require.main === module) main();

module.exports = { decide, segments };
