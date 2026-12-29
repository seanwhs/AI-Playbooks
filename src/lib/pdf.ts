// Minimal one-page PDF writer (ASCII, Helvetica); no dependency.
export function downloadPdf(name: string, lines: string[]): void {
  const wrapped = lines.flatMap((l) => l.match(/.{1,85}(\s|$)|\S+/g) ?? ['']);
  const pages: string[] = [];
  for (let i = 0; i < wrapped.length; i += 46) {
    const text = wrapped.slice(i, i + 46).map((l) => `(${l.trim().replace(/[\\()]/g, '\\$&')}) '`).join('\n');
    pages.push(`BT /F1 11 Tf 16 TL 50 800 Td\n${text}\nET`);
  }
  const objs = [
    '<</Type/Catalog/Pages 2 0 R>>',
    `<</Type/Pages/Kids[${pages.map((_, i) => `${4 + i * 2} 0 R`).join(' ')}]/Count ${pages.length}>>`,
    '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>',
    ...pages.flatMap((c, i) => [
      `<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents ${5 + i * 2} 0 R/Resources<</Font<</F1 3 0 R>>>>>>`,
      `<</Length ${c.length}>>stream\n${c}\nendstream`,
    ]),
  ];
  let out = '%PDF-1.4\n';
  const offsets = objs.map((o, i) => {
    const at = out.length;
    out += `${i + 1} 0 obj${o}endobj\n`;
    return at;
  });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}trailer<</Size ${objs.length + 1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`;
  const url = URL.createObjectURL(new Blob([out], { type: 'application/pdf' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
