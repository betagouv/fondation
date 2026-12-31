import { NotFoundException } from '@nestjs/common';

import type { RoleEnum } from '../../shared/role.enum';

import { JuridictionId } from './juridiction';

export class Membre {
  private constructor(
    readonly id: string,
    readonly role: RoleEnum,
    readonly juridictionIds: Set<JuridictionId>,
  ) {}

  static from(props: { id: string; role: RoleEnum; juridictionIds: Set<JuridictionId> }): Membre {
    return new Membre(props.id, props.role, props.juridictionIds ?? new Set());
  }

  excludeJuridictions(juridictionIds: readonly string[]): void {
    const nonExistingJuridictionIds = juridictionIds.filter(
      (id) => !this.juridictionIds.has(id as JuridictionId),
    );

    if (nonExistingJuridictionIds.length > 0) {
      // TODO: introduce domain exceptions?
      throw new NotFoundException({
        juridictions: nonExistingJuridictionIds,
      });
    }

    this.#messages.push(
      new ExcludedMembreJuridictions({
        juridictionIds,
        userId: this.id,
      }),
    );
  }

  /** replaces the whole list: the membres manager saves the selection of its modal */
  excludeMagistrats(command: {
    knownMagistratIds: ReadonlySet<string>;
    magistratIds: readonly string[];
  }): void {
    const unknownMagistratIds = command.magistratIds.filter((id) => !command.knownMagistratIds.has(id));
    if (unknownMagistratIds.length > 0) throw new NotFoundException({ magistrats: unknownMagistratIds });

    this.#messages.push(new MembreMagistratsExcluded(this.id, [...new Set(command.magistratIds)]));
  }

  updateTitre(titre: string | null): void {
    this.#messages.push(new MembreTitreUpdated(this.id, titre));
  }

  readonly #messages: MembreEvent[] = [];
  get messages(): readonly MembreEvent[] {
    return this.#messages;
  }
}

export type MembreEvent = ExcludedMembreJuridictions | MembreTitreUpdated | MembreMagistratsExcluded;

export class MembreMagistratsExcluded {
  constructor(
    readonly userId: string,
    readonly magistratIds: readonly string[],
  ) {}
}

export class ExcludedMembreJuridictions {
  readonly userId: string;
  readonly juridictionIds: readonly string[];

  constructor(props: { userId: string; juridictionIds: readonly string[] }) {
    this.userId = props.userId;
    this.juridictionIds = props.juridictionIds;
  }
}

export class MembreTitreUpdated {
  constructor(
    readonly userId: string,
    readonly titre: string | null,
  ) {}
}
