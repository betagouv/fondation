import { describe, expect, it } from 'vitest';

import { ROUTE_PATHS } from '@/utils/route-path.utils';

import { courDeCassationPositionOf, courDeCassationPositionPath } from './cour-de-cassation-position-paths';

describe('Cour de cassation position paths', () => {
  it('reads back the position of its path', () => {
    const path = courDeCassationPositionPath('REFERENDARY_COUNSELLOR', ROUTE_PATHS.SG.CSM);

    expect(path).toBe(
      '/secretariat-general/csm/veille-des-postes/cour-de-cassation/conseillers-referendaires',
    );
    expect(courDeCassationPositionOf(path.split('/').at(-1))).toBe('REFERENDARY_COUNSELLOR');
  });

  it('knows no position for an unknown or missing slug, which the tab sends to the first president', () => {
    expect(courDeCassationPositionOf('juges')).toBeUndefined();
    expect(courDeCassationPositionOf(undefined)).toBeUndefined();
  });
});
