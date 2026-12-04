# Preserve text fields in dashboard CSV exports

The posts export interpolated fields into a comma-delimited string. Punctuation in a title or author could change the number of records or columns when opening the download. Use one CSV writer for the posts and users dashboards, with doubled quotes inside quoted fields and CRLF between records. Preserve the column order, filenames, selected rows, numbers and Unicode text.

Verify the browser download with quotes, an embedded newline and a comma in the author name. Read the result with an independent CSV parser.
