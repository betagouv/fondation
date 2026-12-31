/** drawn at each call: nothing keeps it, the accounts it opens are fictitious */
export function strongPassword(): string {
  return `Aa1-${crypto.randomUUID()}`;
}
