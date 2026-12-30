## 1. Spike

- [x] 1.1 Add Vitest and `obsidian-integration-testing` with a smoke test that passes locally
- [x] 1.2 Make the smoke test pass in CI without a display

## 2. Setup

- [x] 2.1 Configure the unit and integration projects and the `test` script
- [x] 2.2 Run the integration tests against the latest Obsidian, with `minAppVersion` raised to it

## 3. Rules

- [x] 3.1 Add to `openspec/config.yaml` and `AGENTS.md`: every spec scenario about plugin behavior has an automated test, unit tests only for algorithms and business logic
- [x] 3.2 Document running the tests in `CONTRIBUTING.md`

## 4. Verify

- [x] 4.1 Confirm a deliberately failing test fails CI, then remove it

## 5. Decisions

- [x] 5.1 Record the significant decisions actually made as ADRs, following `docs/ADRs/README.md`, if there are any
