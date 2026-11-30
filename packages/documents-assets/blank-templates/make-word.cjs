const { readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

const {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  ImageRun,
  LevelFormat,
  LineRuleType,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} = require('docx');
const JSZip = require('jszip');

const output = process.argv[2];
if (!output) throw new Error('Usage: node make-word.cjs <output directory>');

const CM = 567;
const COLORS = { bleuFrance: '000091', deepBlue: '334B6F', gold: 'C5AB67', rougeMarianne: 'E1000F' };
// Width of each third of the flag, measured on the PDF rendered by Fondation
const FLAG_SEGMENT = 740;
const LOGO_SVG = readFileSync(join(__dirname, '..', 'assets', 'logo-csm.svg'));

const styles = {
  default: {
    document: { run: { font: 'Noto Sans', size: 19 } },
    heading1: {
      paragraph: { keepNext: true, spacing: { after: 120, before: 720 } },
      run: { allCaps: true, color: COLORS.gold, font: 'Montserrat Black', size: 24 },
    },
    heading2: {
      paragraph: { keepNext: true, spacing: { after: 220, before: 480 } },
      run: { bold: true, color: COLORS.gold, font: 'Montserrat', size: 26 },
    },
    title: {
      paragraph: { alignment: AlignmentType.CENTER, spacing: { after: 0, before: 0 } },
      run: { allCaps: true, color: COLORS.deepBlue, font: 'Montserrat Black', size: 29 },
    },
  },
  paragraphStyles: [
    {
      id: 'Normal',
      name: 'Normal',
      paragraph: {
        alignment: AlignmentType.JUSTIFIED,
        spacing: { after: 192, before: 0, line: 360, lineRule: LineRuleType.AT_LEAST },
      },
      run: { font: 'Noto Sans', size: 19 },
    },
    {
      basedOn: 'Normal',
      id: 'Subtitle',
      name: 'Subtitle',
      next: 'Normal',
      paragraph: { alignment: AlignmentType.CENTER, spacing: { after: 0, before: 0, line: 280 } },
      quickFormat: true,
      run: { italics: true },
    },
    {
      basedOn: 'Normal',
      id: 'Date',
      name: 'Date',
      next: 'Normal',
      paragraph: { alignment: AlignmentType.LEFT, spacing: { after: 0, before: 120 } },
      quickFormat: true,
      run: { size: 21 },
    },
    {
      basedOn: 'Normal',
      id: 'Signature',
      name: 'Signature',
      paragraph: { alignment: AlignmentType.RIGHT, keepLines: true, spacing: { before: 1200 } },
      quickFormat: true,
    },
  ],
};

const numbering = {
  config: [
    {
      levels: [
        {
          alignment: AlignmentType.LEFT,
          format: LevelFormat.BULLET,
          level: 0,
          style: { paragraph: { indent: { hanging: 240, left: 480 } }, run: { font: 'Noto Sans' } },
          text: '-',
        },
      ],
      reference: 'dashes',
    },
  ],
};

function tinyParagraph() {
  return new Paragraph({
    children: [new TextRun({ size: 2 })],
    spacing: { after: 0, before: 0, line: 20, lineRule: LineRuleType.EXACT },
  });
}

function logo() {
  const [, , viewBoxWidth, viewBoxHeight] = LOGO_SVG.toString()
    .match(/viewBox="([^"]+)"/)[1]
    .split(' ')
    .map(Number);
  const width = (2.5 / 2.54) * 96;
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [
      new ImageRun({
        altText: { description: 'Conseil supérieur de la magistrature', name: 'Logo', title: 'Logo du CSM' },
        data: LOGO_SVG,
        fallback: { data: readFileSync(join(__dirname, 'logo-csm.png')), type: 'png' },
        transformation: { height: (width * viewBoxHeight) / viewBoxWidth, width },
        type: 'svg',
      }),
    ],
    spacing: { after: 480, before: 0 },
  });
}

// docx cannot draw shapes: the flag is a borderless table whose first and last cells carry a colored top border
function flag() {
  const none = { color: 'auto', size: 0, style: BorderStyle.NONE };
  const cell = (color) =>
    new TableCell({
      borders: {
        bottom: none,
        left: none,
        right: none,
        top: color ? { color, size: 6, style: BorderStyle.SINGLE } : none,
      },
      children: [tinyParagraph()],
      width: { size: FLAG_SEGMENT, type: WidthType.DXA },
    });

  return new Table({
    alignment: AlignmentType.CENTER,
    borders: {
      bottom: none,
      insideHorizontal: none,
      insideVertical: none,
      left: none,
      right: none,
      top: none,
    },
    columnWidths: [FLAG_SEGMENT, FLAG_SEGMENT, FLAG_SEGMENT],
    rows: [new TableRow({ children: [cell(COLORS.bleuFrance), cell(), cell(COLORS.rougeMarianne)] })],
    width: { size: FLAG_SEGMENT * 3, type: WidthType.DXA },
  });
}

function sample() {
  const p = (text, options = {}) =>
    new Paragraph({ children: [new TextRun({ text, ...options.run })], ...options.paragraph });
  const body =
    'Le Conseil supérieur de la magistrature, réuni en sa formation compétente, a examiné les propositions de nomination qui lui ont été soumises. Les rapporteurs désignés ont présenté leurs observations sur chacun des dossiers inscrits à l’ordre du jour.';

  return [
    p('AVIS DU CONSEIL SUPÉRIEUR DE LA MAGISTRATURE', { paragraph: { style: 'Title' } }),
    p('Formation compétente à l’égard des magistrats du siège', { paragraph: { style: 'Subtitle' } }),
    p('Ordre du jour', { paragraph: { style: 'Heading1' } }),
    p('Séance du 12 novembre 2026', { paragraph: { style: 'Date' } }),
    p('Sur la proposition du garde des Sceaux de nommer :', {
      paragraph: { spacing: { before: 720 } },
      run: { bold: true },
    }),
    p(body),
    p('Section du procès-verbal', { paragraph: { style: 'Heading2' } }),
    p(body),
    p('Premier point de la liste', { paragraph: { numbering: { level: 0, reference: 'dashes' } } }),
    p('Second point de la liste', { paragraph: { numbering: { level: 0, reference: 'dashes' } } }),
    p('Fait à Paris, le 12 novembre 2026', { paragraph: { spacing: { before: 720 } } }),
    p('Le président de la formation', { paragraph: { style: 'Signature' } }),
  ];
}

function build(withSample) {
  return new Document({
    creator: 'Conseil supérieur de la magistrature',
    numbering,
    sections: [
      {
        children: [logo(), ...(withSample ? sample() : [new Paragraph({})])],
        footers: { default: new Footer({ children: [flag(), tinyParagraph()] }) },
        properties: {
          page: {
            margin: {
              bottom: 4 * CM,
              footer: Math.round(1.9 * CM),
              left: 3 * CM,
              right: 3 * CM,
              top: 3 * CM,
            },
          },
        },
      },
    ],
    styles,
    title: 'Modèle CSM',
  });
}

async function finalize(buffer, asTemplate) {
  const zip = await JSZip.loadAsync(buffer);

  if (asTemplate) {
    const types = await zip.file('[Content_Types].xml').async('string');
    zip.file(
      '[Content_Types].xml',
      types.replace('wordprocessingml.document.main+xml', 'wordprocessingml.template.main+xml'),
    );
  }

  // Word has refused packages with folder entries when opened through a co-editing service
  const clean = new JSZip();
  for (const file of Object.values(zip.files).filter((entry) => !entry.dir)) {
    clean.file(file.name, await file.async('nodebuffer'), { createFolders: false });
  }

  return clean.generateAsync({ compression: 'DEFLATE', type: 'nodebuffer' });
}

async function main() {
  const targets = [
    { asTemplate: true, file: 'modele-vierge-csm.dotx', withSample: false },
    { asTemplate: false, file: 'modele-vierge-csm.docx', withSample: false },
    { asTemplate: false, file: 'exemple-styles-csm.docx', withSample: true },
  ];
  for (const target of targets) {
    const path = join(output, target.file);
    writeFileSync(path, await finalize(await Packer.toBuffer(build(target.withSample)), target.asTemplate));
    console.log(path);
  }
}

main();
