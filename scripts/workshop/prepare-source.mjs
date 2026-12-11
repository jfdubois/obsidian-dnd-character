// Ensure the repository contains the exact Foundry source revision in source-lock.json.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const lockPath = path.join(repoRoot, "scripts", "foundry-catalog", "source-lock.json");
const lock = JSON.parse(readFileSync(lockPath, "utf8"));
const defaultSourceRoot = path.join(repoRoot, ".tmp", "g3", "foundry-dnd5e");
const manifestPath = path.join(repoRoot, ".tmp", "workshop", "source", "manifest.json");
const sourceRoot = process.argv[2] ? path.resolve(process.argv[2]) : defaultSourceRoot;

function assertInsideRepository(targetPath) {
  const relativePath = path.relative(repoRoot, targetPath);
  if (relativePath.startsWith("..") || path.isAbsolute(relativePath)) {
    fail(`source checkout must be inside the repository: ${targetPath}`);
  }
}

function git(args) {
  return execFileSync("git", args, { cwd: repoRoot, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}

function fail(message) {
  console.error(`workshop-source: ${message}`);
  process.exit(1);
}

function main() {
  assertInsideRepository(sourceRoot);
  let status = "available";
  if (!existsSync(sourceRoot)) {
    mkdirSync(path.dirname(sourceRoot), { recursive: true });
    execFileSync("git", ["clone", "--no-checkout", lock.source.repository, sourceRoot], { cwd: repoRoot, stdio: "inherit" });
    execFileSync("git", ["-C", sourceRoot, "checkout", "--detach", lock.source.commit], { cwd: repoRoot, stdio: "inherit" });
    status = "cloned";
  }
  if (!existsSync(path.join(sourceRoot, ".git"))) fail(`source path is not a git checkout: ${sourceRoot}`);

  const actualSha = git(["-C", sourceRoot, "rev-parse", "HEAD"]);
  if (actualSha !== lock.source.commit) {
    fail(`pinned revision mismatch at ${sourceRoot}: expected ${lock.source.commit}, found ${actualSha}; checkout was left untouched`);
  }

  const manifest = {
    repository: lock.source.repository,
    expectedCommit: lock.source.commit,
    actualCommit: actualSha,
    checkout: path.relative(repoRoot, sourceRoot),
    status,
  };
  mkdirSync(path.dirname(manifestPath), { recursive: true });
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`workshop-source: ${status}; verified ${actualSha}; sample: .tmp/workshop/source/manifest.json`);
}

try {
  main();
} catch (error) {
  fail(error instanceof Error ? error.message : String(error));
}
