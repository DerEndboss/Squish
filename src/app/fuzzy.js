// Fuzzy-ish matching for the command palette: every word of the query must match somewhere in the candidate texts, as
// a substring (best at the start of a word) or as a loose subsequence with small gaps ("cvt" finds "Convert"). Case and Latin accents
// are ignored. Returns 0 for no match and a positive score otherwise; higher is better.

/** Lower-cases and strips Latin accents (not the vowel signs of other scripts, which are part of the letters). */
export function fold(text) {
  return String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

const WORD_START = /[\s\-_:/(]/;

function subsequenceScore(token, text) {
  let at = 0;
  let last = -1;
  let gaps = 0;
  for (const ch of token) {
    at = text.indexOf(ch, at);
    if (at < 0) return 0;
    if (last >= 0) gaps += at - last - 1;
    last = at;
    at += 1;
  }
  return gaps > token.length * 1.5 ? 0 : Math.max(1, 40 - gaps);
}

function tokenScore(token, text) {
  const at = text.indexOf(token);
  if (at < 0) return token.length > 1 ? subsequenceScore(token, text) : 0;
  const atWord = at === 0 || WORD_START.test(text[at - 1]);
  return (atWord ? 100 : 70) - Math.min(at, 30);
}

/** Score of `query` against the texts of one candidate (label, English label, keywords). An empty query matches with 1. */
export function matchScore(query, texts) {
  const tokens = fold(query).split(/\s+/).filter(Boolean);
  if (!tokens.length) return 1;
  const haystack = texts.filter(Boolean).map(fold);
  let total = 0;
  for (const token of tokens) {
    const best = Math.max(0, ...haystack.map((text) => tokenScore(token, text)));
    if (!best) return 0;
    total += best;
  }
  return total;
}
