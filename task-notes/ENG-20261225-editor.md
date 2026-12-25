# ENG-20261225 · Writing and recovery

Odyssey, 2026-12-25. Clean main and origin/main at 6b20d812. Verified GitHub
default branch, pull request and checks required, @LeeWio owns changes.
No open PR on discovery. Work in feature/editor-1225, transfer reviewed
patches to a separate server checkout for commits and pushes. Use the existing
PR template and CI, release and deployment workflows. Both AGENTS files apply.

PROPOSED → DISCOVERED → ANALYZED → DESIGNED → PLANNED → IMPLEMENTING

1. Protect restored drafts from undo, keep pending changes in account-scoped
   IndexedDB records, never overwrite newer revisions silently. Exercise reload,
   abrupt close, conflict, lost connectivity, explicit discard and denied storage.
   Make HeroUI the sole owner of the native code node.
2. Compare long documents without quadratic work, show readable conflicts,
   group publication checks and preview the reader without replacing the editor.
3. Improve links, citations, private notes and selective Chinese typography.
4. Expand reusable snippets, galleries and technical content.
5. Verify keyboard, narrow screens, accessibility, performance and interchange.

Preserve Tiptap 3.34 JSON, article settings and static rendering. Avoid AI
and live collaboration. Keep UI-only data outside the body. Prefer existing
nodes for portable content. Roll back by reverting the PR, retaining unsynced
local records for recovery. No production data removal.

## QUALITY_CHECK → READY_FOR_REVIEW

- Restored content is outside undo history. Recovery is debounced, per browser,
  author, document and session. It keeps the original server revision until
  resolution, including across repeated tab loss. Storage denial leaves remote
  autosave available. Incomplete uploads require the original files again.
- History and conflict views share bounded paragraph and token comparisons,
  including unambiguous block moves, formatting and media. Reader preview uses
  the article body and restores the selection. Settings list publication issues.
- References are ordinary links with validated optional anchors. Notes and
  goals stay local. Search uses the existing public search operation. Snippets
  and templates move between browsers by validated JSON import and export.
- Galleries use image columns. Diagram source, example charts, timelines,
  tabbed code and plain file trees use existing code nodes. Image adjustments
  upload a WebP copy. DOCX handles text, basic marks, headings and simple tables.
  Lists flatten and media, URLs and complex layouts do not round-trip.
- Updated parse5 and es-toolkit to clear two high dependency advisories.
  No server migration, new API, CSS file or change to article title ownership.

### Local evidence

- PASS `bun run preflight` including 656 tests across 122 files.
- PASS `bun run build` including all 49 generated pages.
- PASS `OPENAPI_FILE=contracts/nexus-openapi.operations.json bun run api:coverage`
  with 334 matched operations. PASS `bun audit --audit-level=high`.
- Chromium at 127.0.0.1 port 8895 with simulated APIs. 173 of the first 180
  cases passed. The Glass menu passed in isolation. All six caption cases
  passed at 360, 768 and 1440 px in both colors after restoring the 14/24
  caption style. Five recovery tests and both additional checks for repeated
  recovery and issue navigation passed. Re-run with
  `bunx playwright test --project=chromium 'tests/e2e/(editor-.*|rich-text.*|highlighted-code-block|article-revisions)\.spec\.ts' --workers=2`.
  Record final browser and CI status on the PR.
- Reviewed Chinese Glass dark at 360 px and English Glass light at 1280 px,
  including the tools, notes and preview. Exercised reduced motion and a
  simulated soft keyboard. Physical iOS Safari and desktop Word remain untested.
- Single-character CJK changes stayed local at 1,500, 5,000, 10,000 and
  50,000 characters. Median diff time at 50,000 was 7.63 ms over 20 local
  Bun runs. This measures the diff function only.

Recovery depends on IndexedDB and a successful initial server read. Backup writes
can lag the latest keystroke. No background device sync for snippets or notes.
Large rewrites can use a coarser diff. File trees are editable text and tabs
hold code. The preview uses the reader body without site navigation or a TOC.

## PR_OPEN → AI_REVIEW

PR #370 into main. All 182 cases passed in the combined Chromium rerun.
The subsequent WebKit touch review at 390 px showed the code menu could cover
the introduction and primary toolbar. A failing Chromium regression confirmed
the overlap. Constrain flipping to the editor content and reposition when the
selected block changes size. The regression and a WebKit touch replay passed,
including a late-loading Mermaid diagram. See the PR for checks on the new head.
