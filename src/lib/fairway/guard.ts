function canonical(token: string): string {
  const value = Number(token);
  return Number.isFinite(value) ? String(value) : token;
}

/** Extract normalized numeric tokens from generated text. */
export function numberTokens(value: string): string[] {
  const matches = value.replace(/\u2212/g, "-").match(/-?\d[\d,]*(?:\.\d+)?%?/g) ?? [];
  return matches.map((token) => token.replace(/,/g, "").replace(/%$/, ""));
}

/**
 * Return any numeric tokens the model introduced outside the supplied context.
 * The coach is allowed to quote mission facts; it is not allowed to calculate
 * new unladen figures or cite invented rates.
 */
export function unknownNumbers(texts: string[], allowedContext: string): string[] {
  const allowed = new Set(numberTokens(allowedContext).map(canonical));
  const seen = new Set<string>();
  const unknown: string[] = [];
  for (const text of texts) {
    for (const token of numberTokens(text)) {
      const key = canonical(token);
      if (!allowed.has(key) && !seen.has(key)) {
        seen.add(key);
        unknown.push(token);
      }
    }
  }
  return unknown;
}
