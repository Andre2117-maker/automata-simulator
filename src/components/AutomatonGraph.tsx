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
  nodeTypes?: NodeTypes;
  edgeTypes?: EdgeTypes;
}

export function AutomatonGraph({
  initialNodes,
  initialEdges,
  onConnectEdge,
  onEdgeUpdate,
  onEdgeClick,
  nodeTypes,
  edgeTypes,
}: GraphProps) {
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  // A MÁGICA ACONTECE AQUI: Lembra a posição arrastada pelo usuário!
  useEffect(() => {
    setNodes((currentNodes) =>
      initialNodes.map((newInitialNode) => {
        // Tenta achar o nó que já está na tela
        const existingNode = currentNodes.find(
          (n) => n.id === newInitialNode.id,
        );

        // Se ele já existe, atualiza as cores/bordas, mas MANTÉM a posição atual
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
    <div className="graph-container">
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
        connectionMode={ConnectionMode.Loose}
        panOnDrag={true} /* Garante que 1 dedo move a câmera do gráfico */
        panOnScroll={false} /* Tem que ser FALSE, senão ele desativa o toque! */
        zoomOnPinch={true}
        fitView // Agora o fitView só centraliza na primeira vez que a página carrega!
      >
        <Background />
        <Controls />
      </ReactFlow>
    </div>
  );
}
