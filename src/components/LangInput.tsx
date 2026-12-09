// src/components/LangInput.tsx — escolher o tipo e escrever uma linguagem.
import { useRef } from "react";
import { KIND_LABEL, KIND_PLACEHOLDER, type SourceKind } from "../core/lang";

const SYMBOLS: Record<SourceKind, string[]> = {
  expr: ["λ", "∪", "∩", "−", "*", "⁺", "Σ", "∅"],
  desc: ["λ", "ⁿ", "ᵐ", "ᵏ", "ⁱ", "ʲ", "≤", "≥", "≠", "∈", "^R"],
  glc: ["→", "|", "λ"],
  af: ["λ"],
  ap: ["λ"],
};

const HELP: Record<SourceKind, string> = {
  expr: "Use {a,b} para conjuntos, ∪ união, ∩ interseção, − diferença, * e ⁺ fecho, ^3 potência, Σ = alfabeto. Ex.: {a,b}*{aa}{a,b}*",
  desc: "Padrão | condições. Ex.: {aⁿbᵐaⁿ | n ≥ 0, m ≥ 1}, {0^{2n}1^{3n} | n ≥ 0}, {wcw^R | w ∈ {a,b}*}",
  glc: "Uma regra por linha. Variáveis = MAIÚSCULAS (S, A, T…). Dígitos e minúsculas são terminais. λ = vazio.",
  af: "Linhas \"origem símbolo destino\" (q0 a q1, q0 a,b q1, q0 λ q2, q0 a q1,q2) + inicial: e finais:",
  ap: "Colunas da tabela: estado, lê, desempilha, empilha, próximo (q0, a, λ, X, q0) — ou a notação da figura: q0 a,X;XX q0",
};

interface Props {
  kind: SourceKind;
  text: string;
  onKind: (k: SourceKind) => void;
  onText: (t: string) => void;
  error?: string | null;
  label?: string;
  kinds?: SourceKind[];
  compact?: boolean;
}

export function LangInput({ kind, text, onKind, onText, error, label, kinds, compact }: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const multiline = kind === "glc" || kind === "af" || kind === "ap";
  const insert = (s: string) => {
    const el = ref.current;
    if (!el) return onText(text + s);
    const start = el.selectionStart ?? text.length;
    const end = el.selectionEnd ?? text.length;
    const next = text.slice(0, start) + s + text.slice(end);
    onText(next);
    requestAnimationFrame(() => {
      el.focus();
      el.selectionStart = el.selectionEnd = start + s.length;
    });
  };
  return (
    <div className="lang-input">
      <div className="lang-input-head">
        {label && <span className="lang-label">{label}</span>}
        <select className="input-field select-kind" value={kind} onChange={(e) => onKind(e.target.value as SourceKind)}>
          {(kinds ?? (Object.keys(KIND_LABEL) as SourceKind[])).map((k) => (
            <option key={k} value={k}>
              {KIND_LABEL[k]}
            </option>
          ))}
        </select>
        <div className="symbol-bar">
          {SYMBOLS[kind].map((s) => (
            <button key={s} type="button" className="sym-btn" onClick={() => insert(s)} title={`Inserir ${s}`}>
              {s}
            </button>
          ))}
        </div>
      </div>
      <textarea
        ref={ref}
        className={`code-input ${error ? "has-error" : ""}`}
        value={text}
        spellCheck={false}
        rows={multiline ? (compact ? 4 : 7) : 2}
        placeholder={KIND_PLACEHOLDER[kind]}
        onChange={(e) => onText(e.target.value)}
      />
      {error ? <div className="input-error">{error}</div> : !compact && <div className="input-help">{HELP[kind]}</div>}
    </div>
  );
}
