# Code blocks: source ownership and presentation

Status: locally implemented and verified, user review pending (2026-11-29).

Code source is ProseMirror text, not an opaque attribute array. Ordinary `codeBlock` and grouped `codeSnippet` share language/typography/highlighting conventions. `highlightedCodeBlock` is a container; its children store source as text and file IDs/name/language as metadata. Existing atom JSON migrates before schema loading. Group HTML remains distinguishable, whitespace-preserving and safe; Markdown exports standard fences for single code and a lossless HTML group for multiple files.

The contenteditable NodeViewContent owns edits, selection and history. HeroUI owns file controls, settings, dialogs and focus. Derived plugin state owns the active file and temporary mapped cursor state. Selecting a search result activates the containing file. Settings never retain an unchecked positional callback. No independent textarea/CodeMirror history or duplicate source exists.

Shiki is a token provider shared by native editing decorations and server previews. Tokens never enter saved content. Async results are accepted only for the current text/language and live plugin view. Unknown language, errors and size limits yield readable plain code. Bounds remain50,000 characters/2,000 per logical line; caching/scheduling is bounded and measured rather than hiding source updates.

Generic prose formatting cannot override widget-local code metrics. Editor and reading use one monospaced line-height/tab-size/padding contract. Copy is independent of chrome. Layout and playback are presentation metadata. Segment keeps the compact snippet selector. Window uses a title bar with centered filename and copy. None displays the source and optional line numbers inside its frame.

No persistence migration is run automatically against production. Document conversion is deterministic/idempotent and covered with old fixtures. No commit/push/deployment before explicit user confirmation. Rollback during local review is a scoped reverse diff, preserving user content.

## Editing contract

- Only the ProseMirror root is an editing host. Each file's PM-owned contentDOM is a block `pre`; React owns the adjacent gutter and controls. No textarea, secondary source state, nested editor history, or inline formatting wrapper owns source.
- Plain `beforeinput` reads the actual DOM range through `posAtDOM`, then writes source and the resulting caret in one text transaction. This handles selectionchange arriving after beforeinput. Composition stays with native PM; shortcuts ignore composition.
- Tab inserts two spaces; Shift+Tab removes up to two leading spaces or one tab from selected lines. Enter and Shift+Enter carry indentation. Escape returns to settings. Ctrl/Command+Enter exits a group into a paragraph. Ordinary blocks retain native triple-enter exit. File nodes are isolating, so Backspace/Delete cannot silently merge neighboring files.
- File selection remains transient, with stable IDs, mapped anchor/head and a bounded scroll-position map. Switching controls retains control focus; returning focus to the editor resumes the remembered selection. Add/duplicate/reorder/delete and metadata changes have separate history boundaries. The final file is retained; ordinary empty blocks can still exit through native editing.
- Both outer node identity and selected file identity are checked before delayed menu/dialog writes. Readonly/destroyed editors reject writes; file dialogs close on file identity changes. Each editor receives fresh extension storage and a disposable worker.

## Display and accessibility

Custom colors use HeroUI Pro CellColorPicker and HeroUI color input controls. The picker is centered on its settings row, with a reset button beside its hex input. An empty color follows the active code theme. Inset uses Widget's native spacing and radii. Solid removes the inner separation to join the panel to the surrounding Widget shell. The shell controls the visible corners.

Editor and reader default to 14px mono, 24px line height and two-space tabs. The Widget content provides 16px padding and the gutter and source share the vertical viewport. Content taller than the configured threshold scrolls vertically within a folded viewport. Tabs and Window support explicit expansion, with a gradient across the bottom of the excerpt and a centered control. Fold and unfold reuse the measured height transition and respect reduced motion. Long lines scroll horizontally.

Each editor has one code Bubble Menu. Tiptap selection identifies the outer block for both a block selection and a caret inside its source. The toolbar anchors to the selected block. It groups file actions and gives language, focus, appearance, typography, and playback their own controls. Applying focus derives line ranges from the source selection and preserves undo history. Editor metadata writes recheck the selected block and file identities. Escape moves from the source to settings in the same editor.

Copy uses HeroUI small buttons in Tabs and Window. The editor exposes copy and file switching in the Bubble Menu for None. Window also uses the editor menu for file switching. In reading, None displays its default snippet without playback controls. Window uses the configured default snippet and can advance when autoplay is enabled. Segment keys follow file IDs and `aria-controls` associates them with a named code region.

Explicit editor file switching measures lexical ranges in the native text and draws a temporary, aria-hidden overlay. The same token matcher powers reading transitions. The policy bounds work to 8,000 source characters and 500 tokens and falls back to a short fade for larger snippets. Reduced motion disables transitions and autoplay. Playback is scoped to the visible window and pauses while its source is being edited. The editing surface remains the single source of text, selection and history.

Tabs size to the current snippet in both the editor and reader. On a switch, Motion interpolates the existing viewport from its rendered height to the new natural height and returns layout to auto afterward. A new switch starts from the height already on screen. This moves following document content with the window while preserving text metrics. The stable-height setting applies to Window chrome.

Presentation settings, filenames and focus ranges round-trip in JSON, HTML and Markdown. The code window provides its animation directly on the editing surface. OS-level IME candidate windows, VoiceOver/NVDA and real-device touch require manual verification.

## Highlighting budget

One Shiki core/registry handles SSR, lazy reading files and editor workers. Limits are inclusive: 50,000 UTF-16 code units total and 2,000 per logical line. Unknown languages, worker/module failures, unsupported workers and excessive input render plain text; they never alter source or disable copying.

A worker belongs to an editor view and terminates on destruction. ProseMirror maps installed decorations through document changes so typing keeps existing code colors. Requests are debounced for changed code and processed sequentially. A result applies to the current positions of blocks that still share the exact source and language. The LRU stores at most 24 entries/200,000 source characters and merges concurrent identical requests. Source/language determine the key; both themes are in the same token result, so theme changes do not touch the document.

SSR highlights the configured initial file. Inactive files carry source metadata and highlight when selected. The initial server panel remains identical during hydration. A highlighter benchmark is in `/tmp/code-block-topic/highlight-benchmark.json`; direct first-pass tokenization of 50k remains roughly 123ms on this workstation, so moving that work off the input thread is the material editing change. Repeated cached 50k lookup is about 0.059ms versus about 130ms baseline tokenization. These are highlighter timings, not claims of whole-editor rendering latency or universal 60fps. Cold-engine samples in that file share module caches and are not a fair cold-start comparison.

## Compatibility and release boundary

JSON import, restored drafts, HTML conversion, server reading and editor initialization all pass through code normalization. Group source always wins over stale legacy attributes. HTML carries a derived line-ending pattern when necessary, so HTML parser newline normalization cannot discard CR/CRLF; Markdown uses numeric newline escaping in metadata-bearing HTML. Simple single files use safe fences (longer than embedded backticks), while named/styled single files and groups use lossless HTML.

Editor character/word statistics now include all code as native text. The existing article reading estimator follows the same text traversal; no separate prose-only reading-time policy is introduced by this topic.

This is a schema change: an old atom-only frontend cannot edit newly saved child-node documents safely. A future release must refresh older editor clients. Reverting application code after new-format content is saved would also require a reverse content export; a Git revert alone is not a data rollback. No production persistence migration, commit, push, release or deployment is authorized in this local review stage.
