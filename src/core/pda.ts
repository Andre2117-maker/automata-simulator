// src/core/pda.ts
// Autômato com pilha (AP) não determinístico, no formato das provas:
//   Estado atual | Lê | Desempilha | Empilha | Próximo estado
// Aceitação padrão: entrada consumida + estado final + pilha vazia.

import { allWords, isLambdaToken, show } from "./words";

export type Acceptance = "final+vazia" | "final" | "vazia";

export interface PDATrans {
  from: string;
  read: string; // "" = λ
  pop: string; // "" = λ (não desempilha)
  push: string; // "" = λ (não empilha). O 1º símbolo fica no topo.
  to: string;
}

export interface PDA {
  states: string[];
  initial: string;
  finals: string[];
  trans: PDATrans[];
  acceptance: Acceptance;
  initialStack: string;
  alphabet: string[];
}

export class PDAError extends Error {}

const lam = (s: string) => (isLambdaToken(s) || s === "" ? "" : s.replace(/\s+/g, ""));

/**
 * Formatos aceitos por linha:
 *   q0, a, λ, X, q0        (colunas da tabela, separadas por vírgula, ; ou tab)
 *   q0 a,X;XX q1           (notação da figura: "lê, desempilha; empilha")
 * Cabeçalho: inicial: q0 | finais: q2 | aceitação: final+vazia | pilha inicial: Z
 */
export function parsePDA(text: string): PDA {
  let initial = "";
  let finals: string[] = [];
  let acceptance: Acceptance = "final+vazia";
  let initialStack = "";
  const trans: PDATrans[] = [];
  const states: string[] = [];
  const add = (q: string) => q && !states.includes(q) && states.push(q);
  text.split("\n").forEach((raw, idx) => {
    const line = raw.replace(/(#|\/\/).*$/, "").trim();
    if (!line) return;
    const kv = line.match(/^(inicial|início|inicio|finais|final|aceitação|aceitacao|aceita|pilha inicial|pilha)\s*[:=]\s*(.*)$/i);
    if (kv) {
      const key = kv[1].toLowerCase();
      const v = kv[2].trim();
      if (key.startsWith("ini")) initial = v.split(/[,\s]+/)[0];
      else if (key.startsWith("fina")) finals = v.split(/[,\s{}]+/).filter(Boolean);
      else if (key.startsWith("acei")) {
        const low = v.toLowerCase();
        const hasFinal = low.includes("final");
        const hasEmpty = low.includes("vazia") || low.includes("empty");
        acceptance = hasFinal && hasEmpty ? "final+vazia" : hasEmpty ? "vazia" : "final";
      } else initialStack = lam(v);
      return;
    }
    // notação da figura
    const fig = line.match(/^(\S+)\s+(?:-+\s*)?([^\s,]+)\s*,\s*([^;/\s]+)\s*[;/]\s*(\S+?)\s*(?:-*>)?\s+(\S+)$/);
    if (fig) {
      trans.push({ from: fig[1], read: lam(fig[2]), pop: lam(fig[3]), push: lam(fig[4]), to: fig[5] });
      add(fig[1]);
      add(fig[5]);
      return;
    }
    const cols = line.split(/\s*[,;\t|]\s*/).filter((c, i, arr) => c !== "" || i < arr.length);
    if (cols.length !== 5)
      throw new PDAError(
        `Linha ${idx + 1}: use 5 colunas "estado, lê, desempilha, empilha, próximo" (ex.: q0, a, λ, X, q0).`,
      );
    const [from, read, pop, push, to] = cols.map((c) => c.trim());
    if ([...lam(read)].length > 1)
      throw new PDAError(`Linha ${idx + 1}: a coluna "lê" deve ter um símbolo ou λ.`);
    trans.push({ from, read: lam(read), pop: lam(pop), push: lam(push), to });
    add(from);
    add(to);
  });
  if (!trans.length) throw new PDAError("Escreva pelo menos uma transição.");
  if (!initial) initial = trans[0].from;
  add(initial);
  finals.forEach(add);
  const alphabet = [...new Set(trans.map((t) => t.read).filter(Boolean))].sort();
  return { states, initial, finals, trans, acceptance, initialStack, alphabet };
}

export interface PDAConfig {
  state: string;
  pos: number;
  stack: string; // topo = primeiro caractere
}
export interface PDATraceStep {
  config: PDAConfig;
  via: PDATrans | null;
}
export interface PDARun {
  accepted: boolean;
  trace: PDATraceStep[]; // caminho de aceitação, ou o caminho que foi mais longe
  deadEnds: { config: PDAConfig; reason: string }[];
  truncated: boolean;
  explored: number;
}

const key = (c: PDAConfig) => `${c.state}|${c.pos}|${c.stack}`;

function isAccepting(p: PDA, c: PDAConfig, n: number): boolean {
  if (c.pos !== n) return false;
  const fin = p.finals.includes(c.state);
  const empty = c.stack === "";
  return p.acceptance === "final+vazia" ? fin && empty : p.acceptance === "final" ? fin : empty;
}

export function runPDA(p: PDA, word: string, limit = 60000): PDARun {
  const w = [...word];
  const n = w.length;
  const maxPush = Math.max(1, ...p.trans.map((t) => t.push.length));
  const maxStack = (n + 3) * maxPush + 4;
  const start: PDAConfig = { state: p.initial, pos: 0, stack: p.initialStack };
  const parent = new Map<string, { prev: string | null; via: PDATrans | null; c: PDAConfig }>();
  parent.set(key(start), { prev: null, via: null, c: start });
  const queue: PDAConfig[] = [start];
  const dead: { config: PDAConfig; reason: string }[] = [];
  let truncated = false;
  let best = start;
  let found: PDAConfig | null = null;
  while (queue.length) {
    if (parent.size > limit) {
      truncated = true;
      break;
    }
    const c = queue.shift()!;
    if (c.pos > best.pos || (c.pos === best.pos && c.stack.length < best.stack.length)) best = c;
    if (isAccepting(p, c, n)) {
      found = c;
      break;
    }
    let moved = false;
    for (const t of p.trans) {
      if (t.from !== c.state) continue;
      if (t.read && w[c.pos] !== t.read) continue;
      if (!c.stack.startsWith(t.pop)) continue;
      const nc: PDAConfig = {
        state: t.to,
        pos: c.pos + (t.read ? 1 : 0),
        stack: t.push + c.stack.slice(t.pop.length),
      };
      if (nc.stack.length > maxStack) continue;
      moved = true;
      const k = key(nc);
      if (!parent.has(k)) {
        parent.set(k, { prev: key(c), via: t, c: nc });
        queue.push(nc);
      }
    }
    if (!moved) {
      const rest = w.slice(c.pos).join("");
      let reason: string;
      if (c.pos === n) {
        const needs: string[] = [];
        if (p.acceptance !== "vazia" && !p.finals.includes(c.state)) needs.push(`${c.state} não é final`);
        if (p.acceptance !== "final" && c.stack !== "") needs.push(`a pilha ainda tem ${c.stack}`);
        reason = `A entrada acabou, mas ${needs.join(" e ")}.`;
      } else {
        reason = `Em ${c.state} lendo "${w[c.pos]}" com topo ${c.stack ? c.stack[0] : "vazio"} não existe transição (resta ${show(rest)}).`;
      }
      dead.push({ config: c, reason });
    }
  }
  const target = found ?? best;
  const trace: PDATraceStep[] = [];
  let k: string | null = key(target);
  while (k) {
    const node: { prev: string | null; via: PDATrans | null; c: PDAConfig } = parent.get(k)!;
    trace.unshift({ config: node.c, via: node.via });
    k = node.prev;
  }
  dead.sort((a, b) => b.config.pos - a.config.pos);
  const uniq = new Map<string, { config: PDAConfig; reason: string }>();
  for (const d of dead) if (!uniq.has(d.reason)) uniq.set(d.reason, d);
  return { accepted: !!found, trace, deadEnds: [...uniq.values()].slice(0, 6), truncated, explored: parent.size };
}

export function acceptsPDA(p: PDA, word: string): boolean {
  return runPDA(p, word, 20000).accepted;
}

export function enumeratePDA(p: PDA, maxLen: number): Set<string> {
  return new Set(allWords(p.alphabet, maxLen).filter((w) => acceptsPDA(p, w)));
}

export function pdaToText(p: PDA): string {
  const l = (s: string) => s || "λ";
  return [
    `inicial: ${p.initial}`,
    `finais: ${p.finals.join(", ")}`,
    `aceitação: ${p.acceptance}`,
    ...(p.initialStack ? [`pilha inicial: ${p.initialStack}`] : []),
    ...p.trans.map((t) => `${t.from}, ${l(t.read)}, ${l(t.pop)}, ${l(t.push)}, ${t.to}`),
  ].join("\n");
}
