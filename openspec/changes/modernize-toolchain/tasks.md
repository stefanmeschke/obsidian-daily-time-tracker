## 1. Plugin code

- [ ] 1.1 Reduce `src/main.ts` to an empty lifecycle and remove the sample code from `src/settings.ts`

## 2. Build

- [ ] 2.1 Add `vite.config.ts`, update the `dev` and `build` scripts, remove esbuild

## 3. Lint

- [ ] 3.1 Configure Oxlint with the Obsidian JS plugin and update the `lint` script
- [ ] 3.2 Remove the ESLint configuration and unused ESLint packages

## 4. Documentation and CI

- [ ] 4.1 Update `AGENTS.md`, `CONTRIBUTING.md`, `README.md` and `openspec/config.yaml`
- [ ] 4.2 Check `lint.yml` and `release.yml` against the new scripts

## 5. Verify

- [ ] 5.1 Run `npm run build` and `npm run lint`, and check each spec scenario
- [ ] 5.2 Confirm CI is green

## 6. Decisions

- [ ] 6.1 Record the significant decisions actually made as ADRs, following `docs/ADRs/README.md`, if there are any
