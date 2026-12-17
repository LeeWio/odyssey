# ENG-20261217 · Long-form writing

2026-12-17 · Odyssey · LeeWio/odyssey · clean main and origin/main at 39ddc192.
Local implementation in codex/longform-tools. The only existing open PR was
the release PR. Main requires a PR and checks. @LeeWio owns the code.
Follow both AGENTS files, the design guide and the PR template. Transfer
only the reviewed patch to the server for commits and pushes.

## Scope and acceptance

- Focus and typewriter modes keep keyboard and touch controls accessible.
- Organize complete sections and adjacent top-level blocks with one undo
  per action. Heading anchors survive moves. Folds stay out of the document.
- Copy presentation without copying links. Count Chinese and English in
  the document and selection. Restore the caret only in matching articles.
- Insert four templates and reusable local selections through existing
  insertion controls. Preview Chinese spacing and punctuation before applying.
- Preserve Tiptap 3.34 JSON, HeroUI Pro 1.1 host, reader and draft APIs.
  Keep document tools opt-in and scoped to the editor. No backend migration.
  Validate stale targets, pending files, IME, narrow screens, themes, read-only
  sessions and undo. Revert the PR to roll back. Local keys may be ignored.

## Workflow

PROPOSED → DISCOVERED → ANALYZED → DESIGNED → PLANNED → IMPLEMENTING
Local gates include formatting, ESLint, TypeScript, Vitest, targeted Playwright
and build. GitHub CI, security, reviews and deployment remain separate gates.

## Local quality check and AI review

- PASS — `bun run preflight` including 119 test files and 642 tests.
- PASS — `bun run build` and `git diff --check`.
- PASS — Playwright Chromium with the configured single worker, 42 tests
  across rich-text-longform, rich-text-writing-tools, rich-text-suggestions,
  rich-text-lifecycle, editor-draft, rich-text and editor-placeholder.
- Checked Chinese dark and English light layouts between 320 and 1280 px.
  Corrected narrow stats clipping and switch layout. Verified typing, resize,
  section drag and undo, selection, snippets, typography and draft recovery.
- AI review covered the change from 39ddc192, including selection boundaries,
  scoped browser storage, schema validation, clipboard reuse and cleanup.
  No new blocking findings. No production or physical-device verification.
- Parallel stress runs exposed an intermittent Escape failure in the existing
  block menu test (rich-text.spec.ts line 142). It reproduced against unmodified
  main. The pre-existing codeBlock and PressResponder console warnings were also
  present on both builds. The new writingFolds extension registered once.
