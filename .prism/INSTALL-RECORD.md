# PRISM install record

Written by `install.py record` on 2026-12-08, from what the installer did and saw. PRISM 1.2.0+7bf4e08258d0.
It is the answer to "why is it set up like this?" six months from now: every value below was detected, answered by a person, or measured. Nothing here was guessed.

## What was detected

Project type: **node-react**

- `base_branch`: {"chosen": "master", "current": "23-prism-setup", "local_candidates": ["master"], "origin_head": null, "other_local": ["01-initial-project", "02-system-prompt-and-skills", "03-openspec-init", "04-openspec-store-link", "05-openspec-config-setup", "06-openspec-careful-planning-schema", "07-web-scaffolding", "08-openspec-parallel-changes", "09-design-system", "10-import-export-chunk", "11-auth-boardlist-boardview-ui", "12-vitest-setup-coverage", "13-web-stryker-setup", "14-test-suite-improvements", "15-unbiased-testing", "16-static-analysis-setup", "17-labels-card-ui", "18-duplication-rules", "19-architectural-rules", "20-utility-code-rules", "21-documentation-rules", "22-function-complexity-rules", "23-prism-setup", "add-auth-ui", "add-board-list-ui", "add-board-view-ui", "update-register-email-format", "web-card-detail-ui", "web-labels-ui"], "seen_in": "refs/heads/master"}
- `gradle`: None
- `harness`: {"by": "launcher", "chosen": "claude-code"}
- `node`: {"eslint_versions": [{"seen_in": "package-lock.json", "version": "10.15.0"}], "lockfiles": [{"file": "package-lock.json", "manager": "npm"}], "manager_settings": [], "modules": [], "not_included": [], "package_manager_field": null, "packages": [{"cypress": null, "depcruise": null, "eslint": {"config": "eslint.config.mjs", "declared_in": "package.json"}, "framework": "vite", "manifest": "package.json", "next_typegen": false, "oxlint": null, "path": ".", "playwright": null, "prettier": {"config": ".prettierrc.json", "declared_in": "package.json"}, "react": "package.json", "src": true, "tests": "vitest", "typescript": {"covers_src": true, "declared_in": "package.json", "emitting_references": ["tsconfig.test.json"], "mode": "build", "tsconfig": "tsconfig.json"}, "vitest_coverage": "@vitest/coverage-v8"}], "pnp": false, "root_package": null, "shape": "single", "workspaces": null}
- `notes`: ["tsconfig.json is solution-style and references tsconfig.test.json without noEmit, so `tsc -b` would write its output into the tree; there is no types step."]

## Every question, and who answered it

No question was open: detection answered everything.

## What landed

PRISM's, under `.prism/` and `./prism`, `./prism.cmd`: 43 placed.
Yours, changed only by appending lines that were absent: `.gitignore`, `.gitattributes`.

## The harness

Harness: **claude-code**

- MERGED `.claude/settings.json`
- PLACED `.prism/adapters/README.md`
- PLACED `.claude/skills/prism-burndown/SKILL.md`
- harness: claude-code `.prism/prism.yml`

## The on-ramp: what blocks from today

Manual install: no steps yet, so nothing was run and nothing blocks. Every gate is in place.

## Caveats

None: every proven step met every contract (`.prism/CONTRACTS.md`) it could be measured on.

## The doctor

Its last line: `PASS — 11 checks, 3 warnings.` (exit 0)

## What nothing checks

- No steps yet: no gate checks anything. Add steps in `.prism/prism.yml`.
- Coverage: prism.yml has no `coverage` section, so no floor is checked at push.

Every key of `.prism/prism.yml` is described in `.prism/CONFIG.md`.
