// Planning and writing files. Nothing here deletes anything, and an existing
// file is replaced only when the caller passes force.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export const sha256 = (buf) => crypto.createHash("sha256").update(buf).digest("hex");

export function listFiles(dir, base = dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFiles(abs, base));
    else if (entry.isFile()) out.push(path.relative(base, abs).split(path.sep).join("/"));
  }
  return out;
}

// One planned write. `status` is decided against what is on disk now:
//   create     the file does not exist
//   unchanged  it exists with the same content
//   overwrite  it exists, differs, and force was given
//   skip       it exists, differs, and force was not given
export function planWrite(root, rel, content, { force = false, track = true } = {}) {
  const abs = path.join(root, rel);
  const buf = Buffer.isBuffer(content) ? content : Buffer.from(content);
  let status = "create";
  if (fs.existsSync(abs)) {
    const current = fs.readFileSync(abs);
    if (current.equals(buf)) status = "unchanged";
    else status = force ? "overwrite" : "skip";
  }
  return { root, rel, abs, buf, status, track };
}

export function apply(op) {
  if (!["create", "overwrite", "update", "merge"].includes(op.status)) return;
  fs.mkdirSync(path.dirname(op.abs), { recursive: true });
  fs.writeFileSync(op.abs, op.buf);
}

const MANIFEST = ".claude/.factory-manifest.json";

export function readManifest(root) {
  try {
    return JSON.parse(fs.readFileSync(path.join(root, MANIFEST), "utf8"));
  } catch {
    return { files: {} };
  }
}

export function manifestOp(root, manifest, pkg) {
  const next = { package: pkg.name, version: pkg.version, files: manifest.files ?? {} };
  return planWrite(root, MANIFEST, JSON.stringify(next, null, 2) + "\n", { force: true, track: false });
}

export const MANIFEST_PATH = MANIFEST;
