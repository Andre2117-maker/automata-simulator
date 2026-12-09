// src/tabs/ExploreTab.tsx — escreva uma linguagem (expressão, descrição, GLC, AF, AP),
// veja as palavras, teste uma palavra e veja a derivação ou o traço da pilha.
import { useMemo } from "react";
import { Search } from "lucide-react";
import { LangInput } from "../components/LangInput";
import { WordTags } from "../components/WordTags";
import { AutomatonGraph } from "../components/AutomatonGraph";
import { mergeEdges } from "../components/graphUtils";
import { useDebounced, usePersistentState } from "../hooks";
import { suggestedMaxLen, tryBuild, type Lang, type SourceKind } from "../core/lang";
import { derive, formatRhs } from "../core/grammar";
import { classify, setName, simulateFA, targets } from "../core/fa";
import { runPDA, type PDA } from "../core/pda";
import { show, LAMBDA } from "../core/words";
import { EXPLORE_PRESETS } from "../presets";

const l = (s: string) => s || "λ";

function pdaSpec(p: PDA) {
  return {
    states: p.states,
    initial: p.initial,
    finals: p.finals,
    edges: mergeEdges(
      p.trans.map((t) => ({ from: t.from, to: t.to, label: `${l(t.read)}, ${l(t.pop)}; ${l(t.push)}` })),
      "\n",
    ),
  };
}

function Details({ lang, word }: { lang: Lang; word: string }) {
  if (lang.kind === "glc" && lang.grammar) {
    const d = derive(lang.grammar, word);
    if (!d)
      return (
        <p className="explain">
          Nenhuma derivação a partir de <b>{lang.grammar.start}</b> chega em <b>{show(word)}</b>. A busca é completa: a gramática não gera essa
          palavra.
        </p>
      );
    return (
      <>
        <div className="derivation">{d.forms.join(" ⇒ ")}</div>
        <div className="table-scroll">
          <table className="trace-table compact">
            <thead>
              <tr>
                <th>Passo</th>
                <th>Regra aplicada (variável mais à esquerda)</th>
                <th>Forma sentencial</th>
              </tr>
            </thead>
            <tbody>
              {d.rules.map((r, i) => (
                <tr key={i}>
                  <td>{i + 1}</td>
                  <td>{r}</td>
                  <td>{d.forms[i + 1]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    );
  }
  if (lang.kind === "af" && lang.fa) {
    const sim = simulateFA(lang.fa, word);
    return (
      <div className="table-scroll">
        <table className="trace-table compact">
          <thead>
            <tr>
              <th>Passo</th>
              <th>Leu</th>
              <th>Estados ativos</th>
            </tr>
          </thead>
          <tbody>
            {sim.steps.map((s, i) => (
              <tr key={i}>
                <td>{i}</td>
                <td>{s.read ?? "início"}</td>
                <td>{setName(s.states)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  if (lang.kind === "ap" && lang.pda) {
    const run = runPDA(lang.pda, word);
    const w = [...word];
    return (
      <>
        <p className="explain">
          {run.accepted ? "Caminho de aceitação encontrado:" : "Nenhum caminho aceita. O caminho que mais avançou:"}
        </p>
        <div className="table-scroll">
          <table className="trace-table compact">
            <thead>
              <tr>
                <th>Passo</th>
                <th>Transição usada</th>
                <th>Estado</th>
                <th>Falta ler</th>
                <th>Pilha (topo à esquerda)</th>
              </tr>
            </thead>
            <tbody>
              {run.trace.map((s, i) => (
                <tr key={i}>
                  <td>{i}</td>
                  <td>{s.via ? `${s.via.from} —${l(s.via.read)}, ${l(s.via.pop)}; ${l(s.via.push)}→ ${s.via.to}` : "configuração inicial"}</td>
                  <td>{s.config.state}</td>
                  <td>{show(w.slice(s.config.pos).join(""))}</td>
                  <td className="mono">{s.config.stack || "vazia"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!run.accepted && run.deadEnds.length > 0 && (
          <>
            <p className="explain">Por que não aceita (onde cada caminho parou):</p>
            <ul className="reasons">
              {run.deadEnds.map((d, i) => (
                <li key={i}>{d.reason}</li>
              ))}
            </ul>
          </>
        )}
        {run.truncated && <p className="warn">A busca foi interrompida (muitas configurações). O AP pode ter laços com λ que empilham sem parar.</p>}
      </>
    );
  }
  return null;
}

export function ExploreTab() {
  const [kind, setKind] = usePersistentState<SourceKind>("explore-kind", EXPLORE_PRESETS[0].kind);
  const [text, setText] = usePersistentState("explore-text", EXPLORE_PRESETS[0].text);
  const [word, setWord] = usePersistentState("explore-word", EXPLORE_PRESETS[0].word ?? "");
  const [maxLenOverride, setMaxLenOverride] = usePersistentState<number | null>("explore-maxlen", null);

  const dText = useDebounced(text, 300);
  const built = useMemo(() => tryBuild(kind, dText), [kind, dText]);
  const lang = built.ok ? built.lang : null;
  const maxLen = maxLenOverride ?? (lang ? suggestedMaxLen([lang]) : 6);
  const words = useMemo(() => (lang ? lang.enumerate(maxLen) : new Set<string>()), [lang, maxLen]);
  const dWord = useDebounced(word, 200);
  const accepted = useMemo(() => (lang ? lang.accepts(dWord) : null), [lang, dWord]);

  return (
    <>
      <section className="panel">
        <div className="panel-title-row">
          <h2 className="panel-title">
            <Search size={20} /> Explorar uma linguagem
          </h2>
          <select
            className="input-field preset-select"
            value=""
            onChange={(e) => {
              const p = EXPLORE_PRESETS[Number(e.target.value)];
              if (!p) return;
              setKind(p.kind);
              setText(p.text);
              setWord(p.word ?? "");
              setMaxLenOverride(null);
            }}
          >
            <option value="">Carregar exemplo das provas…</option>
            {EXPLORE_PRESETS.map((p, i) => (
              <option key={p.title} value={i}>
                {p.title}
              </option>
            ))}
          </select>
        </div>
        <LangInput kind={kind} text={text} onKind={setKind} onText={setText} error={built.ok ? null : built.error} />

        {lang?.grammar && (
          <p className="meta">
            Variável inicial <b>{lang.grammar.start}</b> · variáveis {lang.grammar.variables.join(", ")} · terminais{" "}
            {lang.grammar.terminals.join(", ") || "nenhum"} · {lang.grammar.productions.length} regras (
            {lang.grammar.productions.map((p) => `${p.lhs} → ${formatRhs(p.rhs)}`).join("; ")})
          </p>
        )}
        {lang?.fa && (
          <p className="meta">
            {classify(lang.fa).label} · inicial {lang.fa.initial} · finais {lang.fa.finals.join(", ") || "nenhum"} · Σ = {"{"}
            {lang.fa.alphabet.join(", ")}
            {"}"}
          </p>
        )}
        {lang?.pda && (
          <>
            <p className="meta">
              Inicial {lang.pda.initial} · finais {lang.pda.finals.join(", ") || "nenhum"} · aceita quando{" "}
              {lang.pda.acceptance === "final+vazia"
                ? "a entrada acaba num estado final com a pilha vazia"
                : lang.pda.acceptance === "final"
                  ? "a entrada acaba num estado final"
                  : "a entrada acaba com a pilha vazia"}
              {lang.pda.initialStack && ` · pilha começa com ${lang.pda.initialStack}`}
            </p>
            <div className="table-scroll">
              <table className="trace-table compact">
                <thead>
                  <tr>
                    <th>Estado atual</th>
                    <th>Lê</th>
                    <th>Desempilha</th>
                    <th>Empilha</th>
                    <th>Próximo estado</th>
                  </tr>
                </thead>
                <tbody>
                  {lang.pda.trans.map((t, i) => (
                    <tr key={i}>
                      <td>{t.from}</td>
                      <td>{l(t.read)}</td>
                      <td>{l(t.pop)}</td>
                      <td>{l(t.push)}</td>
                      <td>{t.to}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {lang?.fa && (
        <AutomatonGraph
          height={360}
          spec={{
            states: lang.fa.states,
            initial: lang.fa.initial,
            finals: lang.fa.finals,
            edges: mergeEdges(
              lang.fa.states.flatMap((q) =>
                [...lang.fa!.alphabet, LAMBDA].flatMap((s) => targets(lang.fa!, q, s).map((t) => ({ from: q, to: t, label: s }))),
              ),
            ),
          }}
        />
      )}
      {lang?.pda && <AutomatonGraph height={380} spec={pdaSpec(lang.pda)} />}

      <div className="side-by-side">
        <div className="card">
          <div className="card-head">
            <h3>Palavras da linguagem</h3>
            <label className="inline-num">
              até tamanho
              <input
                type="number"
                min={0}
                max={16}
                value={maxLen}
                onChange={(e) => setMaxLenOverride(Math.max(0, Math.min(16, Number(e.target.value))))}
              />
            </label>
          </div>
          {lang ? <WordTags words={words} limit={80} empty="A linguagem não tem palavras até esse tamanho." /> : <span className="empty-text">Corrija a definição acima.</span>}
          {lang && <p className="meta">{words.size} palavras com até {maxLen} símbolos.</p>}
        </div>
        <div className="card">
          <h3>Testar palavra</h3>
          <input className="word-input full" value={word} placeholder="vazio = λ" onChange={(e) => setWord(e.target.value.replace(/\s/g, ""))} />
          {lang && accepted !== null && (
            <div className={`verdict block ${accepted ? "ok" : "no"}`}>
              {show(dWord)} {accepted ? "✅ pertence à linguagem" : "❌ não pertence à linguagem"}
            </div>
          )}
        </div>
      </div>

      {lang && (lang.kind === "glc" || lang.kind === "af" || lang.kind === "ap") && (
        <section className="panel">
          <h2 className="panel-title">
            {lang.kind === "glc" ? "Derivação mais à esquerda" : lang.kind === "ap" ? "Execução passo a passo (estado e pilha)" : "Execução passo a passo"} de{" "}
            {show(dWord)}
          </h2>
          <Details lang={lang} word={dWord} />
        </section>
      )}
    </>
  );
}
