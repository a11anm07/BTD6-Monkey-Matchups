import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Crosshair,
  Maximize2,
  Minus,
  Plus,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { MK_TREES, SYNERGY_KINDS, TOWER_CATEGORIES } from '../data';
import type {
  AnyNode,
  HeroNode,
  MkTree,
  MonkeyKnowledgeNode,
  SynergyEdge,
  TowerCategory,
  TowerNode,
} from '../data/types';
import type { GraphFilterState, GraphPreset } from '../engine/synergyEngine';
import { EntityBadge, StrengthBadge } from './EntityBadge';
import {
  formatCash,
  getNodeAccentColor,
  getNodeCategoryLabel,
  getNodeTreeOrCategoryColor,
  MK_TREE_META,
  PALETTE,
  PRESET_META,
  SYNERGY_KIND_META,
  SYNERGY_STRENGTH_META,
  TOWER_CATEGORY_META,
} from './theme';

interface SynergyGraphProps {
  nodes: AnyNode[];
  edges: SynergyEdge[];
  filterState: GraphFilterState;
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  centerRequest: { nodeId: string; nonce: number } | null;
  onSelectNode: (nodeId: string) => void;
  onSelectEdge: (edgeId: string) => void;
  onClearSelection: () => void;
  onResetFilters: () => void;
  onApplyPreset: (preset: GraphPreset) => void;
  onToggleChimps: () => void;
}

interface PositionedNode {
  node: AnyNode;
  x: number;
  y: number;
  angle: number;
  radius: number;
  ring: 'center' | 'inner' | 'middle' | 'outer';
  markerRadius: number;
  ringIndex: number;
}

interface GuideArc {
  id: string;
  label: string;
  color: string;
  radius: number;
  labelRadius: number;
  startAngle: number;
  endAngle: number;
  dashed?: boolean;
  fullCircle?: boolean;
}

interface GraphLayout {
  positions: Map<string, PositionedNode>;
  guides: GuideArc[];
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
}

const DEG_TO_RAD = Math.PI / 180;

function polar(radius: number, angleRad: number): { x: number; y: number } {
  return {
    x: Math.cos(angleRad) * radius,
    y: Math.sin(angleRad) * radius,
  };
}

function describeArc(
  radius: number,
  startAngle: number,
  endAngle: number,
): string {
  const start = polar(radius, startAngle);
  const end = polar(radius, endAngle);
  const diff = endAngle - startAngle;
  const largeArcFlag = Math.abs(diff) > Math.PI ? 1 : 0;
  const sweepFlag = diff >= 0 ? 1 : 0;
  return `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} A ${radius.toFixed(1)} ${radius.toFixed(1)} 0 ${largeArcFlag} ${sweepFlag} ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
}

function placeOnArc(
  items: AnyNode[],
  radius: number,
  startDeg: number,
  endDeg: number,
  ring: PositionedNode['ring'],
  markerRadius: number,
  out: Map<string, PositionedNode>,
  staggerOuterRadius?: number,
) {
  const count = items.length;
  if (count === 0) return;

  for (let i = 0; i < count; i += 1) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const angleDeg = startDeg + t * (endDeg - startDeg);
    const angle = angleDeg * DEG_TO_RAD;
    const r =
      staggerOuterRadius !== undefined && i % 2 === 1
        ? staggerOuterRadius
        : radius;
    const { x, y } = polar(r, angle);
    out.set(items[i].id, {
      node: items[i],
      x,
      y,
      angle,
      radius: r,
      ring,
      markerRadius,
      ringIndex: i,
    });
  }
}

function placeOnFullRing(
  items: AnyNode[],
  radius: number,
  startDeg: number,
  ring: PositionedNode['ring'],
  markerRadius: number,
  out: Map<string, PositionedNode>,
  staggerOuterRadius?: number,
) {
  const count = items.length;
  if (count === 0) return;
  const step = 360 / count;
  for (let i = 0; i < count; i += 1) {
    const angle = (startDeg + i * step) * DEG_TO_RAD;
    const r =
      staggerOuterRadius !== undefined && i % 2 === 1
        ? staggerOuterRadius
        : radius;
    const { x, y } = polar(r, angle);
    out.set(items[i].id, {
      node: items[i],
      x,
      y,
      angle,
      radius: r,
      ring,
      markerRadius,
      ringIndex: i,
    });
  }
}

function placeMkGroupsProportional(
  mks: MonkeyKnowledgeNode[],
  innerRadius: number,
  outerRadius: number | undefined,
  startOffsetDeg: number,
  out: Map<string, PositionedNode>,
  guides: GuideArc[],
) {
  const byTree = new Map<MkTree, MonkeyKnowledgeNode[]>();
  for (const tree of MK_TREES) {
    const list = mks
      .filter((m) => m.tree === tree)
      .sort((a, b) => a.name.localeCompare(b.name));
    if (list.length > 0) {
      byTree.set(tree, list);
    }
  }

  const activeTrees = Array.from(byTree.keys());
  if (activeTrees.length === 0) return;

  const totalCount = mks.length;
  const gapDeg = activeTrees.length === 1 ? 0 : 8;
  const usableDeg = Math.max(120, 360 - gapDeg * activeTrees.length);

  // Give each tree at least 18 deg so small groups don't bunch up
  const minSlice = Math.min(18, usableDeg / activeTrees.length);
  const extraPool = Math.max(0, usableDeg - minSlice * activeTrees.length);

  let cursor = startOffsetDeg;
  for (const tree of activeTrees) {
    const list = byTree.get(tree)!;
    const sliceDeg = minSlice + (list.length / totalCount) * extraPool;
    const startDeg = cursor + 2;
    const endDeg = cursor + sliceDeg - 2;

    placeOnArc(
      list,
      innerRadius,
      startDeg,
      endDeg,
      'outer',
      8.5,
      out,
      outerRadius,
    );

    const guideRadius = outerRadius ? (innerRadius + outerRadius) / 2 : innerRadius;
    guides.push({
      id: `mk-tree-${tree}`,
      label: MK_TREE_META[tree].label,
      color: MK_TREE_META[tree].hex,
      radius: guideRadius,
      labelRadius: innerRadius - 30,
      startAngle: startDeg * DEG_TO_RAD,
      endAngle: endDeg * DEG_TO_RAD,
      dashed: true,
    });

    cursor += sliceDeg + gapDeg;
  }
}

function placeTowerQuadrants(
  towers: TowerNode[],
  radius: number,
  ring: PositionedNode['ring'],
  out: Map<string, PositionedNode>,
  guides: GuideArc[],
) {
  const quadrantAngles: Record<TowerCategory, [number, number]> = {
    Primary: [190, 260],
    Military: [280, 350],
    Magic: [10, 80],
    Support: [100, 170],
  };

  for (const cat of TOWER_CATEGORIES) {
    const list = towers
      .filter((t) => t.category === cat)
      .sort((a, b) => a.name.localeCompare(b.name));
    if (list.length === 0) continue;
    const [startDeg, endDeg] = quadrantAngles[cat];
    placeOnArc(list, radius, startDeg, endDeg, ring, 12.5, out);
    guides.push({
      id: `tower-cat-${cat}`,
      label: `${cat} Monkeys`,
      color: TOWER_CATEGORY_META[cat].hex,
      radius,
      labelRadius: radius - 32,
      startAngle: startDeg * DEG_TO_RAD,
      endAngle: endDeg * DEG_TO_RAD,
      dashed: false,
    });
  }
}

function computeGraphLayout(
  nodes: AnyNode[],
  edges: SynergyEdge[],
  filterState: GraphFilterState,
): GraphLayout {
  const positions = new Map<string, PositionedNode>();
  const guides: GuideArc[] = [];

  if (nodes.length === 0) {
    return {
      positions,
      guides,
      bounds: { minX: -400, maxX: 400, minY: -300, maxY: 300 },
    };
  }

  // 1. Ego-Isolated Layout
  if (filterState.focusNodeId) {
    const focusNode = nodes.find((n) => n.id === filterState.focusNodeId);
    if (focusNode) {
      positions.set(focusNode.id, {
        node: focusNode,
        x: 0,
        y: 0,
        angle: -Math.PI / 2,
        radius: 0,
        ring: 'center',
        markerRadius: 17,
        ringIndex: 0,
      });

      const directIds = new Set<string>();
      for (const edge of edges) {
        if (edge.sourceId === focusNode.id) directIds.add(edge.targetId);
        if (edge.targetId === focusNode.id) directIds.add(edge.sourceId);
      }

      const others = nodes.filter((n) => n.id !== focusNode.id);
      const hop1 = others.filter((n) => directIds.has(n.id));
      const hop2 = others.filter((n) => !directIds.has(n.id));

      const typeOrder = { hero: 0, tower: 1, mk: 2 } as const;
      hop1.sort(
        (a, b) =>
          typeOrder[a.nodeType] - typeOrder[b.nodeType] ||
          a.name.localeCompare(b.name),
      );
      hop2.sort(
        (a, b) =>
          typeOrder[a.nodeType] - typeOrder[b.nodeType] ||
          a.name.localeCompare(b.name),
      );

      const r1 = Math.max(210, Math.min(350, 150 + hop1.length * 10));
      placeOnFullRing(hop1, r1, -90, 'inner', 12, positions);
      if (hop1.length > 0) {
        guides.push({
          id: 'ego-hop-1',
          label: '1-Hop Neighbors',
          color: '#38BDF8',
          radius: r1,
          labelRadius: r1 - 38,
          startAngle: 0,
          endAngle: Math.PI * 2,
          dashed: true,
          fullCircle: true,
        });
      }

      if (hop2.length > 0) {
        const r2 = r1 + Math.max(190, Math.min(280, 130 + hop2.length * 4));
        const stagger = hop2.length > 36 ? r2 + 75 : undefined;
        placeOnFullRing(hop2, r2, -90, 'outer', 9.5, positions, stagger);
        guides.push({
          id: 'ego-hop-2',
          label: '2-Hop Neighbors',
          color: '#64748B',
          radius: stagger ? r2 + 37 : r2,
          labelRadius: r2 - 42,
          startAngle: 0,
          endAngle: Math.PI * 2,
          dashed: true,
          fullCircle: true,
        });
      }

      return finalizeBounds(positions, guides);
    }
  }

  const heroes = nodes
    .filter((n): n is HeroNode => n.nodeType === 'hero')
    .sort((a, b) => a.name.localeCompare(b.name));
  const towers = nodes
    .filter((n): n is TowerNode => n.nodeType === 'tower')
    .sort((a, b) => a.name.localeCompare(b.name));
  const mks = nodes
    .filter((n): n is MonkeyKnowledgeNode => n.nodeType === 'mk')
    .sort((a, b) => a.name.localeCompare(b.name));

  // 2. Focused Preset Layouts
  if (filterState.preset === 'heroes-mk' && towers.length === 0) {
    placeOnFullRing(heroes, 215, -90, 'inner', 13.5, positions);
    if (heroes.length > 0) {
      guides.push({
        id: 'heroes-ring',
        label: 'Heroes',
        color: PALETTE.hero,
        radius: 215,
        labelRadius: 173,
        startAngle: 0,
        endAngle: Math.PI * 2,
        dashed: false,
        fullCircle: true,
      });
    }
    const heavyStagger = mks.length > 34;
    const mildStagger = mks.length > 16;
    placeMkGroupsProportional(
      mks,
      heavyStagger ? 445 : 470,
      heavyStagger ? 535 : mildStagger ? 520 : undefined,
      -90,
      positions,
      guides,
    );
    return finalizeBounds(positions, guides);
  }

  if (filterState.preset === 'heroes-towers' && mks.length === 0) {
    placeOnFullRing(heroes, 210, -90, 'inner', 13.5, positions);
    if (heroes.length > 0) {
      guides.push({
        id: 'heroes-ring',
        label: 'Heroes',
        color: PALETTE.hero,
        radius: 210,
        labelRadius: 168,
        startAngle: 0,
        endAngle: Math.PI * 2,
        fullCircle: true,
      });
    }
    placeTowerQuadrants(towers, 440, 'middle', positions, guides);
    return finalizeBounds(positions, guides);
  }

  if (filterState.preset === 'towers-mk' && heroes.length === 0) {
    placeTowerQuadrants(towers, 320, 'inner', positions, guides);
    const useStagger = mks.length > 36;
    placeMkGroupsProportional(
      mks,
      useStagger ? 595 : 580,
      useStagger ? 690 : undefined,
      180,
      positions,
      guides,
    );
    return finalizeBounds(positions, guides);
  }

  if (filterState.preset === 'tower-combos' && heroes.length === 0 && mks.length === 0) {
    placeTowerQuadrants(towers, 345, 'middle', positions, guides);
    return finalizeBounds(positions, guides);
  }

  if (filterState.preset === 'paragons') {
    const innerEntities: AnyNode[] = [...heroes, ...mks];
    if (innerEntities.length > 0) {
      const innerR = Math.max(195, Math.min(255, 145 + innerEntities.length * 10));
      placeOnFullRing(
        innerEntities,
        innerR,
        -90,
        'inner',
        12,
        positions,
      );
      guides.push({
        id: 'paragon-support-ring',
        label: 'Paragon MK & Heroes',
        color: '#EAB308',
        radius: innerR,
        labelRadius: innerR - 38,
        startAngle: 0,
        endAngle: Math.PI * 2,
        dashed: true,
        fullCircle: true,
      });
    }
    if (towers.length > 0) {
      const outerR = innerEntities.length > 0 ? 430 : 300;
      placeOnFullRing(towers, outerR, -90, 'middle', 14, positions);
      guides.push({
        id: 'paragon-towers-ring',
        label: 'Paragon Monkeys',
        color: '#F59E0B',
        radius: outerR,
        labelRadius: outerR - 42,
        startAngle: 0,
        endAngle: Math.PI * 2,
        fullCircle: true,
      });
    }
    return finalizeBounds(positions, guides);
  }

  // 3. Full Atlas (3-ring orbital layout)
  const hasHeroes = heroes.length > 0;
  const hasTowers = towers.length > 0;
  const hasMks = mks.length > 0;

  if (hasHeroes) {
    placeOnFullRing(heroes, 250, -90, 'inner', 13.5, positions);
    guides.push({
      id: 'atlas-heroes-ring',
      label: 'Heroes',
      color: PALETTE.hero,
      radius: 250,
      labelRadius: 208,
      startAngle: 0,
      endAngle: Math.PI * 2,
      fullCircle: true,
    });
  }

  if (hasTowers) {
    const towerRadius = hasHeroes ? 510 : 350;
    placeTowerQuadrants(towers, towerRadius, 'middle', positions, guides);
  }

  if (hasMks) {
    const innerMkR = hasTowers ? 790 : hasHeroes ? 460 : 380;
    const staggerMkR = mks.length > 42 ? innerMkR + 100 : undefined;
    placeMkGroupsProportional(mks, innerMkR, staggerMkR, 180, positions, guides);
  }

  return finalizeBounds(positions, guides);
}

function finalizeBounds(
  positions: Map<string, PositionedNode>,
  guides: GuideArc[],
): GraphLayout {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const p of positions.values()) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }

  if (!Number.isFinite(minX)) {
    minX = -400;
    maxX = 400;
    minY = -300;
    maxY = 300;
  }

  const padding = 145;
  return {
    positions,
    guides,
    bounds: {
      minX: minX - padding,
      maxX: maxX + padding,
      minY: minY - padding,
      maxY: maxY + padding,
    },
  };
}

function getEdgePath(
  src: PositionedNode,
  tgt: PositionedNode,
  edgeIndexInPair: number,
  pairTotal: number,
): string {
  const dx = tgt.x - src.x;
  const dy = tgt.y - src.y;
  const dist = Math.hypot(dx, dy) || 1;
  const mx = (src.x + tgt.x) / 2;
  const my = (src.y + tgt.y) / 2;

  // Curve inward toward origin for same-ring edges, gentle perpendicular bow otherwise
  const nx = -dy / dist;
  const ny = dx / dist;

  let bend = 0;
  if (pairTotal > 1) {
    const offsetIndex = edgeIndexInPair - (pairTotal - 1) / 2;
    bend = offsetIndex * Math.min(48, Math.max(22, dist * 0.12));
  } else if (src.ring === tgt.ring && src.ring !== 'center') {
    // Pull gently toward origin so chords look architectural
    const cx = mx * 0.72;
    const cy = my * 0.72;
    return `M ${src.x.toFixed(1)} ${src.y.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${tgt.x.toFixed(1)} ${tgt.y.toFixed(1)}`;
  } else {
    bend = Math.min(34, dist * 0.08);
  }

  const cx = mx + nx * bend;
  const cy = my + ny * bend;
  return `M ${src.x.toFixed(1)} ${src.y.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${tgt.x.toFixed(1)} ${tgt.y.toFixed(1)}`;
}

export function SynergyGraph({
  nodes,
  edges,
  filterState,
  selectedNodeId,
  selectedEdgeId,
  centerRequest,
  onSelectNode,
  onSelectEdge,
  onClearSelection,
  onResetFilters,
  onApplyPreset,
  onToggleChimps,
}: SynergyGraphProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState({ width: 1000, height: 700 });
  const [transform, setTransform] = useState({ x: 500, y: 350, scale: 0.45 });
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const [legendOpen, setLegendOpen] = useState(false);

  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  }>({ active: false, startX: 0, startY: 0, originX: 0, originY: 0, moved: false });

  const layout = useMemo(
    () => computeGraphLayout(nodes, edges, filterState),
    [nodes, edges, filterState],
  );

  // Measure container cleanly
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setViewport({ width: rect.width, height: rect.height });
      }
    };
    updateSize();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateSize);
      observer.observe(el);
      return () => observer.disconnect();
    }
    return undefined;
  }, []);

  const fitView = useCallback(() => {
    const { minX, maxX, minY, maxY } = layout.bounds;
    const graphW = Math.max(200, maxX - minX);
    const graphH = Math.max(200, maxY - minY);
    const scaleX = (viewport.width - 40) / graphW;
    const scaleY = (viewport.height - 40) / graphH;
    const nextScale = Math.max(0.2, Math.min(1.65, Math.min(scaleX, scaleY)));
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;
    setTransform({
      scale: nextScale,
      x: viewport.width / 2 - centerX * nextScale,
      y: viewport.height / 2 - centerY * nextScale,
    });
  }, [layout.bounds, viewport.height, viewport.width]);

  const centerOnNode = useCallback(
    (nodeId: string, targetScale?: number) => {
      const pos = layout.positions.get(nodeId);
      if (!pos) return;
      setTransform((prev) => {
        const nextScale = targetScale ?? Math.max(prev.scale, 1.05);
        return {
          scale: nextScale,
          x: viewport.width / 2 - pos.x * nextScale,
          y: viewport.height / 2 - pos.y * nextScale,
        };
      });
    },
    [layout.positions, viewport.height, viewport.width],
  );

  // Auto-fit when major structural parameters or viewport change
  useEffect(() => {
    fitView();
  }, [
    fitView,
    filterState.preset,
    filterState.focusNodeId,
    filterState.hopDepth,
    filterState.chimpsMode,
  ]);

  // Center when TopBar search requests centering on a node
  useEffect(() => {
    if (centerRequest) {
      centerOnNode(centerRequest.nodeId, 1.15);
    }
  }, [centerRequest, centerOnNode]);

  // Adjacency & degree lookup for hover/selection highlighting
  const { adjacency, degreeMap, pairGrouping } = useMemo(() => {
    const adj = new Map<string, Set<string>>();
    const deg = new Map<string, number>();
    const pairCounts = new Map<string, number>();
    const edgePairIndex = new Map<string, { idx: number; total: number }>();

    for (const edge of edges) {
      if (!adj.has(edge.sourceId)) adj.set(edge.sourceId, new Set());
      if (!adj.has(edge.targetId)) adj.set(edge.targetId, new Set());
      adj.get(edge.sourceId)!.add(edge.targetId);
      adj.get(edge.targetId)!.add(edge.sourceId);
      deg.set(edge.sourceId, (deg.get(edge.sourceId) ?? 0) + 1);
      deg.set(edge.targetId, (deg.get(edge.targetId) ?? 0) + 1);

      const pk =
        edge.sourceId < edge.targetId
          ? `${edge.sourceId}||${edge.targetId}`
          : `${edge.targetId}||${edge.sourceId}`;
      pairCounts.set(pk, (pairCounts.get(pk) ?? 0) + 1);
    }

    const seenPerPair = new Map<string, number>();
    for (const edge of edges) {
      const pk =
        edge.sourceId < edge.targetId
          ? `${edge.sourceId}||${edge.targetId}`
          : `${edge.targetId}||${edge.sourceId}`;
      const idx = seenPerPair.get(pk) ?? 0;
      seenPerPair.set(pk, idx + 1);
      edgePairIndex.set(edge.id, { idx, total: pairCounts.get(pk) ?? 1 });
    }

    return { adjacency: adj, degreeMap: deg, pairGrouping: edgePairIndex };
  }, [edges]);

  const activeHighlightNodeId = hoveredNodeId ?? selectedNodeId;
  const activeHighlightEdge = useMemo(() => {
    const id = hoveredEdgeId ?? selectedEdgeId;
    return id ? edges.find((e) => e.id === id) ?? null : null;
  }, [edges, hoveredEdgeId, selectedEdgeId]);

  const highlightedNodeIds = useMemo(() => {
    if (hoveredNodeId) {
      const set = new Set<string>([hoveredNodeId]);
      const neighbors = adjacency.get(hoveredNodeId);
      if (neighbors) {
        for (const n of neighbors) set.add(n);
      }
      return set;
    }
    if (activeHighlightEdge) {
      return new Set<string>([
        activeHighlightEdge.sourceId,
        activeHighlightEdge.targetId,
      ]);
    }
    if (selectedNodeId) {
      const set = new Set<string>([selectedNodeId]);
      const neighbors = adjacency.get(selectedNodeId);
      if (neighbors) {
        for (const n of neighbors) set.add(n);
      }
      return set;
    }
    return null;
  }, [activeHighlightEdge, adjacency, hoveredNodeId, selectedNodeId]);

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const pointerX = e.clientX - rect.left;
    const pointerY = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.14 : 0.88;

    setTransform((prev) => {
      const nextScale = Math.max(0.18, Math.min(4.5, prev.scale * factor));
      const ratio = nextScale / prev.scale;
      return {
        scale: nextScale,
        x: pointerX - (pointerX - prev.x) * ratio,
        y: pointerY - (pointerY - prev.y) * ratio,
      };
    });
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      originX: transform.x,
      originY: transform.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (rect) {
      setTooltipPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    }
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.hypot(dx, dy) > 4) {
      dragRef.current.moved = true;
    }
    if (dragRef.current.moved) {
      setTransform((prev) => ({
        ...prev,
        x: dragRef.current.originX + dx,
        y: dragRef.current.originY + dy,
      }));
    }
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const zoomBy = (factor: number) => {
    const cx = viewport.width / 2;
    const cy = viewport.height / 2;
    setTransform((prev) => {
      const nextScale = Math.max(0.18, Math.min(4.5, prev.scale * factor));
      const ratio = nextScale / prev.scale;
      return {
        scale: nextScale,
        x: cx - (cx - prev.x) * ratio,
        y: cy - (cy - prev.y) * ratio,
      };
    });
  };

  const showMkLabelsByDefault =
    transform.scale >= 1.12 ||
    nodes.length <= 65 ||
    filterState.focusNodeId !== null ||
    filterState.preset === 'heroes-mk' ||
    filterState.preset === 'paragons';

  const hoveredNode = hoveredNodeId
    ? layout.positions.get(hoveredNodeId)?.node ?? null
    : null;

  const showChimpsMkBanner =
    filterState.chimpsMode &&
    edges.length === 0 &&
    (filterState.preset === 'heroes-mk' || filterState.preset === 'towers-mk');

  const activePresetLabel =
    PRESET_META.find((p) => p.id === filterState.preset)?.label ?? 'All Entities';

  if (nodes.length === 0) {
    return (
      <div className="relative flex-1 h-full flex items-center justify-center bg-[#0B1120] p-6">
        <div className="max-w-md w-full rounded-xl border border-[#334155] bg-[#111827] p-6 text-center space-y-3 shadow-xl">
          <div className="text-sm font-semibold text-slate-100">
            No entities match the current filters
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            {filterState.chimpsMode
              ? 'CHIMPS Mode hides all Monkey Knowledge nodes and non-CHIMPS synergies. Try switching presets or enabling Heroes/Monkeys.'
              : 'Adjust the sidebar filters or reset all filters to view the full BTD6 Synergy Atlas.'}
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex items-center gap-1.5 rounded-md border border-cyan-500/50 bg-cyan-500/15 px-3.5 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Filters</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      data-testid="synergy-graph-canvas"
      data-preset={filterState.preset}
      className="relative flex-1 h-full overflow-hidden bg-[#0B1120] select-none"
    >
      {/* Subtle tactical background radial glow */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, rgba(30,41,59,0.42) 0%, rgba(11,17,32,0) 70%)',
        }}
      />

      <svg
        className="w-full h-full cursor-grab active:cursor-grabbing"
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          handlePointerUp();
          setHoveredNodeId(null);
          setHoveredEdgeId(null);
        }}
        onClick={() => {
          if (!dragRef.current.moved) {
            onClearSelection();
          }
        }}
        role="img"
        aria-label="BTD6 Synergy Network Graph"
      >
        <defs>
          {SYNERGY_KINDS.map((kind) => (
            <marker
              key={kind}
              id={`arrow-${kind}`}
              viewBox="0 0 10 10"
              refX="14"
              refY="5"
              markerWidth="5.5"
              markerHeight="5.5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill={SYNERGY_KIND_META[kind].hex} />
            </marker>
          ))}
        </defs>

        <g
          transform={`translate(${transform.x.toFixed(1)}, ${transform.y.toFixed(1)}) scale(${transform.scale.toFixed(4)})`}
        >
          {/* Architectural Ring & Quadrant Guide Arcs */}
          <g className="pointer-events-none">
            {layout.guides.map((guide) => {
              const midAngle = guide.fullCircle
                ? -Math.PI / 2
                : (guide.startAngle + guide.endAngle) / 2;
              const cosM = Math.cos(midAngle);
              const sinM = Math.sin(midAngle);
              const labelPos = polar(guide.labelRadius, midAngle);
              const guideAnchor = guide.fullCircle
                ? 'middle'
                : cosM > 0.28
                  ? 'end'
                  : cosM < -0.28
                    ? 'start'
                    : 'middle';
              const yOffset =
                !guide.fullCircle && Math.abs(sinM) > 0.85
                  ? sinM < 0
                    ? 8
                    : -8
                  : 0;
              const pillW = Math.max(58, guide.label.length * 7.4 + 18);
              const pillH = 20;
              const pillX =
                guideAnchor === 'start'
                  ? labelPos.x - 8
                  : guideAnchor === 'end'
                    ? labelPos.x - pillW + 8
                    : labelPos.x - pillW / 2;
              const pillY = labelPos.y + yOffset - pillH / 2;

              return (
                <g key={guide.id}>
                  {guide.fullCircle ? (
                    <circle
                      cx={0}
                      cy={0}
                      r={guide.radius}
                      fill="none"
                      stroke={guide.color}
                      strokeOpacity={0.22}
                      strokeWidth={1.25}
                      strokeDasharray={guide.dashed ? '6 6' : undefined}
                    />
                  ) : (
                    <path
                      d={describeArc(guide.radius, guide.startAngle, guide.endAngle)}
                      fill="none"
                      stroke={guide.color}
                      strokeOpacity={0.28}
                      strokeWidth={1.6}
                      strokeDasharray={guide.dashed ? '6 5' : undefined}
                    />
                  )}
                  <rect
                    x={pillX}
                    y={pillY}
                    width={pillW}
                    height={pillH}
                    rx={5}
                    fill="#0B1120"
                    fillOpacity={0.88}
                    stroke={guide.color}
                    strokeOpacity={0.28}
                    strokeWidth={1}
                  />
                  <text
                    x={labelPos.x}
                    y={labelPos.y + yOffset}
                    fill={guide.color}
                    fillOpacity={0.92}
                    stroke="#0B1120"
                    strokeWidth={4}
                    strokeLinejoin="round"
                    paintOrder="stroke"
                    fontSize={11}
                    fontWeight={700}
                    textAnchor={guideAnchor}
                    dominantBaseline="central"
                    letterSpacing="0.08em"
                    className="uppercase"
                  >
                    {guide.label}
                  </text>
                </g>
              );
            })}
          </g>

          {/* Curved Bézier Synergy Edges */}
          <g>
            {edges.map((edge) => {
              const src = layout.positions.get(edge.sourceId);
              const tgt = layout.positions.get(edge.targetId);
              if (!src || !tgt) return null;

              const grouping = pairGrouping.get(edge.id) ?? { idx: 0, total: 1 };
              const pathD = getEdgePath(src, tgt, grouping.idx, grouping.total);
              const kindHex = SYNERGY_KIND_META[edge.kind].hex;
              const strengthMeta = SYNERGY_STRENGTH_META[edge.strength];

              const isDirectlySelected = edge.id === selectedEdgeId;
              const isDirectlyHovered = edge.id === hoveredEdgeId;
              const touchesActiveNode =
                activeHighlightNodeId !== null &&
                (edge.sourceId === activeHighlightNodeId ||
                  edge.targetId === activeHighlightNodeId);

              const isEmphasized =
                isDirectlySelected || isDirectlyHovered || touchesActiveNode;
              const isDimmed =
                !isEmphasized &&
                (hoveredNodeId !== null ||
                  hoveredEdgeId !== null ||
                  selectedNodeId !== null ||
                  selectedEdgeId !== null);

              const densityFactor = edges.length > 260 ? 0.65 : 1;
              const opacity = isEmphasized
                ? 0.96
                : isDimmed
                  ? 0.07
                  : strengthMeta.defaultOpacity * densityFactor;
              const strokeWidth = isEmphasized
                ? strengthMeta.strokeWidth + 1.15
                : strengthMeta.strokeWidth;

              const showArrow =
                isEmphasized && edge.direction === 'source-buffs-target';

              return (
                <g key={edge.id}>
                  <path
                    d={pathD}
                    fill="none"
                    stroke={kindHex}
                    strokeWidth={strokeWidth}
                    strokeOpacity={opacity}
                    strokeDasharray={edge.isClassWideMk ? '5 4' : undefined}
                    markerEnd={showArrow ? `url(#arrow-${edge.kind})` : undefined}
                    className="pointer-events-none transition-opacity duration-150"
                  />
                  {/* Thick transparent hit path for effortless edge clicking */}
                  <path
                    d={pathD}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={12}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredEdgeId(edge.id)}
                    onMouseLeave={() => setHoveredEdgeId(null)}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!dragRef.current.moved) {
                        onSelectEdge(edge.id);
                      }
                    }}
                  />
                </g>
              );
            })}
          </g>

          {/* Entity Nodes */}
          <g>
            {nodes.map((node) => {
              const pos = layout.positions.get(node.id);
              if (!pos) return null;

              const isSelected = node.id === selectedNodeId;
              const isHovered = node.id === hoveredNodeId;
              const isHighlighted =
                highlightedNodeIds === null || highlightedNodeIds.has(node.id);
              const opacity = isHighlighted ? 1 : 0.1;

              const accent = getNodeAccentColor(node);
              const treeOrCatColor = getNodeTreeOrCategoryColor(node);
              const r = pos.markerRadius;

              const showLabel =
                node.nodeType !== 'mk' ||
                showMkLabelsByDefault ||
                isSelected ||
                isHovered ||
                (highlightedNodeIds !== null && highlightedNodeIds.has(node.id));

              // Radial outward label placement with pole divergence to prevent overlaps
              const isCenter = pos.ring === 'center';
              const cosA = Math.cos(pos.angle);
              const sinA = Math.sin(pos.angle);
              const labelOffset = r + (node.nodeType === 'mk' ? 12 : 13);
              const nearPole = !isCenter && Math.abs(sinA) > 0.78;

              let labelX = 0;
              let labelY = r + 18;
              let textAnchor: 'start' | 'end' | 'middle' = 'middle';
              let dominantBaseline: 'hanging' | 'auto' | 'central' = 'hanging';

              if (!isCenter) {
                if (nearPole) {
                  if (Math.abs(cosA) < 0.04) {
                    textAnchor = 'middle';
                    labelX = 0;
                    labelY = sinA < 0 ? -(r + 14) : r + 14;
                    dominantBaseline = sinA < 0 ? 'auto' : 'hanging';
                  } else {
                    const poleDyBoost =
                      pos.ring === 'outer' && pos.ringIndex % 2 === 1 ? 8 : 0;
                    textAnchor = cosA >= 0 ? 'start' : 'end';
                    labelX = cosA * labelOffset + (cosA >= 0 ? 5 : -5);
                    labelY = sinA * (labelOffset + poleDyBoost);
                    dominantBaseline = sinA < 0 ? 'auto' : 'hanging';
                  }
                } else {
                  textAnchor =
                    cosA > 0.18 ? 'start' : cosA < -0.18 ? 'end' : 'middle';
                  labelX = cosA * labelOffset;
                  labelY = sinA * labelOffset;
                  dominantBaseline = 'central';
                }
              }

              return (
                <g
                  key={node.id}
                  data-node-id={node.id}
                  data-node-type={node.nodeType}
                  transform={`translate(${pos.x.toFixed(1)}, ${pos.y.toFixed(1)})`}
                  opacity={opacity}
                  className="cursor-pointer transition-opacity duration-150"
                  onMouseEnter={() => setHoveredNodeId(node.id)}
                  onMouseLeave={() => setHoveredNodeId(null)}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!dragRef.current.moved) {
                      onSelectNode(node.id);
                    }
                  }}
                >
                  {/* Selection / Hover Halo */}
                  {(isSelected || isHovered) && (
                    <circle
                      r={r + 6}
                      fill="none"
                      stroke={isSelected ? '#38BDF8' : accent}
                      strokeWidth={isSelected ? 2.4 : 1.6}
                      strokeOpacity={0.9}
                    />
                  )}

                  {/* Distinct Marker Geometry per Entity Type */}
                  {node.nodeType === 'hero' ? (
                    <polygon
                      points={`0,${-r - 1.5} ${r + 1},0 0,${r + 1.5} ${-r - 1},0`}
                      fill="#111827"
                      stroke={PALETTE.hero}
                      strokeWidth={isSelected ? 2.8 : 2}
                    />
                  ) : node.nodeType === 'tower' ? (
                    <circle
                      r={r}
                      fill="#111827"
                      stroke={accent}
                      strokeWidth={isSelected ? 2.8 : 2}
                    />
                  ) : (
                    <rect
                      x={-r}
                      y={-r}
                      width={r * 2}
                      height={r * 2}
                      rx={3}
                      fill="#111827"
                      stroke={PALETTE.mk}
                      strokeWidth={isSelected ? 2.4 : 1.4}
                    />
                  )}

                  {/* Inner Core Dot */}
                  <circle
                    r={node.nodeType === 'mk' ? 3.2 : 4.2}
                    fill={treeOrCatColor}
                  />

                  {/* Paragon Gold Crown Dot */}
                  {node.nodeType === 'tower' && node.paragonName && (
                    <circle
                      cx={r * 0.72}
                      cy={-r * 0.72}
                      r={3.2}
                      fill="#EAB308"
                      stroke="#0B1120"
                      strokeWidth={1}
                    />
                  )}

                  {/* Crisp Label */}
                  {showLabel && (
                    <text
                      x={labelX}
                      y={labelY}
                      textAnchor={textAnchor}
                      dominantBaseline={dominantBaseline}
                      fontSize={node.nodeType === 'mk' ? 10 : 11.5}
                      fontWeight={isSelected || isHovered ? 700 : 600}
                      fill={
                        isSelected || isHovered
                          ? '#F8FAFC'
                          : node.nodeType === 'mk'
                            ? '#CBD5E1'
                            : '#E2E8F0'
                      }
                      stroke="#0B1120"
                      strokeWidth={3.5}
                      strokeLinejoin="round"
                      paintOrder="stroke"
                      className="pointer-events-none"
                    >
                      {node.name}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        </g>
      </svg>

      {/* Floating Banner Pill when CHIMPS Mode leaves MK-only preset with 0 edges */}
      {showChimpsMkBanner && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-4">
          <div
            data-testid="chimps-mk-preset-banner"
            className="pointer-events-auto max-w-md w-full rounded-xl border border-amber-500/45 bg-[#111827]/95 backdrop-blur-md px-4 py-3.5 shadow-2xl text-center space-y-2.5"
          >
            <div className="inline-flex items-center justify-center gap-1.5 text-xs font-bold text-amber-200">
              <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Monkey Knowledge is disabled in CHIMPS Mode</span>
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              The <span className="font-semibold text-slate-100">{activePresetLabel}</span>{' '}
              lens has 0 active synergies while CHIMPS Mode hides Monkey Knowledge.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => onApplyPreset('heroes-towers')}
                className="rounded-md border border-cyan-500/55 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-semibold text-cyan-100 hover:bg-cyan-500/25 transition-colors cursor-pointer"
              >
                Heroes ↔ Monkeys
              </button>
              <button
                type="button"
                onClick={() => onApplyPreset('all')}
                className="rounded-md border border-[#334155] bg-[#1E293B] px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-slate-500 hover:text-white transition-colors cursor-pointer"
              >
                All Entities
              </button>
              <button
                type="button"
                onClick={onToggleChimps}
                className="rounded-md border border-rose-500/50 bg-rose-500/15 px-2.5 py-1 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/25 transition-colors cursor-pointer"
              >
                Turn Off CHIMPS
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Node Hover Tooltip */}
      {hoveredNode && (
        <div
          className="pointer-events-none absolute z-30 max-w-xs rounded-lg border border-[#334155] bg-[#111827]/95 px-3 py-2.5 shadow-2xl backdrop-blur-sm space-y-1.5"
          style={{
            left: Math.min(viewport.width - 260, Math.max(12, tooltipPos.x + 16)),
            top: Math.min(viewport.height - 130, Math.max(12, tooltipPos.y + 16)),
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <EntityBadge node={hoveredNode} size="sm" />
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {getNodeCategoryLabel(hoveredNode)}
            </span>
          </div>
          <div className="flex items-center flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-300 tabular-nums">
            {hoveredNode.nodeType === 'hero' && (
              <>
                <span>Cost: {formatCash(hoveredNode.baseCost)}</span>
                <span>XP: {hoveredNode.xpSpeed}</span>
              </>
            )}
            {hoveredNode.nodeType === 'tower' && (
              <>
                <span>Cost: {formatCash(hoveredNode.baseCost)}</span>
                {hoveredNode.paragonName && (
                  <span className="text-yellow-300 font-medium">★ Paragon</span>
                )}
              </>
            )}
            {hoveredNode.nodeType === 'mk' && (
              <>
                <span>{hoveredNode.mkPointsCost} MK pt</span>
                {hoveredNode.monkeyMoneyCost > 0 && (
                  <span>{hoveredNode.monkeyMoneyCost} MM</span>
                )}
              </>
            )}
            <span className="text-emerald-300 font-semibold">
              {degreeMap.get(hoveredNode.id) ?? 0} visible synergies
            </span>
          </div>
        </div>
      )}

      {/* Floating Edge Hover Tooltip */}
      {!hoveredNode && hoveredEdgeId && activeHighlightEdge && (
        <div
          className="pointer-events-none absolute z-30 max-w-xs rounded-lg border border-[#334155] bg-[#111827]/95 px-3 py-2 shadow-2xl backdrop-blur-sm space-y-1"
          style={{
            left: Math.min(viewport.width - 270, Math.max(12, tooltipPos.x + 16)),
            top: Math.min(viewport.height - 110, Math.max(12, tooltipPos.y + 16)),
          }}
        >
          <div className="flex items-center gap-1.5">
            <StrengthBadge strength={activeHighlightEdge.strength} size="xs" />
            <span className="text-xs font-semibold text-slate-100 truncate">
              {activeHighlightEdge.title}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 line-clamp-2">
            {activeHighlightEdge.mechanism}
          </p>
        </div>
      )}

      {/* Bottom-Left Collapsible Legend Pill */}
      <div className="absolute bottom-3.5 left-3.5 z-20">
        <div className="rounded-lg border border-[#334155] bg-[#111827]/95 backdrop-blur-sm shadow-xl overflow-hidden">
          <button
            type="button"
            onClick={() => setLegendOpen((v) => !v)}
            className="w-full flex items-center justify-between gap-2 px-3 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-[#1E293B] transition-colors cursor-pointer"
          >
            <span>Atlas Legend</span>
            {legendOpen ? (
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
            )}
          </button>
          {legendOpen && (
            <div className="px-3 pb-2.5 pt-1 border-t border-[#334155] space-y-2.5 text-[11px] max-w-xs">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Node Rings
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rotate-45 inline-block border border-rose-500 bg-rose-500/30" />
                    Heroes
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full inline-block bg-blue-500" />
                    Primary
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full inline-block bg-green-500" />
                    Military
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full inline-block bg-purple-500" />
                    Magic
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full inline-block bg-amber-500" />
                    Support
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm inline-block border border-cyan-400 bg-cyan-500/30" />
                    Monkey Knowledge
                  </span>
                </div>
              </div>
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Synergy Edges
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-slate-300">
                  {SYNERGY_KINDS.map((kind) => (
                    <span key={kind} className="flex items-center gap-1.5">
                      <span
                        className="w-3 h-0.5 inline-block rounded-full"
                        style={{ backgroundColor: SYNERGY_KIND_META[kind].hex }}
                      />
                      {SYNERGY_KIND_META[kind].label}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom-Right Floating Zoom & Viewport Controls */}
      <div className="absolute bottom-3.5 right-3.5 z-20 flex items-center gap-1 rounded-lg border border-[#334155] bg-[#111827]/95 p-1 backdrop-blur-sm shadow-xl">
        <button
          type="button"
          onClick={() => zoomBy(1.25)}
          aria-label="Zoom in"
          title="Zoom in"
          className="w-7 h-7 rounded border border-transparent hover:border-[#334155] hover:bg-[#1E293B] text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => zoomBy(0.8)}
          aria-label="Zoom out"
          title="Zoom out"
          className="w-7 h-7 rounded border border-transparent hover:border-[#334155] hover:bg-[#1E293B] text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <div className="w-px h-4 bg-[#334155] mx-0.5" />
        <button
          type="button"
          onClick={fitView}
          aria-label="Fit view"
          title="Fit graph to view"
          className="inline-flex items-center gap-1 rounded px-2 h-7 text-[11px] font-medium text-slate-300 hover:text-white hover:bg-[#1E293B] transition-colors cursor-pointer"
        >
          <Maximize2 className="w-3 h-3" />
          <span>Fit View</span>
        </button>
        <button
          type="button"
          disabled={!selectedNodeId || !layout.positions.has(selectedNodeId)}
          onClick={() => {
            if (selectedNodeId) centerOnNode(selectedNodeId, 1.2);
          }}
          aria-label="Center selected"
          title="Center on selected entity"
          className="inline-flex items-center gap-1 rounded px-2 h-7 text-[11px] font-medium text-slate-300 hover:text-white hover:bg-[#1E293B] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          <Crosshair className="w-3 h-3" />
          <span>Center Selected</span>
        </button>
      </div>
    </div>
  );
}
