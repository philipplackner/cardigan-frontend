# Artifact review (light): web-utility-lint-rules

**Verdict:** Ready
**Reviewed:** 2026-12-03, schema `careful-planning`, repo kind `code`

| Pass | Blocker | Major | Minor |
|---|---|---|---|
| Testability | 0 | 0 | 1 |
| Security | 0 | 0 | 0 |
| Hidden assumptions | 0 | 1 | 0 |
| Design contract | 0 | 4 | 2 |

All findings applied; C1 resolved with option A.

## Conflicts

### C1: Scope of the hardcoded-text rule
**Severity:** major · **Status:** applied (option A)
**Location:** specs/web-static-analysis/spec.md > No hardcoded UI text; proposal.md > What Changes
**Current text (spec):** "The lint commands SHALL report an error in a production file under `src/` for JSX text that contains a letter, ..."
**Current text (proposal):** "New lint errors in production code under `src/features` and `src/app` ... hardcoded UI text: ..."
**Failure scenario:** One implementer scopes the rule to `src/**` and also checks `src/core/ui` (and `src/main.tsx`); another scopes it to `src/features/**` and `src/app/**`. A core/ui component with `label="Close"` passes one build and fails the other. D5 and D13 don't settle the area.
**Fix, option A (check core too):** In proposal.md, move the hardcoded-text bullet out of the "under `src/features` and `src/app`" list and add: "hardcoded UI text anywhere in production code under `src/` (core/ui included): JSX text with a letter, and literals with a letter in `aria-label`, `aria-description`, `placeholder`, `title`, `alt`, `label`;"
**Fix, option B (features and app only):** In the spec, replace "in a production file under `src/`" with "in a production file under `src/features/` or `src/app/`", and add a scenario: "#### Scenario: Core component — **WHEN** a file under `src/core/ui/` renders `<span>Cardigan</span>` — **THEN** `npm run lint` does not report it under this rule".

## Findings

### D1: Main spec "Targeted rule suppression" now contradicts the new rule
**Severity:** major · **Status:** applied
**Location:** specs/web-static-analysis/spec.md > (missing MODIFIED block); main spec `openspec/specs/web-static-analysis/spec.md` > Targeted rule suppression
**Current text:** "A finding SHALL be suppressible for a single line with a disable comment that names the rule." / Scenario "Suppressed line": "the line before it has a disable-next-line comment naming that rule" → "`npm run lint` does not report that line"
**Failure scenario:** After this change, a comment that names the rule but has no `-- reason` makes `npm run lint` report an error, so the main spec's "does not report" scenario is false. Archiving only adds the new requirement, leaving two requirements that contradict each other.
**Fix:** Add to the delta spec:
```
## MODIFIED Requirements

### Requirement: Targeted rule suppression
A finding SHALL be suppressible for a single line with a disable comment that names the rule and gives a reason after `--` (see "Disable comments give a reason"). Such a comment SHALL NOT turn the rule off for other lines.

#### Scenario: Suppressed line
- **WHEN** a line breaks a rule and the line before it has a disable-next-line comment naming that rule with a `-- reason`
- **THEN** `npm run lint` does not report that line

#### Scenario: Next line is not suppressed
- **WHEN** the line after the suppressed line breaks the same rule
- **THEN** `npm run lint` reports it
```

### D2: Type-aware linting breaks the existing virtual fixtures, and allowed fixtures then pass without checking anything
**Severity:** major · **Status:** applied
**Location:** design.md > Type-aware linting; Risks / Trade-offs
**Current text:** "Fixtures for the promise rules must be linted as a path that the project service can resolve. Use `lintText(code, { filePath })` with a path inside `src/` that matches the tsconfig include ... which the project service accepts for virtual files of an included path." / Risk: "If the project service rejects virtual files, write the promise fixtures to a temporary file under `src/` inside the test and remove it afterwards."
**Failure scenario:** `projectService` is enabled for every `src/**/*.{ts,tsx}` file, and nearly all existing fixtures in `src/app/lintBoundaries.test.ts` are virtual paths under `src/` (for example `src/core/coreImportsFeature.ts`). If the project service rejects files that don't exist on disk, every such fixture yields one parsing error with `ruleId: null`. The forbidden cases then fail, which is loud. The allowed cases pass silently, because the test filters `id !== null`. The design's fallback only covers the promise fixtures.
**Fix:** Replace the paragraph and risk with:
"`projectService` applies to every fixture under `src/`, not only the promise fixtures. Before enabling it, check that a virtual `lintText` path under `src/` lints without a parsing error. If it doesn't, either set `allowDefaultProject` for a dedicated fixture glob (for example `src/**/__lintFixtures__/*`; adjust the test-location rule if needed) or write every fixture to a temporary file. In both cases, `lintBoundaries.test.ts` SHALL fail when any fixture produces a message with `fatal: true` or `ruleId: null`, so an allowed fixture can't pass because parsing failed."
Add to task 5.3: "and make `lintBoundaries.test.ts` fail on any fatal or `ruleId: null` message".

### D3: A blanket disable comment can likely suppress the report about itself
**Severity:** major · **Status:** applied
**Location:** design.md > Custom rule: disable-needs-reason; spec > Disable comments give a reason > Scenario "Comment without a rule"
**Current text:** "Reads `sourceCode.getAllComments()` in `Program`. ... reports when no rule name follows the directive ..."
**Failure scenario:** ESLint applies a block `eslint-disable` directive to problems at or after the comment's own start position. A plain rule that reports `/* eslint-disable */` at the comment is then likely suppressed by that same comment, and so is `// eslint-disable-line architecture/disable-needs-reason`. The scenario "`/* eslint-disable */` → reports an error" would fail, and a blanket disable would silence every rule in the file, which is the bypass the requirement exists to stop. The eslint-comments plugin patches the linter to get around this.
**Fix:** Add to design.md under the rule: "ESLint may apply a disable directive to a problem reported at the directive's own position. The first implementation step is the `RuleTester`-free config fixture for `/* eslint-disable */` and for `// eslint-disable-line architecture/disable-needs-reason`, linted through the real config. If either is not reported, stop and ask the user: the remaining options are a linter patch like eslint-comments uses (D14 rejected the dependency, not the technique) or a separate check outside ESLint." Add a spec scenario: "#### Scenario: Comment disables the reason rule itself — **WHEN** a file contains `// eslint-disable-line architecture/disable-needs-reason` — **THEN** `npm run lint` reports an error".

### A1: The React Compiler may cache `clock()`, so "keeps today's behavior exactly" is not guaranteed
**Severity:** major · **Status:** applied
**Location:** design.md > Clock moves to core/utils
**Current text:** "`useCardDetailViewModel` reads the clock with `useContext(ClockContext)` and puts `now: clock()` into the state it passes to the Screen on each render ... Reading the clock on every render keeps today's behavior exactly"
**Failure scenario:** The React Compiler is on and assumes render is pure. It can put `clock()` (stable `clock`, no other inputs) into a memo scope, so `now` stays at the first render's time while the card stays open. The created/updated labels then drift from what the design claims, and no test pins when the time is read. Two implementers could reasonably produce different timing.
**Fix:** Replace the sentence with: "The view-model gets `now` from `useNow(cardQuery.dataUpdatedAt)`, moved to `src/core/utils` with the clock, and puts it into the Screen state. The time is taken on mount and on every refetch, the same rule the board list uses. A card detail test renders with clock A, switches the provided clock to B, triggers a refetch, and asserts the created/updated text is measured against B." If the user wants per-render timing instead, the design must say how the compiler is kept from caching it (for example reading the clock inside an effect or event), and the test above asserts that.

### D4: Turning `no-restricted-imports` off for `cn.ts` also drops the core boundary there
**Severity:** minor · **Status:** applied
**Location:** design.md > Flat config table > Class names through the core helper
**Current text:** "`src/core/ui/cn.ts` gets its own block that turns it off"
**Failure scenario:** `cn.ts` could then import `@/features/...` without a lint error, which breaks the main spec's "Core import boundary".
**Fix:** "`src/core/ui/cn.ts` gets its own block that sets `no-restricted-imports` to the core boundary patterns without the `clsx` / `tailwind-merge` paths, and a fixture checks that `cn.ts` importing `@/features/a` is still reported."

### D5: The `vi.mock` selector regex contains `/`, and `vi.mock(import(...))` is not covered
**Severity:** minor · **Status:** applied
**Location:** design.md > table > No module mocks of project code; spec > No module mocks of project code
**Current text:** "a first argument `Literal[value=/^(@\/|\.)/]`" / "whose first argument is a string starting with `@/` or `.`"
**Failure scenario:** esquery ends a regex at the first `/`, so the selector either fails to parse (lint crashes for all files) or matches the wrong thing. Vitest also accepts `vi.mock(import('@/x'))`, which a `Literal` selector doesn't see, so the project rule is easy to sidestep.
**Fix:** Design: "Selector `CallExpression[callee.object.name='vi'][callee.property.name=/^(mock|doMock)$/] > :first-child:matches(Literal[value=/^(@/|\.)/], ImportExpression[source.value=/^(@/|\.)/])` (`/` avoids a slash inside the esquery regex)." Spec: replace "whose first argument is a string starting with `@/` or `.`" with "whose first argument is a string, or an `import()` of a string, starting with `@/` or `.`", and add the scenario "**WHEN** a test calls `vi.mock(import('@/core/ui/useIsPhoneLayout'))` **THEN** `npm run lint` reports an error".

### T1: "No description after `--`" lets a whitespace-only reason pass
**Severity:** minor · **Status:** applied
**Location:** spec > Disable comments give a reason
**Current text:** "does not name at least one rule or has no description after `--`."
**Failure scenario:** A rule that only checks for the `--` marker accepts `// eslint-disable-next-line no-console -- ` and still passes every scenario.
**Fix:** "does not name at least one rule, or has no non-whitespace text after ` -- `." Add the scenario "**WHEN** a file contains `// eslint-disable-next-line no-console --  ` **THEN** `npm run lint` reports an error saying to add `-- <reason>`". Catches: a rule that tests `comment.includes('--')`.

## Trust boundaries

- Disable comments (code authors, often agents, bypassing lint): an author silences the boundary or network/storage rules with a blanket `/* eslint-disable */`. The spec targets this, but the rule may suppress itself (D3).
- Lint config as a gate: an option array overwritten in flat config silently drops a boundary rule. The design stops this with combined blocks and the existing fixtures, as long as the fixtures still lint without parse errors (D2).
- No network, auth, user-input or storage boundary is touched. The change is dev tooling plus a file move.

## Coverage

Checked: all 14 ADDED requirements and their scenarios, the proposal, the design's rule table and custom-rule sections, all 17 tasks, decisions D1–D14. Compared against the main spec `web-static-analysis` (Lint command, Analyzed files, Recommended rule baseline, Boundary rules are guarded by a test, Targeted rule suppression, Screens receive data only through props, Test file location), `eslint.config.mjs`, the tsconfigs, the `lintBoundaries.test.ts` harness, the clock files, `CardDetailScreen.tsx` and the existing disable comments. No other active changes. No shared-spec dependency.

Not read in this light review: the 9 `fireEvent` test files, `architecturePlugin.mjs` and its tests, `src/preview`, the boards view-model. The esquery regex behavior (D5) and ESLint's directive position handling (D3) come from knowledge of those libraries and weren't run.

## Applied changes

- `proposal.md`: hardcoded-text rule covers all production code under `src/` (C1, option A); notes the modified "Targeted rule suppression"; card detail time through `useNow`.
- `specs/web-static-analysis/spec.md`: MODIFIED "Targeted rule suppression" (D1); `import()` form and new scenario for module mocks (D5); non-whitespace reason, whitespace-only and self-disable scenarios (T1, D3).
- `design.md`: `cn.ts` keeps the core boundary (D4); `vi.mock` selector with `\u002F` and `ImportExpression` (D5); self-suppression check first, stop and ask if it fails (D3); `projectService` covers all fixtures, test fails on fatal or `ruleId: null` messages (D2); card detail uses `useNow(cardQuery.dataUpdatedAt)` with a clock-switch test (A1); risks updated.
- `tasks.md`: 1.2, 2.2, 3.2, 4.1, 5.1 and 5.3 updated to match. No checkbox changed.
- No non-standard artifacts in the change folder. No contradiction with `decisions.md`: D7 says the card detail gets its time from the clock, which `useNow` does. No accepted risks.
- `openspec validate web-utility-lint-rules --strict`: valid.
