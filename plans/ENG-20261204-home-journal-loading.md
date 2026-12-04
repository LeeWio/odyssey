# ENG-20261204 Home training journal loading

At 390 × 844 the journal began 2,156 pixels below the top of the fixture home
page. Opening the page still fetched the fitness journal before scrolling.
Preserve its heading, description and anchor in the initial HTML. Load the
interactive journal and start its viewer-appropriate query when its placeholder
approaches the viewport, using the same 400-pixel margin as other home sections.

Verify initial request suppression, scrolling, failed-request recovery and the
loaded content with the home training journal Playwright test. Preserve direct
fragment navigation and the existing fallback for browsers without
IntersectionObserver. Rollback is a revert with no data migration.
