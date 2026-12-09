// src/core/fa.ts
// Autômatos finitos: AFD, AFN e AFN-λ.
// Simulação passo a passo, fecho-λ, construção de subconjuntos (AFN → AFD)
// e minimização de AFD.

import { allWords, isLambdaToken, LAMBDA } from "./words";

export interface FA {
  states: string[];
  alphabet: string[]; // sem λ
  initial: string;
  finals: string[];
  /** delta[estado][símbolo] = destinos. A chave "λ" guarda as transições vazias. */
  delta: Record<string, Record<string, string[]>>;
}

export class FAError extends Error {}

export const setName = (s: string[]) => (s.length ? `{${s.join(",")}}` : "∅");

function sortStates(fa: Pick<FA, "states">, s: Iterable<string>): string[] {
  const order = new Map(fa.states.map((x, i) => [x, i]));
  return [...new Set(s)].sort((a, b) => (order.get(a) ?? 1e9) - (order.get(b) ?? 1e9) || (a < b ? -1 : 1));
}

export function targets(fa: FA, q: string, sym: string): string[] {
  return fa.delta[q]?.[sym] ?? [];
}

export function lambdaClosure(fa: FA, set: Iterable<string>): string[] {
  const seen = new Set(set);
  const stack = [...seen];
  while (stack.length) {
    const q = stack.pop()!;
    for (const r of targets(fa, q, LAMBDA))
      if (!seen.has(r)) {
        seen.add(r);
        stack.push(r);
      }
  }
  return sortStates(fa, seen);
}

export function move(fa: FA, set: string[], sym: string): string[] {
  const out = new Set<string>();
  for (const q of set) for (const r of targets(fa, q, sym)) out.add(r);
  return sortStates(fa, out);
}

export interface FAStep {
  read: string | null; // símbolo lido (null = configuração inicial)
  states: string[]; // estados ativos depois de ler (já com fecho-λ)
}

export function simulateFA(fa: FA, word: string): { accepted: boolean; steps: FAStep[]; stuckAt: number | null } {
  let cur = fa.initial ? lambdaClosure(fa, [fa.initial]) : [];
  const steps: FAStep[] = [{ read: null, states: cur }];
  let stuckAt: number | null = cur.length ? null : 0;
  [...word].forEach((c, i) => {
    cur = lambdaClosure(fa, move(fa, cur, c));
    steps.push({ read: c, states: cur });
    if (!cur.length && stuckAt === null) stuckAt = i;
  });
  return { accepted: cur.some((q) => fa.finals.includes(q)), steps, stuckAt };
}

export function acceptsFA(fa: FA, word: string): boolean {
  return simulateFA(fa, word).accepted;
}

export function enumerateFA(fa: FA, maxLen: number): Set<string> {
  // BFS por conjuntos de estados: muito mais rápido que testar palavra por palavra
  const out = new Set<string>();
  let level: [string, string[]][] = [["", fa.initial ? lambdaClosure(fa, [fa.initial]) : []]];
  for (let len = 0; len <= maxLen; len++) {
    const next: [string, string[]][] = [];
    for (const [w, set] of level) {
      if (!set.length) continue;
      if (set.some((q) => fa.finals.includes(q))) out.add(w);
      if (len < maxLen)
        for (const c of fa.alphabet) next.push([w + c, lambdaClosure(fa, move(fa, set, c))]);
    }
    level = next;
  }
  return out;
}

export interface FAKind {
  hasLambda: boolean;
  deterministic: boolean; // sem λ e no máximo 1 destino por (estado, símbolo)
  complete: boolean; // exatamente 1 destino por (estado, símbolo)
  label: "AFD" | "AFD incompleto" | "AFN" | "AFN-λ";
  missing: string[]; // pares sem transição
  unknownStates: string[];
}

export function classify(fa: FA): FAKind {
  let hasLambda = false, deterministic = true, complete = true;
  const missing: string[] = [];
  const unknown = new Set<string>();
  for (const q of fa.states) {
    if (targets(fa, q, LAMBDA).length) {
      hasLambda = true;
      deterministic = false;
    }
    for (const c of fa.alphabet) {
      const t = targets(fa, q, c);
      if (t.length > 1) deterministic = false;
      if (t.length !== 1) complete = false;
      if (t.length === 0) missing.push(`δ(${q}, ${c})`);
    }
  }
  for (const q of Object.keys(fa.delta))
    for (const ts of Object.values(fa.delta[q])) ts.forEach((t) => !fa.states.includes(t) && unknown.add(t));
  const label = hasLambda ? "AFN-λ" : !deterministic ? "AFN" : complete ? "AFD" : "AFD incompleto";
  return { hasLambda, deterministic, complete, label, missing, unknownStates: [...unknown] };
}

// ---------------- AFN → AFD ----------------
export interface SubsetRow {
  name: string;
  set: string[];
  initial: boolean;
  final: boolean;
  on: Record<string, { move: string[]; closure: string[] }>;
}
export interface SubsetResult {
  closures: { state: string; closure: string[] }[];
  rows: SubsetRow[];
  dfa: FA;
}

export function subsetConstruction(fa: FA): SubsetResult {
  const closures = fa.states.map((q) => ({ state: q, closure: lambdaClosure(fa, [q]) }));
  const start = fa.initial ? lambdaClosure(fa, [fa.initial]) : [];
  const rows: SubsetRow[] = [];
  const seen = new Map<string, SubsetRow>();
  const queue = [start];
  while (queue.length && rows.length < 300) {
    const set = queue.shift()!;
    const name = setName(set);
    if (seen.has(name)) continue;
    const row: SubsetRow = {
      name,
      set,
      initial: rows.length === 0,
      final: set.some((q) => fa.finals.includes(q)),
      on: {},
    };
    seen.set(name, row);
    rows.push(row);
    for (const c of fa.alphabet) {
      const mv = move(fa, set, c);
      const cl = lambdaClosure(fa, mv);
      row.on[c] = { move: mv, closure: cl };
      if (!seen.has(setName(cl))) queue.push(cl);
    }
  }
  const dfa: FA = {
    states: rows.map((r) => r.name),
    alphabet: [...fa.alphabet],
    initial: rows[0]?.name ?? "",
    finals: rows.filter((r) => r.final).map((r) => r.name),
    delta: Object.fromEntries(
      rows.map((r) => [r.name, Object.fromEntries(fa.alphabet.map((c) => [c, [setName(r.on[c].closure)]]))]),
    ),
  };
  return { closures, rows, dfa };
}

// ---------------- Minimização (AFD) ----------------
export interface MinimizeResult {
  rounds: string[][][]; // partições a cada rodada
  dfa: FA;
  removedUnreachable: string[];
}

export function minimizeDFA(input: FA): MinimizeResult {
  const kind = classify(input);
  let fa = input;
  if (!kind.deterministic) fa = subsetConstruction(input).dfa;
  // completa com estado morto
  const DEAD = "∅";
  const needsDead = fa.states.some((q) => fa.alphabet.some((c) => targets(fa, q, c).length === 0));
  const states = needsDead && !fa.states.includes(DEAD) ? [...fa.states, DEAD] : [...fa.states];
  const d = (q: string, c: string) => (q === DEAD ? DEAD : targets(fa, q, c)[0] ?? DEAD);
  // alcançáveis
  const reach = new Set([fa.initial]);
  const st = [fa.initial];
  while (st.length) {
    const q = st.pop()!;
    for (const c of fa.alphabet) {
      const r = d(q, c);
      if (!reach.has(r)) {
        reach.add(r);
        st.push(r);
      }
    }
  }
  const live = states.filter((q) => reach.has(q));
  const removedUnreachable = states.filter((q) => !reach.has(q) && q !== DEAD);
  let part: string[][] = [
    live.filter((q) => fa.finals.includes(q)),
    live.filter((q) => !fa.finals.includes(q)),
  ].filter((b) => b.length);
  const rounds = [part];
  for (;;) {
    const blockOf = (q: string) => part.findIndex((b) => b.includes(q));
    const next: string[][] = [];
    for (const b of part) {
      const groups = new Map<string, string[]>();
      for (const q of b) {
        const sig = fa.alphabet.map((c) => blockOf(d(q, c))).join(",");
        if (!groups.has(sig)) groups.set(sig, []);
        groups.get(sig)!.push(q);
      }
      next.push(...groups.values());
    }
    if (next.length === part.length) break;
    part = next;
    rounds.push(part);
  }
  const nameOf = (b: string[]) => (b.length === 1 ? b[0] : setName(b));
  const blockOf = (q: string) => part.find((b) => b.includes(q))!;
  const dfa: FA = {
    states: part.map(nameOf),
    alphabet: [...fa.alphabet],
    initial: nameOf(blockOf(fa.initial)),
    finals: part.filter((b) => fa.finals.includes(b[0])).map(nameOf),
    delta: Object.fromEntries(
      part.map((b) => [nameOf(b), Object.fromEntries(fa.alphabet.map((c) => [c, [nameOf(blockOf(d(b[0], c)))]]))]),
    ),
  };
  return { rounds, dfa, removedUnreachable };
}

// ---------------- Texto ----------------
const splitList = (s: string) =>
  s.replace(/[{}]/g, "").split(/[,\s]+/).map((x) => x.trim()).filter(Boolean);

/**
 * Formato aceito (uma transição por linha):
 *   inicial: q0
 *   finais: q1, q2
 *   q0 a q1          q0 a,b q1         q0 λ q2        q0 a q1,q2
 *   δ(q0, a) = {q1, q2}
 */
export function parseFA(text: string): FA {
  let initial = "";
  let finals: string[] = [];
  const declaredStates: string[] = [];
  const alphabetDecl: string[] = [];
  const delta: FA["delta"] = {};
  const seenStates: string[] = [];
  const addState = (q: string) => {
    if (!seenStates.includes(q)) seenStates.push(q);
  };
  const addT = (from: string, sym: string, tos: string[]) => {
    addState(from);
    const s = isLambdaToken(sym) ? LAMBDA : sym;
    delta[from] ??= {};
    delta[from][s] ??= [];
    for (const t of tos) {
      if (t === "∅" || t === "-") continue;
      addState(t);
      if (!delta[from][s].includes(t)) delta[from][s].push(t);
    }
  };
  text.split("\n").forEach((raw, idx) => {
    const line = raw.replace(/(#|\/\/).*$/, "").trim();
    if (!line) return;
    const kv = line.match(/^(inicial|início|inicio|initial|start|s0|finais|final|finals|f|estados|states|q|alfabeto|alphabet|Σ)\s*[:=]\s*(.*)$/i);
    if (kv) {
      const key = kv[1].toLowerCase();
      const vals = splitList(kv[2]);
      if (/^(inicial|início|inicio|initial|start|s0)$/.test(key)) initial = vals[0] ?? "";
      else if (/^(finais|final|finals|f)$/.test(key)) finals = vals;
      else if (/^(estados|states|q)$/.test(key)) declaredStates.push(...vals);
      else alphabetDecl.push(...vals);
      return;
    }
    const dm = line.match(/^δ?\s*\(\s*([^,]+?)\s*,\s*([^)]+?)\s*\)\s*=\s*(.*)$/);
    if (dm) {
      addT(dm[1], dm[2], splitList(dm[3]));
      return;
    }
    const am = line.match(/^(\S+)\s*-+\s*(.+?)\s*-*>\s*(.+)$/);
    if (am) {
      for (const s of am[2].split(",").map((x) => x.trim()).filter(Boolean)) addT(am[1], s, splitList(am[3]));
      return;
    }
    const toks = line.replace(/\s*,\s*/g, ",").split(/\s+/);
    if (toks.length !== 3)
      throw new FAError(`Linha ${idx + 1}: use "origem símbolo destino" (ex.: q0 a q1).`);
    for (const s of toks[1].split(",").filter(Boolean)) addT(toks[0], s, toks[2].split(","));
  });
  const states = [...declaredStates];
  for (const q of seenStates) if (!states.includes(q)) states.push(q);
  if (initial && !states.includes(initial)) states.unshift(initial);
  for (const f of finals) if (!states.includes(f)) states.push(f);
  if (!states.length) throw new FAError("Defina pelo menos uma transição ou estado.");
  if (!initial) initial = states[0];
  const alpha = new Set(alphabetDecl.filter((s) => !isLambdaToken(s)));
  for (const q of Object.keys(delta)) for (const s of Object.keys(delta[q])) if (s !== LAMBDA) alpha.add(s);
  return { states, alphabet: [...alpha].sort(), initial, finals, delta };
}

export function faToText(fa: FA): string {
  const lines = [`inicial: ${fa.initial}`, `finais: ${fa.finals.join(", ")}`];
  for (const q of fa.states)
    for (const s of [...fa.alphabet, LAMBDA]) {
      const t = targets(fa, q, s);
      if (t.length) lines.push(`${q} ${s} ${t.join(",")}`);
    }
  return lines.join("\n");
}

export function bruteEnumerate(alphabet: string[], maxLen: number, accepts: (w: string) => boolean) {
  return new Set(allWords(alphabet, maxLen).filter(accepts));
}
