import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { NewsText } from './NewsText';

function renderText(text: string) {
  return render(<NewsText text={text} />).container.firstElementChild;
}

describe('NewsText', () => {
  it('puts in bold what the text frames with double asterisks', () => {
    const paragraph = renderText('Une **pastille** vous signale ceux que vous n’avez pas lus.');

    expect(paragraph?.innerHTML).toBe(
      'Une <strong>pastille</strong> vous signale ceux que vous n’avez pas lus.',
    );
  });

  it('leaves no empty node when the bold opens or closes the text', () => {
    const paragraph = renderText('**Nouveau** : les nouveautés de Fondation **en un clic**');

    expect(paragraph?.innerHTML).toBe(
      '<strong>Nouveau</strong> : les nouveautés de Fondation <strong>en un clic</strong>',
    );
  });

  it('shows a text without bold as it is', () => {
    expect(renderText('Le tri des dossiers suit l’ordre protocolaire.')?.innerHTML).toBe(
      'Le tri des dossiers suit l’ordre protocolaire.',
    );
  });
});
