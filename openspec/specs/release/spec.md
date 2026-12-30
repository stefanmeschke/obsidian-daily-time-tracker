# release Specification

## Purpose

Make sure a drafted release contains a checked, consistent and complete plugin.

## Requirements

### Requirement: Checked release
The release workflow SHALL draft a release only after the full CI passes for the tagged commit.

#### Scenario: Failing tag
- **WHEN** a tag points to a commit with a failing test
- **THEN** no release is drafted

### Requirement: Consistent version
CI SHALL fail when `package.json`, `manifest.json` and `versions.json` disagree or a release file is missing, and the release workflow SHALL fail when the tag differs from the version in `manifest.json`.

#### Scenario: Wrong tag
- **WHEN** tag `1.2.0` is pushed while `manifest.json` says `1.1.0`
- **THEN** no release is drafted
