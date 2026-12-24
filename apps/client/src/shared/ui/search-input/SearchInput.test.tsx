import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ComponentProps, createRef, useState } from 'react';
import { IntlProvider } from 'react-intl';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';

import { SearchInput } from './SearchInput';

function renderSearchInput(props: Partial<ComponentProps<typeof SearchInput>> = {}) {
  return render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <SearchInput onChange={() => {}} onClear={() => {}} value="" {...props} />
    </IntlProvider>,
  );
}

describe('SearchInput', () => {
  it('should show the magnifier and no clear button when empty', () => {
    const { container } = renderSearchInput();

    expect(container.querySelector('.fr-icon-search-line')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Effacer la recherche' })).not.toBeInTheDocument();
  });

  it('should hide the magnifier while the empty input is focused', async () => {
    const user = userEvent.setup();
    const { container } = renderSearchInput();

    await user.click(screen.getByRole('textbox'));
    expect(container.querySelector('.fr-icon-search-line')).not.toBeInTheDocument();

    await user.tab();
    expect(container.querySelector('.fr-icon-search-line')).toBeInTheDocument();
  });

  it('should notify each typed value', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    renderSearchInput({ onChange });

    await user.type(screen.getByRole('textbox'), 'ab');

    expect(onChange).toHaveBeenNthCalledWith(1, 'a');
    expect(onChange).toHaveBeenNthCalledWith(2, 'b');
  });

  it('should notify the onChange of its input props before its own', async () => {
    const user = userEvent.setup();
    const calls: string[] = [];
    renderSearchInput({
      inputProps: { onChange: (event) => calls.push(`input ${event.target.value}`) },
      onChange: (value) => calls.push(`search ${value}`),
    });

    await user.type(screen.getByRole('textbox'), 'a');

    expect(calls).toEqual(['input a', 'search a']);
  });

  it('should give its input to the ref a combobox drives it by', () => {
    const ref = createRef<HTMLInputElement>();
    renderSearchInput({ ref });

    expect(ref.current).toBe(screen.getByRole('textbox'));
  });

  it('should leave out the search landmark for a field of a form', () => {
    renderSearchInput({ landmark: false });

    expect(screen.queryByRole('search')).not.toBeInTheDocument();
  });

  it('should replace the magnifier with a clear button once there is text', () => {
    const { container } = renderSearchInput({ value: 'tarabeux' });

    expect(container.querySelector('.fr-icon-search-line')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Effacer la recherche' })).toBeInTheDocument();
  });

  it('should clear the search on clear button click', async () => {
    const user = userEvent.setup();
    const onClear = vi.fn();
    renderSearchInput({ onClear, value: 'tarabeux' });

    await user.click(screen.getByRole('button', { name: 'Effacer la recherche' }));

    expect(onClear).toHaveBeenCalledOnce();
  });

  it('should keep the focus in the input while its clear button is pressed', async () => {
    const user = userEvent.setup();
    const onBlur = vi.fn();
    renderSearchInput({ inputProps: { onBlur }, value: 'tarabeux' });

    await user.click(screen.getByRole('textbox'));
    await user.click(screen.getByRole('button', { name: 'Effacer la recherche' }));

    expect(onBlur).not.toHaveBeenCalled();
  });

  it('should give the focus back to the input once the search is cleared', async () => {
    const user = userEvent.setup();
    function ClearableSearchInput() {
      const [value, setValue] = useState('tarabeux');
      return <SearchInput onChange={setValue} onClear={() => setValue('')} value={value} />;
    }
    render(
      <IntlProvider defaultLocale="fr" locale="fr">
        <ClearableSearchInput />
      </IntlProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Effacer la recherche' }));

    expect(screen.getByRole('textbox')).toHaveFocus();
  });

  it('should have no accessibility violations', async () => {
    const { container } = renderSearchInput({ value: 'tarabeux' });

    expect(await axe(container)).toHaveNoViolations();
  });
});
