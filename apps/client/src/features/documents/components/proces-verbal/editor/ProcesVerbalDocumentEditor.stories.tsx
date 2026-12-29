import type { Meta, StoryObj } from '@storybook/react-vite';

import {
  procesVerbalBlocks,
  type BlocksState,
} from '@/features/documents/components/document-blocks.fixtures';
import { STORY_USERS } from '@/shared/storybook/story-users';
import { StoryQueryClient } from '@/shared/storybook/StoryQueryClient';
import { ToastProvider } from '@/shared/ui/toast';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import { authKeys } from '@queries/auth.queries';

import { ProcesVerbalDocumentEditor } from './ProcesVerbalDocumentEditor';

// the editor reads its blocks once: the key starts it again when a control changes them
function ProcesVerbalDocumentEditorStory(
  props: BlocksState & { deport: boolean; note: boolean; noteOutdatedBy: 'DEPORT' | 'DESIGNATION' },
) {
  return (
    <StoryQueryClient seed={(client) => client.setQueryData(authKeys.introspectSession(), STORY_USERS.sg)}>
      <ToastProvider>
        <div className="fr-py-6v mx-auto w-full max-w-7xl">
          <ProcesVerbalDocumentEditor
            blocks={procesVerbalBlocks(props)}
            key={`${props.note}-${props.noteOutdatedBy}-${props.outdated}-${props.deport}-${props.rewritten}`}
            procesVerbalId="proces-verbal-1"
            sessionId="session-1"
          />
        </div>
      </ToastProvider>
    </StoryQueryClient>
  );
}

const meta = {
  args: { deport: true, note: true, noteOutdatedBy: 'DEPORT', outdated: false, rewritten: true },
  argTypes: { noteOutdatedBy: { control: 'inline-radio', options: ['DEPORT', 'DESIGNATION'] } },
  component: ProcesVerbalDocumentEditorStory,
  parameters: {
    layout: 'fullscreen',
    router: {
      initialEntries: [
        '/secretariat-general/gds/session/session-1/docs/pv/proces-verbal-1/validation/edition',
      ],
      path: ROUTE_PATHS.SG.GDS.PROCES_VERBAL_EDIT,
    },
  },
  title: 'Features/DocumentEditor/ProcesVerbal',
} satisfies Meta<typeof ProcesVerbalDocumentEditorStory>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
