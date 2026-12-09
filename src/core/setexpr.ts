// src/core/setexpr.ts
// Expressões no estilo da disciplina: {a,b}*{aa}{a,b}* , ({00})*{1}{0,1}* ,
// com união (∪), interseção (∩), diferença (−), fecho (* e ⁺) e potência (^n).
// Avaliação exata para todas as palavras até um tamanho máximo.

import { concatSets, starSet, substrings } from "./words";

type Node =
  | { t: "sym"; c: string }
  | { t: "eps" }
  | { t: "empty" }
  | { t: "sigma" }
  | { t: "union" | "inter" | "diff"; a: Node; b: Node }
  | { t: "cat"; parts: Node[] }
  | { t: "star" | "plus"; a: Node }
  | { t: "pow"; a: Node; n: number };

const SUP_DIGITS: Record<string, string> = {
  "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4",
  "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9",
};

const UNION = new Set(["∪", "U", "|"]);
const INTER = new Set(["∩", "&"]);
const DIFF = new Set(["−", "-", "–", "\\"]);
const LAMBDAS = new Set(["λ", "ε"]);
const SPECIAL = new Set([
  "{", "}", "(", ")", ",", "*", "⁺", "+", "^", "∅", "Σ",
  ...UNION, ...INTER, ...DIFF, ...LAMBDAS, ...Object.keys(SUP_DIGITS),
]);

export class ExprError extends Error {}

class Parser {
  private s: string[];
  private i = 0;
  constructor(src: string) {
    this.s = [...src.replace(/\s+/g, "")];
  }
  peek() {
    return this.s[this.i];
  }
  eat(ch?: string) {
    const c = this.s[this.i];
    if (ch !== undefined && c !== ch)
      throw new ExprError(
        c === undefined
          ? `Faltou "${ch}" no final da expressão.`
          : `Esperava "${ch}" na posição ${this.i + 1}, mas encontrei "${c}".`,
      );
    this.i++;
    return c;
  }
  parse(): Node {
    if (this.s.length === 0) throw new ExprError("Expressão vazia.");
    const n = this.expr();
    if (this.i < this.s.length)
      throw new ExprError(
        `Símbolo inesperado "${this.peek()}" na posição ${this.i + 1}.`,
      );
    return n;
  }
  private expr(): Node {
    let left = this.inter();
    for (;;) {
      const c = this.peek();
      if (c !== undefined && UNION.has(c)) {
        this.i++;
        left = { t: "union", a: left, b: this.inter() };
      } else if (c !== undefined && DIFF.has(c)) {
        this.i++;
        left = { t: "diff", a: left, b: this.inter() };
      } else return left;
    }
  }
  private inter(): Node {
    let left = this.concat();
    while (this.peek() !== undefined && INTER.has(this.peek()!)) {
      this.i++;
      left = { t: "inter", a: left, b: this.concat() };
    }
    return left;
  }
  private startsPrimary(c: string | undefined): boolean {
    if (c === undefined) return false;
    if (c === "{" || c === "(" || c === "∅" || c === "Σ" || LAMBDAS.has(c)) return true;
    return !SPECIAL.has(c);
  }
  private concat(): Node {
    const parts: Node[] = [];
    if (!this.startsPrimary(this.peek())) {
      const c = this.peek();
      throw new ExprError(
        c === undefined
          ? "A expressão terminou antes do esperado."
          : `Não esperava "${c}" na posição ${this.i + 1}.`,
      );
    }
    while (this.startsPrimary(this.peek())) parts.push(this.postfix());
    return parts.length === 1 ? parts[0] : { t: "cat", parts };
  }
  private postfix(): Node {
    let n = this.primary();
    for (;;) {
      const c = this.peek();
      if (c === "*") {
        this.i++;
        n = { t: "star", a: n };
      } else if (c === "⁺" || c === "+") {
        this.i++;
        n = { t: "plus", a: n };
      } else if (c !== undefined && SUP_DIGITS[c] !== undefined) {
        let num = "";
        while (this.peek() !== undefined && SUP_DIGITS[this.peek()!] !== undefined)
          num += SUP_DIGITS[this.eat()];
        n = { t: "pow", a: n, n: Number(num) };
      } else if (c === "^") {
        this.i++;
        const d = this.peek();
        if (d === "*") {
          this.i++;
          n = { t: "star", a: n };
        } else if (d === "+") {
          this.i++;
          n = { t: "plus", a: n };
        } else {
          const braced = d === "{";
          if (braced) this.i++;
          let num = "";
          while (this.peek() !== undefined && /[0-9]/.test(this.peek()!)) num += this.eat();
          if (!num)
            throw new ExprError(
              `Depois de "^" use um número, * ou + (posição ${this.i + 1}).`,
            );
          if (braced) this.eat("}");
          n = { t: "pow", a: n, n: Number(num) };
        }
      } else return n;
    }
  }
  private primary(): Node {
    const c = this.eat();
    if (c === "{") {
      if (this.peek() === "}") {
        this.i++;
        return { t: "empty" };
      }
      let n = this.expr();
      while (this.peek() === ",") {
        this.i++;
        n = { t: "union", a: n, b: this.expr() };
      }
      this.eat("}");
      return n;
    }
    if (c === "(") {
      const n = this.expr();
      this.eat(")");
      return n;
    }
    if (c === "∅") return { t: "empty" };
    if (c === "Σ") return { t: "sigma" };
    if (LAMBDAS.has(c)) return { t: "eps" };
    return { t: "sym", c };
  }
}

function collectSymbols(n: Node, out: Set<string>) {
  switch (n.t) {
    case "sym":
      out.add(n.c);
      break;
    case "union":
    case "inter":
    case "diff":
      collectSymbols(n.a, out);
      collectSymbols(n.b, out);
      break;
    case "cat":
      n.parts.forEach((p) => collectSymbols(p, out));
      break;
    case "star":
    case "plus":
    case "pow":
      collectSymbols(n.a, out);
      break;
  }
}

function evalNode(
  n: Node,
  keep: (s: string) => boolean,
  sigma: string[],
): Set<string> {
  switch (n.t) {
    case "sym":
      return keep(n.c) ? new Set([n.c]) : new Set();
    case "eps":
      return new Set([""]);
    case "empty":
      return new Set();
    case "sigma":
      return new Set(sigma.filter(keep));
    case "union": {
      const a = evalNode(n.a, keep, sigma);
      for (const w of evalNode(n.b, keep, sigma)) a.add(w);
      return a;
    }
    case "inter": {
      const a = evalNode(n.a, keep, sigma);
      const b = evalNode(n.b, keep, sigma);
      return new Set([...a].filter((w) => b.has(w)));
    }
    case "diff": {
      const a = evalNode(n.a, keep, sigma);
      const b = evalNode(n.b, keep, sigma);
      return new Set([...a].filter((w) => !b.has(w)));
    }
    case "cat": {
      let acc = new Set<string>([""]);
      for (const p of n.parts) {
        acc = concatSets(acc, evalNode(p, keep, sigma), keep);
        if (acc.size === 0) break;
      }
      return acc;
    }
    case "star":
      return starSet(evalNode(n.a, keep, sigma), keep);
    case "plus": {
      const a = evalNode(n.a, keep, sigma);
      return concatSets(a, starSet(a, keep), keep);
    }
    case "pow": {
      const a = evalNode(n.a, keep, sigma);
      let acc = new Set<string>([""]);
      for (let k = 0; k < n.n; k++) acc = concatSets(acc, a, keep);
      return acc;
    }
  }
}

export interface SetExpr {
  alphabet: string[];
  enumerate(maxLen: number): Set<string>;
  accepts(word: string): boolean;
}

/** Interpreta a expressão. `extraAlphabet` amplia o Σ (útil para Σ e comparações). */
export function parseSetExpr(src: string, extraAlphabet: string[] = []): SetExpr {
  const ast = new Parser(src).parse();
  const syms = new Set<string>(extraAlphabet);
  collectSymbols(ast, syms);
  const alphabet = [...syms].sort();
  return {
    alphabet,
    enumerate: (maxLen) => evalNode(ast, (s) => s.length <= maxLen, alphabet),
    accepts: (word) => {
      const subs = substrings(word);
      return evalNode(ast, (s) => subs.has(s), alphabet).has(word);
    },
  };
}
