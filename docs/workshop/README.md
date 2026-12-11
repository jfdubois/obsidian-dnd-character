# Autonomous character-data workshop

## Purpose

This is a side track to the implementation plan in `docs/implementation-plan.md`.
It builds repeatable, source-backed checks for the data path needed by the
character creator and level-up flow. Its tests and fixtures should be reusable
by the plugin's production test suite. It does not replace implementation-plan
tasks or their approval gates.

The first target is data correctness: discover eligible choices from the pinned
catalog, apply creation and each one-level advancement transaction, persist the
resulting character JSON, reload it, and compare the resulting state and derived
values with independent expected results. Visual and interaction acceptance is
reserved for later work with the user.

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
- The implementation plan already requires real-source fixtures, golden
  character tests, level-up tests, rollback tests, and persistence round trips.
  This workshop will organize and extend that evidence rather than create a
  competing mechanics schema or duplicate the catalog generator.

## Validation shape

The workshop will grow alongside the implementation, in small independently
verifiable steps:

1. **Catalog discovery:** enumerate creator-facing definitions and unresolved
   references from generated catalog data; identify every selected fixture by
   stable source identity and pinned source path.
2. **Creation:** construct valid level-1 states from catalog-backed selections;
   cover required, optional, bounded, and invalid choices and check that the
   resulting JSON contains choices and mutable state, not copied catalog
   definitions or cached derived values.
3. **Progression:** apply levels one at a time and assert every intermediate
   level. Cover each supported advancement type and each class progression
   breakpoint, including choices, subclass unlocks, resource scaling, and
   spell progression where present.
4. **Persistence:** validate serialized files, reload them, and compare state
   plus recalculated derived output. Invalid, incomplete, and future-version
   files must produce explicit diagnostics and must not be silently changed.
5. **Coverage report:** state what was exercised, what remains unsupported, and
   which source records or mechanics explain each gap. A missing fixture or
   unsupported structure is a visible gap, never a pass.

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
- create valid level-1 characters from reusable fixtures;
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
- **W1 — Harness and coverage manifest:** establish a deterministic, offline
  runner and machine-readable coverage output that can consume real catalog
  fixtures.
- **W2 — Creation and JSON round-trip fixtures:** exercise level-1 creation and
  persistence as those production interfaces become available.
- **W3 — Level 1–20 golden progressions:** add full per-level scenarios and
  advancement-family coverage as the progression engine lands.
- **W4 — Catalog-wide gap report:** enumerate character-facing records,
  unresolved dependencies, unsupported mechanics, and coverage gaps.

Task IDs are labels for this side track only. They do not authorize skipping an
implementation-plan gate or implementing a production interface before its
approved task.

