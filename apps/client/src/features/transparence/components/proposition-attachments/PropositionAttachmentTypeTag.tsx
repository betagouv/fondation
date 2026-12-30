import { colors } from '@codegouvfr/react-dsfr';
import Tag from '@codegouvfr/react-dsfr/Tag';

import { assertNever } from '@/utils/types.util';

import {
  type PropositionAttachmentTypeEnum,
  usePropositionAttachmentTypeLabel,
} from './proposition-attachment-type';

function tagColors(type: PropositionAttachmentTypeEnum) {
  switch (type) {
    case 'FICHE_DE_JURIDICTION':
      return {
        background: colors.decisions.background.contrast.blueEcume.default,
        color: colors.decisions.text.label.blueEcume.default,
      };
    case 'NOTE_INTENTION':
      return {
        background: colors.decisions.background.contrast.greenEmeraude.default,
        color: colors.decisions.text.label.greenEmeraude.default,
      };
    case 'AUTRE':
      return {
        background: colors.decisions.background.contrast.grey.default,
        color: colors.decisions.text.label.grey.default,
      };
    default:
      return assertNever(type);
  }
}

export function PropositionAttachmentTypeTag(props: { type: PropositionAttachmentTypeEnum }) {
  const label = usePropositionAttachmentTypeLabel();

  return (
    <Tag as="span" small style={tagColors(props.type)}>
      {label(props.type)}
    </Tag>
  );
}
