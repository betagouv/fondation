import { SPACES, type Space } from '../../shared/space';

export const HELP_PAGES = SPACES;
export type HelpPageEnum = Space;

export class HelpPageContentWritten {
  constructor(
    readonly content: string,
    readonly editorId: string,
    readonly page: HelpPageEnum,
  ) {}
}

export class IncludedFilesInHelpPageContent {
  constructor(
    readonly fileIds: readonly string[],
    readonly page: HelpPageEnum,
  ) {}
}

export type HelpPageEvent = HelpPageContentWritten | IncludedFilesInHelpPageContent;

export class HelpPage {
  readonly #messages: HelpPageEvent[] = [];

  private constructor(readonly page: HelpPageEnum) {}

  get messages(): readonly HelpPageEvent[] {
    return this.#messages;
  }

  static from(props: { page: HelpPageEnum }): HelpPage {
    return new HelpPage(props.page);
  }

  includeFilesIntoContent(command: { fileIds: readonly string[] }): void {
    if (command.fileIds.length === 0) return;

    this.#messages.push(new IncludedFilesInHelpPageContent(command.fileIds, this.page));
  }

  writeContent(command: { content: string; editorId: string }): void {
    this.#messages.push(new HelpPageContentWritten(command.content, command.editorId, this.page));
  }
}
