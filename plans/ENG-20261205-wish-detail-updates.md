# ENG-20261205 Reflect successful edits on public wish details

The detail view skipped its public query whenever the server supplied the
initial wish. An administrator could successfully complete a wish or add a public
note while the page kept showing the original state. Keep the public query active
for editors so mutation invalidation refreshes the displayed wish. Keep the
server-rendered fast path for readers. A failed save leaves the note available
for retry. The note form remains available after completion and confirmation uses
the existing mutation notification. Verify with local fixture writes.
