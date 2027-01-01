# Tasks

## 1. Settings

- [ ] 1.1 Store weekly time, kind, spread and weekdays per activity; remove global hours and working days
- [ ] 1.2 Edit them in the settings tab with validation, with integration tests

## 2. Calculation

- [ ] 2.1 Compute shares, week figures and balances per activity, with unit tests
- [ ] 2.2 Read and write `activities-off`; stop reading `day-off`

## 3. Panel, command and API

- [ ] 3.1 Replace the global week and balance in the panel with per-activity figures and free marks, with integration tests
- [ ] 3.2 Replace "Toggle day off" with "Toggle free day", with integration tests
- [ ] 3.3 Add the bulk action to the panel and as "Set free period", with integration tests
- [ ] 3.4 Update the API, `docs/api.md` with its examples, and the README, with tests

## 4. Vault cleanup

- [ ] 4.1 Add the `vault:remove-day-off` mise task, with tests against a temporary vault, and document it in the README

## 5. Wrap-up

- [ ] 5.1 Update the project context in `openspec/config.yaml`, which still says booking time is not built
- [ ] 5.2 Record the significant decisions actually made as ADRs in `docs/ADRs/`, superseding 0012 if needed
