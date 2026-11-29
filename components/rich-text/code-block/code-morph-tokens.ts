const MAX_MORPH_CHARACTERS = 8_000;
const MAX_MORPH_TOKENS = 500;

export function splitMorphTokens(code: string) {
  if (code.length > MAX_MORPH_CHARACTERS) return null;
  const words = Array.from(code.matchAll(/[\p{L}\p{M}\p{N}_$]+|[^\s]/gu), (match) => ({
    text: match[0],
    start: match.index,
  }));
  return words.length <= MAX_MORPH_TOKENS ? words : null;
}

/** Ordered alignment favors shared context when words or punctuation repeat. */
export function matchMorphTokens(before: readonly string[], after: readonly string[]) {
  if (before.length > MAX_MORPH_TOKENS || after.length > MAX_MORPH_TOKENS) return [];
  const width = after.length + 1;
  const score = new Uint16Array((before.length + 1) * width);
  const weight = (i: number, j: number) =>
    4 +
    Number(i > 0 && j > 0 && before[i - 1] === after[j - 1]) +
    Number(i + 1 < before.length && j + 1 < after.length && before[i + 1] === after[j + 1]);
  for (let i = before.length - 1; i >= 0; i--) {
    for (let j = after.length - 1; j >= 0; j--) {
      const at = i * width + j;
      const match = before[i] === after[j] ? weight(i, j) + score[at + width + 1]! : 0;
      score[at] = Math.max(match, score[at + width]!, score[at + 1]!);
    }
  }
  const matches: [number, number][] = [];
  let i = 0,
    j = 0;
  while (i < before.length && j < after.length) {
    const at = i * width + j;
    if (before[i] === after[j] && score[at] === weight(i, j) + score[at + width + 1]!) {
      matches.push([i++, j++]);
    } else if (score[at + width]! > score[at + 1]!) {
      i++;
    } else {
      j++;
    }
  }
  return matches;
}
