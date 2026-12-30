import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { typedDateSchema } from '../../../../utils/date-only';
import { attachmentFiles } from '../../../framework/files';
import { REASON_DETAIL_MAX_LENGTH, VACANCE_REASONS } from '../../domain/vacance-poste';

export class DeclareVacancePosteDto extends createZodDto(
  z.object({
    files: attachmentFiles().optional(),
    form: z.object({
      reason: z.enum(VACANCE_REASONS),
      reasonDetail: z.string().max(REASON_DETAIL_MAX_LENGTH).nullish(),
      startDate: typedDateSchema,
    }),
  }),
) {}
