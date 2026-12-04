# ENG-20261204 Recover from a temporary wish detail failure

When the initial server read is unavailable the browser fetches the public wish.
A 503 previously showed the same message as a private or missing wish and left
the visitor without a retry action. Distinguish access and removal responses
from recoverable errors. Retry the current number in place and provide a single
keyboard-accessible link back to the list. Verify a failed request followed by
success and a separate confirmed 404 with Playwright. Revert to roll back.
