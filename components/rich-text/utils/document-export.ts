/** Escape text interpolated into an exported HTML document. */
export function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function buildPrintableDocument(bodyHtml: string, title = "Odyssey document") {
  const safeTitle = escapeHtml(title);
  return `<!doctype html><html><head><meta charset="utf-8"><title>${safeTitle}</title><style>body{font-family:system-ui,sans-serif;max-width:760px;margin:40px auto;padding:0 24px;line-height:1.7}img,video{max-width:100%}table{border-collapse:collapse;width:100%}td,th{border:1px solid #d4d4d4;padding:6px 8px;vertical-align:top}</style></head><body>${bodyHtml}</body></html>`;
}

export function buildWordDocument(bodyHtml: string, title = "Odyssey document") {
  const safeTitle = escapeHtml(title);
  return `<!doctype html><html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>${safeTitle}</title><!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View></w:WordDocument></xml><![endif]--></head><body>${bodyHtml}</body></html>`;
}
