/** Extract normalized numeric tokens from generated text. */
export function numberTokens(value: string): string[] {
  const matches = value.match(/-?\d[\d,]*(?:\.\d+)?%?/g) ?? [];
  return matches.map((token) => token.replace(/,/g, "").replace(/%$/, ""));
}

/**
 * Return any numeric tokens the model introduced outside the supplied context.
 * The coach is allowed to quote mission facts; it is not allowed to calculate
 * new unladen figures or cite invented rates.
 */
export function unknownNumbers(texts: string[], allowedContext: string): string[] {
  const allowed = new Set(numberTokens(allowedContext));
  const seen = new Set<string>();
  const unknown: string[] = [];
  for (const text of texts) {
    for (const token of numberTokens(text)) {
      if (!allowed.has(token) && !seen.has(token)) {
        seen.add(token);
        unknown.push(token);
      }
    }
  }
  return unknown;
}
