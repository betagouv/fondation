import z from 'zod';

// one line, as it is written in a sentence; emptied, the titre is removed
export const TitreSchema = z
  .string()
  .trim()
  .transform((titre) => titre.replace(/[\n\r]/g, ' ') || null)
  .nullable();
