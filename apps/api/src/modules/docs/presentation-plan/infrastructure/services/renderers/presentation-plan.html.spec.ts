import { load } from 'cheerio';

import { DateOnly } from '../../../../../../utils/date-only';

import {
  presentationPlanTemplate,
  removePresentationTimeDocMeetingSessionEndingTime,
  updatePresentationTimeDocMeetingSessionEndingTime,
  withEditedPresentationPlanContent,
} from './presentation-plan.html';

const baseCtx = {
  date: DateOnly.fromJson({ day: 1, month: 7, year: 2026 }),
  formation: 'SIEGE',
  hasRenunciation: true,
  justiceContactName: 'MME Marie CURIE, représentante de la DSJ',
  secretaireDeSeance: {
    firstName: 'ada',
    lastName: 'lovelace',
  },
  time: { hours: 18, minutes: 0, seconds: 0 },
  typeDeSaisine: 'TRANSPARENCE_GDS',
  sessions: [
    {
      id: 'session-1',
      formation: 'SIEGE',
      name: `Transparence annuelle`,
      typeDeSaisine: 'TRANSPARENCE_GDS',
      ordresDuJour: [
        {
          presidentDeSeance: {
            firstName: 'irène',
            lastName: 'joliot-curie',
          },
          comments: [
            `Le Conseil regrette de n'avoir été saisi que trop tard de la situation, ` +
              `particulièrement pour MME Barbara McCLINTOCK dont l'évaluation ne nous a pas été fournie.`,
          ],
          nominationFiles: [
            {
              name: 'MME Françoise BARRÉ-SINOUSSI',
              number: 1,
              ordreDuJourId: `a-1`,
              targetedGrade: 'G3',
              targetedPosition: `présidente à la cour d'appel de Grenoble`,
              outcome: 'VALIDATED',
              outcomeComment: null,
            },
            {
              name: 'MME Jacqueline FERRAND',
              targetedGrade: 'G3',
              targetedPosition: `présidente à la cour d'appel de Reims`,
              outcome: 'NON_VALIDATED',
              outcomeComment: `Sa dernière évaluation ne permet pas de confirmer sa proposition`,
              ordreDuJourId: `a-1`,
              number: 2,
            },
            {
              name: 'MME Barbara McCLINTOCK',
              number: 3,
              ordreDuJourId: `a-1`,
              outcomeComment: `Sans évaluation il n'est pas possible de confirmer la proposition`,
              targetedGrade: 'G3',
              targetedPosition: `président à la cour d'appel de Riom`,
              outcome: 'NON_VALIDATED',
            },
            {
              name: 'MME Marthe GAUTIER',
              targetedGrade: 'G3',
              targetedPosition: `présidente à la cour d'appel de Marseille`,
              outcome: 'SUSPENDED',
              number: 4,
              ordreDuJourId: 'a-1',
              outcomeComment: null,
            },
            {
              name: 'MME Marthe GAUTIER',
              number: 5,
              ordreDuJourId: 'a-1',
              outcomeComment: null,
              targetedGrade: 'G3',
              targetedPosition: `présidente à la cour d'appel de Dijon`,
              outcome: 'WITHDRAWN',
            },
          ],
        },
      ],
    },
  ],
} as const;

describe('presentationPlanTemplate', () => {
  it('should render', () => {
    const $ = load(presentationPlanTemplate.render(baseCtx));

    expect($('main').html()).toMatchSnapshot();
  });

  it('reads a name and a comment written in HTML as text', () => {
    const name = '<img src=x onerror=alert(1)>';
    const comment = '<script>alert(1)</script>';
    const [session] = baseCtx.sessions;
    const [ordreDuJour] = session.ordresDuJour;
    const $ = load(
      presentationPlanTemplate.render({
        ...baseCtx,
        sessions: [
          {
            ...session,
            ordresDuJour: [
              {
                ...ordreDuJour,
                comments: [comment],
                nominationFiles: ordreDuJour.nominationFiles.map((file) => ({ ...file, name })),
              },
            ],
          },
        ],
      }),
    );

    expect($('main img, main script')).toHaveLength(0);
    expect($('main li strong').first().text()).toBe(name);
    expect($('main').text()).toContain(comment);
  });

  it('should add the end time', () => {
    const html = presentationPlanTemplate.render(baseCtx);
    const result = updatePresentationTimeDocMeetingSessionEndingTime({
      html,
      meetingSessionEndingTime: { hours: 18, minutes: 10, seconds: 0 },
    });

    expect(result).toContain('Heure de fin de la séance de restitution&nbsp;: 18:10');
  });

  it('should give back the text read before the presentation once the end time is removed', () => {
    const html = presentationPlanTemplate.render(baseCtx);
    const presented = updatePresentationTimeDocMeetingSessionEndingTime({
      html,
      meetingSessionEndingTime: { hours: 18, minutes: 10, seconds: 0 },
    });

    expect(removePresentationTimeDocMeetingSessionEndingTime({ html: presented })).toBe(load(html).html());
  });
});

describe('withEditedPresentationPlanContent', () => {
  it('keeps of an edited notice only its sanitized content, around the template', () => {
    const html = presentationPlanTemplate.render(baseCtx);
    const edited =
      `<html><head><script>alert(1)</script></head><body><h1>Autre titre</h1>` +
      `<div data-editable-content><p onclick="alert(1)">Contenu <img src=x onerror=alert(1)>modifié</p></div>` +
      `</body></html>`;

    const $ = load(withEditedPresentationPlanContent({ edited, html }));

    expect($('[data-editable-content]').html()).toBe('<p>Contenu modifié</p>');
    expect($('h1').text()).toBe('Proposition du Garde des sceaux');
    expect($('head script')).toHaveLength(0);
  });
});
