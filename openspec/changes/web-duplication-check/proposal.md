# Proposal

## Why

Agents copy code between features instead of reusing or extracting it, and nothing in the repo points that out. jscpd is already installed on the machine and a root `.jscpd.json` exists, but there is no project command that runs it the same way every time and tells an agent what to do with the findings.

## What Changes

- Add `npm run duplication`, a thin wrapper around the installed jscpd CLI (`scripts/duplication.ts`).
- The command checks first that jscpd is usable (on the PATH, `jscpd --version` exits 0). If not, it fails and says the task needs jscpd and how to install it.
- It fails if `.jscpd.json` is missing at the project root.
- It always runs jscpd at the project root with the root `.jscpd.json` passed explicitly. It takes no arguments.
- Clone findings fail the command (error mode). One constant in the script switches to warning mode, where findings still print but the command exits 0. Other jscpd failures always fail.
- On findings it prints guidance for agents: decide per clone whether it is real duplication or intentional, record agreed intentional clones in the `.jscpd.json` ignore list, and reuse existing utilities in `src/core` before writing new helpers. The wording is shared with the mobile repo.
- Commit `.jscpd.json`, which is untracked today, with its `"threshold": 0` line removed so the script owns pass/fail.
- Not a commit gate, not documented in AGENTS.md. The 2 existing clones stay as they are.

## Capabilities

### New Capabilities
- `web-duplication-check`: the terminal command that checks the web client for duplicated code with jscpd and reports findings with guidance for agents.

### Modified Capabilities

None.

## Shared specs

None. No shared-spec requirement covers developer tooling (checked with `openspec list --specs --store cardigan-shared-specs`). The mobile repo plans the same wrapper as a Gradle task `duplicationCheck` with the same guidance text; there is no code or contract dependency between the two.

## Impact

- New `scripts/duplication.ts`; new `duplication` entry in `package.json` scripts.
- `.jscpd.json` becomes tracked, minus `threshold`.
- Requires the jscpd binary (5.x, installed outside npm) on the machine that runs the command. No new npm dependency.
- After this change `npm run duplication` exits non-zero until the 2 existing clones are handled in a later change. Nothing runs it automatically.
