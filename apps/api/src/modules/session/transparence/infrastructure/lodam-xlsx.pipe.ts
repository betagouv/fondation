import { File } from 'node:buffer';

import { BadRequestException, PipeTransform } from '@nestjs/common';

import { DateOnly } from '../../../../utils/date-only';
import { lodamXlsxToPropositions } from '../domain/lodam-xlsx-to-nomination-session';
import { LodamTransparenceProposition } from '../domain/transparence-proposition';

export class LodamXlsxPipe implements PipeTransform<
  { file: File; form?: { date: DateOnly } },
  Promise<LodamTransparenceProposition[]>
> {
  async transform(value: { file: File; form?: { date: DateOnly } }) {
    const { file } = value;

    const result = await lodamXlsxToPropositions({
      form: value.form,
      file: Buffer.from(await file.arrayBuffer()),
    });

    if (!result.success) {
      throw new BadRequestException({
        validationErrors: result.errors.flatMap((error) =>
          error.messages.map(
            (message) =>
              `${'lineNumber' in error ? `l. ${error.lineNumber}` : `n°${error.propositionNumber}`} ${message}`,
          ),
        ),
      });
    }

    return result.propositions;
  }
}
