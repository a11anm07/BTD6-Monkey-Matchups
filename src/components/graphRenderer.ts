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
  getNodeCardBackground,
  getNodeTreeOrCategoryColor,
  isNodeCardDark,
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

export type TrackArrowTone = 'green' | 'red';

export interface TrackChevron {
  tone: TrackArrowTone;
  step: 0 | 1 | 2 | 3;
  x: number;
  y: number;
  ux: number;
  uy: number;
  size: number;
}

export interface ChevronBucket {
  key: string;
  tone: TrackArrowTone;
  step: 0 | 1 | 2 | 3;
  classWide: boolean;
  color: string;
  strokeColor: string;
  opacity: number;
  chevrons: TrackChevron[];
  path: Path2D | null;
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
  chevrons: TrackChevron[];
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
  chevronBuckets: ChevronBucket[];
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
  portraits?: ReadonlyMap<string, HTMLImageElement>;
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
  'Nunito, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
const GUIDE_FONT = `700 11px ${FONT_FAMILY}`;
const DASH_GUIDE_CIRCLE: number[] = [6, 6];
const DASH_GUIDE_ARC: number[] = [6, 5];
const DASH_EMPTY: number[] = [];

const TRACK_CHEVRON_PALETTE: Record<
  TrackArrowTone,
  readonly { fill: string; stroke: string; alpha: number }[]
> = {
  green: [
    { fill: '#3ce846', stroke: '#16451a', alpha: 0.96 },
    { fill: '#4ee857', stroke: '#1d5422', alpha: 0.8 },
    { fill: '#67eb6f', stroke: '#2a662f', alpha: 0.6 },
    { fill: '#89f090', stroke: '#3c7a40', alpha: 0.4 },
  ],
  red: [
    { fill: '#e33b24', stroke: '#40120b', alpha: 0.96 },
    { fill: '#eb6330', stroke: '#521e10', alpha: 0.88 },
    { fill: '#f0873b', stroke: '#663115', alpha: 0.78 },
    { fill: '#eab056', stroke: '#784c1e', alpha: 0.64 },
  ],
};

function traceBtdChevron(
  target: CanvasRenderingContext2D | Path2D,
  cx: number,
  cy: number,
  ux: number,
  uy: number,
  s: number,
  simplified = false,
) {
  if (simplified) {
    target.moveTo(cx + 0.54 * s * ux, cy + 0.54 * s * uy);
    target.lineTo(
      cx + (-0.36 * ux - 0.54 * uy) * s,
      cy + (-0.36 * uy + 0.54 * ux) * s,
    );
    target.lineTo(
      cx + (-0.5 * ux - 0.34 * uy) * s,
      cy + (-0.5 * uy + 0.34 * ux) * s,
    );
    target.lineTo(cx - 0.16 * s * ux, cy - 0.16 * s * uy);
    target.lineTo(
      cx + (-0.5 * ux + 0.34 * uy) * s,
      cy + (-0.5 * uy - 0.34 * ux) * s,
    );
    target.lineTo(
      cx + (-0.36 * ux + 0.54 * uy) * s,
      cy + (-0.36 * uy - 0.54 * ux) * s,
    );
    target.closePath();
    return;
  }

  const p = (u: number, v: number): [number, number] => [
    cx + (u * ux - v * uy) * s,
    cy + (u * uy + v * ux) * s,
  ];

  const [x0, y0] = p(0.38, -0.14);
  const [cpNoseX, cpNoseY] = p(0.62, 0);
  const [x1, y1] = p(0.38, 0.14);
  const [cpBotOutX, cpBotOutY] = p(0.02, 0.54);
  const [x2, y2] = p(-0.34, 0.58);
  const [cpBotTipX, cpBotTipY] = p(-0.56, 0.54);
  const [x3, y3] = p(-0.48, 0.3);
  const [cpBotInX, cpBotInY] = p(-0.3, 0.12);
  const [x4, y4] = p(-0.16, 0);
  const [cpTopInX, cpTopInY] = p(-0.3, -0.12);
  const [x5, y5] = p(-0.48, -0.3);
  const [cpTopTipX, cpTopTipY] = p(-0.56, -0.54);
  const [x6, y6] = p(-0.34, -0.58);
  const [cpTopOutX, cpTopOutY] = p(0.02, -0.54);

  target.moveTo(x0, y0);
  target.quadraticCurveTo(cpNoseX, cpNoseY, x1, y1);
  target.quadraticCurveTo(cpBotOutX, cpBotOutY, x2, y2);
  target.quadraticCurveTo(cpBotTipX, cpBotTipY, x3, y3);
  target.quadraticCurveTo(cpBotInX, cpBotInY, x4, y4);
  target.quadraticCurveTo(cpTopInX, cpTopInY, x5, y5);
  target.quadraticCurveTo(cpTopTipX, cpTopTipY, x6, y6);
  target.quadraticCurveTo(cpTopOutX, cpTopOutY, x0, y0);
  target.closePath();
}

function buildEdgeChevrons(
  edge: SynergyEdge,
  src: PositionedNode,
  tgt: PositionedNode,
  cx: number,
  cy: number,
  focusNodeId: string | null,
  isDense: boolean,
  densityFactor: number,
): TrackChevron[] {
  if (edge.sourceId === edge.targetId) return [];

  const samples = 16;
  const xs = new Array<number>(samples + 1);
  const ys = new Array<number>(samples + 1);
  const cumLen = new Array<number>(samples + 1);
  cumLen[0] = 0;

  for (let i = 0; i <= samples; i += 1) {
    const t = i / samples;
    const omt = 1 - t;
    const qx = omt * omt * src.x + 2 * omt * t * cx + t * t * tgt.x;
    const qy = omt * omt * src.y + 2 * omt * t * cy + t * t * tgt.y;
    xs[i] = qx;
    ys[i] = qy;
    if (i > 0) {
      cumLen[i] = cumLen[i - 1] + Math.hypot(qx - xs[i - 1], qy - ys[i - 1]);
    }
  }

  const totalLen = cumLen[samples];
  const srcPad = src.ring === 'center' ? src.markerRadius + 28 : src.markerRadius + 13;
  const tgtPad = tgt.ring === 'center' ? tgt.markerRadius + 28 : tgt.markerRadius + 13;
  const startDist = Math.min(totalLen * 0.4, srcPad);
  const endDist = Math.max(startDist, totalLen - tgtPad);
  const usableLen = endDist - startDist;
  if (usableLen < 12) return [];

  const strengthSize =
    edge.strength === 'S' ? 16 : edge.strength === 'A' ? 14 : 12.5;
  const size =
    strengthSize *
    (edge.isClassWideMk ? 0.85 : 1) *
    (densityFactor < 1 ? 0.85 : 1);

  const sampleAtDist = (
    dist: number,
    reverse: boolean,
  ): { x: number; y: number; ux: number; uy: number } => {
    const clamped = Math.max(0, Math.min(totalLen, dist));
    let seg = 0;
    while (seg < samples - 1 && cumLen[seg + 1] < clamped) {
      seg += 1;
    }
    const d0 = cumLen[seg];
    const d1 = cumLen[seg + 1];
    const frac = d1 > d0 ? (clamped - d0) / (d1 - d0) : 0;
    const x = xs[seg] + (xs[seg + 1] - xs[seg]) * frac;
    const y = ys[seg] + (ys[seg + 1] - ys[seg]) * frac;
    const t = (seg + frac) / samples;
    const dx = 2 * (1 - t) * (cx - src.x) + 2 * t * (tgt.x - cx);
    const dy = 2 * (1 - t) * (cy - src.y) + 2 * t * (tgt.y - cy);
    const len = Math.hypot(dx, dy) || 1;
    const sign = reverse ? -1 : 1;
    return { x, y, ux: (dx / len) * sign, uy: (dy / len) * sign };
  };

  const out: TrackChevron[] = [];
  const placeTrain = (
    fromDist: number,
    toDist: number,
    tone: TrackArrowTone,
    reverse: boolean,
    maxCount: number,
    stepOffset = 0,
  ) => {
    const span = Math.abs(toDist - fromDist);
    if (span < 6) return;
    const count = Math.max(1, Math.min(maxCount, Math.floor(span / (size * 0.68)) + 1));
    const stepDist =
      count === 1 ? 0 : Math.min(size * 1.0, span / (count - 1));
    const trainSpan = stepDist * (count - 1);
    const mid = (fromDist + toDist) / 2;
    const dir = toDist >= fromDist ? 1 : -1;
    const leadDist = mid + dir * (trainSpan / 2);

    for (let k = 0; k < count; k += 1) {
      const dist = leadDist - dir * k * stepDist;
      const pt = sampleAtDist(dist, reverse);
      const step = Math.min(3, k + stepOffset) as 0 | 1 | 2 | 3;
      out.push({
        tone,
        step,
        x: pt.x,
        y: pt.y,
        ux: pt.ux,
        uy: pt.uy,
        size,
      });
    }
  };

  if (edge.direction === 'source-buffs-target') {
    const tone: TrackArrowTone = focusNodeId
      ? edge.targetId === focusNodeId
        ? 'green'
        : edge.sourceId === focusNodeId
          ? 'red'
          : edge.kind === 'debuff'
            ? 'red'
            : 'green'
      : edge.kind === 'debuff'
        ? 'red'
        : 'green';

    if (isDense) {
      placeTrain(startDist, endDist, tone, false, 3, 0);
      return out;
    }

    const trainCount = usableLen < 135 ? 1 : usableLen < 255 ? 2 : 3;
    if (trainCount === 1) {
      const count = usableLen < 32 ? 2 : usableLen < 52 ? 3 : 4;
      placeTrain(startDist, endDist, tone, false, count, 0);
    } else {
      const segment = usableLen / trainCount;
      for (let tIdx = 0; tIdx < trainCount; tIdx += 1) {
        const a = startDist + tIdx * segment + 4;
        const b = startDist + (tIdx + 1) * segment - 4;
        placeTrain(a, b, tone, false, 4, 0);
      }
    }
    return out;
  }

  // Mutual ('bidirectional') or 'combo': split at midpoint into green (to center) + red (away)
  const midDist = (startDist + endDist) / 2;
  const gap = Math.min(4, usableLen * 0.06);
  const centerIsSrc = focusNodeId !== null && edge.sourceId === focusNodeId;
  const countPerHalf =
    isDense || usableLen < 90 ? 2 : usableLen < 160 ? 3 : 4;

  if (centerIsSrc) {
    // Green flows mid -> start (toward center source)
    placeTrain(midDist - gap, startDist, 'green', true, countPerHalf, 0);
    // Red flows mid -> end (away from center toward partner)
    placeTrain(midDist + gap, endDist, 'red', false, countPerHalf, 0);
  } else {
    // Green flows mid -> end (toward center target, or default target)
    placeTrain(midDist + gap, endDist, 'green', false, countPerHalf, 0);
    // Red flows mid -> start (away from center toward source partner)
    placeTrain(midDist - gap, startDist, 'red', true, countPerHalf, 0);
  }

  return out;
}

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
        markerRadius: 29,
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
      const stagger1 = hop1.length > 36 ? r1 + 52 : undefined;
      placeOnFullRing(hop1, r1, -90, 'inner', 18, positions, stagger1);
      if (hop1.length > 0) {
        guides.push({
          id: 'ego-hop-1',
          label: hop2.length === 0 ? 'Direct Synergies' : '1-Hop Neighbors',
          color: '#586ba4',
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
          color: '#324376',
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
        color: '#c49b27',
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
        color: '#f68e5f',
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

    const r = node.nodeType === 'mk' ? Math.min(pos.markerRadius, 12) : pos.markerRadius;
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
      // Fan labels out near the top and bottom of crowded single-ring maps.
      // Neighboring nodes at the poles otherwise have almost identical heights.
      if (nearPole && filterState.focusNodeId && nodes.length > 16 && nodes.length <= 37) {
        const pole = Math.abs(cosA) < 0.04;
        textAlign = pole ? 'center' : cosA > 0 ? 'left' : 'right';
        labelX = pole ? 0 : Math.sign(cosA) * labelOffset;
        labelY = Math.sign(sinA) * (r + 10 + Math.max(0, 60 - 110 * Math.abs(cosA)));
        textBaseline = 'middle';
      } else if (nearPole) {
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
  const isDense = edges.length > 260;
  const preparedEdges: PreparedEdge[] = [];
  const edgeById = new Map<string, PreparedEdge>();
  const bucketMap = new Map<string, EdgeBucket>();
  const chevronBucketMap = new Map<string, ChevronBucket>();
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
    const chevrons = buildEdgeChevrons(
      edge,
      src,
      tgt,
      cx,
      cy,
      filterState.focusNodeId,
      isDense,
      densityFactor,
    );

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
      chevrons,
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

    for (let cIdx = 0; cIdx < chevrons.length; cIdx += 1) {
      const ch = chevrons[cIdx];
      const cKey = `${ch.tone}|${ch.step}|${dashed ? 1 : 0}`;
      let cBucket = chevronBucketMap.get(cKey);
      if (!cBucket) {
        const pal = TRACK_CHEVRON_PALETTE[ch.tone][ch.step];
        cBucket = {
          key: cKey,
          tone: ch.tone,
          step: ch.step,
          classWide: dashed,
          color: pal.fill,
          strokeColor: pal.stroke,
          opacity: pal.alpha * (dashed ? 0.62 : 1) * densityFactor,
          chevrons: [],
          path: hasPath2D ? new Path2D() : null,
        };
        chevronBucketMap.set(cKey, cBucket);
      }
      cBucket.chevrons.push(ch);
      if (cBucket.path) {
        traceBtdChevron(cBucket.path, ch.x, ch.y, ch.ux, ch.uy, ch.size, false);
      }
    }
  }

  // Draw class-wide first, then trailing soft steps (3 -> 2 -> 1 -> 0) so vivid leading tips sit cleanly on top
  const chevronBuckets = Array.from(chevronBucketMap.values()).sort((a, b) => {
    if (a.classWide !== b.classWide) return a.classWide ? -1 : 1;
    if (a.step !== b.step) return b.step - a.step;
    return a.tone.localeCompare(b.tone);
  });

  return {
    layout,
    guides: preparedGuides,
    nodes: preparedNodes,
    nodeById,
    edges: preparedEdges,
    edgeById,
    edgesByNodeId,
    edgeBuckets: Array.from(bucketMap.values()),
    chevronBuckets,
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
  ctx.setLineDash(DASH_EMPTY);

  for (const bucket of data.chevronBuckets) {
    if (bucket.chevrons.length === 0) continue;
    ctx.fillStyle = bucket.color;
    ctx.strokeStyle = bucket.strokeColor;
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = bucket.opacity;

    if (bucket.path) {
      ctx.fill(bucket.path);
      ctx.stroke(bucket.path);
    } else {
      ctx.beginPath();
      for (let i = 0; i < bucket.chevrons.length; i += 1) {
        const ch = bucket.chevrons[i];
        traceBtdChevron(ctx, ch.x, ch.y, ch.ux, ch.uy, ch.size, false);
      }
      ctx.fill();
      ctx.stroke();
    }
  }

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
  const tol = Math.max(9, 10 / scale);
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
    ctx.strokeStyle = '#7b6543';
    if (guide.fullCircle) {
      ctx.globalAlpha = 0.22;
      ctx.lineWidth = 1.35;
      ctx.setLineDash(guide.dashed ? DASH_GUIDE_CIRCLE : DASH_EMPTY);
      ctx.arc(0, 0, guide.radius, 0, Math.PI * 2);
    } else {
      ctx.globalAlpha = 0.26;
      ctx.lineWidth = 1.75;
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

  // Pass 2: Base BTD6 Track Chevron Trails (GPU Bitmap Cache or Frustum-Culled Vector)
  const useCache =
    edgeCache !== null && scale * dpr <= edgeCache.scale * 1.25;

  if (useCache) {
    ctx.globalAlpha = hasHighlight ? 0.15 : 1;
    ctx.drawImage(
      edgeCache.canvas,
      edgeCache.minX,
      edgeCache.minY,
      edgeCache.width,
      edgeCache.height,
    );
  } else {
    const isDenseFallback = data.edges.length > 260;
    const groups: TrackChevron[][] = [[], [], [], [], [], [], [], []];
    for (let i = 0; i < data.edges.length; i += 1) {
      const e = data.edges[i];
      if (
        e.maxX < viewMinX ||
        e.minX > viewMaxX ||
        e.maxY < viewMinY ||
        e.minY > viewMaxY
      ) {
        continue;
      }
      const chs = e.chevrons;
      for (let j = 0; j < chs.length; j += 1) {
        const ch = chs[j];
        const gIdx = (ch.tone === 'green' ? 0 : 4) + ch.step;
        groups[gIdx].push(ch);
      }
    }
    ctx.lineWidth = isDenseFallback ? 1.2 : 1.6;
    ctx.setLineDash(DASH_EMPTY);
    for (let step = 3; step >= 0; step -= 1) {
      for (let tIdx = 0; tIdx < 2; tIdx += 1) {
        const list = groups[tIdx * 4 + step];
        if (list.length === 0) continue;
        const tone: TrackArrowTone = tIdx === 0 ? 'green' : 'red';
        const pal = TRACK_CHEVRON_PALETTE[tone][step];
        ctx.beginPath();
        for (let k = 0; k < list.length; k += 1) {
          const ch = list[k];
          traceBtdChevron(
            ctx,
            ch.x,
            ch.y,
            ch.ux,
            ch.uy,
            ch.size,
            isDenseFallback,
          );
        }
        ctx.fillStyle = pal.fill;
        ctx.strokeStyle = pal.stroke;
        ctx.globalAlpha = hasHighlight
          ? 0.08
          : pal.alpha * data.densityFactor;
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  // Pass 3: Emphasized Track Chevrons (O(degree) when hovering/selecting)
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

    const emphGroups: TrackChevron[][] = [[], [], [], [], [], [], [], []];
    for (const e of emphasized.values()) {
      for (let i = 0; i < e.chevrons.length; i += 1) {
        const ch = e.chevrons[i];
        emphGroups[(ch.tone === 'green' ? 0 : 4) + ch.step].push(ch);
      }
    }

    ctx.setLineDash(DASH_EMPTY);
    ctx.lineWidth = 2.1;
    for (let step = 3; step >= 0; step -= 1) {
      for (let tIdx = 0; tIdx < 2; tIdx += 1) {
        const list = emphGroups[tIdx * 4 + step];
        if (list.length === 0) continue;
        const tone: TrackArrowTone = tIdx === 0 ? 'green' : 'red';
        const pal = TRACK_CHEVRON_PALETTE[tone][step];
        ctx.beginPath();
        for (let k = 0; k < list.length; k += 1) {
          const ch = list[k];
          traceBtdChevron(ctx, ch.x, ch.y, ch.ux, ch.uy, ch.size * 1.22, false);
        }
        ctx.fillStyle = pal.fill;
        ctx.strokeStyle = pal.stroke;
        ctx.globalAlpha = Math.min(1, pal.alpha + 0.12);
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  // Pass 4: Guide Label Pills (above edges for legibility)
  ctx.font = GUIDE_FONT;
  ctx.textBaseline = 'middle';
  for (let i = 0; i < data.guides.length; i += 1) {
    const g = data.guides[i];
    drawRoundedRect(ctx, g.pillX, g.pillY, g.pillW, g.pillH, 6);
    ctx.globalAlpha = 0.94;
    ctx.fillStyle = '#fdf6e3';
    ctx.fill();
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = '#1b2442';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.globalAlpha = 1;
    ctx.textAlign = g.textAlign;
    ctx.strokeStyle = '#fdf6e3';
    ctx.lineWidth = 3;
    ctx.strokeText(g.upperLabel, g.labelX, g.labelY);
    ctx.fillStyle = '#324376';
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
    ctx.globalAlpha = isHighlighted ? 1 : 0.18;

    if (isSelected || isHovered) {
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r + 6, 0, Math.PI * 2);
      ctx.strokeStyle = isSelected ? '#f76c5e' : '#324376';
      ctx.lineWidth = isSelected ? 2.6 : 1.8;
      ctx.stroke();
    }

    const nodeFill = getNodeCardBackground(n.node);

    if (n.isHero) {
      ctx.beginPath();
      ctx.moveTo(n.x, n.y - n.r - 1.5);
      ctx.lineTo(n.x + n.r + 1, n.y);
      ctx.lineTo(n.x, n.y + n.r + 1.5);
      ctx.lineTo(n.x - n.r - 1, n.y);
      ctx.closePath();
      ctx.fillStyle = nodeFill;
      ctx.fill();
      ctx.strokeStyle = '#1b2442';
      ctx.lineWidth = isSelected ? 3 : 2.2;
      ctx.stroke();
    } else if (n.isTower) {
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
      ctx.fillStyle = nodeFill;
      ctx.fill();
      ctx.strokeStyle = '#1b2442';
      ctx.lineWidth = isSelected ? 3 : 2.2;
      ctx.stroke();
    } else {
      drawRoundedRect(ctx, n.x - n.r, n.y - n.r, n.r * 2, n.r * 2, 3.5);
      ctx.fillStyle = nodeFill;
      ctx.fill();
      ctx.strokeStyle = '#1b2442';
      ctx.lineWidth = isSelected ? 2.6 : 1.8;
      ctx.stroke();
    }

    const portrait = opts.portraits?.get(n.id);
    if (portrait) {
      const factor = (n.r * 1.85) / Math.max(portrait.naturalWidth, portrait.naturalHeight);
      const w = portrait.naturalWidth * factor;
      const h = portrait.naturalHeight * factor;
      ctx.drawImage(portrait, n.x - w / 2, n.y - h / 2, w, h);
    } else {
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.isMk ? 3.2 : 4.2, 0, Math.PI * 2);
      ctx.fillStyle = isNodeCardDark(n.node) ? '#f5dd90' : '#324376';
      ctx.fill();
    }

    // Paragon Gold Crown Dot
    if (n.hasParagon) {
      ctx.beginPath();
      ctx.arc(n.x + n.r * 0.72, n.y - n.r * 0.72, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = '#f5dd90';
      ctx.fill();
      ctx.strokeStyle = '#1b2442';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }

  // Pass 6: Entity Node Labels (frustum-culled, drawn above shapes)
  const showMkLabels = forceShowMkLabels || scale >= 1.12;
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#fffdf7';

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

    ctx.globalAlpha = isHighlighted ? 1 : 0.18;
    ctx.textAlign = n.textAlign;
    ctx.textBaseline = n.textBaseline;
    // Keep labels legible when fitting a large ring into a small viewport.
    const size = Math.max(n.isMk ? 14 : 16, Math.min(24, 12 / scale));
    ctx.font = `${isSelected || isHovered ? 950 : 800} ${size}px ${FONT_FAMILY}`;
    const room = n.textAlign === 'center' ? 260 : 150;
    ctx.strokeText(n.node.name, n.labelX, n.labelY, room);
    ctx.fillStyle =
      isSelected || isHovered
        ? '#1b2442'
        : n.isMk
          ? '#586ba4'
          : '#1b2442';
    ctx.fillText(n.node.name, n.labelX, n.labelY, room);
  }

  ctx.restore();
}
