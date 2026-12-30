import type { Editor } from '@tiptap/core';
import { Node as PMNode } from '@tiptap/pm/model';
import type { ReactNodeViewProps } from '@tiptap/react';

import { plainText, readsTheSame } from '@/features/documents/components/blocks/proposed-text';
import { tipTapNodeToHtml } from '@/features/documents/components/blocks/tiptap-node-to-html';
import * as $api from '@api/sdk';

import { type OrdreDuJourBlock } from './ordre-du-jour-blocks.type';
import { OrdreDuJourPropositionBlock } from './OrdreDuJourPropositionBlock';

type PendingChange =
  | { block: OrdreDuJourEditionBlock; kind: 'edit' }
  | { block: OrdreDuJourEditionBlock; kind: 'reset' };

export class OrdreDuJourEmptied extends Error {}

export class OrdreDuJourBlocksModel {
  readonly ordreDuJourId: string;
  readonly blocks: readonly OrdreDuJourBlock[];

  private readonly onDirtyChange: (isDirty: boolean) => void;
  private readonly pending = new Map<BlockKey, PendingChange>();
  private readonly persistor: OrdreDuJourEditionBlockPersistor;
  private remaining: Set<string>;
  private state: Map<BlockKey, OrdreDuJourEditionBlock> | undefined;

  constructor(props: {
    blocks: readonly OrdreDuJourBlock[];
    onDirtyChange?: (isDirty: boolean) => void;
    ordreDuJourId: string;
  }) {
    this.blocks = props.blocks;
    this.ordreDuJourId = props.ordreDuJourId;
    this.onDirtyChange = props.onDirtyChange ?? (() => {});

    this.remaining = new Set(props.blocks.map((block) => String(block.id)));
    this.persistor = new OrdreDuJourEditionBlockPersistor(this.ordreDuJourId);
  }

  get isDirty(): boolean {
    return this.pending.size > 0 || this.removedPropositionIds.length > 0;
  }

  get isEmptied(): boolean {
    return this.removedPropositionIds.length > 0 && this.keptPropositionIds.length === 0;
  }

  private stage(key: BlockKey, change: PendingChange | null): void {
    if (change) {
      this.pending.set(key, change);
    } else {
      this.pending.delete(key);
    }

    this.onDirtyChange(this.isDirty);
  }

  /**
   * sends every staged edition to the server, in the order the reader made them.
   * @warning the caller flushes the pending staging first: recomputing it here would duplicate
   * the comparison and could unstage the very edition being saved.
   */
  async save(): Promise<{ hasRemovedPropositions: boolean }> {
    // emptying the last block would leave a document with nothing to say, which deleting the
    // ordre du jour does far better, and deleting it carries the procès-verbal away too
    if (this.isEmptied) throw new OrdreDuJourEmptied();

    const hasRemovedPropositions = this.removedPropositionIds.length > 0;

    // the propositions leave first: the texts that follow must not be written on dropped blocks
    if (hasRemovedPropositions) {
      await this.persistor.keepOnly(this.keptPropositionIds);
    }

    for (const [key, change] of this.pending) {
      if (change.kind === 'reset') {
        await this.persistor.reset(change.block);
      } else {
        await this.persistor.persist(change.block);
      }

      this.state?.set(key, change.block);
    }

    this.pending.clear();
    this.remaining = new Set(this.blocks.map((block) => String(block.id)));
    this.onDirtyChange(false);

    return { hasRemovedPropositions };
  }

  discard(): void {
    this.pending.clear();
    this.remaining = new Set(this.blocks.map((block) => String(block.id)));
    this.onDirtyChange(false);
  }

  /**
   * tiptap changes the provided html... In order to compare the user provided HTML
   * with the server one, we need to use the `Editor` as source of truth.
   */
  withEditor(editor: Editor): void {
    const state = new Map<BlockKey, OrdreDuJourEditionBlock>();

    editor.state.doc.descendants((node) => {
      if (node.type.name !== OrdreDuJourPropositionBlock.name) return true;

      const block = OrdreDuJourEditionBlock.from(editor, node);
      if (block) {
        state.set(block.key, block);
      }

      return false;
    });

    this.state = state;
  }

  get removedPropositionIds(): string[] {
    const kept = new Set(this.remaining);

    return this.blocks.flatMap((block) =>
      block.propositionId && !kept.has(String(block.id)) ? [block.propositionId] : [],
    );
  }

  get keptPropositionIds(): string[] {
    const kept = new Set(this.remaining);

    return this.blocks.flatMap((block) =>
      block.propositionId && kept.has(String(block.id)) ? [block.propositionId] : [],
    );
  }

  onEditorUpdate(editor: Editor): void {
    if (!this.state) return;

    const changed = new Set(Array.from(OrdreDuJourEditorDiff.from(this.state, editor), ({ key }) => key));
    const present = OrdreDuJourEditorDiff.blocksOf(editor);

    // a block torn out of the document, or left blank, means its proposition leaves the ordre du jour:
    // whoever meant to keep it would have written something in it
    const kept = present.filter(({ block }) => plainText(block.html).trim());
    this.remaining = new Set(kept.map(({ block }) => block.ordreDuJourPropositionId));
    this.onDirtyChange(this.isDirty);

    for (const block of kept) {
      const { edited, generatedHtml, html } = block.block;

      // a stored edition typed back to the text the document proposes is no longer an edition of
      // it. An untouched block always matches that text, and has nothing to undo.
      if (edited && generatedHtml && readsTheSame(html, generatedHtml)) {
        this.stage(block.key, { block, kind: 'reset' });
      } else if (changed.has(block.key)) {
        this.stage(block.key, { block, kind: 'edit' });
      } else if (this.pending.has(block.key)) {
        this.stage(block.key, null);
      }
    }
  }

  async resetBlock(props: ReactNodeViewProps): Promise<void> {
    const { editor, node } = props;

    const block = OrdreDuJourEditionBlock.from(editor, node);
    if (!block) return;

    props.updateAttributes({ isPending: true });
    try {
      const pos = props.getPos();
      if (pos == null) return;

      editor
        .chain()
        .command(({ tr }) => {
          tr.setNodeAttribute(pos, 'outdated', false);
          return true;
        })
        .insertContentAt({ from: pos + 1, to: pos + node.nodeSize - 1 }, node.attrs.generatedHtml)
        .run();

      const nextNode = editor.state.doc.nodeAt(pos);
      if (!nextNode) return;

      const nextBlock = OrdreDuJourEditionBlock.from(editor, nextNode);
      if (!nextBlock) return;

      this.stage(nextBlock.key, { block: nextBlock, kind: 'reset' });
    } finally {
      props.updateAttributes({ isPending: false });
    }
  }

  async acknowledgeBlock(props: ReactNodeViewProps): Promise<void> {
    const { editor, node } = props;

    const generatedHtml = node.attrs.generatedHtml;

    props.updateAttributes({ isPending: true });

    try {
      props.updateAttributes({ outdated: false });

      const pos = props.getPos();
      if (pos == null) return;

      const nextNode = editor.state.doc.nodeAt(pos);
      if (!nextNode) return;

      const block = OrdreDuJourEditionBlock.from(editor, nextNode);
      if (!block) return;

      this.stage(block.key, { block, kind: 'edit' });
    } catch {
      props.updateAttributes({ generatedHtml, outdated: true });
    } finally {
      props.updateAttributes({ isPending: false });
    }
  }
}

type BlockKey = `proposition:${string}`;

type OrdreDuJourEditionBlockState = {
  edited: boolean;
  generatedHtml: string | null;
  html: string;
  key: BlockKey;
  kind: 'proposition';
  ordreDuJourPropositionId: string;
  outdated: boolean;
};

export class OrdreDuJourEditionBlock {
  get key(): BlockKey {
    return this.block.key;
  }

  constructor(readonly block: OrdreDuJourEditionBlockState) {}

  static from(editor: Editor, node: PMNode): OrdreDuJourEditionBlock | null {
    const block = this.state(editor, node);
    return block ? new OrdreDuJourEditionBlock(block) : null;
  }

  equals(other: OrdreDuJourEditionBlock): boolean {
    return (
      this.block.key === other.block.key &&
      this.block.html === other.block.html &&
      this.block.outdated === other.block.outdated
    );
  }

  private static state(editor: Editor, node: PMNode): OrdreDuJourEditionBlockState | null {
    if (node.type.name !== OrdreDuJourPropositionBlock.name) return null;

    const ordreDuJourPropositionId = node.attrs.ordreDuJourPropositionId as string;
    return {
      edited: node.attrs.edited as boolean,
      generatedHtml: (node.attrs.generatedHtml as string | null) ?? null,
      html: tipTapNodeToHtml(node, editor.schema),
      key: `proposition:${ordreDuJourPropositionId}`,
      kind: 'proposition',
      ordreDuJourPropositionId,
      outdated: node.attrs.outdated as boolean,
    };
  }
}

class OrdreDuJourEditorDiff implements Iterable<OrdreDuJourEditionBlock> {
  private constructor(private readonly blocks: OrdreDuJourEditionBlock[]) {}

  *[Symbol.iterator]() {
    return yield* this.blocks;
  }

  static blocksOf(editor: Editor): OrdreDuJourEditionBlock[] {
    const blocks: OrdreDuJourEditionBlock[] = [];

    editor.state.doc.descendants((node) => {
      if (node.type.name !== OrdreDuJourPropositionBlock.name) return true;

      const block = OrdreDuJourEditionBlock.from(editor, node);
      if (block) blocks.push(block);

      return false;
    });

    return blocks;
  }

  static from(state: Map<BlockKey, OrdreDuJourEditionBlock>, editor: Editor): OrdreDuJourEditorDiff {
    const changedBlocks: OrdreDuJourEditionBlock[] = [];

    editor.state.doc.descendants((node) => {
      if (node.type.name !== OrdreDuJourPropositionBlock.name) return true;

      const nextBlock = OrdreDuJourEditionBlock.from(editor, node);
      if (!nextBlock) return false;

      const prevBlock = state.get(nextBlock.key);
      if (!prevBlock) return false;

      if (!prevBlock.equals(nextBlock)) {
        changedBlocks.push(nextBlock);
      }

      return false;
    });

    return new OrdreDuJourEditorDiff(changedBlocks);
  }
}

export class OrdreDuJourEditionBlockPersistor {
  constructor(private readonly ordreDuJourId: string) {}

  /** reuses the propositions screen operation, which carries the guards and warns the procès-verbal */
  keepOnly(propositionIds: readonly string[]): Promise<unknown> {
    return $api.docs.updateOrdreDuJourPropositions({
      body: { propositionIds: [...propositionIds] },
      path: { ordreDuJourId: this.ordreDuJourId },
    });
  }

  reset({ block }: OrdreDuJourEditionBlock): Promise<unknown> {
    return $api.docs.resetOrdreDuJourPropositionBlock({
      path: { ordreDuJourId: this.ordreDuJourId, propositionId: block.ordreDuJourPropositionId },
    });
  }

  persist({ block }: OrdreDuJourEditionBlock): Promise<unknown> {
    return $api.docs.editOrdreDuJourPropositionBlock({
      body: { html: block.html, outdated: block.outdated },
      path: { ordreDuJourId: this.ordreDuJourId, propositionId: block.ordreDuJourPropositionId },
    });
  }
}
