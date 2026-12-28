// Display-only ranges. ProseMirror decorations never enter the saved HTML.
export function fieldRanges(text, fields) {
  return Array.from(text.matchAll(/{{[^{}\n]*(?:}}|(?=[{}\n]|$))|}}/g), match => {
    const raw = match[0];
    const key = raw.slice(2, -2).trim();
    const valid = raw.startsWith('{{') && raw.endsWith('}}') && fields.includes(key);
    return { raw, key, valid, index: match.index };
  });
}

export function invalidField(html, fields) {
  if (!html.includes('{{') && !html.includes('}}')) return null;
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    for (const range of fieldRanges(node.data, fields)) {
      if (!range.valid) return range.raw;
      if (range.key.startsWith('tablo.') &&
        (!node.parentElement.matches('body > p') || node.data !== range.raw || node.parentElement.childNodes.length !== 1))
        return range.raw + ' alanını ayrı, biçimsiz bir paragrafa taşıyın';
    }
  }
  return null;
}
