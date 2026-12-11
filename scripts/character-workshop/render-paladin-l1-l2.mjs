// Render the pinned Foundry Paladin source records relevant to levels 1 and 2
// as a reviewable Markdown report. This is a source audit helper, not a rules
// interpreter or a character JSON generator.

import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { load } from "js-yaml";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const sourceRoot = path.join(repoRoot, ".tmp", "g3", "foundry-dnd5e");
const sourceRecordsRoot = path.join(sourceRoot, "packs", "_source");
const lockPath = path.join(repoRoot, "scripts", "foundry-catalog", "source-lock.json");
const generatedRoot = path.join(repoRoot, "src", "catalog", "generated");
const scenarioClassPath = "classes24/paladin";
const referencePacks = ["classes24", "feats24", "spells24", "equipment24"];

function listYamlFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) return listYamlFiles(entryPath);
    return entry.isFile() && entry.name.endsWith(".yml") ? [entryPath] : [];
  });
}

function toSourcePath(relativeYamlPath) {
  const parts = relativeYamlPath.replace(/\.yml$/, "").split(path.sep);
  if (parts.length >= 2 && parts.at(-1) === parts.at(-2)) parts.pop();
  return parts.join("/");
}

function visitReferences(value, fieldPath = "", found = []) {
  if (typeof value === "string") {
    for (const match of value.matchAll(/Compendium\.dnd5e\.([\w-]+)\.Item\.([\w-]+)/g)) {
      found.push({ uuid: match[0], fieldPath });
    }
  } else if (Array.isArray(value)) {
    value.forEach((child, index) => visitReferences(child, `${fieldPath}[${index}]`, found));
  } else if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      visitReferences(child, fieldPath ? `${fieldPath}.${key}` : key, found);
    }
  }
  return found;
}

function plainText(html) {
  return String(html ?? "")
    .replace(/@UUID\[[^\]]+\]\{([^}]*)\}/g, "$1")
    .replace(/@Embed\[[^\]]+\](?:\{[^}]*\})?/g, "")
    .replace(/<br\s*\/?\s*>/gi, "\n")
    .replace(/<\/(?:p|li|h[1-6]|tr|div|blockquote)>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .trim();
}

function die(message) {
  console.error(`character-workshop: ${message}`);
  process.exit(1);
}

const lock = JSON.parse(readFileSync(lockPath, "utf8"));
const actualSha = execFileSync("git", ["-C", sourceRoot, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
if (actualSha !== lock.source.commit) {
  die(`pinned revision mismatch: expected ${lock.source.commit}, found ${actualSha}`);
}

const lockedPacks = new Map(lock.packs.map((pack) => [pack.name, pack]));
for (const pack of referencePacks) {
  const sourceBook = lockedPacks.get(pack)?.sourceBook;
  if (sourceBook !== "SRD 5.2") die(`expected ${pack} to be marked SRD 5.2 in the source lock`);
}

const premiumPaths = new Set(
  lock.premiumExclusions.map((entry) => toSourcePath(entry.path.replace(/^packs\/_source\//, ""))),
);
const bySourcePath = new Map();
const byUuid = new Map();
for (const pack of referencePacks) {
  const packRoot = path.join(sourceRecordsRoot, pack);
  for (const filePath of listYamlFiles(packRoot)) {
    const relativePath = path.relative(sourceRecordsRoot, filePath);
    const sourcePath = toSourcePath(relativePath);
    if (premiumPaths.has(sourcePath)) continue;
    const record = load(readFileSync(filePath, "utf8"));
    if (!record || typeof record !== "object" || Array.isArray(record) || typeof record._id !== "string") continue;
    const entry = { sourcePath, pack, record };
    bySourcePath.set(sourcePath, entry);
    byUuid.set(`Compendium.dnd5e.${pack}.Item.${record._id}`, entry);
  }
}

const sourceClassEntry = bySourcePath.get(scenarioClassPath);
if (!sourceClassEntry) die(`class source record is missing: ${scenarioClassPath}`);
const generatedEntries = JSON.parse(readFileSync(path.join(generatedRoot, "srd-catalog.full.json"), "utf8"));
const generatedProvenance = JSON.parse(readFileSync(path.join(generatedRoot, "srd-catalog.provenance.json"), "utf8"));
if (generatedProvenance.foundrySha !== lock.source.commit) {
  die(`generated catalog revision mismatch: expected ${lock.source.commit}, found ${generatedProvenance.foundrySha}`);
}
const classEntry = generatedEntries.find((entry) => entry.sourcePath === scenarioClassPath);
if (!classEntry) die(`generated catalog is missing ${scenarioClassPath}; run npm run catalog:generate`);
if (JSON.stringify(classEntry.record) !== JSON.stringify(sourceClassEntry.record)) {
  die(`generated class record differs from pinned YAML: ${scenarioClassPath}`);
}
if (classEntry.record.system?.source?.rules !== "2024") die(`${scenarioClassPath} is not a 2024 rules record`);

function resolveReferences(value, fieldPath) {
  return visitReferences(value, fieldPath).map((reference) => {
    const target = byUuid.get(reference.uuid);
    if (!target) die(`unresolved or out-of-scope source reference ${reference.uuid} at ${scenarioClassPath}:${reference.fieldPath}`);
    return { ...reference, target };
  });
}

const advancements = classEntry.record.system.advancement ?? [];
const levelGrants = new Map();
for (const level of [1, 2]) {
  const grants = advancements
    .map((advancement, index) => ({ advancement, index }))
    .filter(({ advancement }) => advancement.type === "ItemGrant" && advancement.level === level)
    .flatMap(({ advancement, index }) => {
      const references = resolveReferences(advancement.configuration?.items ?? [], `system.advancement[${index}].configuration.items`);
      return references.map((reference) => ({ advancement, reference }));
    });
  levelGrants.set(level, grants);
}

const classChoices = advancements
  .map((advancement, index) => ({ advancement, index }))
  .filter(({ advancement }) => advancement.type === "ItemChoice")
  .flatMap(({ advancement, index }) =>
    resolveReferences(advancement.configuration?.pool ?? [], `system.advancement[${index}].configuration.pool`)
      .map((reference) => ({ advancement, reference })),
  );
resolveReferences(classEntry.record.system.startingEquipment ?? [], "system.startingEquipment");
const startingEquipmentItems = classEntry.record.system.startingEquipment ?? [];

function startingEquipmentValue(entry) {
  if (entry.type === "linked") {
    const name = byUuid.get(entry.key)?.record.name ?? `Unresolved ${entry.key}`;
    return entry.count == null ? name : `${entry.count} ${name}`;
  }
  if (entry.type === "focus") return `${entry.key} focus`;
  if (entry.type === "currency") return `${entry.count} ${entry.key}`;
  return `${entry.type}: ${entry.key}`;
}

function startingEquipmentProse() {
  const description = classEntry.record.system.description?.value ?? "";
  const cell = description.match(/<strong>Starting Equipment<\/strong>[\s\S]*?<td[^>]*><p>([\s\S]*?)<\/p><\/td>/i);
  return plainText(cell?.[1]);
}

function scaleAtLevel(advancement, level) {
  const scale = advancement.configuration?.scale ?? {};
  const keys = Object.keys(scale).map(Number).filter((key) => Number.isInteger(key) && key <= level).sort((a, b) => a - b);
  return keys.length === 0 ? null : scale[String(keys.at(-1))]?.value ?? null;
}

function preparedSpellScale(level) {
  const advancement = advancements.find(
    (entry) => entry.type === "ScaleValue" && entry.configuration?.identifier === "max-prepared",
  );
  return advancement ? scaleAtLevel(advancement, level) : null;
}

const lines = [
  "# Paladin source review: levels 1–2",
  "",
  `- Foundry source revision: \`${lock.source.commit}\``,
  `- Class record: \`${classEntry.sourcePath}\``,
  `- Ruleset: ${classEntry.record.system.source.rules}`,
  "- Values are read from the generated catalog and checked against pinned YAML; this report does not create a saved character.",
];

for (const level of [1, 2]) {
  lines.push("", `## Level ${level}`, "", "Class-granted records:");
  for (const { reference } of levelGrants.get(level)) {
    const description = plainText(reference.target.record.system?.description?.value).split("\n").filter(Boolean)[0] ?? "No description text in source.";
    lines.push(`- **${reference.target.record.name}** (\`${reference.target.sourcePath}\`): ${description}`);
  }
  lines.push(`- Maximum prepared spells in class source: **${preparedSpellScale(level) ?? "not specified"}**`);

  const levelChoices = advancements.filter(
    (entry) => entry.level === level && entry.configuration?.choices?.length,
  );
  if (levelChoices.length > 0) {
    lines.push("", "Choices in this level's advancement records:");
    for (const advancement of levelChoices) {
      for (const choice of advancement.configuration.choices) {
        lines.push(`- ${advancement.title || advancement.type}: choose ${choice.count} from ${choice.pool.join(", ")}`);
      }
    }
  }
}

lines.push("", "## Class choice pools", "");
for (const advancement of advancements.filter((entry) => entry.type === "ItemChoice")) {
  const count = Object.values(advancement.configuration?.choices ?? {}).reduce((sum, choice) => sum + (choice.count ?? 0), 0);
  const options = classChoices
    .filter((entry) => entry.advancement === advancement)
    .map(({ reference }) => `${reference.target.record.name} (\`${reference.target.sourcePath}\`)`);
  lines.push(`- **${advancement.title || advancement.type}**: choose ${count || "the source-specified number of"} option(s)`);
  for (const option of options) lines.push(`  - ${option}`);
}

lines.push("", "## Starting equipment references", "");
const equipmentGroups = startingEquipmentItems.filter((entry) => entry.type === "AND" || entry.type === "OR");
for (const group of equipmentGroups) {
  lines.push(`- Foundry group \`${group.type}\` (\`${group._id}\`):`);
  for (const entry of startingEquipmentItems.filter((item) => item.group === group._id)) {
    lines.push(`  - ${startingEquipmentValue(entry)}`);
  }
}
const ungroupedEquipment = startingEquipmentItems.filter(
  (entry) => !entry.group && entry.type !== "AND" && entry.type !== "OR",
);
for (const entry of ungroupedEquipment) lines.push(`- ${startingEquipmentValue(entry)}`);
lines.push(`- Class description starting-equipment text: ${startingEquipmentProse() || "not present"}`);

lines.push("");
process.stdout.write(lines.join("\n"));
