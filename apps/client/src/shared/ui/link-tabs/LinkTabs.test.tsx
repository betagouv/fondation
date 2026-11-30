import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BrowserRouter } from 'react-router';
import { describe, expect, it } from 'vitest';

import { LinkTab, LinkTabs } from './LinkTabs';

describe('LinkTab', () => {
  it('keeps the query of the page, written there without the router knowing', async () => {
    window.history.replaceState(null, '', '/siege');
    render(
      <BrowserRouter>
        <LinkTabs ariaLabel="Formations">
          <LinkTab keepsQuery label="Parquet" to="/parquet" />
        </LinkTabs>
      </BrowserRouter>,
    );
    window.history.replaceState(null, '', '/siege?filters=followUps%3A%5B%22ALERT%22%5D');

    await userEvent.click(screen.getByRole('link', { name: 'Parquet' }));

    expect(`${window.location.pathname}${window.location.search}`).toBe(
      '/parquet?filters=followUps%3A%5B%22ALERT%22%5D',
    );
  });
});
