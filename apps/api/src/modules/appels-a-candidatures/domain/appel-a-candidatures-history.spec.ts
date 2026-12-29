import { DateOnly } from '../../../utils/date-only';

import type { AppelACandidaturesChangedField } from './appel-a-candidatures';
import {
  type ChangedItem,
  appelACandidaturesHistoryChangesOf,
  lastUpdateOf,
} from './appel-a-candidatures-history';

const NO_VALUE = { dateAfter: null, dateBefore: null, typeAfter: null, typeBefore: null };

type Field = Partial<AppelACandidaturesChangedField> & {
  added?: string[];
  changed?: string[];
  kind?: ChangedItem['kind'];
  removed?: string[];
};

function changesOf(...fields: Field[]) {
  return appelACandidaturesHistoryChangesOf(
    fields.map(({ added = [], changed: modified = [], kind = 'JURIDICTION', removed = [], ...changed }) => ({
      ...NO_VALUE,
      change: 'CHANGED',
      field: 'DEADLINE',
      ...changed,
      items: {
        added: added.map((label) => ({ kind, label })),
        changed: modified.map((label) => ({ kind, label })),
        removed: removed.map((label) => ({ kind, label })),
      },
    })),
  );
}

function sentenceOf(...fields: Field[]): string {
  return changesOf(...fields)
    .map(({ change, label }) => `${change.label} ${label}`)
    .join(' | ');
}

describe('appelACandidaturesHistoryChangesOf', () => {
  it.each([
    [{ change: 'ADDED', dateAfter: new DateOnly(2027, 1, 15) }, 'ajouté la date limite du 15/01/2027'],
    [{ change: 'REMOVED', dateBefore: new DateOnly(2027, 1, 10) }, 'retiré la date limite du 10/01/2027'],
    [
      { change: 'CHANGED', dateAfter: new DateOnly(2027, 1, 15), dateBefore: new DateOnly(2027, 1, 10) },
      'modifié la date limite du 10/01/2027 au 15/01/2027',
    ],
    [{ change: 'CHANGED' }, 'modifié la date limite'],
    [
      { change: 'CHANGED', field: 'TYPE', typeAfter: 'SPECIFIC', typeBefore: 'GENERAL' },
      "modifié le type d'appel de Général en Spécifique",
    ],
    [{ change: 'ADDED', field: 'COMMENT' }, 'ajouté un commentaire'],
    [
      { change: 'CHANGED', field: 'DOCUMENT_RECIPIENTS' },
      'modifié la civilité des destinataires du document',
    ],
    [
      { change: 'CHANGED', field: 'GUIDELINES_ADAPTATION' },
      "modifié l'adaptation aux lignes directrices de gestion sur la durée d'affectation du poste actuel",
    ],
    [{ change: 'ADDED', field: 'ATTACHMENT' }, 'ajouté une pièce jointe'],
    [{ change: 'REMOVED', field: 'DOCUMENT_SIGNED' }, "retiré l'appel à candidatures validé Pdt"],
  ] as const)('reads %j as %s', (field, sentence) => {
    expect(sentenceOf(field)).toBe(sentence);
  });

  it('gathers the fields under the verb they share', () => {
    expect(sentenceOf({ change: 'CHANGED' }, { change: 'CHANGED', field: 'COMMENT' })).toBe(
      'modifié la date limite et le commentaire',
    );
  });

  it('names the juridictions added in the sentence with their article', () => {
    expect(
      sentenceOf({
        change: 'ADDED',
        field: 'TARGET_JURIDICTIONS',
        added: ["Tribunal judiciaire d'Auch", "Cour d'appel d'Agen"],
      }),
    ).toBe("ajouté le tribunal judiciaire d'Auch et la cour d'appel d'Agen aux juridictions cibles");
  });

  it('counts the posts of the same name an update added', () => {
    expect(
      sentenceOf({
        added: ['Conseiller (profilé)', 'Auditeur 1er grade (profilé)', 'Conseiller (profilé)'],
        field: 'TARGET_POSITIONS',
        kind: 'POSITION',
      }),
    ).toBe("ajouté 2 postes de conseiller (profilé) et l'auditeur 1er grade (profilé) aux postes cibles");
  });

  it('names the positions an update profiled and the ones it no longer profiles', () => {
    expect(
      sentenceOf({
        added: ['Conseiller référendaire'],
        field: 'PROFILED_POSITIONS',
        removed: ['Conseiller'],
      }),
    ).toBe(
      'ajouté le conseiller référendaire aux postes profilés | retiré le conseiller des postes profilés',
    );
  });

  it('names the position of each precision with its own verb', () => {
    expect(
      sentenceOf({
        added: ['Conseiller'],
        changed: ['Auditeur 1er grade', 'Conseiller référendaire'],
        field: 'POSITION_PRECISION',
      }),
    ).toBe(
      "ajouté la précision du conseiller | modifié la précision de l'auditeur 1er grade et du conseiller référendaire",
    );
  });

  it('counts the profiled posts of a position whose precisions changed together', () => {
    expect(
      sentenceOf({
        changed: [
          'Conseiller',
          'Auditeur 1er grade',
          'Conseiller',
          'Auditeur 1er grade',
          'Conseiller référendaire',
        ],
        field: 'POSITION_PRECISION',
      }),
    ).toBe(
      "modifié la précision de 2 postes de conseiller, de 2 postes d'auditeur 1er grade et du conseiller référendaire",
    );
  });

  it('shares the verb of a precision with the other fields', () => {
    expect(
      sentenceOf(
        { change: 'ADDED', field: 'COMMENT' },
        { added: ['Conseiller'], field: 'POSITION_PRECISION' },
      ),
    ).toBe('ajouté un commentaire et la précision du conseiller');
  });

  it('names the post whose profiled post changed beside its precision', () => {
    expect(
      sentenceOf(
        { changed: ['Conseiller'], field: 'POSITION_PRECISION' },
        { changed: ['Conseiller'], field: 'PROFILED_POST' },
      ),
    ).toBe('modifié la précision du conseiller et le poste profilé du conseiller');
  });

  it('names the juridictions added to the adaptation of the guidelines', () => {
    expect(
      sentenceOf({ change: 'ADDED', field: 'GUIDELINES_ADAPTATION', added: ["Tribunal judiciaire d'Auch"] }),
    ).toBe("ajouté le tribunal judiciaire d'Auch à l'adaptation aux lignes directrices de gestion");
  });

  it('names the adaptation when it moves from a juridiction to another', () => {
    expect(
      sentenceOf({
        change: 'CHANGED',
        field: 'GUIDELINES_ADAPTATION',
        added: ["Tribunal judiciaire d'Auch"],
        removed: ["Cour d'appel d'Agen"],
      }),
    ).toBe(
      "ajouté le tribunal judiciaire d'Auch à l'adaptation aux lignes directrices de gestion | retiré la cour d'appel d'Agen de l'adaptation aux lignes directrices de gestion",
    );
  });

  it('names the list of each gesture once the targets and the adaptation change together', () => {
    expect(
      sentenceOf(
        {
          change: 'CHANGED',
          field: 'TARGET_JURIDICTIONS',
          added: ["Tribunal judiciaire d'Auch"],
          removed: ["Cour d'appel d'Agen"],
        },
        { change: 'ADDED', field: 'GUIDELINES_ADAPTATION', added: ["Tribunal judiciaire d'Auch"] },
      ),
    ).toBe(
      "ajouté le tribunal judiciaire d'Auch aux juridictions cibles | retiré la cour d'appel d'Agen des juridictions cibles | ajouté le tribunal judiciaire d'Auch à l'adaptation aux lignes directrices de gestion",
    );
  });

  it('names the list of a counted gesture once', () => {
    expect(
      sentenceOf({ change: 'ADDED', field: 'TARGET_JURIDICTIONS', added: ['A', 'B', 'C', 'D', 'E'] }),
    ).toBe('ajouté 5 juridictions cibles');
  });

  it.each([
    ['JURIDICTION', "ajouté 4 juridictions pour l'adaptation aux lignes directrices de gestion"],
    ['POSITION', "ajouté 4 postes pour l'adaptation aux lignes directrices de gestion"],
  ] as const)('counts the adapted items of a gesture beyond three as %s', (kind, sentence) => {
    expect(
      sentenceOf({ change: 'ADDED', field: 'GUIDELINES_ADAPTATION', added: ['A', 'B', 'C', 'D'], kind }),
    ).toBe(sentence);
  });

  it('elides the article of a position', () => {
    expect(sentenceOf({ change: 'REMOVED', field: 'TARGET_POSITIONS', removed: ['Auditeur 2e grade'] })).toBe(
      "retiré l'auditeur 2e grade des postes cibles",
    );
  });

  it('keeps the code of a juridiction without a label as it is', () => {
    expect(sentenceOf({ change: 'ADDED', field: 'TARGET_JURIDICTIONS', added: ['TJ  GRASSE'] })).toBe(
      'ajouté TJ  GRASSE aux juridictions cibles',
    );
  });

  it('keeps the gestures on a list apart from a field that shares their verb', () => {
    expect(
      sentenceOf(
        {
          change: 'CHANGED',
          field: 'TARGET_JURIDICTIONS',
          added: ["Tribunal judiciaire d'Auch"],
          removed: ["Cour d'appel d'Agen"],
        },
        { change: 'ADDED', field: 'COMMENT' },
      ),
    ).toBe("ajouté le tribunal judiciaire d'Auch | retiré la cour d'appel d'Agen | ajouté un commentaire");
  });

  it('counts the juridictions of a gesture beyond three and leaves their names to the tooltip', () => {
    expect(
      changesOf({
        change: 'CHANGED',
        field: 'TARGET_JURIDICTIONS',
        added: ['A', 'B', 'C', 'D', 'E'],
        removed: ["Cour d'appel d'Agen"],
      }),
    ).toEqual([
      {
        change: { id: 'ADDED', label: 'ajouté' },
        label: '5 juridictions cibles',
        targets: ['A', 'B', 'C', 'D', 'E'].map((label) => ({ label })),
      },
      { change: { id: 'REMOVED', label: 'retiré' }, label: "la cour d'appel d'Agen", targets: null },
    ]);
  });

  it('reads a list change journaled before its items were like any other field', () => {
    expect(sentenceOf({ change: 'CHANGED', field: 'TARGET_JURIDICTIONS' })).toBe(
      'modifié les juridictions cibles',
    );
  });

  it('tells that the types of juridictions of a general appel changed without naming them', () => {
    expect(sentenceOf({ change: 'CHANGED', field: 'TARGET_JURIDICTION_TYPES' })).toBe(
      'modifié les postes cibles',
    );
  });
});

describe('lastUpdateOf', () => {
  const CREATED = { action: 'CREATED', fields: [] } as const;
  const UPDATED = { action: 'UPDATED', fields: [{ field: 'COMMENT' }] } as const;

  it('gives the latest update of the appel', () => {
    expect(lastUpdateOf([UPDATED, CREATED])).toBe(UPDATED);
  });

  it('keeps the update of the appel once its document is generated then validated', () => {
    const generated = { action: 'DOCUMENT_GENERATED', fields: [] } as const;
    const validated = { action: 'DOCUMENT_VALIDATED', fields: [] } as const;
    expect(lastUpdateOf([validated, generated, UPDATED, CREATED])).toBe(UPDATED);
  });

  it('keeps the update of the appel once only the date or the text of its document changes', () => {
    const document = {
      action: 'DOCUMENT_UPDATED',
      fields: [{ field: 'DOCUMENT_DATE' }, { field: 'DOCUMENT_TEXT' }],
    } as const;
    expect(lastUpdateOf([document, UPDATED])).toBe(UPDATED);
  });

  it('gives the change of the document that moved the dates of the appel', () => {
    const document = { action: 'DOCUMENT_UPDATED', fields: [{ field: 'DEADLINE' }] } as const;
    expect(lastUpdateOf([document, UPDATED])).toBe(document);
  });

  it('gives the attachment of a file but not that of the signed document', () => {
    const attached = { action: 'UPDATED', fields: [{ field: 'ATTACHMENT' }] } as const;
    const signed = { action: 'UPDATED', fields: [{ field: 'DOCUMENT_SIGNED' }] } as const;
    expect(lastUpdateOf([signed, attached, UPDATED])).toBe(attached);
  });

  it('counts only the updates since the publication of the appel', () => {
    const published = { action: 'PUBLISHED', fields: [] } as const;
    const since = { action: 'UPDATED', fields: [{ field: 'DEADLINE' }] } as const;
    expect(lastUpdateOf([published, UPDATED, CREATED])).toBeNull();
    expect(lastUpdateOf([since, published, UPDATED, CREATED])).toBe(since);
  });

  it('gives nothing for an appel only created', () => {
    expect(lastUpdateOf([CREATED])).toBeNull();
  });
});
