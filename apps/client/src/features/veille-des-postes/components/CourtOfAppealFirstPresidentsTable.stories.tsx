import type { Meta, StoryObj } from '@storybook/react-vite';
import { http, HttpResponse } from 'msw';
import { useState } from 'react';

import { PinnedHeader } from '@/shared/components/pinned-header';
import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { StoryQueryClient } from '@/shared/storybook/StoryQueryClient';
import { ToastProvider } from '@/shared/ui/toast';
import type { ListedCourtOfAppealFirstPresidentsDto } from '@api/types';

import { CourtOfAppealFirstPresidentsTable } from './CourtOfAppealFirstPresidentsTable';
import {
  positionVacancyHandlers,
  STORY_FORMER_HOLDER,
  storyStatusFor,
  storyCommentPreviewOf,
  storyCounts,
  storyHolderOf,
} from './veille-des-postes.story-fixtures';

type CourtOfAppeal = ListedCourtOfAppealFirstPresidentsDto['items'][number];

const COURTS = [
  "Cour d'appel d'Agen",
  "Cour d'appel d'Aix en Provence",
  "Cour d'appel d'Amiens",
  "Cour d'appel d'Angers",
  "Cour d'appel de Basse-Terre",
  "Cour d'appel de Bastia",
  "Cour d'appel de Besançon",
  "Cour d'appel de Bordeaux",
  "Cour d'appel de Bourges",
  "Cour d'appel de Caen",
  "Cour d'appel de Cayenne",
  "Cour d'appel de Chambéry",
  "Cour d'appel de Colmar",
  "Cour d'appel de Dijon",
  "Cour d'appel de Douai",
  "Cour d'appel de Fort-de-France",
  "Cour d'appel de Grenoble",
  "Cour d'appel de Limoges",
  "Cour d'appel de Lyon",
  "Cour d'appel de Metz",
  "Cour d'appel de Montpellier",
  "Cour d'appel de Nancy",
  "Cour d'appel de Nîmes",
  "Cour d'appel de Nouméa",
  "Cour d'appel d'Orléans",
  "Cour d'appel de Papeete",
  "Cour d'appel de Paris",
  "Cour d'appel de Pau",
  "Cour d'appel de Poitiers",
  "Cour d'appel de Reims",
  "Cour d'appel de Rennes",
  "Cour d'appel de Riom",
  "Cour d'appel de Rouen",
  "Cour d'appel de Saint-Denis de la Réunion",
  "Cour d'appel de Toulouse",
  "Cour d'appel de Versailles",
];
const LAST_NAMES = [
  'AUBERT',
  'BENALI',
  'CARON',
  'DIALLO',
  'FONTAINE',
  'HOARAU',
  'LACROIX',
  'NGUYEN',
  'VIDAL',
];
const FIRST_NAMES = ['Claire', 'Karim', 'Hélène', 'Mamadou', 'Pierre', 'Léa', 'Sophie'];

/** one of the rows without installation date */
const FORMER_HOLDER_COURT = 4;
const VACANT_COURT = 9;

const COURTS_OF_APPEAL: CourtOfAppeal[] = COURTS.map((label, index) =>
  index === VACANT_COURT
    ? {
        ...storyHolderOf(index, { held: false, movesAfterSevenYears: true }),
        applicationCount: index % 4,
        commentPreview: { isCut: false, text: 'Intérim assuré par le président de chambre le plus ancien' },
        court: { id: `${index}`, label },
        installationDate: null,
        magistrat: null,
      }
    : {
        ...(index === FORMER_HOLDER_COURT
          ? STORY_FORMER_HOLDER
          : storyHolderOf(index, { held: true, movesAfterSevenYears: true })),
        applicationCount: index % 4,
        commentPreview: storyCommentPreviewOf(index),
        court: { id: `${index}`, label },
        installationDate:
          index % 11 === 4
            ? null
            : { day: 1 + (index % 27), month: 1 + (index % 12), year: 2019 + (index % 7) },
        magistrat: {
          id: `magistrat-${index}`,
          name: `${LAST_NAMES[index % LAST_NAMES.length]} ${FIRST_NAMES[index % FIRST_NAMES.length]}`,
          positionId: index,
          title: `Premier président de la ${label.charAt(0).toLowerCase()}${label.slice(1)}`,
        },
      },
);

const courtsHandlerFor = (reader: { asSecretariat: boolean }) =>
  http.get('*/api/veille-des-postes/v1/cours-d-appel', ({ request }) => {
    const params = new URL(request.url).searchParams;
    const search = params.get('search')?.toLowerCase();
    const page = Number(params.get('page') ?? 1);
    const limit = Number(params.get('limit') ?? 20);

    const searched = COURTS_OF_APPEAL.filter(
      (court) => !search || `${court.court.label} ${court.magistrat?.name}`.toLowerCase().includes(search),
    );
    const counts = storyCounts(searched);

    return HttpResponse.json<ListedCourtOfAppealFirstPresidentsDto>({
      ...counts,
      currentPageIndex: page,
      items: searched
        .slice((page - 1) * limit, page * limit)
        .map((court) => ({ ...court, status: storyStatusFor(court.status, reader) })),
      nextPageIndex: page * limit < searched.length ? page + 1 : undefined,
      totalCount: searched.length,
    });
  });

function CourtOfAppealFirstPresidentsStory() {
  const [filtersSlot, setFiltersSlot] = useState<HTMLDivElement | null>(null);
  const [titleSlot, setTitleSlot] = useState<HTMLSpanElement | null>(null);

  return (
    <StoryQueryClient>
      <ToastProvider>
        <ConfirmModalProvider>
          <PinnedHeader
            bar={(isPinned) => (
              <div className="fr-container flex flex-col gap-y-4">
                <h1 className="fr-h3 fr-mb-0">
                  Veille des postes
                  {isPinned && <span ref={setTitleSlot} />}
                </h1>
                <div className="min-h-10" ref={setFiltersSlot} />
              </div>
            )}
            barClassName="fr-pt-6v"
            contentClassName="fr-container fr-mt-6v fr-mb-8v"
          >
            <CourtOfAppealFirstPresidentsTable
              filtersSlot={filtersSlot}
              onSidePanelToggle={() => {}}
              titleSlot={titleSlot}
            />
          </PinnedHeader>
        </ConfirmModalProvider>
      </ToastProvider>
    </StoryQueryClient>
  );
}

const meta = {
  beforeEach: ({ msw }) => {
    msw.use(courtsHandlerFor({ asSecretariat: true }), ...positionVacancyHandlers(COURTS_OF_APPEAL));
  },
  component: CourtOfAppealFirstPresidentsStory,
  parameters: {
    docs: {
      description: {
        component:
          'Une ligne par cour d\'appel, par ordre alphabétique du ressort, avec son premier président. Le tribunal supérieur d\'appel de Saint-Pierre-et-Miquelon a aussi sa ligne avec son président. Une juridiction sans titulaire est "Vacant". Si une vacance était déclarée avant le départ du titulaire, il reste affiché en gris avec "N\'occupe plus le poste". La recherche porte sur le ressort et sur le magistrat. Le filtre "Alerte / statut" donne le nombre de cours de chaque valeur. La story ne filtre pas, c\'est l\'API qui le fait. En défilant, l\'en-tête se colle en haut et le compteur des lignes vues apparaît à côté du titre, par pages de 20. La colonne "Candidatures" donne le nombre de candidatures en cours pour la juridiction et, s\'il y en a, mène à leur liste.',
      },
    },
    layout: 'fullscreen',
    router: { initialEntries: ['/secretariat-general/csm/veille-des-postes/cours-d-appel'] },
  },
  title: 'Session/CSM/VeilleDesPostes/CourtOfAppealFirstPresidentsTable',
} satisfies Meta<typeof CourtOfAppealFirstPresidentsStory>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};

export const Member: StoryObj<typeof meta> = {
  beforeEach: ({ msw }) => {
    msw.use(
      courtsHandlerFor({ asSecretariat: false }),
      ...positionVacancyHandlers(COURTS_OF_APPEAL, { asSecretariat: false }),
    );
  },
  parameters: {
    router: {
      initialEntries: ['/transparences/pouvoir-de-proposition-du-csm/veille-des-postes/cours-d-appel'],
    },
  },
};
