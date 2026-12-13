# Rich-text Audio Player (EDITOR-2026-12-13-AUDIO)

## Scope and acceptance

Authors can insert audio from the toolbar or slash menu, upload it through the existing media workflow, and edit the title or replace the file from the selected block. Readers can play, seek, change speed, mute, and open the source in the article. Starting another article audio pauses the previous one.

The existing Tiptap audio node stores the source, title, duration, and waveform peaks. The same HeroUI Pro AudioPlayer and Waveform render in the editor and article. While a replacement uploads, the previous clip stays playable. Undo and redo apply to the completed replacement. No MiniPlayer work or Nexus change is part of this task.

## Decisions

- Extract duration and up to 64 peaks in the author's browser. Waveform processing is limited to 12 MiB, 180 seconds, and a 1.5-second budget. Use a neutral seek track when metadata is unavailable.
- Load media on playback. Preserve native audio controls for the server-rendered article and semantic HTML export.
- Persist metadata in JSON and HTML. The existing Markdown conversion warning covers metadata omitted by its audio syntax.
- Allow HTTP(S) and same-origin paths. Keep upload and playback failures recoverable through their respective retry controls.

## Local verification

- **PASS** `bun run preflight`, including 620 unit tests.
- **PASS** Chromium audio tests, article media entrance, and attachment replacement, 7 tests.
- **PASS** iPhone profile in Playwright WebKit, 5 audio tests.
- **PASS** Desktop light and 320 px dark layouts, with 44 px primary touch controls and no card overflow.
- **PASS** `bun run build` against main revision `e8d3cb27`.
- **PASS** `bun audit --audit-level=high` and pinned OpenAPI coverage.

## Review and rollback

Reviewed editor event isolation, undo and redo, replacement failure recovery, draft persistence, reader hydration, audio URL handling, import and export, and the scoped source diff. Browser tests exercised real WAV playback with a fixture server. Real iOS hardware, remote codecs, and system media controls were outside local verification.

Revert the feature PR to remove the enhanced player and authoring changes. Article audio uses the existing node type and requires no database migration.
