// src/components/graphUtils.ts
import type { GraphEdge } from "./AutomatonGraph";

/** Junta transições com mesma origem e destino num único rótulo. */
export function mergeEdges(list: { from: string; to: string; label: string }[], sep = ", "): GraphEdge[] {
  const map = new Map<string, GraphEdge>();
  for (const e of list) {
    const k = `${e.from}->${e.to}`;
    const cur = map.get(k);
    if (cur) cur.label += sep + e.label;
    else map.set(k, { ...e });
  }
  return [...map.values()];
}
