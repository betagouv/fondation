import { render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { describe, expect, it } from 'vitest';

import { STORY_SESSION } from '@/shared/storybook/story-session';
import type { DetailedNominationSessionDto } from '@api/types';

import { TableauDeBordResumeDetails } from './TableauDeBordResumeDetails';

function renderDetails(dates: Partial<DetailedNominationSessionDto>) {
  return render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <TableauDeBordResumeDetails {...STORY_SESSION} {...dates} />
    </IntlProvider>,
  );
}

describe('TableauDeBordResumeDetails', () => {
  it('should leave out the DSJ presentation until its date is known', () => {
    renderDetails({ dsjPresentationDate: null });

    expect(screen.getByText('Échéance')).toBeInTheDocument();
    expect(screen.queryByText('Présentation DSJ')).not.toBeInTheDocument();
  });

  it('should show the DSJ presentation right after the due date', () => {
    const { container } = renderDetails({
      dsjPresentationDate: { day: 20, month: 3, year: 2026 },
      dueDate: { day: 13, month: 3, year: 2026 },
    });

    expect(container).toHaveTextContent(
      /Échéance\s*13\/03\/2026\s*Présentation DSJ\s*20\/03\/2026\s*Prise de poste/,
    );
  });
});
