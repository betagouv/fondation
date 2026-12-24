import type { Meta, StoryObj } from '@storybook/react-vite';
import { http, HttpResponse } from 'msw';
import { useState } from 'react';

import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { StoryQueryClient } from '@/shared/storybook/StoryQueryClient';
import { ToastProvider } from '@/shared/ui/toast';

import { type EditedPosition, PositionVacancySidePanel } from './PositionVacancySidePanel';
import {
  positionVacancyHandlers,
  STORY_FORMER_HOLDER,
  storyHolderOf,
} from './veille-des-postes.story-fixtures';

const EDITED: EditedPosition = {
  ...storyHolderOf(2, { held: true, movesAfterSevenYears: true }),
  commented: { courtId: 'CA  AMIENS' },
  courtLabel: "Cour d'appel d'Amiens",
  id: 'CA  AMIENS',
  installationDate: { day: 1, month: 9, year: 2021 },
  magistrat: {
    id: 'magistrat-2',
    name: 'CARON Hélène',
    positionId: 2,
    title: "Première présidente de la cour d'appel d'Amiens",
  },
};

/** "Autre motif" with its detail and an attachment that a member does not read */
const DECLARED: EditedPosition = {
  ...storyHolderOf(7, { held: true, movesAfterSevenYears: true }),
  commented: { courtId: 'CA  DOUAI' },
  courtLabel: "Cour d'appel de Douai",
  id: 'CA  DOUAI',
  installationDate: { day: 4, month: 1, year: 2022 },
  magistrat: {
    id: 'magistrat-7',
    name: 'MARTIN Paul',
    positionId: 7,
    title: "Premier président de la cour d'appel de Douai",
  },
};

const FORMER_HOLDER: EditedPosition = {
  ...STORY_FORMER_HOLDER,
  commented: { courtId: 'CA  METZ' },
  courtLabel: "Cour d'appel de Metz",
  id: 'CA  METZ',
  installationDate: null,
  magistrat: {
    id: 'magistrat-3',
    name: 'DIALLO Mamadou',
    positionId: 3,
    title: "Premier président de la cour d'appel de Metz",
  },
};

const VACANT: EditedPosition = {
  ...storyHolderOf(9, { held: false, movesAfterSevenYears: true }),
  commented: { courtId: 'CA  REIMS' },
  courtLabel: "Cour d'appel de Reims",
  id: 'CA  REIMS',
  installationDate: null,
  magistrat: null,
};

const POSITIONS = { DECLARED, FORMER_HOLDER, HELD: EDITED, VACANT };
const ANSWERS = ['FOUND', 'NOT_FOUND_ONCE_RESET', 'NOT_FOUND', 'FAILED'] as const;

const COURT_COMMENT_PATH = '*/api/veille-des-postes/v1/juridictions/:courtId/commentaire';
const VACANCY_PATH = '*/api/veille-des-postes/v1/titulaires/:magistratId/postes/:positionId/vacance';

/** an answer other than found replaces the one of the story: undefined lets the story answer */
function answerOf(answer: (typeof ANSWERS)[number]) {
  if (answer === 'NOT_FOUND') return new HttpResponse(null, { status: 404 });
  if (answer === 'FAILED') return new HttpResponse(null, { status: 500 });
  return undefined;
}

function PositionVacancySidePanelStory(props: {
  answer: (typeof ANSWERS)[number];
  position: keyof typeof POSITIONS;
}) {
  const [isLeaveBlocked, setLeaveBlocked] = useState(false);

  return (
    <StoryQueryClient key={`${props.position} ${props.answer}`}>
      <ToastProvider>
        <ConfirmModalProvider>
          <PositionVacancySidePanel
            edited={POSITIONS[props.position]}
            isLeaveBlocked={isLeaveBlocked}
            onClose={() => {}}
            onLeaveBlockedChange={setLeaveBlocked}
            onNext={undefined}
            onPrevious={undefined}
          />
        </ConfirmModalProvider>
      </ToastProvider>
    </StoryQueryClient>
  );
}

const ROWS = [
  DECLARED,
  EDITED,
  {
    ...FORMER_HOLDER,
    commentPreview: { isCut: false, text: 'Intérim assuré par la première présidente de chambre' },
    court: { id: 'CA  METZ' },
  },
  {
    ...VACANT,
    commentPreview: { isCut: false, text: 'Intérim assuré par le président de chambre le plus ancien' },
    court: { id: 'CA  REIMS' },
  },
];

const meta = {
  args: { answer: 'FOUND', position: 'HELD' },
  argTypes: {
    answer: { control: 'inline-radio', options: ANSWERS },
    position: { control: 'inline-radio', options: Object.keys(POSITIONS) },
  },
  beforeEach: ({ args, msw }) => {
    msw.use(
      http.get(VACANCY_PATH, () => answerOf(args.answer)),
      http.get(COURT_COMMENT_PATH, () => answerOf(args.answer)),
      ...positionVacancyHandlers(ROWS),
    );
    if (args.answer === 'NOT_FOUND_ONCE_RESET')
      msw.use(
        http.delete(VACANCY_PATH, () => {
          msw.use(http.get(VACANCY_PATH, () => answerOf('NOT_FOUND')));
          return new HttpResponse(null, { status: 204 });
        }),
      );
  },
  component: PositionVacancySidePanelStory,
  parameters: {
    docs: {
      description: {
        component:
          'Le panneau ouvert par le stylo de la colonne "Alerte / statut". Le motif, la date et les justificatifs s\'enregistrent à chaque changement dès que le motif et la date sont connus. La story garde ce qui est déclaré tant qu\'elle tourne. Le statut affiché reste celui de la ligne puisque c\'est l\'API qui le calcule. Une juridiction vacante s\'ouvre par "Commenter le poste" et ne propose que le commentaire. Un ancien titulaire garde la vacance déclarée avant son départ avec la mention "N\'occupe plus le poste" : avec la réponse "NOT_FOUND_ONCE_RESET", la réinitialiser montre la juridiction vacante. Une autre réponse 404 dit que le magistrat a quitté le poste ou que la juridiction n\'est plus suivie. Une autre erreur propose de réessayer. Un membre ouvre le panneau par "Lire le commentaire". Il y lit le motif et la date d\'une vacance sans sa précision ni ses justificatifs et ne peut rien modifier.',
      },
    },
    layout: 'fullscreen',
    router: { initialEntries: ['/secretariat-general/csm/veille-des-postes'] },
  },
  title: 'Session/CSM/VeilleDesPostes/PositionVacancySidePanel',
} satisfies Meta<typeof PositionVacancySidePanelStory>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};

export const Member: StoryObj<typeof meta> = {
  args: { position: 'DECLARED' },
  beforeEach: ({ args, msw }) => {
    if (args.answer === 'FOUND') msw.use(...positionVacancyHandlers(ROWS, { asSecretariat: false }));
  },
  parameters: {
    router: { initialEntries: ['/transparences/pouvoir-de-proposition-du-csm/veille-des-postes'] },
  },
};
