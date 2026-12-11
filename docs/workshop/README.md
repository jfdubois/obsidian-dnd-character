# Autonomous character-data workshop

## Purpose

This is a side track to the implementation plan in `docs/implementation-plan.md`.
It uses source-generation scripts and focused tests as diagnostics for the
source-to-catalog-to-character-data path. Test inputs must be generated from the
pinned Foundry source; copied, hand-maintained source records are not the input
strategy. The tests should be reusable by the plugin's production suite and do
not replace implementation-plan tasks or approval gates.

The first vertical slice is a 2024 Paladin: use the existing catalog generator
and inspect its generated JSON for level 1 and level 2 source data. The workshop
checks generated records against their original pinned YAML. It does not add a
second source reader or report generator. Once character creation and level-up
interfaces exist, it will create and reload the level 1 character JSON, apply
the level 2 transaction, and compare the resulting JSON and derived values.
Visual and interaction acceptance is reserved for later work with the user.

## Current evidence and limits

- The repository is on `dev`; the existing S5 work is uncommitted. Workshop
  changes must stay in separate files and must not overwrite that work.
- The S4 handoff documents a runtime catalog containing two Paladin records:
  the class and Sacred Weapon. The current catalog cannot demonstrate complete
  creation, all class choices, or levels 1–20.
- The pinned Foundry source is `655d9c189025b9f8d313c93501c8dd5f71180dcf`
  (see `scripts/foundry-catalog/source-lock.json`). It is the source for
  structured mechanics and provenance, not by itself an oracle for every
  derived player-facing value.
- The S3 catalog generator currently exports two records. The workshop test
  runs that script from the pinned checkout and checks the exported records
  against their original YAML; it does not yet create a saved character.
- The first source-review scenario is Paladin 2024 because that class record is
  already present in the pinned generator fixture. Its generated JSON contains
  level 1/2 grants, prepared-spell scaling, choices, description, and
  starting-equipment fields.
- The implementation plan already requires real-source fixtures, golden
  character tests, level-up tests, rollback tests, and persistence round trips.
  This workshop will organize and extend that evidence rather than create a
  competing mechanics schema or duplicate the catalog generator.

## Current commands and review status

- `npm run workshop:run` runs the pinned catalog generator and saves a reviewable
  run under ignored `.tmp/workshop/latest/`: `01-source/` contains the source
  lock, checkout verification manifest, and raw Paladin YAML inputs;
  `02-generated/` contains copies of all four canonical JSON artifacts;
  `run.json` records the pinned revision, generator, record count, and
  character-file blocker. Each rerun replaces only this workshop output
  directory.
- `npm run test:workshop` regenerates the current catalog and checks source
  revision, record preservation, provenance, pack selection, plus Paladin
  level 1/2 source references.
- `npm run catalog:generate` runs the existing generator and writes
  `src/catalog/generated/srd-catalog.full.json` as formatted JSON. Inspect that
  generated artifact directly; the workshop does not reproduce its parsing or
  rendering logic.
- `npm run workshop:source` prepares the exact commit from the lock file if the
  checkout is absent, or verifies the existing checkout without changing it.
  A wrong revision is reported and left untouched. `npm run workshop:run`
  invokes this step before the existing generator; it accepts an alternate
  checkout with `-- --source <checkout>`.
- No 5etools comparison was needed for this source-export check. Treat 5eTools
  as an optional secondary reference only when the usage of a Foundry value is
  unclear and the local site is available; it is not a data source or a
  workshop dependency.
- Character-file round-trip is blocked until the planned character schema,
  creation transaction, and level-up transaction exist (implementation-plan
  tasks V1.0, V1.3, L0, and the needed advancement families).

## Validation shape

The workshop will grow alongside the implementation, in small independently
verifiable steps:

1. **Source generation diagnostics:** run the existing pinned catalog generator;
   compare each exported record to its original YAML and check stable source
   paths, revision, runtime selection, and exclusion provenance.
2. **Generated-data review:** inspect the generator's formatted JSON for the
   selected records and level 1/2 references. Use 5eTools only as an optional
   secondary reference if Foundry field usage is unclear and the local page is
   available. Foundry remains the structured-data authority.
3. **Level 1 creation:** construct a valid character through the creation
   transaction from source-derived choices and verify the resulting JSON.
4. **Level 2 transaction:** load the same character, apply one level-up, save,
   reload, and verify the accumulated choices, grants, mutable state, and
   recalculated values.
5. **Level 1–20 progression:** assert every intermediate level for each golden
   build, covering every encountered advancement family and breakpoint.
6. **Coverage report:** state what was exercised, what remains unsupported, and
   which source records or mechanics explain each gap. Missing records,
   unresolved references, and unsupported structures are visible failures or
   blockers, never silent passes.

Expected values must be independently grounded in the pinned Foundry records,
official SRD rules, or simple arithmetic with explicit inputs. A test must not
derive its expected value by calling the same production function it is
checking. Each golden fixture records its source revision and the source/rule
references for its assertions.

Use exhaustive checks for finite local domains and boundary conditions. For
cross-products of independent creator choices, use source-derived valid
combinations plus pairwise/interaction coverage and targeted edge cases; report
the dimensions and combinations covered. Exhaustive enumeration of every
possible character build is not a realistic acceptance target. Level-by-level
progression for each selected golden build remains exhaustive from 1 through
20, with broader class coverage added as the catalog and interpreters support
it.

## Scope boundaries

- Pure rules, advancement, validation, and persistence logic are the workshop's
  primary subjects; frontend layout, styling, and visual usability are later.
- Keep Foundry-shaped source records intact. Tests may add fixture metadata and
  expected outcomes, but must not establish a replacement mechanics format.
- Do not infer behavior from entity names when source metadata expresses it.
- Do not treat unsupported mechanics as successful no-ops.
- Do not expand beyond the approved SRD/source boundary in `AGENTS.md` and the
  approved contract.
- Add workshop files in separate paths while existing user changes are
  uncommitted.

## Completion standard

The workshop is ready to hand off to frontend work when automated checks can:

- prove catalog choice discovery and reference integrity for the included
  character-facing content;
- create and reload a valid level-1 character from source-generated choices;
- apply level 2 through the same transaction process and verify the saved JSON;
- progress each included golden character one level at a time through level 20;
- resolve every baseline-critical blocker before declaring frontend handoff
  readiness, or record the user's explicit acceptance of a narrowed scope;
- verify saved JSON and reload equivalence at each relevant transaction;
- report coverage and diagnostics with source identity;
- run without Obsidian UI interaction or network access.

This standard does not claim every mathematically possible combination of
character choices has been tested. The coverage report must make the chosen
combinations and exclusions reviewable.

## Task sequence

The workshop is independent of, and does not advance, the implementation-plan
task sequence. Proposed workshop tasks:

- **W0 — Workshop charter and constraints:** record scope, evidence rules, and
  assumptions (this document and `DECISIONS.md`).
- **W1 — Source export diagnostics:** verify generated catalog records against
  pinned YAML and inspect Paladin level 1/2 data in the generated JSON
  (current work).
- **W2 — Level 1 character JSON:** generate source-backed creation inputs and
  verify creation, serialization, reload, and derived output when V1.0/V1.3
  interfaces are available.
- **W3 — Level 2 transaction:** apply a level-up to the same saved character and
  verify JSON and derived values when L0 and required advancement families land.
- **W4 — Level 1–20 progressions:** add complete per-level scenarios and
  advancement-family coverage as the progression engine lands.
- **W5 — Catalog-wide gap report:** enumerate character-facing records,
  unresolved dependencies, unsupported mechanics, and coverage gaps.

Task IDs are labels for this side track only. They do not authorize skipping an
implementation-plan gate or implementing a production interface before its
approved task.

