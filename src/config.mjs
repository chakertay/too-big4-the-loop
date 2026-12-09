// Build factory.config.json for a project: detect sensible defaults, ask when
// interactive, and fill the package's template with the answers.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";

function git(cwd, ...args) {
  try {
    return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "";
  }
}

export function detectDefaults(cwd) {
  const head = git(cwd, "symbolic-ref", "--short", "refs/remotes/origin/HEAD").replace(/^origin\//, "");
  const baseBranch = head || git(cwd, "branch", "--show-current") || "main";
  let scripts = {};
  try {
    scripts = JSON.parse(fs.readFileSync(path.join(cwd, "package.json"), "utf8")).scripts ?? {};
  } catch {
    // no package.json: keep the generic defaults
  }
  const has = (f) => fs.existsSync(path.join(cwd, f));
  // An empty answer means "no such check": better than a command that fails.
  return {
    baseBranch,
    protectedBranches: [baseBranch],
    integrationBranch: "",
    trackerKind: "linear",
    trackerTeam: "ENG",
    issuePrefix: "ENG",
    typecheck: scripts.typecheck ? "npm run typecheck" : has("tsconfig.json") ? "npx tsc --noEmit" : "",
    lint: scripts.lint ? "npm run lint" : "",
    test: scripts.test ? "npm test" : "",
  };
}

const QUESTIONS = [
  ["baseBranch", "Base branch PRs target"],
  ["protectedBranches", "Protected branches, comma-separated (agents never push to them)"],
  ["integrationBranch", "Integration branch (- for none)"],
  ["trackerKind", "Issue tracker (linear, github, jira, other)"],
  ["trackerTeam", "Tracker team or project key"],
  ["issuePrefix", "Issue key prefix (ENG for ENG-123; - for GitHub issues)"],
  ["typecheck", "Typecheck command (- for none)"],
  ["lint", "Lint command (- for none)"],
  ["test", "Test command (- for none)"],
];

// Reads one line per question through the line iterator, not rl.question():
// question() drops lines that arrive before it is called, so answers piped in
// all at once would be lost.
export async function ask(defaults, { input = process.stdin, output = process.stdout } = {}) {
  const rl = readline.createInterface({ input, terminal: false });
  const lines = rl[Symbol.asyncIterator]();
  const answers = { ...defaults };
  try {
    for (const [key, label] of QUESTIONS) {
      const shown = Array.isArray(defaults[key]) ? defaults[key].join(", ") : defaults[key];
      output.write(`${label} [${shown}]: `);
      const next = await lines.next();
      const reply = next.done ? "" : next.value.trim();
      if (reply === "") continue;
      if (reply === "-") {
        answers[key] = key === "protectedBranches" ? [] : "";
        continue;
      }
      answers[key] = key === "protectedBranches" ? reply.split(",").map((s) => s.trim()).filter(Boolean) : reply;
    }
  } finally {
    rl.close();
  }
  output.write("\n");
  return answers;
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function buildConfig(template, answers) {
  const c = structuredClone(template);
  c.$schema = "./docs/factory/factory.config.schema.json";
  c.baseBranch = answers.baseBranch;
  c.protectedBranches = answers.protectedBranches.length ? answers.protectedBranches : [answers.baseBranch];
  c.integrationBranch = answers.integrationBranch || null;
  const kind = ["linear", "github", "jira", "other"].includes(answers.trackerKind) ? answers.trackerKind : "other";
  c.tracker.kind = kind;
  c.tracker.mcpServer = kind === "github" ? null : kind;
  c.tracker.team = answers.trackerTeam || null;
  c.tracker.issuePrefix = answers.issuePrefix ? answers.issuePrefix.toUpperCase() : null;
  if (kind !== "linear") c.documents = "repo";
  const cmd = (v) => (v ? [v] : []);
  c.checks.typecheck = cmd(answers.typecheck);
  c.checks.lint = cmd(answers.lint);
  c.checks.test = cmd(answers.test);
  // The template's protected-branch push rule names `main`; rebuild it from the answer.
  const branches = c.protectedBranches.map(escapeRe).join("|");
  for (const rule of c.guard.forbiddenCommands) {
    if (rule.pattern.startsWith("^git\\s+push\\s+\\S+\\s+")) {
      rule.pattern = `^git\\s+push\\s+\\S+\\s+(\\S+:)?(${branches})(\\s|$)`;
    }
  }
  return JSON.stringify(c, null, 2) + "\n";
}
