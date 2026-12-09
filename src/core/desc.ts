// src/core/desc.ts
// Linguagens descritas por compreensão, como nas provas:
//   {0^{2n}1^{3n} | n ≥ 0}      {aⁿbᵐaⁿ | n ≥ 0, m ≥ 1}     {aⁱbʲcᵏ | i ≠ j}
//   {0ᵏ1ⁿ | k ≤ n ≤ 2k}         {wcw^R | w ∈ {a,b}*}        {x ∈ {0,1}* | x = x^R}
// Variáveis numéricas são inteiros ≥ 0. Variáveis de palavra precisam de
// declaração com ∈ (ex.: w ∈ {a,b}*).

import { parseSetExpr, type SetExpr } from "./setexpr";
import { substrings } from "./words";

export class DescError extends Error {}

type Env = Record<string, number>;
type Arith = { fn: (e: Env) => number; vars: Set<string> };

const SUP: Record<string, string> = {
  "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6",
  "⁷": "7", "⁸": "8", "⁹": "9", "⁺": "+", "⁻": "-", "⁽": "(", "⁾": ")",
  "ⁿ": "n", "ᵐ": "m", "ᵏ": "k", "ⁱ": "i", "ʲ": "j", "ᵖ": "p", "ˣ": "x",
  "ʸ": "y", "ᵗ": "t", "ʳ": "r", "ˢ": "s", "ᵃ": "a", "ᵇ": "b", "ᶜ": "c",
  "ᵈ": "d", "ᵉ": "e", "ᶠ": "f", "ᵍ": "g", "ʰ": "h", "ˡ": "l", "ᵒ": "o",
  "ᵘ": "u", "ᵛ": "v", "ʷ": "w", "ᶻ": "z", "ᴿ": "R",
};

function normalizeSuperscripts(s: string): string {
  let out = "";
  const chars = [...s];
  for (let i = 0; i < chars.length; i++) {
    if (SUP[chars[i]] !== undefined) {
      let run = "";
      while (i < chars.length && SUP[chars[i]] !== undefined) run += SUP[chars[i++]];
      i--;
      out += `^{${run}}`;
    } else out += chars[i];
  }
  return out;
}

// ---------- aritmética ----------
function parseArith(src: string): Arith {
  const toks = src.replace(/\s+/g, "").match(/\d+|[A-Za-z]|[+\-*/%()]/g) ?? [];
  if (toks.join("") !== src.replace(/\s+/g, ""))
    throw new DescError(`Não entendi a expressão "${src}".`);
  let i = 0;
  const vars = new Set<string>();
  const peek = () => toks[i];
  const expr = (): ((e: Env) => number) => {
    let left = term();
    while (peek() === "+" || peek() === "-") {
      const op = toks[i++];
      const l = left, r = term();
      left = op === "+" ? (e) => l(e) + r(e) : (e) => l(e) - r(e);
    }
    return left;
  };
  const term = (): ((e: Env) => number) => {
    let left = factor();
    for (;;) {
      const p = peek();
      if (p === "*" || p === "/" || p === "%") {
        i++;
        const l = left, r = factor();
        left = p === "*" ? (e) => l(e) * r(e) : p === "/" ? (e) => l(e) / r(e) : (e) => l(e) % r(e);
      } else if (p !== undefined && (/^\d+$/.test(p) || /^[A-Za-z]$/.test(p) || p === "(")) {
        const l = left, r = factor();
        left = (e) => l(e) * r(e);
      } else return left;
    }
  };
  const factor = (): ((e: Env) => number) => {
    const t = toks[i++];
    if (t === undefined) throw new DescError(`Expressão "${src}" incompleta.`);
    if (t === "-") {
      const f = factor();
      return (e) => -f(e);
    }
    if (t === "(") {
      const inner = expr();
      if (toks[i++] !== ")") throw new DescError(`Faltou ")" em "${src}".`);
      return inner;
    }
    if (/^\d+$/.test(t)) {
      const v = Number(t);
      return () => v;
    }
    if (/^[A-Za-z]$/.test(t)) {
      vars.add(t);
      return (e) => e[t];
    }
    throw new DescError(`Símbolo "${t}" inesperado em "${src}".`);
  };
  const fn = expr();
  if (i !== toks.length) throw new DescError(`Sobrou "${toks.slice(i).join("")}" em "${src}".`);
  return { fn, vars };
}

// ---------- padrão (cabeça) ----------
type Block =
  | { kind: "term"; str: string; exp: Arith | null }
  | { kind: "var"; name: string; reverse: boolean };

function splitTopLevel(s: string, seps: string[]): string[] {
  const out: string[] = [];
  let depth = 0, cur = "";
  const chars = [...s];
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    if (c === "{" || c === "(") depth++;
    if (c === "}" || c === ")") depth--;
    const sep = depth === 0 ? seps.find((x) => chars.slice(i, i + [...x].length).join("") === x) : undefined;
    if (sep) {
      out.push(cur);
      cur = "";
      i += [...sep].length - 1;
    } else cur += c;
  }
  out.push(cur);
  return out;
}

function parsePattern(src: string, stringVars: Set<string>): Block[] {
  const s = [...src.replace(/\s+/g, "")];
  const blocks: Block[] = [];
  let i = 0;
  const readExponent = (): string | null => {
    if (s[i] !== "^") return null;
    i++;
    if (s[i] === "{") {
      const end = s.indexOf("}", i);
      if (end < 0) throw new DescError('Faltou "}" no expoente.');
      const e = s.slice(i + 1, end).join("");
      i = end + 1;
      return e;
    }
    let e = "";
    while (i < s.length && /[0-9]/.test(s[i])) e += s[i++];
    if (i < s.length && /[A-Za-z]/.test(s[i])) e += s[i++];
    if (!e) throw new DescError('Depois de "^" escreva o expoente (ex.: a^n, a^{2n}).');
    return e;
  };
  while (i < s.length) {
    let base: string;
    if (s[i] === "(") {
      const end = s.indexOf(")", i);
      if (end < 0) throw new DescError('Faltou ")" no padrão.');
      base = s.slice(i + 1, end).join("");
      i = end + 1;
    } else base = s[i++];
    const exp = readExponent();
    if (base.length === 1 && stringVars.has(base)) {
      if (exp !== null && exp !== "R")
        throw new DescError(`A variável de palavra ${base} só aceita ^R (inversa).`);
      blocks.push({ kind: "var", name: base, reverse: exp === "R" });
      continue;
    }
    if (exp === "R")
      throw new DescError(
        `Para usar ${base}^R declare a variável depois da barra, ex.: | ${base} ∈ {a,b}*`,
      );
    blocks.push({ kind: "term", str: base, exp: exp === null ? null : parseArith(exp) });
  }
  return blocks;
}

// ---------- condições ----------
type Cond = (env: Env, words: Record<string, string>) => boolean;
const CMP = /(≤|≥|≠|<=|>=|!=|==|<|>|=)/;

function cmp(op: string, a: number | string, b: number | string): boolean {
  switch (op) {
    case "<": return a < b;
    case ">": return a > b;
    case "<=": case "≤": return a <= b;
    case ">=": case "≥": return a >= b;
    case "=": case "==": return a === b;
    default: return a !== b;
  }
}

function parseStringSide(src: string, stringVars: Set<string>): (w: Record<string, string>) => string {
  const blocks = parsePattern(src, stringVars);
  return (w) =>
    blocks
      .map((b) =>
        b.kind === "var"
          ? b.reverse ? [...w[b.name]].reverse().join("") : w[b.name]
          : b.str.repeat(1),
      )
      .join("");
}

export interface Description {
  alphabet: string[];
  enumerate(maxLen: number): Set<string>;
  accepts(word: string): boolean;
}

export function parseDescription(input: string): Description {
  let src = input.trim().replace(/^L\S*\s*=\s*/, "").trim();
  if (src.startsWith("{") && src.endsWith("}")) {
    // remove chaves externas só se forem um par só
    let depth = 0, wraps = true;
    const ch = [...src];
    for (let i = 0; i < ch.length; i++) {
      if (ch[i] === "{") depth++;
      if (ch[i] === "}") depth--;
      if (depth === 0 && i < ch.length - 1) { wraps = false; break; }
    }
    if (wraps) src = ch.slice(1, -1).join("");
  }
  if (!src.trim()) throw new DescError("Escreva a linguagem, ex.: {a^n b^n | n ≥ 0}");

  const [headRaw, ...rest] = splitTopLevel(src, ["|", ":"]);
  const condRaw = rest.join("|");
  const domains = new Map<string, SetExpr>();
  let head = headRaw.trim();
  if (head.includes("∈")) {
    const [v, dom] = head.split("∈");
    head = v.trim();
    domains.set(head, parseSetExpr(dom.trim()));
  }

  // separa condições e expande "i, j, k ≥ 0"
  const pieces = splitTopLevel(condRaw, [",", ";", " e ", "∧"]).map((p) => p.trim()).filter(Boolean);
  const condPieces: string[] = [];
  let pendingVars: string[] = [];
  for (const p of pieces) {
    if (/^[A-Za-z]$/.test(p)) {
      pendingVars.push(p);
      continue;
    }
    if (p.includes("∈")) {
      const [v, dom] = p.split("∈");
      const names = [...pendingVars, v.trim()];
      for (const n of names) domains.set(n, parseSetExpr(dom.trim()));
      pendingVars = [];
      continue;
    }
    const m = p.match(/^([A-Za-z])\s*(≤|≥|≠|<=|>=|!=|==|<|>|=)(.*)$/);
    if (pendingVars.length && m) {
      for (const v of pendingVars) condPieces.push(v + m[2] + m[3]);
      pendingVars = [];
    } else if (pendingVars.length) {
      throw new DescError(`Não entendi a condição "${pendingVars.join(", ")}, ${p}".`);
    }
    condPieces.push(p);
  }

  const stringVars = new Set(domains.keys());
  const blocks = parsePattern(normalizeSuperscripts(head), stringVars);

  const numVars = new Set<string>();
  for (const b of blocks) if (b.kind === "term" && b.exp) b.exp.vars.forEach((v) => numVars.add(v));

  const conds: Cond[] = [];
  for (const raw of condPieces) {
    const p = normalizeSuperscripts(raw);
    const par = p.match(/^([A-Za-z])\s*(?:é\s*)?(par|ímpar|impar)$/i);
    if (par) {
      const v = par[1];
      numVars.add(v);
      const even = par[2].toLowerCase() === "par";
      conds.push((e) => (e[v] % 2 === 0) === even);
      continue;
    }
    const parts = p.split(CMP).map((x) => x.trim());
    if (parts.length < 3)
      throw new DescError(`Não entendi a condição "${raw}". Use comparações como n ≥ 1, i ≠ j, k ≤ n ≤ 2k.`);
    const isString = [...parts].some((x, k) => k % 2 === 0 && ([...stringVars].some((v) => x.includes(v)) || x.includes("^R")));
    if (isString) {
      const sides = parts.filter((_, k) => k % 2 === 0).map((x) => parseStringSide(x, stringVars));
      const ops = parts.filter((_, k) => k % 2 === 1);
      conds.push((_, w) => ops.every((op, k) => cmp(op, sides[k](w), sides[k + 1](w))));
    } else {
      const sides = parts.filter((_, k) => k % 2 === 0).map(parseArith);
      sides.forEach((s) => s.vars.forEach((v) => numVars.add(v)));
      const ops = parts.filter((_, k) => k % 2 === 1);
      conds.push((e) => ops.every((op, k) => cmp(op, sides[k].fn(e), sides[k + 1].fn(e))));
    }
  }
  for (const v of stringVars) numVars.delete(v);
  const numList = [...numVars];

  const alphabetSet = new Set<string>();
  for (const b of blocks) if (b.kind === "term") [...b.str].forEach((c) => alphabetSet.add(c));
  for (const b of blocks)
    if (b.kind === "var") domains.get(b.name)!.alphabet.forEach((c) => alphabetSet.add(c));
  const alphabet = [...alphabetSet].sort();

  const strVarList = [...stringVars].filter((v) => blocks.some((b) => b.kind === "var" && b.name === v));

  const build = (env: Env, w: Record<string, string>): string | null => {
    let out = "";
    for (const b of blocks) {
      if (b.kind === "var") {
        const val = w[b.name];
        out += b.reverse ? [...val].reverse().join("") : val;
      } else {
        const n = b.exp ? b.exp.fn(env) : 1;
        if (!Number.isInteger(n) || n < 0) return null;
        out += b.str.repeat(n);
      }
    }
    return out;
  };

  const search = (
    maxLen: number,
    numRange: number,
    wordCandidates: (v: string) => string[],
    onWord: (s: string) => boolean | void,
  ) => {
    const env: Env = {};
    const w: Record<string, string> = {};
    const assignWords = (k: number): boolean => {
      if (k === strVarList.length) {
        if (!conds.every((c) => c(env, w))) return false;
        const s = build(env, w);
        if (s !== null && s.length <= maxLen) return onWord(s) === true;
        return false;
      }
      for (const cand of wordCandidates(strVarList[k])) {
        w[strVarList[k]] = cand;
        if (assignWords(k + 1)) return true;
      }
      return false;
    };
    const assignNum = (k: number): boolean => {
      if (k === numList.length) return assignWords(0);
      for (let v = 0; v <= numRange; v++) {
        env[numList[k]] = v;
        // poda: blocos que já dá para calcular não podem passar do tamanho
        let len = 0;
        for (const b of blocks)
          if (b.kind === "term" && b.exp && [...b.exp.vars].every((x) => x in env && numList.indexOf(x) <= k)) {
            const n = b.exp.fn(env);
            if (Number.isFinite(n) && n > 0) len += n * b.str.length;
          }
        if (len > maxLen) continue;
        if (assignNum(k + 1)) return true;
      }
      delete env[numList[k]];
      return false;
    };
    assignNum(0);
  };

  for (const v of numList) if (!/^[A-Za-z]$/.test(v)) throw new DescError(`Variável inválida ${v}.`);

  return {
    alphabet,
    enumerate(maxLen) {
      const out = new Set<string>();
      const cache = new Map<string, string[]>();
      search(maxLen, maxLen, (v) => {
        if (!cache.has(v)) cache.set(v, [...domains.get(v)!.enumerate(maxLen)]);
        return cache.get(v)!;
      }, (s) => {
        out.add(s);
      });
      return out;
    },
    accepts(word) {
      let found = false;
      const subs = substrings(word);
      const cands = new Set<string>();
      for (const x of subs) {
        cands.add(x);
        cands.add([...x].reverse().join(""));
      }
      const cache = new Map<string, string[]>();
      search(word.length, word.length, (v) => {
        if (!cache.has(v)) cache.set(v, [...cands].filter((c) => domains.get(v)!.accepts(c)));
        return cache.get(v)!;
      }, (s) => {
        if (s === word) {
          found = true;
          return true;
        }
      });
      return found;
    },
  };
}
