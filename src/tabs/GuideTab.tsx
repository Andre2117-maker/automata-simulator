// src/tabs/GuideTab.tsx — notação aceita e qual aba usar em cada tipo de questão.
import { BookOpen } from "lucide-react";
import type { TabId } from "../App";

const ROWS: { q: string; tab: TabId; how: string }[] = [
  { q: "Descrever uma linguagem com conjuntos (∪, ∩, −)", tab: "compare", how: "Referência = sua expressão; alternativa = outra forma equivalente. Ou teste palavras em Explorar." },
  { q: "Qual expressão corresponde à descrição em português?", tab: "compare", how: "Escreva a descrição como expressão ou {…|…} na referência e cada alternativa abaixo." },
  { q: "Construir AFD / AFN", tab: "builder", how: "Monte no construtor e compare com a expressão da linguagem no card \"Comparar com uma expressão\"." },
  { q: "Converter AFN-λ em AFD", tab: "builder", how: "Carregue o AFN-λ: a tabela de fecho-λ e de subconjuntos aparece embaixo, com o diagrama do AFD." },
  { q: "Minimizar AFD", tab: "builder", how: "Com um AFD completo, o painel de minimização mostra as rodadas de partição." },
  { q: "Qual GLC gera exatamente L?", tab: "compare", how: "Referência = {…|…}; alternativas = gramáticas. Cuidado com λ quando n ≥ 0." },
  { q: "Derivar palavras numa GLC", tab: "explore", how: "Escolha Gramática, teste a palavra: sai a derivação mais à esquerda passo a passo." },
  { q: "Qual linguagem o autômato com pilha reconhece?", tab: "compare", how: "Referência = AP (tabela ou notação da figura); alternativas = descrições." },
  { q: "Execução do AP com estado e pilha", tab: "explore", how: "Escolha AP e teste a palavra: tabela de configurações e, se rejeitar, onde cada caminho parou." },
  { q: "Lema do bombeamento", tab: "pumping", how: "Escolha w e p pequenos: o app testa todas as divisões xyz e diz qual i quebra cada uma." },
];

export function GuideTab({ go }: { go: (t: TabId) => void }) {
  return (
    <section className="panel guide">
      <h2 className="panel-title">
        <BookOpen size={20} /> Guia rápido
      </h2>
      <h3>Que aba usar em cada tipo de questão</h3>
      <div className="table-scroll">
        <table className="trace-table">
          <thead>
            <tr>
              <th>Questão</th>
              <th>Onde</th>
              <th>Como</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.q}>
                <td>{r.q}</td>
                <td>
                  <button className="link-btn" onClick={() => go(r.tab)}>
                    {r.tab === "builder" ? "Construtor" : r.tab === "explore" ? "Explorar" : r.tab === "compare" ? "Comparar" : "Bombeamento"}
                  </button>
                </td>
                <td>{r.how}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>Notação</h3>
      <div className="guide-grid">
        <div className="card">
          <h4>Expressão de conjuntos</h4>
          <pre>{`{a,b}*{aa}{a,b}*        contém aa
{0,1}* − {0,1}*{11}{0,1}*   não contém 11
({00})*{1}{0,1}*
{a,b}⁺ ∪ {c,d}*         (+ ou ⁺ = uma ou mais)
{ab}^3   Σ*{a}   ∅   λ`}</pre>
          <p>Prioridade: * ⁺ ^ › concatenação › ∩ › ∪ e −. Na dúvida, use parênteses.</p>
        </div>
        <div className="card">
          <h4>Descrição por compreensão</h4>
          <pre>{`{a^n b^n | n ≥ 0}
{0^{2n}1^{3n} | n ≥ 0}
{aⁱbʲcᵏ | i ≠ j, i, j, k ≥ 0}
{0ᵏ1ⁿ | k ≤ n ≤ 2k}
{wcw^R | w ∈ {a,b}*}
{x ∈ {0,1}* | x = x^R}
{aⁿ | n par}`}</pre>
          <p>Variáveis numéricas são inteiros ≥ 0. Pode colar os expoentes sobrescritos (aⁿbⁿ).</p>
        </div>
        <div className="card">
          <h4>Gramática (GLC)</h4>
          <pre>{`S → aSb | λ
S -> XC
X -> aXb | A | B`}</pre>
          <p>Maiúsculas são variáveis; o resto é terminal (inclusive dígitos). A primeira regra define a variável inicial.</p>
        </div>
        <div className="card">
          <h4>Autômato finito (texto)</h4>
          <pre>{`inicial: q0
finais: q1, q2
q0 a q1
q0 a,b q1
q0 λ q2
q0 a q1,q2      (AFN)
δ(q0, a) = {q1, q2}`}</pre>
        </div>
        <div className="card">
          <h4>Autômato com pilha</h4>
          <pre>{`inicial: q0
finais: q2
aceitação: final+vazia   (ou: final / vazia)
q0, a, λ, X, q0     estado, lê, desempilha, empilha, próximo
q0 a,X;XX q0        notação da figura`}</pre>
          <p>Ao empilhar XY, o X fica no topo. A pilha começa vazia (mude com "pilha inicial: Z").</p>
        </div>
      </div>
    </section>
  );
}
