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

import { JusticePresentationPlanContent } from './justice-presentation-plan-content';
import {
  JusticePresentationPlanSettings,
  type PlainJusticePresentationPlanSettings,
} from './justice-presentation-plan-settings';
import { canEditPresentationPlan, canPresentPlan } from './presentation-plan.policies';

export class JusticePresentationPlanCreated {
  constructor(
    readonly id: Id<'JusticePresentationPlanId'>,
    readonly authorId: string,
    readonly formation: FormationEnum,
    readonly state: JusticePresentationPlanState,
  ) {}
}

export class JusticePresentationPlanUpdated {
  constructor(
    readonly id: Id<'JusticePresentationPlanId'>,
    readonly authorId: string,
    readonly state: JusticePresentationPlanState,
  ) {}
}

export class JusticePresentationPlanDeleted {
  constructor(readonly id: Id<'JusticePresentationPlanId'>) {}
}

export class JusticePresentationPlanPresented {
  constructor(
    readonly id: Id<'JusticePresentationPlanId'>,
    readonly endTime: TimeOnly,
    readonly presenterId: string,
  ) {}
}

export class JusticePresentationPlanUnPresented {
  constructor(readonly id: Id<'JusticePresentationPlanId'>) {}
}

export class JusticePresentationPlanContentChecked {
  constructor(
    readonly id: Id<'JusticePresentationPlanId'>,
    readonly outdated: boolean,
  ) {}
}

export class JusticePresentationPlanOrdreDuJourRemoved {
  constructor(
    readonly id: Id<'JusticePresentationPlanId'>,
    readonly ordreDuJourId: string,
    readonly takenByPlanId: string,
    readonly removerId: string,
  ) {}
}

export type JusticePresentationPlanMessage =
  | JusticePresentationPlanCreated
  | JusticePresentationPlanUpdated
  | JusticePresentationPlanDeleted
  | JusticePresentationPlanPresented
  | JusticePresentationPlanUnPresented
  | JusticePresentationPlanContentChecked
  | JusticePresentationPlanOrdreDuJourRemoved;

export class UnknownPresentationPlanSecretaireDeSeance extends Error {}
export class UnknownPresentationPlanPresidentDeSeance extends Error {}
export class OrdreDuJourIsNotCompatibleWithPresentationPlan extends Error {}
export class EmptyOrdreDuJourList extends Error {}
export class JusticePresentationPlanEndTimeShouldBeBeforeStartTime extends Error {}
export class PresentationPlanOrdreDuJourAlreadyReported extends Error {}
export class EmptyPresentationPlanMemberList extends Error {}
export class JusticePresentationPlanNotValidated extends Error {}
export class JusticePresentationPlanAlreadyPresented extends Error {}
export class JusticePresentationPlanNotPresented extends Error {}
export class JusticePresentationPlanAlreadyValidated extends Error {}
export class JusticePresentationPlanChangedWhileValidated extends Error {}

export class JusticePresentationPlan {
  readonly #messages: JusticePresentationPlanMessage[] = [];
  get recordedMemberIds(): string[] {
    if (!this.settings) return [];

    const { presidentDeSeanceId, members } = this.settings;
    return [...(presidentDeSeanceId ? [presidentDeSeanceId] : []), ...members.map(({ id }) => id)];
  }

  get messages(): readonly JusticePresentationPlanMessage[] {
    return this.#messages;
  }

  private constructor(
    readonly id: Id<'JusticePresentationPlanId'>,
    readonly formation: FormationEnum,
    readonly startTime: TimeOnly,
    readonly ordreDuJourIds: readonly string[] = [],
    private readonly isValidated: boolean = false,
    private readonly isPresented: boolean = false,
    private readonly outdated: boolean = false,
    private readonly content?: JusticePresentationPlanContent,
    private readonly settings?: JusticePresentationPlanSettings,
  ) {}

  static from(props: {
    content: JusticePresentationPlanContent;
    formation: FormationEnum;
    id: string;
    isPresented: boolean;
    isValidated: boolean;
    ordreDuJourIds: readonly string[];
    outdated: boolean;
    settings: JusticePresentationPlanSettings;
    startTime: TimeOnly;
  }): JusticePresentationPlan {
    return new JusticePresentationPlan(
      makeId('JusticePresentationPlanId', props.id),
      props.formation,
      props.startTime,
      props.ordreDuJourIds,
      props.isValidated,
      props.isPresented,
      props.outdated,
      props.content,
      props.settings,
    );
  }

  static create(command: CreateJusticePresentationPlanCommand): JusticePresentationPlan {
    const formation = this.extractFormation(command.ordresDuJour);
    const plan = new JusticePresentationPlan(makeId('JusticePresentationPlanId'), formation, command.time);

    plan.#messages.push(
      new JusticePresentationPlanCreated(plan.id, command.authorId, plan.formation, plan.buildState(command)),
    );

    return plan;
  }

  update(command: UpdateJusticePresentationPlanCommand): void {
    if (!canEditPresentationPlan({ isPresented: this.isPresented })) {
      throw new JusticePresentationPlanAlreadyPresented();
    }

    const settings = assertIsDefined(this.settings, 'unknown presentation plan settings');
    const state = this.buildState({
      ...command,
      members: keepingRecorded(command.members, settings.members),
    });
    // saving is how an outdated notice catches up with its ordres du jour, so it is written again even unchanged
    if (!this.outdated && settings.equals(JusticePresentationPlanSettings.from(this.settingsOf(state)))) {
      return;
    }

    this.#messages.push(new JusticePresentationPlanUpdated(this.id, command.authorId, state));
  }

  private settingsOf(state: JusticePresentationPlanState): PlainJusticePresentationPlanSettings {
    return {
      date: state.date,
      hasRenunciation: state.hasRenunciation,
      justiceContactId: state.justiceContactId,
      members: state.members,
      ordresDuJour: state.ordresDuJour.map(({ comment, id }) => ({ comment, id })),
      presidentDeSeanceId: state.presidentDeSeance.id,
      secretaireDeSeanceId: state.secretaireDeSeance.id,
      time: state.time,
    };
  }

  delete(): void {
    this.#messages.push(new JusticePresentationPlanDeleted(this.id));
  }

  present(command: { endTime: TimeOnly; presenterId: string }): void {
    if (this.isPresented) throw new JusticePresentationPlanAlreadyPresented();
    if (!canPresentPlan({ isPresented: this.isPresented, isValidated: this.isValidated })) {
      throw new JusticePresentationPlanNotValidated();
    }

    this.#messages.push(new JusticePresentationPlanPresented(this.id, command.endTime, command.presenterId));
  }

  /** another notice validated with these ordres du jour takes them for good, a draft can only give them up */
  removeOrdresDuJour(command: {
    ordreDuJourIds: readonly string[];
    takenByPlanId: string;
    removerId: string;
  }): void {
    if (this.isValidated) throw new JusticePresentationPlanAlreadyValidated();

    const removed = this.ordreDuJourIds.filter((id) => command.ordreDuJourIds.includes(id));
    if (removed.length === 0) return;
    if (removed.length === this.ordreDuJourIds.length) return this.delete();

    for (const ordreDuJourId of removed) {
      this.#messages.push(
        new JusticePresentationPlanOrdreDuJourRemoved(
          this.id,
          ordreDuJourId,
          command.takenByPlanId,
          command.removerId,
        ),
      );
    }
  }

  unPresent(): void {
    if (!this.isPresented) throw new JusticePresentationPlanNotPresented();

    this.#messages.push(new JusticePresentationPlanUnPresented(this.id));
  }

  /** the notice holds no draft and no version: all it can do is say it no longer matches the ordres du jour */
  checkContent(command: { current: JusticePresentationPlanContent }): void {
    const content = assertIsDefined(this.content, 'unknown presentation plan content');
    const outdated = content.differsFrom(command.current);
    if (outdated === this.outdated) return;

    this.#messages.push(new JusticePresentationPlanContentChecked(this.id, outdated));
  }

  private buildState(
    props: CreateJusticePresentationPlanCommand | UpdateJusticePresentationPlanCommand,
  ): JusticePresentationPlanState {
    const { ordresDuJour, presidentDeSeance, members, secretaireDeSeance, ...state } = props;
    this.assertsPresidentDeSeance(presidentDeSeance);
    this.assertsSecretaireDeSeance(secretaireDeSeance);
    this.assertsOrdresDuJour(ordresDuJour);
    const membersList = this.assertsMemberList(members, presidentDeSeance);

    return {
      members: membersList,
      ordresDuJour: ordresDuJour.map((ordreDuJour) => ({
        ...ordreDuJour,
        comment: ordreDuJour.comment?.trim() || null,
      })),
      presidentDeSeance,
      secretaireDeSeance,
      ...state,
    };
  }

  private assertsPresidentDeSeance(user: PlanUser): asserts user is PresidentDeSeance {
    if (user.fonctionAuCsm !== null && !isPresidence(user.fonctionAuCsm)) {
      throw new UnknownPresentationPlanPresidentDeSeance();
    }

    if (user.role === 'MEMBRE_COMMUN') return;

    if (this.formation === 'PARQUET' && user.role !== 'MEMBRE_DU_PARQUET') {
      throw new UnknownPresentationPlanPresidentDeSeance();
    }

    if (this.formation === 'SIEGE' && user.role !== 'MEMBRE_DU_SIEGE') {
      throw new UnknownPresentationPlanPresidentDeSeance();
    }
  }

  private assertsSecretaireDeSeance(user: PlanUser): asserts user is SecretaireDeSeance {
    if (!isSecretaireGeneralOrAdjoint(user.fonctionAuCsm))
      throw new UnknownPresentationPlanSecretaireDeSeance();
  }

  private assertsOrdresDuJour(
    ordresDuJour: readonly {
      presentationPlan: { id: string } | null;
      formation: FormationEnum;
    }[],
  ): asserts ordresDuJour {
    if (ordresDuJour.length === 0) throw new EmptyOrdreDuJourList();

    if (ordresDuJour.some(({ formation }) => formation !== this.formation)) {
      throw new OrdreDuJourIsNotCompatibleWithPresentationPlan();
    }

    if (
      ordresDuJour.some(({ presentationPlan }) => presentationPlan?.id && presentationPlan.id !== this.id)
    ) {
      throw new PresentationPlanOrdreDuJourAlreadyReported();
    }
  }

  private assertsMemberList(
    members: readonly { id: string; isAbsent: boolean }[],
    presidentDeSeance: { id: string },
  ): { id: string; isAbsent: boolean }[] {
    const allMembers = members.filter((m) => m.id !== presidentDeSeance.id);

    const presentMembers = allMembers.filter((m) => !m.isAbsent);
    if (presentMembers.length < 1) throw new EmptyPresentationPlanMemberList();

    return allMembers;
  }

  private static extractFormation(ordresDuJour: readonly { formation: FormationEnum }[]): FormationEnum {
    const allFormations = new Set(ordresDuJour.map(({ formation }) => formation));

    if (allFormations.size === 0) throw new EmptyOrdreDuJourList();
    if (allFormations.size !== 1) {
      throw new OrdreDuJourIsNotCompatibleWithPresentationPlan();
    }

    return Array.from(allFormations).at(0)!;
  }
}

type PlanUser = {
  firstName: string;
  fonctionAuCsm: UserFonctionAuCsmEnum | null;
  gender: GenderEnum;
  id: string;
  lastName: string;
  role: RoleEnum;
  titre: string | null;
};

type SecretaireDeSeance = Omit<PlanUser, 'fonctionAuCsm'> & { fonctionAuCsm: SecretaireGeneralFonction };

type PresidentDeSeance = Omit<PlanUser, 'fonctionAuCsm'> & { fonctionAuCsm: Presidence | null };

export type JusticePresentationPlanState = {
  authorId: string;
  date: DateOnly;
  hasRenunciation: boolean;
  justiceContactId: string;
  members: readonly { id: string; isAbsent: boolean }[];
  ordresDuJour: readonly {
    id: string;
    formation: FormationEnum;
    comment: string | null;
  }[];
  presidentDeSeance: PresidentDeSeance;
  secretaireDeSeance: SecretaireDeSeance;
  time: TimeOnly;
};

export type CreateJusticePresentationPlanCommand = {
  authorId: string;
  date: DateOnly;
  hasRenunciation: boolean;
  justiceContactId: string;
  members: readonly { id: string; isAbsent: boolean }[];
  ordresDuJour: readonly {
    id: string;
    formation: FormationEnum;
    comment: string | null;
    session: { id: string; name: string };
    presentationPlan: { id: string } | null;
  }[];
  presidentDeSeance: PlanUser;
  secretaireDeSeance: PlanUser;
  time: TimeOnly;
};

export type UpdateJusticePresentationPlanCommand = {
  authorId: string;
  date: DateOnly;
  hasRenunciation: boolean;
  justiceContactId: string;
  members: readonly { id: string; isAbsent: boolean }[];
  ordresDuJour: readonly {
    id: string;
    formation: FormationEnum;
    comment: string | null;
    session: { id: string; name: string };
    presentationPlan: { id: string } | null;
  }[];
  presidentDeSeance: PlanUser;
  secretaireDeSeance: PlanUser;
  time: TimeOnly;
};

/** a member recorded for the meeting stays once no longer offered (deactivated since, or moved to another formation) */
function keepingRecorded(
  offered: readonly { id: string; isAbsent: boolean }[],
  recorded: readonly { id: string; isAbsent: boolean }[],
): { id: string; isAbsent: boolean }[] {
  const offeredIds = new Set(offered.map(({ id }) => id));
  return [...offered, ...recorded.filter(({ id }) => !offeredIds.has(id))];
}
