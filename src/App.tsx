// src/App.tsx — Laboratório de Autômatos
import { useState } from "react";
import { BookOpen, ListChecks, Network, Search, Zap } from "lucide-react";
import { usePersistentState } from "./hooks";
import { BuilderTab } from "./tabs/BuilderTab";
import { ExploreTab } from "./tabs/ExploreTab";
import { CompareTab } from "./tabs/CompareTab";
import { PumpingTab } from "./tabs/PumpingTab";
import { GuideTab } from "./tabs/GuideTab";
import type { SourceKind } from "./core/lang";
import "./App.css";

export type TabId = "builder" | "explore" | "compare" | "pumping" | "guide";

const TABS: { id: TabId; label: string; icon: React.ReactNode; hint: string }[] = [
  { id: "builder", label: "Construtor AFD/AFN", icon: <Network size={18} />, hint: "Desenhe, simule, converta e minimize" },
  { id: "explore", label: "Explorar", icon: <Search size={18} />, hint: "GLC, AP, expressões: palavras, derivação e pilha" },
  { id: "compare", label: "Comparar / Alternativas", icon: <ListChecks size={18} />, hint: "Descubra qual alternativa está certa" },
  { id: "pumping", label: "Bombeamento", icon: <Zap size={18} />, hint: "Teste todas as divisões xyz" },
  { id: "guide", label: "Guia", icon: <BookOpen size={18} />, hint: "Notação e qual aba usar" },
];

export default function App() {
  const [tab, setTab] = usePersistentState<TabId>("tab", "builder");
  const [incoming, setIncoming] = useState<{ src: { kind: SourceKind; text: string }; nonce: number } | null>(null);

  return (
    <div className="app-container">
      <header className="app-header">
        <h1>Laboratório de Autômatos</h1>
        <p>Linguagens Formais e Autômatos: monte, simule, converta, derive e confira suas respostas.</p>
      </header>

      <nav className="tabs" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            className={`tab ${tab === t.id ? "active" : ""}`}
            onClick={() => setTab(t.id)}
            title={t.hint}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </nav>

      <main>
        {tab === "builder" && (
          <BuilderTab
            onSendToExplore={(text) => {
              setIncoming({ src: { kind: "af", text }, nonce: Date.now() });
              setTab("compare");
            }}
          />
        )}
        {tab === "explore" && <ExploreTab />}
        {tab === "compare" && <CompareTab incoming={incoming} onConsumed={() => setIncoming(null)} />}
        {tab === "pumping" && <PumpingTab />}
        {tab === "guide" && <GuideTab go={setTab} />}
      </main>

      <footer className="app-footer">
        Tudo roda no navegador. Comparações verificam todas as palavras até o tamanho escolhido.
      </footer>
    </div>
  );
}
