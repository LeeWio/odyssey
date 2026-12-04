# ENG-20261204 Public content performance

Readers browsing authors and subscribers fetching RSS need article metadata. The
same applies to Chronicle's recent-post fallback and the comment dashboard's
article selectors. These paths previously fetched complete articles. The public
Nexus digest supports their fields and uses the same default publication order.

## Acceptance

- Preserve ordering, identifiers, display fields and RSS failure recovery.
- Read digests on these paths. Leave full-detail consumers with their existing
  contract, including taxonomy cards with viewer-specific reading-list state.
- Publish complete author totals after pagination. On navigation stop scheduling
  pages and allow any shared in-flight query to finish.
- Preserve localized values and search command identity, group priority and ties.
- Exclude VAE and Christmas assets, routes and entry points.

## Evidence and rollback

On December 4 the two public endpoints returned the same 24 articles for page
zero, size 50. Uncompressed JSON measured 1,238,686 bytes for details and 28,872
bytes for digests. Identifiers, order, author names, avatars, titles, summaries,
slugs, view counts, publication dates and categories matched.

Use the catalog, localization, command search and RSS unit tests plus the search
and Chronicle browser journeys. Verify the author directory at mobile and desktop
widths. Rollback is a revert of the change. No migration is required.
