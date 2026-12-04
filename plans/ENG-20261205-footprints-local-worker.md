# ENG-20261205 Serve the footprints map worker from Odyssey

The homepage and atlas load the MapLibre worker from jsDelivr. That worker imports
a sibling shared module. Package both upstream files and the license under the
installed MapLibre version during development and production builds. Verify that
Chromium starts a same-origin worker and renders both maps with fixture tiles.
The basemap provider and its attribution stay in place. Roll back by reverting
this change.
