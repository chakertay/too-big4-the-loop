#!/usr/bin/env node
// too-big4-the-loop: install the skills, the guard hook and the templates into a project.
// Built-ins only. Never deletes a file; never replaces an existing one without --force.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LAYERS, REQUIRES, SKILLS, TEMPLATES } from "../src/catalog.mjs";
import { ask, buildConfig, detectDefaults } from "../src/config.mjs";
import { apply, listFiles, manifestOp, planWrite, readManifest, sha256 } from "../src/files.mjs";
import { mergeSettings } from "../src/settings.mjs";

const PKG_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PKG = JSON.parse(fs.readFileSync(path.join(PKG_ROOT, "package.json"), "utf8"));
const read = (rel) => fs.readFileSync(path.join(PKG_ROOT, rel));

const HELP = `${PKG.name} ${PKG.version}

Usage:
  npx ${PKG.name} init [--global] [--yes] [--dry-run] [--force]
  npx ${PKG.name} add <skill...> [--global] [--dry-run] [--force]
  npx ${PKG.name} list
  npx ${PKG.name} update [--global] [--dry-run] [--force]

init           Project scope: skills to ./.claude/skills/, the guard hook to
               ./.claude/hooks/ (registered in ./.claude/settings.json), templates
               to ./docs/factory/, and ./factory.config.json from a few questions.
init --global  Skills only, to ~/.claude/skills/. No hook, no config.
add            Install the named skills only.
list           Show the skills by layer, and where each is installed.
update         Refresh files this package installed. Files you edited are skipped
               unless --force.

--yes      Accept the detected defaults instead of asking.
--dry-run  Print every file that would be written; write nothing.
--force    Replace existing files that differ.`;

function parse(argv) {
  const flags = { global: false, yes: false, dryRun: false, force: false, help: false, version: false };
  const rest = [];
  for (const a of argv) {
    if (a === "--global" || a === "-g") flags.global = true;
    else if (a === "--yes" || a === "-y") flags.yes = true;
    else if (a === "--dry-run") flags.dryRun = true;
    else if (a === "--force" || a === "-f") flags.force = true;
    else if (a === "--help" || a === "-h") flags.help = true;
    else if (a === "--version" || a === "-v") flags.version = true;
    else if (a.startsWith("-")) throw new UsageError(`Unknown option: ${a}`);
    else rest.push(a);
  }
  return { command: rest[0], args: rest.slice(1), flags };
}

class UsageError extends Error {}

const scopeRoot = (flags) => (flags.global ? os.homedir() : process.cwd());

// The package file a manifest entry came from.
function sourceOf(rel) {
  if (rel.startsWith(".claude/skills/")) return `skills/${rel.slice(".claude/skills/".length)}`;
  if (rel === ".claude/hooks/guard.cjs") return "hooks/guard.cjs";
  if (rel === "docs/factory/factory.config.schema.json") return "factory.config.schema.json";
  if (rel.startsWith("docs/factory/")) return `templates/${rel.slice("docs/factory/".length)}`;
  return null;
}

function skillOps(root, skills, flags) {
  const ops = [];
  for (const skill of skills) {
    for (const f of listFiles(path.join(PKG_ROOT, "skills", skill))) {
      ops.push(planWrite(root, `.claude/skills/${skill}/${f}`, read(`skills/${skill}/${f}`), flags));
    }
  }
  return ops;
}

const LABEL = {
  create: "create   ",
  overwrite: "overwrite",
  update: "update   ",
  merge: "merge    ",
  unchanged: "unchanged",
  skip: "skip     ",
};

// Print and (unless dry-run) write the planned operations, then record what
// the package now owns in the manifest.
function run(root, ops, flags, manifest) {
  const prefix = flags.dryRun ? "[dry-run] would " : "";
  let skipped = 0;
  for (const op of ops) {
    const note =
      op.status === "skip"
        ? op.edited
          ? "  (edited locally; --force to replace)"
          : "  (exists and differs; --force to replace)"
        : op.note ?? "";
    if (op.status === "skip") skipped++;
    console.log(`${prefix}${LABEL[op.status]} ${path.join(root === os.homedir() ? "~" : ".", op.rel)}${note}`);
    if (flags.dryRun) continue;
    apply(op);
    if (op.track && ["create", "overwrite", "update", "unchanged"].includes(op.status)) {
      manifest.files[op.rel] = sha256(op.buf);
    }
  }
  if (!flags.dryRun) {
    const m = manifestOp(root, manifest, PKG);
    fs.mkdirSync(path.dirname(m.abs), { recursive: true });
    fs.writeFileSync(m.abs, m.buf);
  } else {
    console.log(`${prefix}write     ${path.join(root === os.homedir() ? "~" : ".", ".claude/.factory-manifest.json")}`);
  }
  if (skipped) console.warn(`\n${skipped} file(s) skipped. Nothing was replaced or deleted.`);
}

async function init(flags) {
  const root = scopeRoot(flags);
  const manifest = readManifest(root);
  const ops = skillOps(root, SKILLS, flags);

  if (!flags.global) {
    ops.push(planWrite(root, ".claude/hooks/guard.cjs", read("hooks/guard.cjs"), flags));
    for (const t of TEMPLATES) ops.push(planWrite(root, `docs/factory/${t}`, read(`templates/${t}`), flags));
    ops.push(planWrite(root, "docs/factory/factory.config.schema.json", read("factory.config.schema.json"), flags));

    const settingsPath = path.join(root, ".claude/settings.json");
    const existing = fs.existsSync(settingsPath) ? fs.readFileSync(settingsPath, "utf8") : null;
    const merged = mergeSettings(existing);
    const op = planWrite(root, ".claude/settings.json", merged.text ?? "", { force: true, track: false });
    op.status = existing === null ? "create" : merged.changed ? "merge" : "unchanged";
    if (op.status === "merge") op.note = "  (guard hook added; nothing else changed)";
    ops.push(op);

    const defaults = detectDefaults(root);
    const interactive = !flags.yes && !flags.dryRun && process.stdin.isTTY;
    if (!flags.yes && !flags.dryRun && !process.stdin.isTTY) {
      console.log("No terminal to ask questions in: using the detected defaults (as with --yes).");
    }
    const configExists = fs.existsSync(path.join(root, "factory.config.json"));
    const answers = interactive && (!configExists || flags.force) ? await ask(defaults) : defaults;
    const template = JSON.parse(read("templates/factory.config.json"));
    ops.push(planWrite(root, "factory.config.json", buildConfig(template, answers), { force: flags.force, track: false }));
  }

  run(root, ops, flags, manifest);
  if (!flags.dryRun) {
    console.log(
      flags.global
        ? "\nSkills installed to ~/.claude/skills/. Cloud sessions only load skills committed to a repo: use `init` in the project for those."
        : "\nNext: fill in docs/factory/verification-playbook.md and docs/factory/issue-tracker.md, check factory.config.json, then commit .claude/, docs/factory/ and factory.config.json.",
    );
  }
}

function add(args, flags) {
  if (args.length === 0) throw new UsageError("Name at least one skill. `list` shows them.");
  const unknown = args.filter((s) => !SKILLS.includes(s));
  if (unknown.length) throw new UsageError(`Unknown skill(s): ${unknown.join(", ")}. \`list\` shows them.`);
  const skills = [...new Set(args.flatMap((s) => [s, ...(REQUIRES[s] ?? [])]))];
  const extra = skills.filter((s) => !args.includes(s));
  if (extra.length) console.log(`Also adding ${extra.join(", ")}, which ${args.length > 1 ? "they need" : "it needs"}.`);
  const root = scopeRoot(flags);
  run(root, skillOps(root, skills, flags), flags, readManifest(root));
}

function list() {
  const project = readManifest(process.cwd()).files ?? {};
  const global = readManifest(os.homedir()).files ?? {};
  const has = (files, skill) => Object.keys(files).some((f) => f.startsWith(`.claude/skills/${skill}/`));
  for (const layer of LAYERS) {
    console.log(`\n${layer.name}`);
    for (const [skill, what] of Object.entries(layer.skills)) {
      const where = [has(project, skill) && "project", has(global, skill) && "global"].filter(Boolean).join(", ");
      console.log(`  ${skill.padEnd(18)} ${what}${where ? `  [${where}]` : ""}`);
    }
  }
  console.log("\nGuardrails\n  guard hook         PreToolUse hook enforcing guard rules from factory.config.json (init only)");
}

function update(flags) {
  const root = scopeRoot(flags);
  const manifest = readManifest(root);
  const entries = Object.entries(manifest.files ?? {});
  if (entries.length === 0) {
    console.log(`Nothing installed by ${PKG.name} here. Run init or add first.`);
    return;
  }
  const ops = [];
  for (const [rel, installedHash] of entries) {
    const src = sourceOf(rel);
    if (!src || !fs.existsSync(path.join(PKG_ROOT, src))) {
      console.log(`keep      ${rel}  (no longer in the package; left as it is)`);
      continue;
    }
    const abs = path.join(root, rel);
    const buf = read(src);
    if (!fs.existsSync(abs)) {
      console.log(`missing   ${rel}  (removed locally; not restored, use add to bring it back)`);
      continue;
    }
    const current = sha256(fs.readFileSync(abs));
    const edited = current !== installedHash;
    let status;
    if (sha256(buf) === current) status = "unchanged";
    else if (!edited) status = "update";
    else status = flags.force ? "overwrite" : "skip";
    ops.push({ root, rel, abs, buf, status, track: true, edited });
  }
  // Files added to an installed skill in this version.
  const installedSkills = new Set(
    entries.map(([rel]) => rel.match(/^\.claude\/skills\/([^/]+)\//)?.[1]).filter(Boolean),
  );
  for (const skill of installedSkills) {
    if (!SKILLS.includes(skill)) continue;
    for (const f of listFiles(path.join(PKG_ROOT, "skills", skill))) {
      const rel = `.claude/skills/${skill}/${f}`;
      if (!(rel in manifest.files)) ops.push(planWrite(root, rel, read(`skills/${skill}/${f}`), flags));
    }
  }
  run(root, ops, flags, manifest);
}

async function main() {
  const { command, args, flags } = parse(process.argv.slice(2));
  if (flags.version) return console.log(PKG.version);
  if (flags.help || !command) return console.log(HELP);
  if (command === "init") return init(flags);
  if (command === "add") return add(args, flags);
  if (command === "list") return list();
  if (command === "update") return update(flags);
  throw new UsageError(`Unknown command: ${command}\n\n${HELP}`);
}

main().catch((e) => {
  console.error(e instanceof UsageError ? e.message : `Error: ${e.message}`);
  process.exit(e instanceof UsageError ? 2 : 1);
});
