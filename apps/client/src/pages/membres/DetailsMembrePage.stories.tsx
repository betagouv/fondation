import type { Meta, StoryObj } from '@storybook/react-vite';
import { http, HttpResponse } from 'msw';
import { generatePath } from 'react-router';

import { PageStory } from '@/shared/storybook/PageStory';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import type { DetailedMembreDto, SearchMagistratsResponseDto } from '@api/types';

import { DetailsMembrePage } from './DetailsMembrePage';

const MEMBRE: DetailedMembreDto = {
  email: 'helene.garnier@csm.justice.fr',
  excludedJuridictions: [
    { id: 'CA  LYON', label: "Cour d'appel de Lyon" },
    { id: 'TJ  VILLEFRANCHE SUR SAONE', label: 'Tribunal judiciaire de Villefranche-sur-Saône' },
  ],
  excludedMagistrats: [
    {
      currentPosition: {
        function: { id: 'JUGE', label: 'Juge' },
        juridiction: { id: 'TJ  LYON', label: 'Tribunal judiciaire de Lyon' },
      },
      grade: 'G1',
      id: 'magistrat-1',
      name: 'DURAND Claire',
      status: 'ACTIVE',
    },
    {
      currentPosition: null,
      grade: 'HH',
      id: 'magistrat-2',
      name: 'MARTIN Paul',
      status: 'INACTIVE',
    },
  ],
  firstName: 'Hélène',
  formation: { id: 'SIEGE', label: 'Siège' },
  gender: 'FEMALE',
  id: 'membre-2',
  lastName: 'Garnier',
  stats: [
    { count: 4, targetedGrade: 'I', year: 2026 },
    { count: 7, targetedGrade: 'HH', year: 2026 },
    { count: 3, targetedGrade: 'I', year: 2025 },
  ],
  titre: 'Mme la conseillère',
  titreDeDeport: 'la Première présidente',
};

const RESPONSES = [200, 404] as const;

function DetailsMembrePageStory(props: { response: (typeof RESPONSES)[number] }) {
  return (
    <PageStory
      // a new response needs a new fetch: the query cache lives in PageStory
      key={props.response}
      location={generatePath(ROUTE_PATHS.SG.MANAGE_SINGLE_MEMBRE, { userId: MEMBRE.id })}
      path={ROUTE_PATHS.SG.MANAGE_SINGLE_MEMBRE}
      view="sg"
    >
      <DetailsMembrePage />
    </PageStory>
  );
}

const meta = {
  args: { response: 200 },
  argTypes: { response: { control: 'inline-radio', options: RESPONSES } },
  beforeEach: ({ args, msw }) => {
    msw.use(
      http.get('*/api/membres/v1/:userId', () =>
        args.response === 404
          ? new HttpResponse(null, { status: 404 })
          : HttpResponse.json<DetailedMembreDto>(MEMBRE),
      ),
      http.get('*/api/magistrats/v1', () =>
        HttpResponse.json<SearchMagistratsResponseDto>({
          currentPageIndex: 1,
          items: [
            {
              currentPosition: {
                function: { id: 'SUBSTITUT', label: 'Substitut du procureur' },
                juridiction: { id: 'TJ  RENNES', label: 'Tribunal judiciaire de Rennes' },
              },
              firstName: 'Louise',
              grade: 'II',
              gradeAndJuridiction: 'II - TJ RENNES',
              id: 'magistrat-3',
              lastName: 'DUPONT',
              name: 'DUPONT Louise',
              status: 'ACTIVE',
              usedName: null,
            },
          ],
          totalCount: 1,
        }),
      ),
    );
  },
  component: DetailsMembrePageStory,
  parameters: { layout: 'fullscreen' },
  title: 'Pages/Details/Membre',
} satisfies Meta<typeof DetailsMembrePageStory>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
