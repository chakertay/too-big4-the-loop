#!/usr/bin/env node
// Run a branch's new and changed tests against the production code it started from.
//
//   node red-on-base.mjs <baseRef> <workspaceDir>
//   node red-on-base.mjs origin/main .
//
// The base is the merge-base of <baseRef> and HEAD, not <baseRef> itself: against
// a base branch that moved on, the diff would also pick up the base branch's own
// newer changes, roll the branch's files forward to them, and count tests the
// base branch changed as the branch's. Warns when the branch is behind <baseRef>.
//
// Keeps the branch's test files, rolls every other changed file in the workspace
// back to the merge-base (files the branch added are moved aside), runs the tests,
// then puts every file back exactly as it was in the working tree. Uncommitted
// edits are snapshotted first and restored, so it is safe on a dirty tree.
//
// Sorts each test case:
//   red        fails on an assertion against the base code (the test guards the change)
//   error-only fails with a TypeError/ReferenceError/missing function or module (the
//              test may only exercise a helper the branch adds; finish by hand)
//   green      passes on the base code (fine for a refactor; for a fix, finish by hand)

import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const [baseRef, wsArg] = process.argv.slice(2);
if (!baseRef || !wsArg) {
  console.error("usage: node red-on-base.mjs <baseRef> <workspaceDir>");
  process.exit(2);
}

const git = (...args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 64 << 20 });
const root = git("rev-parse", "--show-toplevel").trim();
const ws = path.relative(root, path.resolve(wsArg)).split(path.sep).join("/");
const IS_TEST = /\.test\.(ts|tsx|js|mjs|cjs)$/;

const base = git("merge-base", baseRef, "HEAD").trim();
const behind = Number(git("rev-list", "--count", `HEAD..${baseRef}`).trim());
if (behind > 0) {
  console.log(`Branch is ${behind} commit(s) behind ${baseRef}; comparing against the merge-base ${base.slice(0, 9)}.`);
  console.log(`Merge ${baseRef} first if those commits touch the files under test.\n`);
}

const changed = new Map(); // repo path -> "A" | "M" | "D"
for (const line of git("diff", "--name-status", "--no-renames", base, "--", ws).split("\n")) {
  if (!line.trim()) continue;
  const [status, file] = line.split("\t");
  changed.set(file, status[0]);
}
for (const file of git("ls-files", "--others", "--exclude-standard", "--", ws).split("\n")) {
  if (file.trim()) changed.set(file.trim(), "A");
}

const tests = [...changed].filter(([f, s]) => s !== "D" && IS_TEST.test(f)).map(([f]) => f);
const sources = [...changed].filter(([f]) => !IS_TEST.test(f));
if (tests.length === 0) {
  console.log(`No new or changed test files under ${ws} since the merge-base with ${baseRef}.`);
  process.exit(0);
}

// Snapshot every source file we are about to touch.
const snap = fs.mkdtempSync(path.join(os.tmpdir(), "red-on-base-"));
const saved = [];
for (const [file, status] of sources) {
  const abs = path.join(root, file);
  const exists = fs.existsSync(abs);
  const backup = path.join(snap, String(saved.length));
  if (exists) fs.copyFileSync(abs, backup);
  saved.push({ file, abs, exists, backup, status });
}

let restored = false;
function restore() {
  if (restored) return;
  restored = true;
  for (const s of saved) {
    if (s.exists) {
      fs.mkdirSync(path.dirname(s.abs), { recursive: true });
      fs.copyFileSync(s.backup, s.abs);
    } else if (fs.existsSync(s.abs)) {
      fs.rmSync(s.abs);
    }
  }
  fs.rmSync(snap, { recursive: true, force: true });
}
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => { restore(); process.exit(130); });

let report;
try {
  for (const s of saved) {
    if (s.status === "A") {
      if (fs.existsSync(s.abs)) fs.rmSync(s.abs);
    } else {
      fs.mkdirSync(path.dirname(s.abs), { recursive: true });
      fs.writeFileSync(s.abs, execFileSync("git", ["show", `${base}:${s.file}`], { maxBuffer: 64 << 20 }));
    }
  }
  const out = path.join(snap, "result.json");
  const rel = tests.map((t) => path.relative(ws, t).split(path.sep).join("/"));
  spawnSync("npx", ["vitest", "run", ...rel, "--reporter=json", `--outputFile=${out}`], {
    cwd: path.join(root, ws),
    stdio: ["ignore", "ignore", "inherit"],
    shell: process.platform === "win32",
  });
  report = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, "utf8")) : null;
} finally {
  restore();
}

if (!report) {
  console.error("vitest produced no report; every test is unsettled. Finish by hand (skill step 3).");
  process.exit(1);
}

const ERRORISH = /(TypeError|ReferenceError|SyntaxError|is not a function|Cannot find module|Failed to (load|resolve)|Could not find (public|internal)? ?function|is not defined|Cannot read properties of undefined)/;
const rows = [];
for (const file of report.testResults ?? []) {
  const name = path.relative(path.join(root, ws), file.name).split(path.sep).join("/");
  if ((file.assertionResults ?? []).length === 0) {
    rows.push({ file: name, test: "(whole file)", result: "error-only", why: (file.message || "file failed to load").split("\n")[0] });
    continue;
  }
  for (const t of file.assertionResults) {
    let result = "green";
    let why = "";
    if (t.status === "failed") {
      const msg = (t.failureMessages ?? []).join("\n");
      result = ERRORISH.test(msg) && !/AssertionError|expected/i.test(msg.split("\n")[0]) ? "error-only" : "red";
      why = msg.split("\n")[0].slice(0, 160);
    } else if (t.status !== "passed") {
      result = t.status;
    }
    rows.push({ file: name, test: t.fullName ?? t.title, result, why });
  }
}

console.log(`red-on-base: ${tests.length} test file(s) under ${ws} run against the production code at ${base.slice(0, 9)} (merge-base with ${baseRef})`);
console.log(`(${saved.length} source file(s) rolled back, then restored)\n`);
console.log("| Result | Test | File | First failure line |");
console.log("| -- | -- | -- | -- |");
for (const r of rows) console.log(`| ${r.result} | ${r.test} | ${r.file} | ${r.why.replace(/\|/g, "\\|")} |`);
const count = (k) => rows.filter((r) => r.result === k).length;
console.log(`\nred ${count("red")}, error-only ${count("error-only")}, green ${count("green")}`);
console.log("error-only and green tests that should guard the change: finish by hand (skill step 3).");
