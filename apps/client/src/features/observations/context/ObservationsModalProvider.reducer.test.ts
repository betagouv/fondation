import { describe, expect, it } from 'vitest';

import type { Observation } from '@queries/observations.queries';

import type { ActiveProposition, ActivePropositions } from './ObservationsModalContext';
import { modalReducer, type ModalState } from './ObservationsModalProvider';

const PROPOSITION: ActiveProposition = {
  id: 'proposition-1',
  name: 'Camille DURAND',
  sessionId: 'session-1',
};
const OTHER_PROPOSITION: ActiveProposition = {
  id: 'proposition-2',
  name: 'Jean PETIT',
  sessionId: 'session-1',
};
const OBSERVATION = { dateReception: '2026-01-02', id: 'obs-1' } as Observation;
const PROPOSITIONS: ActivePropositions = {
  items: [PROPOSITION, OTHER_PROPOSITION].map(({ id, name }) => ({ id, name })),
  sessionId: 'session-1',
};

const closed: ModalState = { status: 'closed' };

describe('modalReducer', () => {
  it('opens in view mode by default', () => {
    expect(modalReducer(closed, { mode: 'view', proposition: PROPOSITION, type: 'open' })).toEqual({
      proposition: PROPOSITION,
      status: 'view',
    });
  });

  it('opens directly in create mode as a standalone flow', () => {
    expect(modalReducer(closed, { mode: 'create', proposition: PROPOSITION, type: 'open' })).toEqual({
      proposition: PROPOSITION,
      standalone: true,
      status: 'create',
    });
  });

  it('goes to create from the list, keeping it non-standalone', () => {
    const view: ModalState = { proposition: PROPOSITION, status: 'view' };
    expect(modalReducer(view, { type: 'goCreate' })).toEqual({
      proposition: PROPOSITION,
      standalone: false,
      status: 'create',
    });
  });

  it('ignores goCreate when there is no active proposition', () => {
    expect(modalReducer(closed, { type: 'goCreate' })).toBe(closed);
  });

  it('edits from the list (no proposition passed) as non-standalone, reusing the current proposition', () => {
    const view: ModalState = { proposition: PROPOSITION, status: 'view' };
    expect(modalReducer(view, { observation: OBSERVATION, type: 'edit' })).toEqual({
      observation: OBSERVATION,
      proposition: PROPOSITION,
      standalone: false,
      status: 'edit',
    });
  });

  it('edits directly (proposition passed) as standalone, using the given proposition', () => {
    expect(
      modalReducer(closed, { observation: OBSERVATION, proposition: OTHER_PROPOSITION, type: 'edit' }),
    ).toEqual({
      observation: OBSERVATION,
      proposition: OTHER_PROPOSITION,
      standalone: true,
      status: 'edit',
    });
  });

  it('ignores edit without a proposition and without an active proposition', () => {
    expect(modalReducer(closed, { observation: OBSERVATION, type: 'edit' })).toBe(closed);
  });

  it('exits a non-standalone flow back to the list view', () => {
    const editing: ModalState = {
      observation: OBSERVATION,
      proposition: PROPOSITION,
      standalone: false,
      status: 'edit',
    };
    expect(modalReducer(editing, { type: 'exit' })).toEqual({ proposition: PROPOSITION, status: 'view' });
  });

  it('exits a standalone flow straight to closed', () => {
    const editing: ModalState = {
      observation: OBSERVATION,
      proposition: PROPOSITION,
      standalone: true,
      status: 'edit',
    };
    expect(modalReducer(editing, { type: 'exit' })).toEqual({ status: 'closed' });
  });

  it('exits the bare view to closed', () => {
    const view: ModalState = { proposition: PROPOSITION, status: 'view' };
    expect(modalReducer(view, { type: 'exit' })).toEqual({ status: 'closed' });
  });

  it('opens the creation on several propositions of a session', () => {
    expect(modalReducer(closed, { propositions: PROPOSITIONS, type: 'openBatch' })).toEqual({
      propositions: PROPOSITIONS,
      status: 'createBatch',
    });
  });

  it('exits the creation on several propositions straight to closed', () => {
    const creating: ModalState = { propositions: PROPOSITIONS, status: 'createBatch' };
    expect(modalReducer(creating, { type: 'exit' })).toEqual({ status: 'closed' });
  });

  it('close always closes', () => {
    const editing: ModalState = {
      observation: OBSERVATION,
      proposition: PROPOSITION,
      standalone: false,
      status: 'edit',
    };
    expect(modalReducer(editing, { type: 'close' })).toEqual({ status: 'closed' });
  });
});
