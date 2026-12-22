export function capitalize(input: string): string {
  let output = '';
  let shouldCapitalize = true;

  for (const char of input) {
    if (shouldCapitalize) {
      output += char.toUpperCase();
      shouldCapitalize = false;
      continue;
    }

    if (/[^\p{L}\p{M}\p{N}_]/u.test(char)) shouldCapitalize = true;

    output += char;
  }

  return output;
}
