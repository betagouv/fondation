import { getSchema, type Editor } from '@tiptap/core';
import { Node as PMNode } from '@tiptap/pm/model';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { buildOrdreDuJourExtensions } from '../ordre-du-jour-tiptap-extensions';
import * as $api from '@api/sdk';

import { OrdreDuJourBlocksModel, OrdreDuJourEmptied } from './ordre-du-jour-blocks.model';
import type { OrdreDuJourBlock } from './ordre-du-jour-blocks.type';
import { OrdreDuJourPropositionBlock } from './OrdreDuJourPropositionBlock';

const PROPOSED = 'Mme GAMBIN Audrey au poste de substitute';

function ordreDuJourBlock(props: { edited?: boolean; id: number; text: string }): OrdreDuJourBlock {
  return {
    edited: props.edited ?? false,
    editedAt: null,
    editedBy: null,
    generatedHtml: PROPOSED,
    html: props.text,
    id: String(props.id),
    kind: 'proposition',
    outdated: false,
    propositionId: `proposition-${props.id}`,
    rapporteurs: [],
    weight: props.id,
  };
}

/**
 * the model reads a document and a schema, never a rendered editor: this stands in for one so the
 * real diff and the real html serialisation run, without a browser or a node view.
 */
function editorHolding(blocks: readonly OrdreDuJourBlock[]): Editor {
  const schema = getSchema(buildOrdreDuJourExtensions({} as OrdreDuJourBlocksModel));
  const doc = PMNode.fromJSON(schema, {
    content: blocks.map((block) => ({
      attrs: {
        edited: block.edited,
        editedAt: block.editedAt,
        generatedHtml: block.generatedHtml,
        isPending: false,
        ordreDuJourId: 'ordreDuJour-1',
        ordreDuJourPropositionId: block.id,
        outdated: block.outdated,
      },
      content: block.html ? [{ text: block.html, type: 'text' }] : [],
      type: OrdreDuJourPropositionBlock.name,
    })),
    type: 'doc',
  });

  return { schema, state: { doc } } as Editor;
}

function modelOn(blocks: readonly OrdreDuJourBlock[]) {
  const model = new OrdreDuJourBlocksModel({ blocks, ordreDuJourId: 'ordreDuJour-1' });
  model.withEditor(editorHolding(blocks));

  return model;
}

describe('the ordre du jour editor holds its changes back', () => {
  const editBlock = vi.spyOn($api.docs, 'editOrdreDuJourPropositionBlock');
  const resetBlock = vi.spyOn($api.docs, 'resetOrdreDuJourPropositionBlock');
  const keepPropositions = vi.spyOn($api.docs, 'updateOrdreDuJourPropositions');

  beforeEach(() => {
    editBlock.mockReset().mockResolvedValue({ data: undefined, error: undefined });
    resetBlock.mockReset().mockResolvedValue({ data: undefined, error: undefined });
    keepPropositions.mockReset().mockResolvedValue({ data: undefined, error: undefined });
  });

  it('should send nothing while the reader writes', () => {
    const blocks = [ordreDuJourBlock({ id: 1, text: PROPOSED })];
    const model = modelOn(blocks);

    model.onEditorUpdate(
      editorHolding([ordreDuJourBlock({ id: 1, text: 'Mme GAMBIN Audrey au poste de juge' })]),
    );

    expect(model.isDirty).toBe(true);
    expect(editBlock).not.toHaveBeenCalled();
    expect(resetBlock).not.toHaveBeenCalled();
    expect(keepPropositions).not.toHaveBeenCalled();
  });

  it('should send nothing while the reader removes a proposition', () => {
    const blocks = [ordreDuJourBlock({ id: 1, text: PROPOSED }), ordreDuJourBlock({ id: 2, text: PROPOSED })];
    const model = modelOn(blocks);

    model.onEditorUpdate(editorHolding([ordreDuJourBlock({ id: 1, text: PROPOSED })]));

    expect(model.removedPropositionIds).toEqual(['proposition-2']);
    expect(keepPropositions).not.toHaveBeenCalled();
  });

  it('should say a proposition left, so the session tables are read again', async () => {
    const blocks = [ordreDuJourBlock({ id: 1, text: PROPOSED }), ordreDuJourBlock({ id: 2, text: PROPOSED })];
    const model = modelOn(blocks);

    model.onEditorUpdate(editorHolding([ordreDuJourBlock({ id: 1, text: PROPOSED })]));

    expect(await model.save()).toEqual({ hasRemovedPropositions: true });
    expect(keepPropositions).toHaveBeenCalledWith({
      body: { propositionIds: ['proposition-1'] },
      path: { ordreDuJourId: 'ordreDuJour-1' },
    });
  });

  it('should say no proposition left when only the text changed', async () => {
    const model = modelOn([ordreDuJourBlock({ id: 1, text: PROPOSED })]);

    model.onEditorUpdate(
      editorHolding([ordreDuJourBlock({ id: 1, text: 'Mme GAMBIN Audrey au poste de juge' })]),
    );

    expect(await model.save()).toEqual({ hasRemovedPropositions: false });
    expect(keepPropositions).not.toHaveBeenCalled();
  });

  it('should send the edition only once the reader saves', async () => {
    const blocks = [ordreDuJourBlock({ id: 1, text: PROPOSED })];
    const model = modelOn(blocks);

    model.onEditorUpdate(
      editorHolding([ordreDuJourBlock({ id: 1, text: 'Mme GAMBIN Audrey au poste de juge' })]),
    );
    await model.save();

    expect(editBlock).toHaveBeenCalledTimes(1);
    expect(model.isDirty).toBe(false);
  });

  it('should forget the staged edition when the reader cancels', async () => {
    const blocks = [ordreDuJourBlock({ id: 1, text: PROPOSED })];
    const model = modelOn(blocks);

    model.onEditorUpdate(
      editorHolding([ordreDuJourBlock({ id: 1, text: 'Mme GAMBIN Audrey au poste de juge' })]),
    );
    model.discard();
    await model.save();

    expect(editBlock).not.toHaveBeenCalled();
  });

  it('should leave an untouched block alone', async () => {
    const blocks = [ordreDuJourBlock({ id: 1, text: PROPOSED }), ordreDuJourBlock({ id: 2, text: PROPOSED })];
    const model = modelOn(blocks);

    model.onEditorUpdate(editorHolding(blocks));
    await model.save();

    expect(model.isDirty).toBe(false);
    expect(editBlock).not.toHaveBeenCalled();
    expect(resetBlock).not.toHaveBeenCalled();
    expect(keepPropositions).not.toHaveBeenCalled();
  });

  it('should forget the undoing when the reader takes their own text back', async () => {
    const own = 'Mme GAMBIN Audrey au poste de juge';
    const model = modelOn([ordreDuJourBlock({ edited: true, id: 1, text: own })]);

    model.onEditorUpdate(editorHolding([ordreDuJourBlock({ edited: true, id: 1, text: PROPOSED })]));
    model.onEditorUpdate(editorHolding([ordreDuJourBlock({ edited: true, id: 1, text: own })]));
    await model.save();

    expect(model.isDirty).toBe(false);
    expect(resetBlock).not.toHaveBeenCalled();
    expect(editBlock).not.toHaveBeenCalled();
  });

  it('should undo a stored edition typed back to the proposed text', async () => {
    const blocks = [ordreDuJourBlock({ edited: true, id: 1, text: 'Mme GAMBIN Audrey au poste de juge' })];
    const model = modelOn(blocks);

    model.onEditorUpdate(editorHolding([ordreDuJourBlock({ edited: true, id: 1, text: PROPOSED })]));
    await model.save();

    expect(resetBlock).toHaveBeenCalledTimes(1);
    expect(editBlock).not.toHaveBeenCalled();
  });

  it('should refuse an emptied ordre du jour without asking the server', async () => {
    const blocks = [ordreDuJourBlock({ id: 1, text: PROPOSED })];
    const model = modelOn(blocks);

    model.onEditorUpdate(editorHolding([ordreDuJourBlock({ id: 1, text: '' })]));

    await expect(model.save()).rejects.toBeInstanceOf(OrdreDuJourEmptied);
    expect(keepPropositions).not.toHaveBeenCalled();
    expect(editBlock).not.toHaveBeenCalled();
  });
});
