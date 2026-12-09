// src/core/lang.ts
// Interface única para qualquer forma de descrever uma linguagem,
// usada pelo comparador e pelo lema do bombeamento.

import { parseSetExpr } from "./setexpr";
import { parseDescription } from "./desc";
import { parseGrammar, generateWords, acceptsGrammar, type Grammar } from "./grammar";
import { parseFA, acceptsFA, enumerateFA, type FA } from "./fa";
import { parsePDA, acceptsPDA, enumeratePDA, type PDA } from "./pda";
import { autoMaxLen, compareSets, type Comparison } from "./words";

export type SourceKind = "expr" | "desc" | "glc" | "af" | "ap";

export const KIND_LABEL: Record<SourceKind, string> = {
  expr: "Expressão de conjuntos",
  desc: "Descrição {aⁿbⁿ | …}",
  glc: "Gramática (GLC)",
  af: "Autômato finito (AFD/AFN)",
  ap: "Autômato com pilha (AP)",
};

export const KIND_PLACEHOLDER: Record<SourceKind, string> = {
  expr: "{a,b}*{aa}{a,b}*  ∪  {b}*",
  desc: "{0^{2n}1^{3n} | n ≥ 0}",
  glc: "S → 00S111 | λ",
  af: "inicial: q0\nfinais: q1\nq0 a q1\nq1 b q0",
  ap: "inicial: q0\nfinais: q1\nq0, a, λ, X, q0\nq0, λ, λ, λ, q1\nq1, b, X, λ, q1",
};

export interface Lang {
  kind: SourceKind;
  alphabet: string[];
  accepts(w: string): boolean;
  enumerate(maxLen: number): Set<string>;
  grammar?: Grammar;
  fa?: FA;
  pda?: PDA;
}

export function buildLang(kind: SourceKind, text: string): Lang {
  switch (kind) {
    case "expr": {
      const e = parseSetExpr(text);
      return { kind, alphabet: e.alphabet, accepts: e.accepts, enumerate: e.enumerate };
    }
    case "desc": {
      const d = parseDescription(text);
      return { kind, alphabet: d.alphabet, accepts: d.accepts, enumerate: d.enumerate };
    }
    case "glc": {
      const g = parseGrammar(text);
      return {
        kind,
        alphabet: g.terminals,
        accepts: (w) => acceptsGrammar(g, w),
        enumerate: (n) => generateWords(g, n),
        grammar: g,
      };
    }
    case "af": {
      const fa = parseFA(text);
      return { kind, alphabet: fa.alphabet, accepts: (w) => acceptsFA(fa, w), enumerate: (n) => enumerateFA(fa, n), fa };
    }
    case "ap": {
      const p = parsePDA(text);
      return { kind, alphabet: p.alphabet, accepts: (w) => acceptsPDA(p, w), enumerate: (n) => enumeratePDA(p, n), pda: p };
    }
  }
}

export type BuildResult = { ok: true; lang: Lang } | { ok: false; error: string };

export function tryBuild(kind: SourceKind, text: string): BuildResult {
  try {
    return { ok: true, lang: buildLang(kind, text) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

export function suggestedMaxLen(langs: Lang[]): number {
  const sigma = new Set<string>();
  langs.forEach((l) => l.alphabet.forEach((c) => sigma.add(c)));
  const heavy = langs.some((l) => l.kind === "ap") ? 2500 : 6000;
  return autoMaxLen(Math.max(1, sigma.size), heavy);
}

export function compareLangs(a: Lang, b: Lang, maxLen: number): Comparison {
  return compareSets(a.enumerate(maxLen), b.enumerate(maxLen));
}

// ---------------- Lema do bombeamento (linguagens regulares) ----------------
export interface PumpRow {
  x: string;
  y: string;
  z: string;
  /** primeiro i (0, 2, 3…) em que x yⁱ z sai da linguagem; null se resistiu */
  breakingI: number | null;
  pumped: string | null;
}
export interface PumpResult {
  wInL: boolean;
  longEnough: boolean;
  rows: PumpRow[];
  allBroken: boolean;
}

export function pumpingAnalysis(lang: Lang, w: string, p: number, maxI = 4): PumpResult {
  const chars = [...w];
  const wInL = lang.accepts(w);
  const rows: PumpRow[] = [];
  for (let j = 1; j <= Math.min(p, chars.length); j++)
    for (let i = 0; i < j; i++) {
      const x = chars.slice(0, i).join("");
      const y = chars.slice(i, j).join("");
      const z = chars.slice(j).join("");
      let breakingI: number | null = null;
      let pumped: string | null = null;
      for (const k of [0, 2, 3, ...Array.from({ length: Math.max(0, maxI - 3) }, (_, t) => t + 4)]) {
        const s = x + y.repeat(k) + z;
        if (!lang.accepts(s)) {
          breakingI = k;
          pumped = s;
          break;
        }
      }
      rows.push({ x, y, z, breakingI, pumped });
    }
  return {
    wInL,
    longEnough: chars.length >= p,
    rows,
    allBroken: rows.length > 0 && rows.every((r) => r.breakingI !== null),
  };
}
