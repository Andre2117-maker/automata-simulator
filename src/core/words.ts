// src/core/words.ts
// Utilidades de palavras: geração, ordenação, exibição e comparação.

export const LAMBDA = "λ";
const LAMBDA_ALIASES = new Set(["λ", "ε", "&", "lambda", "epsilon", "vazio"]);

export function isLambdaToken(s: string): boolean {
  return LAMBDA_ALIASES.has(s.trim().toLowerCase());
}

/** Mostra a palavra vazia como λ. */
export function show(w: string): string {
  return w === "" ? LAMBDA : w;
}

/** Ordena por tamanho e depois em ordem alfabética (ordem canônica). */
export function canonicalSort(words: Iterable<string>): string[] {
  return [...words].sort((a, b) =>
    a.length !== b.length ? a.length - b.length : a < b ? -1 : a > b ? 1 : 0,
  );
}

/** Todas as palavras sobre o alfabeto com tamanho ≤ maxLen (inclui λ). */
export function allWords(alphabet: string[], maxLen: number): string[] {
  const out: string[] = [""];
  let level = [""];
  for (let i = 0; i < maxLen; i++) {
    const next: string[] = [];
    for (const w of level) for (const c of alphabet) next.push(w + c);
    out.push(...next);
    level = next;
  }
  return out;
}

/** Quantidade de palavras com tamanho ≤ n. */
export function countWords(alphabetSize: number, n: number): number {
  let total = 0;
  let p = 1;
  for (let i = 0; i <= n; i++) {
    total += p;
    p *= alphabetSize;
  }
  return total;
}

/** Maior tamanho que mantém a busca rápida (≈ limite de palavras). */
export function autoMaxLen(alphabetSize: number, limit = 6000): number {
  if (alphabetSize <= 1) return 14;
  let n = 1;
  while (n < 12 && countWords(alphabetSize, n + 1) <= limit) n++;
  return Math.max(3, n);
}

export interface Comparison {
  equal: boolean;
  onlyA: string[]; // em A, não em B
  onlyB: string[]; // em B, não em A
}

export function compareSets(a: Set<string>, b: Set<string>): Comparison {
  const onlyA = canonicalSort([...a].filter((w) => !b.has(w)));
  const onlyB = canonicalSort([...b].filter((w) => !a.has(w)));
  return { equal: onlyA.length === 0 && onlyB.length === 0, onlyA, onlyB };
}

/** Todas as subcadeias de w (inclui λ). */
export function substrings(w: string): Set<string> {
  const s = new Set<string>([""]);
  for (let i = 0; i < w.length; i++)
    for (let j = i + 1; j <= w.length; j++) s.add(w.slice(i, j));
  return s;
}

/** Concatenação limitada: só mantém resultados que passam em `keep`. */
export function concatSets(
  a: Set<string>,
  b: Set<string>,
  keep: (s: string) => boolean,
): Set<string> {
  const out = new Set<string>();
  for (const x of a) for (const y of b) {
    const s = x + y;
    if (keep(s)) out.add(s);
  }
  return out;
}

/** Fecho de Kleene limitado. */
export function starSet(a: Set<string>, keep: (s: string) => boolean): Set<string> {
  const result = new Set<string>([""]);
  let frontier = new Set<string>([""]);
  const parts = [...a].filter((x) => x !== "");
  while (frontier.size > 0) {
    const next = new Set<string>();
    for (const x of frontier)
      for (const y of parts) {
        const s = x + y;
        if (keep(s) && !result.has(s)) {
          result.add(s);
          next.add(s);
        }
      }
    frontier = next;
  }
  return result;
}
