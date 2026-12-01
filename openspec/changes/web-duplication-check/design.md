# Design

## Context

See proposal.md for motivation and decisions.md for the settled choices. Relevant facts:

- jscpd 5.4.3 is a native binary on the PATH (`~/.local/bin/jscpd`), not an npm package.
- With `"threshold": 0` in the config, jscpd exits 1 on any clone, the same code as a broken config. `--exit-code=<n>` only takes effect once the threshold is out of the way.
- jscpd silently ignores a broken auto-discovered `.jscpd.json`; with `-c .jscpd.json` a broken or missing file exits 1.
- `scripts/coverage.ts` shows the pattern for tooling scripts: plain Node, run as `node scripts/<name>.ts`, Node strips the types natively.

## Goals / Non-Goals

**Goals:**
- One fixed, repeatable jscpd invocation with an exit code that means one thing.
- A clear message for each failure: jscpd missing, config missing, wrong usage, clones, other jscpd failure.

**Non-Goals:**
- Unit tests for the script (plain workflow; verified by running it).
- Parsing jscpd's report. The script reads only jscpd's exit code.

## Decisions

### Single script, no helper module
`scripts/duplication.ts` holds everything: the severity constant, the guidance text, the checks and the jscpd call. Unlike coverage, there is no argument parsing worth a separate tested module. Alternative: split into `duplicationArgs.ts` like coverage; rejected as there is nothing to parse.

### Severity constant
`const SEVERITY: 'error' | 'warning' = 'error'` at the top of the script. `tsconfig.node.json` includes `scripts/**/*.ts`, so the literal union lets `npm run typecheck` catch a typo in the value. ESLint and Prettier already cover `scripts/`.

### Finding the project root
Resolve the root from the script's own location (`new URL('..', import.meta.url)`), not from `process.cwd()`. npm already starts scripts at the package root, but this keeps `node scripts/duplication.ts` correct when run directly from another folder.

### Usable check
`spawnSync('jscpd', ['--version'])`. A spawn error (`ENOENT`) or a non-zero status both lead to the same "needs jscpd" message with `curl -fsSL https://jscpd.dev/install.sh | bash`, exit 1. The version output is not checked.

### Distinguishing clones from other failures
Run `jscpd -c .jscpd.json --exit-code=<CLONES_EXIT> --no-tips` with `cwd` set to the root and `stdio: 'inherit'`, so jscpd's console report and colors reach the terminal unchanged. `CLONES_EXIT` is a dedicated code that jscpd does not use for errors (for example 3; verified locally that clones then exit 3 and a broken config exits 1). Mapping:

| jscpd exit | Meaning | Error mode | Warning mode |
| --- | --- | --- | --- |
| 0 | no clones | exit 0, no guidance | exit 0, no guidance |
| `CLONES_EXIT` | clones found | guidance, exit 1 | guidance, exit 0 |
| anything else / signal | jscpd failed | exit with that code (or 1), no guidance | same |

This only works without a `threshold` in `.jscpd.json`, which is why the threshold line is removed when the file is committed. Alternative: `--threshold 100` on the command line; rejected in decisions.md (D11).

`--no-tips` keeps jscpd's promotional tips out of the output agents read. It does not change detection.

### Arguments
`process.argv.slice(2)` must be empty; otherwise print `Usage: npm run duplication (takes no arguments)` to stderr and exit 1 before any other check.

### Order of checks
Arguments → jscpd usable → `.jscpd.json` exists → scan. Each failing check prints to stderr and exits 1.

### Guidance output
Printed to stdout after jscpd finishes, as one block, exactly the text in the spec. In warning mode it is preceded by nothing extra; the exit code is the only difference.

## Risks / Trade-offs

- [jscpd changes its exit-code behavior in a later version] → The usable check accepts any version by decision. A change would show up as clones reported as "jscpd failed" or the reverse; the mapping lives in one place in the script.
- [The 2 existing clones make the command fail today] → Accepted (D12). It is not a gate, so nothing is blocked.
- [jscpd installed outside npm, so a fresh machine lacks it] → The first check fails with the install command.
- [The command hangs or is slow on a large tree] → jscpd scans about 170 files in well under a second here; no timeout is added.
