import { describe, expect, it, vi } from 'vitest';

import * as $api from '@api/sdk';

import {
  ProcesVerbalBlocksModel,
  ProcesVerbalEditionBlock,
  ProcesVerbalEditionBlockPersistor,
} from './proces-verbal-blocks.model';

const UNTOUCHED = { edited: false, generatedHtml: null, ordreDuJourHtml: null };

describe('ProcesVerbalEditionBlock', () => {
  describe('#equals', () => {
    it('is true for identical intro blocks', () => {
      const a = new ProcesVerbalEditionBlock({
        ...UNTOUCHED,
        html: '<p>a</p>',
        key: 'intro',
        kind: 'intro',
        outdated: false,
      });
      const b = new ProcesVerbalEditionBlock({
        ...UNTOUCHED,
        html: '<p>a</p>',
        key: 'intro',
        kind: 'intro',
        outdated: false,
      });

      expect(a.equals(b)).toBe(true);
    });

    it('is false when only the outdated flag differs', () => {
      const acknowledged = new ProcesVerbalEditionBlock({
        ...UNTOUCHED,
        html: '<p>a</p>',
        key: 'intro',
        kind: 'intro',
        outdated: false,
      });
      const outdated = new ProcesVerbalEditionBlock({
        ...UNTOUCHED,
        html: '<p>a</p>',
        key: 'intro',
        kind: 'intro',
        outdated: true,
      });

      expect(acknowledged.equals(outdated)).toBe(false);
    });

    it('is false when the content differs', () => {
      const a = new ProcesVerbalEditionBlock({
        ...UNTOUCHED,
        html: '<p>a</p>',
        key: 'intro',
        kind: 'intro',
        outdated: false,
      });
      const b = new ProcesVerbalEditionBlock({
        ...UNTOUCHED,
        html: '<p>b</p>',
        key: 'intro',
        kind: 'intro',
        outdated: false,
      });

      expect(a.equals(b)).toBe(false);
    });

    it('compares section titles by text', () => {
      const base = {
        ...UNTOUCHED,
        issue: 'AVIS_CONFORME_OU_FAVORABLE',
        key: 'section-title:AVIS_CONFORME_OU_FAVORABLE',
        kind: 'section-title',
      } as const;
      const a = new ProcesVerbalEditionBlock({ ...base, text: 'Titre' });
      const sameText = new ProcesVerbalEditionBlock({ ...base, text: 'Titre' });
      const otherText = new ProcesVerbalEditionBlock({ ...base, text: 'Autre' });

      expect(a.equals(sameText)).toBe(true);
      expect(a.equals(otherText)).toBe(false);
    });
  });

  describe('ProcesVerbalEditionBlockPersistor', () => {
    const persistor = new ProcesVerbalEditionBlockPersistor('proces-verbal-1');

    it('re-adds the end-time class on the first conclusion paragraph', async () => {
      const editConclusion = vi
        .spyOn($api.docs, 'editProcesVerbalConclusion')
        .mockResolvedValueOnce({ data: undefined, error: undefined });

      const block = new ProcesVerbalEditionBlock({
        ...UNTOUCHED,
        html: '<p>Fin de séance</p>',
        key: 'conclusion',
        kind: 'conclusion',
        outdated: false,
      });

      await persistor.persist(block);

      expect(editConclusion).toHaveBeenCalledWith(
        expect.objectContaining({
          body: { html: '<p class="end-time">Fin de séance</p>', outdated: false },
          path: { procesVerbalId: 'proces-verbal-1' },
        }),
      );
    });
  });
});

describe('ProcesVerbalBlocksModel', () => {
  describe('a note being written', () => {
    const modelWith = () => {
      const onDirtyChange = vi.fn();
      const model = new ProcesVerbalBlocksModel({
        blocks: [],
        onDirtyChange,
        procesVerbalId: 'proces-verbal-1',
      });
      return { model, onDirtyChange };
    };

    it('counts as a change not saved yet, until it is dropped', () => {
      const { model, onDirtyChange } = modelWith();

      model.draftNote('proposition-1', '<p>Information</p>');
      expect(model.isDirty).toBe(true);

      model.draftNote('proposition-1', null);
      expect(model.isDirty).toBe(false);
      expect(onDirtyChange.mock.calls).toEqual([[true], [false]]);
    });

    it('is saved with the rest of the procès-verbal', async () => {
      const editNote = vi.spyOn($api.docs, 'editProcesVerbalPropositionNote').mockResolvedValueOnce({
        data: {
          editedAt: null,
          editedBy: null,
          generatedHtml: null,
          html: '<p>Information</p>',
          outdatedBy: null,
        },
        error: undefined,
      });
      const { model } = modelWith();

      model.draftNote('proposition-1', '<p>Information</p>');
      await model.save();

      expect(editNote).toHaveBeenCalledWith({
        body: { html: '<p>Information</p>' },
        path: { procesVerbalId: 'proces-verbal-1', propositionId: 'proposition-1' },
      });
      expect(model.isDirty).toBe(false);
    });
  });
});
