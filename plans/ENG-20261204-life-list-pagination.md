# ENG-20261204 Public life list pagination

The public list requested 100 wishes and exposed only its first page, even when
the API reported further pages. Fetch 20 wishes per page and offer previous and
next controls. Keep the server-rendered first page and full-list progress.
Changing either filter starts at the first matching page. A failed later page can
be retried or left using Previous. Verify these paths with a multi-page fixture.
Rollback is a revert and requires no migration.
