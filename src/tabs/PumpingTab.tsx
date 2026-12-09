// src/tabs/PumpingTab.tsx — jogo do lema do bombeamento (linguagens regulares).
import { useMemo } from "react";
import { Zap } from "lucide-react";
import { LangInput } from "../components/LangInput";
import { useDebounced, usePersistentState } from "../hooks";
import { pumpingAnalysis, tryBuild, type SourceKind } from "../core/lang";
import { show } from "../core/words";
import { PUMP_PRESETS } from "../presets";

export function PumpingTab() {
  const [kind, setKind] = usePersistentState<SourceKind>("pump-kind", PUMP_PRESETS[0].kind);
  const [text, setText] = usePersistentState("pump-text", PUMP_PRESETS[0].text);
  const [p, setP] = usePersistentState("pump-p", PUMP_PRESETS[0].p);
  const [w, setW] = usePersistentState("pump-w", PUMP_PRESETS[0].w);

  const dText = useDebounced(text, 300);
  const dW = useDebounced(w, 250);
  const built = useMemo(() => tryBuild(kind, dText), [kind, dText]);
  const tooLong = [...dW].length > 24 || p > 8;
  const result = useMemo(
    () => (built.ok && !tooLong ? pumpingAnalysis(built.lang, dW, p) : null),
    [built, dW, p, tooLong],
  );

  return (
    <>
      <section className="panel">
        <div className="panel-title-row">
          <h2 className="panel-title">
            <Zap size={20} /> Lema do bombeamento
          </h2>
          <select
            className="input-field preset-select"
            value=""
            onChange={(e) => {
              const pr = PUMP_PRESETS[Number(e.target.value)];
              if (!pr) return;
              setKind(pr.kind);
              setText(pr.text);
              setP(pr.p);
              setW(pr.w);
            }}
          >
            <option value="">Carregar exemplo…</option>
            {PUMP_PRESETS.map((pr, i) => (
              <option key={pr.title} value={i}>
                {pr.title}
              </option>
            ))}
          </select>
        </div>
        <div className="game">
          <div>
            <b>1. O adversário escolhe p.</b> Você não escolhe: teste vários valores pequenos.
          </div>
          <div>
            <b>2. Você escolhe w</b> na linguagem, com |w| ≥ p.
          </div>
          <div>
            <b>3. O adversário escolhe a divisão</b> w = xyz com |xy| ≤ p e |y| ≥ 1. Você precisa vencer <b>todas</b>.
          </div>
          <div>
            <b>4. Você escolhe i</b> tal que xyⁱz saia da linguagem.
          </div>
        </div>
        <LangInput kind={kind} text={text} onKind={setKind} onText={setText} kinds={["desc", "expr", "glc", "af", "ap"]} error={built.ok ? null : built.error} />
        <div className="grid-2">
          <div className="input-group">
            <label>Comprimento de bombeamento p</label>
            <input className="input-field" type="number" min={1} max={8} value={p} onChange={(e) => setP(Math.max(1, Math.min(8, Number(e.target.value))))} />
          </div>
          <div className="input-group">
            <label>Palavra w (escreva por extenso, ex.: p = 4 → 0000 1 0000)</label>
            <input className="input-field mono" value={w} onChange={(e) => setW(e.target.value.replace(/\s/g, ""))} />
          </div>
        </div>
        {tooLong && <p className="warn">Use p ≤ 8 e |w| ≤ 24 para a tabela continuar legível.</p>}
      </section>

      {result && (
        <section className="panel">
          <div className="checks">
            <span className={result.wInL ? "ok-text" : "bad-text"}>{result.wInL ? "✓" : "✗"} w ∈ L</span>
            <span className={result.longEnough ? "ok-text" : "bad-text"}>
              {result.longEnough ? "✓" : "✗"} |w| = {[...dW].length} ≥ p = {p}
            </span>
          </div>
          {!result.wInL ? (
            <p className="feedback-box feedback-error">A palavra escolhida não está na linguagem. No lema, w precisa pertencer a L.</p>
          ) : !result.longEnough ? (
            <p className="feedback-box feedback-error">w precisa ter pelo menos p símbolos.</p>
          ) : (
            <>
              <div className={`feedback-box ${result.allBroken ? "feedback-success" : "feedback-warning"}`}>
                {result.allBroken ? (
                  <>
                    <div className="feedback-header">Todas as {result.rows.length} divisões quebram — contradição!</div>
                    Com esse w, nenhuma divisão xyz com |xy| ≤ p sobrevive ao bombeamento. Esse é o argumento para mostrar que L não é regular
                    (na prova, escreva isso para um p genérico).
                  </>
                ) : (
                  <>
                    <div className="feedback-header">Pelo menos uma divisão resiste.</div>
                    Esse w não serve para a prova: o adversário escolhe a divisão marcada em amarelo e bombeia sem sair da linguagem. Tente
                    outro w (ou a linguagem é regular).
                  </>
                )}
              </div>
              <div className="table-scroll">
                <table className="trace-table compact">
                  <thead>
                    <tr>
                      <th>x</th>
                      <th>y</th>
                      <th>z</th>
                      <th>i que quebra</th>
                      <th>xyⁱz</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.rows.map((r, k) => (
                      <tr key={k} className={r.breakingI === null ? "survives" : ""}>
                        <td className="mono">{show(r.x)}</td>
                        <td className="mono y-cell">{r.y}</td>
                        <td className="mono">{show(r.z)}</td>
                        <td>{r.breakingI === null ? "nenhum (i = 0…4)" : `i = ${r.breakingI}`}</td>
                        <td className="mono">{r.pumped === null ? "—" : `${show(r.pumped)} ∉ L`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      )}
    </>
  );
}
