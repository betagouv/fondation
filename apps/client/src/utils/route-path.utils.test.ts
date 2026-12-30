import { describe, expect, it } from 'vitest';

import {
  backToPropositionsListSearch,
  redirectToGdsPath,
  redirectToMembreMagistratDetails,
} from './route-path.utils';

describe('redirectToMembreMagistratDetails', () => {
  it('redirects the old transparence URL to the membre magistrat details page', () => {
    const response = redirectToMembreMagistratDetails({
      params: { magistratId: 'magistrat-1' },
    });

    expect(response.status).toBe(302);
    expect(response.headers.get('Location')).toBe('/magistrats/magistrat-1');
  });
});

describe('redirectToGdsPath', () => {
  it('moves an old GDS URL under /gds and keeps the opened proposition', () => {
    const response = redirectToGdsPath({
      request: new Request(
        'http://localhost/secretariat-general/session/session-1/documents?dossier=proposition-1',
      ),
    });

    expect(response.status).toBe(302);
    expect(response.headers.get('Location')).toBe(
      '/secretariat-general/gds/session/session-1/documents?dossier=proposition-1',
    );
  });
});

describe('backToPropositionsListSearch', () => {
  it('keeps the filters of the list the rapport was opened from', () => {
    expect(
      backToPropositionsListSearch(
        { propositionsListSearch: '?filters=rapporteurs:user-1&dossier=proposition-1' },
        'proposition-2',
      ),
    ).toBe('?filters=rapporteurs%3Auser-1&dossier=proposition-2');
  });

  it('only opens the proposition when the rapport was reached otherwise', () => {
    expect(backToPropositionsListSearch(null, 'proposition-2')).toBe('?dossier=proposition-2');
  });
});
