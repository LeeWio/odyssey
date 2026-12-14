# Rich-text extension architecture refactor

- Requirement ID: RICH-TEXT-ARCH-2026-12-14
- Scope: Refactor `components/rich-text/` around explicit editor, reader, conversion, and host schema kits. Remove obsolete aggregate schema entry points. Keep the current JSON schema as the only supported format.
- User intent: Align the rich-text editor with Tiptap and Tiptap extension-development best practices and improve the module and directory boundaries.

## Acceptance criteria

- Editor-only extensions and reader-only extensions are registered through separate kits.
- Conversion and host schema consumers use explicit, stable entry points.
- Pure schemas do not import React or NodeView code.
- Each conversion call creates isolated extension instances.
- File paste validation covers supported URL-bearing media and cleans up failed uploads.
- Existing rich-text unit and focused browser coverage passes.
- The patch is reviewed, merged, deployed, and verified against the production health and rich-text smoke paths.

## Known limitation

HeroUI Pro `RichTextEditor` currently registers `StarterKit` internally. The project code block extension remains registered because its NodeView, highlighting, and persisted attributes are required, so the browser can log a duplicate `codeBlock` extension warning until the upstream component exposes a way to configure the built-in kit.

## Verification record

- Focused unit tests: PASS, 27 files and 169 tests.
- Focused browser scenarios: PASS for schema reading, revision history, audio playback and no-JS fallback, nested tasks, and code-language persistence.
- `git diff --check`: PASS.
- Typecheck: BLOCKED by existing `.next-design/dev/types/validator.ts` generated-route errors outside this change.

## AI self-review

- Review base: `606c5911`, head: local working tree on `refactor/rich-text-extension-boundaries`.
- Scope: all rich-text extension, reader, conversion, paste, article-reader, and focused E2E changes in this patch.
- Review result: no P0-P2 findings. The new kits keep editor-only plugins and NodeViews out of conversion schema consumers, isolate mutable extension construction, preserve the current JSON format, and clean failed media insertion state. The known duplicate `codeBlock` warning is a P3 upstream integration limitation documented above.
- Untested area: full repository preflight cannot complete because generated `.next-design/dev/types/validator.ts` references a missing existing route module. Production deployment remains gated by GitHub CI and the production environment approval.
