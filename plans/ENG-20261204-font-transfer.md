# ENG-20261204 Reduce web font transfer

All main pages preload two Geist faces. Their TTF files total 343,124 bytes.
Serve the eight active local faces as WOFF2 from the same licensed sources.
Keep the existing font families, glyph coverage, variable axes, fallback metrics
and preload policy. VAE and Christmas have standalone entry points.

The two preloaded files now total 151,240 bytes. Across all eight faces the
asset size falls from 1,044,336 to 456,760 bytes. These figures describe files,
before HTTP content encoding. Reproduce them with the TTF and WOFF2 file sizes
in the five configured families.

Generate each web asset with FontTools WOFF2 compression and an empty transform
table set. Decompression yields identical font tables except for the standard
WOFF2 flag and checksum adjustment in the header. Verify the browser loads all
eight faces and that the production manifest still preloads only the two Geist
faces. Revert the font configuration to the source paths to roll back.
