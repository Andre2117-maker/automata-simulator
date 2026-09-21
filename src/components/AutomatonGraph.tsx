// src/components/AutomatonGraph.tsx
import { useEffect, useCallback } from "react";
import ReactFlow, {
  Background,
  Controls,
  useNodesState,
  useEdgesState,
  ConnectionMode,
  type Node,
  type Edge,
  type Connection,
  type NodeTypes,
  type EdgeTypes,
} from "reactflow";
import "reactflow/dist/style.css";

interface GraphProps {
  initialNodes: Node[];
  initialEdges: Edge[];
  onConnectEdge: (connection: Connection) => void;
  onEdgeUpdate?: (oldEdge: Edge, newConnection: Connection) => void;
  onEdgeClick?: (event: React.MouseEvent, edge: Edge) => void;
  onEdgesDelete?: (edges: Edge[]) => void; // NOVO: Evento de deletar
  nodeTypes?: NodeTypes;
  edgeTypes?: EdgeTypes;
}

export function AutomatonGraph({
  initialNodes,
  initialEdges,
  onConnectEdge,
  onEdgeUpdate,
  onEdgeClick,
  onEdgesDelete,
  nodeTypes,
  edgeTypes,
}: GraphProps) {
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  // Lembra a posição arrastada pelo usuário
  useEffect(() => {
    setNodes((currentNodes) =>
      initialNodes.map((newInitialNode) => {
        const existingNode = currentNodes.find(
          (n) => n.id === newInitialNode.id,
        );
        if (existingNode) {
          return { ...newInitialNode, position: existingNode.position };
        }
        return newInitialNode;
      }),
    );
  }, [initialNodes, setNodes]);

  useEffect(() => {
    setEdges(initialEdges);
  }, [initialEdges, setEdges]);

  const onConnect = useCallback(
    (params: Connection) => {
      onConnectEdge(params);
    },
    [onConnectEdge],
  );

  const onEdgeUpdateHandler = useCallback(
    (oldEdge: Edge, newConnection: Connection) => {
      if (onEdgeUpdate) onEdgeUpdate(oldEdge, newConnection);
    },
    [onEdgeUpdate],
  );

  return (
    <div className="graph-container" style={{ touchAction: "none" }}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onEdgeUpdate={onEdgeUpdateHandler}
        onEdgeClick={onEdgeClick}
        onEdgesDelete={onEdgesDelete} // Conectando o evento do teclado!
        connectionMode={ConnectionMode.Loose}
        panOnDrag={true}
        panOnScroll={false}
        zoomOnPinch={true}
        fitView
      >
        <Background />
        <Controls />
      </ReactFlow>
    </div>
  );
}
