# Artifact review (light): web-card-detail-ui

**Verdict:** Ready
**Reviewed:** 2026-11-30, schema `careful-planning-tdd`, repo kind `code`

| Pass | Blocker | Major | Minor |
|---|---|---|---|
| Testability | 0 | 2 | 1 |
| Security | 0 | 0 | 0 |
| Hidden assumptions | 1 | 1 | 1 |
| Design contract | 0 | 2 | 1 |

## Findings

### A1: Cached card data is shown on reopen without a load, and nothing says which load result seeds the draft
**Severity:** blocker · **Status:** applied
**Location:** design.md > 3. Server state with TanStack Query
**Current text:** "`api/cardQueries.ts` exports `cardQueryOptions(dataAccess, boardId, cardId)` with key `['cards', boardId, cardId]`, `retry: false` for `CardsError` with `notFound`."
**Failure scenario:** The app's `createQueryClient()` uses `staleTime: Infinity` and `refetchOnMount: false`. A user opens CRD-109, closes it, someone else edits the card, and the user reopens it within the 5-minute `gcTime`: the Root shows the cached card without calling `loadCard`, against spec › Loading the card ("On open, the card detail SHALL load the card"), and a save then overwrites the other edit. Tests never see this because every test gets a fresh query client.
**Fix:** Replace the first sentence of design.md › 3 with: "`api/cardQueries.ts` exports `cardQueryOptions(dataAccess, boardId, cardId)` with key `['cards', boardId, cardId]`, `staleTime: 0` and `refetchOnMount: 'always'`, so every mount loads the card. The view model dispatches `loaded` only for the first successful fetch after mount or after `retryLoad`; data already in the cache is not shown, and later cache updates never replace the draft. The Root removes the query on unmount." Add a feature test: "render, close, render again with the same `queryClient` → `calls('loadCard')` has length 2 and skeletons show before the second load resolves."

### T1: The spec requires the discard prompt during a save, but the design and tests ignore close triggers then
**Severity:** major · **Status:** applied with edits
**Location:** specs/web-card-detail/spec.md > Discarding unsaved changes
**Current text:** "While the draft has unsaved changes, the close button, Escape, "Cancel", a click outside the side panel and a leave request from the host SHALL first ask "Discard changes?""
**Failure scenario:** During a save the draft still has unsaved changes, so the spec requires Escape and `requestLeave` to open "Discard changes?". Design.md › 4–5, A41, C34 and C38 require the opposite: nothing happens, and `requestLeave` resolves `false`. An implementer who follows the spec fails those tests, and one who follows the tests breaks the spec.
**Fix:** Append to the requirement: "While a save or delete runs, these actions SHALL do nothing, and a leave request from the host SHALL be refused without asking." Add the scenario: "#### Scenario: Escape while saving / - **WHEN** a save with changes is running and the user presses Escape / - **THEN** no dialog shows and the card detail stays open".

### T2: C32 cannot fail, because the production query client never retries anyway
**Severity:** major · **Status:** applied
**Location:** tests.md > C32; design.md > 11 (`renderCardDetail` `queryClient` option), decisions.md D19 (d)
**Current text:** "`CardDetailRoot` via `renderCardDetail({ queryClient: createQueryClient() })`, the production client that retries by default"
**Failure scenario:** `src/core/api/queryClient.ts` sets `retry: false` for all queries. A `cardQueryOptions` that sets `retry: 3` for every error, `notFound` included, still passes C32 whenever the default holds. The test checks nothing.
**Fix:** Replace the Unit under test line with: "`CardDetailRoot` via `renderCardDetail({ queryClient: new QueryClient({ defaultOptions: { queries: { retry: 3, retryDelay: 0 } } }) })`, a client that retries by default, so only `cardQueryOptions` can stop the retry." Wrong implementation caught: `cardQueryOptions` without its own `retry` rule.

### A2: Changing `cardId` on a mounted Root is undefined
**Severity:** major · **Status:** applied
**Location:** design.md > 1. Public surface > Root ("The host places it in `AppLayout`'s `panel` slot and unmounts it on any callback.")
**Current text:** "The host places it in `AppLayout`'s `panel` slot and unmounts it on any callback."
**Failure scenario:** For "opening another card", `web-cards-connect` calls `requestLeave()`, gets `true` and only changes the `cardId` prop. The reducer still holds card A's draft and `load: loaded`, so card B's header shows with card A's fields, and Save sends card A's text to card B.
**Fix:** Append: "The host renders it with `key={`${boardId}/${cardId}`}`, so another card always mounts a fresh Root. Changing `boardId` or `cardId` on a mounted Root is not supported."

### D1: The delete dialog can't both block Escape and keep its buttons with the current `Dialog`
**Severity:** major · **Status:** applied
**Location:** design.md > 8. Screen content and accessible names > Delete dialog
**Current text:** "While deleting, `Dialog` blocks Escape and scrim, "Cancel" is disabled and "Delete card" shows a spinner."
**Failure scenario:** `core/ui/Dialog` blocks Escape and the scrim only with `type="progress"`, and that type replaces the actions with a spinner. An implementer who uses it fails A47 (there is no "Cancel" to be disabled). Another adds a new `Dialog` prop, which tasks.md and the Migration Plan don't mention.
**Fix:** Replace with: "The delete dialog uses `Dialog` with the default type. While deleting, the Screen passes `onOpenChange` through as `deleteCancel`, which the reducer ignores while `deleting` is true (C23). That keeps the dialog open on Escape and scrim clicks. "Cancel" is disabled, and "Delete card" uses `Button`'s loading state. `Dialog` is not changed."

### D2: Label sort order can differ from the labels feature's order
**Severity:** major · **Status:** applied
**Location:** design.md > 1. Pure helpers > `sortCardLabels.ts`
**Current text:** "`sortCardLabels(labels): CardLabel[]` by Unicode code points of the case-folded name (shared `domain-label`)."
**Failure scenario:** `web-labels-ui` adds `core/utils/foldCase.ts` with full Unicode case folding (`compareFoldedNames`, using `unicode-case-folding`) and moves the board view onto it. With no named helper, `sortCardLabels` is likely written with `toLowerCase()`. Then "Straße" and "STRASSE" sort differently in the card detail draft than in the Labels field and board tiles. C08 can't tell the two apart.
**Fix:** Replace with: "`sortCardLabels(labels): CardLabel[]` returns a copy sorted with `compareFoldedNames` from `core/utils/foldCase.ts` (added by `web-labels-ui`; whichever change lands first adds that file as `web-labels-ui` design › 2 describes)." Add to C08: "`st`, `ßa` → `ßa`, `st` (full folding: ß → ss)."

### T3: The load case of "Card no longer exists" has no scenario
**Severity:** minor · **Status:** applied
**Location:** specs/web-card-detail/spec.md > Card no longer exists
**Current text:** "#### Scenario: Card deleted elsewhere before save"
**Failure scenario:** The spec has no scenario for a 404 on load. An implementation that shows the load error state instead would still pass every spec scenario. A35 catches it, but the spec doesn't back that test.
**Fix:** Add: "#### Scenario: Card gone on open / - **WHEN** the card detail opens and loading reports that the card does not exist / - **THEN** the card detail closes, "This card no longer exists." shows and "Couldn’t load this card" does not show".

### A3: When "now" is read for "today" and "yesterday" is not stated
**Severity:** minor · **Status:** applied
**Location:** design.md > 1. Pure helpers > `formatCardTime.ts`
**Current text:** "`formatCardTime(time: Date, now: Date): string`"
**Failure scenario:** One implementer reads `new Date()` once on mount and another reads it on each render. A panel left open past midnight then shows "today" for yesterday's update in one build and not in the other.
**Fix:** Append: "The Screen passes `new Date()` on each render. No timer re-renders at midnight."

### D3: Design context cites the wrong decision range
**Severity:** minor · **Status:** applied
**Location:** design.md > Context
**Current text:** "decisions.md for every product decision (D1–D14)"
**Failure scenario:** A reader stops at D14 and misses D15–D19 (saved title in the delete dialog, server field errors, future days, busy states, test details).
**Fix:** "decisions.md for every product decision (D1–D19)".

## Trust boundaries

- Card text from the data access (title, description) rendered in fields and dialog text: injection through markup. Stopped: spec › Card fields keeps the description as plain text (A06), and React escapes the title in the dialog.
- Host-supplied `place` and `renderLabelsField` slot: trusted app-layer code in the same bundle. No attack surface worth a finding.
- Server field errors (`code`, `max`) shown in messages: `max` is only interpolated as a number, and unknown codes fall back to the toast. Stopped.
- `beforeunload` and the document `pointerdown` listener: no data crosses. Removal on unmount is tested (C39).
- IDs passed to `CardsDataAccess`: no network in this change. URL encoding of IDs belongs to `web-cards-connect`.

## Coverage

Checked all 22 requirements and 40 scenarios in `specs/web-card-detail/spec.md`, design.md sections 1–12, tests.md A01–A53 and C01–C46 at the level of their sources and failure claims, and all tasks in tasks.md. Read code: `core/ui/Panel.tsx`, `core/ui/Dialog.tsx`, `core/utils/text.ts`, `core/api/queryClient.ts`, `boards/boardView/utils/limits.ts` and its importers. Checked the overlap with `web-labels-ui` (slot contract, case folding). Shared specs (`domain-card`, `text-length`, `domain-label`) were not opened; they are cited as the artifacts quote them. No artifacts are missing. Not read: AGENTS.md in full, `.claude/tdd/project.md`, and the rest of the board view used as the pattern example.

## Applied changes

All nine findings were applied on 2026-11-30 at the user's request.

- `design.md`: Context range (D3); Root keyed by IDs (A2); `sortCardLabels` uses core `compareFoldedNames` (D2); `formatCardTime` reads `now` on each render (A3); § 3 loads on every mount and only the first fetch seeds the draft (A1); § 8 delete dialog keeps the default `Dialog` type (D1); § 11 `queryClient` option wording (T2).
- `specs/web-card-detail/spec.md`: new scenario "Card gone on open" (T3). T1 applied with edits: putting the busy rule inside "Discarding unsaved changes" pushed it over the 500-character validator limit, so it became a separate requirement, "Leaving while busy", with the scenario "Escape while saving". "Discarding unsaved changes" now starts with "While the draft has unsaved changes and nothing is saving or deleting".
- `tests.md`: C32 uses a client that retries by default (T2); C08 adds `st`, `ßa` → `ßa`, `st` (D2; the pair in the original fix sorted the same with `toLowerCase()`, so it was replaced); new C47 for loading on every mount (A1); coverage rows for the new requirement and scenarios.
- `tasks.md`: 9.2 and 9.3 include C47. No checkbox changed.
- `decisions.md` not edited; no contradictions with it. D19 (d) still holds, because `renderCardDetail` still takes an optional `queryClient`.
- `openspec validate web-card-detail-ui --strict` passes.
