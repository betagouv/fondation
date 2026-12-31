import { ArgumentMetadata, BadRequestException, PipeTransform } from '@nestjs/common';

const INT32_MAX = 2 ** 31 - 1;
const INT32_MIN = -(2 ** 31);

/** for an id stored as an INT: Nest's ParseIntPipe lets a greater number reach PostgreSQL, which ends in a 500 */
export class ParseInt32Pipe implements PipeTransform<string, number> {
  transform(value: string, metadata: ArgumentMetadata): number {
    const number = /^-?\d+$/.test(value) ? Number(value) : Number.NaN;
    if (number >= INT32_MIN && number <= INT32_MAX) return number;

    throw new BadRequestException(
      `Validation failed (32-bit integer is expected for ${metadata.data ?? 'value'})`,
    );
  }
}
