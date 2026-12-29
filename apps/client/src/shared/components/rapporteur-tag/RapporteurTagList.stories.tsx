import type { Meta, StoryObj } from '@storybook/react-vite';

import { StoryQueryClient } from '@/shared/storybook/StoryQueryClient';
import { authKeys } from '@queries/auth.queries';

import { RapporteurTagList } from './RapporteurTagList';

const CAMILLE = { firstName: 'Camille', id: 'camille', lastName: 'Commun' };
const MARIE = { firstName: 'Marie', id: 'marie', lastName: 'Curie' };

const OTHER_RAPPORTEURS = [
  { firstName: 'Honorine', id: 'honorine', lastName: 'Valrose' },
  { firstName: 'Ada', id: 'ada', lastName: 'Lovelace' },
  { firstName: 'Jean-Pierre', id: 'jean-pierre', lastName: 'de la Tour' },
  MARIE,
  { firstName: 'Sophie', id: 'sophie', lastName: 'Siège' },
  { firstName: 'Paul', id: 'paul', lastName: 'Parquet' },
];

function RapporteurTagListStory(props: { excludedJuridiction: boolean; max: number }) {
  const camille = props.excludedJuridiction
    ? { ...CAMILLE, excludedTitle: "Juridiction exclue pour Camille COMMUN : Cour d'appel de Lyon" }
    : CAMILLE;

  return (
    <StoryQueryClient
      seed={(client) =>
        client.setQueryData(authKeys.introspectSession(), { ...MARIE, role: 'MEMBRE_DU_SIEGE' })
      }
    >
      <RapporteurTagList max={props.max} rapporteurs={[camille, ...OTHER_RAPPORTEURS]} />
    </StoryQueryClient>
  );
}

const meta = {
  title: 'Shared/RapporteurTagList',
  component: RapporteurTagListStory,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  argTypes: {
    max: { control: { min: 1, type: 'number' } },
  },
  args: {
    excludedJuridiction: false,
    max: 3,
  },
} satisfies Meta<typeof RapporteurTagListStory>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
