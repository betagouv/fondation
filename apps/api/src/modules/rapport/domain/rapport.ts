import { Id, makeId } from '../../../utils/id';
import { RapportFileUsageEnum } from '../../shared/rapport-file-usage.enum';
import { RapportStateEnum } from '../../shared/rapport-state.enum';

export class RapportFilesAttached {
  constructor(
    readonly id: string,
    readonly rapporteurId: string,
    readonly usage: RapportFileUsageEnum,
    readonly files: readonly { id: string }[],
  ) {}
}

export class RapportAttachmentDetached {
  constructor(
    readonly id: string,
    readonly fileId: string,
  ) {}
}

export class RapportUpdated {
  constructor(
    readonly id: string,
    readonly data: {
      status: RapportStateEnum | undefined;
      comment: string | undefined;
    },
  ) {}
}

export class RapportRuleValidationUpdated {
  constructor(
    readonly id: string,
    readonly ruleId: string,
    readonly isValidated: boolean,
  ) {}
}

type RapportEvent =
  | RapportFilesAttached
  | RapportAttachmentDetached
  | RapportUpdated
  | RapportRuleValidationUpdated;

export class Rapport {
  private constructor(readonly id: Id<'RapportId'>) {}

  static from(props: { id: string }): Rapport {
    return new Rapport(makeId('RapportId', props.id));
  }

  attachFiles(command: {
    rapporteurId: string;
    fileUsage: RapportFileUsageEnum;
    files: readonly { id: string }[];
  }): void {
    if (command.files.length === 0) return;

    this.#messages.push(
      new RapportFilesAttached(this.id, command.rapporteurId, command.fileUsage, command.files),
    );
  }

  /** by its id, two attachments of a rapport may share a name */
  detachAttachment(command: { fileId: string }) {
    this.#messages.push(new RapportAttachmentDetached(this.id, command.fileId));
  }

  update(command: {
    data: {
      status: RapportStateEnum | undefined;
      comment: string | undefined;
    };
  }) {
    this.#messages.push(new RapportUpdated(this.id, command.data));
  }

  updateRuleValidation(command: { ruleId: string; isValidated: boolean }) {
    this.#messages.push(new RapportRuleValidationUpdated(this.id, command.ruleId, command.isValidated));
  }

  readonly #messages: RapportEvent[] = [];
  get messages(): readonly RapportEvent[] {
    return this.#messages;
  }
}
