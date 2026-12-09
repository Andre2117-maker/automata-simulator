// src/tabs/CompareTab.tsx — "qual alternativa está certa?"
// Compara uma linguagem de referência com várias alternativas (A, B, C…),
// cada uma escrita do jeito que for mais fácil: expressão, descrição, GLC, AF ou AP.
import { useEffect, useMemo } from "react";
import { CheckCircle2, ListChecks, Plus, X, XCircle } from "lucide-react";
import { LangInput } from "../components/LangInput";
import { WordTags } from "../components/WordTags";
import { useDebounced, usePersistentState } from "../hooks";
import { suggestedMaxLen, tryBuild, type SourceKind } from "../core/lang";
import { compareSets } from "../core/words";
import { COMPARE_PRESETS } from "../presets";

type Src = { kind: SourceKind; text: string };
const LETTERS = "ABCDEFGH";

export function CompareTab({ incoming, onConsumed }: { incoming?: { src: Src; nonce: number } | null; onConsumed?: () => void }) {
  const [ref, setRef] = usePersistentState<Src>("cmp-ref", COMPARE_PRESETS[0].ref);
  const [alts, setAlts] = usePersistentState<Src[]>("cmp-alts", COMPARE_PRESETS[0].alts);
  const [maxLenOverride, setMaxLenOverride] = usePersistentState<number | null>("cmp-maxlen", null);

  useEffect(() => {
    if (!incoming) return;
    setRef(incoming.src);
    onConsumed?.();
  }, [incoming, setRef, onConsumed]);

  const dRef = useDebounced(ref, 400);
  const dAlts = useDebounced(alts, 400);

  const refBuilt = useMemo(() => tryBuild(dRef.kind, dRef.text), [dRef]);
  const altBuilt = useMemo(() => dAlts.map((a) => (a.text.trim() ? tryBuild(a.kind, a.text) : null)), [dAlts]);

  const langs = [refBuilt, ...altBuilt].flatMap((b) => (b && b.ok ? [b.lang] : []));
  const maxLen = maxLenOverride ?? (langs.length ? suggestedMaxLen(langs) : 6);

  const refWords = useMemo(() => (refBuilt.ok ? refBuilt.lang.enumerate(maxLen) : null), [refBuilt, maxLen]);
  const results = useMemo(
    () =>
      altBuilt.map((b) => {
        if (!b || !refWords) return null;
        if (!b.ok) return { error: b.error };
        return { cmp: compareSets(refWords, b.lang.enumerate(maxLen)) };
      }),
    [altBuilt, refWords, maxLen],
  );

  const winners = results.flatMap((r, i) => (r && "cmp" in r && r.cmp?.equal ? [LETTERS[i]] : []));
  const setAlt = (i: number, patch: Partial<Src>) => setAlts((cur) => cur.map((a, k) => (k === i ? { ...a, ...patch } : a)));

  return (
    <>
      <section className="panel">
        <div className="panel-title-row">
          <h2 className="panel-title">
            <ListChecks size={20} /> Comparar linguagens / resolver múltipla escolha
          </h2>
          <select
            className="input-field preset-select"
            value=""
            onChange={(e) => {
              const p = COMPARE_PRESETS[Number(e.target.value)];
              if (!p) return;
              setRef(p.ref);
              setAlts(p.alts);
              setMaxLenOverride(null);
            }}
          >
            <option value="">Carregar questão das provas…</option>
            {COMPARE_PRESETS.map((p, i) => (
              <option key={p.title} value={i}>
                {p.title}
              </option>
            ))}
          </select>
        </div>
        <p className="explain">
          Escreva o que a questão dá (a <b>referência</b>) e cada alternativa. O laboratório gera todas as palavras até um tamanho e mostra qual
          alternativa coincide e, nas erradas, uma palavra que prova o erro.
        </p>
        <LangInput
          label="Referência"
          kind={ref.kind}
          text={ref.text}
          onKind={(k) => setRef({ ...ref, kind: k })}
          onText={(t) => setRef({ ...ref, text: t })}
          error={refBuilt.ok ? null : refBuilt.error}
        />
        {refWords && (
          <div className="ref-words">
            <span className="meta">Palavras da referência até tamanho {maxLen}:</span>
            <WordTags words={refWords} limit={30} variant="neutral" empty="nenhuma" />
          </div>
        )}
      </section>

      {winners.length > 0 && (
        <div className="feedback-box feedback-success summary">
          <CheckCircle2 /> {winners.length === 1 ? `A alternativa ${winners[0]} gera exatamente a referência` : `As alternativas ${winners.join(", ")} geram exatamente a referência`}{" "}
          (testado até tamanho {maxLen}).
        </div>
      )}

      <div className="alts">
        {alts.map((a, i) => {
          const r = results[i];
          const ok = r && "cmp" in r && r.cmp?.equal;
          return (
            <div key={i} className={`card alt-card ${r && "cmp" in r ? (ok ? "is-ok" : "is-bad") : ""}`}>
              <div className="alt-head">
                <span className="alt-letter">{LETTERS[i]}</span>
                {r && "cmp" in r && (ok ? <CheckCircle2 className="ok-icon" /> : <XCircle className="bad-icon" />)}
                <button className="icon-btn" title="Remover alternativa" onClick={() => setAlts((cur) => cur.filter((_, k) => k !== i))}>
                  <X size={16} />
                </button>
              </div>
              <LangInput kind={a.kind} text={a.text} compact onKind={(k) => setAlt(i, { kind: k })} onText={(t) => setAlt(i, { text: t })} error={r && "error" in r ? r.error : null} />
              {r && "cmp" in r && r.cmp && (
                <div className="alt-result">
                  {ok ? (
                    <p className="ok-text">Mesma linguagem da referência.</p>
                  ) : (
                    <>
                      {r.cmp.onlyA.length > 0 && (
                        <>
                          <p>Falta gerar (está na referência):</p>
                          <WordTags words={r.cmp.onlyA} variant="missing" limit={8} />
                        </>
                      )}
                      {r.cmp.onlyB.length > 0 && (
                        <>
                          <p>Gera a mais (não está na referência):</p>
                          <WordTags words={r.cmp.onlyB} variant="extra" limit={8} />
                        </>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
        {alts.length < LETTERS.length && (
          <button className="card add-alt" onClick={() => setAlts((cur) => [...cur, { kind: cur.at(-1)?.kind ?? "expr", text: "" }])}>
            <Plus /> Adicionar alternativa
          </button>
        )}
      </div>

      <div className="compare-footer">
        <label className="inline-num">
          Testar palavras até tamanho
          <input type="number" min={1} max={16} value={maxLen} onChange={(e) => setMaxLenOverride(Math.max(1, Math.min(16, Number(e.target.value))))} />
        </label>
        {maxLenOverride !== null && (
          <button className="btn btn-ghost" onClick={() => setMaxLenOverride(null)}>
            automático
          </button>
        )}
        <span className="meta">
          A igualdade é verificada palavra por palavra até esse tamanho. Não é uma prova formal, mas qualquer diferença pequena aparece aqui.
        </span>
      </div>
    </>
  );
}
