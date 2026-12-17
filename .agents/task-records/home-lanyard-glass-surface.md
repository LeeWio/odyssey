# Home lanyard full-width and glass surface

- Requirement ID: REQ-2026-12-17-home-lanyard-glass-surface
- Date: 2026-12-17
- Scope: Keep the homepage lanyard stage viewport-wide so swinging side cards are not clipped, and give both faces of each lanyard card a theme-aware HeroUI surface with enough contrast in the glass theme.
- Acceptance criteria:
  - The lanyard stage uses the full viewport width while the internal card sizing remains unchanged.
  - Lanyard front and back cards use HeroUI semantic surface styling and preserve theme switching.
  - Glass dark cards retain the configured backdrop blur and are visibly separated from the page background.
  - Desktop and mobile lanyard interactions remain functional without horizontal page overflow.
- Implementation:
  - Updated the lanyard wrapper to use `w-screen`, centered viewport positioning, and visible overflow.
  - Updated both lanyard face cards to `variant="secondary"` so HeroUI supplies the theme-aware surface treatment.
- Verification:
  - `PLAYWRIGHT_BASE_URL=http://127.0.0.1:3197 bun x playwright test tests/e2e/home-lanyard.spec.ts --project=chromium`
  - Result: 5 passed.
  - `git diff --check`
  - Result: passed.
- Rollback: Revert the dedicated fix commit. No persistent data or migration is involved.
