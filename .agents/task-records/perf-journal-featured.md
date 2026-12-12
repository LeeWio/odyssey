# PERF-003: defer journal featured stories

Status: READY_FOR_REVIEW. The public journal should avoid fetching its lower featured
stories during the initial server render and browser viewport. Keep the existing
featured section, filters, pagination, cache behavior and retry path intact.

## Acceptance

- `/single` server rendering requests the latest digest without the featured page.
- A cold `/single` browser visit makes no featured request while the lower
  journal content is outside the viewport margin.
- Approaching the lower journal content makes exactly one featured request with
  `page=0&size=8`, and the existing featured links remain available.
- Filtered and paginated journal views do not start the featured query.

## Design and rollback

Pass `featuredSize: 0` from the journal route and make the shared server loader
return `featured: null` for non-positive sizes. Gate the client featured query
on the existing lower-content `IntersectionObserver` signal. Rollback is a
revert of this change with no data migration.

## Verification

- `bun run preflight` passed before the focused browser regression was added.
- `bun run build` passed on the candidate production build.
- `bun run test:e2e tests/e2e/journal-redesign.spec.ts` passed 5 tests,
  including the deferred featured-request assertion.
- The performance comparison is recorded in
  `docs/05-architecture/performance-optimization.md` under PERF-003.
