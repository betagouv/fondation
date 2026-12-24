import { describe, expect, it, vi } from 'vitest';

import * as $api from '@api/sdk';

import { OrdreDuJourEditionBlock, OrdreDuJourEditionBlockPersistor } from './ordre-du-jour-blocks.model';

describe('OrdreDuJourEditionBlock', () => {
  describe('#equals', () => {
    it('is true for identical file blocks', () => {
      const a = new OrdreDuJourEditionBlock({
        edited: false,
        fileId: '1',
        generatedHtml: null,
        html: '<strong>a</strong>',
        key: 'file:1',
        kind: 'file',
        outdated: false,
      });
      const b = new OrdreDuJourEditionBlock({
        edited: false,
        fileId: '1',
        generatedHtml: null,
        html: '<strong>a</strong>',
        key: 'file:1',
        kind: 'file',
        outdated: false,
      });

      expect(a.equals(b)).toBe(true);
    });

    it('is false when only the outdated flag differs', () => {
      const acknowledged = new OrdreDuJourEditionBlock({
        edited: false,
        fileId: '1',
        generatedHtml: null,
        html: '<strong>a</strong>',
        key: 'file:1',
        kind: 'file',
        outdated: false,
      });
      const outdated = new OrdreDuJourEditionBlock({
        edited: false,
        fileId: '1',
        generatedHtml: null,
        html: '<strong>a</strong>',
        key: 'file:1',
        kind: 'file',
        outdated: true,
      });

      expect(acknowledged.equals(outdated)).toBe(false);
    });

    it('is false when the content differs', () => {
      const a = new OrdreDuJourEditionBlock({
        edited: false,
        fileId: '1',
        generatedHtml: null,
        html: '<strong>a</strong>',
        key: 'file:1',
        kind: 'file',
        outdated: false,
      });
      const b = new OrdreDuJourEditionBlock({
        edited: false,
        fileId: '1',
        generatedHtml: null,
        html: '<strong>b</strong>',
        key: 'file:1',
        kind: 'file',
        outdated: false,
      });

      expect(a.equals(b)).toBe(false);
    });
  });

  describe('OrdreDuJourEditionBlockPersistor', () => {
    const persistor = new OrdreDuJourEditionBlockPersistor('ordreDuJour-1');

    it('forwards html and outdated for a file block', async () => {
      const editFile = vi
        .spyOn($api.docs, 'editOrdreDuJourFileBlock')
        .mockResolvedValue({ data: undefined, error: undefined });

      const block = new OrdreDuJourEditionBlock({
        edited: false,
        fileId: '42',
        generatedHtml: null,
        html: '<strong>Contenu</strong>',
        key: 'file:42',
        kind: 'file',
        outdated: true,
      });

      await persistor.persist(block);

      expect(editFile).toHaveBeenCalledWith(
        expect.objectContaining({
          path: { ordreDuJourId: 'ordreDuJour-1', nominationFileId: '42' },
          body: { html: '<strong>Contenu</strong>', outdated: true },
        }),
      );
    });

    it('resets a file block by its id', async () => {
      const resetFile = vi
        .spyOn($api.docs, 'resetOrdreDuJourFileBlock')
        .mockResolvedValue({ data: undefined, error: undefined });

      const block = new OrdreDuJourEditionBlock({
        edited: false,
        fileId: '42',
        generatedHtml: null,
        html: '<strong>Contenu</strong>',
        key: 'file:42',
        kind: 'file',
        outdated: false,
      });

      await persistor.reset(block);

      expect(resetFile).toHaveBeenCalledWith(
        expect.objectContaining({
          path: { ordreDuJourId: 'ordreDuJour-1', nominationFileId: '42' },
        }),
      );
    });
  });
});
