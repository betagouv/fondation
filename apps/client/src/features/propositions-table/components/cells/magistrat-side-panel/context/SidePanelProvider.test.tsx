import { act, render } from '@testing-library/react';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { IntlProvider } from 'react-intl';
import { describe, expect, it, vi } from 'vitest';

import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { DataMemoryRouter } from '@/test-utils/DataMemoryRouter';
import { makeSessionPropositionList } from '@/test-utils/factories/session-proposition.factory';
import type { SessionProposition } from '@queries/sessions.queries';

import { useSidePanel, type SidePanelContextValue } from './side-panel.context';
import { SidePanelProvider } from './SidePanelProvider';

type ProviderProps = {
  isFetching: boolean;
  isResolvingOutOfListProposition?: boolean;
  onEndReached: () => void;
  outOfListProposition?: SessionProposition | null;
  propositions: SessionProposition[];
  totalCount: number;
};

function renderProvider(initialProps: ProviderProps, searchParams?: string) {
  const ref: { current: SidePanelContextValue | null } = { current: null };

  function Consumer() {
    ref.current = useSidePanel();
    return null;
  }

  const view = render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <NuqsTestingAdapter hasMemory searchParams={searchParams}>
        <DataMemoryRouter>
          <ConfirmModalProvider>
            <SidePanelProvider {...initialProps}>
              <Consumer />
            </SidePanelProvider>
          </ConfirmModalProvider>
        </DataMemoryRouter>
      </NuqsTestingAdapter>
    </IntlProvider>,
  );

  return {
    get panel() {
      if (!ref.current) throw new Error('panel context not ready');
      return ref.current;
    },
    rerender: (props: ProviderProps) =>
      view.rerender(
        <IntlProvider defaultLocale="fr" locale="fr">
          <NuqsTestingAdapter hasMemory>
            <DataMemoryRouter>
              <ConfirmModalProvider>
                <SidePanelProvider {...props}>
                  <Consumer />
                </SidePanelProvider>
              </ConfirmModalProvider>
            </DataMemoryRouter>
          </NuqsTestingAdapter>
        </IntlProvider>,
      ),
  };
}

const loadedPropositions = makeSessionPropositionList(['a', 'b']);
const allPropositions = makeSessionPropositionList(['a', 'b', 'c', 'd']);

function baseProps(overrides: Partial<ProviderProps> = {}): ProviderProps {
  return {
    isFetching: false,
    onEndReached: vi.fn(),
    propositions: loadedPropositions,
    totalCount: 4,
    ...overrides,
  };
}

describe('SidePanelProvider', () => {
  it('starts closed', () => {
    const view = renderProvider(baseProps());

    expect(view.panel.isOpen).toBe(false);
    expect(view.panel.activeProposition).toBeNull();
    expect(view.panel.hasPrevious).toBe(false);
    expect(view.panel.hasNext).toBe(false);
  });

  it('opens on the selected proposition', () => {
    const view = renderProvider(baseProps());

    act(() => view.panel.open('a'));

    expect(view.panel.isOpen).toBe(true);
    expect(view.panel.activeProposition?.id).toBe('a');
  });

  it('navigates within the loaded propositions', () => {
    const view = renderProvider(baseProps());

    act(() => view.panel.open('a'));
    act(() => view.panel.next());
    expect(view.panel.activeProposition?.id).toBe('b');

    act(() => view.panel.previous());
    expect(view.panel.activeProposition?.id).toBe('a');
  });

  it('disables previous on the first proposition and next on the last', () => {
    const view = renderProvider(baseProps({ propositions: allPropositions }));

    act(() => view.panel.open('a'));
    expect(view.panel.hasPrevious).toBe(false);
    expect(view.panel.hasNext).toBe(true);

    act(() => view.panel.open('d'));
    expect(view.panel.hasNext).toBe(false);
    expect(view.panel.hasPrevious).toBe(true);
  });

  it('loads more propositions and selects the next one once loaded', () => {
    const onEndReached = vi.fn();
    const view = renderProvider(baseProps({ onEndReached }));

    act(() => view.panel.open('b'));
    act(() => view.panel.next());

    expect(onEndReached).toHaveBeenCalledOnce();
    expect(view.panel.isOpen).toBe(true);

    view.rerender(baseProps({ isFetching: true, onEndReached }));
    view.rerender(baseProps({ onEndReached, propositions: allPropositions }));

    expect(view.panel.activeProposition?.id).toBe('c');
  });

  it('selects the next proposition served without an observable fetch', () => {
    const view = renderProvider(baseProps());

    act(() => view.panel.open('b'));
    act(() => view.panel.next());

    view.rerender(baseProps({ propositions: allPropositions }));

    expect(view.panel.activeProposition?.id).toBe('c');
  });

  it('abandons the pending load when fetching ends without new propositions', () => {
    const view = renderProvider(baseProps());

    act(() => view.panel.open('b'));
    act(() => view.panel.next());

    view.rerender(baseProps({ isFetching: true }));
    view.rerender(baseProps());
    view.rerender(baseProps({ propositions: allPropositions }));

    expect(view.panel.activeProposition?.id).toBe('b');
  });

  it('closes and clears the active proposition', () => {
    const view = renderProvider(baseProps());

    act(() => view.panel.open('a'));
    act(() => view.panel.close());

    expect(view.panel.isOpen).toBe(false);
    expect(view.panel.activeProposition).toBeNull();
  });

  it('drops a proposition deep link that matches no loaded proposition', async () => {
    const view = renderProvider(baseProps(), '?dossier=ghost');

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(view.panel.activeId).toBeNull();
    expect(view.panel.isOpen).toBe(false);
  });

  it('keeps a proposition deep link while the list is still fetching', () => {
    const view = renderProvider(baseProps({ isFetching: true, propositions: [] }), '?dossier=ghost');

    expect(view.panel.activeId).toBe('ghost');
  });

  it('serves a deep linked proposition the loaded rows do not hold', async () => {
    const [outOfListProposition] = makeSessionPropositionList(['z']);
    const view = renderProvider(baseProps({ outOfListProposition }), '?dossier=z');

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(view.panel.isOpen).toBe(true);
    expect(view.panel.activeProposition?.id).toBe('z');
    expect(view.panel.hasPrevious).toBe(false);
    expect(view.panel.hasNext).toBe(false);
  });

  it('keeps a proposition deep link while the proposition is resolved out of the list', async () => {
    const view = renderProvider(baseProps({ isResolvingOutOfListProposition: true }), '?dossier=z');

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(view.panel.activeId).toBe('z');
  });

  it('stays open when the active proposition drops out of the refreshed list', async () => {
    const view = renderProvider(baseProps());

    await act(async () => {
      view.panel.open('a');
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(view.panel.isOpen).toBe(true);

    view.rerender(baseProps({ propositions: makeSessionPropositionList(['b']) }));

    expect(view.panel.isOpen).toBe(true);
    expect(view.panel.activeProposition).toBeNull();
  });
});
