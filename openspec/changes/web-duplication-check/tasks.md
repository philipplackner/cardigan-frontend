# Tasks

## 1. Config

- [x] 1.1 Remove the `"threshold": 0` line from `.jscpd.json` and change nothing else; verify with `git diff --no-index` against a copy of the original that only that line (and the trailing comma before it, if any) differs, and that `jscpd -c .jscpd.json --exit-code=3 --no-tips` now exits 3 on the existing clones
- [x] 1.2 Commit `.jscpd.json` on its own (`build: add jscpd config`); verify `git ls-files .jscpd.json` lists it

## 2. Script

- [x] 2.1 Add `scripts/duplication.ts` as described in design.md: argument check, jscpd usable check, `.jscpd.json` check, the scan with `-c .jscpd.json --exit-code=<CLONES_EXIT> --no-tips` at the project root, the exit-code mapping, the `SEVERITY` constant set to `'error'`, and the guidance text copied verbatim from the spec; verify `npm run typecheck` and `npm run lint` pass
- [x] 2.2 Add `"duplication": "node scripts/duplication.ts"` to `package.json` scripts; verify `npm run duplication` prints jscpd's report of the 2 existing clones followed by the exact guidance text, and exits 1
- [x] 2.3 Verify each failure path by hand and note the results in the commit message body: `npm run duplication -- src` exits 1 with the usage message; with `PATH` lacking jscpd (e.g. `PATH=/usr/bin:/bin npm run duplication` using an absolute npm/node path) exits 1 with the install command; with `.jscpd.json` temporarily renamed exits 1 naming the file; with `.jscpd.json` temporarily made invalid exits non-zero without guidance; from `src/` as working directory scans the root. Restore every temporary change afterwards and verify `git status` is clean apart from the new script
- [x] 2.4 Verify warning mode: temporarily set `SEVERITY` to `'warning'`, run `npm run duplication`, check the report and guidance print and the exit code is 0; then with an invalid `.jscpd.json` check it still exits non-zero. Set `SEVERITY` back to `'error'` and verify with `git diff`
- [x] 2.5 Run the five gates (`typecheck`, `lint`, `format:check`, `test`, `build`) and commit the script and package.json entry (`build: add npm run duplication`); verify all gates pass before committing

## Workflow follow-up

- The 2 existing clones (`matchMediaStub.ts` in cards/labels testing, the CardDetailPlayground/LabelsPlayground block) are handled in a separate change.
- Archive the change after review.
