import { render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { describe, expect, it } from 'vitest';

import { DocumentViewer } from './DocumentViewer';

describe('DocumentViewer', () => {
  it('opens a link of the document in a new tab so that the preview stays', () => {
    render(
      <IntlProvider locale="fr">
        <DocumentViewer
          html='<html><body><a href="http://lolfi.test/portail/">portail</a></body></html>'
          title="l'appel"
        />
      </IntlProvider>,
    );
    const page = new DOMParser().parseFromString(
      screen.getByTitle("Aperçu de l'appel").getAttribute('srcdoc') ?? '',
      'text/html',
    );

    expect(page.querySelector('base')?.target).toBe('_blank');
  });
});
