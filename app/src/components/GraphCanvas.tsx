import { useRef, useEffect, useCallback, useState, useMemo } from 'react';
import ForceGraph2D from 'react-force-graph-2d';
import ForceGraph3D from 'react-force-graph-3d';
import * as THREE from 'three';
import type { NodeData, LinkData } from '../App';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { forceX, forceY } from 'd3-force';

interface GraphCanvasProps {
  data: { nodes: NodeData[]; links: LinkData[] };
  use3D: boolean;
  useImages: boolean;
  showAllNames: boolean;
  onNodeClick: (node: NodeData) => void;
  onBackgroundClick?: () => void;
}

// Node visual config (size removed — now computed from degree)
interface NodeCfg { color: string; glow: string; }
const NODE_CONFIG: Record<string, NodeCfg> = {
  team:        { color: '#3b82f6', glow: '#3b82f6' },
  era:         { color: '#10b981', glow: '#10b981' },
  circuit:     { color: '#ec4899', glow: '#ec4899' },
  nationality: { color: '#8b5cf6', glow: '#8b5cf6' },
  champion:    { color: '#eab308', glow: '#eab308' },
  winner:      { color: '#ef4444', glow: '#ef4444' },
  pole:        { color: '#a855f7', glow: '#a855f7' },
  fallback:    { color: '#52525b', glow: '#52525b' },
};

function getNodeConfig(node: NodeData): NodeCfg {
  if (node.type === 'constructor') return NODE_CONFIG['team'];
  if (node.type === 'era') return NODE_CONFIG['era'];
  if (node.type === 'circuit') return NODE_CONFIG['circuit'];
  if (node.type === 'nationality') return NODE_CONFIG['nationality'];
  if (node.isChampion) return NODE_CONFIG['champion'];
  if (node.isRaceWinner) return NODE_CONFIG['winner'];
  if (node.isPoleSitter) return NODE_CONFIG['pole'];
  return NODE_CONFIG['fallback'];
}

/** Degree-scaled radius: sqrt dampens extreme outliers. */
function getNodeSize(node: NodeData, degree: number): number {
  if (node.type === 'era') return 14;
  if (node.type === 'nationality') return Math.max(12, Math.min(24, 12 + Math.sqrt(degree) * 1.6));
  if (node.type === 'circuit') return Math.max(10, Math.min(22, 10 + Math.sqrt(degree) * 1.5));
  if (node.type === 'constructor') return Math.max(16, Math.min(32, 16 + Math.sqrt(degree) * 2.2));
  return Math.max(3, Math.min(15, 3 + Math.sqrt(degree) * 1.9));
}

/** Custom force to apply repulsion specifically between constructor (team) nodes. */
function constructorRepulsionForce(strength = 350000) {
  let nodes: any[] = [];
  function force(alpha: number) {
    const n = nodes.length;
    for (let i = 0; i < n; i++) {
      const a = nodes[i];
      if (a.type !== 'constructor') continue;
      for (let j = i + 1; j < n; j++) {
        const b = nodes[j];
        if (b.type !== 'constructor') continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dz = a.z !== undefined && b.z !== undefined ? b.z - a.z : 0;

        let distSq = dx * dx + dy * dy + dz * dz;
        if (distSq < 400) distSq = 400; // prevent division by zero or extreme velocity jumps

        const dist = Math.sqrt(distSq);
        const w = (strength * alpha) / (distSq * dist);

        const fx = dx * w;
        const fy = dy * w;
        const fz = dz * w;

        a.vx -= fx;
        a.vy -= fy;
        if (a.vz !== undefined) a.vz -= fz;

        b.vx += fx;
        b.vy += fy;
        if (b.vz !== undefined) b.vz += fz;
      }
    }
  }
  force.initialize = (_nodes: any[]) => {
    nodes = _nodes;
  };
  return force;
}

const LINK_COLORS: Record<string, string> = {
  teammate:       'rgba(234, 179, 8, 0.55)',
  active_in_era:  'rgba(16, 185, 129, 0.35)',
  raced_for:      'rgba(255, 255, 255, 0.25)',
  won_at:         'rgba(236, 72, 153, 0.65)',
  shared_podium:  'rgba(244, 63, 94, 0.65)',
  title_rival:    'rgba(249, 115, 22, 0.75)',
  nationality_of: 'rgba(139, 92, 246, 0.45)',
};

export default function GraphCanvas({ data, use3D, useImages: _, showAllNames, onNodeClick, onBackgroundClick }: GraphCanvasProps) {
  const graphRef = useRef<any>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isLegendCollapsed, setIsLegendCollapsed] = useState(true);

  // Configure forces when the force-graph component mounts or when data/use3D changes
  useEffect(() => {
    const fg = graphRef.current;
    if (fg) {
      // Restore standard charge repulsion (default is -30) to a moderate value.
      // This allows drivers to remain closer to their constructor node without flying away.
      const charge = fg.d3Force('charge');
      if (charge) {
        charge.strength(-200);
      }
      // Add custom force to repel constructor (team) nodes exclusively from each other
      fg.d3Force('constructorRepulsion', constructorRepulsionForce(350000));

      // Configure link distances: keep team-to-driver (raced_for) links tighter (60)
      // to form distinct clusters around constructors, while others use default (100).
      const link = fg.d3Force('link');
      if (link) {
        link.distance((l: any) => (l.type === 'raced_for' ? 60 : 100));
      }

      // Add gravity forces to prevent isolated components from flying away
      fg.d3Force('x', forceX(0).strength(0.015));
      fg.d3Force('y', forceY(0).strength(0.015));

      fg.d3ReheatSimulation?.();

      // Fit to screen instantly on load (no transition delay)
      const timer = setTimeout(() => {
        if (graphRef.current) {
          graphRef.current.zoomToFit(0, 60);
        }
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [use3D, data]);

  // Handle keyboard-based zoom, reset, and pan directions
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore key events when user is typing in form controls
      const activeEl = document.activeElement;
      if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA')) {
        return;
      }

      const fg = graphRef.current;
      if (!fg) return;

      const PAN_STEP = 40;
      const ZOOM_FACTOR = 1.25;
      const key = e.key.toLowerCase();

      if (key === 'arrowup' || key === 'w') {
        e.preventDefault();
        if (use3D) {
          const cam = fg.cameraPosition();
          fg.cameraPosition({ y: cam.y + PAN_STEP }, undefined, 150);
        } else {
          const center = fg.centerAt();
          fg.centerAt(center.x, center.y - PAN_STEP, 150);
        }
      } else if (key === 'arrowdown' || key === 's') {
        e.preventDefault();
        if (use3D) {
          const cam = fg.cameraPosition();
          fg.cameraPosition({ y: cam.y - PAN_STEP }, undefined, 150);
        } else {
          const center = fg.centerAt();
          fg.centerAt(center.x, center.y + PAN_STEP, 150);
        }
      } else if (key === 'arrowleft' || key === 'a') {
        e.preventDefault();
        if (use3D) {
          const cam = fg.cameraPosition();
          fg.cameraPosition({ x: cam.x - PAN_STEP }, undefined, 150);
        } else {
          const center = fg.centerAt();
          fg.centerAt(center.x - PAN_STEP, center.y, 150);
        }
      } else if (key === 'arrowright' || key === 'd') {
        e.preventDefault();
        if (use3D) {
          const cam = fg.cameraPosition();
          fg.cameraPosition({ x: cam.x + PAN_STEP }, undefined, 150);
        } else {
          const center = fg.centerAt();
          fg.centerAt(center.x + PAN_STEP, center.y, 150);
        }
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        if (use3D) {
          const cam = fg.cameraPosition();
          fg.cameraPosition({
            x: cam.x / ZOOM_FACTOR,
            y: cam.y / ZOOM_FACTOR,
            z: cam.z / ZOOM_FACTOR
          }, undefined, 150);
        } else {
          fg.zoom(fg.zoom() * ZOOM_FACTOR, 150);
        }
      } else if (e.key === '-') {
        e.preventDefault();
        if (use3D) {
          const cam = fg.cameraPosition();
          fg.cameraPosition({
            x: cam.x * ZOOM_FACTOR,
            y: cam.y * ZOOM_FACTOR,
            z: cam.z * ZOOM_FACTOR
          }, undefined, 150);
        } else {
          fg.zoom(fg.zoom() / ZOOM_FACTOR, 150);
        }
      } else if (e.key === '0') {
        e.preventDefault();
        fg.zoomToFit(400, 60);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onBackgroundClick?.();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [use3D]);

  // Degree map — updated whenever links change, stored in a ref so
  // canvas callbacks (useCallback with []) can always read the latest value.
  const degreeMapRef = useRef(new Map<string, number>());

  // Hover states for tooltip and highlights
  const [hoveredNode, setHoveredNode] = useState<NodeData | null>(null);
  const [hoveredLink, setHoveredLink] = useState<LinkData | null>(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  // Highlight sets for nodes and links
  const highlightNodes = useMemo(() => {
    const set = new Set<string>();
    if (hoveredNode) {
      set.add(hoveredNode.id);
      data.links.forEach((l) => {
        const s = typeof l.source === 'object' ? (l.source as NodeData).id : l.source;
        const t = typeof l.target === 'object' ? (l.target as NodeData).id : l.target;
        if (s === hoveredNode.id) set.add(t);
        if (t === hoveredNode.id) set.add(s);
      });
    } else if (hoveredLink) {
      const s = typeof hoveredLink.source === 'object' ? (hoveredLink.source as NodeData).id : hoveredLink.source;
      const t = typeof hoveredLink.target === 'object' ? (hoveredLink.target as NodeData).id : hoveredLink.target;
      set.add(s);
      set.add(t);
    }
    return set;
  }, [hoveredNode, hoveredLink, data.links]);

  const highlightLinks = useMemo(() => {
    const set = new Set<LinkData>();
    if (hoveredNode) {
      data.links.forEach((l) => {
        const s = typeof l.source === 'object' ? (l.source as NodeData).id : l.source;
        const t = typeof l.target === 'object' ? (l.target as NodeData).id : l.target;
        if (s === hoveredNode.id || t === hoveredNode.id) {
          set.add(l);
        }
      });
    } else if (hoveredLink) {
      set.add(hoveredLink);
    }
    return set;
  }, [hoveredNode, hoveredLink, data.links]);

  // Keep refs updated for canvas callback access
  const hoveredNodeRef = useRef<NodeData | null>(null);
  const hoveredLinkRef = useRef<LinkData | null>(null);
  const highlightNodesRef = useRef<Set<string>>(new Set());
  const highlightLinksRef = useRef<Set<LinkData>>(new Set());

  useEffect(() => {
    hoveredNodeRef.current = hoveredNode;
    hoveredLinkRef.current = hoveredLink;
    highlightNodesRef.current = highlightNodes;
    highlightLinksRef.current = highlightLinks;
  }, [hoveredNode, hoveredLink, highlightNodes, highlightLinks]);

  // Centralized animation loop to transition opacities and widths smoothly
  useEffect(() => {
    let animId: number;

    const tick = () => {
      const fg = graphRef.current;
      if (!fg) return;

      const isAnyHovered = hoveredNodeRef.current !== null || hoveredLinkRef.current !== null;
      const highlightNodes = highlightNodesRef.current;
      const highlightLinks = highlightLinksRef.current;

      let needsMoreFrames = false;
      const LERP_FACTOR = 0.06; // Smoothness factor (lower = slower/smoother)

      // 1. Interpolate node opacities
      data.nodes.forEach((node: any) => {
        const target = isAnyHovered ? (highlightNodes.has(node.id) ? 1.0 : 0.15) : 1.0;
        if (node.currentOpacity === undefined) {
          node.currentOpacity = target;
        } else {
          node.currentOpacity += (target - node.currentOpacity) * LERP_FACTOR;
          if (Math.abs(node.currentOpacity - target) > 0.005) {
            needsMoreFrames = true;
          } else {
            node.currentOpacity = target;
          }
        }
      });

      // 2. Interpolate link opacities
      data.links.forEach((link: any) => {
        const target = isAnyHovered ? (highlightLinks.has(link) ? 1.0 : 0.03) : 1.0;
        if (link.currentOpacity === undefined) {
          link.currentOpacity = target;
        } else {
          link.currentOpacity += (target - link.currentOpacity) * LERP_FACTOR;
          if (Math.abs(link.currentOpacity - target) > 0.005) {
            needsMoreFrames = true;
          } else {
            link.currentOpacity = target;
          }
        }
      });

      fg.refresh();

      if (needsMoreFrames) {
        animId = requestAnimationFrame(tick);
      }
    };

    animId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animId);
  }, [hoveredNode, hoveredLink, data]);

  const handleNodeHover = useCallback((node: NodeData | null) => {
    setHoveredNode(node);
  }, []);

  const handleLinkHover = useCallback((link: LinkData | null) => {
    setHoveredLink(link);
  }, []);

  // Rebuild degree map whenever filtered links change
  useEffect(() => {
    const map = new Map<string, number>();
    data.links.forEach((l) => {
      const s = typeof l.source === 'object' ? (l.source as NodeData).id : l.source;
      const t = typeof l.target === 'object' ? (l.target as NodeData).id : l.target;
      map.set(s, (map.get(s) ?? 0) + 1);
      map.set(t, (map.get(t) ?? 0) + 1);
    });
    degreeMapRef.current = map;
  }, [data.links]);

  // Handle container resize
  useEffect(() => {
    const obs = new ResizeObserver(() => {
      if (graphRef.current) {
        graphRef.current.width?.(containerRef.current?.clientWidth ?? window.innerWidth);
        graphRef.current.height?.(containerRef.current?.clientHeight ?? window.innerHeight);
      }
    });
    if (containerRef.current) obs.observe(containerRef.current);
    return () => obs.disconnect();
  }, []);

  // ──────────────────────────────────────────────
  // 2D canvas painter
  // ──────────────────────────────────────────────
  const nodeCanvasObject = useCallback((node: NodeData, ctx: CanvasRenderingContext2D, globalScale: number) => {
    const cfg = getNodeConfig(node);
    const { x = 0, y = 0 } = node;
    const degree = degreeMapRef.current.get(node.id) ?? 0;
    const size = getNodeSize(node, degree);

    const isAnyHovered = hoveredNodeRef.current !== null || hoveredLinkRef.current !== null;
    const isHighlighted = highlightNodesRef.current.has(node.id);

    // Outer glow ring for notable nodes
    if (node.isChampion || node.type === 'constructor' || node.type === 'era' || node.type === 'circuit' || node.type === 'nationality') {
      ctx.beginPath();
      ctx.arc(x, y, size + 3, 0, 2 * Math.PI);
      ctx.fillStyle = cfg.glow + (isAnyHovered && !isHighlighted ? '05' : '22');
      ctx.fill();
    }

    // Main circle
    ctx.beginPath();
    ctx.arc(x, y, size, 0, 2 * Math.PI);
    ctx.fillStyle = isAnyHovered && !isHighlighted ? `${cfg.color}26` : cfg.color;
    ctx.fill();

    // Champion crown ring
    if (node.isChampion) {
      ctx.beginPath();
      ctx.arc(x, y, size + 1.5, 0, 2 * Math.PI);
      ctx.strokeStyle = isAnyHovered && !isHighlighted ? 'rgba(234, 179, 8, 0.15)' : '#eab308';
      ctx.lineWidth = 1.5 / globalScale;
      ctx.stroke();
    }

    // Labels — show when zoomed in enough, node is important, or showAllNames is enabled for drivers
    const showLabel = globalScale > 1.8 || (showAllNames && node.type === 'driver') || node.isChampion || node.type === 'era' || node.type === 'constructor' || node.type === 'circuit' || node.type === 'nationality';
    if (showLabel) {
      const fontSize = Math.max(10 / globalScale, 2);
      ctx.font = `${node.isChampion ? 600 : 400} ${fontSize}px Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.shadowColor = '#000';
      ctx.shadowBlur = 4 / globalScale;
      
      let baseColor = node.isChampion ? '#fde047' : node.type === 'driver' ? '#71717a' : '#d4d4d8';
      if (isAnyHovered && !isHighlighted) {
        baseColor = 'rgba(113, 113, 122, 0.15)';
      }
      ctx.fillStyle = baseColor;
      ctx.fillText(node.name, x, y + size + 2 / globalScale);
      ctx.shadowBlur = 0;
    }
  }, [showAllNames]);

  // Pointer area also needs degree-aware radius for accurate hit testing
  const nodePointerAreaPaint = useCallback((node: any, color: string, ctx: CanvasRenderingContext2D) => {
    const degree = degreeMapRef.current.get(node.id) ?? 0;
    const size = getNodeSize(node as NodeData, degree);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(node.x, node.y, size + 3, 0, 2 * Math.PI);
    ctx.fill();
  }, []);

  // ──────────────────────────────────────────────
  // 3D node renderer
  // ──────────────────────────────────────────────
  const nodeThreeObject = useCallback((node: NodeData) => {
    const cfg = getNodeConfig(node);
    const degree = degreeMapRef.current.get(node.id) ?? 0;
    const size = getNodeSize(node, degree);
    const color = new THREE.Color(cfg.color);

    const isAnyHovered = hoveredNodeRef.current !== null || hoveredLinkRef.current !== null;
    const isHighlighted = highlightNodesRef.current.has(node.id);
    const opacity = isAnyHovered ? (isHighlighted ? 0.95 : 0.15) : 0.95;

    const geometry = new THREE.SphereGeometry(size, 24, 24);
    const material = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: node.isChampion ? 0.6 : (node.type === 'circuit' || node.type === 'nationality') ? 0.45 : 0.25,
      roughness: 0.3,
      metalness: 0.5,
      transparent: true,
      opacity,
    });

    const mesh = new THREE.Mesh(geometry, material);

    if (node.isChampion || node.type === 'constructor' || node.type === 'era' || node.type === 'circuit' || node.type === 'nationality') {
      const haloGeo = new THREE.SphereGeometry(size + 3, 16, 16);
      const haloMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(cfg.glow),
        transparent: true,
        opacity: isAnyHovered && !isHighlighted ? 0.015 : node.isChampion ? 0.12 : 0.08,
        side: THREE.BackSide,
      });
      mesh.add(new THREE.Mesh(haloGeo, haloMat));
    }

    return mesh;
  }, []);

  const getEdgeColor = useCallback((link: LinkData) => {
    const baseColor = LINK_COLORS[link.type] ?? LINK_COLORS.raced_for;
    const isAnyHovered = hoveredNodeRef.current !== null || hoveredLinkRef.current !== null;
    if (isAnyHovered) {
      const isHighlighted = highlightLinksRef.current.has(link);
      if (!isHighlighted) {
        return baseColor.replace(/[\d.]+\)$/, '0.03)');
      }
    }
    return baseColor;
  }, []);

  const getLinkWidth = useCallback((link: LinkData) => {
    let baseWidth = 0.4;
    if (link.type === 'won_at' || link.type === 'shared_podium' || link.type === 'title_rival') {
      baseWidth = Math.min(Math.max(link.weight / 4, 0.8), 4);
    } else {
      baseWidth = Math.min(Math.max(link.weight / 15, 0.4), 3);
    }

    const isAnyHovered = hoveredNodeRef.current !== null || hoveredLinkRef.current !== null;
    if (isAnyHovered) {
      const isHighlighted = highlightLinksRef.current.has(link);
      return isHighlighted ? baseWidth + 1.2 : 0.15;
    }
    return baseWidth;
  }, []);

  // ──────────────────────────────────────────────
  // Pin on drag — set fx/fy so physics stops moving the node.
  // Right-click clears fx/fy to release it back into the simulation.
  // ──────────────────────────────────────────────
  const handleNodeDragEnd = useCallback((node: any) => {
    node.fx = node.x;
    node.fy = node.y;
  }, []);

  const handleNodeRightClick = useCallback((node: any, event: MouseEvent) => {
    event.preventDefault();
    node.fx = undefined;
    node.fy = undefined;
  }, []);

  const hasFitRef = useRef(false);

  useEffect(() => {
    hasFitRef.current = false;
  }, [data, use3D]);

  const handleEngineStop = useCallback(() => {
    if (!hasFitRef.current && graphRef.current) {
      graphRef.current.zoomToFit(400, 60);
      hasFitRef.current = true;
    }
  }, []);

  const commonProps = {
    graphData: data as any,
    nodeLabel: '',
    backgroundColor: '#080808',
    onNodeClick: (node: any) => onNodeClick(node as NodeData),
    onNodeHover: handleNodeHover,
    onLinkHover: handleLinkHover,
    onNodeDragEnd: handleNodeDragEnd,
    onNodeRightClick: handleNodeRightClick,
    onEngineStop: handleEngineStop,
    onBackgroundClick: () => onBackgroundClick?.(),
    linkColor: getEdgeColor as any,
    linkWidth: getLinkWidth as any,
    warmupTicks: 80,
    cooldownTicks: 140,
  };

  // Tooltip badge list
  const hoveredDegree = hoveredNode ? (degreeMapRef.current.get(hoveredNode.id) ?? 0) : 0;
  const badges = hoveredNode
    ? ([
        hoveredNode.isChampion   ? { label: 'Champion',    color: '#eab308', bg: 'rgba(234,179,8,0.15)'   } : null,
        hoveredNode.isRaceWinner ? { label: 'Race Winner', color: '#ef4444', bg: 'rgba(239,68,68,0.15)'   } : null,
        hoveredNode.isPoleSitter ? { label: 'Pole Sitter', color: '#a855f7', bg: 'rgba(168,85,247,0.15)'  } : null,
      ].filter(Boolean) as { label: string; color: string; bg: string }[])
    : [];

  // Flip tooltip to the left when near the right edge
  const nearRightEdge = mousePos.x > (containerRef.current?.clientWidth ?? 800) - 220;

  return (
    <div
      ref={containerRef}
      className="w-full h-full relative"
      onMouseMove={(e) => {
        const rect = containerRef.current?.getBoundingClientRect();
        if (rect) setMousePos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
      }}
    >
      {/* ── Hover Tooltip ── */}
      {hoveredNode && (
        <div
          className="absolute z-30 pointer-events-none transition-[left,top] duration-75"
          style={{
            left: nearRightEdge ? mousePos.x - 14 : mousePos.x + 14,
            top: mousePos.y - 8,
            transform: nearRightEdge ? 'translateX(-100%)' : undefined,
          }}
        >
          <div
            className="rounded-2xl px-4 py-3 min-w-[170px] max-w-[220px]"
            style={{
              background: 'rgba(8,8,8,0.92)',
              backdropFilter: 'blur(20px)',
              border: '1px solid rgba(255,255,255,0.09)',
              boxShadow: '0 12px 40px rgba(0,0,0,0.7), 0 0 0 0.5px rgba(255,255,255,0.04)',
            }}
          >
            {/* Name */}
            <p className="text-sm font-semibold text-white leading-tight">{hoveredNode.name}</p>

            {/* Nationality */}
            {hoveredNode.nationality && (
              <p className="text-[11px] text-zinc-500 mt-0.5 mb-2">{hoveredNode.nationality}</p>
            )}

            {/* Attribute badges */}
            {badges.length > 0 && (
              <div className="flex flex-wrap gap-1 mb-2.5">
                {badges.map((b) => (
                  <span
                    key={b.label}
                    className="text-[10px] font-medium px-1.5 py-0.5 rounded-md"
                    style={{ color: b.color, background: b.bg }}
                  >
                    {b.label}
                  </span>
                ))}
              </div>
            )}

            {/* Degree */}
            <div className="flex items-center gap-1.5 pt-2 border-t border-white/[0.05]">
              <span className="text-[11px] font-bold tabular-nums text-zinc-300">{hoveredDegree}</span>
              <span className="text-[10px] text-zinc-600">connection{hoveredDegree !== 1 ? 's' : ''}</span>
            </div>
          </div>
        </div>
      )}

      {/* ── Legend ── */}
      <div 
        className={`absolute bottom-6 left-6 z-10 glass-strong rounded-2xl text-[11px] transition-all duration-300 ease-in-out overflow-hidden shadow-2xl ${
          isLegendCollapsed ? 'p-3 w-32' : 'p-4 w-60'
        }`}
      >
        <div 
          className="flex items-center justify-between w-full cursor-pointer select-none"
          onClick={() => setIsLegendCollapsed(!isLegendCollapsed)}
        >
          <span className="text-[9px] font-semibold uppercase tracking-[0.15em] text-zinc-500">Legend</span>
          <div className="p-0.5 rounded-md hover:bg-white/5 text-zinc-500 hover:text-zinc-300 transition-colors">
            {isLegendCollapsed ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </div>
        </div>

        {!isLegendCollapsed && (
          <div className="mt-3 space-y-2 animate-in fade-in duration-200">
            {[
              { color: '#eab308', label: 'World Champion' },
              { color: '#ef4444', label: 'Race Winner' },
              { color: '#a855f7', label: 'Pole Sitter' },
              { color: '#3b82f6', label: 'Constructor' },
              { color: '#10b981', label: 'Era' },
              { color: '#ec4899', label: 'Circuit' },
              { color: '#8b5cf6', label: 'Nationality' },
              { color: '#52525b', label: 'Driver' },
            ].map(({ color, label }) => (
              <div key={label} className="flex items-center gap-2.5">
                <span className="h-2 w-2 rounded-full flex-shrink-0" style={{ background: color }} />
                <span className="text-zinc-500">{label}</span>
              </div>
            ))}
            <div className="border-t border-white/[0.05] pt-2 mt-1 space-y-1.5">
              <p className="text-[9px] font-semibold uppercase tracking-[0.15em] text-zinc-600 mb-1.5">Edge Types</p>
              {[
                { color: 'rgba(255,255,255,0.3)', label: 'Raced For' },
                { color: '#eab308',               label: 'Teammates' },
                { color: '#10b981',               label: 'Era Link' },
                { color: '#ec4899',               label: 'Wins at Circuit' },
                { color: '#f43f5e',               label: 'Shared Podiums' },
                { color: '#f97316',               label: 'Title Rivals' },
                { color: '#8b5cf6',               label: 'Nationality Link' },
              ].map(({ color, label }) => (
                <div key={label} className="flex items-center gap-2.5">
                  <span className="h-px w-4 flex-shrink-0 rounded-full" style={{ background: color }} />
                  <span className="text-zinc-500">{label}</span>
                </div>
              ))}
            </div>
            <div className="border-t border-white/[0.05] pt-2 mt-1">
              <p className="text-[9px] text-zinc-700 italic">Drag to pin · right-click to release</p>
            </div>
          </div>
        )}
      </div>

      {use3D ? (
        <ForceGraph3D
          ref={graphRef}
          {...commonProps}
          nodeThreeObject={nodeThreeObject}
          nodeThreeObjectExtend={false}
          linkOpacity={0.6}
          enableNodeDrag={true}
          showNavInfo={false}
          rendererConfig={{ antialias: true, alpha: true }}
        />
      ) : (
        <ForceGraph2D
          ref={graphRef}
          {...commonProps}
          nodeCanvasObject={nodeCanvasObject}
          nodePointerAreaPaint={nodePointerAreaPaint}
          enableNodeDrag={true}
          linkDirectionalParticles={(link) => {
            const isAnyHovered = hoveredNodeRef.current !== null || hoveredLinkRef.current !== null;
            if (isAnyHovered) {
              return highlightLinksRef.current.has(link as LinkData) ? 2 : 0;
            }
            return 2;
          }}
          linkDirectionalParticleWidth={(link) => Math.min((link as any).weight / 20, 2)}
          linkDirectionalParticleSpeed={0.004}
          linkDirectionalParticleColor={getEdgeColor as any}
        />
      )}
    </div>
  );
}
