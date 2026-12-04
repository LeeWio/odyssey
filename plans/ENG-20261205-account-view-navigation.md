# ENG-20261205 Account view navigation

Switching to History in the library or Saved in the notification center sent
a new Next server-component request for the same route. Both routes choose
the view and load its data on the client. Use the existing in-place query
updater to keep shareable URLs and replacement history while avoiding the
extra server render. Verify the selected view, data requests, unrelated
query parameters, reload and the absence of same-route RSC requests.
Rollback is a revert.
