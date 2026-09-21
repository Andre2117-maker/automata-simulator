// src/App.tsx
import { useState, useMemo } from "react";
import type { DFA } from "./core/engine";
import { analyzeExpression, simulateDFA } from "./core/engine";
import { AutomatonGraph } from "./components/AutomatonGraph";
import { CheckCircle2, AlertTriangle, Info, Settings } from "lucide-react";
import {
  Handle,
  Position,
  MarkerType,
  BaseEdge,
  EdgeLabelRenderer,
  type Node,
  type Edge,
  type Connection,
} from "reactflow";
import "./App.css";

// ==========================================
// 1. NÓ CUSTOMIZADO COM 8 PONTOS
// ==========================================
const StateNode = ({ data, selected }: any) => {
  return (
    <div
      style={data.style}
      className={`state-node ${selected ? "selected" : ""}`}
    >
      <Handle
        type="source"
        position={Position.Top}
        id="top-source"
        style={{ left: "30%" }}
        className="handle-source"
        title="Saída"
      />
      <Handle
        type="target"
        position={Position.Top}
        id="top-target"
        style={{ left: "70%" }}
        className="handle-target"
        title="Entrada"
      />

      <Handle
        type="source"
        position={Position.Right}
        id="right-source"
        style={{ top: "30%" }}
        className="handle-source"
        title="Saída"
      />
      <Handle
        type="target"
        position={Position.Right}
        id="right-target"
        style={{ top: "70%" }}
        className="handle-target"
        title="Entrada"
      />

      <Handle
        type="source"
        position={Position.Bottom}
        id="bottom-source"
        style={{ left: "70%" }}
        className="handle-source"
        title="Saída"
      />
      <Handle
        type="target"
        position={Position.Bottom}
        id="bottom-target"
        style={{ left: "30%" }}
        className="handle-target"
        title="Entrada"
      />

      <Handle
        type="source"
        position={Position.Left}
        id="left-source"
        style={{ top: "70%" }}
        className="handle-source"
        title="Saída"
      />
      <Handle
        type="target"
        position={Position.Left}
        id="left-target"
        style={{ top: "30%" }}
        className="handle-target"
        title="Entrada"
      />

      {data.label}
    </div>
  );
};

// ==========================================
// 2. LINHA CUSTOMIZADA
// ==========================================
const SelfLoopEdge = ({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  markerEnd,
  label,
  style,
}: any) => {
  let c1X = sourceX;
  let c1Y = sourceY;
  let c2X = targetX;
  let c2Y = targetY;
  const offset = 70;

  if (sourcePosition === Position.Top) {
    c1Y -= offset;
    c1X -= 30;
  } else if (sourcePosition === Position.Bottom) {
    c1Y += offset;
    c1X += 30;
  } else if (sourcePosition === Position.Left) {
    c1X -= offset;
    c1Y += 30;
  } else if (sourcePosition === Position.Right) {
    c1X += offset;
    c1Y -= 30;
  }

  if (targetPosition === Position.Top) {
    c2Y -= offset;
    c2X += 30;
  } else if (targetPosition === Position.Bottom) {
    c2Y += offset;
    c2X -= 30;
  } else if (targetPosition === Position.Left) {
    c2X -= offset;
    c2Y -= 30;
  } else if (targetPosition === Position.Right) {
    c2X += offset;
    c2Y += 30;
  }

  const edgePath = `M ${sourceX},${sourceY} C ${c1X},${c1Y} ${c2X},${c2Y} ${targetX},${targetY}`;
  const labelX = 0.125 * sourceX + 0.375 * c1X + 0.375 * c2X + 0.125 * targetX;
  const labelY = 0.125 * sourceY + 0.375 * c1Y + 0.375 * c2Y + 0.125 * targetY;

  return (
    <>
      <BaseEdge id={id} path={edgePath} markerEnd={markerEnd} style={style} />
      {label && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: "absolute",
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              background: "#1e293b",
              padding: "2px 8px",
              borderRadius: "4px",
              color: "#f1f5f9",
              fontSize: 12,
              fontWeight: "bold",
              border: "1px solid #334155",
              pointerEvents: "all",
            }}
            className="nodrag nopan"
          >
            {label}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
};

const nodeTypes = { stateNode: StateNode };
const edgeTypes = { selfLoop: SelfLoopEdge };

export default function App() {
  // Caixas começando vazias para o usuário montar do zero
  const [statesStr, setStatesStr] = useState("");
  const [alphabetStr, setAlphabetStr] = useState("");
  const [initialState, setInitialState] = useState("");
  const [finalsStr, setFinalsStr] = useState("");

  const [transitions, setTransitions] = useState<
    Record<string, Record<string, string>>
  >({});
  const [edgeRoutes, setEdgeRoutes] = useState<
    Record<string, { sourceHandle: string; targetHandle: string }>
  >({});
  const [input, setInput] = useState("");
  const [testWord, setTestWord] = useState("");
  const [pendingConnection, setPendingConnection] = useState<Connection | null>(
    null,
  );

  const states = statesStr
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const alphabet = alphabetStr
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const finals = finalsStr
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const dfa: DFA = useMemo(
    () => ({ states, alphabet, initial: initialState, finals, transitions }),
    [states, alphabet, initialState, finals, transitions],
  );

  const initialNodes: Node[] = useMemo(() => {
    return states.map((state, i) => {
      const isInitial = state === initialState;
      const isFinal = finals.includes(state);
      let nodeStyle: React.CSSProperties = {};

      if (isInitial) {
        nodeStyle.borderLeft = "6px solid var(--primary-blue)";
        nodeStyle.boxShadow = "-5px 0 15px rgba(59, 130, 246, 0.2)";
      }
      if (isFinal) {
        nodeStyle.border = "4px double var(--success-border)";
        nodeStyle.boxShadow = "0 0 15px rgba(16, 185, 129, 0.3)";
        if (isInitial) nodeStyle.borderLeft = "6px solid var(--primary-blue)";
      }

      return {
        id: state,
        type: "stateNode",
        position: { x: i * 250, y: 150 },
        data: {
          label: `${state} ${isInitial ? "(Inic)" : ""}`,
          style: nodeStyle,
        },
      };
    });
  }, [states, initialState, finals]);

  const transKey = JSON.stringify(transitions);

  const initialEdges: Edge[] = useMemo(() => {
    const edgeMap: Record<string, string[]> = {};

    Object.entries(transitions).forEach(([from, trans]) => {
      Object.entries(trans).forEach(([symbol, to]) => {
        if (!to) return;
        const key = `${from}->${to}`;
        if (!edgeMap[key]) edgeMap[key] = [];
        edgeMap[key].push(symbol);
      });
    });

    const newEdges: Edge[] = [];

    Object.entries(edgeMap).forEach(([key, symbols]) => {
      const [from, to] = key.split("->");

      const isSelfLoop = from === to;
      const isBackwards = states.indexOf(from) > states.indexOf(to);
      const route = edgeRoutes[key];

      const sHandle = route
        ? route.sourceHandle
        : isSelfLoop
          ? "top-source"
          : isBackwards
            ? "bottom-source"
            : "right-source";
      const tHandle = route
        ? route.targetHandle
        : isSelfLoop
          ? "top-target"
          : isBackwards
            ? "bottom-target"
            : "left-target";

      newEdges.push({
        id: `e-${from}-${to}`,
        source: from,
        target: to,
        sourceHandle: sHandle,
        targetHandle: tHandle,
        label: symbols.join(", "),
        type: isSelfLoop ? "selfLoop" : "bezier",
        updatable: true,
        focusable: true,
        interactionWidth: 25,
        animated: true,
        style: { stroke: "#94a3b8", strokeWidth: 2 },
        labelStyle: { fill: "#f1f5f9", fontWeight: "bold" },
        labelBgStyle: { fill: "#1e293b", fillOpacity: 0.9, rx: 4 },
        markerEnd: { type: MarkerType.ArrowClosed, color: "#94a3b8" },
      });
    });

    return newEdges;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transKey, edgeRoutes, states]);

  const analysis = useMemo(() => analyzeExpression(input, dfa), [input, dfa]);
  const isPerfectMatch =
    input.trim() !== "" &&
    !analysis.error &&
    analysis.missing.length === 0 &&
    analysis.extra.length === 0;

  const testResult = useMemo(() => {
    if (!testWord) return null;
    return simulateDFA(dfa, testWord);
  }, [testWord, dfa]);

  const handleTransitionChange = (
    fromState: string,
    symbol: string,
    toState: string,
  ) => {
    setTransitions((prev) => ({
      ...prev,
      [fromState]: { ...(prev[fromState] || {}), [symbol]: toState },
    }));
  };

  const handleEdgeConnect = (connection: Connection) => {
    if (connection.source && connection.target)
      setPendingConnection(connection);
  };

  const handleEdgeUpdate = (oldEdge: Edge, newConnection: Connection) => {
    if (!newConnection.source || !newConnection.target) return;
    const symbols = (oldEdge.label as string).split(",").map((s) => s.trim());

    setTransitions((prev) => {
      const next = JSON.parse(JSON.stringify(prev));
      symbols.forEach((sym) => {
        if (
          next[oldEdge.source!] &&
          next[oldEdge.source!][sym] === oldEdge.target
        ) {
          delete next[oldEdge.source!][sym];
        }
      });
      if (!next[newConnection.source!]) next[newConnection.source!] = {};
      symbols.forEach((sym) => {
        next[newConnection.source!][sym] = newConnection.target!;
      });
      return next;
    });

    setEdgeRoutes((prev) => {
      const next = { ...prev };
      delete next[`${oldEdge.source}->${oldEdge.target}`];
      next[`${newConnection.source}->${newConnection.target}`] = {
        sourceHandle: newConnection.sourceHandle || "right-source",
        targetHandle: newConnection.targetHandle || "left-target",
      };
      return next;
    });
  };

  const handleEdgeClick = (event: React.MouseEvent, edge: Edge) => {
    event.stopPropagation();

    const currentSymbols = edge.label as string;
    const newSymbolsStr = window.prompt(
      `Editar transição de ${edge.source} ➔ ${edge.target}.\nQuais letras ativam essa rota? (separadas por vírgula)\nDeixe em branco para DELETAR a linha.\n\nAlfabeto disponível: ${alphabet.join(", ")}`,
      currentSymbols,
    );

    if (newSymbolsStr !== null) {
      const newSymbols = newSymbolsStr
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      // Se apagar tudo no prompt, deleta a linha
      if (newSymbols.length === 0) {
        setTransitions((prev) => {
          const next = JSON.parse(JSON.stringify(prev));
          const oldSymbols = currentSymbols.split(",").map((s) => s.trim());
          oldSymbols.forEach((sym) => {
            if (next[edge.source!] && next[edge.source!][sym] === edge.target) {
              delete next[edge.source!][sym];
            }
          });
          return next;
        });
        return;
      }

      const invalid = newSymbols.filter((s) => !alphabet.includes(s));
      if (invalid.length > 0) {
        alert(
          `❌ As letras '${invalid.join(", ")}' não existem no seu alfabeto atual!`,
        );
        return;
      }

      setTransitions((prev) => {
        const next = JSON.parse(JSON.stringify(prev));
        const oldSymbols = currentSymbols.split(",").map((s) => s.trim());

        oldSymbols.forEach((sym) => {
          if (next[edge.source!] && next[edge.source!][sym] === edge.target) {
            delete next[edge.source!][sym];
          }
        });

        if (!next[edge.source!]) next[edge.source!] = {};
        newSymbols.forEach((sym) => {
          next[edge.source!][sym] = edge.target!;
        });

        return next;
      });
    }
  };

  // Função disparada ao selecionar a linha e apertar Backspace ou Delete
  const handleEdgesDelete = (edgesToRemove: Edge[]) => {
    setTransitions((prev) => {
      const next = JSON.parse(JSON.stringify(prev));

      edgesToRemove.forEach((edge) => {
        const symbols = (edge.label as string).split(",").map((s) => s.trim());
        symbols.forEach((sym) => {
          if (next[edge.source!] && next[edge.source!][sym] === edge.target) {
            delete next[edge.source!][sym];
          }
        });
      });

      return next;
    });
  };

  return (
    <div className="app-container">
      <header className="app-header">
        <h1>Laboratório de Autômatos</h1>
        <p>Crie seu próprio AFD e teste expressões regulares contra ele.</p>
      </header>

      <section className="panel">
        <h2 className="panel-title">
          <Settings size={20} /> Construtor do AFD
        </h2>

        <div className="grid-4">
          <div className="input-group">
            <label>Estados (separados por vírgula)</label>
            <input
              type="text"
              value={statesStr}
              onChange={(e) => setStatesStr(e.target.value)}
              className="input-field"
              placeholder="Ex: q0, q1"
            />
          </div>
          <div className="input-group">
            <label>Alfabeto (separados por vírgula)</label>
            <input
              type="text"
              value={alphabetStr}
              onChange={(e) => setAlphabetStr(e.target.value)}
              className="input-field"
              placeholder="Ex: a, b"
            />
          </div>
          <div className="input-group">
            <label>Estado Inicial</label>
            <select
              value={initialState}
              onChange={(e) => setInitialState(e.target.value)}
              className="input-field"
            >
              <option value="" disabled>
                Selecione...
              </option>
              {states.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="input-group">
            <label>Estados Finais (separados por vírgula)</label>
            <input
              type="text"
              value={finalsStr}
              onChange={(e) => setFinalsStr(e.target.value)}
              className="input-field"
              placeholder="Ex: q1"
            />
          </div>
        </div>

        <div className="input-group">
          <label>Tabela de Transições</label>
          <div className="transitions-wrapper">
            {states.length === 0 && (
              <span className="empty-text">
                Adicione estados acima para ver a tabela.
              </span>
            )}
            {states.map((state) => (
              <div key={state} className="transition-card">
                <strong>De: {state}</strong>
                <hr
                  style={{
                    borderColor: "var(--border-light)",
                    margin: "0.5rem 0",
                  }}
                />
                {alphabet.length === 0 && (
                  <span className="empty-text" style={{ fontSize: "0.85rem" }}>
                    Defina o alfabeto.
                  </span>
                )}
                {alphabet.map((sym) => (
                  <div key={sym} className="transition-row">
                    Lendo <b>{sym}</b> →
                    <input
                      type="text"
                      value={transitions[state]?.[sym] || ""}
                      onChange={(e) =>
                        handleTransitionChange(state, sym, e.target.value)
                      }
                      className="transition-input"
                    />
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      <div style={{ position: "relative" }}>
        <div className="graph-legend">
          <div className="legend-item">
            <div className="legend-source"></div> Puxar linha (Saída)
          </div>
          <div className="legend-item">
            <div className="legend-target"></div> Conectar linha (Entrada)
          </div>
        </div>

        <AutomatonGraph
          initialNodes={initialNodes}
          initialEdges={initialEdges}
          onConnectEdge={handleEdgeConnect}
          onEdgeUpdate={handleEdgeUpdate}
          onEdgeClick={handleEdgeClick}
          onEdgesDelete={handleEdgesDelete}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
        />
      </div>

      <section
        className="panel"
        style={{
          background: "transparent",
          padding: 0,
          border: "none",
          boxShadow: "none",
        }}
      >
        <div className="input-group">
          <label style={{ fontSize: "1.2rem" }}>
            Escreva a Expressão Regular para testar:
          </label>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ex: {a,b}*{a}"
            className="regex-input"
          />
        </div>

        {input && (
          <div
            className={`feedback-box ${isPerfectMatch ? "feedback-success" : analysis.error ? "feedback-error" : "feedback-warning"}`}
          >
            {analysis.error ? (
              <span className="feedback-header">
                Expressão incompleta ou erro de sintaxe.
              </span>
            ) : isPerfectMatch ? (
              <div className="feedback-header">
                <CheckCircle2 /> 🟢 Linguagem perfeitamente alinhada!
              </div>
            ) : (
              <div>
                <div className="feedback-header">
                  <AlertTriangle /> 🟡 A expressão difere do seu AFD.
                </div>
                {analysis.extra.length > 0 && (
                  <p>
                    Sua expressão aceita <b>{analysis.extra[0] || "ε"}</b>, mas
                    o AFD <b>rejeita</b>.
                  </p>
                )}
                {analysis.missing.length > 0 && (
                  <p>
                    Seu AFD aceita <b>{analysis.missing[0] || "ε"}</b>, mas sua
                    expressão <b>rejeita</b>.
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      <div className="side-by-side">
        <div className="card">
          <h3>Palavras do AFD</h3>
          {!initialState ? (
            <span className="empty-text">
              ⚠️ Selecione o Estado Inicial no painel acima para iniciar os
              testes!
            </span>
          ) : !analysis.dfaAccepted || analysis.dfaAccepted.length === 0 ? (
            <span className="empty-text">
              ⚠️ O AFD atual não aceita nenhuma palavra. Verifique se as setas
              chegam no estado final!
            </span>
          ) : (
            <div className="word-tags">
              {analysis.dfaAccepted.slice(0, 20).map((w) => (
                <span
                  key={w}
                  className={`tag ${input && analysis.missing?.includes(w) ? "tag-missing" : "tag-success"}`}
                >
                  {w === "" ? "ε" : w}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <h3>Palavras do AFD</h3>
          {!initialState ? (
            <span className="empty-text">
              ⚠️ Selecione o Estado Inicial no painel acima para iniciar os
              testes!
            </span>
          ) : !input || analysis.error ? (
            <span className="empty-text">
              Aguardando expressão válida para gerar a comparação...
            </span>
          ) : analysis.dfaAccepted.length === 0 ? (
            <span className="empty-text">
              ⚠️ O AFD atual não aceita nenhuma palavra. Verifique se as setas
              chegam no estado final!
            </span>
          ) : (
            <div className="word-tags">
              {analysis.dfaAccepted.slice(0, 20).map((w) => (
                <span
                  key={w}
                  className={`tag ${analysis.missing.includes(w) ? "tag-missing" : "tag-success"}`}
                >
                  {w === "" ? "ε" : w}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <section className="panel" style={{ marginBottom: 0 }}>
        <h2 className="panel-title">
          <Info /> Testar Palavra no AFD
        </h2>
        <div
          style={{
            display: "flex",
            gap: "1rem",
            alignItems: "center",
            marginTop: "1rem",
          }}
        >
          <input
            type="text"
            value={testWord}
            onChange={(e) => setTestWord(e.target.value)}
            placeholder="Ex: abba"
            className="word-input"
          />
          {testResult && (
            <div
              className={`feedback-box ${testResult.accepted ? "feedback-success" : "feedback-error"}`}
              style={{
                margin: 0,
                padding: "0.5rem 1rem",
                display: "flex",
                alignItems: "center",
              }}
            >
              <strong>
                {testResult.accepted ? "✅ ACEITA" : "❌ REJEITADA"}
              </strong>
              <small
                style={{ marginLeft: "1rem", color: "inherit", opacity: 0.8 }}
              >
                Caminho: {testResult.path.join(" → ")}
              </small>
            </div>
          )}
        </div>
      </section>

      {pendingConnection && (
        <div className="modal-overlay">
          <div className="modal-content">
            <h3>Nova Transição</h3>
            <p style={{ color: "var(--text-muted)" }}>
              Qual letra o estado <b>{pendingConnection.source}</b> precisa ler
              para ir para <b>{pendingConnection.target}</b>?
            </p>

            <div className="modal-buttons">
              {alphabet.map((sym) => (
                <button
                  key={sym}
                  className="btn btn-primary"
                  onClick={() => {
                    handleTransitionChange(
                      pendingConnection.source!,
                      sym,
                      pendingConnection.target!,
                    );

                    setEdgeRoutes((prev) => ({
                      ...prev,
                      [`${pendingConnection.source}->${pendingConnection.target}`]:
                        {
                          sourceHandle:
                            pendingConnection.sourceHandle || "right-source",
                          targetHandle:
                            pendingConnection.targetHandle || "left-target",
                        },
                    }));

                    setPendingConnection(null);
                  }}
                >
                  {sym}
                </button>
              ))}
            </div>

            <button
              className="btn btn-secondary"
              onClick={() => setPendingConnection(null)}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
