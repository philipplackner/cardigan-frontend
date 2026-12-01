# web-duplication-check Specification

## Purpose
Defines the terminal command that checks the web client for duplicated code with the jscpd CLI installed on the machine, and how it reports findings so that agents can act on them. It covers tooling only and is not a commit gate.

## Requirements

### Requirement: jscpd must be usable
`npm run duplication` SHALL first check that `jscpd` is on the PATH and that `jscpd --version` exits 0. Any version is accepted. If the check fails, the command SHALL exit non-zero without scanning and print that it needs jscpd and that it can be installed with `curl -fsSL https://jscpd.dev/install.sh | bash`.

#### Scenario: jscpd not installed
- **WHEN** a developer runs `npm run duplication` and `jscpd` is not on the PATH
- **THEN** the command exits non-zero and prints that it needs jscpd and the install command `curl -fsSL https://jscpd.dev/install.sh | bash`

#### Scenario: jscpd not working
- **WHEN** `jscpd` is on the PATH but `jscpd --version` exits non-zero
- **THEN** the command exits non-zero with the same message and no scan runs

#### Scenario: Any version
- **WHEN** `jscpd --version` exits 0, whatever version it reports
- **THEN** the command continues with the config check

### Requirement: Root config must exist
The command SHALL exit non-zero without scanning when `.jscpd.json` does not exist at the project root, and print a message naming the missing file.

#### Scenario: Config missing
- **WHEN** jscpd is usable and `.jscpd.json` is missing at the project root
- **THEN** the command exits non-zero, names `.jscpd.json` at the project root as missing, and no scan runs

### Requirement: Fixed scan at the project root
The command SHALL always run jscpd with the project root as working directory and the root `.jscpd.json` passed explicitly as the config, whatever directory it was started from. It SHALL accept no arguments.

#### Scenario: Started from a subfolder
- **WHEN** a developer runs `npm run duplication` from a folder inside the project
- **THEN** jscpd scans with the project root as working directory and the root `.jscpd.json`

#### Scenario: Extra arguments
- **WHEN** a developer runs `npm run duplication -- src/features`
- **THEN** the command exits non-zero with a usage message saying it takes no arguments, and no scan runs

#### Scenario: Broken config
- **WHEN** `.jscpd.json` exists but is not valid
- **THEN** the command exits non-zero instead of scanning with default settings

### Requirement: Findings are errors by default
The command SHALL have one severity setting in the script with the values error and warning, set to error. In error mode, clone findings SHALL make the command exit non-zero. In warning mode, clone findings SHALL still be printed with the guidance, and the command SHALL exit 0.

#### Scenario: Clones in error mode
- **WHEN** the severity is error and jscpd finds at least one clone
- **THEN** the command prints jscpd's report and the guidance, and exits non-zero

#### Scenario: Clones in warning mode
- **WHEN** the severity is warning and jscpd finds at least one clone
- **THEN** the command prints jscpd's report and the guidance, and exits 0

#### Scenario: No clones
- **WHEN** jscpd finds no clones, in either mode
- **THEN** the command exits 0 and prints no guidance

### Requirement: Other failures always fail
A jscpd failure that is not about clone findings, such as a broken config or a crash, SHALL make the command exit non-zero in both modes, without the guidance.

#### Scenario: Crash in warning mode
- **WHEN** the severity is warning and jscpd fails for a reason other than clone findings
- **THEN** the command exits non-zero and prints no guidance

### Requirement: Guidance for agents on findings
When jscpd finds clones, the command SHALL print this text after jscpd's report, unchanged:

#### Scenario: Guidance text
- **WHEN** jscpd finds at least one clone
- **THEN** the command prints, after jscpd's report:

  ```
  jscpd found duplicated code. Check each clone above and decide:
  1. Real duplication: a code smell or architectural problem. A future change to this code would have to be made in every copy, and someone would have to remember all of them. Remove it: extract the shared code and use it from every place.
  2. Intentional duplication: the copies only look alike and are expected to change independently. Only treat a clone as intentional once you and the user agree on it, or you are certain and say so in your summary. Then add the files of every copy to the "ignore" list in .jscpd.json so jscpd skips them from now on, and state why the duplication is intentional in your summary and in the commit message.

  Before writing a new helper, look for existing utilities and shared files in the project that already cover this code, and use them instead. Look in src/core first (utils, ui, api, i18n). Features never import each other: code a second feature needs moves to core instead of being copied.
  ```

### Requirement: The root config owns detection settings
`.jscpd.json` at the project root SHALL be tracked in git and SHALL hold every detection setting (paths, formats, ignores, sizes, mode). It SHALL NOT set a `threshold`, so that pass or fail depends only on whether clones are found and on the severity setting.

#### Scenario: Ignored file
- **WHEN** a file is listed in the `ignore` list of `.jscpd.json`
- **THEN** the file is not scanned and no clone involving it is reported

#### Scenario: Low duplication percentage
- **WHEN** jscpd finds a single small clone in error mode
- **THEN** the command fails because a clone was found, not because of a percentage
