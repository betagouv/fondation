import type { Meta, StoryObj } from '@storybook/react-vite';
import { http, HttpResponse } from 'msw';
import { useState } from 'react';

import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { StoryQueryClient } from '@/shared/storybook/StoryQueryClient';
import { ToastProvider } from '@/shared/ui/toast';

import { type EditedPosition, PositionVacancySidePanel } from './PositionVacancySidePanel';
import { positionVacancyHandlers, storyHolderOf } from './veille-des-postes.story-fixtures';

const EDITED: EditedPosition = {
  ...storyHolderOf(2, { held: true, movesAfterSevenYears: true }),
  commented: { juridictionId: 'CA  AMIENS' },
  id: 'magistrat-2',
  installationDate: { day: 1, month: 9, year: 2021 },
  juridictionLabel: "Cour d'appel d'Amiens",
  magistrat: {
    id: 'magistrat-2',
    name: 'CARON Hélène',
    title: "Première présidente de la cour d'appel d'Amiens",
  },
};

/** "Autre motif" with its detail and an attachment that a membre does not read */
const DECLARED: EditedPosition = {
  ...storyHolderOf(7, { held: true, movesAfterSevenYears: true }),
  commented: { juridictionId: 'CA  DOUAI' },
  id: 'magistrat-7',
  installationDate: { day: 4, month: 1, year: 2022 },
  juridictionLabel: "Cour d'appel de Douai",
  magistrat: {
    id: 'magistrat-7',
    name: 'MARTIN Paul',
    title: "Premier président de la cour d'appel de Douai",
  },
};

const VACANT: EditedPosition = {
  ...storyHolderOf(9, { held: false, movesAfterSevenYears: true }),
  commented: { juridictionId: 'CA  REIMS' },
  id: 'CA  REIMS',
  installationDate: null,
  juridictionLabel: "Cour d'appel de Reims",
  magistrat: null,
};

const POSITIONS = { DECLARED, HELD: EDITED, VACANT };
const ANSWERS = ['FOUND', 'NOT_FOUND', 'FAILED'] as const;

const JURIDICTION_COMMENT_PATH = '*/api/veille-des-postes/v1/juridictions/:juridictionId/commentaire';
const VACANCY_PATH = '*/api/veille-des-postes/v1/titulaires/:magistratId/vacance';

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
    ...VACANT,
    commentPreview: { isCut: false, text: 'Intérim assuré par le président de chambre le plus ancien' },
    juridiction: { id: 'CA  REIMS' },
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
      http.get(JURIDICTION_COMMENT_PATH, () => answerOf(args.answer)),
      ...positionVacancyHandlers(ROWS),
    );
  },
  component: PositionVacancySidePanelStory,
  parameters: {
    docs: {
      description: {
        component:
          "Le panneau ouvert par le stylo de la colonne \"Alerte / statut\". Le motif, la date et les justificatifs s'enregistrent à chaque changement dès que le motif et la date sont connus. La story garde ce qui est déclaré tant qu'elle tourne. Le statut affiché reste celui de la ligne puisque c'est l'API qui le calcule. Une juridiction vacante s'ouvre par \"Commenter le poste\" et ne propose que le commentaire. Une réponse 404 dit que le magistrat a quitté le poste ou que la juridiction n'est plus suivie. Une autre erreur propose de réessayer. Un membre ouvre le panneau par \"Lire le commentaire\". Il y lit le motif et la date d'une vacance sans sa précision ni ses justificatifs et ne peut rien modifier.",
      },
    },
    layout: 'fullscreen',
    router: { initialEntries: ['/secretariat-general/csm/veille-des-postes'] },
  },
  title: 'Session/CSM/VeilleDesPostes/PositionVacancySidePanel',
} satisfies Meta<typeof PositionVacancySidePanelStory>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};

export const Membre: StoryObj<typeof meta> = {
  args: { position: 'DECLARED' },
  beforeEach: ({ args, msw }) => {
    if (args.answer === 'FOUND') msw.use(...positionVacancyHandlers(ROWS, { asSecretariat: false }));
  },
  parameters: {
    router: { initialEntries: ['/transparences/pouvoir-de-proposition-du-csm/veille-des-postes'] },
  },
};
