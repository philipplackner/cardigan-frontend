# Cardigan Web

Cardigan is a kanban app for developers. This repo is the React web client. It talks to the Cardigan Spring Boot backend over a REST API under `/api/v1`. A Compose Multiplatform app (Android, iOS) uses the same backend and the same designs. It lives in a different repo.

This file is the project's system prompt. The `react-*` skills in `.claude/skills/` hold the detailed rules and code patterns. This file gives the big picture, the decisions specific to this project, and how to work here. **When this file and a skill disagree, this file wins.** Mention the conflict when you hit it, so the skill can be fixed.

---

## Tech Stack

| Area          | Choice                                                                                                  |
| ------------- | ------------------------------------------------------------------------------------------------------- |
| App type      | Client-side SPA. No SSR, no React Server Components, no Next.js.                                        |
| Build         | Vite, TypeScript (strict), npm. Node version pinned in `.nvmrc`.                                        |
| UI            | React 19 with the React Compiler enabled                                                                |
| Routing       | TanStack Router, file-based, in `src/app/routes`                                                        |
| Server state  | TanStack Query v5                                                                                       |
| API contract  | Zod schemas and types **generated** from the backend's OpenAPI spec (see [API Contract](#api-contract)) |
| Forms         | React Hook Form + Zod                                                                                   |
| Styling       | Tailwind CSS v4 with tokens from Figma, shadcn/ui components on Radix primitives in `core/ui`           |
| Icons         | SVGs exported from Figma, as React components in `core/ui/icons`                                        |
| Fonts         | Geist and Geist Mono, self-hosted                                                                       |
| Drag & drop   | dnd-kit, with its keyboard sensor and screen reader announcements                                       |
| i18n          | react-i18next, English only for now                                                                     |
| Lint / format | ESLint (with import boundaries), Prettier                                                               |
| Tests         | Vitest, React Testing Library, user-event, MSW, Playwright                                              |

**Current state:** the repo is still the Vite scaffold (`App.tsx` with a default export, no router, no Tailwind, no tests, no Prettier). Build the layout from `react-project-structure` before building features. Add each dependency in the change that first needs it, and ask before adding one that isn't in the table above.

---

## Architecture

The full rules are in `react-project-structure`. In short:

```
src/
  main.tsx
  app/              router, route files, providers, app shell. The only place that knows every feature.
  core/
    api/            HTTP client, DataError, QueryClient, generated API code, shared schemas
    auth/           session, fetchWithAuth, refresh, auth calls
    ui/             design system: components, icons, theme tokens
    i18n/           i18next setup, translations shared by several features
    utils/
  features/<feature>/
    api/  components/  hooks/  utils/  types.ts
```

- Features never import each other. Shared code moves to `core` when a second feature needs it.
- Import boundaries are ESLint rules, and a test checks that the rules still catch violations.
- Root/Screen split with view-model hooks, as in `react-presentation-mvi`.
- Server data lives only in the TanStack Query cache. Shareable state lives in the URL.

### Features

| Feature    | Covers                                                                                                                                  | Figma page             |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| `auth`     | log in, register, session expired, log out                                                                                              | Log in & register      |
| `boards`   | board list (grid, phone list), new/rename/delete board, board view (columns, quick add, drag & drop, column menu, search, label filter) | Board list, Board view |
| `cards`    | card detail (side panel / full screen), card labels, unsaved changes                                                                    | Card detail            |
| `labels`   | labels page, new/edit/delete label                                                                                                      | Labels                 |
| `transfer` | export from the board menu, import dialog                                                                                               | Import & export        |

Don't create another feature folder without asking.

---

## Figma: The Single Source of Truth for UI

**Figma is the only source for how the UI looks and behaves.** Layout, spacing, colors, type, components, states, copy and responsive behavior all come from Figma. Never invent UI.

### When Figma can't be read

If a Figma MCP call fails (not authenticated, rate limited, node not found, timeout, empty result), **stop and tell the user exactly which call failed and for which node.** Then wait. Don't build the UI from memory, from another screen, from shadcn defaults, or from a guess at what it probably looks like. Don't build a "temporary" version to replace later.

### When something isn't designed

If a screen, state or component you need isn't in Figma (for example a rate-limit error, a network error, an offline state, a 404 page), **stop and ask.** List the missing states. Build them only once a design exists or the user tells you which existing pattern to reuse.

The same applies when Figma conflicts with the API contract or with a decision in this file. Ask, don't pick.

### Where to find things

File: [Cardigan Designs](https://www.figma.com/design/MALwbOph7Uj2QtiTy21JaQ/Cardigan-Designs?node-id=0-1) · file key `MALwbOph7Uj2QtiTy21JaQ`

**Start at the Overview page.** It explains how the file is organized, links every page, and lists the UI decisions. Then open the page for the feature you're working on. Each feature has its own page:

| Page              | Node  | What's there                                                                              |
| ----------------- | ----- | ----------------------------------------------------------------------------------------- |
| Overview          | `0:1` | Index: how to read the file, page list, UI decisions                                      |
| Foundations       | `9:2` | Color tokens (light and dark), 20-color label palette, type, spacing, radius, breakpoints |
| Design System     | `9:3` | All components with variants, slots and properties                                        |
| Log in & register | `9:4` | Log in, register, live password rules, errors, loading                                    |
| Board list        | `9:5` | Board grid and phone list, new board, rename, delete, empty and error states              |
| Board view        | `9:6` | Columns, quick add, drag & drop, column menu, search, label filter                        |
| Card detail       | `9:7` | Side panel on tablet/desktop, full screen on phone, labels, unsaved changes               |
| Labels            | `9:8` | Labels page, new/edit/delete dialogs, empty and loading states                            |
| Import & export   | `9:9` | Export from the board menu, import dialog with drop zone, errors, key clash               |

Page node IDs are stable. Frame IDs inside pages change as designs change, so look them up with `get_metadata` on the page instead of copying them into code or docs.

### How to read the file

- Each screen page groups frames into **sections by flow**. Frames are named **`State · Size`**, for example `Wrong email or password · Phone 390`.
- Three sizes: **phone 390**, **tablet portrait 834**, **desktop 1440**. Tablet landscape uses the desktop layout.
- Every screen is built from Design System instances. Implement the component in `core/ui` once and reuse it, don't rebuild it per screen.
- Colors, spacing and radius are Figma variables. The dark theme is the same frames with the Color collection switched to Dark mode.
- **Annotations on frames** explain behavior. Follow them. Notes marked as **app-only** apply to the mobile app, not to the web.
- The UI decisions on the Overview page are product decisions. Don't work around them. The one deliberate addition is keyboard drag & drop (see [Accessibility](#accessibility)).
- The breakpoints on Foundations are marked "(proposal)". Use them, but define them in one place in the theme, because they may change.

### Workflow

1. `create_session` with the file key before the first Figma call of a task.
2. `get_metadata` on the feature's page to find the frames for every state and size you need.
3. Load the `figma:figma-design-to-code` skill, then call `get_design_context` for each frame. Check the result with `get_screenshot`.
4. Use `get_variable_defs` for tokens. Theme tokens in `core/ui/theme` follow the Figma variable names (`background/surface`, `text/muted`, `accent/default`, ...).
5. Treat generated markup as a reference. Map it to `core/ui` components and token classes. Never paste raw hex values, pixel values or absolute positioning from it.
6. Look at **every size** of a screen before building it. Responsive behavior comes from comparing the phone, tablet and desktop frames.
7. Copy text in the designs is the source for the English translation strings.

### Icons

Icons are exported from Figma as SVG and live as React components in `src/core/ui/icons/`. Replace hard-coded fills and strokes with `currentColor` so the color comes from the text color. Add an icon when a feature first needs it. Features render icons only through `Icon` and `IconButton` from `core/ui`.

---

## Project Decisions

### Backend and hosting

- **Same origin.** In production one host serves the SPA and proxies `/api` to the Spring backend. There is no CORS. Locally, the Vite dev server (and `vite preview`) proxies `/api` to the backend, default `http://localhost:8080`. Set `API_PROXY_TARGET` in `.env.local` to use another target. It has no `VITE_` prefix, so it never ends up in the client bundle.
- The API base path is `/api/v1`. All routes are `/api/v1/<plural-resource>`.
- Every path that isn't `/api/**` must serve `index.html` (SPA fallback).
- The hosting config sets the security headers from `react-security` (CSP with `script-src 'self'`, `frame-ancestors 'none'`, HSTS, referrer policy). Keep the app compatible: no inline scripts, no `eval`, no third-party scripts.

### API contract

The backend generates its OpenAPI spec from code and commits it as a snapshot. Mobile clients generate type-safe code from it. This client does the same.

- The backend repo is at `/Users/philipplackner/IdeaProjects/cardigan`. Use only this path for the backend, never another checkout or a guessed location. Its committed spec snapshot lives in `app/src/test/resources/openapi/`.
- A copy of the spec is committed at `api/openapi.json`. `npm run api:sync` copies it from the backend's snapshot folder. Contract changes therefore show up in this repo's diff.
- Read the backend repo when you need context (its `AGENTS.md`, controllers, DTOs, error codes), but never change files there.
- Zod schemas and TS types are **generated** from that file into `src/core/api/generated/`. Never edit generated files. Regenerate with `npm run api:generate`, and commit the spec and the generated code together. The generator is `@hey-api/openapi-ts`, pinned exactly, with only its TypeScript and Zod plugins (no SDK). Component `X` becomes `xSchema` in `generated/zod.gen.ts` and type `X` in `generated/types.gen.ts`. Objects are non-strict.
- `api:generate` loosens enums in memory before generating: every enum reachable from a response becomes a plain `string`, so a new backend value doesn't break a response. Enums used only in requests stay strict literal types. Feature mappers map known values to their domain union and choose the fallback for unknown ones. It also drops `int64` formats, so integers are `number`.
- `npm run api:check` regenerates into a temp folder and fails when `src/core/api/generated/` differs. It runs in the commit gate and never reads the backend repo.
- Feature `api/` modules use the generated schemas and keep the rest of `react-data-layer`: plain API functions, hand-written mappers from DTOs to domain types, domain types in `types.ts`, `DataError` for failures.
- **Never invent an endpoint, field, enum value or error code.** If the spec doesn't have what a screen needs, stop and tell the user what's missing. The backend may not have built it yet.
- Errors come back as ProblemDetail with a `code` property. `dataErrorFromResponse` reads `code`, and features map known codes to messages. Each operation in the spec lists the codes it can return.
- IDs are UUID strings. Instants are ISO date-time strings in UTC, mapped to `Date` in the mappers.
- When MSW handlers are written before an endpoint is deployed, they follow the spec, not a guess.

### Authentication

Scope is **register, login, refresh, logout only**. No email verification, no password reset, no change password, no account or settings screen (log out lives in a menu, as in Figma). Don't build anything beyond that unless asked.

- **Access token:** short-lived JWT, held **in memory only** in `core/auth`, sent as `Authorization: Bearer`. Never in `localStorage`, `sessionStorage`, IndexedDB or a readable cookie.
- **Refresh token:** set by the backend as an **httpOnly, Secure, SameSite=Strict cookie** scoped to the auth path. JavaScript never sees it. Restoring the session after a reload and refreshing after a `401` both call the refresh endpoint and rely on the browser sending the cookie.
- Refresh tokens rotate on every use, and reusing an old one revokes the session. Log in, register, refresh and logout requests therefore run one at a time across all tabs, under one Web Lock. Tabs that need a new access token at the same time share one refresh: the tab that refreshed passes the token on through a `BroadcastChannel`. Log in, logout and an expired session reach the other tabs the same way. See `react-security`.
- The app refreshes only after a `401`, never early because of the expiry time. A request is retried once after the refresh. Only a refresh rejected with `401` `INVALID_REFRESH_TOKEN`, or a second `401` after a refresh while the request's token is still the current one, ends the session. If another tab has replaced that token meanwhile, only the request fails. Any other refresh failure is temporary and keeps the user signed in.
- On logout or a rejected refresh: clear the token, clear the Query cache, remove user-scoped storage, go to login. The "Session expired" state in Figma is shown when the session ended without an explicit logout.
- The web client sends `refreshTokenTransport: 'COOKIE'` with every auth request. The backend then sets, rotates and clears the cookie and leaves the refresh token out of the body. `BODY` is for the mobile apps.
- The code is in `src/core/auth`. Requests through `requestJson` and `requestVoid` get the token, the refresh and the retry without extra code. `src/app/auth` clears the cache and navigates when the session changes.
- Log in and register are rate limited per email. Refresh and log out are never rate limited. A `429` comes with code `RATE_LIMITED` and a `Retry-After` header. The auth screens show it in the error banner (see `openspec/specs/web-auth`).
- **Local limits.** The dev server stays on `http://localhost`, and the refresh cookie is always `Secure`:
  - Safari may reject the cookie on `http://localhost`. A reload then signs the user out. Use Chrome or Firefox locally.
  - A LAN address such as `http://192.168.x.x:5173` doesn't work. The browser drops the cookie there and has no Web Locks.
  - Two local servers on different ports in one browser profile share the cookie but not the lock or the channel, so they can end each other's session. Use separate browser profiles.

### Theme

Light and dark always follow the system setting. There is no theme switch in the app. Tokens swap through CSS variables under `prefers-color-scheme`. No `dark:` variants in components.

### i18n

English only for now, but all user-facing text goes through react-i18next with typed keys, as in `react-ui-components`. No language switcher. Don't add other languages unless asked.

### Monitoring

No error reporting service and no analytics yet. The reporting points from `react-error-handling` stay in place and log to the console in development only. Don't add a third-party script or SDK without asking.

### Browser support

Current and previous major versions of Chrome, Edge, Firefox and Safari, including Safari on iOS and Chrome on Android.

---

## Accessibility

The rules in `react-ui-components` and `react-screen-architecture` apply. Specific to this project:

- Figma decides that cards move between columns **by drag & drop only**. We implement it with dnd-kit's **keyboard sensor** and **screen reader announcements**, so keyboard and screen reader users can move cards too. Don't add other move UI (a "Move to…" menu) without a design.
- Known gap, accepted for now: users who can't drag and can't use a keyboard (some switch-access users) have no way to move cards.
- Every screen works with keyboard only. Dialogs, menus and popovers come from `core/ui` (Radix).

---

## Testing

All test types are expected. See `react-unit-testing` and `react-integration-testing` for the details.

| Type    | Where              | What's real                                                                                         |
| ------- | ------------------ | --------------------------------------------------------------------------------------------------- |
| Unit    | next to the file   | Pure logic: reducers, mappers, schemas, utils. No DOM, no I/O, fake time, pinned non-UTC time zone. |
| Screen  | next to the Screen | Screen and its children, rendered with props only                                                   |
| Feature | next to the Root   | Root, view-model, queries, API functions, HTTP client, mappers. Network faked with MSW.             |
| Route   | `src/app`          | The whole router at a URL, guards, loaders, not-found. Network faked with MSW.                      |
| E2E     | `e2e/`             | The built app in real browsers against a **locally running backend**                                |

- Write unit tests the adversarial way: list the break vectors first, then one test per distinct angle.
- MSW handlers return JSON shaped like the spec's DTOs, built with fixtures.
- No `vi.mock` of project modules.
- **E2E tests run against a local backend only.** Never against Supabase or any deployed environment. Run them only when the user asks or before a release. Each test creates its own user through register → login.

### Commands

| Command                | What it does                                                                                                          |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `npm run api:sync`     | Copy the OpenAPI spec from `/Users/philipplackner/IdeaProjects/cardigan/app/src/test/resources/openapi/`              |
| `npm run api:generate` | Generate schemas and types from `api/openapi.json`                                                                    |
| `npm run api:check`    | Regenerate into a temp folder and fail when `src/core/api/generated/` differs. Runs in the commit gate.               |
| `npm run e2e`          | Build the app and run Playwright (Chromium) against the local backend, which must already be running                  |
| `npm run mutation`     | Run Stryker mutation testing on the product code. Prints a per-file table and writes `reports/mutation/mutation.html` |

Scripts that don't exist yet get added in the change that sets up the tool.

Notes on `e2e`:

- No hook or gate runs it. Run it only when the user asks or before a release.
- It starts its own preview server on port 4173, which proxies `/api` to `API_PROXY_TARGET` (default `http://localhost:8080`). It refuses to start when that host isn't `localhost`, `127.0.0.1` or `[::1]`.
- Run `npx playwright install chromium` once before the first run.

Notes on `mutation`:

- Run it by hand only. No hook or other command runs it.
- Runs are incremental. A run only retests mutants whose code or tests changed since the last run, and reuses the earlier results for the rest. The state lives in `reports/mutation/stryker-incremental.json`. The first run, without that file, tests every mutant with both Vitest projects.
- `npm run mutation -- --force` retests every mutant and replaces the state file, which gives a fresh full baseline. Use it for example when timeouts look flaky.
- Stryker keeps the old results of files that are no longer in the `mutate` list, even with `--force`. After removing files from the list, delete `reports/mutation/stryker-incremental.json` before the next full run.
- New worktrees start with a copy of the main worktree's state file:
  - `git worktree add`: the husky hook `.husky/post-checkout` copies it. `npm install` installs the hook. It only fires when you create the worktree from the main worktree, or from a linked worktree that has run `npm install`.
  - Claude Code worktrees: Claude Code copies it because `.worktreeinclude` lists it. These worktrees start from `origin/master` by default (`worktree.baseRef` `fresh`), so they reuse less until `master` has this setup. Until then, the copied file shows as untracked there. Don't commit it.
- The hook only copies that file. It never overwrites an existing file, never copies back, and never runs mutation testing or other checks. husky owns `core.hooksPath`, so hooks in `.git/hooks` don't run. `HUSKY=0` turns hooks off for one command.
- `MUTATION_MIN_SCORE=<pct> npm run mutation` fails the run when the mutation score is below that minimum (a number from 0 to 100). The report is still written. Nothing sets it by default.
- `--mutate` limits the run to some files and replaces the configured file list, so repeat the excludes, including the visual and preview-only components in that folder: `npm run mutation -- --mutate "src/features/boards/**/*.ts,src/features/boards/**/*.tsx,!src/**/*.test.ts,!src/**/*.test.tsx,!src/**/testing/**,!src/features/boards/components/BoardListSkeletons.tsx,!src/features/boards/boardView/components/BoardSkeleton.tsx"`. Stryker splits `--mutate` on commas, so don't use `{ts,tsx}` braces there.
- The `mutate` list in `stryker.config.mjs` is the covered file list from `coverage.exclude` in `vitest.config.ts`, minus the purely visual components listed there and `src/app/App.tsx`. Change both together.
- Mutants inside Tailwind class names (a `className` value, or `cn()` and `cva()` arguments) show as `Ignored` and don't count in the score. The local plugin `scripts/stryker/classNameIgnorer.mjs` does this.
- Design components that only the preview playground uses are excluded by name in both lists. The change where a feature first uses one removes it from both lists and adds its tests.

---

## Git Workflow

- **Commit automatically** as soon as a logical chunk of work is done. Don't batch several chunks into one commit, and don't wait until the end of the session.
- Conventional Commits with a scope where it fits: `feat(boards): ...`, `fix(auth): ...`, `refactor: ...`, `test(cards): ...`, `build: ...`, `docs: ...`, `chore(deps): ...`. Imperative mood, lowercase, no trailing period.
- One logical change per commit. Auth changes (`core/auth`, the HTTP client's auth handling) go into their own commits.
- Regenerated API code goes into its own commit together with the spec change that caused it.
- Push when the user asks for it, when opening a change's pull requests, or after `restack.sh` rebuilt a change's slice branches (then with `--force-with-lease`).
- Never amend or rewrite existing commits, never skip hooks (`--no-verify`), never commit `.env.local` or other secrets. One exception: `openspec/schemas/careful-planning-tdd-stacked/scripts/restack.sh` may rebase the slice branches of a change.
- A bug fix goes into the open pull request whose change made the code wrong, not into whatever branch is checked out. For slice branches, follow "After the pull requests are open" in `openspec/schemas/careful-planning-tdd-stacked/schema.yaml`.

### Branches

- `master` holds production-ready code.
- `dev` holds candidates for production. It is the base branch of every OpenSpec change.
- Each OpenSpec change gets one or more branches off `dev`, one per pull request, as its `slices.md` plans them.

---

## Decision Rules

- **Never assume a decision the user hasn't made.** If something isn't specified, ask. Don't silently pick a default.
- **Never make product or design decisions.** That includes screens, states, layout, copy, validation rules and limits, what happens after an action, and anything else users see. Figma and the API spec answer these. If they don't, ask.
- Ask before adding a dependency, a third-party service or script, a new feature folder, or a new `core` folder.
- **If you think a different approach would be better than one the user decided on, propose it.** Explain the trade-off briefly, then keep following the existing decision until the user agrees to change it.
- Raise known trade-offs when they become relevant instead of solving them silently. Examples: a Figma design that conflicts with the API contract, a state that has no design, a breaking change in the spec, an accessibility gap.
- If a skill's example conflicts with this file, follow this file and mention the conflict.

---

## Open Items

Ask before building anything that depends on these:

- Designs for: network error and offline outside the auth screens, not-found page.
- Final breakpoints.

---

## Skill Map

| Skill                        | Use it when                                                                                                                 |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `react-project-structure`    | Setting up the layout, adding a feature or a `core` module, wiring providers, adding a dependency, changing lint boundaries |
| `react-routing`              | Adding a page or route, links, path or search params, loaders, auth guards, not-found and error pages                       |
| `react-presentation-mvi`     | Creating a screen, Root/Screen split, view-model hooks, reducers, forms                                                     |
| `react-screen-architecture`  | Deciding where state lives, effects, Suspense, lists, responsive layout, focus, page titles, animations                     |
| `react-ui-components`        | Building any component that isn't a Root/Screen, design system work, tokens, icons, translations, accessibility             |
| `react-data-layer`           | Calling an endpoint, API functions, schemas, mappers, domain types, environment config                                      |
| `react-server-state`         | Queries, mutations, cache keys, invalidation, optimistic updates, pagination                                                |
| `react-error-handling`       | DataError, mapping statuses and error codes, error messages, error pages, retries                                           |
| `react-security`             | Login, register, logout, tokens, refresh, 401s, protected routes, redirects, XSS, storage, env variables                    |
| `react-unit-testing`         | Tests for reducers, mappers, schemas, utils and other pure logic                                                            |
| `react-integration-testing`  | Screen, feature, route and API tests with MSW, and Playwright E2E                                                           |
| `figma:figma-design-to-code` | Before every `get_design_context` call                                                                                      |
