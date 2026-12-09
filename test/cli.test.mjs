// Run with: node --test test/cli.test.mjs
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { PassThrough } from "node:stream";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { SKILLS, TEMPLATES } from "../src/catalog.mjs";
import { ask, buildConfig, detectDefaults } from "../src/config.mjs";

const PKG_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CLI = path.join(PKG_ROOT, "bin", "cli.mjs");
const sha = (p) => crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex");

const TMP = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "factory-cli-")));
test.after(() => fs.rmSync(TMP, { recursive: true, force: true }));

let n = 0;
// A fresh project (a git repo with a package.json) and a fresh HOME.
function fixture() {
  const dir = path.join(TMP, String(n++));
  const repo = path.join(dir, "repo");
  const home = path.join(dir, "home");
  fs.mkdirSync(repo, { recursive: true });
  fs.mkdirSync(home, { recursive: true });
  spawnSync("git", ["init", "-q", "-b", "trunk"], { cwd: repo });
  fs.writeFileSync(path.join(repo, "package.json"), JSON.stringify({ name: "x", scripts: { test: "vitest run", lint: "eslint ." } }));
  return { repo, home };
}

function cli({ repo, home }, ...args) {
  const r = spawnSync(process.execPath, [CLI, ...args], {
    cwd: repo,
    env: { ...process.env, HOME: home, USERPROFILE: home },
    encoding: "utf8",
    input: "",
  });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

// Every file under dir, relative, sorted.
function tree(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...tree(abs).map((f) => `${e.name}/${f}`));
    else out.push(e.name);
  }
  return out.sort();
}

const skillFiles = (skill) => tree(path.join(PKG_ROOT, "skills", skill)).map((f) => `.claude/skills/${skill}/${f}`);
const ALL_SKILL_FILES = SKILLS.flatMap(skillFiles);
const manifest = (root) => JSON.parse(fs.readFileSync(path.join(root, ".claude/.factory-manifest.json"), "utf8"));

test("init --yes installs skills, hook, templates, settings and config, and records hashes", () => {
  const f = fixture();
  const r = cli(f, "init", "--yes");
  assert.equal(r.code, 0, r.err);
  for (const rel of ALL_SKILL_FILES) assert.ok(fs.existsSync(path.join(f.repo, rel)), rel);
  assert.ok(fs.existsSync(path.join(f.repo, ".claude/hooks/guard.cjs")));
  for (const t of TEMPLATES) assert.ok(fs.existsSync(path.join(f.repo, "docs/factory", t)), t);
  assert.ok(fs.existsSync(path.join(f.repo, "docs/factory/factory.config.schema.json")));

  const config = JSON.parse(fs.readFileSync(path.join(f.repo, "factory.config.json"), "utf8"));
  assert.equal(config.baseBranch, "trunk");
  assert.deepEqual(config.protectedBranches, ["trunk"]);
  assert.deepEqual(config.checks.test, ["npm test"]);
  assert.deepEqual(config.checks.lint, ["npm run lint"]);
  assert.deepEqual(config.checks.typecheck, []);
  assert.match(config.guard.forbiddenCommands.find((r) => r.pattern.includes("push\\s+\\S+")).pattern, /\(trunk\)/);

  const m = manifest(f.repo);
  assert.equal(m.package, "too-big4-the-loop");
  for (const rel of [...ALL_SKILL_FILES, ".claude/hooks/guard.cjs"]) {
    assert.equal(m.files[rel], sha(path.join(f.repo, rel)), rel);
  }
  assert.equal(m.files["factory.config.json"], undefined, "the config is the user's, not tracked");
});

test("--dry-run prints every file it would write and writes nothing", () => {
  const f = fixture();
  const before = tree(f.repo);
  const r = cli(f, "init", "--dry-run");
  assert.equal(r.code, 0, r.err);
  assert.deepEqual(tree(f.repo), before);
  for (const rel of [
    ...ALL_SKILL_FILES,
    ".claude/hooks/guard.cjs",
    ".claude/settings.json",
    "factory.config.json",
    ".claude/.factory-manifest.json",
    ...TEMPLATES.map((t) => `docs/factory/${t}`),
  ]) {
    assert.ok(r.out.includes(`[dry-run] would `) && r.out.includes(rel), `dry-run output lists ${rel}`);
  }
  assert.equal(tree(f.home).length, 0);
});

test("existing files that differ are never overwritten without --force", () => {
  const f = fixture();
  const mine = path.join(f.repo, ".claude/skills/build-pr/SKILL.md");
  fs.mkdirSync(path.dirname(mine), { recursive: true });
  fs.writeFileSync(mine, "my own build-pr\n");
  fs.writeFileSync(path.join(f.repo, "factory.config.json"), '{"mine":true}\n');
  fs.writeFileSync(path.join(f.repo, "unrelated.txt"), "keep me\n");

  const r = cli(f, "init", "--yes");
  assert.equal(r.code, 0, r.err);
  assert.equal(fs.readFileSync(mine, "utf8"), "my own build-pr\n");
  assert.equal(fs.readFileSync(path.join(f.repo, "factory.config.json"), "utf8"), '{"mine":true}\n');
  assert.match(r.out, /skip +\S*\.claude\/skills\/build-pr\/SKILL\.md/);
  assert.match(r.err, /skipped/);
  assert.equal(manifest(f.repo).files[".claude/skills/build-pr/SKILL.md"], undefined, "a skipped file is not the package's");

  const forced = cli(f, "init", "--yes", "--force");
  assert.equal(forced.code, 0, forced.err);
  assert.equal(sha(mine), sha(path.join(PKG_ROOT, "skills/build-pr/SKILL.md")));
  assert.equal(fs.readFileSync(path.join(f.repo, "unrelated.txt"), "utf8"), "keep me\n", "nothing is deleted");
});

test("settings.json is merged: existing keys and hooks kept, guard added once", () => {
  const f = fixture();
  const settingsPath = path.join(f.repo, ".claude/settings.json");
  fs.mkdirSync(path.dirname(settingsPath), { recursive: true });
  const existing = {
    permissions: { allow: ["Bash(git status)"] },
    hooks: {
      PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "node mine.cjs" }] }],
      Stop: [{ hooks: [{ type: "command", command: "echo done" }] }],
    },
  };
  fs.writeFileSync(settingsPath, JSON.stringify(existing, null, 2));

  assert.equal(cli(f, "init", "--yes").code, 0);
  const merged = JSON.parse(fs.readFileSync(settingsPath, "utf8"));
  assert.deepEqual(merged.permissions, existing.permissions);
  assert.deepEqual(merged.hooks.Stop, existing.hooks.Stop);
  assert.equal(merged.hooks.PreToolUse[0].hooks[0].command, "node mine.cjs");
  const guards = merged.hooks.PreToolUse.filter((g) => g.hooks.some((h) => h.command.includes(".claude/hooks/guard.cjs")));
  assert.equal(guards.length, 1);

  const again = cli(f, "init", "--yes");
  assert.equal(again.code, 0);
  assert.match(again.out, /unchanged +\.claude\/settings\.json/);
  assert.deepEqual(JSON.parse(fs.readFileSync(settingsPath, "utf8")), merged, "a second init adds nothing");
});

test("an invalid settings.json is left alone and init stops", () => {
  const f = fixture();
  const settingsPath = path.join(f.repo, ".claude/settings.json");
  fs.mkdirSync(path.dirname(settingsPath), { recursive: true });
  fs.writeFileSync(settingsPath, "{ not json");
  const r = cli(f, "init", "--yes");
  assert.equal(r.code, 1);
  assert.match(r.err, /not valid JSON/);
  assert.equal(fs.readFileSync(settingsPath, "utf8"), "{ not json");
  assert.equal(fs.existsSync(path.join(f.repo, ".claude/skills")), false, "nothing written when a step fails up front");
});

test("update refreshes unedited files, skips edited ones unless --force, never restores deleted ones", () => {
  const f = fixture();
  assert.equal(cli(f, "init", "--yes").code, 0);
  const mPath = path.join(f.repo, ".claude/.factory-manifest.json");

  // An older version the package installed: content and manifest hash agree.
  const stale = path.join(f.repo, ".claude/skills/fix-ci/SKILL.md");
  fs.writeFileSync(stale, "fix-ci from an older version\n");
  const m = manifest(f.repo);
  m.files[".claude/skills/fix-ci/SKILL.md"] = sha(stale);
  fs.writeFileSync(mPath, JSON.stringify(m));

  // A file the user edited after install.
  const edited = path.join(f.repo, ".claude/skills/build-pr/craft.md");
  fs.appendFileSync(edited, "\nMy team's extra rule.\n");
  const editedContent = fs.readFileSync(edited, "utf8");

  // A file the user deleted.
  const removed = path.join(f.repo, ".claude/skills/integrate/SKILL.md");
  fs.rmSync(removed);

  const r = cli(f, "update");
  assert.equal(r.code, 0, r.err);
  assert.equal(sha(stale), sha(path.join(PKG_ROOT, "skills/fix-ci/SKILL.md")), "unedited file updated");
  assert.equal(fs.readFileSync(edited, "utf8"), editedContent, "edited file kept");
  assert.match(r.out, /skip +\S*craft\.md +\(edited locally; --force to replace\)/);
  assert.match(r.err, /skipped/);
  assert.equal(fs.existsSync(removed), false, "deleted file not restored");
  assert.match(r.out, /missing +\.claude\/skills\/integrate\/SKILL\.md/);
  assert.equal(manifest(f.repo).files[".claude/skills/fix-ci/SKILL.md"], sha(stale));

  const dry = cli(f, "update", "--force", "--dry-run");
  assert.match(dry.out, /would overwrite \S*craft\.md/);
  assert.equal(fs.readFileSync(edited, "utf8"), editedContent, "dry-run writes nothing");

  const forced = cli(f, "update", "--force");
  assert.equal(forced.code, 0, forced.err);
  assert.equal(sha(edited), sha(path.join(PKG_ROOT, "skills/build-pr/craft.md")));
});

test("init --global installs skills into HOME only: no hook, no settings, no config", () => {
  const f = fixture();
  const before = tree(f.repo);
  const r = cli(f, "init", "--global", "--yes");
  assert.equal(r.code, 0, r.err);
  for (const rel of ALL_SKILL_FILES) assert.ok(fs.existsSync(path.join(f.home, rel)), rel);
  assert.equal(fs.existsSync(path.join(f.home, ".claude/hooks")), false);
  assert.equal(fs.existsSync(path.join(f.home, ".claude/settings.json")), false);
  assert.equal(fs.existsSync(path.join(f.home, "factory.config.json")), false);
  assert.ok(fs.existsSync(path.join(f.home, ".claude/.factory-manifest.json")));
  assert.deepEqual(tree(f.repo), before, "the project is untouched");
  assert.match(r.out, /Cloud sessions only load skills committed to a repo/);
});

test("add installs only the named skills; an unknown name is refused", () => {
  const f = fixture();
  const r = cli(f, "add", "sibling-paths", "prove-tests-fail");
  assert.equal(r.code, 0, r.err);
  assert.deepEqual(tree(path.join(f.repo, ".claude/skills")).map((p) => p.split("/")[0]).filter((v, i, a) => a.indexOf(v) === i), [
    "prove-tests-fail",
    "sibling-paths",
  ]);
  assert.equal(fs.existsSync(path.join(f.repo, "factory.config.json")), false);

  const bad = cli(f, "add", "nope");
  assert.equal(bad.code, 2);
  assert.match(bad.err, /Unknown skill/);
});

test("add also installs the skills a named skill reads from", () => {
  const f = fixture();
  const r = cli(f, "add", "review-intent");
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /Also adding write-intent/);
  assert.ok(fs.existsSync(path.join(f.repo, ".claude/skills/review-intent/SKILL.md")));
  assert.ok(fs.existsSync(path.join(f.repo, ".claude/skills/write-intent/references/checklist.md")));
});

test("list shows every skill by layer and where it is installed", () => {
  const f = fixture();
  cli(f, "add", "grilling");
  const r = cli(f, "list");
  assert.equal(r.code, 0, r.err);
  for (const s of SKILLS) assert.ok(r.out.includes(s), s);
  assert.match(r.out, /Specification and planning/);
  assert.match(r.out, /grilling +.*\[project\]/);
});

test("unknown commands and options exit 2 with usage", () => {
  const f = fixture();
  assert.equal(cli(f, "frobnicate").code, 2);
  assert.equal(cli(f, "init", "--nope").code, 2);
  assert.match(cli(f).out, /Usage:/);
});

test("the interactive prompt fills the config from the answers", async () => {
  const f = fixture();
  const input = new PassThrough();
  const output = new PassThrough();
  const answers = ask(detectDefaults(f.repo), { input, output });
  // base, protected, integration, tracker, team, prefix, typecheck, lint, test
  input.write("develop\ndevelop, main\nintegration/q1\ngithub\n\n-\nnpm run check\n\n-\n");
  const a = await answers;
  const template = JSON.parse(fs.readFileSync(path.join(PKG_ROOT, "templates/factory.config.json"), "utf8"));
  const c = JSON.parse(buildConfig(template, a));
  assert.equal(c.baseBranch, "develop");
  assert.deepEqual(c.protectedBranches, ["develop", "main"]);
  assert.equal(c.integrationBranch, "integration/q1");
  assert.equal(c.tracker.kind, "github");
  assert.equal(c.tracker.issuePrefix, null);
  assert.equal(c.documents, "repo");
  assert.deepEqual(c.checks.typecheck, ["npm run check"]);
  assert.deepEqual(c.checks.lint, ["npm run lint"]);
  assert.deepEqual(c.checks.test, []);
  const push = new RegExp(c.guard.forbiddenCommands.find((r) => r.pattern.includes("push\\s+\\S+")).pattern);
  assert.ok(push.test("git push origin main") && push.test("git push origin HEAD:develop"));
  assert.ok(!push.test("git push origin feature/x"));
});

test("the installed guard denies what the generated config forbids", () => {
  const f = fixture();
  assert.equal(cli(f, "init", "--yes").code, 0);
  const run = (command) =>
    spawnSync(process.execPath, [path.join(f.repo, ".claude/hooks/guard.cjs")], {
      input: JSON.stringify({ tool_name: "Bash", tool_input: { command }, cwd: f.repo }),
      env: { ...process.env, CLAUDE_PROJECT_DIR: f.repo },
      encoding: "utf8",
    }).stdout;
  assert.match(run("git push origin trunk"), /"deny"/);
  assert.match(run("git push --force origin feature/x"), /"deny"/);
  assert.equal(run("git push origin feature/x"), "");
});

test("write-intent ships the same intent template that init installs", () => {
  assert.equal(
    sha(path.join(PKG_ROOT, "skills/write-intent/references/intent-template.md")),
    sha(path.join(PKG_ROOT, "templates/intent.md")),
    "copy templates/intent.md to skills/write-intent/references/intent-template.md",
  );
});
