// src/tabs/BuilderTab.tsx — construtor visual de AFD / AFN / AFN-λ.
import { useMemo, useState } from "react";
import type { Connection } from "reactflow";
import { ArrowRightLeft, ChevronLeft, ChevronRight, FileText, Minimize2, Play, Settings, Trash2 } from "lucide-react";
import { AutomatonGraph, type Route } from "../components/AutomatonGraph";
import { mergeEdges } from "../components/graphUtils";
import { Modal } from "../components/Modal";
import { WordTags } from "../components/WordTags";
import { LangInput } from "../components/LangInput";
import { useDebounced, usePersistentState } from "../hooks";
import {
  classify,
  enumerateFA,
  faToText,
  minimizeDFA,
  parseFA,
  setName,
  simulateFA,
  subsetConstruction,
  targets,
  type FA,
} from "../core/fa";
import { compareSets, LAMBDA } from "../core/words";
import { tryBuild, type SourceKind } from "../core/lang";
import { FA_PRESETS } from "../presets";

interface BuilderState {
  statesStr: string;
  alphabetStr: string;
  initial: string;
  finalsStr: string;
  cells: Record<string, Record<string, string>>;
  lambda: boolean;
  routes: Record<string, Route>;
}

const list = (s: string) => s.split(/[,\s{}]+/).map((x) => x.trim()).filter(Boolean);

function faToBuilder(fa: FA): BuilderState {
  const cells: BuilderState["cells"] = {};
  let lambda = false;
  for (const q of fa.states) {
    cells[q] = {};
    for (const s of [...fa.alphabet, LAMBDA]) {
      const t = targets(fa, q, s);
      if (t.length) {
        cells[q][s] = t.join(", ");
        if (s === LAMBDA) lambda = true;
      }
    }
  }
  return {
    statesStr: fa.states.join(", "),
    alphabetStr: fa.alphabet.join(", "),
    initial: fa.initial,
    finalsStr: fa.finals.join(", "),
    cells,
    lambda,
    routes: {},
  };
}

function presetState(): BuilderState {
  return faToBuilder(parseFA(FA_PRESETS[2].text));
}

type EdgeModal = { from: string; to: string; mode: "new" | "edit"; route?: Route };

export function BuilderTab({ onSendToExplore }: { onSendToExplore?: (text: string) => void }) {
  const [st, setSt] = usePersistentState<BuilderState>("builder", presetState);
  const [word, setWord] = usePersistentState("builder-word", "abb");
  const [step, setStep] = useState<number | null>(null);
  const [maxLen, setMaxLen] = usePersistentState("builder-maxlen", 6);
  const [cmpKind, setCmpKind] = usePersistentState<SourceKind>("builder-cmp-kind", "expr");
  const [cmpText, setCmpText] = usePersistentState("builder-cmp-text", "");
  const [showText, setShowText] = useState(false);
  const [textDraft, setTextDraft] = useState("");
  const [textError, setTextError] = useState<string | null>(null);
  const [edgeModal, setEdgeModal] = useState<EdgeModal | null>(null);
  const [modalSyms, setModalSyms] = useState<string[]>([]);

  const update = (patch: Partial<BuilderState>) => setSt((s) => ({ ...s, ...patch }));

  const states = useMemo(() => list(st.statesStr), [st.statesStr]);
  const alphabet = useMemo(() => [...new Set(list(st.alphabetStr))], [st.alphabetStr]);
  const finals = useMemo(() => list(st.finalsStr), [st.finalsStr]);
  const symbols = useMemo(() => (st.lambda ? [...alphabet, LAMBDA] : alphabet), [st.lambda, alphabet]);

  const fa: FA = useMemo(() => {
    const delta: FA["delta"] = {};
    for (const q of states) {
      delta[q] = {};
      for (const s of symbols) {
        const t = list(st.cells[q]?.[s] ?? "");
        if (t.length) delta[q][s] = t;
      }
    }
    return { states, alphabet, initial: states.includes(st.initial) ? st.initial : "", finals, delta };
  }, [states, alphabet, finals, st.initial, st.cells, symbols]);

  const kind = useMemo(() => classify(fa), [fa]);
  const multiCharSymbols = alphabet.filter((s) => [...s].length > 1);
  const badFinals = finals.filter((f) => !states.includes(f));

  const spec = useMemo(
    () => ({
      states,
      initial: fa.initial,
      finals,
      edges: mergeEdges(
        states.flatMap((q) =>
          symbols.flatMap((s) => targets(fa, q, s).filter((t) => states.includes(t)).map((t) => ({ from: q, to: t, label: s }))),
        ),
      ),
    }),
    [fa, states, finals, symbols],
  );

  // ---------- simulação ----------
  const sim = useMemo(() => (fa.initial ? simulateFA(fa, word) : null), [fa, word]);
  const lastStep = sim ? sim.steps.length - 1 : 0;
  const cur = step === null ? lastStep : Math.min(step, lastStep);
  const activeStates = sim ? sim.steps[cur].states : [];
  const activeEdges = useMemo(() => {
    if (!sim || cur === 0) return [];
    const prev = sim.steps[cur - 1].states;
    const c = sim.steps[cur].read!;
    return prev.flatMap((q) => targets(fa, q, c).map((t) => `${q}->${t}`));
  }, [sim, cur, fa]);

  // ---------- palavras e comparação ----------
  const dMaxLen = useDebounced(maxLen, 200);
  const accepted = useMemo(() => (fa.initial ? enumerateFA(fa, dMaxLen) : new Set<string>()), [fa, dMaxLen]);
  const dCmp = useDebounced(cmpText, 350);
  const cmp = useMemo(() => {
    if (!dCmp.trim()) return null;
    const r = tryBuild(cmpKind, dCmp);
    if (!r.ok) return { error: r.error };
    return { result: compareSets(accepted, r.lang.enumerate(dMaxLen)) };
  }, [dCmp, cmpKind, accepted, dMaxLen]);

  // ---------- conversão / minimização ----------
  const conversion = useMemo(() => (fa.initial && !kind.deterministic ? subsetConstruction(fa) : null), [fa, kind.deterministic]);
  const minimized = useMemo(() => (fa.initial && kind.deterministic ? minimizeDFA(fa) : null), [fa, kind.deterministic]);

  // ---------- edição das células ----------
  const setCellTargets = (cells: BuilderState["cells"], q: string, s: string, ts: string[]) => ({
    ...cells,
    [q]: { ...(cells[q] ?? {}), [s]: ts.join(", ") },
  });
  const cellTargets = (q: string, s: string) => list(st.cells[q]?.[s] ?? "");

  const openEdge = (from: string, to: string, mode: "new" | "edit", route?: Route) => {
    setModalSyms(mode === "edit" ? symbols.filter((s) => cellTargets(from, s).includes(to)) : []);
    setEdgeModal({ from, to, mode, route });
  };

  const saveEdge = () => {
    if (!edgeModal) return;
    const { from, to, route } = edgeModal;
    setSt((s) => {
      let cells = s.cells;
      for (const sym of symbols) {
        const cur = list(cells[from]?.[sym] ?? "");
        const want = modalSyms.includes(sym);
        if (want && !cur.includes(to)) cells = setCellTargets(cells, from, sym, [...cur, to]);
        if (!want && cur.includes(to)) cells = setCellTargets(cells, from, sym, cur.filter((x) => x !== to));
      }
      const routes = route ? { ...s.routes, [`${from}->${to}`]: route } : s.routes;
      return { ...s, cells, routes };
    });
    setEdgeModal(null);
  };

  const deletePairs = (pairs: { from: string; to: string }[]) =>
    setSt((s) => {
      let cells = s.cells;
      for (const { from, to } of pairs)
        for (const sym of Object.keys(cells[from] ?? {}))
          cells = setCellTargets(cells, from, sym, list(cells[from][sym]).filter((x) => x !== to));
      return { ...s, cells };
    });

  const moveEdge = (from: string, to: string, c: Connection) => {
    if (!c.source || !c.target) return;
    setSt((s) => {
      let cells = s.cells;
      for (const sym of Object.keys(cells[from] ?? {})) {
        const cur = list(cells[from][sym]);
        if (!cur.includes(to)) continue;
        cells = setCellTargets(cells, from, sym, cur.filter((x) => x !== to));
        const dest = list(cells[c.source!]?.[sym] ?? "");
        if (!dest.includes(c.target!)) cells = setCellTargets(cells, c.source!, sym, [...dest, c.target!]);
      }
      const routes = { ...s.routes };
      delete routes[`${from}->${to}`];
      routes[`${c.source}->${c.target}`] = {
        sourceHandle: c.sourceHandle || "right-source",
        targetHandle: c.targetHandle || "left-target",
      };
      return { ...s, cells, routes };
    });
  };

  const loadFA = (f: FA) => {
    setSt(faToBuilder(f));
    setStep(null);
  };

  const applyText = () => {
    try {
      loadFA(parseFA(textDraft));
      setTextError(null);
      setShowText(false);
    } catch (e) {
      setTextError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <>
      <section className="panel">
        <div className="panel-title-row">
          <h2 className="panel-title">
            <Settings size={20} /> Construtor de autômato finito
          </h2>
          <span className={`kind-badge kind-${kind.label.replace(/\W+/g, "")}`}>{states.length ? kind.label : "vazio"}</span>
        </div>

        <div className="toolbar">
          <select
            className="input-field"
            value=""
            onChange={(e) => {
              const p = FA_PRESETS[Number(e.target.value)];
              if (p) loadFA(parseFA(p.text));
            }}
          >
            <option value="">Carregar exemplo das provas…</option>
            {FA_PRESETS.map((p, i) => (
              <option key={p.title} value={i}>
                {p.title}
              </option>
            ))}
          </select>
          <button
            className="btn btn-ghost"
            onClick={() => {
              setTextDraft(faToText(fa));
              setTextError(null);
              setShowText((v) => !v);
            }}
          >
            <FileText size={16} /> Definir por texto
          </button>
          {onSendToExplore && (
            <button className="btn btn-ghost" onClick={() => onSendToExplore(faToText(fa))}>
              <ArrowRightLeft size={16} /> Usar no comparador
            </button>
          )}
          <button className="btn btn-ghost danger" onClick={() => loadFA({ states: [], alphabet: [], initial: "", finals: [], delta: {} })}>
            <Trash2 size={16} /> Limpar
          </button>
        </div>

        {showText && (
          <div className="text-import">
            <textarea className="code-input" rows={8} value={textDraft} spellCheck={false} onChange={(e) => setTextDraft(e.target.value)} />
            <div className="input-help">
              Uma transição por linha: <code>q0 a q1</code>, <code>q0 a,b q1</code>, <code>q0 λ q2</code>, <code>q0 a q1,q2</code> ou{" "}
              <code>δ(q0, a) = {"{q1, q2}"}</code>. Linhas <code>inicial:</code> e <code>finais:</code> definem os estados especiais.
            </div>
            {textError && <div className="input-error">{textError}</div>}
            <button className="btn btn-primary" onClick={applyText}>
              Aplicar texto
            </button>
          </div>
        )}

        <div className="grid-4">
          <div className="input-group">
            <label>Estados (separados por vírgula)</label>
            <input className="input-field" value={st.statesStr} placeholder="q0, q1, q2" onChange={(e) => update({ statesStr: e.target.value })} />
          </div>
          <div className="input-group">
            <label>Alfabeto Σ</label>
            <input className="input-field" value={st.alphabetStr} placeholder="a, b" onChange={(e) => update({ alphabetStr: e.target.value })} />
          </div>
          <div className="input-group">
            <label>Estado inicial</label>
            <select className="input-field" value={fa.initial} onChange={(e) => update({ initial: e.target.value })}>
              <option value="" disabled>
                Selecione…
              </option>
              {states.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="input-group">
            <label>Estados finais</label>
            <input className="input-field" value={st.finalsStr} placeholder="q1" onChange={(e) => update({ finalsStr: e.target.value })} />
          </div>
        </div>

        <label className="switch">
          <input type="checkbox" checked={st.lambda} onChange={(e) => update({ lambda: e.target.checked })} />
          Permitir transições λ (AFN-λ)
        </label>

        <div className="warnings">
          {!fa.initial && states.length > 0 && <div className="warn">Escolha o estado inicial.</div>}
          {badFinals.length > 0 && <div className="warn">Estado final inexistente: {badFinals.join(", ")}.</div>}
          {kind.unknownStates.length > 0 && <div className="warn">A tabela aponta para estados que não existem: {kind.unknownStates.join(", ")}.</div>}
          {multiCharSymbols.length > 0 && <div className="warn">Use símbolos de um caractere no alfabeto ({multiCharSymbols.join(", ")}).</div>}
          {kind.label === "AFD incompleto" && (
            <div className="info">
              Faltam transições ({kind.missing.slice(0, 4).join(", ")}
              {kind.missing.length > 4 ? "…" : ""}). Elas vão para um estado de erro implícito.
            </div>
          )}
        </div>

        <div className="input-group">
          <label>Tabela de transições δ — num AFN, separe vários destinos por vírgula</label>
          {states.length === 0 || symbols.length === 0 ? (
            <span className="empty-text">Defina estados e alfabeto para ver a tabela.</span>
          ) : (
            <div className="table-scroll">
              <table className="delta-table">
                <thead>
                  <tr>
                    <th>δ</th>
                    {symbols.map((s) => (
                      <th key={s}>{s}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {states.map((q) => (
                    <tr key={q}>
                      <th>
                        {q === fa.initial && <span className="mark">→</span>}
                        {q}
                        {finals.includes(q) && <span className="mark">*</span>}
                      </th>
                      {symbols.map((s) => (
                        <td key={s}>
                          <input
                            className="transition-input"
                            value={st.cells[q]?.[s] ?? ""}
                            placeholder="—"
                            onChange={(e) => update({ cells: { ...st.cells, [q]: { ...(st.cells[q] ?? {}), [s]: e.target.value } } })}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      <div className="graph-wrap">
        <AutomatonGraph
          spec={spec}
          editable
          active={activeStates}
          activeEdges={activeEdges}
          routes={st.routes}
          onConnect={(c) =>
            c.source &&
            c.target &&
            openEdge(c.source, c.target, "new", {
              sourceHandle: c.sourceHandle || "right-source",
              targetHandle: c.targetHandle || "left-target",
            })
          }
          onEdgeClick={(f, t) => openEdge(f, t, "edit")}
          onEdgesDelete={deletePairs}
          onEdgeUpdate={moveEdge}
        />
        <div className="graph-legend">
          <span className="legend-item">
            <span className="legend-source" /> puxe a seta daqui
          </span>
          <span className="legend-item">
            <span className="legend-target" /> e solte aqui
          </span>
          <span className="legend-item">clique numa seta para editar os símbolos</span>
          <span className="legend-item">selecione e aperte Delete para apagar</span>
          <span className="legend-item">
            <span className="legend-active" /> estados ativos na simulação
          </span>
        </div>
      </div>

      <section className="panel">
        <h2 className="panel-title">
          <Play size={20} /> Testar palavra passo a passo
        </h2>
        <div className="sim-row">
          <input
            className="word-input"
            value={word}
            placeholder="Ex.: abba (vazio = λ)"
            onChange={(e) => {
              setWord(e.target.value.replace(/\s/g, ""));
              setStep(null);
            }}
          />
          {sim && (
            <div className={`verdict ${sim.accepted ? "ok" : "no"}`}>{sim.accepted ? "✅ ACEITA" : "❌ REJEITADA"}</div>
          )}
        </div>
        {sim && (
          <>
            <div className="stepper">
              <button className="icon-btn" disabled={cur === 0} onClick={() => setStep(Math.max(0, cur - 1))} aria-label="Passo anterior">
                <ChevronLeft size={18} />
              </button>
              <div className="tape">
                {[...word].map((c, i) => (
                  <span key={i} className={`cell ${i < cur ? "read" : ""} ${i === cur - 1 ? "current" : ""}`}>
                    {c}
                  </span>
                ))}
                {word.length === 0 && <span className="cell current">λ</span>}
              </div>
              <button className="icon-btn" disabled={cur === lastStep} onClick={() => setStep(Math.min(lastStep, cur + 1))} aria-label="Próximo passo">
                <ChevronRight size={18} />
              </button>
              <span className="step-info">
                passo {cur}/{lastStep} · ativos: <b>{setName(activeStates)}</b>
              </span>
            </div>
            <div className="table-scroll">
              <table className="trace-table">
                <thead>
                  <tr>
                    <th>Passo</th>
                    <th>Leu</th>
                    <th>Estados ativos {kind.hasLambda ? "(com fecho-λ)" : ""}</th>
                  </tr>
                </thead>
                <tbody>
                  {sim.steps.map((s, i) => (
                    <tr key={i} className={i === cur ? "current" : ""} onClick={() => setStep(i)}>
                      <td>{i}</td>
                      <td>{s.read ?? "início"}</td>
                      <td>
                        {setName(s.states)}
                        {i === lastStep && (s.states.some((q) => finals.includes(q)) ? " — tem estado final" : " — nenhum estado final")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {sim.stuckAt !== null && (
              <p className="explain">
                Travou ao ler o símbolo {sim.stuckAt + 1} ("{[...word][sim.stuckAt] ?? "λ"}"): não há transição definida, então a palavra é rejeitada.
              </p>
            )}
          </>
        )}
      </section>

      <div className="side-by-side">
        <div className="card">
          <div className="card-head">
            <h3>Palavras aceitas</h3>
            <label className="inline-num">
              até tamanho
              <input type="number" min={0} max={14} value={maxLen} onChange={(e) => setMaxLen(Math.max(0, Math.min(14, Number(e.target.value))))} />
            </label>
          </div>
          {!fa.initial ? (
            <span className="empty-text">Escolha o estado inicial.</span>
          ) : (
            <WordTags
              words={accepted}
              empty="O autômato não aceita nenhuma palavra até esse tamanho. As setas chegam num estado final?"
            />
          )}
        </div>
        <div className="card">
          <h3>Comparar com uma expressão</h3>
          <LangInput kind={cmpKind} text={cmpText} onKind={setCmpKind} onText={setCmpText} kinds={["expr", "desc", "glc"]} compact error={cmp && "error" in cmp ? cmp.error : null} />
          {cmp && "result" in cmp && cmp.result && (
            <div className={`feedback-box ${cmp.result.equal ? "feedback-success" : "feedback-warning"}`}>
              {cmp.result.equal ? (
                <div className="feedback-header">🟢 Mesma linguagem (todas as palavras até tamanho {dMaxLen}).</div>
              ) : (
                <>
                  <div className="feedback-header">🟡 As linguagens são diferentes.</div>
                  {cmp.result.onlyA.length > 0 && (
                    <>
                      <p>O autômato aceita, a expressão não:</p>
                      <WordTags words={cmp.result.onlyA} variant="missing" limit={12} />
                    </>
                  )}
                  {cmp.result.onlyB.length > 0 && (
                    <>
                      <p>A expressão gera, o autômato rejeita:</p>
                      <WordTags words={cmp.result.onlyB} variant="extra" limit={12} />
                    </>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {conversion && (
        <section className="panel">
          <div className="panel-title-row">
            <h2 className="panel-title">
              <ArrowRightLeft size={20} /> Conversão {kind.label} → AFD (construção de subconjuntos)
            </h2>
            <button className="btn btn-primary" onClick={() => loadFA(conversion.dfa)}>
              Abrir o AFD no construtor
            </button>
          </div>
          <ol className="recipe">
            {kind.hasLambda && <li>Calcule o fecho-λ de cada estado (ele mesmo + tudo que se alcança só com λ).</li>}
            <li>O estado inicial do AFD é {kind.hasLambda ? "o fecho-λ do inicial" : "o conjunto com o inicial"}: <b>{conversion.rows[0]?.name}</b>.</li>
            <li>Para cada conjunto e símbolo: junte os destinos (mover){kind.hasLambda ? " e aplique o fecho-λ" : ""}.</li>
            <li>É final todo conjunto que contém um estado final ({finals.join(", ") || "nenhum"}).</li>
          </ol>
          {kind.hasLambda && (
            <div className="table-scroll">
              <table className="trace-table compact">
                <thead>
                  <tr>
                    <th>Estado</th>
                    {conversion.closures.map((c) => (
                      <th key={c.state}>{c.state}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>fecho-λ</td>
                    {conversion.closures.map((c) => (
                      <td key={c.state}>{setName(c.closure)}</td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          )}
          <div className="table-scroll">
            <table className="trace-table">
              <thead>
                <tr>
                  <th>Estado do AFD</th>
                  {alphabet.map((c) => (
                    <th key={c}>lendo {c}</th>
                  ))}
                  <th>Final?</th>
                </tr>
              </thead>
              <tbody>
                {conversion.rows.map((r) => (
                  <tr key={r.name}>
                    <th>
                      {r.initial && <span className="mark">→</span>}
                      {r.name}
                    </th>
                    {alphabet.map((c) => (
                      <td key={c}>
                        {kind.hasLambda ? (
                          <>
                            <span className="muted">mover {setName(r.on[c].move)} → </span>
                            <b>{setName(r.on[c].closure)}</b>
                          </>
                        ) : (
                          <b>{setName(r.on[c].closure)}</b>
                        )}
                      </td>
                    ))}
                    <td>{r.final ? "sim" : "não"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <AutomatonGraph
            height={340}
            spec={{
              states: conversion.dfa.states,
              initial: conversion.dfa.initial,
              finals: conversion.dfa.finals,
              edges: mergeEdges(
                conversion.dfa.states.flatMap((q) => alphabet.map((c) => ({ from: q, to: targets(conversion.dfa, q, c)[0], label: c }))),
              ),
            }}
          />
        </section>
      )}

      {minimized && states.length > 0 && (
        <section className="panel">
          <div className="panel-title-row">
            <h2 className="panel-title">
              <Minimize2 size={20} /> Minimização do AFD
            </h2>
            {minimized.dfa.states.length < states.length && (
              <button className="btn btn-primary" onClick={() => loadFA(minimized.dfa)}>
                Abrir o AFD mínimo
              </button>
            )}
          </div>
          <p className="explain">
            Separa os estados em finais e não finais e vai dividindo os grupos até que estados do mesmo grupo vão sempre para grupos iguais.
            {minimized.removedUnreachable.length > 0 && ` Estados inalcançáveis removidos: ${minimized.removedUnreachable.join(", ")}.`}
          </p>
          <ol className="recipe">
            {minimized.rounds.map((r, i) => (
              <li key={i}>
                Rodada {i}: {r.map((b) => setName(b)).join("  ")}
              </li>
            ))}
          </ol>
          <p className="explain">
            {minimized.dfa.states.length < states.length
              ? `O AFD mínimo tem ${minimized.dfa.states.length} estados (o seu tem ${states.length}).`
              : "Seu AFD já é mínimo."}
          </p>
        </section>
      )}

      {edgeModal && (
        <Modal title={edgeModal.mode === "new" ? "Nova transição" : "Editar transição"} onClose={() => setEdgeModal(null)}>
          <p className="muted">
            Quais símbolos levam <b>{edgeModal.from}</b> para <b>{edgeModal.to}</b>?
          </p>
          {symbols.length === 0 ? (
            <p className="warn">Defina o alfabeto primeiro.</p>
          ) : (
            <div className="modal-buttons">
              {symbols.map((s) => (
                <button
                  key={s}
                  className={`btn chip ${modalSyms.includes(s) ? "btn-primary" : "btn-ghost"}`}
                  onClick={() => setModalSyms((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]))}
                >
                  {s}
                </button>
              ))}
            </div>
          )}
          <p className="muted small">Se o símbolo já levar a outro estado, o autômato passa a ser um AFN.</p>
          <div className="modal-actions">
            {edgeModal.mode === "edit" && (
              <button
                className="btn btn-ghost danger"
                onClick={() => {
                  deletePairs([{ from: edgeModal.from, to: edgeModal.to }]);
                  setEdgeModal(null);
                }}
              >
                Apagar seta
              </button>
            )}
            <button className="btn btn-ghost" onClick={() => setEdgeModal(null)}>
              Cancelar
            </button>
            <button className="btn btn-primary" onClick={saveEdge}>
              Salvar
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}

