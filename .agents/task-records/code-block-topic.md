# CODE-BLOCK-TOPIC-2026-11-28

State: QUALITY_CHECK. Branch feat/code-block-topic. The author originally requested local review and has now authorized commit, push, platform review, and production deployment for the complete code-block topic. Existing table delivery work is clean at306b541; origin/main contains its reviewed squash.

Scope: typography/settings; one text model and migration; editing/history/file lifecycle; shared highlighter with measured bounds; complete regression and ADR. Excludes code execution/IDE/language server. Preserve existing content, unknown languages, whitespace and chrome/frame preferences. Tailwind only, HeroUI MCP before component usage/chrome changes, installed Tiptap3.34 source authoritative. No agents unless explicitly authorized.

Design: ordinary codeBlock remains text*. highlightedCodeBlock becomes a non-atomic container for codeSnippet text* children. Names/language/stable IDs are metadata. Native NodeViewContent owns text and native PM history/search; no textarea mirror. Inactive file visibility derives from plugin state/selection, never duplicated source. Search into a hidden file activates it. Stable file IDs and mapped selections support reorder/delete/undo. Shiki decorations are derived async, version checked, bounded, shared with SSR. Old attrs.snippets migrates in document normalization; HTML wrappers and standard fences retain readable source.

Acceptance: old/current JSON/HTML/Markdown, native find/replace and undo, indentation/IME/paste/CRLF/emoji, file naming/copy/duplicate/reorder/delete and state restoration, readonly/destroy/multiple editors, narrow/theme/forced-colors/reduced-motion, SSR first file and hydration, 1k/10k/50k profiling and50k/2k-line limits. Real devices/assistive technology not claimed without execution. Each batch tracked below with concrete results. User confirmation is the final gate before any Git publication.

## Implementation and review evidence

All five batches implemented locally and reviewed. State: READY_FOR_REVIEW. User confirmation remains required before Git publication.

- Batch 1: shared code metrics, gutter alignment, one padded content surface, compact short code, expandable long code, header-anchored grouped settings, native checkmarks and side submenus. Copy and file switching work with every chrome.
- Batch 2: native codeBlock/codeSnippet text and non-atomic group, deterministic idempotent legacy migration, reserved IDs and malformed metadata normalization, unified insertion/language registry/conversion/SSR. Removed source textarea, global menu provider, redundant language selector and old reading pipeline.
- Batch 3: indentation/selection/Enter/keyboard exit, file add/rename/duplicate/reorder/delete, isolated history, cursor/scroll state, immutable file IDs and identity checks. Isolating file boundaries prevent accidental merging. Native text input maps the current DOM range and writes the result caret explicitly, including when selectionchange is late.
- Batch 4: disposable worker, 100ms scheduling and revision checks, sequential jobs, bounded LRU, shared Shiki and lazy inactive SSR files. Inclusive 50k/2k-line limits and plain fallback retained.
- Batch 5: migration/HTML/Markdown/line-ending/highlighter/lifecycle tests; Chromium and WebKit page/modal/SSR/keyboard/clipboard/narrow/forced-colors/reduced-motion/performance regressions; ADR and this record.

Commands/evidence:

- `bun run preflight`: PASS on 2026-11-29; 106 files/565 tests plus Prettier, lint and TypeScript. Evidence `/tmp/code-preflight-final.log`.
- `ENABLE_RICH_TEXT_TEST_ROUTE=1 NEXT_DIST_DIR=.next-e2e API_URL=http://127.0.0.1:3181 bun run build`: PASS. Stop the serving QA process before every rebuild.
- Final browser config: `/tmp/code-block-topic/regression.config.cjs`, results `/tmp/code-block-topic/regression-results.json`, detailed artifacts `/tmp/code-block-topic/final-results`. Covers the topic plus existing rich-text, Glass and typography suites in both engines. Final result: 75 PASS / 7 FAIL / 0 skipped, with all 24 code-topic scenarios PASS. Evidence `/tmp/code-regression-verified.log`. All seven failures reproduced against baseline HEAD306b541e, as documented below.
- Workstation benchmark: `/tmp/code-block-topic/highlight-benchmark.json`. Warm repeat baseline/new lookup median in ms: 1k 3.44/0.0028, 10k 30.46/0.0139, 50k 129.61/0.0590. Do not compare the cold samples, which share module import caches.
- Corrected submenu side placement passed 3/3 repeated Chromium development runs (`/tmp/code-menu-placement.log`).
- No CSS source files changed; no dependencies added. No Git publication actions performed.

Separate AI self-review (same agent, no delegated reviewer): fixed P1 selection/range/caret ownership, file-boundary merging and stale file targets; fixed P2 duplicate padding, source wrappers/line endings, menu pointer paths and stale highlighter jobs. Standard code-block regression selectors now assert the new header menu and source metrics rather than the removed global language toolbar. No new code-topic finding remains from this review. Real-device/assistive-technology certification remains unperformed.

## Final verification, 2026-11-29

- Production build PASS (`/tmp/code-build.log`), no CSS source edits or dependency changes, `git diff --check` PASS. HEAD is still306b541e; all topic work remains uncommitted.
- Code-topic browser checks: Chromium12/12 and WebKit12/12 PASS, including native text, undo/redo, file operations, search/replace in hidden files, modal, SSR/no-JS, clipboard success/failure, forced colors, reduced motion, narrow viewport, long input and cursor/scroll restoration.
- Full related regression:82 cases,75 PASS and7 FAIL, zero skips. All failures are in WebKit and reproduce on baseline: five Glass backdrop pixel assertions; one existing drag-handle test requests unsupported clipboard-write permission; one table IME test calls Chromium-only CDP. Test requirements were not weakened or skipped. Logs: `/tmp/code-baseline-glass.log`, `/tmp/code-baseline-glyphs.log`, `/tmp/code-baseline-general.log`.
- Baseline comparison used `git archive HEAD` into an isolated temporary source copy, with shared installed dependencies and a temporary Turbopack root adjustment needed to resolve those external dependencies. No baseline source implementation was changed; service3200 stopped after comparison.
- End-to-end input exercise (automation and assertions included, not a pure frame/input latency benchmark): Chromium1k/10k/50k:131/134/209ms; WebKit:152/123/115ms. Source equality verified at every size. JSON attachments are retained in regression-results.json.
- Native code metrics verified in visible preview:14px font,24px source and gutter line height,0px source padding,0px top-alignment difference. Settled screenshot `/tmp/code-block-topic/final-native-editor.jpg`; narrow light screenshot `/tmp/code-block-topic/narrow-light-overview.png`. Regression screenshots include360/768/1440px and both themes.
- Preview for user review: http://127.0.0.1:3198/test/rich-text?preview=highlighted-code . Production-mode QA server3199 also remains available. No PR, commit, push, merge, release or deployment was attempted.

Known limits: no OS-level IME candidate-window, VoiceOver/NVDA or physical touch-device certification. Worker-unavailable clients retain plain editable/copyable source. WebKit may scroll the remembered selection into view when focus returns; file switching itself restores saved scroll before native focus reveal.

## Code Morph extension

State is READY_FOR_REVIEW. The author approved the Code Morph plan. The screenshots guide the distinction between Tabs, Window and None and between inset and solid panels. Odyssey theme tokens and HeroUI controls define the visual treatment. Configuration is accessed from the Bubble Menu shown on code selection. The working tree contains the preceding code block changes.

The latest revision uses one Tiptap Bubble Menu per editor. A caret or block selection anchors the toolbar outside the code window. Files and Settings group the author controls. Tabs retains the sm Segment and copy button. Window has a centered filename, dots, and the sm copy button. None displays only the code surface and optional line numbers. The Bubble Menu provides author file controls in Window and None. The code-only reading layout uses the configured default snippet.

File switching animates in native ProseMirror editing through a bounded lexical range measurement and a temporary aria-hidden overlay. Editing and reading use the same token matcher and playback settings. Reduced motion skips transitions and autoplay. Automatic steps never move the caret away from another editor block and pause while the current code is being edited. The separate code preview action and the demo's read/edit toggle were removed.

Quality evidence for this revision:

- `bun run preflight` passed formatting, lint, TypeScript and 567 unit tests. The production-mode build passed. The final equivalent DOM clip-path update also passed the focused native-animation check. Logs are `/tmp/morph-bubble-preflight-v2.log`, `/tmp/morph-final-build.log` and `/tmp/morph-final-clip-smoke.log`.
- Chromium and WebKit production-mode code, rich-text typography and syntax regressions passed 50/50. Logs are `/tmp/morph-final-regression.log` and `/tmp/morph-final-general.log`. The test coverage includes modal placement, native file switches, real moving tokens, exact copy, reduced motion, narrow windows, settings persistence and non-looping playback.
- At 390px and 1280px the selected toolbar was 10px above the code window's top edge. Screenshots are in `/tmp/odyssey-code-morph/`. Bubble Menu geometry and reduced-motion behavior are also asserted by the browser suite.
- Open the editor sample at http://127.0.0.1:3198/test/rich-text?preview=code-morph. Work remains local pending the author's explicit confirmation for publication.

## Adaptive panels and final toolbar polish

- Tabs measures the current snippet in editable and reading views. Switching retargets the actual panel height and token positions. Window retains the explicit stable-height preference. Reduced motion applies immediately. Interrupted resize returns to the natural content height.
- The selection toolbar puts language, focus, appearance, typography and playback in separate HeroUI controls. File actions are grouped. Focus applies to the source selection or caret line and can be undone. Existing saved marks are preserved.
- Long files use a short folded excerpt, a subtle gradient from the code surface, and a centered HeroUI action. The source remains scrollable in editing. Expansion and collapse animate the viewport and respect reduced motion. Explicit light and dark code styling applies to controls and plain source before syntax tokens arrive.
- Desktop Chromium and 390px WebKit visual inspection covered the toolbar, appearance panel, typography and colors, the light folded state, and expansion. Screenshots are in `/tmp/odyssey-code-morph/`. Build and local API contract coverage passed. Preflight passed with 568 tests.
- Browser regressions exercise persisted settings, direct multi-line focus and undo, folded code, adaptive heights in editor and reader, keyboard selection restoration and the editor modal in both engines.
- Re-reviewed the final source and tests against base `281216a6`. Follow-up fixes cover overlay contrast, private editor selection restoration after reflow, page-scroll menu positioning, and selection clipping in browser tests. The topic makes no backend, dependency, configuration or production data changes. No real-device or screen-reader certification was performed.

## HeroUI color controls

The latest local revision uses HeroUI Pro CellColorPicker for accent, surface and text. It distinguishes inherited and saved values, supports native hex input and preserves focus when a color is reset. Audited the Widget, Segment, menu and form controls against HeroUI MCP docs and CSS. Inset uses the native Widget geometry. Solid overrides only the geometry needed to join its interior to the shell. The previous per-block corner setting falls back to Widget defaults.

Production build, preflight with 568 unit tests, and 56 Chromium and WebKit cases passed. Color entry, persistence, keyboard dismissal and reset are covered. Visual checks used 390px WebKit in the light site theme and 1280px Chromium in the dark site theme. The previous release v1.276.0 is live at revision `97dcf85b`. The color-control revision is local.

## Color alignment and persistent syntax decorations

CellColorPicker now uses HeroUI's centered placement and a native icon button beside the hex field. The browser regression measures the horizontal center and input-row alignment, then verifies save, reload, and reset.

ProseMirror maps existing syntax decorations through transactions. The worker schedules only new source and language pairs, and accepts results at current positions for matching immutable text. Unaffected code stays colored during prose or code edits. The new browser regression reproduced the highlight loss before the fix and passed after it in Chromium and WebKit.

Preflight passed with 568 unit tests. The production-mode build and 58 scoped browser cases passed. The local preview is current at http://127.0.0.1:3198/test/rich-text?preview=code-morph.
