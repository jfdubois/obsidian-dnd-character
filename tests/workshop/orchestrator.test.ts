import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { load } from "js-yaml";
import { describe, expect, it } from "vitest";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const outputRoot = path.join(repoRoot, ".tmp", "workshop", "latest");

describe("character data workshop orchestrator", () => {
  it("runs the pinned source-to-catalog flow and leaves inspectable stage samples", () => {
    const output = execFileSync("node", ["scripts/workshop/run.mjs"], {
      cwd: repoRoot,
      encoding: "utf8",
    });

    expect(output).toContain("source validated");
    expect(output).toContain("catalog generated");

    const sourceSampleRoot = path.join(outputRoot, "01-source");
    const sourceLock = JSON.parse(readFileSync(path.join(sourceSampleRoot, "source-lock.json"), "utf8"));
    const sourceManifest = JSON.parse(readFileSync(path.join(sourceSampleRoot, "manifest.json"), "utf8"));
    expect(sourceLock.source.commit).toBeTruthy();
    expect(sourceManifest.actualCommit).toBe(sourceLock.source.commit);
    expect(existsSync(path.join(sourceSampleRoot, "classes24/paladin/paladin.yml"))).toBe(true);
    expect(
      existsSync(path.join(sourceSampleRoot, "classes24/paladin/subclass-features/oath-of-devotion/sacred-weapon.yml")),
    ).toBe(true);

    const generatedRoot = path.join(outputRoot, "02-generated");
    const fullJson = readFileSync(path.join(generatedRoot, "srd-catalog.full.json"), "utf8");
    const exportedEntries = JSON.parse(fullJson);
    expect(fullJson).toBe(`${JSON.stringify(exportedEntries, null, 2)}\n`);
    expect(exportedEntries.map((entry: { sourcePath: string }) => entry.sourcePath)).toEqual([
      "classes24/paladin",
      "classes24/paladin/subclass-features/oath-of-devotion/sacred-weapon",
    ]);
    const rawRecords = [
      "classes24/paladin/paladin.yml",
      "classes24/paladin/subclass-features/oath-of-devotion/sacred-weapon.yml",
    ].map((sourcePath) => load(readFileSync(path.join(sourceSampleRoot, sourcePath), "utf8")));
    expect(exportedEntries.map((entry: { record: unknown }) => entry.record)).toEqual(rawRecords);

    const manifest = JSON.parse(readFileSync(path.join(outputRoot, "run.json"), "utf8"));
    expect(manifest.source.commit).toBe(sourceLock.source.commit);
    expect(manifest.generated.records).toBe(exportedEntries.length);
    expect(manifest.characterJson).toEqual({ status: "blocked", next: "V1.0 + V1.3 + L0" });
  });
});
