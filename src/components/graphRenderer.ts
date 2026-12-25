import { MK_TREES, TOWER_CATEGORIES } from '../data';
import type {
  AnyNode,
  HeroNode,
  MkTree,
  MonkeyKnowledgeNode,
  SynergyEdge,
  TowerCategory,
  TowerNode,
} from '../data/types';
import type { GraphFilterState } from '../engine/synergyEngine';
import {
  getNodeAccentColor,
  getNodeTreeOrCategoryColor,
  MK_TREE_META,
  PALETTE,
  SYNERGY_KIND_META,
  SYNERGY_STRENGTH_META,
  TOWER_CATEGORY_META,
} from './theme';

export interface ViewportTransform {
  x: number;
  y: number;
  scale: number;
}

export interface PositionedNode {
  node: AnyNode;
  x: number;
  y: number;
  angle: number;
  radius: number;
  ring: 'center' | 'inner' | 'middle' | 'outer';
  markerRadius: number;
  ringIndex: number;
}

export interface GuideArc {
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

export interface GraphLayout {
  positions: Map<string, PositionedNode>;
  guides: GuideArc[];
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
}

export interface PreparedGuide {
  guide: GuideArc;
  midAngle: number;
  labelX: number;
  labelY: number;
  textAlign: CanvasTextAlign;
  pillX: number;
  pillY: number;
  pillW: number;
  pillH: number;
  upperLabel: string;
}

export interface PreparedNode {
  id: string;
  node: AnyNode;
  x: number;
  y: number;
  r: number;
  ring: PositionedNode['ring'];
  accent: string;
  treeOrCatColor: string;
  labelX: number;
  labelY: number;
  textAlign: CanvasTextAlign;
  textBaseline: CanvasTextBaseline;
  isHero: boolean;
  isTower: boolean;
  isMk: boolean;
  hasParagon: boolean;
}

export interface EdgeArrow {
  tipX: number;
  tipY: number;
  leftX: number;
  leftY: number;
  rightX: number;
  rightY: number;
}

export interface PreparedEdge {
  id: string;
  edge: SynergyEdge;
  srcX: number;
  srcY: number;
  cx: number;
  cy: number;
  tgtX: number;
  tgtY: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  color: string;
  strokeWidth: number;
  defaultOpacity: number;
  dashed: boolean;
  arrow: EdgeArrow | null;
}

export interface EdgeBucket {
  key: string;
  color: string;
  strokeWidth: number;
  opacity: number;
  dashed: boolean;
  edges: PreparedEdge[];
  path: Path2D | null;
}

export interface PreparedGraphData {
  layout: GraphLayout;
  guides: PreparedGuide[];
  nodes: PreparedNode[];
  nodeById: Map<string, PreparedNode>;
  edges: PreparedEdge[];
  edgeById: Map<string, PreparedEdge>;
  edgesByNodeId: Map<string, PreparedEdge[]>;
  edgeBuckets: EdgeBucket[];
  adjacency: Map<string, Set<string>>;
  degreeMap: Map<string, number>;
  densityFactor: number;
}

export interface EdgeCache {
  canvas: HTMLCanvasElement;
  minX: number;
  minY: number;
  width: number;
  height: number;
  scale: number;
}

export type HitTestResult =
  | { type: 'node'; id: string }
  | { type: 'edge'; id: string }
  | null;

export interface RenderFrameOptions {
  data: PreparedGraphData;
  edgeCache: EdgeCache | null;
  transform: ViewportTransform;
  viewportWidth: number;
  viewportHeight: number;
  dpr: number;
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  hoveredNodeId: string | null;
  hoveredEdgeId: string | null;
  forceShowMkLabels: boolean;
}

export const MIN_SCALE = 0.18;
export const MAX_SCALE = 4.5;

const DEG_TO_RAD = Math.PI / 180;
const MAX_CACHE_DIM = 2400;
const FONT_FAMILY =
  'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
const GUIDE_FONT = `700 11px ${FONT_FAMILY}`;
const NODE_FONT_NORMAL = `600 11.5px ${FONT_FAMILY}`;
const NODE_FONT_ACTIVE = `700 11.5px ${FONT_FAMILY}`;
const MK_FONT_NORMAL = `600 10px ${FONT_FAMILY}`;
const MK_FONT_ACTIVE = `700 10px ${FONT_FAMILY}`;
const DASH_EDGE: number[] = [5, 4];
const DASH_GUIDE_CIRCLE: number[] = [6, 6];
const DASH_GUIDE_ARC: number[] = [6, 5];
const DASH_EMPTY: number[] = [];

function polar(radius: number, angleRad: number): { x: number; y: number } {
  return {
    x: Math.cos(angleRad) * radius,
    y: Math.sin(angleRad) * radius,
  };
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
      const stagger1 = hop1.length > 22 ? r1 + 52 : undefined;
      placeOnFullRing(hop1, r1, -90, 'inner', 12, positions, stagger1);
      if (hop1.length > 0) {
        guides.push({
          id: 'ego-hop-1',
          label: hop2.length === 0 ? 'Direct Synergies' : '1-Hop Neighbors',
          color: '#38BDF8',
          radius: stagger1 ? r1 + 26 : r1,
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
        dashed: false,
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
      placeOnFullRing(innerEntities, innerR, -90, 'inner', 12, positions);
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
        dashed: true,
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

function getEdgeControlPoint(
  src: PositionedNode,
  tgt: PositionedNode,
  edgeIndexInPair: number,
  pairTotal: number,
): { cx: number; cy: number } {
  const dx = tgt.x - src.x;
  const dy = tgt.y - src.y;
  const dist = Math.hypot(dx, dy) || 1;
  const mx = (src.x + tgt.x) / 2;
  const my = (src.y + tgt.y) / 2;

  const nx = -dy / dist;
  const ny = dx / dist;

  let bend = 0;
  if (pairTotal > 1) {
    const offsetIndex = edgeIndexInPair - (pairTotal - 1) / 2;
    bend = offsetIndex * Math.min(48, Math.max(22, dist * 0.12));
  } else if (src.ring === tgt.ring && src.ring !== 'center') {
    return { cx: mx * 0.72, cy: my * 0.72 };
  } else {
    bend = Math.min(34, dist * 0.08);
  }

  return { cx: mx + nx * bend, cy: my + ny * bend };
}

function computeEdgeArrow(
  src: PositionedNode,
  tgt: PositionedNode,
  cx: number,
  cy: number,
): EdgeArrow {
  let tx = tgt.x - cx;
  let ty = tgt.y - cy;
  let len = Math.hypot(tx, ty);
  if (len < 1e-3) {
    tx = tgt.x - src.x;
    ty = tgt.y - src.y;
    len = Math.hypot(tx, ty) || 1;
  }
  const ux = tx / len;
  const uy = ty / len;
  const pullback = tgt.markerRadius + 4;
  const tipX = tgt.x - ux * pullback;
  const tipY = tgt.y - uy * pullback;
  const arrowLen = 9.5;
  const arrowHalfW = 4.2;
  const baseX = tipX - ux * arrowLen;
  const baseY = tipY - uy * arrowLen;
  return {
    tipX,
    tipY,
    leftX: baseX - uy * arrowHalfW,
    leftY: baseY + ux * arrowHalfW,
    rightX: baseX + uy * arrowHalfW,
    rightY: baseY - ux * arrowHalfW,
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function distSqToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq < 1e-6) {
    const dx = px - ax;
    const dy = py - ay;
    return dx * dx + dy * dy;
  }
  let t = ((px - ax) * abx + (py - ay) * aby) / lenSq;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const dx = px - (ax + t * abx);
  const dy = py - (ay + t * aby);
  return dx * dx + dy * dy;
}

export function prepareGraphData(
  nodes: AnyNode[],
  edges: SynergyEdge[],
  filterState: GraphFilterState,
): PreparedGraphData {
  const layout = computeGraphLayout(nodes, edges, filterState);
  const adjacency = new Map<string, Set<string>>();
  const degreeMap = new Map<string, number>();
  const pairCounts = new Map<string, number>();
  const seenPerPair = new Map<string, number>();
  const edgesByNodeId = new Map<string, PreparedEdge[]>();

  for (const edge of edges) {
    let srcAdj = adjacency.get(edge.sourceId);
    if (!srcAdj) {
      srcAdj = new Set();
      adjacency.set(edge.sourceId, srcAdj);
    }
    let tgtAdj = adjacency.get(edge.targetId);
    if (!tgtAdj) {
      tgtAdj = new Set();
      adjacency.set(edge.targetId, tgtAdj);
    }
    srcAdj.add(edge.targetId);
    tgtAdj.add(edge.sourceId);
    degreeMap.set(edge.sourceId, (degreeMap.get(edge.sourceId) ?? 0) + 1);
    degreeMap.set(edge.targetId, (degreeMap.get(edge.targetId) ?? 0) + 1);

    const pk =
      edge.sourceId < edge.targetId
        ? `${edge.sourceId}||${edge.targetId}`
        : `${edge.targetId}||${edge.sourceId}`;
    pairCounts.set(pk, (pairCounts.get(pk) ?? 0) + 1);
  }

  const preparedGuides: PreparedGuide[] = layout.guides.map((guide) => {
    const midAngle = guide.fullCircle
      ? -Math.PI / 2
      : (guide.startAngle + guide.endAngle) / 2;
    const cosM = Math.cos(midAngle);
    const sinM = Math.sin(midAngle);
    const labelPos = polar(guide.labelRadius, midAngle);
    const textAlign: CanvasTextAlign = guide.fullCircle
      ? 'center'
      : cosM > 0.28
        ? 'right'
        : cosM < -0.28
          ? 'left'
          : 'center';
    const yOffset =
      !guide.fullCircle && Math.abs(sinM) > 0.85 ? (sinM < 0 ? 8 : -8) : 0;
    const pillW = Math.max(58, guide.label.length * 7.4 + 18);
    const pillH = 20;
    const pillX =
      textAlign === 'left'
        ? labelPos.x - 8
        : textAlign === 'right'
          ? labelPos.x - pillW + 8
          : labelPos.x - pillW / 2;
    const pillY = labelPos.y + yOffset - pillH / 2;

    return {
      guide,
      midAngle,
      labelX: labelPos.x,
      labelY: labelPos.y + yOffset,
      textAlign,
      pillX,
      pillY,
      pillW,
      pillH,
      upperLabel: guide.label.toUpperCase(),
    };
  });

  const preparedNodes: PreparedNode[] = [];
  const nodeById = new Map<string, PreparedNode>();

  for (const node of nodes) {
    const pos = layout.positions.get(node.id);
    if (!pos) continue;

    const r = pos.markerRadius;
    const isCenter = pos.ring === 'center';
    const cosA = Math.cos(pos.angle);
    const sinA = Math.sin(pos.angle);
    const labelOffset = r + (node.nodeType === 'mk' ? 12 : 13);
    const nearPole = !isCenter && Math.abs(sinA) > 0.78;

    let labelX = 0;
    let labelY = r + 18;
    let textAlign: CanvasTextAlign = 'center';
    let textBaseline: CanvasTextBaseline = 'top';

    if (!isCenter) {
      if (nearPole) {
        if (Math.abs(cosA) < 0.04) {
          textAlign = 'center';
          labelX = 0;
          labelY = sinA < 0 ? -(r + 14) : r + 14;
          textBaseline = sinA < 0 ? 'alphabetic' : 'top';
        } else {
          const poleDyBoost =
            pos.ring === 'outer' && pos.ringIndex % 2 === 1 ? 8 : 0;
          textAlign = cosA >= 0 ? 'left' : 'right';
          labelX = cosA * labelOffset + (cosA >= 0 ? 5 : -5);
          labelY = sinA * (labelOffset + poleDyBoost);
          textBaseline = sinA < 0 ? 'alphabetic' : 'top';
        }
      } else {
        textAlign = cosA > 0.18 ? 'left' : cosA < -0.18 ? 'right' : 'center';
        labelX = cosA * labelOffset;
        labelY = sinA * labelOffset;
        textBaseline = 'middle';
      }
    }

    const prepared: PreparedNode = {
      id: node.id,
      node,
      x: pos.x,
      y: pos.y,
      r,
      ring: pos.ring,
      accent: getNodeAccentColor(node),
      treeOrCatColor: getNodeTreeOrCategoryColor(node),
      labelX: pos.x + labelX,
      labelY: pos.y + labelY,
      textAlign,
      textBaseline,
      isHero: node.nodeType === 'hero',
      isTower: node.nodeType === 'tower',
      isMk: node.nodeType === 'mk',
      hasParagon: node.nodeType === 'tower' && Boolean(node.paragonName),
    };

    preparedNodes.push(prepared);
    nodeById.set(node.id, prepared);
  }

  const densityFactor = edges.length > 260 ? 0.65 : 1;
  const preparedEdges: PreparedEdge[] = [];
  const edgeById = new Map<string, PreparedEdge>();
  const bucketMap = new Map<string, EdgeBucket>();
  const hasPath2D = typeof Path2D !== 'undefined';

  for (const edge of edges) {
    const src = layout.positions.get(edge.sourceId);
    const tgt = layout.positions.get(edge.targetId);
    if (!src || !tgt) continue;

    const pk =
      edge.sourceId < edge.targetId
        ? `${edge.sourceId}||${edge.targetId}`
        : `${edge.targetId}||${edge.sourceId}`;
    const idx = seenPerPair.get(pk) ?? 0;
    seenPerPair.set(pk, idx + 1);
    const total = pairCounts.get(pk) ?? 1;

    const { cx, cy } = getEdgeControlPoint(src, tgt, idx, total);
    const color = SYNERGY_KIND_META[edge.kind].hex;
    const strengthMeta = SYNERGY_STRENGTH_META[edge.strength];
    const dashed = Boolean(edge.isClassWideMk);
    const arrow =
      edge.direction === 'source-buffs-target'
        ? computeEdgeArrow(src, tgt, cx, cy)
        : null;

    const preparedEdge: PreparedEdge = {
      id: edge.id,
      edge,
      srcX: src.x,
      srcY: src.y,
      cx,
      cy,
      tgtX: tgt.x,
      tgtY: tgt.y,
      minX: Math.min(src.x, cx, tgt.x),
      maxX: Math.max(src.x, cx, tgt.x),
      minY: Math.min(src.y, cy, tgt.y),
      maxY: Math.max(src.y, cy, tgt.y),
      color,
      strokeWidth: strengthMeta.strokeWidth,
      defaultOpacity: strengthMeta.defaultOpacity,
      dashed,
      arrow,
    };

    preparedEdges.push(preparedEdge);
    edgeById.set(edge.id, preparedEdge);

    let srcList = edgesByNodeId.get(edge.sourceId);
    if (!srcList) {
      srcList = [];
      edgesByNodeId.set(edge.sourceId, srcList);
    }
    srcList.push(preparedEdge);

    if (edge.targetId !== edge.sourceId) {
      let tgtList = edgesByNodeId.get(edge.targetId);
      if (!tgtList) {
        tgtList = [];
        edgesByNodeId.set(edge.targetId, tgtList);
      }
      tgtList.push(preparedEdge);
    }

    const bucketKey = `${edge.kind}|${edge.strength}|${dashed ? 1 : 0}`;
    let bucket = bucketMap.get(bucketKey);
    if (!bucket) {
      bucket = {
        key: bucketKey,
        color,
        strokeWidth: strengthMeta.strokeWidth,
        opacity: strengthMeta.defaultOpacity * densityFactor,
        dashed,
        edges: [],
        path: hasPath2D ? new Path2D() : null,
      };
      bucketMap.set(bucketKey, bucket);
    }
    bucket.edges.push(preparedEdge);
    if (bucket.path) {
      bucket.path.moveTo(src.x, src.y);
      bucket.path.quadraticCurveTo(cx, cy, tgt.x, tgt.y);
    }
  }

  return {
    layout,
    guides: preparedGuides,
    nodes: preparedNodes,
    nodeById,
    edges: preparedEdges,
    edgeById,
    edgesByNodeId,
    edgeBuckets: Array.from(bucketMap.values()),
    adjacency,
    degreeMap,
    densityFactor,
  };
}

export function createEdgeCache(data: PreparedGraphData): EdgeCache | null {
  if (typeof document === 'undefined' || data.edges.length === 0) {
    return null;
  }

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return null;
  }

  const { minX, maxX, minY, maxY } = data.layout.bounds;
  const boundsW = Math.max(1, maxX - minX);
  const boundsH = Math.max(1, maxY - minY);
  const cacheScale = Math.min(2, MAX_CACHE_DIM / Math.max(boundsW, boundsH));

  canvas.width = Math.max(1, Math.ceil(boundsW * cacheScale));
  canvas.height = Math.max(1, Math.ceil(boundsH * cacheScale));

  ctx.setTransform(cacheScale, 0, 0, cacheScale, -minX * cacheScale, -minY * cacheScale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const bucket of data.edgeBuckets) {
    ctx.strokeStyle = bucket.color;
    ctx.lineWidth = bucket.strokeWidth;
    ctx.globalAlpha = bucket.opacity;
    ctx.setLineDash(bucket.dashed ? DASH_EDGE : DASH_EMPTY);

    if (bucket.path) {
      ctx.stroke(bucket.path);
    } else {
      ctx.beginPath();
      for (let i = 0; i < bucket.edges.length; i += 1) {
        const e = bucket.edges[i];
        ctx.moveTo(e.srcX, e.srcY);
        ctx.quadraticCurveTo(e.cx, e.cy, e.tgtX, e.tgtY);
      }
      ctx.stroke();
    }
  }

  ctx.setLineDash(DASH_EMPTY);
  ctx.globalAlpha = 1;

  return {
    canvas,
    minX,
    minY,
    width: boundsW,
    height: boundsH,
    scale: cacheScale,
  };
}

export function disposeEdgeCache(cache: EdgeCache | null): void {
  if (!cache) return;
  cache.canvas.width = 0;
  cache.canvas.height = 0;
}

export function computeFitTransform(
  bounds: GraphLayout['bounds'],
  viewportWidth: number,
  viewportHeight: number,
): ViewportTransform {
  const { minX, maxX, minY, maxY } = bounds;
  const graphW = Math.max(200, maxX - minX);
  const graphH = Math.max(200, maxY - minY);
  const scaleX = (viewportWidth - 40) / graphW;
  const scaleY = (viewportHeight - 40) / graphH;
  const nextScale = Math.max(0.2, Math.min(1.65, Math.min(scaleX, scaleY)));
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  return {
    scale: nextScale,
    x: viewportWidth / 2 - centerX * nextScale,
    y: viewportHeight / 2 - centerY * nextScale,
  };
}

export function computeZoomTransform(
  current: ViewportTransform,
  pointerX: number,
  pointerY: number,
  factor: number,
): ViewportTransform {
  const nextScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, current.scale * factor));
  const ratio = nextScale / current.scale;
  return {
    scale: nextScale,
    x: pointerX - (pointerX - current.x) * ratio,
    y: pointerY - (pointerY - current.y) * ratio,
  };
}

export function computeCenterOnNodeTransform(
  node: PositionedNode | PreparedNode,
  currentScale: number,
  viewportWidth: number,
  viewportHeight: number,
  targetScale?: number,
): ViewportTransform {
  const nextScale = targetScale ?? Math.max(currentScale, 1.05);
  return {
    scale: nextScale,
    x: viewportWidth / 2 - node.x * nextScale,
    y: viewportHeight / 2 - node.y * nextScale,
  };
}

export function wheelDeltaToZoomFactor(deltaY: number, deltaMode: number): number {
  const normalized =
    deltaMode === 1 ? deltaY * 16 : deltaMode === 2 ? deltaY * 100 : deltaY;
  const clamped = Math.max(-120, Math.min(120, normalized));
  return Math.exp(-clamped * 0.0018);
}

export function hitTestGraph(
  data: PreparedGraphData,
  transform: ViewportTransform,
  screenX: number,
  screenY: number,
): HitTestResult {
  const scale = transform.scale || 1;
  const worldX = (screenX - transform.x) / scale;
  const worldY = (screenY - transform.y) / scale;

  // 1. Check nodes in reverse draw order (topmost wins)
  const minScreenHit = 10 / scale;
  for (let i = data.nodes.length - 1; i >= 0; i -= 1) {
    const n = data.nodes[i];
    const hitR = Math.max(n.r + 4, minScreenHit);
    const dx = worldX - n.x;
    const dy = worldY - n.y;
    if (dx * dx + dy * dy <= hitR * hitR) {
      return { type: 'node', id: n.id };
    }
  }

  // 2. Check edges via AABB pre-filter + 10-segment quadratic Bézier distance
  const tol = Math.max(6, 7 / scale);
  let bestDistSq = tol * tol;
  let bestEdgeId: string | null = null;

  for (let i = data.edges.length - 1; i >= 0; i -= 1) {
    const e = data.edges[i];
    if (
      worldX < e.minX - tol ||
      worldX > e.maxX + tol ||
      worldY < e.minY - tol ||
      worldY > e.maxY + tol
    ) {
      continue;
    }

    let prevX = e.srcX;
    let prevY = e.srcY;
    for (let s = 1; s <= 10; s += 1) {
      const t = s * 0.1;
      const omt = 1 - t;
      const qx = omt * omt * e.srcX + 2 * omt * t * e.cx + t * t * e.tgtX;
      const qy = omt * omt * e.srcY + 2 * omt * t * e.cy + t * t * e.tgtY;
      const dSq = distSqToSegment(worldX, worldY, prevX, prevY, qx, qy);
      if (dSq <= bestDistSq) {
        bestDistSq = dSq;
        bestEdgeId = e.id;
      }
      prevX = qx;
      prevY = qy;
    }
  }

  return bestEdgeId ? { type: 'edge', id: bestEdgeId } : null;
}

export function renderGraphFrame(
  ctx: CanvasRenderingContext2D,
  opts: RenderFrameOptions,
): void {
  const {
    data,
    edgeCache,
    transform,
    viewportWidth,
    viewportHeight,
    dpr,
    selectedNodeId,
    selectedEdgeId,
    hoveredNodeId,
    hoveredEdgeId,
    forceShowMkLabels,
  } = opts;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, viewportWidth, viewportHeight);

  const scale = transform.scale || 1;
  ctx.save();
  ctx.translate(transform.x, transform.y);
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const margin = 160 / scale + 40;
  const viewMinX = -transform.x / scale - margin;
  const viewMaxX = (viewportWidth - transform.x) / scale + margin;
  const viewMinY = -transform.y / scale - margin;
  const viewMaxY = (viewportHeight - transform.y) / scale + margin;

  const activeHighlightNodeId = hoveredNodeId ?? selectedNodeId;
  const activeHighlightEdgeId = hoveredEdgeId ?? selectedEdgeId;
  const activeHighlightEdge = activeHighlightEdgeId
    ? data.edgeById.get(activeHighlightEdgeId) ?? null
    : null;
  const hasHighlight =
    hoveredNodeId !== null ||
    hoveredEdgeId !== null ||
    selectedNodeId !== null ||
    selectedEdgeId !== null;

  let highlightedNodeIds: Set<string> | null = null;
  if (hoveredNodeId !== null) {
    highlightedNodeIds = new Set<string>([hoveredNodeId]);
    const neighbors = data.adjacency.get(hoveredNodeId);
    if (neighbors) {
      for (const nId of neighbors) highlightedNodeIds.add(nId);
    }
  } else if (activeHighlightEdge !== null) {
    highlightedNodeIds = new Set<string>([
      activeHighlightEdge.edge.sourceId,
      activeHighlightEdge.edge.targetId,
    ]);
  } else if (selectedNodeId !== null) {
    highlightedNodeIds = new Set<string>([selectedNodeId]);
    const neighbors = data.adjacency.get(selectedNodeId);
    if (neighbors) {
      for (const nId of neighbors) highlightedNodeIds.add(nId);
    }
  }

  // Pass 1: Architectural Ring & Quadrant Guide Lines
  for (let i = 0; i < data.guides.length; i += 1) {
    const { guide } = data.guides[i];
    ctx.beginPath();
    ctx.strokeStyle = guide.color;
    if (guide.fullCircle) {
      ctx.globalAlpha = 0.22;
      ctx.lineWidth = 1.25;
      ctx.setLineDash(guide.dashed ? DASH_GUIDE_CIRCLE : DASH_EMPTY);
      ctx.arc(0, 0, guide.radius, 0, Math.PI * 2);
    } else {
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 1.6;
      ctx.setLineDash(guide.dashed ? DASH_GUIDE_ARC : DASH_EMPTY);
      ctx.arc(
        0,
        0,
        guide.radius,
        guide.startAngle,
        guide.endAngle,
        guide.endAngle < guide.startAngle,
      );
    }
    ctx.stroke();
  }
  ctx.setLineDash(DASH_EMPTY);

  // Pass 2: Base Curved Synergy Edges (GPU Bitmap Cache or Frustum-Culled Vector)
  const useCache =
    edgeCache !== null && scale * dpr <= edgeCache.scale * 1.25;

  if (useCache) {
    ctx.globalAlpha = hasHighlight ? 0.22 : 1;
    ctx.drawImage(
      edgeCache.canvas,
      edgeCache.minX,
      edgeCache.minY,
      edgeCache.width,
      edgeCache.height,
    );
  } else {
    for (let i = 0; i < data.edgeBuckets.length; i += 1) {
      const bucket = data.edgeBuckets[i];
      let hasVisible = false;
      ctx.beginPath();
      for (let j = 0; j < bucket.edges.length; j += 1) {
        const e = bucket.edges[j];
        if (
          e.maxX < viewMinX ||
          e.minX > viewMaxX ||
          e.maxY < viewMinY ||
          e.minY > viewMaxY
        ) {
          continue;
        }
        ctx.moveTo(e.srcX, e.srcY);
        ctx.quadraticCurveTo(e.cx, e.cy, e.tgtX, e.tgtY);
        hasVisible = true;
      }
      if (!hasVisible) continue;
      ctx.strokeStyle = bucket.color;
      ctx.lineWidth = bucket.strokeWidth;
      ctx.globalAlpha = hasHighlight ? 0.07 : bucket.opacity;
      ctx.setLineDash(bucket.dashed ? DASH_EDGE : DASH_EMPTY);
      ctx.stroke();
    }
    ctx.setLineDash(DASH_EMPTY);
  }

  // Pass 3: Emphasized Edges (O(degree) when hovering/selecting)
  if (hasHighlight) {
    const emphasized = new Map<string, PreparedEdge>();
    if (activeHighlightNodeId !== null) {
      const incident = data.edgesByNodeId.get(activeHighlightNodeId);
      if (incident) {
        for (let i = 0; i < incident.length; i += 1) {
          emphasized.set(incident[i].id, incident[i]);
        }
      }
    }
    if (hoveredEdgeId !== null) {
      const e = data.edgeById.get(hoveredEdgeId);
      if (e) emphasized.set(e.id, e);
    }
    if (selectedEdgeId !== null) {
      const e = data.edgeById.get(selectedEdgeId);
      if (e) emphasized.set(e.id, e);
    }

    ctx.globalAlpha = 0.96;
    for (const e of emphasized.values()) {
      ctx.beginPath();
      ctx.moveTo(e.srcX, e.srcY);
      ctx.quadraticCurveTo(e.cx, e.cy, e.tgtX, e.tgtY);
      ctx.strokeStyle = e.color;
      ctx.lineWidth = e.strokeWidth + 1.15;
      ctx.setLineDash(e.dashed ? DASH_EDGE : DASH_EMPTY);
      ctx.stroke();

      if (e.arrow !== null) {
        ctx.setLineDash(DASH_EMPTY);
        ctx.beginPath();
        ctx.moveTo(e.arrow.tipX, e.arrow.tipY);
        ctx.lineTo(e.arrow.leftX, e.arrow.leftY);
        ctx.lineTo(e.arrow.rightX, e.arrow.rightY);
        ctx.closePath();
        ctx.fillStyle = e.color;
        ctx.fill();
      }
    }
    ctx.setLineDash(DASH_EMPTY);
  }

  // Pass 4: Guide Label Pills (above edges for legibility)
  ctx.font = GUIDE_FONT;
  ctx.textBaseline = 'middle';
  for (let i = 0; i < data.guides.length; i += 1) {
    const g = data.guides[i];
    drawRoundedRect(ctx, g.pillX, g.pillY, g.pillW, g.pillH, 5);
    ctx.globalAlpha = 0.88;
    ctx.fillStyle = '#0B1120';
    ctx.fill();
    ctx.globalAlpha = 0.28;
    ctx.strokeStyle = g.guide.color;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.globalAlpha = 0.92;
    ctx.textAlign = g.textAlign;
    ctx.strokeStyle = '#0B1120';
    ctx.lineWidth = 3.5;
    ctx.strokeText(g.upperLabel, g.labelX, g.labelY);
    ctx.fillStyle = g.guide.color;
    ctx.fillText(g.upperLabel, g.labelX, g.labelY);
  }

  // Pass 5: Entity Node Shapes (frustum-culled)
  for (let i = 0; i < data.nodes.length; i += 1) {
    const n = data.nodes[i];
    if (
      n.x + n.r < viewMinX ||
      n.x - n.r > viewMaxX ||
      n.y + n.r < viewMinY ||
      n.y - n.r > viewMaxY
    ) {
      continue;
    }

    const isSelected = n.id === selectedNodeId;
    const isHovered = n.id === hoveredNodeId;
    const isHighlighted =
      highlightedNodeIds === null || highlightedNodeIds.has(n.id);
    ctx.globalAlpha = isHighlighted ? 1 : 0.1;

    if (isSelected || isHovered) {
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r + 6, 0, Math.PI * 2);
      ctx.strokeStyle = isSelected ? '#38BDF8' : n.accent;
      ctx.lineWidth = isSelected ? 2.4 : 1.6;
      ctx.stroke();
    }

    if (n.isHero) {
      ctx.beginPath();
      ctx.moveTo(n.x, n.y - n.r - 1.5);
      ctx.lineTo(n.x + n.r + 1, n.y);
      ctx.lineTo(n.x, n.y + n.r + 1.5);
      ctx.lineTo(n.x - n.r - 1, n.y);
      ctx.closePath();
      ctx.fillStyle = '#111827';
      ctx.fill();
      ctx.strokeStyle = PALETTE.hero;
      ctx.lineWidth = isSelected ? 2.8 : 2;
      ctx.stroke();
    } else if (n.isTower) {
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
      ctx.fillStyle = '#111827';
      ctx.fill();
      ctx.strokeStyle = n.accent;
      ctx.lineWidth = isSelected ? 2.8 : 2;
      ctx.stroke();
    } else {
      drawRoundedRect(ctx, n.x - n.r, n.y - n.r, n.r * 2, n.r * 2, 3);
      ctx.fillStyle = '#111827';
      ctx.fill();
      ctx.strokeStyle = PALETTE.mk;
      ctx.lineWidth = isSelected ? 2.4 : 1.4;
      ctx.stroke();
    }

    // Inner Core Dot
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.isMk ? 3.2 : 4.2, 0, Math.PI * 2);
    ctx.fillStyle = n.treeOrCatColor;
    ctx.fill();

    // Paragon Gold Crown Dot
    if (n.hasParagon) {
      ctx.beginPath();
      ctx.arc(n.x + n.r * 0.72, n.y - n.r * 0.72, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = '#EAB308';
      ctx.fill();
      ctx.strokeStyle = '#0B1120';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  // Pass 6: Entity Node Labels (frustum-culled, drawn above shapes)
  const showMkLabels = forceShowMkLabels || scale >= 1.12;
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = '#0B1120';

  for (let i = 0; i < data.nodes.length; i += 1) {
    const n = data.nodes[i];
    if (
      n.x < viewMinX ||
      n.x > viewMaxX ||
      n.y < viewMinY ||
      n.y > viewMaxY
    ) {
      continue;
    }

    const isSelected = n.id === selectedNodeId;
    const isHovered = n.id === hoveredNodeId;
    const isHighlighted =
      highlightedNodeIds === null || highlightedNodeIds.has(n.id);

    const showLabel =
      !n.isMk ||
      showMkLabels ||
      isSelected ||
      isHovered ||
      (highlightedNodeIds !== null && highlightedNodeIds.has(n.id));
    if (!showLabel) continue;

    ctx.globalAlpha = isHighlighted ? 1 : 0.1;
    ctx.textAlign = n.textAlign;
    ctx.textBaseline = n.textBaseline;
    ctx.font = n.isMk
      ? isSelected || isHovered
        ? MK_FONT_ACTIVE
        : MK_FONT_NORMAL
      : isSelected || isHovered
        ? NODE_FONT_ACTIVE
        : NODE_FONT_NORMAL;

    ctx.strokeText(n.node.name, n.labelX, n.labelY);
    ctx.fillStyle =
      isSelected || isHovered
        ? '#F8FAFC'
        : n.isMk
          ? '#CBD5E1'
          : '#E2E8F0';
    ctx.fillText(n.node.name, n.labelX, n.labelY);
  }

  ctx.restore();
}
