// src/components/WordTags.tsx
import { canonicalSort, show } from "../core/words";

interface Props {
  words: Iterable<string>;
  limit?: number;
  variant?: "success" | "missing" | "extra" | "neutral";
  empty?: string;
}

export function WordTags({ words, limit = 60, variant = "success", empty = "Nenhuma palavra." }: Props) {
  const list = canonicalSort(words);
  if (!list.length) return <span className="empty-text">{empty}</span>;
  return (
    <div className="word-tags">
      {list.slice(0, limit).map((w) => (
        <span key={w} className={`tag tag-${variant}`}>
          {show(w)}
        </span>
      ))}
      {list.length > limit && <span className="tag tag-more">+{list.length - limit}</span>}
    </div>
  );
}
