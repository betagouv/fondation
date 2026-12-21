import { removeForeignMedia } from '../../../utils/rich-text-html';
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

  private constructor(
    readonly page: HelpPageEnum,
    private readonly helpCenterFileIds: ReadonlySet<string>,
  ) {}

  get messages(): readonly HelpPageEvent[] {
    return this.#messages;
  }

  static from(props: { helpCenterFileIds: ReadonlySet<string>; page: HelpPageEnum }): HelpPage {
    return new HelpPage(props.page, props.helpCenterFileIds);
  }

  includeFilesIntoContent(command: { fileIds: readonly string[] }): void {
    if (command.fileIds.length === 0) return;

    this.#messages.push(new IncludedFilesInHelpPageContent(command.fileIds, this.page));
  }

  writeContent(command: { content: string; editorId: string }): { removedMediaCount: number } {
    const { html, removedCount } = removeForeignMedia(command.content, this.helpCenterFileIds);
    this.#messages.push(new HelpPageContentWritten(html, command.editorId, this.page));

    return { removedMediaCount: removedCount };
  }
}
