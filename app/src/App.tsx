import { useState, useEffect, useMemo } from 'react';
import GraphCanvas from './components/GraphCanvas';
import { AppSidebar } from './components/Sidebar';
import { NodeDetailPanel } from './components/NodeDetailPanel';
import { SidebarProvider, SidebarInset, SidebarTrigger } from './components/ui/sidebar';
import { PanelLeftOpen } from 'lucide-react';

export interface NodeData {
  id: string;
  type: 'driver' | 'constructor' | 'era' | 'circuit' | 'nationality';
  name: string;
  nationality?: string;
  location?: string;
  country?: string;
  isChampion?: boolean;
  isRaceWinner?: boolean;
  isPoleSitter?: boolean;
  imgUrl?: string;
  x?: number;
  y?: number;
}

export interface LinkData {
  source: string | NodeData;
  target: string | NodeData;
  type: 'raced_for' | 'teammate' | 'active_in_era' | 'won_at' | 'shared_podium' | 'title_rival' | 'nationality_of';
  weight: number;
}

export interface GraphData {
  nodes: NodeData[];
  links: LinkData[];
}

export default function App() {
  const [graphData, setGraphData] = useState<GraphData>({ nodes: [], links: [] });
  const [isLoading, setIsLoading] = useState(true);
  const [selectedNode, setSelectedNode] = useState<NodeData | null>(null);

  // Filters State
  const [use3D, setUse3D] = useState(false);
  const [useImages, setUseImages] = useState(false);
  const [showAllNames, setShowAllNames] = useState(false);
  const [activeTypes, setActiveTypes] = useState<string[]>(['driver']);
  const [activeEdgeTypes, setActiveEdgeTypes] = useState<string[]>(['teammate']);
  const [minRaces, setMinRaces] = useState([10]);
  const [allDrivers, setAllDrivers] = useState(true);
  const [onlyChampions, setOnlyChampions] = useState(false);
  const [onlyRaceWinners, setOnlyRaceWinners] = useState(false);
  const [onlyPoleSitters, setOnlyPoleSitters] = useState(false);
  const [hideOrphans, setHideOrphans] = useState(true);

  const handleSetAllDrivers = (val: boolean) => {
    if (val) {
      setAllDrivers(true);
      setOnlyChampions(false);
      setOnlyRaceWinners(false);
      setOnlyPoleSitters(false);
    } else {
      setAllDrivers(false);
    }
  };

  const handleSetOnlyChampions = (val: boolean) => {
    setOnlyChampions(val);
    if (val) {
      setAllDrivers(false);
    } else {
      if (!onlyRaceWinners && !onlyPoleSitters) {
        setAllDrivers(true);
      }
    }
  };

  const handleSetOnlyRaceWinners = (val: boolean) => {
    setOnlyRaceWinners(val);
    if (val) {
      setAllDrivers(false);
    } else {
      if (!onlyChampions && !onlyPoleSitters) {
        setAllDrivers(true);
      }
    }
  };

  const handleSetOnlyPoleSitters = (val: boolean) => {
    setOnlyPoleSitters(val);
    if (val) {
      setAllDrivers(false);
    } else {
      if (!onlyChampions && !onlyRaceWinners) {
        setAllDrivers(true);
      }
    }
  };

  useEffect(() => {
    fetch(import.meta.env.BASE_URL + 'graph_data.json')
      .then(res => res.json())
      .then(data => {
        setGraphData(data);
        setIsLoading(false);
      })
      .catch(err => {
        console.error("Failed to load graph data", err);
        setIsLoading(false);
      });
  }, []);

  const filteredData = useMemo(() => {
    if (!graphData.nodes.length) return { nodes: [], links: [] };

    const nodes = graphData.nodes.filter((n) => {
      if (!activeTypes.includes(n.type)) return false;
      if (n.type === 'driver') {
        if (!allDrivers) {
          const matchChampion = onlyChampions && !!n.isChampion;
          const matchWinner = onlyRaceWinners && !!n.isRaceWinner;
          const matchPole = onlyPoleSitters && !!n.isPoleSitter;
          if (!matchChampion && !matchWinner && !matchPole) return false;
        }
      }
      return true;
    });

    const validNodeIds = new Set(nodes.map(n => n.id));

    const links = graphData.links.filter((l) => {
      const sourceId = typeof l.source === 'object' ? l.source.id : l.source;
      const targetId = typeof l.target === 'object' ? l.target.id : l.target;
      if (!validNodeIds.has(sourceId) || !validNodeIds.has(targetId)) return false;
      if (!activeEdgeTypes.includes(l.type)) return false;
      if ((l.type === 'raced_for' || l.type === 'teammate') && l.weight < minRaces[0]) return false;
      return true;
    });

    // If a node is selected/clicked, filter the graph to only show that node and its direct connections
    if (selectedNode) {
      const focusedId = selectedNode.id;
      const connectedLinks = links.filter((l) => {
        const sourceId = typeof l.source === 'object' ? l.source.id : l.source;
        const targetId = typeof l.target === 'object' ? l.target.id : l.target;
        return sourceId === focusedId || targetId === focusedId;
      });

      const connectedNodeIds = new Set<string>([focusedId]);
      connectedLinks.forEach((l) => {
        connectedNodeIds.add(typeof l.source === 'object' ? l.source.id : l.source);
        connectedNodeIds.add(typeof l.target === 'object' ? l.target.id : l.target);
      });

      return {
        nodes: nodes.filter((n) => connectedNodeIds.has(n.id)),
        links: connectedLinks,
      };
    }

    if (hideOrphans) {
      // Build adjacency list for filtered nodes and links
      const adj = new Map<string, string[]>();
      nodes.forEach(n => adj.set(n.id, []));
      links.forEach(l => {
        const s = typeof l.source === 'object' ? l.source.id : l.source;
        const t = typeof l.target === 'object' ? l.target.id : l.target;
        if (adj.has(s) && adj.has(t)) {
          adj.get(s)!.push(t);
          adj.get(t)!.push(s);
        }
      });

      // Find component sizes via BFS
      const visited = new Set<string>();
      const componentSizeMap = new Map<string, number>();
      
      nodes.forEach(n => {
        if (!visited.has(n.id)) {
          const component: string[] = [];
          const queue: string[] = [n.id];
          visited.add(n.id);
          
          while (queue.length > 0) {
            const curr = queue.shift()!;
            component.push(curr);
            const neighbors = adj.get(curr) || [];
            neighbors.forEach(neigh => {
              if (!visited.has(neigh)) {
                visited.add(neigh);
                queue.push(neigh);
              }
            });
          }
          
          component.forEach(id => {
            componentSizeMap.set(id, component.length);
          });
        }
      });

      // Filter nodes in components of size >= 3
      const validNodes = nodes.filter(n => (componentSizeMap.get(n.id) || 0) >= 3);
      const validNodeIds = new Set(validNodes.map(n => n.id));
      
      // Filter links between valid nodes
      const validLinks = links.filter(l => {
        const s = typeof l.source === 'object' ? l.source.id : l.source;
        const t = typeof l.target === 'object' ? l.target.id : l.target;
        return validNodeIds.has(s) && validNodeIds.has(t);
      });

      return { nodes: validNodes, links: validLinks };
    }

    return { nodes, links };
  }, [graphData, activeTypes, activeEdgeTypes, minRaces, allDrivers, onlyChampions, onlyRaceWinners, onlyPoleSitters, hideOrphans, selectedNode]);

  const filters = { use3D, useImages, showAllNames, activeTypes, activeEdgeTypes, minRaces, allDrivers, onlyChampions, onlyRaceWinners, onlyPoleSitters, hideOrphans };
  const setters = { setUse3D, setUseImages, setShowAllNames, setActiveTypes, setActiveEdgeTypes, setMinRaces, setAllDrivers: handleSetAllDrivers, setOnlyChampions: handleSetOnlyChampions, setOnlyRaceWinners: handleSetOnlyRaceWinners, setOnlyPoleSitters: handleSetOnlyPoleSitters, setHideOrphans };

  return (
    <SidebarProvider>
      <AppSidebar
        filters={filters}
        setters={setters}
        nodeCount={filteredData.nodes.length}
        linkCount={filteredData.links.length}
        totalNodes={graphData.nodes.length}
        totalLinks={graphData.links.length}
      />
      <SidebarInset className="relative h-screen w-full overflow-hidden bg-[#080808]">
        {/* Sidebar toggle */}
        <div className="absolute top-4 left-4 z-20">
          <SidebarTrigger className="glass h-9 w-9 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-all duration-200 border border-white/[0.06]">
            <PanelLeftOpen className="h-4 w-4" />
          </SidebarTrigger>
        </div>

        {/* Stats HUD - top right */}
        <div className="absolute top-4 right-4 z-20 flex gap-2">
          <div className="glass rounded-lg px-3 py-2 flex items-center gap-2">
            <span className="text-xs text-zinc-500 font-medium uppercase tracking-wider">Nodes</span>
            <span className="text-sm font-bold text-white tabular-nums">{filteredData.nodes.length.toLocaleString()}</span>
          </div>
          <div className="glass rounded-lg px-3 py-2 flex items-center gap-2">
            <span className="text-xs text-zinc-500 font-medium uppercase tracking-wider">Edges</span>
            <span className="text-sm font-bold text-white tabular-nums">{filteredData.links.length.toLocaleString()}</span>
          </div>
        </div>

        {/* Floating Focus Reset HUD - top center */}
        {selectedNode && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 animate-in fade-in slide-in-from-top-4 duration-300">
            <div className="glass flex items-center gap-3 px-4 py-2 rounded-full border border-white/[0.08] shadow-lg text-xs">
              <span className="text-zinc-400">
                Focused on <span className="text-white font-semibold">{selectedNode.name}</span>
              </span>
              <div className="h-3 w-px bg-white/10" />
              <button
                onClick={() => setSelectedNode(null)}
                className="text-red-400 hover:text-red-300 font-medium transition-colors cursor-pointer"
              >
                Reset Focus
              </button>
            </div>
          </div>
        )}

        {/* Node detail panel */}
        {selectedNode && (
          <NodeDetailPanel
            node={selectedNode}
            onClose={() => setSelectedNode(null)}
            links={filteredData.links}
          />
        )}

        {/* Loading screen */}
        {isLoading ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-4">
            <div className="relative">
              <div className="h-16 w-16 rounded-full border-2 border-white/5 border-t-red-500 animate-spin" />
              <div className="absolute inset-0 h-16 w-16 rounded-full border-2 border-white/5 border-b-red-500/40 animate-spin" style={{ animationDuration: '1.5s', animationDirection: 'reverse' }} />
            </div>
            <p className="text-sm text-zinc-500 tracking-widest uppercase">Loading Dataset</p>
          </div>
        ) : (
          <GraphCanvas
            data={filteredData}
            use3D={use3D}
            useImages={useImages}
            showAllNames={showAllNames}
            onNodeClick={(node) => setSelectedNode(node as NodeData)}
            onBackgroundClick={() => setSelectedNode(null)}
          />
        )}
      </SidebarInset>
    </SidebarProvider>
  );
}
