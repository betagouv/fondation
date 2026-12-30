import { transparencePropositionStatus } from './session-transparence-proposition-status';

const ORDRE_DU_JOUR_DATE = new Date('2026-06-01T09:00:00.000Z');
const PROCES_VERBAL_DATE = new Date('2026-06-08T09:00:00.000Z');
const LATER_ORDRE_DU_JOUR_DATE = new Date('2026-07-01T09:00:00.000Z');
const LATER_PROCES_VERBAL_DATE = new Date('2026-07-08T09:00:00.000Z');

function makeDoc(props: {
  ordreDuJourDate?: Date;
  procesVerbal?: { isValidated: boolean; sessionMeetingDate?: Date };
}) {
  return {
    ordreDuJour: { sessionMeetingDate: props.ordreDuJourDate ?? ORDRE_DU_JOUR_DATE },
    procesVerbal: props.procesVerbal
      ? {
          isValidated: props.procesVerbal.isValidated,
          sessionMeetingDate: props.procesVerbal.sessionMeetingDate ?? PROCES_VERBAL_DATE,
        }
      : null,
  };
}

describe('transparencePropositionStatus', () => {
  it('waits as long as the proposition belongs to no document', () => {
    expect(transparencePropositionStatus({ docs: [] })).toEqual({ dates: [], value: 'A_RESTITUER' });
  });

  it('is planned once listed in an ordre du jour, dated after that ordre du jour', () => {
    expect(transparencePropositionStatus({ docs: [makeDoc({})] })).toEqual({
      dates: [ORDRE_DU_JOUR_DATE],
      value: 'DSJ_PLANNED',
    });
  });

  it('stays planned while the procès-verbal is generated but not validated', () => {
    const docs = [makeDoc({ procesVerbal: { isValidated: false } })];

    expect(transparencePropositionStatus({ docs })).toEqual({
      dates: [ORDRE_DU_JOUR_DATE],
      value: 'DSJ_PLANNED',
    });
  });

  it('is restituée once the procès-verbal is validated, dated after it', () => {
    const docs = [makeDoc({ procesVerbal: { isValidated: true } })];

    expect(transparencePropositionStatus({ docs })).toEqual({
      dates: [PROCES_VERBAL_DATE],
      value: 'DSJ_RESTITUE',
    });
  });

  it('is planned again when a later ordre du jour lists a proposition restituée', () => {
    const docs = [
      makeDoc({ procesVerbal: { isValidated: true } }),
      makeDoc({ ordreDuJourDate: LATER_ORDRE_DU_JOUR_DATE }),
    ];

    expect(transparencePropositionStatus({ docs })).toEqual({
      dates: [LATER_ORDRE_DU_JOUR_DATE],
      value: 'DSJ_PLANNED',
    });
  });

  it('is restituée again once the later ordre du jour has its procès-verbal validated', () => {
    const docs = [
      makeDoc({ procesVerbal: { isValidated: true } }),
      makeDoc({
        ordreDuJourDate: LATER_ORDRE_DU_JOUR_DATE,
        procesVerbal: { isValidated: true, sessionMeetingDate: LATER_PROCES_VERBAL_DATE },
      }),
    ];

    expect(transparencePropositionStatus({ docs })).toEqual({
      dates: [LATER_PROCES_VERBAL_DATE],
      value: 'DSJ_RESTITUE',
    });
  });

  it('ignores an earlier ordre du jour left without procès-verbal', () => {
    const docs = [
      makeDoc({}),
      makeDoc({
        ordreDuJourDate: LATER_ORDRE_DU_JOUR_DATE,
        procesVerbal: { isValidated: true, sessionMeetingDate: LATER_PROCES_VERBAL_DATE },
      }),
    ];

    expect(transparencePropositionStatus({ docs })).toEqual({
      dates: [LATER_PROCES_VERBAL_DATE],
      value: 'DSJ_RESTITUE',
    });
  });

  it('keeps one date per meeting when two ordres du jour share it', () => {
    const docs = [makeDoc({}), makeDoc({})];

    expect(transparencePropositionStatus({ docs })).toEqual({
      dates: [ORDRE_DU_JOUR_DATE],
      value: 'DSJ_PLANNED',
    });
  });
});
