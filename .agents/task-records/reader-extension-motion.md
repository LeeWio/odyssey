# READER-MOTION-006

## Requirement

Restore complete entrance motion for public reading blocks, including tables,
highlighted code and columns. Verify a structured article through the actual
`/single/[slug]` route at desktop and mobile widths. Capture block order,
intermediate painted styles, completion, interaction and scroll performance.

## Diagnosis and implementation

The static reader already selected each extension's outer surface. A code
descendant caused the whole selected surface to use the stationary code profile,
including enclosing columns. All blocks entering on the same scroll frame also
started together. The existing tall-block fallback faded without any travel.
A 4× CPU trace found a 159 ms main-thread task while Shiki loaded the next file's
Python grammar. The task reproduced with reduced motion.

Keep one native animation per semantic surface. Extend the existing 16 px
travel to code and its enclosing surfaces. Above two viewport heights, pair
travel with the existing short fade and omit the full-surface blur. Start
ordinary batches with up to 34 ms between units and cap the delay at 68 ms even
during consecutive scroll frames. Schedule on the document timeline so a slow
frame cannot reorder neighboring batches. Keep the established opening cadence and
viewport trigger. Hold the current painted position through a pointer press so
an animated code tab can receive its click. Keyboard and navigation settlement,
reduced motion and unmount still clear animations. Reuse the syntax worker
for secondary files across a reading document, retaining the server-highlighted
initial snippet.

Add a fixture with headings, prose, a table, tabbed syntax-highlighted code,
columns, a disclosure and a captioned image. Check nested code in a column
through the existing nested fixture. The rollout can be reverted with one
code-only PR revert.

## Verification

- Baseline `dd7c3156`. Both production builds used the same fixture API and the
  public `/single/entrance-field-notes` route.
- `bun run build` passed. `bun run preflight` passed formatting, lint, type checking
  and all 608 unit tests.
- `bun run test:e2e tests/e2e/article-entrance.spec.ts tests/e2e/article-mobile.spec.ts tests/e2e/article-reading-list.spec.ts`
  passed all 44 tests against the production build. The edge press on the code
  tab and published code height transition passed six runs across three repeats.
- Manually scrolled the preview and switched to the Python report tab. Checked
  table, code, columns and disclosure at desktop and 390 px viewport widths.
- Chromium logged one completed entrance per block, in order, at 1440 px and
  390 px in both scroll modes. In the desktop burst, one pair first changed on
  the same sampled frame. The document timeline still scheduled each start in
  order. The animation cleared its styles and left no pending or active blocks.
- Table, highlighted code and columns at 0, 55, 150 and 680 ms matched the same
  curve at both widths. Their 16 px translation, 0 opacity and 7 px blur start
  resolved at 0 px, 1 opacity and 0 px blur, with intermediate states recorded.
- Separate Chromium frame captures, three runs per width and mode, held normal
  scroll P95 at 16.8 ms. In the 4× CPU fast scroll, the median P95 fell from
  166.7 to 33.3 ms at 1440 px and from 150.0 to 16.8 ms at 390 px. The six
  sampled 50 ms or longer main-thread tasks fell to zero. The focused 159 ms
  grammar load no longer ran on the page main thread.
- WebKit completed the same 14 units per scenario in order, with three adjacent
  pairs first changing on the same sampled frame during fast scrolling at each
  width. Local headless WebKit fast-scroll median P95 fell from 109 to 82 ms
  at 1440 px and from 89 to 66 ms at 390 px.

## Self-review

Reviewed the motion lifecycle, pointer and focus interactions, streaming and
no-JavaScript output, worker disposal, fixture isolation and changed assertions.
No blocking findings. Browser measurements use local fixture data and emulated
viewports. Native iOS hardware and live production are outside these measurements.
