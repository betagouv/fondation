import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { MagistratGradeAndPoste } from './MagistratGradeAndPoste';

const LYON = { id: 'TJ  LYON', label: 'Tribunal judiciaire de Lyon' };

describe('MagistratGradeAndPoste', () => {
  it.each([
    [
      'his grade and his poste',
      { fonction: { id: 'JUGE', label: 'Juge' }, juridiction: LYON },
      'G1',
      'G1 - Juge Tribunal judiciaire de Lyon',
    ],
    ['his grade alone without a poste', null, 'HH', 'HH'],
    [
      'the code of a juridiction without a label',
      { fonction: null, juridiction: { id: 'TJ  X', label: null } },
      'G2',
      'G2 - TJ  X',
    ],
  ])('shows %s', (_, currentPoste, grade, text) => {
    const { container } = render(<MagistratGradeAndPoste currentPoste={currentPoste} grade={grade} />);

    expect(container.textContent).toBe(text);
  });
});
