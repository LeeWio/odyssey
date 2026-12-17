# ENG-20261217 · Selection formatting

2026-12-17 · LeeWio/odyssey · main 1dd20802 · codex/text-menu-formatting

PROPOSED → DISCOVERED → ANALYZED → DESIGNED → PLANNED → IMPLEMENTING

The fixed toolbar hosts the format brush. Inline code and clear formatting
require menus. Move all three to the selection toolbar, keeping block code
available separately. Reuse HeroUI Pro toggles and actions, preserve the
Tiptap command semantics and brush state across selections. Keep the last
five controls together when wrapping. No schema, persistence or API changes.
Check desktop and phone layouts, selection, undo, keyboard and brush reuse.
Revert this change to restore the previous layout.
