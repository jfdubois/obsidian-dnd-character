# Workshop constraints and decisions

These are working decisions for the autonomous test workshop. Each entry says
what constraint is being applied and why. They are reviewable and may be
revised with the user; they do not override `AGENTS.md`, the approved product
contract, or the approved architecture.

| ID | Constraint or decision | Why | Status |
| --- | --- | --- | --- |
| W-D1 | Keep the workshop on a side track and keep its artifacts in `docs/workshop/` and dedicated test/fixture paths. | The existing implementation plan has ordered tasks and approval gates; a parallel workshop must not silently reorder them or replace their source of truth. | Working |
| W-D2 | Reuse the repository's pinned Foundry source, existing catalog generator, generated catalog, Vitest setup, and planned pure interfaces. The workshop adds diagnostics around source generation; it does not introduce another production catalog generator or mechanics schema. | The existing generator already owns revision validation, curation, and deterministic catalog output. Comparing its exported records directly with pinned YAML detects extraction damage without creating a competing data path. | Working |
| W-D3 | Make automated data correctness the first acceptance target; defer visual and frontend interaction judgments. | The user wants confidence that gathered selections, progression, and JSON are correct before collaborating on visual work. | User-directed |
| W-D4 | Treat expected results as independent oracles: pinned source records, cited SRD rules, or transparent arithmetic. Never call the production calculation to compute its own expected result. | Shared implementation and expected-value code can share the same defect and falsely pass. | Working |
| W-D5 | Exhaust finite local domains; use pairwise/interaction coverage and targeted edge cases for large cross-products; progress each selected golden character through every level 1–20. | Full character-build Cartesian products grow combinatorially, while exhaustive per-level scenarios and source-backed choice coverage remain practical and auditable. | Working |
| W-D6 | A missing catalog record, unsupported mechanic, unresolved reference, or skipped level is a reported gap, not a passing test. | A green summary must not imply product coverage that the current catalog or runtime does not provide. | Working |
| W-D7 | Persist player choices and mutable state; reload and recompute derived values instead of storing duplicated catalog definitions or trusted derived output. | This follows the approved architecture and lets the workshop catch stale or inconsistent saved data. | Working |
| W-D8 | Keep scenarios offline and identify fixtures by stable source identity plus the pinned source revision. | Offline repeatability and stable provenance make failures reproducible and keep them inside the approved SRD boundary. | Working |
| W-D9 | Do not modify pre-existing uncommitted S5 files while adding workshop work. | The current working tree contains active, uncommitted changes whose ownership is not established by this workshop task. | Working |
| W-D10 | Start with the pinned 2024 Paladin record and inspect its generated level 1 and 2 advancement fields directly. | The Paladin is already the current pinned catalog fixture and the project plan names it as the representative creation/automation character. Inspecting the generated record keeps the first check on the existing catalog path; dependency resolution will be tested when catalog coverage expands. | User-directed, working |
| W-D11 | Inspect the existing catalog generator's formatted JSON directly; do not add a second source parser or report generator. Consult 5eTools only as optional secondary context if a value's usage is unclear and the local site is available. | The existing generator already reads the pinned source and produces human-readable JSON. A parallel reader/renderer duplicates that path and could present different data. Foundry remains authoritative. | User-directed |
| W-D12 | The first progression slice must create/save/reload level 1, then apply the same level-up transaction to level 2. | Testing source records alone cannot prove that selected choices and grants populate the actual character JSON correctly. | User-directed, blocked on planned interfaces |
| W-D13 | Orchestrate the existing pinned catalog generator, prepare the exact locked source checkout when absent, and capture raw source plus canonical JSON samples in ignored `.tmp/workshop/latest/`. Do not reimplement YAML conversion in the workshop. | The generator owns Foundry-to-JSON conversion. An explicit pin-checked preparation step plus checkpoint copies makes the full source-to-export flow inspectable while retaining one data path. Existing wrong-revision checkouts are left untouched. | User-directed |

## Questions recorded for later review

1. Should the final coverage target include every supported class under both
   SRD 5.1/2014 and SRD 5.2/2024 rulesets, or should the first complete target
   be the currently selected 2024 ruleset with 2014 as a later expansion?
2. What coverage threshold is acceptable for cross-choice pairwise scenarios?
   The working default is 100% of catalog-discovered pair pairs for each
   declared interaction group, with explicit exclusions for incompatible or
   unsupported choices.
3. Which official SRD rules pages/sections should be cited in golden expected
   values where Foundry metadata does not encode the rule directly?
4. Which level 1 choice set should the Paladin scenario use for skills,
   abilities, fighting style, weapon mastery, and starting equipment? The
   records can be inventoried now; select reproducible valid options when the
   creation transaction is ready.

These questions do not block W0. They must be resolved from source evidence or
reviewed before the workshop claims broad catalog coverage.

