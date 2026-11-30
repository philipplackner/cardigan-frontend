# Artifact review (light): web-labels-ui

**Verdict:** Ready
**Reviewed:** 2026-11-30, schema `careful-planning-tdd`, repo kind `code`

| Pass | Blocker | Major | Minor |
|---|---|---|---|
| Testability | 0 | 0 | 2 |
| Security | 0 | 0 | 0 |
| Hidden assumptions | 0 | 0 | 1 |
| Design contract | 0 | 1 | 0 |

## Findings

### D1: The picker's labels query has no rule that keeps it idle until the picker opens
**Severity:** major · **Status:** applied
**Location:** design.md > 5. View-models (picker VM) and 4. Server state (`useLabels`)
**Current text:** "The picker VM calls `refetch` each time `open` becomes true (D7). After every successful fetch it calls `onChange(dropGoneLabels(labels, data))` when that drops something (D9)."
**Failure scenario:** The picker VM lives in `LabelsField`, which card detail mounts as soon as the card loads. If the VM calls the shared `useLabels()` as the page does, TanStack Query fetches on mount whenever nothing is cached (`refetchOnMount: false` only skips mounts that already have data). That breaks the spec's "the field SHALL load nothing until the picker opens" and A41. It also lets a load the user never asked for drop gone labels from the draft, which marks the card as changed before the user touches the picker.
**Fix:** Add to design.md section 5, picker VM bullet: "The picker VM observes the labels query with `enabled: false` (`useQuery({ ...labelsQueryOptions(dataAccess), enabled: false })`), so mounting the field never fetches. It reads cached data from the shared entry and starts loads only through `refetch()` when `open` becomes true or on `retry`. `dropGoneLabels` runs only for fetches the picker started."

### T1: Server clash message quotes "the entered name", but the local message quotes the normalized name
**Severity:** minor · **Status:** applied
**Location:** specs/web-labels/spec.md > Requirement: Server label name clash
**Current text:** "A server 409 with `name`/`ALREADY_USED` SHALL show "You already have a label named “{name}”." under the Name field with the entered name"
**Failure scenario:** The user submits "  infra " and gets a 409. One implementer quotes the raw input ("  infra "), another the normalized name ("infra"). D21 says the clash message quotes the normalized name, and the request sends the normalized name, so the raw-input version contradicts D21. No test catches it, since A24 submits a name without spaces.
**Fix:** "…under the Name field with the normalized name that was sent, keep the dialog open, and reload the labels in the background." Add a scenario: "WHEN the create request for "  infra " fails with 409 and `name`/`ALREADY_USED` THEN "You already have a label named “infra”." shows". Catches an implementation that interpolates the raw field value.

### T2: "Until that reload finishes" doesn't say what happens when the reload fails
**Severity:** minor · **Status:** applied
**Location:** specs/web-labels/spec.md > Requirement: Reload after a failed create
**Current text:** "the labels SHALL reload in the background, and "Create label" SHALL stay disabled until that reload finishes."
**Failure scenario:** The create failed because the user is offline, so the background reload fails too. An implementer who reads "finishes" as "succeeds" keeps "Create label" disabled for good, and the user can't retry when the connection returns without closing the dialog.
**Fix:** "…and "Create label" SHALL stay disabled until that reload finishes, whether it succeeds or fails." Add a scenario: "WHEN the create request fails without a response and the background reload also fails THEN "Create label" becomes enabled again and the dialog keeps its input". Catches an implementation that waits for a successful reload.

### A1: "The last successful load" outlives the production query cache only in tests
**Severity:** minor · **Status:** applied
**Location:** specs/web-labels/spec.md > Requirement: Picker loads on every open
**Current text:** "While it loads, the picker SHALL show the labels from the last successful load, if any, and skeleton option rows otherwise."
**Failure scenario:** `createQueryClient` keeps the library's default `gcTime` of 5 minutes, while `createTestQueryClient` uses `Infinity`. In production, a user who loaded labels, left no labels observer mounted for over 5 minutes, then opened the picker sees skeleton rows, not the earlier list. Tests can't show this because the test client never collects garbage.
**Fix:** "…the picker SHALL show the labels from the last successful load while the app's query cache still holds them (unused data is dropped after 5 minutes, `createQueryClient`), and skeleton option rows otherwise."

## Trust boundaries
- Data access responses (label names from the server, later chunk 36): a name with markup is rendered as React text and interpolated into i18n copy shown as text. Stopped by the rendering model. Nothing here renders HTML.
- User input in the Name field: validated by `text-length` (control characters, length) before sending. The server validates again. Stopped.
- Search query: used only for an in-memory filter. No injection surface.
- Session end (`sessionEnded`): D22 shows nothing and `core/auth` redirects. No data leaks in a toast.
- New dependency `unicode-case-folding`: pinned at exactly 1.1.2 (D12) and imported in one file. The lockfile integrity hash covers tampering. Stopped as far as an artifact can.
- Injected callbacks (`onManageLabels`, `onBack`): app-layer code, not a boundary.

## Coverage
Checked all 33 requirements and their scenarios in `specs/web-labels/spec.md`, decisions D1–D26, proposal, design sections 1–11, and tasks 1.1–10.2 (every C and A range in tests.md maps to a task). Code checked to confirm findings: `src/core/api/queryClient.ts`, `src/core/ui/theme/theme.css` (phone variant matches `PHONE_MEDIA_QUERY`), the `core/ui` component files the design names, `useBoardListViewModel` status derivation, and web-card-detail-ui's `LabelsFieldSlotProps` and draft comparison (order-insensitive, so the field's `onChange` order is fine). Not read in detail: the individual test bodies in tests.md (only headings and spot checks), shared-store specs (relied on the decisions' citations), and the Figma frames.

## Applied changes
- `specs/web-labels/spec.md`: Server label name clash quotes the normalized name, with a new scenario (T1); Reload after a failed create says "whether it succeeds or fails", with a new scenario (T2); Picker loads on every open names the 5-minute cache limit (A1).
- `design.md` section 5: the picker VM observes the labels query with `enabled: false` and only drops gone labels after fetches it started (D1).
- `tests.md`: added A75 (T1) and A76 (T2) and their coverage rows.
- `tasks.md` 1.1: A01–A74 became A01–A76.
- No non-standard artifacts in the change folder. No contradictions with decisions.md. No accepted risks.
- `openspec validate web-labels-ui --strict` passes.
