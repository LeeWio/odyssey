# HeroUI Pro theme selection refactor (THEME-2026-12-13)

## Objective

Replace the pre-1.1 HeroUI Pro theme CSS generation and blocking initializer with the scoped theme imports shipped in `@heroui-pro/react` 1.1.0. Keep `next-themes` responsible for light, dark, and system mode, and keep the selected Pro variant on the root `data-theme` attribute.

## Scope

- Upgrade `@heroui-pro/react` to `^1.1.0`.
- Import Brutalism, Glass, and Mouve directly from the package.
- Remove the theme CSS scoping generator, generated stylesheet, and custom blocking initializer.
- Keep server cookie initialization and client `ThemeRootSync` synchronization.
- Update theme architecture notes and browser fixtures to exercise `data-theme` scoping.

## Verification

- PASS: `bun run typecheck`
- PASS: `bun run build`
- PASS: `bun run test:unit lib/theme.test.ts`
- PASS: `bun x eslint . --max-warnings 0 --ignore-pattern '.next-*'`
- PASS: targeted Prettier check for changed source, tests, styles, and architecture docs
- PASS: `bun x playwright test tests/e2e/design-foundation.spec.ts --project=chromium --grep "reading supports every theme"`
- PASS: `bun x playwright test tests/e2e/footer.spec.ts --project=chromium --grep "theme settings"`
- FAIL: `bun run test:unit` has four pre-existing React duplicate-instance failures in `features/moment/components/card/card-footer.test.ts`, originating from Iconify's hook render.
- N/A: production commit, push, PR, release, and deployment were not requested. The current checkout follows the repository instruction to keep those operations on the production server.
