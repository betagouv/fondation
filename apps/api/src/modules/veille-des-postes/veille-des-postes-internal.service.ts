import { Propagation, Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { PosteCommentRepository } from './infrastructure/repositories/poste-comment.repository';
import { PosteVacancyRepository } from './infrastructure/repositories/poste-vacancy.repository';

/**
 * what the other modules may ask of the veille des postes. It stays apart from VeilleDesPostesService: its queries
 * reach the sessions that import the LOLFI import, and this circle leaves a class undefined at boot
 */
@Injectable()
export class VeilleDesPostesInternalService {
  constructor(
    private readonly comments: PosteCommentRepository,
    private readonly vacancies: PosteVacancyRepository,
  ) {}

  /** called by the LOLFI import, which may have moved the magistrats */
  @Transactional(Propagation.Mandatory)
  async internalDeleteLapsedVacanciesAndComments(): Promise<number> {
    return (await this.vacancies.deleteLapsed()) + (await this.comments.deleteLapsed());
  }
}
