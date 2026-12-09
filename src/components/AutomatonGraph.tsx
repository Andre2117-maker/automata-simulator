// src/components/AutomatonGraph.tsx
// Desenho de autômatos com React Flow. Serve tanto para o construtor
// (editável: puxar setas, clicar para editar, Delete para apagar) quanto
// para diagramas só de leitura (AFD convertido, autômato com pilha…).
import { memo, useCallback, useEffect, useMemo } from "react";
import ReactFlow, {
  Background,
  BaseEdge,
  ConnectionMode,
  Controls,
  EdgeLabelRenderer,
  Handle,
  MarkerType,
  Position,
  getBezierPath,
  useEdgesState,
  useNodesState,
  type Connection,
  type Edge,
  type EdgeProps,
  type Node,
  type NodeProps,
} from "reactflow";
import "reactflow/dist/style.css";

export interface GraphEdge {
  from: string;
  to: string;
  label: string;
}
export interface GraphSpec {
  states: string[];
  initial: string;
  finals: string[];
  edges: GraphEdge[];
}
export type Route = { sourceHandle: string; targetHandle: string };

type NodeData = { label: string; initial: boolean; final: boolean; active: boolean; editable: boolean };

const HANDLES: { pos: Position; id: string; type: "source" | "target"; style: React.CSSProperties }[] = [
  { pos: Position.Top, id: "top-source", type: "source", style: { left: "30%" } },
  { pos: Position.Top, id: "top-target", type: "target", style: { left: "70%" } },
  { pos: Position.Right, id: "right-source", type: "source", style: { top: "30%" } },
  { pos: Position.Right, id: "right-target", type: "target", style: { top: "70%" } },
  { pos: Position.Bottom, id: "bottom-source", type: "source", style: { left: "70%" } },
  { pos: Position.Bottom, id: "bottom-target", type: "target", style: { left: "30%" } },
  { pos: Position.Left, id: "left-source", type: "source", style: { top: "70%" } },
  { pos: Position.Left, id: "left-target", type: "target", style: { top: "30%" } },
];

const StateNode = memo(({ data, selected }: NodeProps<NodeData>) => (
  <div
    className={[
      "state-node",
      data.final ? "is-final" : "",
      data.initial ? "is-initial" : "",
      data.active ? "is-active" : "",
      selected ? "selected" : "",
      data.editable ? "" : "readonly",
    ].join(" ")}
  >
    {data.initial && <span className="initial-arrow" aria-label="estado inicial">→</span>}
    {HANDLES.map((h) => (
      <Handle
        key={h.id}
        type={h.type}
        position={h.pos}
        id={h.id}
        style={h.style}
        isConnectable={data.editable}
        className={h.type === "source" ? "handle-source" : "handle-target"}
      />
    ))}
    <span className="state-label">{data.label}</span>
  </div>
));

const labelBox = (x: number, y: number, label: React.ReactNode, active: boolean) => (
  <EdgeLabelRenderer>
    <div
      className={`edge-label nodrag nopan ${active ? "active" : ""}`}
      style={{ transform: `translate(-50%, -50%) translate(${x}px,${y}px)` }}
    >
      {label}
    </div>
  </EdgeLabelRenderer>
);

function SelfLoopEdge({ id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, markerEnd, label, style, data }: EdgeProps) {
  const off = 70;
  const shift = (x: number, y: number, p: Position, sign: number): [number, number] =>
    p === Position.Top ? [x - 30 * sign, y - off]
    : p === Position.Bottom ? [x + 30 * sign, y + off]
    : p === Position.Left ? [x - off, y + 30 * sign]
    : [x + off, y - 30 * sign];
  const [c1X, c1Y] = shift(sourceX, sourceY, sourcePosition, 1);
  const [c2X, c2Y] = shift(targetX, targetY, targetPosition, -1);
  const path = `M ${sourceX},${sourceY} C ${c1X},${c1Y} ${c2X},${c2Y} ${targetX},${targetY}`;
  const lx = 0.125 * sourceX + 0.375 * c1X + 0.375 * c2X + 0.125 * targetX;
  const ly = 0.125 * sourceY + 0.375 * c1Y + 0.375 * c2Y + 0.125 * targetY;
  return (
    <>
      <BaseEdge id={id} path={path} markerEnd={markerEnd} style={style} />
      {label && labelBox(lx, ly, label, !!data?.active)}
    </>
  );
}

function LabeledEdge({ id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, markerEnd, label, style, data }: EdgeProps) {
  const [path, lx, ly] = getBezierPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition });
  return (
    <>
      <BaseEdge id={id} path={path} markerEnd={markerEnd} style={style} interactionWidth={25} />
      {label && labelBox(lx, ly, label, !!data?.active)}
    </>
  );
}

const nodeTypes = { stateNode: StateNode };
const edgeTypes = { selfLoop: SelfLoopEdge, labeled: LabeledEdge };

function defaultPosition(i: number, total: number) {
  if (total <= 6) return { x: i * 220, y: i % 2 ? 170 : 60 };
  const perRow = Math.ceil(total / 2);
  const row = Math.floor(i / perRow);
  const col = i % perRow;
  return { x: (row ? perRow - 1 - col : col) * 200, y: row * 230 + (col % 2) * 40 };
}

interface Props {
  spec: GraphSpec;
  active?: string[];
  activeEdges?: string[]; // "de->para"
  editable?: boolean;
  routes?: Record<string, Route>;
  height?: number;
  onConnect?: (c: Connection) => void;
  onEdgeClick?: (from: string, to: string) => void;
  onEdgesDelete?: (pairs: { from: string; to: string }[]) => void;
  onEdgeUpdate?: (from: string, to: string, c: Connection) => void;
}

export function AutomatonGraph({
  spec,
  active = [],
  activeEdges = [],
  editable = false,
  routes = {},
  height = 420,
  onConnect,
  onEdgeClick,
  onEdgesDelete,
  onEdgeUpdate,
}: Props) {
  const specKey = JSON.stringify(spec);
  const routesKey = JSON.stringify(routes);
  const activeKey = active.join("|") + "#" + activeEdges.join("|");

  const builtNodes: Node<NodeData>[] = useMemo(
    () =>
      spec.states.map((s, i) => ({
        id: s,
        type: "stateNode",
        position: defaultPosition(i, spec.states.length),
        data: {
          label: s,
          initial: s === spec.initial,
          final: spec.finals.includes(s),
          active: active.includes(s),
          editable,
        },
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [specKey, activeKey, editable],
  );

  const builtEdges: Edge[] = useMemo(() => {
    const order = new Map(spec.states.map((s, i) => [s, i]));
    return spec.edges.map((e) => {
      const key = `${e.from}->${e.to}`;
      const self = e.from === e.to;
      const back = (order.get(e.from) ?? 0) > (order.get(e.to) ?? 0);
      const r = routes[key];
      const on = activeEdges.includes(key);
      const color = on ? "#facc15" : "#94a3b8";
      return {
        id: `e-${key}`,
        source: e.from,
        target: e.to,
        sourceHandle: r?.sourceHandle ?? (self ? "top-source" : back ? "bottom-source" : "right-source"),
        targetHandle: r?.targetHandle ?? (self ? "top-target" : back ? "bottom-target" : "left-target"),
        label: e.label,
        type: self ? "selfLoop" : "labeled",
        updatable: editable,
        deletable: editable,
        focusable: editable,
        data: { active: on },
        animated: on,
        style: { stroke: color, strokeWidth: on ? 3 : 2 },
        markerEnd: { type: MarkerType.ArrowClosed, color },
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [specKey, activeKey, editable, routesKey]);

  const [nodes, setNodes, onNodesChange] = useNodesState(builtNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(builtEdges);

  // mantém a posição que o usuário arrastou
  useEffect(() => {
    setNodes((cur) =>
      builtNodes.map((n) => {
        const old = cur.find((c) => c.id === n.id);
        return old ? { ...n, position: old.position } : n;
      }),
    );
  }, [builtNodes, setNodes]);
  useEffect(() => setEdges(builtEdges), [builtEdges, setEdges]);

  // remonta (e reenquadra) quando o conjunto de estados muda
  const statesKey = spec.states.join("|");

  const handleEdgeClick = useCallback(
    (ev: React.MouseEvent, e: Edge) => {
      ev.stopPropagation();
      onEdgeClick?.(e.source, e.target);
    },
    [onEdgeClick],
  );

  return (
    <div className="graph-container" style={{ height }}>
      {spec.states.length === 0 ? (
        <div className="graph-empty">Adicione estados para ver o diagrama.</div>
      ) : (
        <ReactFlow
          key={statesKey}
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onNodesChange={onNodesChange}
          onEdgesChange={editable ? onEdgesChange : undefined}
          onConnect={editable ? onConnect : undefined}
          onEdgeUpdate={editable && onEdgeUpdate ? (old, c) => onEdgeUpdate(old.source, old.target, c) : undefined}
          onEdgeClick={editable ? handleEdgeClick : undefined}
          onEdgesDelete={editable && onEdgesDelete ? (es) => onEdgesDelete(es.map((e) => ({ from: e.source, to: e.target }))) : undefined}
          nodesConnectable={editable}
          edgesUpdatable={editable}
          deleteKeyCode={editable ? ["Backspace", "Delete"] : null}
          connectionMode={ConnectionMode.Loose}
          panOnScroll={false}
          zoomOnScroll={false}
          zoomOnPinch
          fitView
          fitViewOptions={{ padding: 0.35, maxZoom: 1.15 }}
          proOptions={{ hideAttribution: true }}
        >
          <Background color="#1e293b" gap={20} />
          <Controls showInteractive={false} />
        </ReactFlow>
      )}
    </div>
  );
}
