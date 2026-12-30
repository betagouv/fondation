import { procesVerbalPropositionNote, deportMention } from './proces-verbal-note.html';

const STORED = {
  membresDeportes: [],
  note: null,
  noteEditedAt: null,
  noteEditor: null,
  noteOutdatedBy: null,
  noteStatus: 'GENERATED',
} as const;

function named(name: string) {
  return { id: null, name };
}

describe('deportMention', () => {
  it('says nothing without déport', () => {
    expect(deportMention([])).toBeNull();
  });

  it('names a single membre déporté', () => {
    expect(deportMention([named('M. Paul FORGET')])).toBe(
      "<p><em>Étant précisé que M. Paul FORGET n'a pas délibéré ni procédé aux actes préparatoires relatifs à cette proposition de nomination.</em></p>",
    );
  });

  it('links two membres with "et" and agrees the verb', () => {
    expect(deportMention([named('M. Paul FORGET'), named('Mme Anne DUPONT')])).toContain(
      "que M. Paul FORGET et Mme Anne DUPONT n'ont pas délibéré",
    );
  });

  it('separates the membres with commas until the last one', () => {
    expect(
      deportMention([named('M. Paul FORGET'), named('Mme Anne DUPONT'), named('M. Jean MARTIN')]),
    ).toContain("que M. Paul FORGET, Mme Anne DUPONT et M. Jean MARTIN n'ont pas délibéré");
  });

  it('reads a name written in HTML as text', () => {
    expect(deportMention([named('<img src=x>')])).toContain('&lt;img src=x&gt;');
  });
});

describe('procesVerbalPropositionNote', () => {
  it('prints the déport sentence while nobody wrote in the slot', () => {
    const note = procesVerbalPropositionNote({ ...STORED, membresDeportes: [named('M. Paul FORGET')] });

    expect(note.html).toBe(note.generatedHtml);
    expect(note.editedAt).toBeNull();
  });

  it('prints the text written in the procès-verbal', () => {
    const note = procesVerbalPropositionNote({
      ...STORED,
      membresDeportes: [named('M. Paul FORGET')],
      note: '<p>Texte</p>',
      noteEditedAt: new Date('2026-11-03T10:00:00.000Z'),
      noteEditor: { firstName: 'Simon', id: 'user-1', lastName: 'Secrétariat' },
      noteStatus: 'EDITED',
    });

    expect(note).toMatchObject({
      editedAt: '2026-11-03T10:00:00.000Z',
      generatedHtml: expect.stringContaining('M. Paul FORGET'),
      html: '<p>Texte</p>',
    });
  });

  it('prints nothing once the mention is removed, and still offers it', () => {
    const note = procesVerbalPropositionNote({
      ...STORED,
      membresDeportes: [named('M. Paul FORGET')],
      noteOutdatedBy: 'DEPORT',
      noteStatus: 'REMOVED',
    });

    expect(note).toMatchObject({ generatedHtml: expect.any(String), html: null, outdatedBy: 'DEPORT' });
  });
});
