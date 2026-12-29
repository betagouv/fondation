import { DateOnly } from '../../../../utils/date-only';
import { Id, makeId } from '../../../../utils/id';
import { assertIsDefined } from '../../../../utils/is-defined';
import { TimeOnly } from '../../../../utils/time-only';
import { FormationEnum } from '../../../shared/formation.enum';
import { GenderEnum } from '../../../shared/gender.enum';
import type { RoleEnum } from '../../../shared/role.enum';
import {
  isPresidence,
  isSecretaireGeneralOrAdjoint,
  Presidence,
  SecretaireGeneralFonction,
  UserFonctionAuCsmEnum,
} from '../../../shared/user-fonction-au-csm.enum';

import { NoticeDeRestitutionContent } from './notice-de-restitution-content';
import {
  NoticeDeRestitutionSettings,
  type PlainNoticeDeRestitutionSettings,
} from './notice-de-restitution-settings';
import {
  canEditNoticeDeRestitution,
  canRestituerNoticeDeRestitution,
} from './notice-de-restitution.policies';

export class NoticeDeRestitutionCreated {
  constructor(
    readonly id: Id<'NoticeDeRestitutionId'>,
    readonly authorId: string,
    readonly formation: FormationEnum,
    readonly state: NoticeDeRestitutionState,
  ) {}
}

export class NoticeDeRestitutionUpdated {
  constructor(
    readonly id: Id<'NoticeDeRestitutionId'>,
    readonly authorId: string,
    readonly state: NoticeDeRestitutionState,
  ) {}
}

export class NoticeDeRestitutionDeleted {
  constructor(readonly id: Id<'NoticeDeRestitutionId'>) {}
}

export class NoticeDeRestitutionRestituee {
  constructor(
    readonly id: Id<'NoticeDeRestitutionId'>,
    readonly endTime: TimeOnly,
    readonly restitutionAuthorId: string,
  ) {}
}

export class NoticeDeRestitutionRestitutionCancelled {
  constructor(readonly id: Id<'NoticeDeRestitutionId'>) {}
}

export class NoticeDeRestitutionContentChecked {
  constructor(
    readonly id: Id<'NoticeDeRestitutionId'>,
    readonly outdated: boolean,
  ) {}
}

export class NoticeDeRestitutionOrdreDuJourRemoved {
  constructor(
    readonly id: Id<'NoticeDeRestitutionId'>,
    readonly ordreDuJourId: string,
    readonly takenByNoticeDeRestitutionId: string,
    readonly removerId: string,
  ) {}
}

export type NoticeDeRestitutionMessage =
  | NoticeDeRestitutionCreated
  | NoticeDeRestitutionUpdated
  | NoticeDeRestitutionDeleted
  | NoticeDeRestitutionRestituee
  | NoticeDeRestitutionRestitutionCancelled
  | NoticeDeRestitutionContentChecked
  | NoticeDeRestitutionOrdreDuJourRemoved;

export class UnknownNoticeDeRestitutionSecretaireDeSeance extends Error {}
export class UnknownNoticeDeRestitutionPresidentDeSeance extends Error {}
export class OrdreDuJourIsNotCompatibleWithNoticeDeRestitution extends Error {}
export class EmptyOrdreDuJourList extends Error {}
export class NoticeDeRestitutionEndTimeShouldBeBeforeStartTime extends Error {}
export class NoticeDeRestitutionOrdreDuJourAlreadyReported extends Error {}
export class EmptyNoticeDeRestitutionMembreList extends Error {}
export class NoticeDeRestitutionNotValidated extends Error {}
export class NoticeDeRestitutionAlreadyRestituee extends Error {}
export class NoticeDeRestitutionNotRestituee extends Error {}
export class NoticeDeRestitutionAlreadyValidated extends Error {}
export class NoticeDeRestitutionChangedWhileValidated extends Error {}

export class NoticeDeRestitution {
  readonly #messages: NoticeDeRestitutionMessage[] = [];
  get recordedMembreIds(): string[] {
    if (!this.settings) return [];

    const { presidentDeSeanceId, membres } = this.settings;
    return [...(presidentDeSeanceId ? [presidentDeSeanceId] : []), ...membres.map(({ id }) => id)];
  }

  get messages(): readonly NoticeDeRestitutionMessage[] {
    return this.#messages;
  }

  private constructor(
    readonly id: Id<'NoticeDeRestitutionId'>,
    readonly formation: FormationEnum,
    readonly startTime: TimeOnly,
    readonly ordreDuJourIds: readonly string[] = [],
    private readonly isValidated: boolean = false,
    private readonly hasRestitution: boolean = false,
    private readonly outdated: boolean = false,
    private readonly content?: NoticeDeRestitutionContent,
    private readonly settings?: NoticeDeRestitutionSettings,
  ) {}

  static from(props: {
    content: NoticeDeRestitutionContent;
    formation: FormationEnum;
    hasRestitution: boolean;
    id: string;
    isValidated: boolean;
    ordreDuJourIds: readonly string[];
    outdated: boolean;
    settings: NoticeDeRestitutionSettings;
    startTime: TimeOnly;
  }): NoticeDeRestitution {
    return new NoticeDeRestitution(
      makeId('NoticeDeRestitutionId', props.id),
      props.formation,
      props.startTime,
      props.ordreDuJourIds,
      props.isValidated,
      props.hasRestitution,
      props.outdated,
      props.content,
      props.settings,
    );
  }

  static create(command: CreateNoticeDeRestitutionCommand): NoticeDeRestitution {
    const formation = this.extractFormation(command.ordresDuJour);
    const noticeDeRestitution = new NoticeDeRestitution(
      makeId('NoticeDeRestitutionId'),
      formation,
      command.time,
    );

    noticeDeRestitution.#messages.push(
      new NoticeDeRestitutionCreated(
        noticeDeRestitution.id,
        command.authorId,
        noticeDeRestitution.formation,
        noticeDeRestitution.buildState(command),
      ),
    );

    return noticeDeRestitution;
  }

  update(command: UpdateNoticeDeRestitutionCommand): void {
    if (!canEditNoticeDeRestitution({ hasRestitution: this.hasRestitution })) {
      throw new NoticeDeRestitutionAlreadyRestituee();
    }

    const settings = assertIsDefined(this.settings, 'unknown notice de restitution settings');
    const state = this.buildState({
      ...command,
      membres: keepingRecorded(command.membres, settings.membres),
    });
    // saving is how an outdated notice catches up with its ordres du jour, so it is written again even unchanged
    if (!this.outdated && settings.equals(NoticeDeRestitutionSettings.from(this.settingsOf(state)))) {
      return;
    }

    this.#messages.push(new NoticeDeRestitutionUpdated(this.id, command.authorId, state));
  }

  private settingsOf(state: NoticeDeRestitutionState): PlainNoticeDeRestitutionSettings {
    return {
      date: state.date,
      hasRenunciation: state.hasRenunciation,
      membres: state.membres,
      ordresDuJour: state.ordresDuJour.map(({ comment, id }) => ({ comment, id })),
      presidentDeSeanceId: state.presidentDeSeance.id,
      representantDsjId: state.representantDsjId,
      secretaireDeSeanceId: state.secretaireDeSeance.id,
      time: state.time,
    };
  }

  delete(): void {
    this.#messages.push(new NoticeDeRestitutionDeleted(this.id));
  }

  restituer(command: { endTime: TimeOnly; restitutionAuthorId: string }): void {
    if (this.hasRestitution) throw new NoticeDeRestitutionAlreadyRestituee();
    if (
      !canRestituerNoticeDeRestitution({ hasRestitution: this.hasRestitution, isValidated: this.isValidated })
    ) {
      throw new NoticeDeRestitutionNotValidated();
    }

    this.#messages.push(
      new NoticeDeRestitutionRestituee(this.id, command.endTime, command.restitutionAuthorId),
    );
  }

  /** another notice validated with these ordres du jour takes them for good, a draft can only give them up */
  removeOrdresDuJour(command: {
    ordreDuJourIds: readonly string[];
    takenByNoticeDeRestitutionId: string;
    removerId: string;
  }): void {
    if (this.isValidated) throw new NoticeDeRestitutionAlreadyValidated();

    const removed = this.ordreDuJourIds.filter((id) => command.ordreDuJourIds.includes(id));
    if (removed.length === 0) return;
    if (removed.length === this.ordreDuJourIds.length) return this.delete();

    for (const ordreDuJourId of removed) {
      this.#messages.push(
        new NoticeDeRestitutionOrdreDuJourRemoved(
          this.id,
          ordreDuJourId,
          command.takenByNoticeDeRestitutionId,
          command.removerId,
        ),
      );
    }
  }

  cancelRestitution(): void {
    if (!this.hasRestitution) throw new NoticeDeRestitutionNotRestituee();

    this.#messages.push(new NoticeDeRestitutionRestitutionCancelled(this.id));
  }

  /** the notice holds no draft and no version: all it can do is say it no longer matches the ordres du jour */
  checkContent(command: { current: NoticeDeRestitutionContent }): void {
    const content = assertIsDefined(this.content, 'unknown notice de restitution content');
    const outdated = content.differsFrom(command.current);
    if (outdated === this.outdated) return;

    this.#messages.push(new NoticeDeRestitutionContentChecked(this.id, outdated));
  }

  private buildState(
    props: CreateNoticeDeRestitutionCommand | UpdateNoticeDeRestitutionCommand,
  ): NoticeDeRestitutionState {
    const { ordresDuJour, presidentDeSeance, membres, secretaireDeSeance, ...state } = props;
    this.assertsPresidentDeSeance(presidentDeSeance);
    this.assertsSecretaireDeSeance(secretaireDeSeance);
    this.assertsOrdresDuJour(ordresDuJour);
    const membresList = this.assertsMembreList(membres, presidentDeSeance);

    return {
      membres: membresList,
      ordresDuJour: ordresDuJour.map((ordreDuJour) => ({
        ...ordreDuJour,
        comment: ordreDuJour.comment?.trim() || null,
      })),
      presidentDeSeance,
      secretaireDeSeance,
      ...state,
    };
  }

  private assertsPresidentDeSeance(user: NoticeDeRestitutionUser): asserts user is PresidentDeSeance {
    if (user.fonctionAuCsm !== null && !isPresidence(user.fonctionAuCsm)) {
      throw new UnknownNoticeDeRestitutionPresidentDeSeance();
    }

    if (user.role === 'MEMBRE_COMMUN') return;

    if (this.formation === 'PARQUET' && user.role !== 'MEMBRE_DU_PARQUET') {
      throw new UnknownNoticeDeRestitutionPresidentDeSeance();
    }

    if (this.formation === 'SIEGE' && user.role !== 'MEMBRE_DU_SIEGE') {
      throw new UnknownNoticeDeRestitutionPresidentDeSeance();
    }
  }

  private assertsSecretaireDeSeance(user: NoticeDeRestitutionUser): asserts user is SecretaireDeSeance {
    if (!isSecretaireGeneralOrAdjoint(user.fonctionAuCsm))
      throw new UnknownNoticeDeRestitutionSecretaireDeSeance();
  }

  private assertsOrdresDuJour(
    ordresDuJour: readonly {
      noticeDeRestitution: { id: string } | null;
      formation: FormationEnum;
    }[],
  ): asserts ordresDuJour {
    if (ordresDuJour.length === 0) throw new EmptyOrdreDuJourList();

    if (ordresDuJour.some(({ formation }) => formation !== this.formation)) {
      throw new OrdreDuJourIsNotCompatibleWithNoticeDeRestitution();
    }

    if (
      ordresDuJour.some(
        ({ noticeDeRestitution }) => noticeDeRestitution?.id && noticeDeRestitution.id !== this.id,
      )
    ) {
      throw new NoticeDeRestitutionOrdreDuJourAlreadyReported();
    }
  }

  private assertsMembreList(
    membres: readonly { id: string; isAbsent: boolean }[],
    presidentDeSeance: { id: string },
  ): { id: string; isAbsent: boolean }[] {
    const allMembres = membres.filter((m) => m.id !== presidentDeSeance.id);

    const presentMembres = allMembres.filter((m) => !m.isAbsent);
    if (presentMembres.length < 1) throw new EmptyNoticeDeRestitutionMembreList();

    return allMembres;
  }

  private static extractFormation(ordresDuJour: readonly { formation: FormationEnum }[]): FormationEnum {
    const allFormations = new Set(ordresDuJour.map(({ formation }) => formation));

    if (allFormations.size === 0) throw new EmptyOrdreDuJourList();
    if (allFormations.size !== 1) {
      throw new OrdreDuJourIsNotCompatibleWithNoticeDeRestitution();
    }

    return Array.from(allFormations).at(0)!;
  }
}

type NoticeDeRestitutionUser = {
  firstName: string;
  fonctionAuCsm: UserFonctionAuCsmEnum | null;
  gender: GenderEnum;
  id: string;
  lastName: string;
  role: RoleEnum;
  titre: string | null;
};

type SecretaireDeSeance = Omit<NoticeDeRestitutionUser, 'fonctionAuCsm'> & {
  fonctionAuCsm: SecretaireGeneralFonction;
};

type PresidentDeSeance = Omit<NoticeDeRestitutionUser, 'fonctionAuCsm'> & {
  fonctionAuCsm: Presidence | null;
};

export type NoticeDeRestitutionState = {
  authorId: string;
  date: DateOnly;
  hasRenunciation: boolean;
  membres: readonly { id: string; isAbsent: boolean }[];
  ordresDuJour: readonly {
    id: string;
    formation: FormationEnum;
    comment: string | null;
  }[];
  presidentDeSeance: PresidentDeSeance;
  representantDsjId: string;
  secretaireDeSeance: SecretaireDeSeance;
  time: TimeOnly;
};

export type CreateNoticeDeRestitutionCommand = {
  authorId: string;
  date: DateOnly;
  hasRenunciation: boolean;
  membres: readonly { id: string; isAbsent: boolean }[];
  ordresDuJour: readonly {
    id: string;
    formation: FormationEnum;
    comment: string | null;
    session: { id: string; name: string };
    noticeDeRestitution: { id: string } | null;
  }[];
  presidentDeSeance: NoticeDeRestitutionUser;
  representantDsjId: string;
  secretaireDeSeance: NoticeDeRestitutionUser;
  time: TimeOnly;
};

export type UpdateNoticeDeRestitutionCommand = {
  authorId: string;
  date: DateOnly;
  hasRenunciation: boolean;
  membres: readonly { id: string; isAbsent: boolean }[];
  ordresDuJour: readonly {
    id: string;
    formation: FormationEnum;
    comment: string | null;
    session: { id: string; name: string };
    noticeDeRestitution: { id: string } | null;
  }[];
  presidentDeSeance: NoticeDeRestitutionUser;
  representantDsjId: string;
  secretaireDeSeance: NoticeDeRestitutionUser;
  time: TimeOnly;
};

/** a membre recorded for the meeting stays once no longer offered (deactivated since, or moved to another formation) */
function keepingRecorded(
  offered: readonly { id: string; isAbsent: boolean }[],
  recorded: readonly { id: string; isAbsent: boolean }[],
): { id: string; isAbsent: boolean }[] {
  const offeredIds = new Set(offered.map(({ id }) => id));
  return [...offered, ...recorded.filter(({ id }) => !offeredIds.has(id))];
}
