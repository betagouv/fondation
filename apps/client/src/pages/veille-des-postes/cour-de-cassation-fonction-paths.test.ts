import { describe, expect, it } from 'vitest';

import { ROUTE_PATHS } from '@/utils/route-path.utils';

import { courDeCassationFonctionOf, courDeCassationFonctionPath } from './cour-de-cassation-fonction-paths';

describe('Cour de cassation fonction paths', () => {
  it('reads back the fonction of its path', () => {
    const path = courDeCassationFonctionPath('REFERENDARY_COUNSELLOR', ROUTE_PATHS.SG.CSM);

    expect(path).toBe(
      '/secretariat-general/csm/veille-des-postes/cour-de-cassation/conseillers-referendaires',
    );
    expect(courDeCassationFonctionOf(path.split('/').at(-1))).toBe('REFERENDARY_COUNSELLOR');
  });

  it('knows no fonction for an unknown or missing slug, which the tab sends to the first president', () => {
    expect(courDeCassationFonctionOf('juges')).toBeUndefined();
    expect(courDeCassationFonctionOf(undefined)).toBeUndefined();
  });
});
