import { z } from 'zod';

const JsonWebKeySchema = z.looseObject({
  alg: z.string().optional(),
  kid: z.string().optional(),
  kty: z.string(),
});

export const JwksSchema = z.object({ keys: z.array(JsonWebKeySchema) });

export type Jwk = z.infer<typeof JsonWebKeySchema>;
