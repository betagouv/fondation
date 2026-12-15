import { HttpException } from './http-exception';

export class ValidationError extends Error {
  constructor(
    message: string,
    readonly statusCode: 400 | 409 = 400,
  ) {
    super(message);
  }

  static messageOf(error: unknown): string | null {
    return error instanceof ValidationError ? error.message : null;
  }

  static isConflict(error: unknown): boolean {
    return error instanceof ValidationError && error.statusCode === 409;
  }

  static isOtherFailure(error: Error | null): boolean {
    return !!error && !(error instanceof ValidationError);
  }
}

/** a 400 or a 409 that names what the user must fix */
export async function withValidationError<T>(request: () => Promise<T>): Promise<T> {
  try {
    return await request();
  } catch (error) {
    if (error instanceof HttpException && (error.statusCode === 400 || error.statusCode === 409)) {
      const body = await error.response.json().catch(() => null);
      if (body?.validationError) throw new ValidationError(String(body.validationError), error.statusCode);
    }

    throw error;
  }
}
