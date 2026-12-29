import { describe, expect, it } from 'vitest';

import {
  backToFilesListSearch,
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
  it('moves an old GDS URL under /gds and keeps the opened file', () => {
    const response = redirectToGdsPath({
      request: new Request('http://localhost/secretariat-general/session/session-1/documents?dossier=file-1'),
    });

    expect(response.status).toBe(302);
    expect(response.headers.get('Location')).toBe(
      '/secretariat-general/gds/session/session-1/documents?dossier=file-1',
    );
  });
});

describe('backToFilesListSearch', () => {
  it('keeps the filters of the list the rapport was opened from', () => {
    expect(
      backToFilesListSearch({ filesListSearch: '?filters=rapporteurs:user-1&dossier=file-1' }, 'file-2'),
    ).toBe('?filters=rapporteurs%3Auser-1&dossier=file-2');
  });

  it('only opens the file when the rapport was reached otherwise', () => {
    expect(backToFilesListSearch(null, 'file-2')).toBe('?dossier=file-2');
  });
});
