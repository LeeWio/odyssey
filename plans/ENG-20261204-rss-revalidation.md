# ENG-20261204 RSS conditional requests

Public RSS readers received the entire feed on every poll. The optional build
timestamp changed with the clock even when the entries were identical. Produce
stable XML, preserve item publication dates, and send a weak entity tag derived
from the complete representation. A matching conditional GET returns 304 with
an empty body. Changed feeds return 200, and invalid upstream data retains the
existing uncached 503. Verify on the production build and revert to roll back.
