// tests/provas.test.ts — confere os motores com as questões das provas.
// Rodar: npm test
import assert from "node:assert/strict";
import { buildLang, compareLangs, pumpingAnalysis, tryBuild } from "../src/core/lang";
import { parseFA, subsetConstruction, minimizeDFA, simulateFA, classify } from "../src/core/fa";
import { parseGrammar, derive } from "../src/core/grammar";
import { parsePDA, runPDA } from "../src/core/pda";

let passed = 0;
function t(name: string, fn: () => void) {
  try {
    fn();
    passed++;
    console.log("  ✓", name);
  } catch (e) {
    console.error("  ✗", name);
    throw e;
  }
}
const eq = (a: ReturnType<typeof buildLang>, b: ReturnType<typeof buildLang>, n = 8) =>
  compareLangs(a, b, n).equal;

console.log("1ª prova");
t("Q1: (A ∪ B) − (A ∩ B) = contém aa ou bb, mas não ambos", () => {
  const ans = buildLang("expr", "({a,b}*{aa}{a,b}* ∪ {a,b}*{bb}{a,b}*) − ({a,b}*{aa}{a,b}* ∩ {a,b}*{bb}{a,b}*)");
  assert.ok(ans.accepts("aab"));
  assert.ok(!ans.accepts("aabb"));
  assert.ok(!ans.accepts("ab"));
  const sym = buildLang("expr", "({a,b}*{aa}{a,b}* − {a,b}*{bb}{a,b}*) ∪ ({a,b}*{bb}{a,b}* − {a,b}*{aa}{a,b}*)");
  assert.ok(eq(ans, sym));
});
t("Q2: alternativa a) é o complemento (não contém 00 nem 11)", () => {
  const a = buildLang("expr", "{0,1}* − ({0,1}*{00,11}{0,1}*)");
  assert.ok(a.accepts("0101") && !a.accepts("00"));
});
t("Q2: alternativa c) gera 011 (por isso está errada)", () => {
  const c = buildLang("expr", "{0,1}*{0}({0*10*10*})*{0}*{1}{0,1}*");
  assert.ok(c.accepts("011"));
});
t("Q2: alternativa e) = prefixo par de 0s seguido de 1", () => {
  const e = buildLang("expr", "({00})*{1}{0,1}*");
  assert.ok(e.accepts("1") && e.accepts("001") && e.accepts("00110"));
  assert.ok(!e.accepts("0001") && !e.accepts("01"));
});
t("Q3: AFD sem aa nem bb", () => {
  const fa = buildLang("af", "inicial: q0\nfinais: q0, qa, qb\nq0 a qa\nq0 b qb\nqa a qm\nqa b qb\nqb a qa\nqb b qm\nqm a,b qm");
  const ref = buildLang("expr", "{a,b}* − {a,b}*{aa,bb}{a,b}*");
  assert.ok(eq(fa, ref, 10));
});
t("Q4: AFN para {a,b}⁺ ∪ {c,d}*", () => {
  const fa = buildLang("af", "inicial: q0\nfinais: q0,q1,q2\nq0 a,b q1\nq1 a,b q1\nq0 c,d q2\nq2 c,d q2");
  assert.ok(eq(fa, buildLang("expr", "{a,b}⁺ ∪ {c,d}*")));
  assert.ok(!fa.accepts("ac"));
});
t("Q5: AFN-λ → AFD com 4 estados", () => {
  const fa = parseFA("inicial: 0\nfinais: 1, 2\n0 a 0\n0 c 1\n0 λ 2\n1 c 1\n2 b 1,2");
  assert.equal(classify(fa).label, "AFN-λ");
  const r = subsetConstruction(fa);
  assert.deepEqual(new Set(r.rows.map((x) => x.name)), new Set(["{0,2}", "{1,2}", "{1}", "∅"]));
  const row0 = r.rows[0];
  assert.equal(row0.name, "{0,2}");
  assert.ok(row0.final);
  assert.deepEqual(row0.on.a.closure, ["0", "2"]);
  assert.deepEqual(row0.on.b.closure, ["1", "2"]);
  assert.deepEqual(row0.on.c.closure, ["1"]);
  assert.equal(r.rows.length, 4);
  // o AFD obtido aceita a mesma linguagem
  const dfaText = r.dfa;
  for (const w of ["", "a", "ab", "abb", "ac", "acc", "ba", "aaabbc"])
    assert.equal(simulateFA(fa, w).accepted, simulateFA(dfaText, w).accepted, w);
});

console.log("2ª prova");
const L2 = buildLang("desc", "{0^{2n}1^{3n} | n ≥ 0}");
t("Q2: D é a única GLC que gera exatamente L₂", () => {
  const alts = {
    A: "S → 0S1 | λ",
    B: "S → 00S | S111 | λ",
    C: "S → 00S111 | 00111",
    D: "S → 00S111 | λ",
  };
  const ok = Object.entries(alts).filter(([, g]) => eq(L2, buildLang("glc", g), 12)).map(([k]) => k);
  assert.deepEqual(ok, ["D"]);
  assert.ok(L2.accepts("0000111111") && !L2.accepts("000111"));
  const c = compareLangs(L2, buildLang("glc", alts.C), 12);
  assert.deepEqual(c.onlyA, [""]); // C não gera λ
});
t("Q3: AP da tabela reconhece aⁱbʲcᵏ com i > j", () => {
  const ap = buildLang("ap", `inicial: q0
finais: q2
q0, a, λ, X, q0
q0, λ, λ, λ, q1
q1, b, X, λ, q1
q1, λ, X, λ, q2
q2, λ, X, λ, q2
q2, c, λ, λ, q2`);
  const alts: Record<string, string> = {
    A: "{a^i b^j c^k | i ≠ j, k ≥ 0}",
    B: "{a^i b^j c^k | i > j, k ≥ 0}",
    C: "{a^i b^j c^k | i ≥ j, k ≥ 0}",
    D: "{a^i b^j c^k | i > j, k ≥ 1}",
  };
  const ok = Object.entries(alts).filter(([, d]) => eq(ap, buildLang("desc", d), 7)).map(([k]) => k);
  assert.deepEqual(ok, ["B"]);
});
t("Q4: AP da figura = aⁿbᵐaⁿ (n ≥ 0, m ≥ 1) e a GLC da alternativa A", () => {
  const ap = buildLang("ap", `inicial: q0
finais: q1, q2
q0 a,X;XX q0
q0 a,λ;X q0
q0 b,X;X q1
q0 b,λ;λ q1
q1 b,λ;λ q1
q1 a,X;λ q2
q2 a,X;λ q2`);
  const d = buildLang("desc", "{aⁿbᵐaⁿ | n ≥ 0, m ≥ 1}");
  assert.ok(eq(ap, d, 9));
  assert.ok(eq(d, buildLang("glc", "S → aSa | T\nT → bT | b"), 10));
});
t("Q5: bombeamento nos palíndromos com w = 0ᵖ10ᵖ quebra todas as divisões", () => {
  const pal = buildLang("desc", "{x ∈ {0,1}* | x = x^R}");
  assert.ok(pal.accepts("0110") && !pal.accepts("01"));
  const p = 4;
  const r = pumpingAnalysis(pal, "0000" + "1" + "0000", p);
  assert.ok(r.wInL && r.allBroken);
  const bad = pumpingAnalysis(pal, "00000000", p); // alternativa A: 0^{2p}
  assert.ok(!bad.allBroken);
});
t("Q6: wcwᴿ e wwᴿ", () => {
  const a = buildLang("desc", "{wcw^R | w ∈ {a,b}*}");
  assert.ok(a.accepts("abcba") && !a.accepts("abcab"));
  const b = buildLang("desc", "{ww^R | w ∈ {a,b}*}");
  assert.ok(b.accepts("abba") && !b.accepts("aba"));
});
t("Q7: GLC para aⁱbʲcᵏ com i ≠ j + derivações", () => {
  const src = "S → XC\nX → aXb | A | B\nA → aA | a\nB → bB | b\nC → cC | λ";
  const g = buildLang("glc", src);
  assert.ok(eq(g, buildLang("desc", "{aⁱbʲcᵏ | i ≠ j, i, j, k ≥ 0}"), 8));
  const d = derive(parseGrammar(src), "aab")!;
  assert.equal(d.forms.join(" ⇒ "), "S ⇒ XC ⇒ aXbC ⇒ aAbC ⇒ aabC ⇒ aab");
  assert.equal(derive(parseGrammar(src), "aabbc"), null);
});
t("Q8: AP para 0ᵏ1ⁿ (k ≤ n ≤ 2k), traço de 00111 e rejeição de 0111", () => {
  const txt = "inicial: q0\nfinais: q1\nq0, 0, λ, X, q0\nq0, 0, λ, XX, q0\nq0, λ, λ, λ, q1\nq1, 1, X, λ, q1";
  assert.ok(eq(buildLang("ap", txt), buildLang("desc", "{0ᵏ1ⁿ | k ≤ n ≤ 2k}"), 10));
  const p = parsePDA(txt);
  const ok = runPDA(p, "00111");
  assert.ok(ok.accepted);
  assert.equal(ok.trace.at(-1)!.config.stack, "");
  const no = runPDA(p, "0111");
  assert.ok(!no.accepted && no.deadEnds.length > 0);
});

console.log("Simulado");
t("Q1 B, Q2 B, Q4 B", () => {
  const q1 = buildLang("expr", "{a}{a,b}* − {a,b}*{bb}{a,b}*");
  assert.ok(q1.accepts("aba") && !q1.accepts("abba") && !q1.accepts("ba"));
  const even = buildLang("desc", "{x ∈ {0,1}* | x = x}"); // todas
  assert.ok(even.accepts("0101"));
  const q2b = buildLang("expr", "{0}*({1}{0}*{1}{0}*)*");
  const q2a = buildLang("expr", "({0*10*10*})*");
  assert.ok(q2b.accepts("000") && !q2a.accepts("000"));
  const L4 = buildLang("desc", "{aⁿb²ⁿ | n ≥ 1}");
  const ok = ["S → aSbb | λ", "S → aSbb | abb", "S → aSb | abb", "S → aS | Sbb | abb"]
    .map((g, i) => (eq(L4, buildLang("glc", g), 9) ? "ABCD"[i] : ""))
    .join("");
  assert.equal(ok, "B");
});
t("Q5: AP do simulado = aⁱbʲcᵏ com i = j + k", () => {
  const ap = buildLang("ap", "inicial: q0\nfinais: q2\nq0, a, λ, X, q0\nq0, λ, λ, λ, q1\nq1, b, X, λ, q1\nq1, λ, λ, λ, q2\nq2, c, X, λ, q2");
  assert.ok(eq(ap, buildLang("desc", "{aⁱbʲcᵏ | i = j + k}"), 7));
});
t("Q7: AFN {a,b}*{ab} ∪ {c}*", () => {
  const fa = buildLang("af", "inicial: q0\nfinais: q0, p2, r\nq0 a p0,p1\nq0 b p0\nq0 c r\np0 a p0,p1\np0 b p0\np1 b p2\nr c r");
  assert.ok(eq(fa, buildLang("expr", "{a,b}*{ab} ∪ {c}*"), 9));
});
t("Bônus: AP aⁿcb²ⁿ", () => {
  const ap = buildLang("ap", "inicial: q0\nfinais: q1\nq0, a, λ, XX, q0\nq0, c, λ, λ, q1\nq1, b, X, λ, q1");
  assert.ok(eq(ap, buildLang("desc", "{aⁿcb^{2n} | n ≥ 0}"), 9));
});

console.log("Extras");
t("minimização junta estados equivalentes", () => {
  const fa = parseFA("inicial: A\nfinais: C, D\nA a B\nA b C\nB a B\nB b D\nC a B\nC b C\nD a B\nD b C");
  const m = minimizeDFA(fa);
  assert.ok(m.dfa.states.length < 4);
  for (const w of ["", "b", "ab", "aab", "ba", "bb"]) assert.equal(simulateFA(fa, w).accepted, simulateFA(m.dfa, w).accepted);
});
t("mensagens de erro amigáveis", () => {
  const r = tryBuild("expr", "{a,b");
  assert.ok(!r.ok && /Faltou/.test(r.error));
  const g = tryBuild("glc", "S → aT");
  assert.ok(!g.ok && /T/.test(g.error));
});

console.log(`\n${passed} testes passaram.`);
