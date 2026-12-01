# Decisions: web-duplication-check

Confirmed with the user (through the orchestrator session cardiganapp-6d) on 2026-12-01.

**Workflow**: Plain (careful-planning). Tooling change, verified by running the script by hand.

## Summary

Add `npm run duplication`, a thin Node wrapper around the jscpd CLI that is installed on the machine. It checks that jscpd is usable and that the root `.jscpd.json` exists, runs jscpd at the project root with that config, and on clone findings prints guidance for agents. Findings are errors for now, switchable to warnings with one constant. The same wrapper is planned for the mobile repo as a Gradle task (`duplicationCheck`), with the same guidance text.

## Decisions

### D1 — Workflow
- **Question**: Test-first or plain workflow?
- **Decision**: Plain.
- **Alternatives**: Test-first (pure helper with unit tests written first).
- **Why**: Thin wrapper around an external CLI with little logic a unit test would add value to.
- **Depends on**: —

### D2 — Config file
- **Question**: Commit the existing root `.jscpd.json`?
- **Decision**: Commit it as it is today, except the `"threshold": 0` line is removed (see D11).
- **Alternatives**: Commit with other changes; leave it untracked.
- **Why**: The script depends on it; a fresh checkout must have it.
- **Depends on**: —

### D3 — Script name
- **Question**: What is the npm script called?
- **Decision**: `duplication` (`npm run duplication`).
- **Alternatives**: `lint:duplication`, `cpd`.
- **Why**: Matches the one-word style of `coverage` and `mutation`.
- **Depends on**: —

### D4 — Not a gate
- **Question**: Is `npm run duplication` a commit gate?
- **Decision**: No. It is run by hand or by agents when asked, like coverage and mutation. No hook or CI runs it.
- **Alternatives**: Sixth gate next to typecheck, lint, format:check, test, build.
- **Why**: The 2 existing clones would block all commits; nothing should block on it yet.
- **Depends on**: —

### D5 — Severity switch
- **Question**: Where does the warning/error switch live?
- **Decision**: One constant in the script file. It starts as error.
- **Alternatives**: Env variable; constant plus env override.
- **Why**: Changing it is a reviewed code change and the same for everyone.
- **Depends on**: —

### D6 — Install message
- **Question**: What install instruction does the "jscpd not found" message give?
- **Decision**: The message says the task needs jscpd and to install it with `curl -fsSL https://jscpd.dev/install.sh | bash`.
- **Alternatives**: A generic hint without a command.
- **Why**: User's own text, same in both repos.
- **Depends on**: —

### D7 — Usable check
- **Question**: What counts as "jscpd is installed and usable"?
- **Decision**: `jscpd` is on the PATH and `jscpd --version` exits 0. Any version is accepted.
- **Alternatives**: Also require major version 5 or later.
- **Why**: Simple; same in both repos.
- **Depends on**: —

### D8 — Guidance wording is shared
- **Question**: Same guidance wording in the web and mobile repos?
- **Decision**: Yes. Only the last sentence (where utilities live) differs per repo. Final text in D14.
- **Alternatives**: Each repo words it freely.
- **Why**: —
- **Depends on**: —

### D9 — No argument pass-through
- **Question**: Does the script pass extra arguments to jscpd?
- **Decision**: No. jscpd always runs at the project root with the root config. Extra arguments are rejected with a usage message and a non-zero exit.
- **Alternatives**: Pass everything after `--` through.
- **Why**: Pass-through contradicts "always at the root with the root config".
- **Depends on**: —

### D10 — Warning mode only downgrades clones
- **Question**: In warning mode, does a jscpd failure that is not about clones still fail?
- **Decision**: Yes. Only clone findings become warnings (exit 0). A broken config, a jscpd crash, a missing jscpd or a missing `.jscpd.json` exit non-zero in both modes.
- **Alternatives**: Every jscpd failure exits 0 in warning mode.
- **Why**: Matches mobile; avoids silently passing on a broken config.
- **Depends on**: D5

### D11 — Telling clones apart from other failures
- **Question**: How does the script tell clone findings apart from other jscpd failures, given `"threshold": 0` in the config makes jscpd exit 1 for both?
- **Decision**: Remove `"threshold": 0` from `.jscpd.json`. The script owns pass/fail: it passes `--exit-code` with a dedicated code, so only that code means "clones found".
- **Alternatives**: Keep the config unchanged and override with `--threshold 100` on the command line.
- **Why**: The config stays the single source for everything else, without a setting that has no effect.
- **Depends on**: D2, D10

### D12 — Existing clones
- **Question**: What happens to the 2 clones jscpd finds today?
- **Decision**: Out of scope. After this change, `npm run duplication` exits non-zero until they are handled in a later change.
- **Alternatives**: Resolve them in this change.
- **Why**: This change only adds the tool.
- **Depends on**: D4

### D13 — Script form and docs
- **Question**: How is the script implemented, and is it documented in AGENTS.md?
- **Decision**: A Node script `scripts/duplication.ts`, run as `node scripts/duplication.ts`. No AGENTS.md entry.
- **Alternatives**: A shell script; an AGENTS.md Commands entry.
- **Why**: Same pattern as `scripts/coverage.ts`, cross-platform. Docs decided against for both repos.
- **Depends on**: —

### D14 — Guidance text and how intentional clones are recorded
- **Question**: What text is printed after clone findings, and how is an intentional clone recorded?
- **Decision**: An intentional clone is recorded by adding the files of every copy to the `ignore` list in `.jscpd.json`, with the reason in the agent's summary and the commit message. No inline `jscpd:ignore` markers. The text, printed after jscpd's clone report:

  > jscpd found duplicated code. Check each clone above and decide:
  > 1. Real duplication: a code smell or architectural problem. A future change to this code would have to be made in every copy, and someone would have to remember all of them. Remove it: extract the shared code and use it from every place.
  > 2. Intentional duplication: the copies only look alike and are expected to change independently. Only treat a clone as intentional once you and the user agree on it, or you are certain and say so in your summary. Then add the files of every copy to the "ignore" list in .jscpd.json so jscpd skips them from now on, and state why the duplication is intentional in your summary and in the commit message.
  >
  > Before writing a new helper, look for existing utilities and shared files in the project that already cover this code, and use them instead. Look in src/core first (utils, ui, api, i18n). Features never import each other: code a second feature needs moves to core instead of being copied.

- **Alternatives**: Inline `jscpd:ignore-start/end` markers; free wording.
- **Why**: User's choice, same for both repos. JSON has no comments, so the reason goes in the summary and commit message.
- **Depends on**: D8

## Facts

- jscpd 5.4.3 is installed as a native arm64 binary at `~/.local/bin/jscpd`; it is not in package.json or node_modules — source: `jscpd --version`, `file ~/.local/bin/jscpd`
- `.jscpd.json` exists at the root but is untracked — source: `git status --short`
- With the current config jscpd finds 2 clones (0.8%) and exits 1 — source: `jscpd -c .jscpd.json`
- The clones: `src/features/cards/testing/matchMediaStub.ts` = `src/features/labels/testing/matchMediaStub.ts` (96 lines); `src/preview/CardDetailPlayground.tsx` 154–178 = `src/preview/LabelsPlayground.tsx` 132–156 — source: jscpd console report
- With `"threshold": 0` in the config, `--exit-code=3` still exits 1 on clones; with the threshold out of the way, clones exit 3 and a broken config exits 1 — source: local jscpd runs
- A broken `.jscpd.json` found by auto-discovery is silently ignored (exit 0); with `-c .jscpd.json` a broken or missing config exits 1 — source: mobile session, tested on jscpd 5.4.3
- `scripts/coverage.ts` is run as `node scripts/coverage.ts`; Node runs `.ts` here natively — source: package.json
- No shared spec covers duplication checks — source: `openspec list --specs --store cardigan-shared-specs`

## Out of scope

- Fixing the 2 existing clones
- Making it a gate, a git hook or a CI step
- AGENTS.md or other docs
- Other reporters or report files
- Adding jscpd as an npm dependency

## Deferred

None
