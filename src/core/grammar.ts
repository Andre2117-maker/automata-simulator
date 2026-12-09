// src/core/grammar.ts
// Gramáticas livres de contexto (GLC): leitura, geração de palavras e
// derivação mais à esquerda passo a passo.
//
// Formato: uma regra por linha.   S → aSb | λ      (também aceita -> ou ::=)
// Variáveis: letras MAIÚSCULAS (podem ter índice subscrito ou apóstrofo: A₁, B'). Dígitos são terminais.
// Terminais: qualquer outro símbolo. λ ou ε = palavra vazia.

import { substrings } from "./words";

export type Sym = { nt: boolean; v: string };
export interface Production {
  lhs: string;
  rhs: Sym[];
}
export interface Grammar {
  start: string;
  variables: string[];
  terminals: string[];
  productions: Production[];
}

export class GrammarError extends Error {}

function tokenizeRhs(src: string, line: number): Sym[] {
  const out: Sym[] = [];
  const chars = [...src.replace(/\s+/g, "")];
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    if (c === "λ" || c === "ε") continue;
    if (c === "<") {
      const end = chars.indexOf(">", i);
      if (end < 0) throw new GrammarError(`Linha ${line}: faltou ">" em <...>.`);
      out.push({ nt: true, v: chars.slice(i, end + 1).join("") });
      i = end;
      continue;
    }
    if (/[A-Z]/.test(c)) {
      let name = c;
      // dígitos comuns são terminais (S → 0S1); índice só subscrito: S₁, ou apóstrofo: S'
      while (i + 1 < chars.length && /['’₀-₉]/.test(chars[i + 1])) name += chars[++i];
      out.push({ nt: true, v: name });
      continue;
    }
    out.push({ nt: false, v: c });
  }
  return out;
}

export function parseGrammar(src: string): Grammar {
  const productions: Production[] = [];
  let start = "";
  const lines = src.split(/\n|;/);
  lines.forEach((raw, idx) => {
    const line = raw.trim();
    if (!line || line.startsWith("#") || line.startsWith("//")) return;
    const m = line.match(/^(.+?)\s*(?:→|->|::=|=>|⟶)\s*(.*)$/);
    if (!m)
      throw new GrammarError(
        `Linha ${idx + 1}: use o formato "S → aSb | λ".`,
      );
    const lhsTok = tokenizeRhs(m[1], idx + 1);
    if (lhsTok.length !== 1 || !lhsTok[0].nt)
      throw new GrammarError(
        `Linha ${idx + 1}: o lado esquerdo deve ser uma única variável maiúscula (ex.: S).`,
      );
    const lhs = lhsTok[0].v;
    if (!start) start = lhs;
    const alts = m[2].split("|");
    for (const alt of alts) {
      if (alt.trim() === "" && alts.length > 1)
        throw new GrammarError(
          `Linha ${idx + 1}: há uma alternativa vazia; escreva λ para a palavra vazia.`,
        );
      productions.push({ lhs, rhs: tokenizeRhs(alt, idx + 1) });
    }
  });
  if (!start) throw new GrammarError("Escreva pelo menos uma regra, ex.: S → aSb | λ");
  const variables = [...new Set(productions.map((p) => p.lhs))];
  const undefinedVars = new Set<string>();
  const terminals = new Set<string>();
  for (const p of productions)
    for (const s of p.rhs) {
      if (s.nt && !variables.includes(s.v)) undefinedVars.add(s.v);
      if (!s.nt) terminals.add(s.v);
    }
  if (undefinedVars.size)
    throw new GrammarError(
      `A variável ${[...undefinedVars].join(", ")} aparece do lado direito mas não tem regras.`,
    );
  return { start, variables, terminals: [...terminals].sort(), productions };
}

export function formatRhs(rhs: Sym[]): string {
  return rhs.length === 0 ? "λ" : rhs.map((s) => s.v).join("");
}

type Back = { prod: number; parts: string[] };

/** Calcula, para cada variável, as palavras que ela gera dentro do universo `keep`. */
function fixpoint(g: Grammar, keep: (s: string) => boolean) {
  const L = new Map<string, Set<string>>();
  const back = new Map<string, Map<string, Back>>();
  g.variables.forEach((v) => {
    L.set(v, new Set());
    back.set(v, new Map());
  });
  let changed = true;
  let guard = 0;
  while (changed && guard++ < 500) {
    changed = false;
    g.productions.forEach((p, pi) => {
      const sets = p.rhs.map((s) => (s.nt ? [...L.get(s.v)!] : [s.v]));
      const target = L.get(p.lhs)!;
      const bp = back.get(p.lhs)!;
      const rec = (k: number, prefix: string, parts: string[]) => {
        if (k === sets.length) {
          if (!target.has(prefix)) {
            target.add(prefix);
            bp.set(prefix, { prod: pi, parts: [...parts] });
            changed = true;
          }
          return;
        }
        for (const piece of sets[k]) {
          const s = prefix + piece;
          if (!keep(s)) continue;
          parts.push(piece);
          rec(k + 1, s, parts);
          parts.pop();
        }
      };
      if (keep("") || sets.length > 0) rec(0, "", []);
    });
  }
  return { L, back };
}

export function generateWords(g: Grammar, maxLen: number): Set<string> {
  return fixpoint(g, (s) => s.length <= maxLen).L.get(g.start)!;
}

export interface Derivation {
  forms: string[]; // S ⇒ aSb ⇒ ...
  rules: string[]; // regra usada em cada passo
}

/** Devolve a derivação mais à esquerda de `word`, ou null se a GLC não gera a palavra. */
export function derive(g: Grammar, word: string): Derivation | null {
  const subs = substrings(word);
  const { L, back } = fixpoint(g, (s) => subs.has(s));
  if (!L.get(g.start)!.has(word)) return null;

  type Item = { t: string } | { nt: string; s: string };
  let form: Item[] = [{ nt: g.start, s: word }];
  const render = (f: Item[]) =>
    f.map((it) => ("t" in it ? it.t : it.nt)).join("") || "λ";
  const forms = [render(form)];
  const rules: string[] = [];
  for (let steps = 0; steps < 2000; steps++) {
    const idx = form.findIndex((it) => "nt" in it);
    if (idx < 0) break;
    const it = form[idx] as { nt: string; s: string };
    const b = back.get(it.nt)!.get(it.s)!;
    const p = g.productions[b.prod];
    const expanded: Item[] = p.rhs.map((sym, k) =>
      sym.nt ? { nt: sym.v, s: b.parts[k] } : { t: sym.v },
    );
    form = [...form.slice(0, idx), ...expanded, ...form.slice(idx + 1)];
    forms.push(render(form));
    rules.push(`${p.lhs} → ${formatRhs(p.rhs)}`);
  }
  return { forms, rules };
}

export function acceptsGrammar(g: Grammar, word: string): boolean {
  const subs = substrings(word);
  return fixpoint(g, (s) => subs.has(s)).L.get(g.start)!.has(word);
}
