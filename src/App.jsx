import { useState, useEffect, useCallback, useRef } from "react";
import { db } from "./firebase";
import {
  ReactFlow,
  Controls,
  Background,
  applyNodeChanges,
  applyEdgeChanges,
  addEdge,
} from "@xyflow/react";

import {
  doc,
  onSnapshot,
  updateDoc,
  setDoc,
  collection,
} from "firebase/firestore";

import "@xyflow/react/dist/style.css";

export default function App() {
  const [ecosystems, setEcosystems] = useState([]);
  const [activeEcosystem, setActiveEcosystem] = useState("");

  const [nodes, setNodes] = useState([]);
  const [edges, setEdges] = useState([]);

  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState("#1e293b");
  const [nodeName, setNodeName] = useState("");

  const ignoreNextUpdateRef = useRef(false);

  const [popup, setPopup] = useState({
    isOpen: false,
    type: null,
    elementId: null,
    currentLabel: "",
    x: 0,
    y: 0,
  });

  // LISTEN TO THE ECOSYSTEMS LIST
  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, "ecosystems"), (snapshot) => {
      const docs = [];
      snapshot.forEach((doc) => {
        docs.push({ id: doc.id, ...doc.data() });
      });
      setEcosystems(docs);

      if (!activeEcosystem && docs.length > 0) {
        setActiveEcosystem(docs[0].id);
      }
    });
    return () => unsubscribe();
  }, [activeEcosystem]);

  // LISTEN TO ACTIVE ECOSYSTEM NODES AND EDGES
  useEffect(() => {
    if (!activeEcosystem) return;

    const unsubscribe = onSnapshot(
      doc(db, "ecosystems", activeEcosystem),
      (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();

          // If the update was triggered by our own drag/connection, skip to avoid stuttering
          if (ignoreNextUpdateRef.current) {
            ignoreNextUpdateRef.current = false;
            return;
          }

          setNodes(data.nodes || []);
          setEdges(data.edges || []);
        }
      },
    );
    return () => unsubscribe();
  }, [activeEcosystem]);

  // UPDATE NODE POSITIONS
  const onNodesChange = useCallback(
    (changes) => {
      if (!activeEcosystem) return;

      setNodes((nds) => {
        const nextNodes = applyNodeChanges(changes, nds);

        ignoreNextUpdateRef.current = true;

        updateDoc(doc(db, "ecosystems", activeEcosystem), {
          nodes: nextNodes,
        }).catch((err) => {
          console.error("Error updating nodes: ", err);
          ignoreNextUpdateRef.current = false;
        });

        return nextNodes;
      });
    },
    [activeEcosystem],
  );

  // UPDATE EDGES
  const onEdgesChange = useCallback(
    (changes) => {
      if (!activeEcosystem) return;

      setEdges((eds) => {
        const nextEdges = applyEdgeChanges(changes, eds);

        ignoreNextUpdateRef.current = true;

        updateDoc(doc(db, "ecosystems", activeEcosystem), {
          edges: nextEdges,
        }).catch((err) => {
          console.error("Error updating edges: ", err);
          ignoreNextUpdateRef.current = false;
        });

        return nextEdges;
      });
    },
    [activeEcosystem],
  );

  // SAVE EDGE
  const onConnect = useCallback(
    (connection) => {
      if (!activeEcosystem) return;

      const edgeLabel = prompt(
        "Enter the relation name (e.g., 'Feeds on', 'Decomposes'):",
      );
      if (edgeLabel === null) return;

      setEdges((eds) => {
        const newEdge = {
          ...connection,
          //animated: true,
          label: edgeLabel.trim(),
          style: { stroke: "#ff9800", strokeWidth: 2 },
          type: 'default',
          markerEnd: 'arrowclosed',
          labelStyle: { fill: "#fff", fontWeight: "bold", fontSize: "12px" },
          labelBgStyle: {
            fill: "#1e293b",
            color: "#fff",
            fillOpacity: 0.8,
            rx: 4,
          },
          labelBgPadding: [6, 4],
        };
        const nextEdges = addEdge(newEdge, eds);

        ignoreNextUpdateRef.current = true;

        updateDoc(doc(db, "ecosystems", activeEcosystem), {
          edges: nextEdges,
        }).catch((err) => {
          console.error("Error connecting nodes: ", err);
          ignoreNextUpdateRef.current = false;
        });

        return nextEdges;
      });
    },
    [activeEcosystem],
  );

  // ADD NODE
  const addNode = (e) => {
    e.preventDefault();
    if (!nodeName.trim() || !activeEcosystem) return;

    const newNode = {
      id: `node-${Date.now()}`,
      position: { x: 200, y: 200 },
      data: { label: nodeName },
      style: {
        borderRadius: "8px",
        padding: "10px",
        background: "#fff",
        border: "1px solid #1e293b",
        color: "#1e293b",
        fontWeight: "bold",
      },
    };

    const nextNodes = [...nodes, newNode];
    setNodes(nextNodes);

    updateDoc(doc(db, "ecosystems", activeEcosystem), {
      nodes: nextNodes,
    });

    setNodeName("");
  };

  // CREATE A NEW ECOSYSTEM
  const createNewEcosystem = async (e) => {
    e.preventDefault();
    if (!newName.trim()) return;

    const key = newName.toLowerCase().trim().replace(/\s+/g, "-");

    await setDoc(doc(db, "ecosystems", key), {
      name: newName,
      backgroundColor: newColor,
      nodes: [
        {
          id: `${key}-pioneer`,
          position: { x: 150, y: 150 },
          data: { label: "Organism" },
          style: {
            borderRadius: "8px",
            padding: "10px",
            background: "#fff",
            border: "1px solid #1e293b",
            color: "#1e293b",
            fontWeight: "bold",
          },
        },
      ],
      edges: [],
    });

    setActiveEcosystem(key);
    setNewName("");
  };
  const handlePopupDelete = () => {
    if (!popup.elementId) return;

    if (popup.type === "node") {
      const nextNodes = nodes.filter((n) => n.id !== popup.elementId);
      const nextEdges = edges.filter(
        (e) => e.source !== popup.elementId && e.target !== popup.elementId,
      );
      setNodes(nextNodes);
      setEdges(nextEdges);
      updateDoc(doc(db, "ecosystems", activeEcosystem), {
        nodes: nextNodes,
        edges: nextEdges,
      });
    } else {
      const nextEdges = edges.filter((e) => e.id !== popup.elementId);
      setEdges(nextEdges);
      updateDoc(doc(db, "ecosystems", activeEcosystem), { edges: nextEdges });
    }

    setPopup((prev) => ({ ...prev, isOpen: false }));
  };

  const handlePopupEdit = () => {
    if (!popup.elementId) return;

    const newLabel = prompt(`Edit ${popup.type} name:`, popup.currentLabel);
    if (newLabel === null || !newLabel.trim()) return;

    if (popup.type === "node") {
      const nextNodes = nodes.map((n) =>
        n.id === popup.elementId
          ? { ...n, data: { ...n.data, label: newLabel.trim() } }
          : n,
      );
      setNodes(nextNodes);
      updateDoc(doc(db, "ecosystems", activeEcosystem), { nodes: nextNodes });
    } else {
      const nextEdges = edges.map((e) =>
        e.id === popup.elementId ? { ...e, label: newLabel.trim() } : e,
      );
      setEdges(nextEdges);
      updateDoc(doc(db, "ecosystems", activeEcosystem), { edges: nextEdges });
    }

    setPopup((prev) => ({ ...prev, isOpen: false }));
  };

  const currentEcosystem = ecosystems.find((e) => e.id === activeEcosystem);

  return (
    <div
      style={{
        display: "flex",
        width: "100vw",
        height: "100vh",
        fontFamily: "sans-serif",
      }}
    >
      <div
        style={{
          width: "320px",
          background: "#222",
          color: "#fff",
          padding: "20px",
          display: "flex",
          flexDirection: "column",
          gap: "20px",
          zIndex: 10,
          boxShadow: "4px 0 10px rgba(0,0,0,0.3)",
          overflowY: "auto",
        }}
      >
        <h2>Ecosystem Manager</h2>

        <div>
          <p style={{ fontSize: "13px", color: "#aaa", margin: "0 0 8px 0" }}>
            Select a biome:
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {ecosystems.map((ecosystem) => (
              <button
                key={ecosystem.id}
                onClick={() => setActiveEcosystem(ecosystem.id)}
                style={{
                  padding: "10px 15px",
                  textAlign: "left",
                  borderRadius: "6px",
                  border: "none",
                  background:
                    activeEcosystem === ecosystem.id ? "#4f46e5" : "#333",
                  color: "#fff",
                  cursor: "pointer",
                  fontWeight: "bold",
                  transition: "background 0.2s",
                }}
              >
                {ecosystem.name}
              </button>
            ))}
          </div>
        </div>

        <hr style={{ borderColor: "#444" }} />

        {activeEcosystem && (
          <>
            <form
              onSubmit={addNode}
              style={{ display: "flex", flexDirection: "column", gap: "10px" }}
            >
              <h3
                style={{
                  margin: "0 0 5px 0",
                  fontSize: "16px",
                  color: "#10b981",
                }}
              >
                + Add Organism
              </h3>
              <input
                type="text"
                value={nodeName}
                onChange={(e) => setNodeName(e.target.value)}
                style={{
                  padding: "8px",
                  borderRadius: "4px",
                  border: "1px solid #555",
                  background: "#333",
                  color: "#fff",
                }}
              />
              <button
                type="submit"
                style={{
                  padding: "10px",
                  borderRadius: "4px",
                  border: "none",
                  background: "#3b82f6",
                  color: "#fff",
                  fontWeight: "bold",
                  cursor: "pointer",
                }}
              >
                Insert in Biome
              </button>
            </form>
            <hr style={{ borderColor: "#444" }} />
          </>
        )}

        <form
          onSubmit={createNewEcosystem}
          style={{ display: "flex", flexDirection: "column", gap: "10px" }}
        >
          <h3 style={{ margin: "0 0 5px 0", fontSize: "16px" }}>
            Create New Ecosystem
          </h3>

          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            style={{
              padding: "8px",
              borderRadius: "4px",
              border: "1px solid #555",
              background: "#333",
              color: "#fff",
            }}
          />

          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <label style={{ fontSize: "12px", color: "#ccc" }}>
              Background color:
            </label>
            <input
              type="color"
              value={newColor}
              onChange={(e) => setNewColor(e.target.value)}
              style={{
                border: "none",
                background: "transparent",
                cursor: "pointer",
                width: "40px",
                height: "30px",
              }}
            />
          </div>

          <button
            type="submit"
            style={{
              padding: "10px",
              borderRadius: "4px",
              border: "none",
              background: "#10b981",
              color: "#fff",
              fontWeight: "bold",
              cursor: "pointer",
            }}
          >
            + Add Biome
          </button>
        </form>
      </div>

      <div
        style={{
          flexGrow: 1,
          height: "100%",
          backgroundColor: currentEcosystem?.backgroundColor || "#1a1a1a",
        }}
      >
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onNodeDoubleClick={(event, node) => {
            event.stopPropagation();
            setPopup({
              isOpen: true,
              type: "node",
              elementId: node.id,
              currentLabel: node.data.label || "",
              x: event.clientX,
              y: event.clientY,
            });
          }}
          onEdgeDoubleClick={(event, edge) => {
            event.stopPropagation();
            setPopup({
              isOpen: true,
              type: "edge",
              elementId: edge.id,
              currentLabel: edge.label || "",
              x: event.clientX,
              y: event.clientY,
            });
          }}
          onPaneClick={() => setPopup((prev) => ({ ...prev, isOpen: false }))}
          fitView
          key={activeEcosystem}
        >
          <Controls />
          <Background color="#555" gap={16} size={1} />
        </ReactFlow>
      </div>

      {popup.isOpen && (
        <div
          style={{
            position: "fixed",
            top: popup.y + 10,
            left: popup.x + 10,
            background: "#1e293b",
            color: "#fff",
            border: "1px solid #475569",
            borderRadius: "8px",
            boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.5)",
            padding: "8px",
            display: "flex",
            flexDirection: "column",
            gap: "4px",
            zIndex: 99999,
          }}
        >
          <div
            style={{
              fontSize: "11px",
              color: "#94a3b8",
              padding: "4px 8px",
              textTransform: "uppercase",
              fontWeight: "bold",
            }}
          >
            {popup.type}: {popup.currentLabel || "(no name)"}
          </div>

          <button
            onClick={handlePopupEdit}
            style={{
              padding: "6px 12px",
              background: "transparent",
              color: "#fff",
              border: "none",
              textAlign: "left",
              cursor: "pointer",
              borderRadius: "4px",
              fontWeight: "bold",
              transition: "background 0.2s",
            }}
            onMouseEnter={(e) => (e.target.style.background = "#334155")}
            onMouseLeave={(e) => (e.target.style.background = "transparent")}
          >
           Edit Name
          </button>

          <button
            onClick={handlePopupDelete}
            style={{
              padding: "6px 12px",
              background: "transparent",
              color: "#f87171",
              border: "none",
              textAlign: "left",
              cursor: "pointer",
              borderRadius: "4px",
              fontWeight: "bold",
              transition: "background 0.2s",
            }}
            onMouseEnter={(e) => (e.target.style.background = "#451a1a")}
            onMouseLeave={(e) => (e.target.style.background = "transparent")}
          >
           Delete
          </button>

          <button>
            <a href></a>
           Entry
          </button>
        </div>
      )}
    </div>
  );
}
