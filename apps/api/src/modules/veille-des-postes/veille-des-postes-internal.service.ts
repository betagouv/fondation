import { Propagation, Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { PosteCommentRepository } from './infrastructure/repositories/poste-comment.repository';
import { VacancePosteRepository } from './infrastructure/repositories/vacance-poste.repository';

/**
 * what the other modules may ask of the veille des postes. It stays apart from VeilleDesPostesService: its queries
 * reach the sessions that import the LOLFI import, and this circle leaves a class undefined at boot
 */
@Injectable()
export class VeilleDesPostesInternalService {
  constructor(
    private readonly comments: PosteCommentRepository,
    private readonly vacances: VacancePosteRepository,
  ) {}

  /** called by the LOLFI import, which may have moved the magistrats */
  @Transactional(Propagation.Mandatory)
  async internalDeleteLapsedVacancesAndComments(): Promise<number> {
    return (await this.vacances.deleteLapsed()) + (await this.comments.deleteLapsed());
  }
}
