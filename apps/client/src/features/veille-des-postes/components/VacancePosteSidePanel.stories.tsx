import type { Meta, StoryObj } from '@storybook/react-vite';
import { http, HttpResponse } from 'msw';
import { useState } from 'react';

import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { StoryQueryClient } from '@/shared/storybook/StoryQueryClient';
import { ToastProvider } from '@/shared/ui/toast';

import { type EditedPoste, VacancePosteSidePanel } from './VacancePosteSidePanel';
import {
  STORY_FORMER_MAGISTRAT,
  storyMagistratOf,
  vacancePosteHandlers,
} from './veille-des-postes.story-fixtures';

const EDITED: EditedPoste = {
  ...storyMagistratOf(2, { held: true, movesAfterSevenYears: true }),
  commented: { juridictionId: 'CA  AMIENS' },
  id: 'CA  AMIENS',
  installationDate: { day: 1, month: 9, year: 2021 },
  juridictionLabel: "Cour d'appel d'Amiens",
  magistrat: {
    id: 'magistrat-2',
    name: 'CARON Hélène',
    posteId: 2,
    title: "Première présidente de la cour d'appel d'Amiens",
  },
};

/** "Autre motif" with its detail and an attachment that a membre does not read */
const DECLARED: EditedPoste = {
  ...storyMagistratOf(7, { held: true, movesAfterSevenYears: true }),
  commented: { juridictionId: 'CA  DOUAI' },
  id: 'CA  DOUAI',
  installationDate: { day: 4, month: 1, year: 2022 },
  juridictionLabel: "Cour d'appel de Douai",
  magistrat: {
    id: 'magistrat-7',
    name: 'MARTIN Paul',
    posteId: 7,
    title: "Premier président de la cour d'appel de Douai",
  },
};

const FORMER_MAGISTRAT: EditedPoste = {
  ...STORY_FORMER_MAGISTRAT,
  commented: { juridictionId: 'CA  METZ' },
  id: 'CA  METZ',
  installationDate: null,
  juridictionLabel: "Cour d'appel de Metz",
  magistrat: {
    id: 'magistrat-3',
    name: 'DIALLO Mamadou',
    posteId: 3,
    title: "Premier président de la cour d'appel de Metz",
  },
};

const VACANT: EditedPoste = {
  ...storyMagistratOf(9, { held: false, movesAfterSevenYears: true }),
  commented: { juridictionId: 'CA  REIMS' },
  id: 'CA  REIMS',
  installationDate: null,
  juridictionLabel: "Cour d'appel de Reims",
  magistrat: null,
};

const POSTES = { DECLARED, FORMER_MAGISTRAT, HELD: EDITED, VACANT };
const ANSWERS = ['FOUND', 'NOT_FOUND_ONCE_RESET', 'NOT_FOUND', 'FAILED'] as const;

const JURIDICTION_COMMENT_PATH = '*/api/veille-des-postes/v1/juridictions/:juridictionId/commentaire';
const VACANCE_PATH = '*/api/veille-des-postes/v1/magistrats/:magistratId/postes/:posteId/vacance';

/** an answer other than found replaces the one of the story: undefined lets the story answer */
function answerOf(answer: (typeof ANSWERS)[number]) {
  if (answer === 'NOT_FOUND') return new HttpResponse(null, { status: 404 });
  if (answer === 'FAILED') return new HttpResponse(null, { status: 500 });
  return undefined;
}

function VacancePosteSidePanelStory(props: { answer: (typeof ANSWERS)[number]; poste: keyof typeof POSTES }) {
  const [isLeaveBlocked, setLeaveBlocked] = useState(false);

  return (
    <StoryQueryClient key={`${props.poste} ${props.answer}`}>
      <ToastProvider>
        <ConfirmModalProvider>
          <VacancePosteSidePanel
            edited={POSTES[props.poste]}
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
    ...FORMER_MAGISTRAT,
    commentPreview: { isCut: false, text: 'Intérim assuré par la première présidente de chambre' },
    juridiction: { id: 'CA  METZ' },
  },
  {
    ...VACANT,
    commentPreview: { isCut: false, text: 'Intérim assuré par le président de chambre le plus ancien' },
    juridiction: { id: 'CA  REIMS' },
  },
];

const meta = {
  title: 'Session/CSM/VeilleDesPostes/VacancePosteSidePanel',
  component: VacancePosteSidePanelStory,
  parameters: {
    docs: {
      description: {
        component:
          'Le panneau ouvert par le stylo de la colonne "Alerte / statut". Le motif, la date et les justificatifs s\'enregistrent à chaque changement dès que le motif et la date sont connus. La story garde ce qui est déclaré tant qu\'elle tourne. Le statut affiché reste celui de la ligne puisque c\'est l\'API qui le calcule. Une juridiction vacante s\'ouvre par "Commenter le poste" et ne propose que le commentaire. Un ancien magistrat garde la vacance déclarée avant son départ avec la mention "N\'occupe plus le poste" : avec la réponse "NOT_FOUND_ONCE_RESET", la réinitialiser montre la juridiction vacante. Une autre réponse 404 dit que le magistrat a quitté le poste ou que la juridiction n\'est plus suivie. Une autre erreur propose de réessayer. Un membre ouvre le panneau par "Lire le commentaire". Il y lit le motif et la date d\'une vacance sans sa précision ni ses justificatifs et ne peut rien modifier.',
      },
    },
    layout: 'fullscreen',
    router: { initialEntries: ['/secretariat-general/csm/veille-des-postes'] },
  },
  argTypes: {
    answer: { control: 'inline-radio', options: ANSWERS },
    poste: { control: 'inline-radio', options: Object.keys(POSTES) },
  },
  args: { answer: 'FOUND', poste: 'HELD' },
  beforeEach: ({ args, msw }) => {
    msw.use(
      http.get(VACANCE_PATH, () => answerOf(args.answer)),
      http.get(JURIDICTION_COMMENT_PATH, () => answerOf(args.answer)),
      ...vacancePosteHandlers(ROWS),
    );
  },
} satisfies Meta<typeof VacancePosteSidePanelStory>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};

export const Membre: StoryObj<typeof meta> = {
  args: { poste: 'DECLARED' },
  beforeEach: ({ args, msw }) => {
    if (args.answer === 'FOUND') msw.use(...vacancePosteHandlers(ROWS, { asSecretariat: false }));
  },
  parameters: {
    router: { initialEntries: ['/transparences/pouvoir-de-proposition-du-csm/veille-des-postes'] },
  },
};
