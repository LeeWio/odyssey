# ENG-20261204 Category and tag article recovery

A taxonomy detail page first loads the directory and then fetches the selected
term's posts. If directory lookup fails, retrying both queries calls refetch
on an uninitialized article subscription. If just the articles fail, fetching
the directory again is redundant. Retry only failed active reads and use
current-argument results for page counts and article cards during navigation.

Exercise both failures in succession on category and tag routes, count requests,
and verify recovery without page errors. Run existing responsive pagination tests.
Rollback is a revert and needs no migration.
