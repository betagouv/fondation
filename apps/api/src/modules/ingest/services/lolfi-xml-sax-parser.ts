import { Transform, TransformCallback } from 'node:stream';
import { StringDecoder } from 'node:string_decoder';

import sax from 'sax';

export type LolfiNode = {
  name: string;
  children: LolfiNode[];
  content: string | null;
  attributes: Record<string, string>;
};

class LolfiNodeBuilder {
  #content: string | null = null;

  readonly name: string;
  readonly parent: LolfiNodeBuilder | null = null;
  readonly children: (LolfiNodeBuilder | LolfiNode)[] = [];
  readonly #attributes = new Map<string, string>();

  get attributes() {
    return Object.fromEntries(this.#attributes);
  }

  get content() {
    return this.#content;
  }

  constructor(props: {
    name: string;
    attributes?: Record<string, string>;
    content?: string | null;
    parent?: LolfiNodeBuilder;
  }) {
    this.name = props.name;
    this.#content = props.content ?? null;

    for (const [k, v] of Object.entries(props.attributes ?? {})) {
      if (k === 'null' && v === 'TRUE') {
        this.#content ??= null;
        continue;
      }

      this.#attributes.set(k, v);
    }

    if (props.parent) {
      props.parent.addChild(this);
      this.parent = props.parent;
    }
  }

  close(): LolfiNode {
    const snapshot: LolfiNode = {
      attributes: this.attributes,
      children: this.children,
      content: this.content,
      name: this.name,
    };

    this.parent?.replaceChild(this, snapshot);
    return snapshot;
  }

  setContent(value: string) {
    this.#content = value;
  }

  addChild(node: LolfiNodeBuilder): this {
    this.children.push(node);
    return this;
  }

  protected replaceChild(reference: LolfiNodeBuilder, snapshot: LolfiNode): void {
    const idx = this.children.findIndex((x) => x === reference);
    if (idx !== -1) this.children.splice(idx, 1, snapshot);
  }
}

/** takes latin1 encoded xml as input and streams each `tag` element as a {@link LolfiNode} */
export class LolfiXmlSaxParser extends Transform {
  private readonly parser: sax.SAXParser;
  private readonly tag: string;

  /** LOLFI specific */
  private readonly stringDecoder = new StringDecoder('latin1');

  private currentNode: LolfiNodeBuilder | null = null;

  constructor(props: {
    /** the tag you want to keep as _primary_ object (the rest will be considered _sub_ objects) */
    tag: string;
  }) {
    super({ readableObjectMode: true });

    this.tag = props.tag;

    this.parser = sax.parser(true, {
      lowercase: true,
      normalize: false,
      noscript: true,
      position: true,
      trim: true,
      xmlns: false,
    });

    this.parser.onopentag = this.onOpenTag.bind(this);
    this.parser.onclosetag = this.onCloseTag.bind(this);
    this.parser.ontext = this.onText.bind(this);
  }

  private onOpenTag(node: sax.Tag): void {
    if (this.currentNode === null && node.name !== this.tag) return;

    this.currentNode = new LolfiNodeBuilder({
      attributes: node.attributes,
      name: node.name,
      parent: this.currentNode ?? undefined,
    });
  }

  private onCloseTag(): void {
    if (!this.currentNode) return;

    const node = this.currentNode;
    this.currentNode = node.parent;

    const snapshot = node.close();
    if (this.currentNode === null) {
      this.push(snapshot);
    }
  }

  private onText(text: string): void {
    this.currentNode?.setContent(text);
  }

  override _flush(callback: TransformCallback) {
    try {
      const utf8 = this.stringDecoder.end();
      if (utf8.length) this.parser.write(utf8);

      callback();
    } catch (error) {
      callback(new Error(undefined, { cause: error }));
    }
  }

  override _transform(chunk: Buffer, _encoding: unknown, callback: TransformCallback): void {
    try {
      const utf8 = this.stringDecoder.write(chunk);
      if (utf8.length) this.parser.write(utf8);

      callback();
    } catch (error) {
      callback(new Error(undefined, { cause: error }));
    }
  }
}
