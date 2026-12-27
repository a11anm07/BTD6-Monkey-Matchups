import { ALL_NODES, MK_TREES, TOWER_CATEGORIES } from '../data';
import type {
  AnyNode,
  HeroNode,
  MkTree,
  MonkeyKnowledgeNode,
  SynergyEdge,
  SynergyKind,
  SynergyStrength,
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
  nodeFill: string;
  dotFill: string;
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

export type ChevronStep = 0 | 1 | 2 | 3 | 4 | 5;

const CHEVRON_STEP_COUNT = 6;

export interface TrackChevron {
  step: ChevronStep;
  x: number;
  y: number;
  ux: number;
  uy: number;
  size: number;
}

export interface ChevronBucket {
  key: string;
  step: ChevronStep;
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

interface HitTestGrid {
  cols: number;
  rows: number;
  minX: number;
  minY: number;
  invCellW: number;
  invCellH: number;
  maxNodeHitR: number;
  nodeOffsets: Int32Array;
  nodeItems: Int32Array;
  // Flat 11-point polyline per edge (22 doubles per edge: x0,y0, x1,y1, ..., x10,y10)
  edgeCoords: Float64Array;
  edgeOffsets: Int32Array;
  edgeItems: Int32Array;
}

interface StaticNodeRenderGroups {
  heroes: PreparedNode[];
  towersByFill: Array<{ fill: string; nodes: PreparedNode[] }>;
  mks: PreparedNode[];
  nonMkNodes: PreparedNode[];
  paragonNodes: PreparedNode[];
  darkDotNodes: PreparedNode[];
  lightDotNodes: PreparedNode[];
  heroPath: Path2D | null;
  towerPaths: Array<{ fill: string; path: Path2D }> | null;
  mkPath: Path2D | null;
  paragonPath: Path2D | null;
  darkDotPath: Path2D | null;
  lightDotPath: Path2D | null;
  guideSolidFull: PreparedGuide[];
  guideDashedFull: PreparedGuide[];
  guideSolidArc: PreparedGuide[];
  guideDashedArc: PreparedGuide[];
  // 3 strength-batched flat coordinate arrays [srcX, srcY, cx, cy, tgtX, tgtY, ...] for dense fallback
  denseStrengthCoords: Float64Array[];
  denseStrengthWidths: number[];
  denseStrengthOpacities: number[];
  // Flat coordinates for fast unculled node drawing
  heroCoords: Float64Array;
  mkCoords: Float64Array;
  paragonCoords: Float64Array;
  darkDotCoords: Float64Array;
  lightDotCoords: Float64Array;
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
  /** Internal spatial acceleration structure built lazily on first hit-test */
  _hitGrid?: HitTestGrid | null;
  /** Internal pre-grouped render batches for fast canvas drawing */
  _renderGroups?: StaticNodeRenderGroups;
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
const TWO_PI = Math.PI * 2;
const MAX_CACHE_DIM = 2400;
const FONT_FAMILY =
  'Nunito, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
const GUIDE_FONT = `700 11px ${FONT_FAMILY}`;
const DASH_GUIDE_CIRCLE: number[] = [6, 6];
const DASH_GUIDE_ARC: number[] = [6, 5];
const DASH_EMPTY: number[] = [];

const TRACK_CHEVRON_PALETTE = [
  { fill: '#bbf7c0', stroke: '#64a86a', alpha: 0.62 },
  { fill: '#90ee98', stroke: '#499150', alpha: 0.72 },
  { fill: '#60e06a', stroke: '#2f7836', alpha: 0.82 },
  { fill: '#34c942', stroke: '#1e5c24', alpha: 0.9 },
  { fill: '#1fa32e', stroke: '#124218', alpha: 0.96 },
  { fill: '#137d20', stroke: '#0a2b0e', alpha: 1.0 },
] as const;

const KIND_INDEX: Record<SynergyKind, number> = {
  buff: 0,
  debuff: 1,
  economy: 2,
  utility: 3,
  combo: 4,
  'mk-upgrade': 5,
  paragon: 6,
};

const STRENGTH_INDEX: Record<SynergyStrength, number> = {
  S: 0,
  A: 1,
  B: 2,
};

// Precomputed exact localeCompare rank for all static dataset nodes (zero ICU calls during layout)
let _nameRankMap: Map<string, number> | null = null;
function getNameRankMap(): Map<string, number> {
  if (_nameRankMap !== null) return _nameRankMap;
  const sorted = ALL_NODES.slice().sort((a, b) => a.name.localeCompare(b.name));
  const map = new Map<string, number>();
  for (let i = 0; i < sorted.length; i += 1) {
    map.set(sorted[i].id, i);
  }
  _nameRankMap = map;
  return map;
}

function compareNodeByName(a: AnyNode, b: AnyNode, rankMap: Map<string, number>): number {
  const ra = rankMap.get(a.id);
  const rb = rankMap.get(b.id);
  if (ra !== undefined && rb !== undefined) return ra - rb;
  return a.name.localeCompare(b.name);
}

// Reusable scratch buffers for buildEdgeChevrons & renderGraphFrame (zero GC pressure)
const _sampleX = new Float64Array(9);
const _sampleY = new Float64Array(9);
const _cumLen = new Float64Array(9);
const _stepScratch: TrackChevron[][] = Array.from({ length: CHEVRON_STEP_COUNT }, () => []);

function traceBtdChevron(
  target: CanvasRenderingContext2D | Path2D,
  cx: number,
  cy: number,
  ux: number,
  uy: number,
  s: number,
  simplified = false,
) {
  const uxS = ux * s;
  const uyS = uy * s;

  if (simplified) {
    target.moveTo(cx + 0.54 * uxS, cy + 0.54 * uyS);
    target.lineTo(cx - 0.36 * uxS - 0.54 * uyS, cy - 0.36 * uyS + 0.54 * uxS);
    target.lineTo(cx - 0.5 * uxS - 0.34 * uyS, cy - 0.5 * uyS + 0.34 * uxS);
    target.lineTo(cx - 0.16 * uxS, cy - 0.16 * uyS);
    target.lineTo(cx - 0.5 * uxS + 0.34 * uyS, cy - 0.5 * uyS - 0.34 * uxS);
    target.lineTo(cx - 0.36 * uxS + 0.54 * uyS, cy - 0.36 * uyS - 0.54 * uxS);
    target.closePath();
    return;
  }

  // Zero-allocation scalar expansion of the 7 quadratic Bézier segments
  const x0 = cx + 0.38 * uxS + 0.14 * uyS;
  const y0 = cy + 0.38 * uyS - 0.14 * uxS;
  const cpNoseX = cx + 0.62 * uxS;
  const cpNoseY = cy + 0.62 * uyS;
  const x1 = cx + 0.38 * uxS - 0.14 * uyS;
  const y1 = cy + 0.38 * uyS + 0.14 * uxS;
  const cpBotOutX = cx + 0.02 * uxS - 0.54 * uyS;
  const cpBotOutY = cy + 0.02 * uyS + 0.54 * uxS;
  const x2 = cx - 0.34 * uxS - 0.58 * uyS;
  const y2 = cy - 0.34 * uyS + 0.58 * uxS;
  const cpBotTipX = cx - 0.56 * uxS - 0.54 * uyS;
  const cpBotTipY = cy - 0.56 * uyS + 0.54 * uxS;
  const x3 = cx - 0.48 * uxS - 0.3 * uyS;
  const y3 = cy - 0.48 * uyS + 0.3 * uxS;
  const cpBotInX = cx - 0.3 * uxS - 0.12 * uyS;
  const cpBotInY = cy - 0.3 * uyS + 0.12 * uxS;
  const x4 = cx - 0.16 * uxS;
  const y4 = cy - 0.16 * uyS;
  const cpTopInX = cx - 0.3 * uxS + 0.12 * uyS;
  const cpTopInY = cy - 0.3 * uyS - 0.12 * uxS;
  const x5 = cx - 0.48 * uxS + 0.3 * uyS;
  const y5 = cy - 0.48 * uyS - 0.3 * uxS;
  const cpTopTipX = cx - 0.56 * uxS + 0.54 * uyS;
  const cpTopTipY = cy - 0.56 * uyS - 0.54 * uxS;
  const x6 = cx - 0.34 * uxS + 0.58 * uyS;
  const y6 = cy - 0.34 * uyS - 0.58 * uxS;
  const cpTopOutX = cx + 0.02 * uxS + 0.54 * uyS;
  const cpTopOutY = cy + 0.02 * uyS - 0.54 * uxS;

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
  reverse: boolean,
  isDense: boolean,
  densityFactor: number,
): TrackChevron[] {
  if (edge.sourceId === edge.targetId) return [];

  const samples = 8;
  const invSamples = 0.125;
  const sx = src.x;
  const sy = src.y;
  const tx = tgt.x;
  const ty = tgt.y;

  // Quadratic Bézier forward differencing: Q(t) = a*t^2 + b*t + c
  const ax = sx - 2 * cx + tx;
  const ay = sy - 2 * cy + ty;
  const bx = 2 * (cx - sx);
  const by = 2 * (cy - sy);

  let qx = sx;
  let qy = sy;
  let dqx = ax * 0.015625 + bx * 0.125;
  let dqy = ay * 0.015625 + by * 0.125;
  const ddqx = ax * 0.03125;
  const ddqy = ay * 0.03125;

  _sampleX[0] = sx;
  _sampleY[0] = sy;
  _cumLen[0] = 0;

  let accLen = 0;
  for (let i = 1; i <= samples; i += 1) {
    const nx = qx + dqx;
    const ny = qy + dqy;
    dqx += ddqx;
    dqy += ddqy;
    const dx = nx - qx;
    const dy = ny - qy;
    accLen += Math.sqrt(dx * dx + dy * dy);
    qx = nx;
    qy = ny;
    _sampleX[i] = nx;
    _sampleY[i] = ny;
    _cumLen[i] = accLen;
  }

  const totalLen = accLen;
  const srcPad = src.ring === 'center' ? src.markerRadius + 22 : src.markerRadius + 12;
  const tgtPad = tgt.ring === 'center' ? tgt.markerRadius + 22 : tgt.markerRadius + 12;
  const startDist = Math.min(totalLen * 0.4, srcPad);
  const endDist = Math.max(startDist, totalLen - tgtPad);
  const usableLen = endDist - startDist;
  if (usableLen < 12) return [];

  const strengthSize =
    edge.strength === 'S' ? 12.6 : edge.strength === 'A' ? 11.88 : 11.16;
  const size =
    strengthSize *
    (edge.isClassWideMk ? 0.85 : 1) *
    (densityFactor < 1 ? 0.85 : 1);

  const fromDist = reverse ? endDist : startDist;
  const toDist = reverse ? startDist : endDist;
  const count = isDense
    ? Math.max(3, Math.min(6, Math.round(usableLen / (size * 1.65)) + 1))
    : Math.max(2, Math.round(usableLen / (size * 1.15)) + 1);

  const out: TrackChevron[] = new Array(count);
  const sign = reverse ? -1 : 1;
  const twoCxMinusSx = 2 * (cx - sx);
  const twoCyMinusSy = 2 * (cy - sy);
  const twoTxMinusCx = 2 * (tx - cx);
  const twoTyMinusCy = 2 * (ty - cy);
  const distSpan = toDist - fromDist;
  const invCountMinus1 = count === 1 ? 0 : 1 / (count - 1);

  let seg = reverse ? samples - 1 : 0;

  for (let i = 0; i < count; i += 1) {
    const frac = count === 1 ? 1 : i * invCountMinus1;
    let clamped = fromDist + distSpan * frac;
    if (clamped < 0) clamped = 0;
    else if (clamped > totalLen) clamped = totalLen;

    if (reverse) {
      while (seg > 0 && _cumLen[seg] > clamped) seg -= 1;
    } else {
      while (seg < samples - 1 && _cumLen[seg + 1] < clamped) seg += 1;
    }

    const d0 = _cumLen[seg];
    const d1 = _cumLen[seg + 1];
    const segFrac = d1 > d0 ? (clamped - d0) / (d1 - d0) : 0;
    const px = _sampleX[seg] + (_sampleX[seg + 1] - _sampleX[seg]) * segFrac;
    const py = _sampleY[seg] + (_sampleY[seg + 1] - _sampleY[seg]) * segFrac;
    const t = (seg + segFrac) * invSamples;
    const omt = 1 - t;
    const dx = omt * twoCxMinusSx + t * twoTxMinusCx;
    const dy = omt * twoCyMinusSy + t * twoTyMinusCy;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    const invLen = sign / len;
    const step = Math.min(
      CHEVRON_STEP_COUNT - 1,
      (frac * CHEVRON_STEP_COUNT) | 0,
    ) as ChevronStep;

    out[i] = {
      step,
      x: px,
      y: py,
      ux: dx * invLen,
      uy: dy * invLen,
      size,
    };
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
  const span = endDeg - startDeg;
  const invDenom = count === 1 ? 0 : 1 / (count - 1);

  for (let i = 0; i < count; i += 1) {
    const t = count === 1 ? 0.5 : i * invDenom;
    const angle = (startDeg + t * span) * DEG_TO_RAD;
    const r =
      staggerOuterRadius !== undefined && (i & 1) === 1
        ? staggerOuterRadius
        : radius;
    out.set(items[i].id, {
      node: items[i],
      x: Math.cos(angle) * r,
      y: Math.sin(angle) * r,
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
      staggerOuterRadius !== undefined && (i & 1) === 1
        ? staggerOuterRadius
        : radius;
    out.set(items[i].id, {
      node: items[i],
      x: Math.cos(angle) * r,
      y: Math.sin(angle) * r,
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
  rankMap: Map<string, number>,
) {
  const byTree = new Map<MkTree, MonkeyKnowledgeNode[]>();
  for (let i = 0; i < mks.length; i += 1) {
    const mk = mks[i];
    let list = byTree.get(mk.tree);
    if (!list) {
      list = [];
      byTree.set(mk.tree, list);
    }
    list.push(mk);
  }

  const activeTrees: MkTree[] = [];
  for (let i = 0; i < MK_TREES.length; i += 1) {
    const tree = MK_TREES[i];
    const list = byTree.get(tree);
    if (list && list.length > 0) {
      list.sort((a, b) => compareNodeByName(a, b, rankMap));
      activeTrees.push(tree);
    }
  }

  if (activeTrees.length === 0) return;

  const totalCount = mks.length;
  const gapDeg = activeTrees.length === 1 ? 0 : 8;
  const usableDeg = Math.max(120, 360 - gapDeg * activeTrees.length);

  const minSlice = Math.min(18, usableDeg / activeTrees.length);
  const extraPool = Math.max(0, usableDeg - minSlice * activeTrees.length);

  let cursor = startOffsetDeg;
  for (let i = 0; i < activeTrees.length; i += 1) {
    const tree = activeTrees[i];
    const list = byTree.get(tree)!;
    const sliceDeg = minSlice + (list.length / totalCount) * extraPool;
    const startDeg = cursor + 2;
    const endDeg = cursor + sliceDeg - 2;

    placeOnArc(list, innerRadius, startDeg, endDeg, 'outer', 8.5, out, outerRadius);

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
  rankMap: Map<string, number>,
) {
  const quadrantAngles: Record<TowerCategory, [number, number]> = {
    Primary: [190, 260],
    Military: [280, 350],
    Magic: [10, 80],
    Support: [100, 170],
  };

  const byCat = new Map<TowerCategory, TowerNode[]>();
  for (let i = 0; i < towers.length; i += 1) {
    const t = towers[i];
    let list = byCat.get(t.category);
    if (!list) {
      list = [];
      byCat.set(t.category, list);
    }
    list.push(t);
  }

  for (let i = 0; i < TOWER_CATEGORIES.length; i += 1) {
    const cat = TOWER_CATEGORIES[i];
    const list = byCat.get(cat);
    if (!list || list.length === 0) continue;
    list.sort((a, b) => compareNodeByName(a, b, rankMap));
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

  const rankMap = getNameRankMap();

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
      for (let i = 0; i < edges.length; i += 1) {
        const edge = edges[i];
        if (edge.sourceId === focusNode.id) directIds.add(edge.targetId);
        if (edge.targetId === focusNode.id) directIds.add(edge.sourceId);
      }

      const hop1: AnyNode[] = [];
      const hop2: AnyNode[] = [];
      for (let i = 0; i < nodes.length; i += 1) {
        const n = nodes[i];
        if (n.id === focusNode.id) continue;
        if (directIds.has(n.id)) hop1.push(n);
        else hop2.push(n);
      }

      const typeOrder = { hero: 0, tower: 1, mk: 2 } as const;
      const cmpEgo = (a: AnyNode, b: AnyNode) =>
        typeOrder[a.nodeType] - typeOrder[b.nodeType] ||
        compareNodeByName(a, b, rankMap);
      hop1.sort(cmpEgo);
      hop2.sort(cmpEgo);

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
          endAngle: TWO_PI,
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
          endAngle: TWO_PI,
          dashed: true,
          fullCircle: true,
        });
      }

      return finalizeBounds(positions, guides);
    }
  }

  const heroes: HeroNode[] = [];
  const towers: TowerNode[] = [];
  const mks: MonkeyKnowledgeNode[] = [];
  for (let i = 0; i < nodes.length; i += 1) {
    const n = nodes[i];
    if (n.nodeType === 'hero') heroes.push(n);
    else if (n.nodeType === 'tower') towers.push(n);
    else mks.push(n);
  }
  heroes.sort((a, b) => compareNodeByName(a, b, rankMap));
  towers.sort((a, b) => compareNodeByName(a, b, rankMap));
  mks.sort((a, b) => compareNodeByName(a, b, rankMap));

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
        endAngle: TWO_PI,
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
      rankMap,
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
        endAngle: TWO_PI,
        dashed: false,
        fullCircle: true,
      });
    }
    placeTowerQuadrants(towers, 440, 'middle', positions, guides, rankMap);
    return finalizeBounds(positions, guides);
  }

  if (filterState.preset === 'towers-mk' && heroes.length === 0) {
    placeTowerQuadrants(towers, 320, 'inner', positions, guides, rankMap);
    const useStagger = mks.length > 36;
    placeMkGroupsProportional(
      mks,
      useStagger ? 595 : 580,
      useStagger ? 690 : undefined,
      180,
      positions,
      guides,
      rankMap,
    );
    return finalizeBounds(positions, guides);
  }

  if (filterState.preset === 'tower-combos' && heroes.length === 0 && mks.length === 0) {
    placeTowerQuadrants(towers, 345, 'middle', positions, guides, rankMap);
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
        endAngle: TWO_PI,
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
        endAngle: TWO_PI,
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
      endAngle: TWO_PI,
      fullCircle: true,
    });
  }

  if (hasTowers) {
    const towerRadius = hasHeroes ? 510 : 350;
    placeTowerQuadrants(towers, towerRadius, 'middle', positions, guides, rankMap);
  }

  if (hasMks) {
    const innerMkR = hasTowers ? 790 : hasHeroes ? 460 : 380;
    const staggerMkR = mks.length > 42 ? innerMkR + 100 : undefined;
    placeMkGroupsProportional(mks, innerMkR, staggerMkR, 180, positions, guides, rankMap);
  }

  return finalizeBounds(positions, guides);
}

const PAIRED_TRACK_SPACING = 21;

function getEdgeTrack(
  src: PositionedNode,
  tgt: PositionedNode,
  edgeIndexInPair: number,
  pairTotal: number,
): { src: PositionedNode; tgt: PositionedNode; cx: number; cy: number } {
  const dx = tgt.x - src.x;
  const dy = tgt.y - src.y;
  const dist = Math.sqrt(dx * dx + dy * dy) || 1;
  const mx = (src.x + tgt.x) * 0.5;
  const my = (src.y + tgt.y) * 0.5;

  if (pairTotal > 1) {
    const orientation = src.node.id < tgt.node.id ? 1 : -1;
    const offset = (edgeIndexInPair - (pairTotal - 1) * 0.5) * PAIRED_TRACK_SPACING;
    const scale = (offset * orientation) / dist;
    const ox = -dy * scale;
    const oy = dx * scale;
    return {
      src: { ...src, x: src.x + ox, y: src.y + oy },
      tgt: { ...tgt, x: tgt.x + ox, y: tgt.y + oy },
      cx: mx + ox,
      cy: my + oy,
    };
  }
  if (src.ring === tgt.ring && src.ring !== 'center') {
    return { src, tgt, cx: mx * 0.72, cy: my * 0.72 };
  }
  const bend = Math.min(34, dist * 0.08);
  const invDist = bend / dist;
  return { src, tgt, cx: mx - dy * invDist, cy: my + dx * invDist };
}

function computeEdgeArrow(
  src: PositionedNode,
  tgt: PositionedNode,
  cx: number,
  cy: number,
): EdgeArrow {
  let tx = tgt.x - cx;
  let ty = tgt.y - cy;
  let len = Math.sqrt(tx * tx + ty * ty);
  if (len < 1e-3) {
    tx = tgt.x - src.x;
    ty = tgt.y - src.y;
    len = Math.sqrt(tx * tx + ty * ty) || 1;
  }
  const invLen = 1 / len;
  const ux = tx * invLen;
  const uy = ty * invLen;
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

function traceRoundedRect(
  target: CanvasRenderingContext2D | Path2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  target.moveTo(x + radius, y);
  target.arcTo(x + w, y, x + w, y + h, radius);
  target.arcTo(x + w, y + h, x, y + h, radius);
  target.arcTo(x, y + h, x, y, radius);
  target.arcTo(x, y, x + w, y, radius);
  target.closePath();
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  traceRoundedRect(ctx, x, y, w, h, r);
}

function buildStaticRenderGroups(
  nodes: PreparedNode[],
  edges: PreparedEdge[],
  guides: PreparedGuide[],
  densityFactor: number,
  hasPath2D: boolean,
): StaticNodeRenderGroups {
  const heroes: PreparedNode[] = [];
  const mks: PreparedNode[] = [];
  const nonMkNodes: PreparedNode[] = [];
  const paragonNodes: PreparedNode[] = [];
  const darkDotNodes: PreparedNode[] = [];
  const lightDotNodes: PreparedNode[] = [];
  const towersByFillMap = new Map<string, PreparedNode[]>();

  for (let i = 0; i < nodes.length; i += 1) {
    const n = nodes[i];
    if (n.isHero) {
      heroes.push(n);
      nonMkNodes.push(n);
    } else if (n.isTower) {
      nonMkNodes.push(n);
      let list = towersByFillMap.get(n.nodeFill);
      if (!list) {
        list = [];
        towersByFillMap.set(n.nodeFill, list);
      }
      list.push(n);
    } else {
      mks.push(n);
    }
    if (n.hasParagon) paragonNodes.push(n);
    if (n.dotFill === '#f5dd90') darkDotNodes.push(n);
    else lightDotNodes.push(n);
  }

  const towersByFill: Array<{ fill: string; nodes: PreparedNode[] }> = [];
  for (const [fill, list] of towersByFillMap.entries()) {
    towersByFill.push({ fill, nodes: list });
  }

  // Flat coordinate arrays for fast unculled drawing without object lookups
  const heroCoords = new Float64Array(heroes.length * 3);
  for (let i = 0; i < heroes.length; i += 1) {
    const n = heroes[i];
    heroCoords[i * 3] = n.x;
    heroCoords[i * 3 + 1] = n.y;
    heroCoords[i * 3 + 2] = n.r;
  }
  const mkCoords = new Float64Array(mks.length * 3);
  for (let i = 0; i < mks.length; i += 1) {
    const n = mks[i];
    mkCoords[i * 3] = n.x;
    mkCoords[i * 3 + 1] = n.y;
    mkCoords[i * 3 + 2] = n.r;
  }
  const paragonCoords = new Float64Array(paragonNodes.length * 2);
  for (let i = 0; i < paragonNodes.length; i += 1) {
    const n = paragonNodes[i];
    paragonCoords[i * 2] = n.x + n.r * 0.72;
    paragonCoords[i * 2 + 1] = n.y - n.r * 0.72;
  }
  const darkDotCoords = new Float64Array(darkDotNodes.length * 3);
  for (let i = 0; i < darkDotNodes.length; i += 1) {
    const n = darkDotNodes[i];
    darkDotCoords[i * 3] = n.x;
    darkDotCoords[i * 3 + 1] = n.y;
    darkDotCoords[i * 3 + 2] = n.isMk ? 3.2 : 4.2;
  }
  const lightDotCoords = new Float64Array(lightDotNodes.length * 3);
  for (let i = 0; i < lightDotNodes.length; i += 1) {
    const n = lightDotNodes[i];
    lightDotCoords[i * 3] = n.x;
    lightDotCoords[i * 3 + 1] = n.y;
    lightDotCoords[i * 3 + 2] = n.isMk ? 3.2 : 4.2;
  }

  // Group dense edges into 3 flat strength coordinate arrays (S=0, A=1, B=2)
  const sCounts = [0, 0, 0];
  for (let i = 0; i < edges.length; i += 1) {
    sCounts[STRENGTH_INDEX[edges[i].edge.strength]] += 1;
  }
  const denseStrengthCoords = [
    new Float64Array(sCounts[0] * 6),
    new Float64Array(sCounts[1] * 6),
    new Float64Array(sCounts[2] * 6),
  ];
  const sOff = [0, 0, 0];
  for (let i = 0; i < edges.length; i += 1) {
    const e = edges[i];
    const si = STRENGTH_INDEX[e.edge.strength];
    const arr = denseStrengthCoords[si];
    const o = sOff[si];
    arr[o] = e.srcX;
    arr[o + 1] = e.srcY;
    arr[o + 2] = e.cx;
    arr[o + 3] = e.cy;
    arr[o + 4] = e.tgtX;
    arr[o + 5] = e.tgtY;
    sOff[si] = o + 6;
  }
  const denseStrengthWidths = [
    SYNERGY_STRENGTH_META.S.strokeWidth,
    SYNERGY_STRENGTH_META.A.strokeWidth,
    SYNERGY_STRENGTH_META.B.strokeWidth,
  ];
  const denseStrengthOpacities = [
    SYNERGY_STRENGTH_META.S.defaultOpacity * densityFactor,
    SYNERGY_STRENGTH_META.A.defaultOpacity * densityFactor,
    SYNERGY_STRENGTH_META.B.defaultOpacity * densityFactor,
  ];

  let heroPath: Path2D | null = null;
  let towerPaths: Array<{ fill: string; path: Path2D }> | null = null;
  let mkPath: Path2D | null = null;
  let paragonPath: Path2D | null = null;
  let darkDotPath: Path2D | null = null;
  let lightDotPath: Path2D | null = null;

  if (hasPath2D) {
    if (heroes.length > 0) {
      heroPath = new Path2D();
      for (let i = 0; i < heroes.length; i += 1) {
        const n = heroes[i];
        heroPath.moveTo(n.x, n.y - n.r - 1.5);
        heroPath.lineTo(n.x + n.r + 1, n.y);
        heroPath.lineTo(n.x, n.y + n.r + 1.5);
        heroPath.lineTo(n.x - n.r - 1, n.y);
        heroPath.closePath();
      }
    }
    if (towersByFill.length > 0) {
      towerPaths = [];
      for (let g = 0; g < towersByFill.length; g += 1) {
        const group = towersByFill[g];
        const p = new Path2D();
        for (let i = 0; i < group.nodes.length; i += 1) {
          const n = group.nodes[i];
          p.moveTo(n.x + n.r, n.y);
          p.arc(n.x, n.y, n.r, 0, TWO_PI);
        }
        towerPaths.push({ fill: group.fill, path: p });
      }
    }
    if (mks.length > 0) {
      mkPath = new Path2D();
      for (let i = 0; i < mks.length; i += 1) {
        const n = mks[i];
        traceRoundedRect(mkPath, n.x - n.r, n.y - n.r, n.r * 2, n.r * 2, 3.5);
      }
    }
    if (paragonNodes.length > 0) {
      paragonPath = new Path2D();
      for (let i = 0; i < paragonNodes.length; i += 1) {
        const n = paragonNodes[i];
        const px = n.x + n.r * 0.72;
        const py = n.y - n.r * 0.72;
        paragonPath.moveTo(px + 3.5, py);
        paragonPath.arc(px, py, 3.5, 0, TWO_PI);
      }
    }
    if (darkDotNodes.length > 0) {
      darkDotPath = new Path2D();
      for (let i = 0; i < darkDotNodes.length; i += 1) {
        const n = darkDotNodes[i];
        const dr = n.isMk ? 3.2 : 4.2;
        darkDotPath.moveTo(n.x + dr, n.y);
        darkDotPath.arc(n.x, n.y, dr, 0, TWO_PI);
      }
    }
    if (lightDotNodes.length > 0) {
      lightDotPath = new Path2D();
      for (let i = 0; i < lightDotNodes.length; i += 1) {
        const n = lightDotNodes[i];
        const dr = n.isMk ? 3.2 : 4.2;
        lightDotPath.moveTo(n.x + dr, n.y);
        lightDotPath.arc(n.x, n.y, dr, 0, TWO_PI);
      }
    }
  }

  const guideSolidFull: PreparedGuide[] = [];
  const guideDashedFull: PreparedGuide[] = [];
  const guideSolidArc: PreparedGuide[] = [];
  const guideDashedArc: PreparedGuide[] = [];
  for (let i = 0; i < guides.length; i += 1) {
    const g = guides[i];
    if (g.guide.fullCircle) {
      if (g.guide.dashed) guideDashedFull.push(g);
      else guideSolidFull.push(g);
    } else {
      if (g.guide.dashed) guideDashedArc.push(g);
      else guideSolidArc.push(g);
    }
  }

  return {
    heroes,
    towersByFill,
    mks,
    nonMkNodes,
    paragonNodes,
    darkDotNodes,
    lightDotNodes,
    heroPath,
    towerPaths,
    mkPath,
    paragonPath,
    darkDotPath,
    lightDotPath,
    guideSolidFull,
    guideDashedFull,
    guideSolidArc,
    guideDashedArc,
    denseStrengthCoords,
    denseStrengthWidths,
    denseStrengthOpacities,
    heroCoords,
    mkCoords,
    paragonCoords,
    darkDotCoords,
    lightDotCoords,
  };
}

const HIT_GRID_DIM = 48;

function buildHitTestGrid(data: PreparedGraphData): HitTestGrid {
  const { minX, maxX, minY, maxY } = data.layout.bounds;
  const cols = HIT_GRID_DIM;
  const rows = HIT_GRID_DIM;
  const cellCount = cols * rows;
  const invCellW = cols / Math.max(1, maxX - minX);
  const invCellH = rows / Math.max(1, maxY - minY);

  // 1. Node center-cell CSR grid (1 entry per node -> < 2 us to build)
  const nodes = data.nodes;
  const nLen = nodes.length;
  const nodeCellCounts = new Int32Array(cellCount);
  const nodeCellIdx = new Int32Array(nLen);
  let maxNodeHitR = 0;

  for (let i = 0; i < nLen; i += 1) {
    const n = nodes[i];
    const hr = n.r + 4;
    if (hr > maxNodeHitR) maxNodeHitR = hr;
    let c = ((n.x - minX) * invCellW) | 0;
    let r = ((n.y - minY) * invCellH) | 0;
    if (c < 0) c = 0;
    else if (c >= cols) c = cols - 1;
    if (r < 0) r = 0;
    else if (r >= rows) r = rows - 1;
    const cell = r * cols + c;
    nodeCellIdx[i] = cell;
    nodeCellCounts[cell] += 1;
  }

  const nodeOffsets = new Int32Array(cellCount + 1);
  for (let c = 0; c < cellCount; c += 1) {
    nodeOffsets[c + 1] = nodeOffsets[c] + nodeCellCounts[c];
  }
  const nodeItems = new Int32Array(nLen);
  const nodeCursor = nodeOffsets.slice(0, cellCount);
  for (let i = 0; i < nLen; i += 1) {
    const cell = nodeCellIdx[i];
    nodeItems[nodeCursor[cell]++] = i;
  }

  // 2. Edge 10-segment polyline coordinates + CSR cell grid
  const edges = data.edges;
  const eLen = edges.length;
  const edgeCoords = new Float64Array(eLen * 22);
  const edgeCellCounts = new Int32Array(cellCount);

  // First pass: evaluate exact 10-segment quadratic Bézier points & count cell insertions
  for (let i = 0; i < eLen; i += 1) {
    const e = edges[i];
    const base = i * 22;
    const sx = e.srcX;
    const sy = e.srcY;
    const cx = e.cx;
    const cy = e.cy;
    const tx = e.tgtX;
    const ty = e.tgtY;

    edgeCoords[base] = sx;
    edgeCoords[base + 1] = sy;
    let prevX = sx;
    let prevY = sy;

    for (let s = 1; s <= 10; s += 1) {
      const t = s * 0.1;
      const omt = 1 - t;
      const qx = omt * omt * sx + 2 * omt * t * cx + t * t * tx;
      const qy = omt * omt * sy + 2 * omt * t * cy + t * t * ty;
      edgeCoords[base + s * 2] = qx;
      edgeCoords[base + s * 2 + 1] = qy;

      const sMinX = prevX < qx ? prevX : qx;
      const sMaxX = prevX > qx ? prevX : qx;
      const sMinY = prevY < qy ? prevY : qy;
      const sMaxY = prevY > qy ? prevY : qy;

      let c0 = ((sMinX - minX) * invCellW) | 0;
      let c1 = ((sMaxX - minX) * invCellW) | 0;
      let r0 = ((sMinY - minY) * invCellH) | 0;
      let r1 = ((sMaxY - minY) * invCellH) | 0;
      if (c0 < 0) c0 = 0;
      if (c1 >= cols) c1 = cols - 1;
      if (r0 < 0) r0 = 0;
      if (r1 >= rows) r1 = rows - 1;

      for (let r = r0; r <= r1; r += 1) {
        const rowOff = r * cols;
        for (let c = c0; c <= c1; c += 1) {
          edgeCellCounts[rowOff + c] += 1;
        }
      }
      prevX = qx;
      prevY = qy;
    }
  }

  const edgeOffsets = new Int32Array(cellCount + 1);
  for (let c = 0; c < cellCount; c += 1) {
    edgeOffsets[c + 1] = edgeOffsets[c] + edgeCellCounts[c];
  }
  const edgeItems = new Int32Array(edgeOffsets[cellCount]);
  const edgeCursor = edgeOffsets.slice(0, cellCount);

  // Second pass: populate flat CSR segment indices (edgeIdx << 4) | segIdx
  for (let i = 0; i < eLen; i += 1) {
    const base = i * 22;
    for (let s = 0; s < 10; s += 1) {
      const ax = edgeCoords[base + s * 2];
      const ay = edgeCoords[base + s * 2 + 1];
      const bx = edgeCoords[base + s * 2 + 2];
      const by = edgeCoords[base + s * 2 + 3];

      const sMinX = ax < bx ? ax : bx;
      const sMaxX = ax > bx ? ax : bx;
      const sMinY = ay < by ? ay : by;
      const sMaxY = ay > by ? ay : by;

      let c0 = ((sMinX - minX) * invCellW) | 0;
      let c1 = ((sMaxX - minX) * invCellW) | 0;
      let r0 = ((sMinY - minY) * invCellH) | 0;
      let r1 = ((sMaxY - minY) * invCellH) | 0;
      if (c0 < 0) c0 = 0;
      if (c1 >= cols) c1 = cols - 1;
      if (r0 < 0) r0 = 0;
      if (r1 >= rows) r1 = rows - 1;

      const packed = (i << 4) | s;
      for (let r = r0; r <= r1; r += 1) {
        const rowOff = r * cols;
        for (let c = c0; c <= c1; c += 1) {
          const cell = rowOff + c;
          edgeItems[edgeCursor[cell]++] = packed;
        }
      }
    }
  }

  return {
    cols,
    rows,
    minX,
    minY,
    invCellW,
    invCellH,
    maxNodeHitR,
    nodeOffsets,
    nodeItems,
    edgeCoords,
    edgeOffsets,
    edgeItems,
  };
}

// WeakMap cache for identical (nodes, edges, preset, focusNodeId) calls (e.g. toggling presets/tabs)
const _preparedCache = new WeakMap<
  SynergyEdge[],
  Map<string, { nodes: AnyNode[]; result: PreparedGraphData }>
>();

export function prepareGraphData(
  nodes: AnyNode[],
  edges: SynergyEdge[],
  filterState: GraphFilterState,
): PreparedGraphData {
  const cacheKey = `${filterState.preset}|${filterState.focusNodeId ?? ''}`;
  let byKey = _preparedCache.get(edges);
  if (byKey) {
    const hit = byKey.get(cacheKey);
    if (hit && hit.nodes === nodes) {
      return hit.result;
    }
  }

  const layout = computeGraphLayout(nodes, edges, filterState);
  const adjacency = new Map<string, Set<string>>();
  const degreeMap = new Map<string, number>();
  const edgesByNodeId = new Map<string, PreparedEdge[]>();

  const nLen = nodes.length;
  const eLen = edges.length;

  // Dense local indices + direct position array (eliminates ~2,700 Map.get calls in edge loop!)
  const localIdxById = new Map<string, number>();
  const posByLocalIdx: Array<PositionedNode | undefined> = new Array(nLen);
  const adjSetsByLocalIdx: Array<Set<string> | undefined> = new Array(nLen);
  const degreeByLocalIdx = new Int32Array(nLen);
  const edgesByLocalIdx: Array<PreparedEdge[] | undefined> = new Array(nLen);

  for (let i = 0; i < nLen; i += 1) {
    const id = nodes[i].id;
    localIdxById.set(id, i);
    posByLocalIdx[i] = layout.positions.get(id);
  }

  const edgeSrcLocal = new Int32Array(eLen);
  const edgeTgtLocal = new Int32Array(eLen);
  const pairCounts = new Map<number, number>();
  const seenPerPair = new Map<number, number>();

  for (let i = 0; i < eLen; i += 1) {
    const edge = edges[i];
    const sId = edge.sourceId;
    const tId = edge.targetId;

    const si = localIdxById.get(sId);
    const ti = localIdxById.get(tId);
    edgeSrcLocal[i] = si !== undefined ? si : -1;
    edgeTgtLocal[i] = ti !== undefined ? ti : -1;

    if (si !== undefined) {
      let srcAdj = adjSetsByLocalIdx[si];
      if (!srcAdj) {
        srcAdj = new Set();
        adjSetsByLocalIdx[si] = srcAdj;
        adjacency.set(sId, srcAdj);
      }
      srcAdj.add(tId);
      degreeByLocalIdx[si] += 1;
    } else {
      let srcAdj = adjacency.get(sId);
      if (!srcAdj) {
        srcAdj = new Set();
        adjacency.set(sId, srcAdj);
      }
      srcAdj.add(tId);
      degreeMap.set(sId, (degreeMap.get(sId) ?? 0) + 1);
    }

    if (ti !== undefined) {
      let tgtAdj = adjSetsByLocalIdx[ti];
      if (!tgtAdj) {
        tgtAdj = new Set();
        adjSetsByLocalIdx[ti] = tgtAdj;
        adjacency.set(tId, tgtAdj);
      }
      tgtAdj.add(sId);
      degreeByLocalIdx[ti] += 1;
    } else {
      let tgtAdj = adjacency.get(tId);
      if (!tgtAdj) {
        tgtAdj = new Set();
        adjacency.set(tId, tgtAdj);
      }
      tgtAdj.add(sId);
      degreeMap.set(tId, (degreeMap.get(tId) ?? 0) + 1);
    }

    if (si !== undefined && ti !== undefined) {
      const pk = si < ti ? si * 4096 + ti : ti * 4096 + si;
      pairCounts.set(pk, (pairCounts.get(pk) ?? 0) + 1);
    }
  }

  for (let i = 0; i < nLen; i += 1) {
    const deg = degreeByLocalIdx[i];
    if (deg > 0) degreeMap.set(nodes[i].id, deg);
  }

  const preparedGuides: PreparedGuide[] = new Array(layout.guides.length);
  for (let i = 0; i < layout.guides.length; i += 1) {
    const guide = layout.guides[i];
    const midAngle = guide.fullCircle
      ? -Math.PI / 2
      : (guide.startAngle + guide.endAngle) * 0.5;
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
          : labelPos.x - pillW * 0.5;
    const pillY = labelPos.y + yOffset - pillH * 0.5;

    preparedGuides[i] = {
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
  }

  const preparedNodes: PreparedNode[] = [];
  const nodeById = new Map<string, PreparedNode>();

  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i];
    const pos = layout.positions.get(node.id);
    if (!pos) continue;

    const isMk = node.nodeType === 'mk';
    const r = isMk ? Math.min(pos.markerRadius, 12) : pos.markerRadius;
    const isCenter = pos.ring === 'center';
    const cosA = Math.cos(pos.angle);
    const sinA = Math.sin(pos.angle);
    const labelOffset = r + (isMk ? 12 : 13);
    const nearPole = !isCenter && Math.abs(sinA) > 0.78;

    let labelX = 0;
    let labelY = r + 18;
    let textAlign: CanvasTextAlign = 'center';
    let textBaseline: CanvasTextBaseline = 'top';

    if (!isCenter) {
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
            pos.ring === 'outer' && (pos.ringIndex & 1) === 1 ? 8 : 0;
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
      nodeFill: getNodeCardBackground(node),
      dotFill: isNodeCardDark(node) ? '#f5dd90' : '#324376',
      labelX: pos.x + labelX,
      labelY: pos.y + labelY,
      textAlign,
      textBaseline,
      isHero: node.nodeType === 'hero',
      isTower: node.nodeType === 'tower',
      isMk,
      hasParagon: node.nodeType === 'tower' && Boolean(node.paragonName),
    };

    preparedNodes.push(prepared);
    nodeById.set(node.id, prepared);
  }

  const isDense = edges.length > 260;
  const densityFactor = isDense ? 0.65 : 1;
  const preparedEdges: PreparedEdge[] = [];
  const edgeById = new Map<string, PreparedEdge>();
  // Fixed-size slot arrays eliminate ~4,500 Map/string allocations
  const edgeBucketSlots: Array<EdgeBucket | undefined> = new Array(42);
  // Slots 0..5 = classWide steps 0..5, Slots 6..11 = normal steps 0..5 (already in final sort order!)
  const chevronBucketSlots: Array<ChevronBucket | undefined> = new Array(12);
  const hasPath2D = typeof Path2D !== 'undefined';

  const focusNodeId = filterState.focusNodeId;
  for (let i = 0; i < eLen; i += 1) {
    const si = edgeSrcLocal[i];
    const ti = edgeTgtLocal[i];
    if (si < 0 || ti < 0) continue;
    const sourceNode = posByLocalIdx[si];
    const targetNode = posByLocalIdx[ti];
    if (!sourceNode || !targetNode) continue;

    const edge = edges[i];
    const pk = si < ti ? si * 4096 + ti : ti * 4096 + si;
    const total = pairCounts.get(pk) ?? 1;
    let idx = 0;
    if (total > 1) {
      idx = seenPerPair.get(pk) ?? 0;
      seenPerPair.set(pk, idx + 1);
    }

    const { src, tgt, cx, cy } = getEdgeTrack(sourceNode, targetNode, idx, total);
    const reverse =
      focusNodeId === edge.targetId ||
      (focusNodeId !== edge.sourceId &&
        sourceNode.x * sourceNode.x + sourceNode.y * sourceNode.y >
          targetNode.x * targetNode.x + targetNode.y * targetNode.y);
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
      reverse,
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

    let srcList = edgesByLocalIdx[si];
    if (!srcList) {
      srcList = [];
      edgesByLocalIdx[si] = srcList;
      edgesByNodeId.set(edge.sourceId, srcList);
    }
    srcList.push(preparedEdge);

    if (ti !== si) {
      let tgtList = edgesByLocalIdx[ti];
      if (!tgtList) {
        tgtList = [];
        edgesByLocalIdx[ti] = tgtList;
        edgesByNodeId.set(edge.targetId, tgtList);
      }
      tgtList.push(preparedEdge);
    }

    const bSlot =
      (KIND_INDEX[edge.kind] * 3 + STRENGTH_INDEX[edge.strength]) * 2 + (dashed ? 1 : 0);
    let bucket = edgeBucketSlots[bSlot];
    if (!bucket) {
      bucket = {
        key: `${edge.kind}|${edge.strength}|${dashed ? 1 : 0}`,
        color,
        strokeWidth: strengthMeta.strokeWidth,
        opacity: strengthMeta.defaultOpacity * densityFactor,
        dashed,
        edges: [],
        path: hasPath2D ? new Path2D() : null,
      };
      edgeBucketSlots[bSlot] = bucket;
    }
    bucket.edges.push(preparedEdge);
    if (bucket.path) {
      bucket.path.moveTo(src.x, src.y);
      bucket.path.quadraticCurveTo(cx, cy, tgt.x, tgt.y);
    }

    const cBase = dashed ? 0 : 6;
    for (let cIdx = 0; cIdx < chevrons.length; cIdx += 1) {
      const ch = chevrons[cIdx];
      const cSlot = cBase + ch.step;
      let cBucket = chevronBucketSlots[cSlot];
      if (!cBucket) {
        const pal = TRACK_CHEVRON_PALETTE[ch.step];
        cBucket = {
          key: `${ch.step}|${dashed ? 1 : 0}`,
          step: ch.step,
          classWide: dashed,
          color: pal.fill,
          strokeColor: pal.stroke,
          opacity: pal.alpha * (dashed ? 0.62 : 1) * densityFactor,
          chevrons: [],
          path: hasPath2D ? new Path2D() : null,
        };
        chevronBucketSlots[cSlot] = cBucket;
      }
      cBucket.chevrons.push(ch);
      if (cBucket.path) {
        traceBtdChevron(cBucket.path, ch.x, ch.y, ch.ux, ch.uy, ch.size, false);
      }
    }
  }

  const edgeBuckets: EdgeBucket[] = [];
  for (let i = 0; i < 42; i += 1) {
    const b = edgeBucketSlots[i];
    if (b) edgeBuckets.push(b);
  }

  // Already in exact order: classWide steps 0..5, then normal steps 0..5
  const chevronBuckets: ChevronBucket[] = [];
  for (let i = 0; i < 12; i += 1) {
    const cb = chevronBucketSlots[i];
    if (cb) chevronBuckets.push(cb);
  }

  const renderGroups = buildStaticRenderGroups(
    preparedNodes,
    preparedEdges,
    preparedGuides,
    densityFactor,
    hasPath2D,
  );

  const result: PreparedGraphData = {
    layout,
    guides: preparedGuides,
    nodes: preparedNodes,
    nodeById,
    edges: preparedEdges,
    edgeById,
    edgesByNodeId,
    edgeBuckets,
    chevronBuckets,
    adjacency,
    degreeMap,
    densityFactor,
    _hitGrid: null,
    _renderGroups: renderGroups,
  };

  if (!byKey) {
    byKey = new Map();
    _preparedCache.set(edges, byKey);
  }
  byKey.set(cacheKey, { nodes, result });

  return result;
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

  for (let b = 0; b < data.chevronBuckets.length; b += 1) {
    const bucket = data.chevronBuckets[b];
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
  const centerX = (minX + maxX) * 0.5;
  const centerY = (minY + maxY) * 0.5;
  return {
    scale: nextScale,
    x: viewportWidth * 0.5 - centerX * nextScale,
    y: viewportHeight * 0.5 - centerY * nextScale,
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
    x: viewportWidth * 0.5 - node.x * nextScale,
    y: viewportHeight * 0.5 - node.y * nextScale,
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

  let grid = data._hitGrid;
  if (!grid) {
    grid = buildHitTestGrid(data);
    data._hitGrid = grid;
  }

  const {
    cols,
    rows,
    minX,
    minY,
    invCellW,
    invCellH,
    maxNodeHitR,
    nodeOffsets,
    nodeItems,
    edgeCoords,
    edgeOffsets,
    edgeItems,
  } = grid;

  // 1. Check nodes in spatial grid cells overlapping searchR (highest index wins = reverse draw order)
  const minScreenHit = 10 / scale;
  const searchR = maxNodeHitR > minScreenHit ? maxNodeHitR : minScreenHit;

  let nc0 = ((worldX - searchR - minX) * invCellW) | 0;
  let nc1 = ((worldX + searchR - minX) * invCellW) | 0;
  let nr0 = ((worldY - searchR - minY) * invCellH) | 0;
  let nr1 = ((worldY + searchR - minY) * invCellH) | 0;

  if (nc1 >= 0 && nc0 < cols && nr1 >= 0 && nr0 < rows) {
    if (nc0 < 0) nc0 = 0;
    if (nc1 >= cols) nc1 = cols - 1;
    if (nr0 < 0) nr0 = 0;
    if (nr1 >= rows) nr1 = rows - 1;

    const nodes = data.nodes;
    let bestNodeIdx = -1;

    for (let r = nr0; r <= nr1; r += 1) {
      const rowOff = r * cols;
      for (let c = nc0; c <= nc1; c += 1) {
        const cell = rowOff + c;
        const start = nodeOffsets[cell];
        const end = nodeOffsets[cell + 1];
        for (let k = start; k < end; k += 1) {
          const idx = nodeItems[k];
          if (idx <= bestNodeIdx) continue;
          const n = nodes[idx];
          const hitR = n.r + 4 > minScreenHit ? n.r + 4 : minScreenHit;
          const dx = worldX - n.x;
          const dy = worldY - n.y;
          if (dx * dx + dy * dy <= hitR * hitR) {
            bestNodeIdx = idx;
          }
        }
      }
    }

    if (bestNodeIdx >= 0) {
      return { type: 'node', id: nodes[bestNodeIdx].id };
    }
  }

  // 2. Check edge segments in spatial grid cells overlapping tol
  const tol = 9 > minScreenHit ? 9 : minScreenHit;
  let ec0 = ((worldX - tol - minX) * invCellW) | 0;
  let ec1 = ((worldX + tol - minX) * invCellW) | 0;
  let er0 = ((worldY - tol - minY) * invCellH) | 0;
  let er1 = ((worldY + tol - minY) * invCellH) | 0;

  if (ec1 < 0 || ec0 >= cols || er1 < 0 || er0 >= rows) {
    return null;
  }

  if (ec0 < 0) ec0 = 0;
  if (ec1 >= cols) ec1 = cols - 1;
  if (er0 < 0) er0 = 0;
  if (er1 >= rows) er1 = rows - 1;

  let bestDistSq = tol * tol;
  let bestEdgeIdx = data.edges.length;

  for (let r = er0; r <= er1; r += 1) {
    const rowOff = r * cols;
    for (let c = ec0; c <= ec1; c += 1) {
      const cell = rowOff + c;
      const start = edgeOffsets[cell];
      const end = edgeOffsets[cell + 1];
      for (let k = start; k < end; k += 1) {
        const packed = edgeItems[k];
        const edgeIdx = packed >> 4;
        const segIdx = packed & 15;
        const off = edgeIdx * 22 + segIdx * 2;
        const ax = edgeCoords[off];
        const ay = edgeCoords[off + 1];
        const bx = edgeCoords[off + 2];
        const by = edgeCoords[off + 3];
        if (
          (ax < worldX - tol && bx < worldX - tol) ||
          (ax > worldX + tol && bx > worldX + tol) ||
          (ay < worldY - tol && by < worldY - tol) ||
          (ay > worldY + tol && by > worldY + tol)
        ) {
          continue;
        }
        const abx = bx - ax;
        const aby = by - ay;
        const lenSq = abx * abx + aby * aby;
        let dx: number;
        let dy: number;
        if (lenSq < 1e-6) {
          dx = worldX - ax;
          dy = worldY - ay;
        } else {
          let t = ((worldX - ax) * abx + (worldY - ay) * aby) / lenSq;
          if (t < 0) t = 0;
          else if (t > 1) t = 1;
          dx = worldX - (ax + t * abx);
          dy = worldY - (ay + t * aby);
        }
        const dSq = dx * dx + dy * dy;
        if (dSq < bestDistSq || (dSq === bestDistSq && edgeIdx < bestEdgeIdx)) {
          bestDistSq = dSq;
          bestEdgeIdx = edgeIdx;
        }
      }
    }
  }

  return bestEdgeIdx < data.edges.length
    ? { type: 'edge', id: data.edges[bestEdgeIdx].id }
    : null;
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

  const invScale = 1 / scale;
  const margin = 160 * invScale + 40;
  const viewMinX = -transform.x * invScale - margin;
  const viewMaxX = (viewportWidth - transform.x) * invScale + margin;
  const viewMinY = -transform.y * invScale - margin;
  const viewMaxY = (viewportHeight - transform.y) * invScale + margin;

  const activeHighlightNodeId = hoveredNodeId ?? selectedNodeId;
  const activeHighlightEdgeId = hoveredEdgeId ?? selectedEdgeId;
  const hasHighlight =
    hoveredNodeId !== null ||
    hoveredEdgeId !== null ||
    selectedNodeId !== null ||
    selectedEdgeId !== null;

  let highlightedNodeIds: Set<string> | null = null;
  if (hasHighlight) {
    if (hoveredNodeId !== null) {
      highlightedNodeIds = new Set<string>([hoveredNodeId]);
      const neighbors = data.adjacency.get(hoveredNodeId);
      if (neighbors) {
        for (const nId of neighbors) highlightedNodeIds.add(nId);
      }
    } else if (activeHighlightEdgeId !== null) {
      const activeHighlightEdge = data.edgeById.get(activeHighlightEdgeId) ?? null;
      if (activeHighlightEdge !== null) {
        highlightedNodeIds = new Set<string>([
          activeHighlightEdge.edge.sourceId,
          activeHighlightEdge.edge.targetId,
        ]);
      }
    } else if (selectedNodeId !== null) {
      highlightedNodeIds = new Set<string>([selectedNodeId]);
      const neighbors = data.adjacency.get(selectedNodeId);
      if (neighbors) {
        for (const nId of neighbors) highlightedNodeIds.add(nId);
      }
    }
  }

  let groups = data._renderGroups;
  if (!groups) {
    groups = buildStaticRenderGroups(
      data.nodes,
      data.edges,
      data.guides,
      data.densityFactor,
      typeof Path2D !== 'undefined',
    );
    data._renderGroups = groups;
  }

  const bounds = data.layout.bounds;
  const fullBoundsInView =
    bounds.minX >= viewMinX &&
    bounds.maxX <= viewMaxX &&
    bounds.minY >= viewMinY &&
    bounds.maxY <= viewMaxY;

  // Pass 1: Architectural Ring & Quadrant Guide Lines (batched by style -> <=4 strokes)
  ctx.strokeStyle = '#7b6543';
  if (groups.guideSolidFull.length > 0) {
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 1.35;
    ctx.setLineDash(DASH_EMPTY);
    ctx.beginPath();
    for (let i = 0; i < groups.guideSolidFull.length; i += 1) {
      const r = groups.guideSolidFull[i].guide.radius;
      ctx.moveTo(r, 0);
      ctx.arc(0, 0, r, 0, TWO_PI);
    }
    ctx.stroke();
  }
  if (groups.guideDashedFull.length > 0) {
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 1.35;
    ctx.setLineDash(DASH_GUIDE_CIRCLE);
    ctx.beginPath();
    for (let i = 0; i < groups.guideDashedFull.length; i += 1) {
      const r = groups.guideDashedFull[i].guide.radius;
      ctx.moveTo(r, 0);
      ctx.arc(0, 0, r, 0, TWO_PI);
    }
    ctx.stroke();
  }
  if (groups.guideSolidArc.length > 0) {
    ctx.globalAlpha = 0.26;
    ctx.lineWidth = 1.75;
    ctx.setLineDash(DASH_EMPTY);
    ctx.beginPath();
    for (let i = 0; i < groups.guideSolidArc.length; i += 1) {
      const g = groups.guideSolidArc[i].guide;
      ctx.moveTo(Math.cos(g.startAngle) * g.radius, Math.sin(g.startAngle) * g.radius);
      ctx.arc(0, 0, g.radius, g.startAngle, g.endAngle, g.endAngle < g.startAngle);
    }
    ctx.stroke();
  }
  if (groups.guideDashedArc.length > 0) {
    ctx.globalAlpha = 0.26;
    ctx.lineWidth = 1.75;
    ctx.setLineDash(DASH_GUIDE_ARC);
    ctx.beginPath();
    for (let i = 0; i < groups.guideDashedArc.length; i += 1) {
      const g = groups.guideDashedArc[i].guide;
      ctx.moveTo(Math.cos(g.startAngle) * g.radius, Math.sin(g.startAngle) * g.radius);
      ctx.arc(0, 0, g.radius, g.startAngle, g.endAngle, g.endAngle < g.startAngle);
    }
    ctx.stroke();
  }
  ctx.setLineDash(DASH_EMPTY);

  // Pass 2: Base BTD6 Track Chevron Trails (GPU Bitmap Cache, Path2D, or Vector Fallback)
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
    const cBuckets = data.chevronBuckets;
    const hasPrebuiltPaths = cBuckets.length > 0 && cBuckets[0].path !== null;
    const isDenseFallback = data.edges.length > 260;

    if (hasPrebuiltPaths) {
      // Real browsers: render all full curved BTD6 chevrons via pre-baked Path2D (<=12 draw calls!)
      ctx.lineWidth = isDenseFallback ? 1.2 : 1.6;
      for (let b = 0; b < cBuckets.length; b += 1) {
        const bucket = cBuckets[b];
        if (!bucket.path) continue;
        ctx.fillStyle = bucket.color;
        ctx.strokeStyle = bucket.strokeColor;
        ctx.globalAlpha = hasHighlight ? 0.08 : bucket.opacity;
        ctx.fill(bucket.path);
        ctx.stroke(bucket.path);
      }
    } else if (isDenseFallback && scale < 0.65) {
      // Dense zoomed-out vector fallback (no edgeCache / no Path2D): 3 strength-batched flat typed-array passes!
      ctx.strokeStyle = '#34c942';
      const coordsByStrength = groups.denseStrengthCoords;
      const widthsByStrength = groups.denseStrengthWidths;
      const opacitiesByStrength = groups.denseStrengthOpacities;
      if (fullBoundsInView) {
        for (let s = 0; s < 3; s += 1) {
          const arr = coordsByStrength[s];
          const len = arr.length;
          if (len === 0) continue;
          ctx.beginPath();
          for (let i = 0; i < len; i += 6) {
            ctx.moveTo(arr[i], arr[i + 1]);
            ctx.quadraticCurveTo(arr[i + 2], arr[i + 3], arr[i + 4], arr[i + 5]);
          }
          ctx.lineWidth = widthsByStrength[s];
          ctx.globalAlpha = hasHighlight ? 0.08 : opacitiesByStrength[s];
          ctx.stroke();
        }
      } else {
        for (let s = 0; s < 3; s += 1) {
          const arr = coordsByStrength[s];
          const len = arr.length;
          if (len === 0) continue;
          ctx.beginPath();
          let drewAny = false;
          for (let i = 0; i < len; i += 6) {
            const sx = arr[i];
            const sy = arr[i + 1];
            const cx = arr[i + 2];
            const cy = arr[i + 3];
            const tx = arr[i + 4];
            const ty = arr[i + 5];
            if (
              (sx < viewMinX && cx < viewMinX && tx < viewMinX) ||
              (sx > viewMaxX && cx > viewMaxX && tx > viewMaxX) ||
              (sy < viewMinY && cy < viewMinY && ty < viewMinY) ||
              (sy > viewMaxY && cy > viewMaxY && ty > viewMaxY)
            ) {
              continue;
            }
            ctx.moveTo(sx, sy);
            ctx.quadraticCurveTo(cx, cy, tx, ty);
            drewAny = true;
          }
          if (drewAny) {
            ctx.lineWidth = widthsByStrength[s];
            ctx.globalAlpha = hasHighlight ? 0.08 : opacitiesByStrength[s];
            ctx.stroke();
          }
        }
      }
    } else {
      for (let s = 0; s < CHEVRON_STEP_COUNT; s += 1) _stepScratch[s].length = 0;
      const edges = data.edges;
      for (let i = 0; i < edges.length; i += 1) {
        const e = edges[i];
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
          _stepScratch[ch.step].push(ch);
        }
      }
      ctx.lineWidth = isDenseFallback ? 1.2 : 1.6;
      for (let step = 0; step < CHEVRON_STEP_COUNT; step += 1) {
        const list = _stepScratch[step];
        if (list.length === 0) continue;
        const pal = TRACK_CHEVRON_PALETTE[step];
        ctx.beginPath();
        for (let k = 0; k < list.length; k += 1) {
          const ch = list[k];
          traceBtdChevron(ctx, ch.x, ch.y, ch.ux, ch.uy, ch.size, isDenseFallback);
        }
        ctx.fillStyle = pal.fill;
        ctx.strokeStyle = pal.stroke;
        ctx.globalAlpha = hasHighlight ? 0.08 : pal.alpha * data.densityFactor;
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

    for (let s = 0; s < CHEVRON_STEP_COUNT; s += 1) _stepScratch[s].length = 0;
    for (const e of emphasized.values()) {
      for (let i = 0; i < e.chevrons.length; i += 1) {
        const ch = e.chevrons[i];
        _stepScratch[ch.step].push(ch);
      }
    }

    ctx.lineWidth = 2.1;
    for (let step = 0; step < CHEVRON_STEP_COUNT; step += 1) {
      const list = _stepScratch[step];
      if (list.length === 0) continue;
      const pal = TRACK_CHEVRON_PALETTE[step];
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

  // Pass 4: Guide Label Pills (batched pill fill/stroke -> 1 fill + 1 stroke!)
  if (data.guides.length > 0) {
    ctx.beginPath();
    for (let i = 0; i < data.guides.length; i += 1) {
      const g = data.guides[i];
      traceRoundedRect(ctx, g.pillX, g.pillY, g.pillW, g.pillH, 6);
    }
    ctx.globalAlpha = 0.94;
    ctx.fillStyle = '#fdf6e3';
    ctx.fill();
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = '#1b2442';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.globalAlpha = 1;
    ctx.font = GUIDE_FONT;
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = '#fdf6e3';
    ctx.lineWidth = 3;
    ctx.fillStyle = '#324376';
    let lastAlign: CanvasTextAlign | '' = '';
    for (let i = 0; i < data.guides.length; i += 1) {
      const g = data.guides[i];
      if (g.textAlign !== lastAlign) {
        ctx.textAlign = g.textAlign;
        lastAlign = g.textAlign;
      }
      ctx.strokeText(g.upperLabel, g.labelX, g.labelY);
      ctx.fillText(g.upperLabel, g.labelX, g.labelY);
    }
  }

  // Pass 5: Entity Node Shapes
  const portraits = opts.portraits;
  const hasPortraits = portraits !== undefined && portraits.size > 0;

  if (!hasHighlight) {
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#1b2442';

    // Heroes (all share same fill & diamond shape)
    if (groups.heroes.length > 0) {
      ctx.fillStyle = PALETTE.heroSurface;
      ctx.lineWidth = 2.2;
      if (groups.heroPath) {
        ctx.fill(groups.heroPath);
        ctx.stroke(groups.heroPath);
      } else if (fullBoundsInView) {
        const hc = groups.heroCoords;
        ctx.beginPath();
        for (let i = 0; i < hc.length; i += 3) {
          const x = hc[i];
          const y = hc[i + 1];
          const r = hc[i + 2];
          ctx.moveTo(x, y - r - 1.5);
          ctx.lineTo(x + r + 1, y);
          ctx.lineTo(x, y + r + 1.5);
          ctx.lineTo(x - r - 1, y);
          ctx.closePath();
        }
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        let drew = false;
        for (let i = 0; i < groups.heroes.length; i += 1) {
          const n = groups.heroes[i];
          if (n.x + n.r < viewMinX || n.x - n.r > viewMaxX || n.y + n.r < viewMinY || n.y - n.r > viewMaxY) continue;
          ctx.moveTo(n.x, n.y - n.r - 1.5);
          ctx.lineTo(n.x + n.r + 1, n.y);
          ctx.lineTo(n.x, n.y + n.r + 1.5);
          ctx.lineTo(n.x - n.r - 1, n.y);
          ctx.closePath();
          drew = true;
        }
        if (drew) {
          ctx.fill();
          ctx.stroke();
        }
      }
    }

    // Towers (grouped into at most 4 category fills)
    if (groups.towerPaths) {
      ctx.lineWidth = 2.2;
      for (let g = 0; g < groups.towerPaths.length; g += 1) {
        const tp = groups.towerPaths[g];
        ctx.fillStyle = tp.fill;
        ctx.fill(tp.path);
        ctx.stroke(tp.path);
      }
    } else if (groups.towersByFill.length > 0) {
      ctx.lineWidth = 2.2;
      for (let g = 0; g < groups.towersByFill.length; g += 1) {
        const grp = groups.towersByFill[g];
        ctx.beginPath();
        let drew = false;
        for (let i = 0; i < grp.nodes.length; i += 1) {
          const n = grp.nodes[i];
          if (n.x + n.r < viewMinX || n.x - n.r > viewMaxX || n.y + n.r < viewMinY || n.y - n.r > viewMaxY) continue;
          ctx.moveTo(n.x + n.r, n.y);
          ctx.arc(n.x, n.y, n.r, 0, TWO_PI);
          drew = true;
        }
        if (drew) {
          ctx.fillStyle = grp.fill;
          ctx.fill();
          ctx.stroke();
        }
      }
    }

    // MKs (all 145 share exact same fill, stroke, and rounded-square shape!)
    if (groups.mks.length > 0) {
      ctx.fillStyle = PALETTE.mkSurface;
      ctx.lineWidth = 1.8;
      if (groups.mkPath) {
        ctx.fill(groups.mkPath);
        ctx.stroke(groups.mkPath);
      } else if (fullBoundsInView) {
        const mc = groups.mkCoords;
        const smallMk = scale < 0.7;
        ctx.beginPath();
        if (smallMk) {
          for (let i = 0; i < mc.length; i += 3) {
            const x0 = mc[i] - mc[i + 2];
            const y0 = mc[i + 1] - mc[i + 2];
            const d = mc[i + 2] * 2;
            ctx.moveTo(x0, y0);
            ctx.lineTo(x0 + d, y0);
            ctx.lineTo(x0 + d, y0 + d);
            ctx.lineTo(x0, y0 + d);
            ctx.closePath();
          }
        } else {
          for (let i = 0; i < mc.length; i += 3) {
            const r = mc[i + 2];
            traceRoundedRect(ctx, mc[i] - r, mc[i + 1] - r, r * 2, r * 2, 3.5);
          }
        }
        ctx.fill();
        ctx.stroke();
      } else {
        const smallMk = scale < 0.7;
        ctx.beginPath();
        let drew = false;
        for (let i = 0; i < groups.mks.length; i += 1) {
          const n = groups.mks[i];
          if (n.x + n.r < viewMinX || n.x - n.r > viewMaxX || n.y + n.r < viewMinY || n.y - n.r > viewMaxY) continue;
          const x0 = n.x - n.r;
          const y0 = n.y - n.r;
          const d = n.r * 2;
          if (smallMk) {
            ctx.moveTo(x0, y0);
            ctx.lineTo(x0 + d, y0);
            ctx.lineTo(x0 + d, y0 + d);
            ctx.lineTo(x0, y0 + d);
            ctx.closePath();
          } else {
            traceRoundedRect(ctx, x0, y0, d, d, 3.5);
          }
          drew = true;
        }
        if (drew) {
          ctx.fill();
          ctx.stroke();
        }
      }
    }

    // Portraits & center fallback dots
    if (!hasPortraits) {
      if (groups.darkDotPath) {
        ctx.fillStyle = '#f5dd90';
        ctx.fill(groups.darkDotPath);
      } else if (groups.darkDotCoords.length > 0) {
        const dc = groups.darkDotCoords;
        ctx.beginPath();
        if (fullBoundsInView) {
          for (let i = 0; i < dc.length; i += 3) {
            ctx.moveTo(dc[i] + dc[i + 2], dc[i + 1]);
            ctx.arc(dc[i], dc[i + 1], dc[i + 2], 0, TWO_PI);
          }
          ctx.fillStyle = '#f5dd90';
          ctx.fill();
        } else {
          let drew = false;
          for (let i = 0; i < dc.length; i += 3) {
            const x = dc[i];
            const y = dc[i + 1];
            const dr = dc[i + 2];
            if (x + 15 < viewMinX || x - 15 > viewMaxX || y + 15 < viewMinY || y - 15 > viewMaxY) continue;
            ctx.moveTo(x + dr, y);
            ctx.arc(x, y, dr, 0, TWO_PI);
            drew = true;
          }
          if (drew) {
            ctx.fillStyle = '#f5dd90';
            ctx.fill();
          }
        }
      }
      if (groups.lightDotPath) {
        ctx.fillStyle = '#324376';
        ctx.fill(groups.lightDotPath);
      } else if (groups.lightDotCoords.length > 0) {
        const lc = groups.lightDotCoords;
        ctx.beginPath();
        if (fullBoundsInView) {
          for (let i = 0; i < lc.length; i += 3) {
            ctx.moveTo(lc[i] + lc[i + 2], lc[i + 1]);
            ctx.arc(lc[i], lc[i + 1], lc[i + 2], 0, TWO_PI);
          }
          ctx.fillStyle = '#324376';
          ctx.fill();
        } else {
          let drew = false;
          for (let i = 0; i < lc.length; i += 3) {
            const x = lc[i];
            const y = lc[i + 1];
            const dr = lc[i + 2];
            if (x + 15 < viewMinX || x - 15 > viewMaxX || y + 15 < viewMinY || y - 15 > viewMaxY) continue;
            ctx.moveTo(x + dr, y);
            ctx.arc(x, y, dr, 0, TWO_PI);
            drew = true;
          }
          if (drew) {
            ctx.fillStyle = '#324376';
            ctx.fill();
          }
        }
      }
    } else {
      // Draw portraits for heroes/towers and batched dots for MKs & unloaded portraits
      for (let i = 0; i < groups.nonMkNodes.length; i += 1) {
        const n = groups.nonMkNodes[i];
        if (n.x + n.r < viewMinX || n.x - n.r > viewMaxX || n.y + n.r < viewMinY || n.y - n.r > viewMaxY) continue;
        const portrait = portraits.get(n.id);
        if (portrait) {
          const factor = (n.r * 1.85) / Math.max(portrait.naturalWidth, portrait.naturalHeight);
          const w = portrait.naturalWidth * factor;
          const h = portrait.naturalHeight * factor;
          ctx.drawImage(portrait, n.x - w * 0.5, n.y - h * 0.5, w, h);
        } else {
          ctx.beginPath();
          ctx.arc(n.x, n.y, 4.2, 0, TWO_PI);
          ctx.fillStyle = n.dotFill;
          ctx.fill();
        }
      }
      if (groups.mks.length > 0) {
        ctx.beginPath();
        let drew = false;
        for (let i = 0; i < groups.mks.length; i += 1) {
          const n = groups.mks[i];
          if (n.x + n.r < viewMinX || n.x - n.r > viewMaxX || n.y + n.r < viewMinY || n.y - n.r > viewMaxY) continue;
          ctx.moveTo(n.x + 3.2, n.y);
          ctx.arc(n.x, n.y, 3.2, 0, TWO_PI);
          drew = true;
        }
        if (drew) {
          ctx.fillStyle = '#324376';
          ctx.fill();
        }
      }
    }

    // Paragon Gold Crown Dots (all 14 batched into 1 fill + 1 stroke)
    if (groups.paragonNodes.length > 0) {
      ctx.fillStyle = '#f5dd90';
      ctx.strokeStyle = '#1b2442';
      ctx.lineWidth = 1.4;
      if (groups.paragonPath) {
        ctx.fill(groups.paragonPath);
        ctx.stroke(groups.paragonPath);
      } else if (fullBoundsInView) {
        const pc = groups.paragonCoords;
        ctx.beginPath();
        for (let i = 0; i < pc.length; i += 2) {
          ctx.moveTo(pc[i] + 3.5, pc[i + 1]);
          ctx.arc(pc[i], pc[i + 1], 3.5, 0, TWO_PI);
        }
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        let drew = false;
        for (let i = 0; i < groups.paragonNodes.length; i += 1) {
          const n = groups.paragonNodes[i];
          if (n.x + n.r < viewMinX || n.x - n.r > viewMaxX || n.y + n.r < viewMinY || n.y - n.r > viewMaxY) continue;
          const px = n.x + n.r * 0.72;
          const py = n.y - n.r * 0.72;
          ctx.moveTo(px + 3.5, py);
          ctx.arc(px, py, 3.5, 0, TWO_PI);
          drew = true;
        }
        if (drew) {
          ctx.fill();
          ctx.stroke();
        }
      }
    }
  } else {
    // Highlighted state: per-node alpha & selection/hover rings
    const nodes = data.nodes;
    for (let i = 0; i < nodes.length; i += 1) {
      const n = nodes[i];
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
        ctx.arc(n.x, n.y, n.r + 6, 0, TWO_PI);
        ctx.strokeStyle = isSelected ? '#f76c5e' : '#324376';
        ctx.lineWidth = isSelected ? 2.6 : 1.8;
        ctx.stroke();
      }

      if (n.isHero) {
        ctx.beginPath();
        ctx.moveTo(n.x, n.y - n.r - 1.5);
        ctx.lineTo(n.x + n.r + 1, n.y);
        ctx.lineTo(n.x, n.y + n.r + 1.5);
        ctx.lineTo(n.x - n.r - 1, n.y);
        ctx.closePath();
        ctx.fillStyle = n.nodeFill;
        ctx.fill();
        ctx.strokeStyle = '#1b2442';
        ctx.lineWidth = isSelected ? 3 : 2.2;
        ctx.stroke();
      } else if (n.isTower) {
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, TWO_PI);
        ctx.fillStyle = n.nodeFill;
        ctx.fill();
        ctx.strokeStyle = '#1b2442';
        ctx.lineWidth = isSelected ? 3 : 2.2;
        ctx.stroke();
      } else {
        drawRoundedRect(ctx, n.x - n.r, n.y - n.r, n.r * 2, n.r * 2, 3.5);
        ctx.fillStyle = n.nodeFill;
        ctx.fill();
        ctx.strokeStyle = '#1b2442';
        ctx.lineWidth = isSelected ? 2.6 : 1.8;
        ctx.stroke();
      }

      const portrait = hasPortraits ? portraits.get(n.id) : undefined;
      if (portrait) {
        const factor = (n.r * 1.85) / Math.max(portrait.naturalWidth, portrait.naturalHeight);
        const w = portrait.naturalWidth * factor;
        const h = portrait.naturalHeight * factor;
        ctx.drawImage(portrait, n.x - w * 0.5, n.y - h * 0.5, w, h);
      } else {
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.isMk ? 3.2 : 4.2, 0, TWO_PI);
        ctx.fillStyle = n.dotFill;
        ctx.fill();
      }

      if (n.hasParagon) {
        ctx.beginPath();
        ctx.arc(n.x + n.r * 0.72, n.y - n.r * 0.72, 3.5, 0, TWO_PI);
        ctx.fillStyle = '#f5dd90';
        ctx.fill();
        ctx.strokeStyle = '#1b2442';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    }
  }

  // Pass 6: Entity Node Labels (minimized font switches + skip MK array when hidden)
  const showMkLabels = forceShowMkLabels || scale >= 1.12;
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#fffdf7';

  const scaledBase = Math.min(24, 12 * invScale);
  const nonMkSize = scaledBase > 16 ? scaledBase : 16;
  const mkSize = scaledBase > 14 ? scaledBase : 14;
  const nonMkFont = `800 ${nonMkSize}px ${FONT_FAMILY}`;

  if (!hasHighlight && !showMkLabels) {
    // Fast path: only draw the ~45 non-MK labels, single font & single fillStyle!
    ctx.globalAlpha = 1;
    ctx.font = nonMkFont;
    ctx.fillStyle = '#1b2442';
    let lastAlign: CanvasTextAlign | '' = '';
    let lastBase: CanvasTextBaseline | '' = '';
    const list = groups.nonMkNodes;
    for (let i = 0; i < list.length; i += 1) {
      const n = list[i];
      if (n.x < viewMinX || n.x > viewMaxX || n.y < viewMinY || n.y > viewMaxY) continue;
      if (n.textAlign !== lastAlign) {
        ctx.textAlign = n.textAlign;
        lastAlign = n.textAlign;
      }
      if (n.textBaseline !== lastBase) {
        ctx.textBaseline = n.textBaseline;
        lastBase = n.textBaseline;
      }
      const room = n.textAlign === 'center' ? 260 : 150;
      ctx.strokeText(n.node.name, n.labelX, n.labelY, room);
      ctx.fillText(n.node.name, n.labelX, n.labelY, room);
    }
  } else {
    const mkFont = `800 ${mkSize}px ${FONT_FAMILY}`;
    const nonMkBoldFont = `950 ${nonMkSize}px ${FONT_FAMILY}`;
    const mkBoldFont = `950 ${mkSize}px ${FONT_FAMILY}`;
    let lastFont = '';
    let lastFill = '';
    let lastAlpha = -1;
    let lastAlign: CanvasTextAlign | '' = '';
    let lastBase: CanvasTextBaseline | '' = '';

    const nodes = data.nodes;
    for (let i = 0; i < nodes.length; i += 1) {
      const n = nodes[i];
      if (n.x < viewMinX || n.x > viewMaxX || n.y < viewMinY || n.y > viewMaxY) {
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

      const alpha = isHighlighted ? 1 : 0.18;
      if (alpha !== lastAlpha) {
        ctx.globalAlpha = alpha;
        lastAlpha = alpha;
      }
      if (n.textAlign !== lastAlign) {
        ctx.textAlign = n.textAlign;
        lastAlign = n.textAlign;
      }
      if (n.textBaseline !== lastBase) {
        ctx.textBaseline = n.textBaseline;
        lastBase = n.textBaseline;
      }
      const emphasize = isSelected || isHovered;
      const font = n.isMk
        ? emphasize
          ? mkBoldFont
          : mkFont
        : emphasize
          ? nonMkBoldFont
          : nonMkFont;
      if (font !== lastFont) {
        ctx.font = font;
        lastFont = font;
      }
      const fill = emphasize ? '#1b2442' : n.isMk ? '#586ba4' : '#1b2442';
      if (fill !== lastFill) {
        ctx.fillStyle = fill;
        lastFill = fill;
      }
      const room = n.textAlign === 'center' ? 260 : 150;
      ctx.strokeText(n.node.name, n.labelX, n.labelY, room);
      ctx.fillText(n.node.name, n.labelX, n.labelY, room);
    }
  }

  ctx.restore();
}
