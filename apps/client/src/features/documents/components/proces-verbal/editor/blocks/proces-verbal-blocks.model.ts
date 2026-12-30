import type { Editor } from '@tiptap/core';
import { Node as PMNode } from '@tiptap/pm/model';
import type { ReactNodeViewProps } from '@tiptap/react';

import { plainText, readsTheSame } from '@/features/documents/components/blocks/proposed-text';
import { tipTapNodeToHtml } from '@/features/documents/components/blocks/tiptap-node-to-html';
import { assertNever } from '@/utils/types.util';
import * as $api from '@api/sdk';
import type { EditProcesVerbalSectionTitleData } from '@api/types';

import { type ProcesVerbalBlock } from './proces-verbal-blocks.type';
import { ProcesVerbalConclusionBlock } from './ProcesVerbalConclusionBlock';
import { ProcesVerbalIntroBlock } from './ProcesVerbalIntroBlock';
import { ProcesVerbalPropositionBlock } from './ProcesVerbalPropositionBlock';
import { ProcesVerbalSectionIntroBlock } from './ProcesVerbalSectionIntroBlock';
import { ProcesVerbalSectionTitleBlock } from './ProcesVerbalSectionTitleBlock';

export class ProcesVerbalBlockEmptied extends Error {
  constructor(readonly emptied: ProcesVerbalEditionBlockState) {
    super();
  }
}

type PendingChange =
  | { block: ProcesVerbalEditionBlock; kind: 'edit' }
  | { block: ProcesVerbalEditionBlock; kind: 'reset' };

export class ProcesVerbalBlocksModel {
  readonly blocks: readonly ProcesVerbalBlock[];
  readonly procesVerbalId: string;

  private readonly noteDrafts = new Map<string, string>();
  private readonly onDirtyChange: (isDirty: boolean) => void;
  private readonly pending = new Map<BlockKey, PendingChange>();
  private readonly persistor: ProcesVerbalEditionBlockPersistor;
  private state: Map<BlockKey, ProcesVerbalEditionBlock> | undefined;

  constructor(props: {
    blocks: readonly ProcesVerbalBlock[];
    onDirtyChange?: (isDirty: boolean) => void;
    procesVerbalId: string;
  }) {
    this.blocks = props.blocks;
    this.procesVerbalId = props.procesVerbalId;
    this.onDirtyChange = props.onDirtyChange ?? (() => {});

    this.persistor = new ProcesVerbalEditionBlockPersistor(this.procesVerbalId);
  }

  get isDirty(): boolean {
    return this.pending.size > 0 || this.noteDrafts.size > 0;
  }

  draftNote(propositionId: string, html: string | null): void {
    if (html === null) {
      this.noteDrafts.delete(propositionId);
    } else {
      this.noteDrafts.set(propositionId, html);
    }

    this.onDirtyChange(this.isDirty);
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
  async save(): Promise<void> {
    for (const { block, kind } of this.pending.values()) {
      if (kind === 'edit' && !plainText(block.content).trim()) {
        throw new ProcesVerbalBlockEmptied(block.block);
      }
    }

    for (const [key, change] of this.pending) {
      if (change.kind === 'reset') {
        await this.persistor.reset(change.block);
      } else {
        await this.persistor.persist(change.block);
      }

      this.state?.set(key, change.block);
    }

    for (const [propositionId, html] of this.noteDrafts) {
      await this.persistor.editNote(propositionId, html);
    }

    this.pending.clear();
    this.noteDrafts.clear();
    this.onDirtyChange(false);
  }

  discard(): void {
    this.pending.clear();
    this.noteDrafts.clear();
    this.onDirtyChange(false);
  }

  /**
   * tiptap changes the provided html... In order to compare the user provided HTML
   * with the server one, we need to use the `Editor` as source of truth.
   */
  withEditor(editor: Editor): void {
    const state = new Map<BlockKey, ProcesVerbalEditionBlock>();

    editor.state.doc.descendants((node) => {
      const descriptor = procesVerbalBlocks.get(node.type.name);
      if (!descriptor) return true;

      const block = ProcesVerbalEditionBlock.from(editor, node);
      if (block) {
        state.set(block.key, block);
      }

      return false;
    });

    this.state = state;
  }

  onEditorUpdate(editor: Editor): void {
    if (!this.state) return;

    const changed = new Set(Array.from(ProcesVerbalEditorDiff.from(this.state, editor), ({ key }) => key));

    for (const block of ProcesVerbalEditorDiff.blocksOf(editor)) {
      const { ordreDuJourHtml, edited, generatedHtml } = block.block;

      // a stored edition typed back to the text giving it back would restore is no longer an
      // edition of it, and that text is the ordre du jour's sentence whenever the ordre du jour wrote one
      const restored = ordreDuJourHtml ?? generatedHtml;
      if (edited && restored && readsTheSame(block.content, restored)) {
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

    const block = ProcesVerbalEditionBlock.from(editor, node);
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
        .insertContentAt(
          { from: pos + 1, to: pos + node.nodeSize - 1 },
          node.attrs.ordreDuJourHtml ?? node.attrs.generatedHtml,
        )
        .run();

      const nextNode = editor.state.doc.nodeAt(pos);
      if (!nextNode) return;

      const nextBlock = ProcesVerbalEditionBlock.from(editor, nextNode);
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

      const block = ProcesVerbalEditionBlock.from(editor, nextNode);
      if (!block) return;

      await this.persistor.persist(block);
      this.state?.set(block.key, block);
    } catch {
      props.updateAttributes({ generatedHtml, outdated: true });
    } finally {
      props.updateAttributes({ isPending: false });
    }
  }
}

type DocPropositionOutcomeEnum = EditProcesVerbalSectionTitleData['path']['outcome'];

type BlockKey =
  | `intro`
  | `conclusion`
  | `section-title:${DocPropositionOutcomeEnum}`
  | `section-intro:${DocPropositionOutcomeEnum}`
  | `proposition:${string}`;

type EditionState = {
  edited: boolean;
  generatedHtml: string | null;
  key: BlockKey;
  ordreDuJourHtml: string | null;
};

export type ProcesVerbalEditionBlockState =
  | { kind: 'intro'; html: string; outdated: boolean }
  | { kind: 'conclusion'; html: string; outdated: boolean }
  | { kind: 'section-title'; outcome: DocPropositionOutcomeEnum; text: string }
  | { kind: 'section-intro'; outcome: DocPropositionOutcomeEnum; html: string }
  | { kind: 'proposition'; propositionId: string; html: string; outdated: boolean };

export class ProcesVerbalEditionBlock {
  get key(): BlockKey {
    return this.block.key;
  }

  get content(): string {
    return this.block.kind === 'section-title' ? this.block.text : this.block.html;
  }

  constructor(readonly block: ProcesVerbalEditionBlockState & EditionState) {}

  static from(editor: Editor, node: PMNode): ProcesVerbalEditionBlock | null {
    const state = this.state(editor, node);
    const key = this.key(node);
    if (!state || !key) return null;

    return new ProcesVerbalEditionBlock({
      ...state,
      key,
      ordreDuJourHtml: (node.attrs.ordreDuJourHtml as string | null) ?? null,
      edited: Boolean(node.attrs.edited),
      generatedHtml: (node.attrs.generatedHtml as string | null) ?? null,
    });
  }

  private computedOutdated(): boolean {
    return 'outdated' in this.block ? this.block.outdated : false;
  }

  equals(other: ProcesVerbalEditionBlock): boolean {
    return (
      this.block.key === other.block.key &&
      this.block.kind === other.block.kind &&
      this.content === other.content &&
      this.computedOutdated() === other.computedOutdated()
    );
  }

  private static key(node: PMNode): BlockKey | null {
    switch (node.type.name) {
      case ProcesVerbalIntroBlock.name:
        return 'intro';

      case ProcesVerbalConclusionBlock.name:
        return 'conclusion';

      case ProcesVerbalSectionTitleBlock.name:
        return `section-title:${node.attrs.outcome as DocPropositionOutcomeEnum}`;

      case ProcesVerbalSectionIntroBlock.name:
        return `section-intro:${node.attrs.outcome as DocPropositionOutcomeEnum}`;

      case ProcesVerbalPropositionBlock.name:
        return `proposition:${node.attrs.propositionId}`;

      default:
        return null;
    }
  }

  private static state(editor: Editor, node: PMNode): ProcesVerbalEditionBlockState | null {
    switch (node.type.name) {
      case ProcesVerbalIntroBlock.name:
        return {
          html: tipTapNodeToHtml(node, editor.schema),
          kind: 'intro',
          outdated: node.attrs.outdated,
        };
      case ProcesVerbalConclusionBlock.name:
        return {
          html: tipTapNodeToHtml(node, editor.schema),
          kind: 'conclusion',
          outdated: node.attrs.outdated,
        };
      case ProcesVerbalSectionTitleBlock.name:
        return {
          kind: 'section-title',
          outcome: node.attrs.outcome as DocPropositionOutcomeEnum,
          text: node.textContent,
        };
      case ProcesVerbalSectionIntroBlock.name:
        return {
          html: tipTapNodeToHtml(node, editor.schema),
          kind: 'section-intro',
          outcome: node.attrs.outcome as DocPropositionOutcomeEnum,
        };
      case ProcesVerbalPropositionBlock.name:
        return {
          html: tipTapNodeToHtml(node, editor.schema),
          kind: 'proposition',
          outdated: node.attrs.outdated as boolean,
          propositionId: node.attrs.propositionId as string,
        };

      default:
        return null;
    }
  }
}

class ProcesVerbalEditorDiff implements Iterable<ProcesVerbalEditionBlock> {
  private constructor(private readonly blocks: ProcesVerbalEditionBlock[]) {}

  *[Symbol.iterator]() {
    return yield* this.blocks;
  }

  static blocksOf(editor: Editor): ProcesVerbalEditionBlock[] {
    const blocks: ProcesVerbalEditionBlock[] = [];

    editor.state.doc.descendants((node) => {
      if (!procesVerbalBlocks.has(node.type.name)) return true;

      const block = ProcesVerbalEditionBlock.from(editor, node);
      if (block) blocks.push(block);

      return false;
    });

    return blocks;
  }

  static from(state: Map<BlockKey, ProcesVerbalEditionBlock>, editor: Editor): ProcesVerbalEditorDiff {
    const changedBlocks: ProcesVerbalEditionBlock[] = [];

    editor.state.doc.descendants((node) => {
      const descriptor = procesVerbalBlocks.get(node.type.name);
      if (!descriptor) return true;

      const nextBlock = ProcesVerbalEditionBlock.from(editor, node);
      if (!nextBlock) return false;

      const prevBlock = state.get(nextBlock.key);
      if (!prevBlock) return false;

      if (!prevBlock.equals(nextBlock)) {
        changedBlocks.push(nextBlock);
      }

      return false;
    });

    return new ProcesVerbalEditorDiff(changedBlocks);
  }
}

export class ProcesVerbalEditionBlockPersistor {
  constructor(private readonly procesVerbalId: string) {}

  editNote(propositionId: string, html: string): Promise<unknown> {
    return $api.docs.editProcesVerbalPropositionNote({
      body: { html },
      path: { procesVerbalId: this.procesVerbalId, propositionId },
    });
  }

  async reset({ block }: ProcesVerbalEditionBlock): Promise<unknown> {
    switch (block.kind) {
      case 'intro':
        return $api.docs.resetProcesVerbalIntro({ path: { procesVerbalId: this.procesVerbalId } });

      case 'conclusion':
        return $api.docs.resetProcesVerbalConclusion({ path: { procesVerbalId: this.procesVerbalId } });

      case 'proposition':
        return $api.docs.resetProcesVerbalProposition({
          path: { procesVerbalId: this.procesVerbalId, propositionId: block.propositionId },
        });

      default:
        return;
    }
  }

  async persist({ block }: ProcesVerbalEditionBlock): Promise<unknown> {
    switch (block.kind) {
      case 'intro':
        return $api.docs.editProcesVerbalIntro({
          path: { procesVerbalId: this.procesVerbalId },
          body: { html: block.html, outdated: block.outdated },
        });

      case 'conclusion':
        return this.editConclusion(block);

      case 'section-title':
        return $api.docs.editProcesVerbalSectionTitle({
          path: { outcome: block.outcome, procesVerbalId: this.procesVerbalId },
          body: { text: block.text },
        });

      case 'section-intro':
        return $api.docs.editProcesVerbalSectionIntro({
          path: { outcome: block.outcome, procesVerbalId: this.procesVerbalId },
          body: { html: block.html },
        });

      // the ordre du jour holds a proposition's sentence: the procès-verbal has none of its own to send
      case 'proposition':
        return;

      default:
        return assertNever(block);
    }
  }

  // hack to keep the `end-time` class on the first <p /> of the conclusion
  private async editConclusion(
    block: Extract<ProcesVerbalEditionBlockState, { kind: 'conclusion' }>,
  ): Promise<unknown> {
    const $doc = new DOMParser().parseFromString(block.html, 'text/html');
    $doc.body.querySelector('p')?.classList.add('end-time');

    const html = $doc.body.innerHTML;

    return $api.docs.editProcesVerbalConclusion({
      path: { procesVerbalId: this.procesVerbalId },
      body: { html, outdated: block.outdated },
    });
  }
}

const procesVerbalBlocks = new Map(
  (
    [
      ProcesVerbalIntroBlock,
      ProcesVerbalSectionTitleBlock,
      ProcesVerbalSectionIntroBlock,
      ProcesVerbalPropositionBlock,
      ProcesVerbalConclusionBlock,
    ] as const
  ).map((descriptor) => [descriptor.name, descriptor]),
);
