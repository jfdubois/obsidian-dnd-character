// Runs the existing pinned Foundry catalog generator and captures readable
// checkpoints around its source-to-JSON transformation.
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const sourceLockPath = path.join(repoRoot, "scripts", "foundry-catalog", "source-lock.json");
const defaultSourceRoot = path.join(repoRoot, ".tmp", "g3", "foundry-dnd5e");
const generatedRoot = path.join(repoRoot, "src", "catalog", "generated");
const outputRoot = path.join(repoRoot, ".tmp", "workshop", "latest");
const sourceSamples = [
  "classes24/paladin/paladin.yml",
  "classes24/paladin/subclass-features/oath-of-devotion/sacred-weapon.yml",
];
const artifactNames = [
  "srd-catalog.full.json",
  "srd-catalog.runtime.json",
  "srd-catalog.provenance.json",
  "srd-catalog.coverage.json",
];

function fail(message) {
  console.error(`character-workshop: ${message}`);
  process.exit(1);
}

function sourceArgument(argv) {
  const index = argv.indexOf("--source");
  if (index === -1) return defaultSourceRoot;
  if (!argv[index + 1] || argv.length !== 2) fail("usage: npm run workshop:run [-- --source <pinned-checkout>]");
  return path.resolve(argv[index + 1]);
}

function main() {
  const sourceRoot = sourceArgument(process.argv.slice(2));
  const prepare = spawnSync("node", [path.join(repoRoot, "scripts", "workshop", "prepare-source.mjs"), sourceRoot], {
    cwd: repoRoot,
    encoding: "utf8",
  });
  if (prepare.stdout) process.stdout.write(prepare.stdout);
  if (prepare.stderr) process.stderr.write(prepare.stderr);
  if (prepare.status !== 0) fail(`source preparation failed (exit ${prepare.status ?? "unknown"})`);

  const generatorArgs = [path.join(repoRoot, "scripts", "foundry-catalog", "generate.mjs"), "--source", sourceRoot];
  const result = spawnSync("node", generatorArgs, { cwd: repoRoot, encoding: "utf8" });
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.status !== 0) fail(`catalog generation failed (exit ${result.status ?? "unknown"}); see generator diagnostic above`);

  rmSync(outputRoot, { recursive: true, force: true });
  const sourceSampleRoot = path.join(outputRoot, "01-source");
  const generatedSampleRoot = path.join(outputRoot, "02-generated");
  mkdirSync(sourceSampleRoot, { recursive: true });
  mkdirSync(generatedSampleRoot, { recursive: true });

  const lock = JSON.parse(readFileSync(sourceLockPath, "utf8"));
  const sourceSha = execFileSync("git", ["-C", sourceRoot, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  cpSync(path.join(repoRoot, ".tmp", "workshop", "source", "manifest.json"), path.join(sourceSampleRoot, "manifest.json"));
  writeFileSync(path.join(sourceSampleRoot, "source-lock.json"), `${JSON.stringify(lock, null, 2)}\n`);
  for (const relativePath of sourceSamples) {
    const samplePath = path.join(sourceSampleRoot, ...relativePath.split("/"));
    mkdirSync(path.dirname(samplePath), { recursive: true });
    cpSync(path.join(sourceRoot, "packs", "_source", ...relativePath.split("/")), samplePath);
  }
  console.log(`character-workshop: source validated at ${sourceSha}; raw YAML samples: ${sourceSamples.length} (01-source)`);

  for (const name of artifactNames) cpSync(path.join(generatedRoot, name), path.join(generatedSampleRoot, name));
  const fullCatalog = JSON.parse(readFileSync(path.join(generatedSampleRoot, "srd-catalog.full.json"), "utf8"));
  const manifest = {
    source: { repository: lock.source.repository, commit: sourceSha },
    generator: "scripts/foundry-catalog/generate.mjs",
    generated: { records: fullCatalog.length, artifacts: artifactNames },
    characterJson: { status: "blocked", next: "V1.0 + V1.3 + L0" },
  };
  writeFileSync(path.join(outputRoot, "run.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`character-workshop: catalog generated; formatted JSON samples: ${artifactNames.length} (02-generated)`);
  console.log(`character-workshop: inspect samples under .tmp/workshop/latest/`);
}

try {
  main();
} catch (error) {
  fail(error instanceof Error ? error.message : String(error));
}
