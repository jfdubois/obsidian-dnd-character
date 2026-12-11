import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { load } from "js-yaml";
import { beforeAll, describe, expect, it } from "vitest";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const sourceRoot = path.join(repoRoot, ".tmp", "g3", "foundry-dnd5e");
const sourceRecordsRoot = path.join(sourceRoot, "packs", "_source");
const lockPath = path.join(repoRoot, "scripts", "foundry-catalog", "source-lock.json");
const generatorPath = path.join(repoRoot, "scripts", "foundry-catalog", "generate.mjs");
const progressionReportPath = path.join(repoRoot, "scripts", "character-workshop", "render-paladin-l1-l2.mjs");
const generatedRoot = path.join(repoRoot, "src", "catalog", "generated");

interface SourceLock {
  source: { commit: string };
  premiumExclusions: { path: string }[];
}

interface FoundryAdvancement {
  type: string;
  level?: number;
  configuration?: { items?: { uuid: string }[]; identifier?: string; scale?: Record<string, { value: number }> };
}

interface FoundryRecord {
  _id?: string;
  name?: string;
  type?: string;
  system?: {
    source?: { rules?: string };
    advancement?: FoundryAdvancement[];
    description?: { value?: string };
  };
}

interface CatalogEntry {
  sourcePath: string;
  pack: string;
  record: FoundryRecord;
}

interface Provenance {
  foundrySha: string;
  packs: Record<string, { records: number; inRuntime: boolean }>;
  exclusions: { sourcePath: string; reason: string }[];
}

function listYamlFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) return listYamlFiles(entryPath);
    return entry.isFile() && entry.name.endsWith(".yml") ? [entryPath] : [];
  });
}

function toSourcePath(relativeYamlPath: string): string {
  const parts = relativeYamlPath.replace(/\.yml$/, "").split(path.sep);
  if (parts.length >= 2 && parts.at(-1) === parts.at(-2)) parts.pop();
  return parts.join("/");
}

function readJson<T>(fileName: string): T {
  return JSON.parse(readFileSync(path.join(generatedRoot, fileName), "utf8")) as T;
}

describe("source-to-catalog workshop", () => {
  let sourceLock: SourceLock;
  let entries: CatalogEntry[];
  let provenance: Provenance;
  let sourceByPath: Map<string, string>;
  let sourceByUuid: Map<string, { sourcePath: string; record: FoundryRecord }>;

  beforeAll(() => {
    execFileSync("node", [generatorPath], { cwd: repoRoot, stdio: "pipe" });

    sourceLock = JSON.parse(readFileSync(lockPath, "utf8")) as SourceLock;
    const actualSha = execFileSync("git", ["-C", sourceRoot, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
    expect(actualSha, "Foundry checkout must match scripts/foundry-catalog/source-lock.json").toBe(
      sourceLock.source.commit,
    );

    entries = readJson<CatalogEntry[]>("srd-catalog.full.json");
    provenance = readJson<Provenance>("srd-catalog.provenance.json");
    sourceByPath = new Map(
      listYamlFiles(sourceRecordsRoot).map((filePath) => [
        toSourcePath(path.relative(sourceRecordsRoot, filePath)),
        filePath,
      ]),
    );

    sourceByUuid = new Map();
    for (const pack of ["classes24", "feats24", "spells24", "equipment24"]) {
      for (const filePath of listYamlFiles(path.join(sourceRecordsRoot, pack))) {
        const sourcePath = toSourcePath(path.relative(sourceRecordsRoot, filePath));
        const isPremium = sourceLock.premiumExclusions.some(
          (excluded) => toSourcePath(excluded.path.replace(/^packs\/_source\//, "")) === sourcePath,
        );
        if (isPremium) continue;
        const record = load(readFileSync(filePath, "utf8")) as FoundryRecord | undefined;
        if (record?._id) sourceByUuid.set(`Compendium.dnd5e.${pack}.Item.${record._id}`, { sourcePath, record });
      }
    }
  });

  it("records the exact pinned source revision in generated provenance", () => {
    expect(provenance.foundrySha).toBe(sourceLock.source.commit);
  });

  it("preserves every generated source record exactly and reports the failing source path", () => {
    expect(entries.length, "the catalog generator produced no source records").toBeGreaterThan(0);
    expect(entries.map((entry) => entry.sourcePath)).toEqual(
      [...entries.map((entry) => entry.sourcePath)].sort((left, right) => left.localeCompare(right)),
    );
    expect(new Set(entries.map((entry) => entry.sourcePath)).size, "generated source paths must be unique").toBe(
      entries.length,
    );
    expect(entries.map((entry) => entry.sourcePath), "current S3 source fixture set changed").toEqual([
      "classes24/paladin",
      "classes24/paladin/subclass-features/oath-of-devotion/sacred-weapon",
    ]);

    for (const entry of entries) {
      const sourceFile = sourceByPath.get(entry.sourcePath);
      expect(sourceFile, `generated record has no pinned YAML source: ${entry.sourcePath}`).toBeDefined();
      expect(entry.pack, `wrong pack for source ${entry.sourcePath}`).toBe(entry.sourcePath.split("/")[0]);

      const sourceRecord = load(readFileSync(sourceFile!, "utf8"));
      expect(entry.record, `generated record differs from pinned YAML: ${entry.sourcePath}`).toEqual(sourceRecord);
    }
  });

  it("keeps premium exclusions out of generated records", () => {
    const excludedSourcePaths = sourceLock.premiumExclusions.map((entry) => {
      const relativeYamlPath = entry.path.replace(/^packs\/_source\//, "");
      return toSourcePath(relativeYamlPath);
    });
    const generatedPaths = new Set(entries.map((entry) => entry.sourcePath));

    for (const sourcePath of excludedSourcePaths) {
      expect(generatedPaths.has(sourcePath), `premium source record was generated: ${sourcePath}`).toBe(false);
      expect(provenance.exclusions.some((entry) => entry.sourcePath === sourcePath),
        `premium exclusion is missing from provenance: ${sourcePath}`).toBe(true);
    }
  });

  it("populates the runtime catalog from exactly the generated runtime packs", () => {
    const runtime = readJson<CatalogEntry[]>("srd-catalog.runtime.json");
    const expectedRuntime = entries.filter((entry) => provenance.packs[entry.pack]?.inRuntime === true);
    expect(runtime).toEqual(expectedRuntime);
  });

  it("resolves the Paladin's level 1 and 2 grants to readable source records", () => {
    const paladin = entries.find((entry) => entry.sourcePath === "classes24/paladin");
    expect(paladin, "Paladin class source record is missing from generated catalog").toBeDefined();
    expect(paladin!.record.system?.source?.rules).toBe("2024");

    const advancements = paladin!.record.system?.advancement ?? [];
    const grantsAt = (level: number) =>
      advancements
        .filter((advancement) => advancement.type === "ItemGrant" && advancement.level === level)
        .flatMap((advancement) => advancement.configuration?.items ?? []);
    const level1Refs = grantsAt(1).map((item) => item.uuid);
    const level2Refs = grantsAt(2).map((item) => item.uuid);
    expect(level1Refs.map((uuid) => uuid.split(".").at(-1))).toEqual([
      "phbpdnLayOnHands",
      "phbpdnSpellcasti",
      "phbpdnWeaponMast",
    ]);
    expect(level2Refs.map((uuid) => uuid.split(".").at(-1))).toEqual([
      "phbpdnFightingSt",
      "phbpdnPaladinsSm",
      "phbsplDivineSmit",
    ]);

    for (const [level, references] of [[1, level1Refs], [2, level2Refs]] as const) {
      const readableSummary = references.map((uuid) => {
        const target = sourceByUuid.get(uuid);
        expect(target, `level ${level} reference is unresolved: ${uuid}`).toBeDefined();
        expect(target!.record.system?.description?.value?.trim(), `${target!.sourcePath} has no description`).toBeTruthy();
        return target!.record.name;
      });
      expect(readableSummary, `human-readable level ${level} grants`).toEqual(
        level === 1
          ? ["Lay on Hands", "Spellcasting", "Weapon Mastery"]
          : ["Fighting Style", "Paladin's Smite", "Divine Smite"],
      );
    }

    const preparedScale = advancements.find(
      (advancement) => advancement.type === "ScaleValue" && advancement.configuration?.identifier === "max-prepared",
    )?.configuration?.scale;
    expect(preparedScale?.["1"]?.value).toBe(2);
    expect(preparedScale?.["2"]?.value).toBe(3);
  });

  it("renders a human-readable level 1 to 2 source report", () => {
    const report = execFileSync("node", [progressionReportPath], { cwd: repoRoot, encoding: "utf8" });
    expect(report).toContain("# Paladin source review: levels 1–2");
    expect(report).toContain("**Lay on Hands**");
    expect(report).toContain("**Fighting Style**");
    expect(report).toContain("Maximum prepared spells in class source: **2**");
    expect(report).toContain("Maximum prepared spells in class source: **3**");
    expect(report).toContain("**Fighting Style**: choose 1 option(s)");
    expect(report).toContain("Foundry group `AND`");
    expect(report).toContain("6 Javelins");
    expect(report).toContain("Choose A or B");
    expect(report).toContain("150GP");
    expect(report).not.toMatch(/<\/?(?:p|strong|em|h[1-6])\b/i);
  });
});
