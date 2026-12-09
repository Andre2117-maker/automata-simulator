// src/presets.ts — exemplos tirados das provas de LFA e do simulado.
import type { SourceKind } from "./core/lang";

export interface FAPreset {
  title: string;
  text: string;
}

export const FA_PRESETS: FAPreset[] = [
  {
    title: "1ª prova Q3 — AFD: não contém aa nem bb",
    text: "inicial: q0\nfinais: q0, qa, qb\nq0 a qa\nq0 b qb\nqa a qm\nqa b qb\nqb a qa\nqb b qm\nqm a,b qm",
  },
  {
    title: "1ª prova Q4 — AFN: {a,b}⁺ ∪ {c,d}*",
    text: "inicial: q0\nfinais: q0, q1, q2\nq0 a,b q1\nq1 a,b q1\nq0 c,d q2\nq2 c,d q2",
  },
  {
    title: "1ª prova Q5 — AFN-λ para converter em AFD",
    text: "inicial: 0\nfinais: 1, 2\n0 a 0\n0 c 1\n0 λ 2\n1 c 1\n2 b 1,2",
  },
  {
    title: "Simulado Q3 — AFN-λ",
    text: "inicial: 0\nfinais: 2\n0 a 0\n0 λ 1\n1 b 1,2\n2 a 2",
  },
  {
    title: "Simulado Q7 — AFN: {a,b}*{ab} ∪ {c}*",
    text: "inicial: q0\nfinais: q0, p2, r\nq0 a p0,p1\nq0 b p0\nq0 c r\np0 a p0,p1\np0 b p0\np1 b p2\nr c r",
  },
  {
    title: "Exemplo — AFD com estados redundantes (para minimizar)",
    text: "inicial: A\nfinais: C, D\nA a B\nA b C\nB a B\nB b D\nC a B\nC b C\nD a B\nD b C",
  },
];

export interface LangPreset {
  title: string;
  kind: SourceKind;
  text: string;
  word?: string;
}

export const EXPLORE_PRESETS: LangPreset[] = [
  {
    title: "2ª prova Q7 — GLC para aⁱbʲcᵏ, i ≠ j",
    kind: "glc",
    text: "S → XC\nX → aXb | A | B\nA → aA | a\nB → bB | b\nC → cC | λ",
    word: "aab",
  },
  {
    title: "2ª prova Q8 — AP para 0ᵏ1ⁿ, k ≤ n ≤ 2k",
    kind: "ap",
    text: "inicial: q0\nfinais: q1\nq0, 0, λ, X, q0\nq0, 0, λ, XX, q0\nq0, λ, λ, λ, q1\nq1, 1, X, λ, q1",
    word: "00111",
  },
  {
    title: "2ª prova Q3 — AP dado por tabela",
    kind: "ap",
    text: "inicial: q0\nfinais: q2\nq0, a, λ, X, q0\nq0, λ, λ, λ, q1\nq1, b, X, λ, q1\nq1, λ, X, λ, q2\nq2, λ, X, λ, q2\nq2, c, λ, λ, q2",
    word: "aab",
  },
  {
    title: "2ª prova Q4 — AP da figura (notação x, Y; Z)",
    kind: "ap",
    text: "inicial: q0\nfinais: q1, q2\nq0 a,X;XX q0\nq0 a,λ;X q0\nq0 b,X;X q1\nq0 b,λ;λ q1\nq1 b,λ;λ q1\nq1 a,X;λ q2\nq2 a,X;λ q2",
    word: "aabaa",
  },
  {
    title: "1ª prova Q1 — contém aa ou bb, mas não ambos",
    kind: "expr",
    text: "({a,b}*{aa}{a,b}* ∪ {a,b}*{bb}{a,b}*) − ({a,b}*{aa}{a,b}* ∩ {a,b}*{bb}{a,b}*)",
    word: "aab",
  },
  {
    title: "1ª prova Q2 e) — prefixo par de 0s seguido de 1",
    kind: "expr",
    text: "({00})*{1}{0,1}*",
    word: "0001",
  },
  {
    title: "2ª prova Q6 — wcwᴿ",
    kind: "desc",
    text: "{wcw^R | w ∈ {a,b}*}",
    word: "abcba",
  },
  {
    title: "Simulado bônus — AP para aⁿcb²ⁿ",
    kind: "ap",
    text: "inicial: q0\nfinais: q1\nq0, a, λ, XX, q0\nq0, c, λ, λ, q1\nq1, b, X, λ, q1",
    word: "aacbbb",
  },
];

export interface ComparePreset {
  title: string;
  ref: { kind: SourceKind; text: string };
  alts: { kind: SourceKind; text: string }[];
}

export const COMPARE_PRESETS: ComparePreset[] = [
  {
    title: "2ª prova Q2 — qual GLC gera exatamente 0²ⁿ1³ⁿ?",
    ref: { kind: "desc", text: "{0^{2n}1^{3n} | n ≥ 0}" },
    alts: [
      { kind: "glc", text: "S → 0S1 | λ" },
      { kind: "glc", text: "S → 00S | S111 | λ" },
      { kind: "glc", text: "S → 00S111 | 00111" },
      { kind: "glc", text: "S → 00S111 | λ" },
    ],
  },
  {
    title: "2ª prova Q3 — que linguagem o AP da tabela reconhece?",
    ref: {
      kind: "ap",
      text: "inicial: q0\nfinais: q2\nq0, a, λ, X, q0\nq0, λ, λ, λ, q1\nq1, b, X, λ, q1\nq1, λ, X, λ, q2\nq2, λ, X, λ, q2\nq2, c, λ, λ, q2",
    },
    alts: [
      { kind: "desc", text: "{a^i b^j c^k | i ≠ j, k ≥ 0}" },
      { kind: "desc", text: "{a^i b^j c^k | i > j, k ≥ 0}" },
      { kind: "desc", text: "{a^i b^j c^k | i ≥ j, k ≥ 0}" },
      { kind: "desc", text: "{a^i b^j c^k | i > j, k ≥ 1}" },
    ],
  },
  {
    title: "2ª prova Q4 — linguagem do AP da figura",
    ref: {
      kind: "ap",
      text: "inicial: q0\nfinais: q1, q2\nq0 a,X;XX q0\nq0 a,λ;X q0\nq0 b,X;X q1\nq0 b,λ;λ q1\nq1 b,λ;λ q1\nq1 a,X;λ q2\nq2 a,X;λ q2",
    },
    alts: [
      { kind: "desc", text: "{aⁿbᵐaⁿ | n ≥ 0, m ≥ 1}" },
      { kind: "desc", text: "{aⁿbᵐaⁿ | n ≥ 1, m ≥ 1}" },
      { kind: "desc", text: "{aⁿbᵐaⁿ | n ≥ 0, m ≥ 0}" },
      { kind: "desc", text: "{aⁿbᵐaᵏ | n ≥ k ≥ 0, m ≥ 1}" },
    ],
  },
  {
    title: "1ª prova Q2 — descrição × expressão (a e e)",
    ref: { kind: "expr", text: "{0,1}*{00,11}{0,1}*" },
    alts: [
      { kind: "expr", text: "{0,1}* − ({0,1}*{00,11}{0,1}*)" },
      { kind: "expr", text: "{0,1}*{00}{0,1}* ∪ {0,1}*{11}{0,1}*" },
    ],
  },
  {
    title: "2ª prova Q7 — conferir minha GLC com a definição",
    ref: { kind: "desc", text: "{aⁱbʲcᵏ | i ≠ j, i, j, k ≥ 0}" },
    alts: [
      { kind: "glc", text: "S → XC\nX → aXb | A | B\nA → aA | a\nB → bB | b\nC → cC | λ" },
      { kind: "glc", text: "S → XC\nX → aXb | A\nA → aA | a\nC → cC | λ" },
    ],
  },
  {
    title: "Simulado Q4 — GLC para aⁿb²ⁿ (n ≥ 1)",
    ref: { kind: "desc", text: "{aⁿb²ⁿ | n ≥ 1}" },
    alts: [
      { kind: "glc", text: "S → aSbb | λ" },
      { kind: "glc", text: "S → aSbb | abb" },
      { kind: "glc", text: "S → aSb | abb" },
      { kind: "glc", text: "S → aS | Sbb | abb" },
    ],
  },
];

export interface PumpPreset {
  title: string;
  kind: SourceKind;
  text: string;
  p: number;
  w: string;
}

export const PUMP_PRESETS: PumpPreset[] = [
  { title: "2ª prova Q5 B — palíndromos com w = 0ᵖ10ᵖ", kind: "desc", text: "{x ∈ {0,1}* | x = x^R}", p: 4, w: "000010000" },
  { title: "2ª prova Q5 A — w = 0²ᵖ (não serve)", kind: "desc", text: "{x ∈ {0,1}* | x = x^R}", p: 4, w: "00000000" },
  { title: "2ª prova Q1 — aⁿbⁿ com w = aᵖbᵖ", kind: "desc", text: "{aⁿbⁿ | n ≥ 0}", p: 4, w: "aaaabbbb" },
  { title: "Simulado Q6 — aⁿb²ⁿ com w = aᵖb²ᵖ", kind: "desc", text: "{aⁿb²ⁿ | n ≥ 0}", p: 3, w: "aaabbbbbb" },
  { title: "Linguagem regular — {a,b}*{ab} (sempre resiste)", kind: "expr", text: "{a,b}*{ab}", p: 3, w: "aabab" },
];
