import { describe, expect, it } from 'vitest';

import type { Observation } from '@queries/observations.queries';

import type { ActiveProposition, ActivePropositions } from './ObservationsModalContext';
import { modalReducer, type ModalState } from './ObservationsModalProvider';

const PROPOSITION: ActiveProposition = {
  sessionId: 'session-1',
  id: 'proposition-1',
  name: 'Camille DURAND',
};
const OTHER_PROPOSITION: ActiveProposition = {
  sessionId: 'session-1',
  id: 'proposition-2',
  name: 'Jean PETIT',
};
const OBSERVATION = { id: 'obs-1', dateReception: '2026-01-02' } as Observation;
const PROPOSITIONS: ActivePropositions = {
  items: [PROPOSITION, OTHER_PROPOSITION].map(({ id, name }) => ({ id, name })),
  sessionId: 'session-1',
};

const closed: ModalState = { status: 'closed' };

describe('modalReducer', () => {
  it('opens in view mode by default', () => {
    expect(modalReducer(closed, { proposition: PROPOSITION, type: 'open', mode: 'view' })).toEqual({
      status: 'view',
      proposition: PROPOSITION,
    });
  });

  it('opens directly in create mode as a standalone flow', () => {
    expect(modalReducer(closed, { proposition: PROPOSITION, type: 'open', mode: 'create' })).toEqual({
      status: 'create',
      proposition: PROPOSITION,
      standalone: true,
    });
  });

  it('goes to create from the list, keeping it non-standalone', () => {
    const view: ModalState = { status: 'view', proposition: PROPOSITION };
    expect(modalReducer(view, { type: 'goCreate' })).toEqual({
      status: 'create',
      proposition: PROPOSITION,
      standalone: false,
    });
  });

  it('ignores goCreate when there is no active proposition', () => {
    expect(modalReducer(closed, { type: 'goCreate' })).toBe(closed);
  });

  it('edits from the list (no proposition passed) as non-standalone, reusing the current proposition', () => {
    const view: ModalState = { status: 'view', proposition: PROPOSITION };
    expect(modalReducer(view, { type: 'edit', observation: OBSERVATION })).toEqual({
      proposition: PROPOSITION,
      status: 'edit',
      observation: OBSERVATION,
      standalone: false,
    });
  });

  it('edits directly (proposition passed) as standalone, using the given proposition', () => {
    expect(
      modalReducer(closed, { type: 'edit', observation: OBSERVATION, proposition: OTHER_PROPOSITION }),
    ).toEqual({
      proposition: OTHER_PROPOSITION,
      status: 'edit',
      observation: OBSERVATION,
      standalone: true,
    });
  });

  it('ignores edit without a proposition and without an active proposition', () => {
    expect(modalReducer(closed, { type: 'edit', observation: OBSERVATION })).toBe(closed);
  });

  it('exits a non-standalone flow back to the list view', () => {
    const editing: ModalState = {
      proposition: PROPOSITION,
      status: 'edit',
      observation: OBSERVATION,
      standalone: false,
    };
    expect(modalReducer(editing, { type: 'exit' })).toEqual({ status: 'view', proposition: PROPOSITION });
  });

  it('exits a standalone flow straight to closed', () => {
    const editing: ModalState = {
      proposition: PROPOSITION,
      status: 'edit',
      observation: OBSERVATION,
      standalone: true,
    };
    expect(modalReducer(editing, { type: 'exit' })).toEqual({ status: 'closed' });
  });

  it('exits the bare view to closed', () => {
    const view: ModalState = { status: 'view', proposition: PROPOSITION };
    expect(modalReducer(view, { type: 'exit' })).toEqual({ status: 'closed' });
  });

  it('opens the creation on several propositions of a session', () => {
    expect(modalReducer(closed, { type: 'openBatch', propositions: PROPOSITIONS })).toEqual({
      status: 'createBatch',
      propositions: PROPOSITIONS,
    });
  });

  it('exits the creation on several propositions straight to closed', () => {
    const creating: ModalState = { status: 'createBatch', propositions: PROPOSITIONS };
    expect(modalReducer(creating, { type: 'exit' })).toEqual({ status: 'closed' });
  });

  it('close always closes', () => {
    const editing: ModalState = {
      proposition: PROPOSITION,
      status: 'edit',
      observation: OBSERVATION,
      standalone: false,
    };
    expect(modalReducer(editing, { type: 'close' })).toEqual({ status: 'closed' });
  });
});
