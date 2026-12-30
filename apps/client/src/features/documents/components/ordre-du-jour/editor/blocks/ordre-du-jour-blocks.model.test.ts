import { describe, expect, it, vi } from 'vitest';

import * as $api from '@api/sdk';

import { OrdreDuJourEditionBlock, OrdreDuJourEditionBlockPersistor } from './ordre-du-jour-blocks.model';

describe('OrdreDuJourEditionBlock', () => {
  describe('#equals', () => {
    it('is true for identical proposition blocks', () => {
      const a = new OrdreDuJourEditionBlock({
        edited: false,
        generatedHtml: null,
        html: '<strong>a</strong>',
        key: 'proposition:1',
        kind: 'proposition',
        ordreDuJourPropositionId: '1',
        outdated: false,
      });
      const b = new OrdreDuJourEditionBlock({
        edited: false,
        generatedHtml: null,
        html: '<strong>a</strong>',
        key: 'proposition:1',
        kind: 'proposition',
        ordreDuJourPropositionId: '1',
        outdated: false,
      });

      expect(a.equals(b)).toBe(true);
    });

    it('is false when only the outdated flag differs', () => {
      const acknowledged = new OrdreDuJourEditionBlock({
        edited: false,
        generatedHtml: null,
        html: '<strong>a</strong>',
        key: 'proposition:1',
        kind: 'proposition',
        ordreDuJourPropositionId: '1',
        outdated: false,
      });
      const outdated = new OrdreDuJourEditionBlock({
        edited: false,
        generatedHtml: null,
        html: '<strong>a</strong>',
        key: 'proposition:1',
        kind: 'proposition',
        ordreDuJourPropositionId: '1',
        outdated: true,
      });

      expect(acknowledged.equals(outdated)).toBe(false);
    });

    it('is false when the content differs', () => {
      const a = new OrdreDuJourEditionBlock({
        edited: false,
        generatedHtml: null,
        html: '<strong>a</strong>',
        key: 'proposition:1',
        kind: 'proposition',
        ordreDuJourPropositionId: '1',
        outdated: false,
      });
      const b = new OrdreDuJourEditionBlock({
        edited: false,
        generatedHtml: null,
        html: '<strong>b</strong>',
        key: 'proposition:1',
        kind: 'proposition',
        ordreDuJourPropositionId: '1',
        outdated: false,
      });

      expect(a.equals(b)).toBe(false);
    });
  });

  describe('OrdreDuJourEditionBlockPersistor', () => {
    const persistor = new OrdreDuJourEditionBlockPersistor('ordreDuJour-1');

    it('forwards html and outdated for a proposition block', async () => {
      const editProposition = vi
        .spyOn($api.docs, 'editOrdreDuJourPropositionBlock')
        .mockResolvedValue({ data: undefined, error: undefined });

      const block = new OrdreDuJourEditionBlock({
        edited: false,
        generatedHtml: null,
        html: '<strong>Contenu</strong>',
        key: 'proposition:42',
        kind: 'proposition',
        ordreDuJourPropositionId: '42',
        outdated: true,
      });

      await persistor.persist(block);

      expect(editProposition).toHaveBeenCalledWith(
        expect.objectContaining({
          body: { html: '<strong>Contenu</strong>', outdated: true },
          path: { ordreDuJourId: 'ordreDuJour-1', propositionId: '42' },
        }),
      );
    });

    it('resets a proposition block by its id', async () => {
      const resetProposition = vi
        .spyOn($api.docs, 'resetOrdreDuJourPropositionBlock')
        .mockResolvedValue({ data: undefined, error: undefined });

      const block = new OrdreDuJourEditionBlock({
        edited: false,
        generatedHtml: null,
        html: '<strong>Contenu</strong>',
        key: 'proposition:42',
        kind: 'proposition',
        ordreDuJourPropositionId: '42',
        outdated: false,
      });

      await persistor.reset(block);

      expect(resetProposition).toHaveBeenCalledWith(
        expect.objectContaining({
          path: { ordreDuJourId: 'ordreDuJour-1', propositionId: '42' },
        }),
      );
    });
  });
});
