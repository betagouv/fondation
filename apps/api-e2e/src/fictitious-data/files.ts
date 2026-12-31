function escaped(text: string): string {
  return text.replaceAll(/[\\()]/g, String.raw`\$&`);
}

/** a one page PDF that opens in a browser, with the text it is given */
function pdfBytes(text: string): Buffer<ArrayBuffer> {
  const content = `BT /F1 16 Tf 60 760 Td (${escaped(text)}) Tj ET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
  ];

  let body = '%PDF-1.4\n';
  const offsets = objects.map((object, index) => {
    const offset = body.length;
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const references = offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
  const size = objects.length + 1;

  return Buffer.from(
    `${body}xref\n0 ${size}\n0000000000 65535 f \n${references}trailer\n<< /Size ${size} /Root 1 0 R >>\n` +
      `startxref\n${body.length}\n%%EOF\n`,
    // a character is a byte: the offsets above count characters
    'latin1',
  );
}

export function pdf(name: string): File {
  return new File([pdfBytes(`${name} (document fictif)`)], `${name}.pdf`, { type: 'application/pdf' });
}
