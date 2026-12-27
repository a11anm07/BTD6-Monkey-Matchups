import {
  ALL_NODES,
  HEROES,
  MK_TREES,
  MONKEY_KNOWLEDGE,
  NODE_TYPES,
  SYNERGIES,
  SYNERGY_KINDS,
  SYNERGY_STRENGTHS,
  TOWER_CATEGORIES,
  TOWERS,
  getNodeById,
} from '../data';
import type {
  AnyNode,
  CoverageMap,
  HeroNode,
  MkTree,
  MonkeyKnowledgeNode,
  NodeType,
  SynergyEdge,
  SynergyKind,
  SynergyStrength,
  TowerCategory,
  TowerNode,
} from '../data/types';

export { getNodeById };

export type GraphPreset =
  | 'all'
  | 'heroes-mk'
  | 'heroes-towers'
  | 'towers-mk'
  | 'tower-combos'
  | 'paragons';

export interface GraphFilterState {
  preset: GraphPreset;
  nodeTypes: NodeType[];
  towerCategories: TowerCategory[];
  mkTrees: MkTree[];
  synergyKinds: SynergyKind[];
  strengths: SynergyStrength[];
  chimpsMode: boolean;
  includeClassWideMkEdges: boolean;
  searchQuery: string;
  focusNodeId: string | null;
  hopDepth: 1 | 2;
}

export interface FilteredGraphResult {
  nodes: AnyNode[];
  edges: SynergyEdge[];
  totalNodes: number;
  totalEdges: number;
}

export interface NodeSynergiesResult {
  directOutgoing: SynergyEdge[];
  directIncoming: SynergyEdge[];
  allDirect: SynergyEdge[];
  applicableClassAndGlobalMks: MonkeyKnowledgeNode[];
  affectedEntities: AnyNode[];
}

export interface EntityHubGraphOptions {
  chimpsMode?: boolean;
  includeClassWideMk?: boolean;
  neighborTypes?: NodeType[];
}

export interface EntityHubGraphResult {
  centerNode: AnyNode;
  nodes: AnyNode[];
  edges: SynergyEdge[];
  filterState: GraphFilterState;
  directMkCount: number;
  classWideMkCount: number;
  applicableClassAndGlobalMks: MonkeyKnowledgeNode[];
}

export interface SquadInput {
  heroId: string | null;
  towerIds: string[];
  enabledMkIds: string[];
  chimpsMode: boolean;
}

export interface SquadRecommendation<T extends AnyNode> {
  node: T;
  newSynergyCount: number;
  scoreDelta: number;
  sampleTitles: string[];
}

export interface SquadAnalysis {
  hero: HeroNode | null;
  towers: TowerNode[];
  enabledMks: MonkeyKnowledgeNode[];
  activeEdges: SynergyEdge[];
  applicableActiveMks: MonkeyKnowledgeNode[];
  coverage: CoverageMap;
  synergyScore: number;
  mkPointsUsed: number;
  recommendedHeroes: SquadRecommendation<HeroNode>[];
  recommendedTowers: SquadRecommendation<TowerNode>[];
  recommendedMks: SquadRecommendation<MonkeyKnowledgeNode>[];
}

export interface SynergyPathResult {
  nodeIds: string[];
  edges: SynergyEdge[];
}

const STRENGTH_WEIGHT: Record<SynergyStrength, number> = {
  S: 10,
  A: 6,
  B: 3,
};

const STRENGTH_RANK: Record<SynergyStrength, number> = {
  S: 0,
  A: 1,
  B: 2,
};

const NON_DIRECT_MK_SCORE = 2;
const MAX_SQUAD_TOWERS = 6;

export const DEFAULT_FILTER_STATE: GraphFilterState = {
  preset: 'all',
  nodeTypes: [...NODE_TYPES],
  towerCategories: [...TOWER_CATEGORIES],
  mkTrees: [...MK_TREES],
  synergyKinds: [...SYNERGY_KINDS],
  strengths: [...SYNERGY_STRENGTHS],
  chimpsMode: false,
  includeClassWideMkEdges: false,
  searchQuery: '',
  focusNodeId: null,
  hopDepth: 1,
};

function pairKey(a: string, b: string): string {
  return a < b ? `${a}||${b}` : `${b}||${a}`;
}

function compareEdgesByStrengthThenTitle(a: SynergyEdge, b: SynergyEdge): number {
  const rankDiff = STRENGTH_RANK[a.strength] - STRENGTH_RANK[b.strength];
  if (rankDiff !== 0) return rankDiff;
  const titleDiff = a.title.localeCompare(b.title);
  if (titleDiff !== 0) return titleDiff;
  return a.id.localeCompare(b.id);
}

export function isEdgeAllowedInChimps(edge: SynergyEdge): boolean {
  return (
    edge.chimpsLegal &&
    !edge.sourceId.startsWith('mk:') &&
    !edge.targetId.startsWith('mk:')
  );
}

function isMkApplicableToNode(mk: MonkeyKnowledgeNode, node: AnyNode): boolean {
  if (node.nodeType === 'mk') {
    return false;
  }
  if (mk.affectedEntityIds.includes(node.id)) {
    return true;
  }
  if (mk.scope === 'universal') {
    return true;
  }
  if (node.nodeType === 'hero' && mk.scope === 'all-heroes') {
    return true;
  }
  if (node.nodeType === 'tower') {
    if (mk.affectedCategories.includes(node.category)) {
      return true;
    }
    if (mk.scope === 'paragon' && Boolean(node.paragonName)) {
      return true;
    }
  }
  return false;
}

// ============================================================================
// Precomputed Static Indexes (built once from immutable compiled dataset)
// ============================================================================

const NODE_TYPE_TO_BIT: Record<NodeType, number> = {
  tower: 1,
  hero: 2,
  mk: 4,
};

const TOWER_CAT_TO_BIT: Record<TowerCategory, number> = {
  Primary: 1,
  Military: 2,
  Magic: 4,
  Support: 8,
};

const TOWER_CAT_TO_IDX: Record<TowerCategory, number> = {
  Primary: 0,
  Military: 1,
  Magic: 2,
  Support: 3,
};

const MK_TREE_TO_BIT: Record<MkTree, number> = {
  Primary: 1,
  Military: 2,
  Magic: 4,
  Support: 8,
  Heroes: 16,
  Powers: 32,
};

const SYNERGY_KIND_TO_BIT: Record<SynergyKind, number> = {
  buff: 1,
  debuff: 2,
  economy: 4,
  utility: 8,
  combo: 16,
  'mk-upgrade': 32,
  paragon: 64,
};

const STRENGTH_TO_BIT: Record<SynergyStrength, number> = {
  S: 1,
  A: 2,
  B: 4,
};

// Pair type bitflags for O(1) preset edge checks
const PAIR_HERO_MK = 1;
const PAIR_HERO_TOWER = 2;
const PAIR_TOWER_MK = 4;
const PAIR_TOWER_TOWER = 8;

const COV_CAMO = 1 << 0;
const COV_LEAD = 1 << 1;
const COV_PURPLE = 1 << 2;
const COV_DDT = 1 << 3;
const COV_MOAB = 1 << 4;
const COV_ECONOMY = 1 << 5;
const COV_BUFF = 1 << 6;
const COV_DEBUFF = 1 << 7;
const COV_COOLDOWN = 1 << 8;

interface PathAdjEntry {
  neighborIdx: number;
  edge: SynergyEdge;
}

interface IncidentEdgeEntry {
  edgeIdx: number;
  otherIdx: number;
  edge: SynergyEdge;
  weight: number;
  chimpsLegal: boolean;
  isOtherMk: boolean;
}

interface IndexedEngineData {
  nodeCount: number;
  towerCount: number;
  heroCount: number;
  entityCount: number; // towers + heroes (indices 0 .. entityCount-1)
  mkCount: number; // indices entityCount .. nodeCount-1
  baseEdgeCount: number;

  nodeIndexById: Map<string, number>;
  nodeTypeBit: Uint8Array;
  nodeCatBit: Uint8Array;
  nodeCatIdx: Int8Array;
  nodeTreeBit: Uint8Array;
  nodeIsParagonBase: Uint8Array;
  nodeHasParagon: Uint8Array;
  nodeIsHeroesTreeMk: Uint8Array;
  nodeNameRank: Int32Array;
  nodeIdRank: Int32Array;
  nodeHubOrder: Int32Array;
  nodeSearchText: string[];
  entityCoverageMask: Uint16Array;

  // MK-specific dense tables (indexed 0 .. mkCount-1)
  mkScopeCode: Uint8Array; // 0=specific-tower, 1=tower-category, 2=specific-hero, 3=all-heroes, 4=universal, 5=paragon, 6=power
  mkAffectedCatMask: Uint8Array;
  mkCoverageMask: Uint16Array;
  mkPointsCost: Uint8Array;
  // Flat matrix [mkIdx * entityCount + entityIdx] -> 1 if applicable
  mkAppliesToEntity: Uint8Array;
  // 2x32-bit bitmasks covering all 45 entities (0..31 in lo, 32..44 in hi) for 2-instruction applicability checks
  mkEntityMaskLo: Int32Array;
  mkEntityMaskHi: Int32Array;

  // Base edge tables (indexed 0 .. baseEdgeCount-1)
  edgeSrcIdx: Int16Array;
  edgeTgtIdx: Int16Array;
  edgeChimpsLegal: Uint8Array;
  edgeKindBit: Uint8Array;
  edgeStrengthBit: Uint8Array;
  edgeWeight: Uint8Array;
  edgePairType: Uint8Array;
  edgeIsParagon: Uint8Array;
  edgeSortRank: Int32Array;

  // Per-node incident edge lists (pre-sorted by compareEdgesByStrengthThenTitle)
  incidentAll: IncidentEdgeEntry[][];
  incidentChimps: IncidentEdgeEntry[][];
  directAllByNode: SynergyEdge[][];
  directOutByNode: SynergyEdge[][];
  directInByNode: SynergyEdge[][];
  chimpsAllByNode: SynergyEdge[][];
  chimpsOutByNode: SynergyEdge[][];
  chimpsInByNode: SynergyEdge[][];

  // Precomputed NodeSynergiesResult objects (zero allocation on lookup)
  nodeSynergiesNormal: NodeSynergiesResult[];
  nodeSynergiesChimps: NodeSynergiesResult[];

  // Precomputed Hub Graph data (zero Map.get / zero sorting)
  hubNodesDirect: AnyNode[][];
  hubDirectMkCount: Uint16Array;
  hubNodesChimps: AnyNode[][];
  // Precomputed combined (direct + class-wide) hub data (built lazily)
  hubNodesCombined: AnyNode[][];
  hubCombinedMkCount: Uint16Array;
  combinedIncidentByNode: Array<Array<{ edge: SynergyEdge; otherIdx: number }>>;

  // Lazy cache for static base preset views (24 possible preset x chimps x classWide combinations)
  presetCache: Map<number, { nodes: AnyNode[]; edges: SynergyEdge[]; nodeIndices: number[]; edgeIndices: number[] }>;

  // Precomputed MK / entity lookups
  applicableMksByNode: MonkeyKnowledgeNode[][];
  classAndGlobalMksByNode: MonkeyKnowledgeNode[][];
  affectedEntitiesByMk: AnyNode[][];

  // Precomputed degree counts (unique endpoints, matching CatalogPage)
  uniqueDegreeAll: Int16Array;
  uniqueDegreeChimps: Int16Array;

  // Precomputed BFS adjacency lists for findShortestSynergyPath
  pathAdjNormal: PathAdjEntry[][];
  pathAdjChimps: PathAdjEntry[][];

  // Precomputed class-wide MK edges and merged per-node data (built lazily)
  classWideBuilt: boolean;
  classWideEdges: SynergyEdge[];
  classWideSrcIdx: Int16Array;
  classWideTgtIdx: Int16Array;
  classWidePairType: Uint8Array;
  classWideIsParagon: Uint8Array;
  classWideByNode: SynergyEdge[][];
  // Combined edges (direct + class-wide) per node, pre-sorted by compareEdgesByStrengthThenTitle
  combinedByNode: SynergyEdge[][];
  // Adjacency including class-wide edges for filterGraph focus BFS
  allAndClassAdj: Array<Array<{ edgeIdx: number; otherIdx: number }>>;
}

function buildSearchText(node: AnyNode): string {
  const parts: string[] = [node.name, node.id];
  if (node.nodeType === 'tower') {
    parts.push(node.category, node.summary);
    if (node.paragonName) parts.push(node.paragonName);
    for (let i = 0; i < node.roles.length; i += 1) parts.push(node.roles[i]);
  } else if (node.nodeType === 'hero') {
    parts.push(node.summary);
    for (let i = 0; i < node.roles.length; i += 1) parts.push(node.roles[i]);
  } else {
    parts.push(node.tree, node.description);
    for (let i = 0; i < node.tags.length; i += 1) parts.push(node.tags[i]);
  }
  return parts.join('\0').toLowerCase();
}

function computePairType(src: AnyNode, tgt: AnyNode): number {
  const s = src.nodeType;
  const t = tgt.nodeType;
  if ((s === 'hero' && t === 'mk') || (s === 'mk' && t === 'hero')) return PAIR_HERO_MK;
  if ((s === 'hero' && t === 'tower') || (s === 'tower' && t === 'hero')) return PAIR_HERO_TOWER;
  if ((s === 'tower' && t === 'mk') || (s === 'mk' && t === 'tower')) return PAIR_TOWER_MK;
  if (s === 'tower' && t === 'tower') return PAIR_TOWER_TOWER;
  return 0;
}

function computeIsParagonEdge(edge: SynergyEdge, src: AnyNode, tgt: AnyNode): number {
  if (edge.kind === 'paragon' || edge.tags.includes('paragon')) return 1;
  if (src.nodeType === 'mk' && src.scope === 'paragon') return 1;
  if (tgt.nodeType === 'mk' && tgt.scope === 'paragon') return 1;
  return 0;
}

const SCOPE_TO_CODE: Record<MonkeyKnowledgeNode['scope'], number> = {
  'specific-tower': 0,
  'tower-category': 1,
  'specific-hero': 2,
  'all-heroes': 3,
  universal: 4,
  paragon: 5,
  power: 6,
};

let _index: IndexedEngineData | null = null;

function getIndex(): IndexedEngineData {
  if (_index !== null) return _index;

  const nodeCount = ALL_NODES.length;
  const towerCount = TOWERS.length;
  const heroCount = HEROES.length;
  const entityCount = towerCount + heroCount;
  const mkCount = MONKEY_KNOWLEDGE.length;
  const baseEdgeCount = SYNERGIES.length;

  const nodeIndexById = new Map<string, number>();
  const nodeTypeBit = new Uint8Array(nodeCount);
  const nodeCatBit = new Uint8Array(nodeCount);
  const nodeCatIdx = new Int8Array(nodeCount).fill(-1);
  const nodeTreeBit = new Uint8Array(nodeCount);
  const nodeIsParagonBase = new Uint8Array(nodeCount);
  const nodeHasParagon = new Uint8Array(nodeCount);
  const nodeIsHeroesTreeMk = new Uint8Array(nodeCount);
  const nodeSearchText = new Array<string>(nodeCount);
  const entityCoverageMask = new Uint16Array(entityCount);

  for (let i = 0; i < nodeCount; i += 1) {
    const node = ALL_NODES[i];
    nodeIndexById.set(node.id, i);
    nodeTypeBit[i] = NODE_TYPE_TO_BIT[node.nodeType];
    nodeSearchText[i] = buildSearchText(node);

    if (node.nodeType === 'tower') {
      nodeCatBit[i] = TOWER_CAT_TO_BIT[node.category];
      nodeCatIdx[i] = TOWER_CAT_TO_IDX[node.category];
      if (node.paragonName) {
        nodeIsParagonBase[i] = 1;
        nodeHasParagon[i] = 1;
      }
      let cm = 0;
      const c = node.coverage;
      if (c.camo) cm |= COV_CAMO;
      if (c.lead) cm |= COV_LEAD;
      if (c.purple) cm |= COV_PURPLE;
      if (c.ddt) cm |= COV_DDT;
      if (c.moab) cm |= COV_MOAB;
      if (c.economy) cm |= COV_ECONOMY;
      if (c.buff) cm |= COV_BUFF;
      if (c.debuff) cm |= COV_DEBUFF;
      if (c.cooldown) cm |= COV_COOLDOWN;
      entityCoverageMask[i] = cm;
    } else if (node.nodeType === 'hero') {
      let cm = 0;
      const c = node.coverage;
      if (c.camo) cm |= COV_CAMO;
      if (c.lead) cm |= COV_LEAD;
      if (c.purple) cm |= COV_PURPLE;
      if (c.ddt) cm |= COV_DDT;
      if (c.moab) cm |= COV_MOAB;
      if (c.economy) cm |= COV_ECONOMY;
      if (c.buff) cm |= COV_BUFF;
      if (c.debuff) cm |= COV_DEBUFF;
      if (c.cooldown) cm |= COV_COOLDOWN;
      entityCoverageMask[i] = cm;
    } else {
      nodeTreeBit[i] = MK_TREE_TO_BIT[node.tree];
      if (node.tree === 'Heroes') nodeIsHeroesTreeMk[i] = 1;
      if (
        node.scope === 'paragon' ||
        node.tags.includes('paragon') ||
        node.id === 'mk:master-double-cross'
      ) {
        nodeIsParagonBase[i] = 1;
      }
    }
  }

  // Precompute exact localeCompare ranks once
  const indices = Array.from({ length: nodeCount }, (_, i) => i);

  const byName = indices.slice().sort((a, b) => ALL_NODES[a].name.localeCompare(ALL_NODES[b].name));
  const nodeNameRank = new Int32Array(nodeCount);
  for (let r = 0; r < nodeCount; r += 1) nodeNameRank[byName[r]] = r;

  const byId = indices.slice().sort((a, b) => ALL_NODES[a].id.localeCompare(ALL_NODES[b].id));
  const nodeIdRank = new Int32Array(nodeCount);
  for (let r = 0; r < nodeCount; r += 1) nodeIdRank[byId[r]] = r;

  const hubTypeOrder: Record<NodeType, number> = { hero: 0, tower: 1, mk: 2 };
  const byHub = indices
    .slice()
    .sort(
      (a, b) =>
        hubTypeOrder[ALL_NODES[a].nodeType] - hubTypeOrder[ALL_NODES[b].nodeType] ||
        nodeNameRank[a] - nodeNameRank[b],
    );
  const nodeHubOrder = new Int32Array(nodeCount);
  for (let r = 0; r < nodeCount; r += 1) nodeHubOrder[byHub[r]] = r;

  // MK tables & applicability matrix
  const mkScopeCode = new Uint8Array(mkCount);
  const mkAffectedCatMask = new Uint8Array(mkCount);
  const mkCoverageMask = new Uint16Array(mkCount);
  const mkPointsCost = new Uint8Array(mkCount);
  const mkAppliesToEntity = new Uint8Array(mkCount * entityCount);
  const mkEntityMaskLo = new Int32Array(mkCount);
  const mkEntityMaskHi = new Int32Array(mkCount);

  const applicableMksByNode: MonkeyKnowledgeNode[][] = Array.from({ length: nodeCount }, () => []);
  const affectedEntitiesByMk: AnyNode[][] = Array.from({ length: mkCount }, () => []);

  for (let m = 0; m < mkCount; m += 1) {
    const mk = MONKEY_KNOWLEDGE[m];
    mkScopeCode[m] = SCOPE_TO_CODE[mk.scope];
    mkPointsCost[m] = mk.mkPointsCost;

    let catMask = 0;
    for (let k = 0; k < mk.affectedCategories.length; k += 1) {
      const c = mk.affectedCategories[k];
      if (c === 'Primary' || c === 'Military' || c === 'Magic' || c === 'Support') {
        catMask |= TOWER_CAT_TO_BIT[c];
      }
    }
    mkAffectedCatMask[m] = catMask;

    let cm = 0;
    for (let k = 0; k < mk.tags.length; k += 1) {
      const tag = mk.tags[k];
      if (tag === 'camo') cm |= COV_CAMO;
      else if (tag === 'purple-popping') cm |= COV_PURPLE;
      else if (tag === 'ddt') cm |= COV_DDT;
      else if (tag === 'economy' || tag === 'income' || tag === 'starting-cash') cm |= COV_ECONOMY;
      else if (tag === 'cooldown') cm |= COV_COOLDOWN;
      else if (tag === 'buff') cm |= COV_BUFF;
    }
    mkCoverageMask[m] = cm;

    const rowOffset = m * entityCount;
    let lo = 0;
    let hi = 0;
    const affected: AnyNode[] = [];
    for (let e = 0; e < entityCount; e += 1) {
      const entity = ALL_NODES[e];
      if (isMkApplicableToNode(mk, entity)) {
        mkAppliesToEntity[rowOffset + e] = 1;
        if (e < 32) lo |= 1 << e;
        else hi |= 1 << (e - 32);
        applicableMksByNode[e].push(mk);
        affected.push(entity);
      }
    }
    mkEntityMaskLo[m] = lo;
    mkEntityMaskHi[m] = hi;
    affected.sort((a, b) => nodeIdRank[nodeIndexById.get(a.id)!] - nodeIdRank[nodeIndexById.get(b.id)!]);
    affectedEntitiesByMk[m] = affected;
  }

  // Base edge tables
  const edgeSrcIdx = new Int16Array(baseEdgeCount);
  const edgeTgtIdx = new Int16Array(baseEdgeCount);
  const edgeChimpsLegal = new Uint8Array(baseEdgeCount);
  const edgeKindBit = new Uint8Array(baseEdgeCount);
  const edgeStrengthBit = new Uint8Array(baseEdgeCount);
  const edgeWeight = new Uint8Array(baseEdgeCount);
  const edgePairType = new Uint8Array(baseEdgeCount);
  const edgeIsParagon = new Uint8Array(baseEdgeCount);

  const edgeOrder = Array.from({ length: baseEdgeCount }, (_, i) => i).sort((a, b) =>
    compareEdgesByStrengthThenTitle(SYNERGIES[a], SYNERGIES[b]),
  );
  const edgeSortRank = new Int32Array(baseEdgeCount);
  for (let r = 0; r < baseEdgeCount; r += 1) edgeSortRank[edgeOrder[r]] = r;

  const incidentAll: IncidentEdgeEntry[][] = Array.from({ length: nodeCount }, () => []);
  const incidentChimps: IncidentEdgeEntry[][] = Array.from({ length: nodeCount }, () => []);
  const directAllByNode: SynergyEdge[][] = Array.from({ length: nodeCount }, () => []);
  const directOutByNode: SynergyEdge[][] = Array.from({ length: nodeCount }, () => []);
  const directInByNode: SynergyEdge[][] = Array.from({ length: nodeCount }, () => []);
  const chimpsAllByNode: SynergyEdge[][] = Array.from({ length: nodeCount }, () => []);
  const chimpsOutByNode: SynergyEdge[][] = Array.from({ length: nodeCount }, () => []);
  const chimpsInByNode: SynergyEdge[][] = Array.from({ length: nodeCount }, () => []);
  const pathAdjNormal: PathAdjEntry[][] = Array.from({ length: nodeCount }, () => []);
  const pathAdjChimps: PathAdjEntry[][] = Array.from({ length: nodeCount }, () => []);
  const uniqueDegreeAll = new Int16Array(nodeCount);
  const uniqueDegreeChimps = new Int16Array(nodeCount);

  // Track which MKs have direct edges to each entity
  const directMkMatrix = new Uint8Array(mkCount * entityCount);

  for (let i = 0; i < baseEdgeCount; i += 1) {
    const edge = SYNERGIES[i];
    const sIdx = nodeIndexById.get(edge.sourceId) ?? -1;
    const tIdx = nodeIndexById.get(edge.targetId) ?? -1;
    edgeSrcIdx[i] = sIdx;
    edgeTgtIdx[i] = tIdx;
    const chimps = isEdgeAllowedInChimps(edge);
    edgeChimpsLegal[i] = chimps ? 1 : 0;
    edgeKindBit[i] = SYNERGY_KIND_TO_BIT[edge.kind];
    edgeStrengthBit[i] = STRENGTH_TO_BIT[edge.strength];
    const weight = STRENGTH_WEIGHT[edge.strength];
    edgeWeight[i] = weight;

    if (sIdx >= 0 && tIdx >= 0) {
      const src = ALL_NODES[sIdx];
      const tgt = ALL_NODES[tIdx];
      edgePairType[i] = computePairType(src, tgt);
      edgeIsParagon[i] = computeIsParagonEdge(edge, src, tgt);

      uniqueDegreeAll[sIdx] += 1;
      if (tIdx !== sIdx) uniqueDegreeAll[tIdx] += 1;
      if (chimps) {
        uniqueDegreeChimps[sIdx] += 1;
        if (tIdx !== sIdx) uniqueDegreeChimps[tIdx] += 1;
      }

      if (sIdx >= entityCount && tIdx < entityCount) {
        directMkMatrix[(sIdx - entityCount) * entityCount + tIdx] = 1;
      } else if (tIdx >= entityCount && sIdx < entityCount) {
        directMkMatrix[(tIdx - entityCount) * entityCount + sIdx] = 1;
      }

      pathAdjNormal[sIdx].push({ neighborIdx: tIdx, edge });
      pathAdjNormal[tIdx].push({ neighborIdx: sIdx, edge });
      if (chimps) {
        pathAdjChimps[sIdx].push({ neighborIdx: tIdx, edge });
        pathAdjChimps[tIdx].push({ neighborIdx: sIdx, edge });
      }
    }
  }

  // Insert incident edges in exact pre-sorted edgeSortRank order!
  for (let r = 0; r < baseEdgeCount; r += 1) {
    const i = edgeOrder[r];
    const edge = SYNERGIES[i];
    const sIdx = edgeSrcIdx[i];
    const tIdx = edgeTgtIdx[i];
    if (sIdx < 0 || tIdx < 0) continue;

    const chimps = edgeChimpsLegal[i] === 1;
    const weight = edgeWeight[i];

    const entryForSrc: IncidentEdgeEntry = {
      edgeIdx: i,
      otherIdx: tIdx,
      edge,
      weight,
      chimpsLegal: chimps,
      isOtherMk: tIdx >= entityCount,
    };
    incidentAll[sIdx].push(entryForSrc);
    directAllByNode[sIdx].push(edge);
    directOutByNode[sIdx].push(edge);
    if (chimps) {
      incidentChimps[sIdx].push(entryForSrc);
      chimpsAllByNode[sIdx].push(edge);
      chimpsOutByNode[sIdx].push(edge);
    }

    if (tIdx !== sIdx) {
      const entryForTgt: IncidentEdgeEntry = {
        edgeIdx: i,
        otherIdx: sIdx,
        edge,
        weight,
        chimpsLegal: chimps,
        isOtherMk: sIdx >= entityCount,
      };
      incidentAll[tIdx].push(entryForTgt);
      directAllByNode[tIdx].push(edge);
      directInByNode[tIdx].push(edge);
      if (chimps) {
        incidentChimps[tIdx].push(entryForTgt);
        chimpsAllByNode[tIdx].push(edge);
        chimpsInByNode[tIdx].push(edge);
      }
    } else {
      // Self-loop also belongs to directIncoming / chimpsIncoming
      directInByNode[sIdx].push(edge);
      if (chimps) chimpsInByNode[sIdx].push(edge);
    }
  }

  // Sort BFS path adjacency lists deterministically once
  const comparePathAdj = (a: PathAdjEntry, b: PathAdjEntry) =>
    STRENGTH_RANK[a.edge.strength] - STRENGTH_RANK[b.edge.strength] ||
    nodeIdRank[a.neighborIdx] - nodeIdRank[b.neighborIdx] ||
    a.edge.id.localeCompare(b.edge.id);

  for (let i = 0; i < nodeCount; i += 1) {
    if (pathAdjNormal[i].length > 1) pathAdjNormal[i].sort(comparePathAdj);
    if (pathAdjChimps[i].length > 1) pathAdjChimps[i].sort(comparePathAdj);
  }

  // Precompute applicableClassAndGlobalMks per entity
  const classAndGlobalMksByNode: MonkeyKnowledgeNode[][] = Array.from(
    { length: nodeCount },
    () => [],
  );
  for (let e = 0; e < entityCount; e += 1) {
    const mks = applicableMksByNode[e];
    const filtered: MonkeyKnowledgeNode[] = [];
    for (let j = 0; j < mks.length; j += 1) {
      const mk = mks[j];
      if (mk.scope === 'specific-tower' || mk.scope === 'specific-hero') continue;
      const mIdx = nodeIndexById.get(mk.id)! - entityCount;
      if (directMkMatrix[mIdx * entityCount + e] === 1) continue;
      filtered.push(mk);
    }
    classAndGlobalMksByNode[e] = filtered;
  }

  // Precompute NodeSynergiesResult objects and hub neighbor lists once
  const emptyEdgeArr: SynergyEdge[] = [];
  const emptyMkArr: MonkeyKnowledgeNode[] = [];
  const emptyNodeArr: AnyNode[] = [];

  const nodeSynergiesNormal: NodeSynergiesResult[] = new Array(nodeCount);
  const nodeSynergiesChimps: NodeSynergiesResult[] = new Array(nodeCount);
  const hubNodesDirect: AnyNode[][] = new Array(nodeCount);
  const hubDirectMkCount = new Uint16Array(nodeCount);
  const hubNodesChimps: AnyNode[][] = new Array(nodeCount);

  const seenNeighbor = new Int32Array(nodeCount);
  let seenToken = 0;

  for (let u = 0; u < nodeCount; u += 1) {
    nodeSynergiesNormal[u] = {
      directOutgoing: directOutByNode[u],
      directIncoming: directInByNode[u],
      allDirect: directAllByNode[u],
      applicableClassAndGlobalMks:
        u < entityCount ? classAndGlobalMksByNode[u] : emptyMkArr,
      affectedEntities:
        u >= entityCount ? affectedEntitiesByMk[u - entityCount] : emptyNodeArr,
    };
    nodeSynergiesChimps[u] =
      u >= entityCount
        ? {
            directOutgoing: emptyEdgeArr,
            directIncoming: emptyEdgeArr,
            allDirect: emptyEdgeArr,
            applicableClassAndGlobalMks: emptyMkArr,
            affectedEntities: emptyNodeArr,
          }
        : {
            directOutgoing: chimpsOutByNode[u],
            directIncoming: chimpsInByNode[u],
            allDirect: chimpsAllByNode[u],
            applicableClassAndGlobalMks: emptyMkArr,
            affectedEntities: emptyNodeArr,
          };

    // Build pre-sorted direct hub nodes [centerNode, ...sortedNeighbors]
    seenToken += 1;
    const directNeighbors: number[] = [];
    let mkC = 0;
    const incAll = incidentAll[u];
    for (let k = 0; k < incAll.length; k += 1) {
      const otherIdx = incAll[k].otherIdx;
      if (otherIdx !== u && seenNeighbor[otherIdx] !== seenToken) {
        seenNeighbor[otherIdx] = seenToken;
        directNeighbors.push(otherIdx);
        if (otherIdx >= entityCount) mkC += 1;
      }
    }
    directNeighbors.sort((a, b) => nodeHubOrder[a] - nodeHubOrder[b]);
    const directHub: AnyNode[] = new Array(directNeighbors.length + 1);
    directHub[0] = ALL_NODES[u];
    for (let k = 0; k < directNeighbors.length; k += 1) {
      directHub[k + 1] = ALL_NODES[directNeighbors[k]];
    }
    hubNodesDirect[u] = directHub;
    hubDirectMkCount[u] = mkC;

    // Build pre-sorted CHIMPS hub nodes
    if (u < entityCount) {
      seenToken += 1;
      const chimpsNeighbors: number[] = [];
      const incChimps = incidentChimps[u];
      for (let k = 0; k < incChimps.length; k += 1) {
        const otherIdx = incChimps[k].otherIdx;
        if (otherIdx !== u && seenNeighbor[otherIdx] !== seenToken) {
          seenNeighbor[otherIdx] = seenToken;
          chimpsNeighbors.push(otherIdx);
        }
      }
      chimpsNeighbors.sort((a, b) => nodeHubOrder[a] - nodeHubOrder[b]);
      const chimpsHub: AnyNode[] = new Array(chimpsNeighbors.length + 1);
      chimpsHub[0] = ALL_NODES[u];
      for (let k = 0; k < chimpsNeighbors.length; k += 1) {
        chimpsHub[k + 1] = ALL_NODES[chimpsNeighbors[k]];
      }
      hubNodesChimps[u] = chimpsHub;
    } else {
      hubNodesChimps[u] = emptyNodeArr;
    }
  }

  _index = {
    nodeCount,
    towerCount,
    heroCount,
    entityCount,
    mkCount,
    baseEdgeCount,
    nodeIndexById,
    nodeTypeBit,
    nodeCatBit,
    nodeCatIdx,
    nodeTreeBit,
    nodeIsParagonBase,
    nodeHasParagon,
    nodeIsHeroesTreeMk,
    nodeNameRank,
    nodeIdRank,
    nodeHubOrder,
    nodeSearchText,
    entityCoverageMask,
    mkScopeCode,
    mkAffectedCatMask,
    mkCoverageMask,
    mkPointsCost,
    mkAppliesToEntity,
    mkEntityMaskLo,
    mkEntityMaskHi,
    edgeSrcIdx,
    edgeTgtIdx,
    edgeChimpsLegal,
    edgeKindBit,
    edgeStrengthBit,
    edgeWeight,
    edgePairType,
    edgeIsParagon,
    edgeSortRank,
    incidentAll,
    incidentChimps,
    directAllByNode,
    directOutByNode,
    directInByNode,
    chimpsAllByNode,
    chimpsOutByNode,
    chimpsInByNode,
    nodeSynergiesNormal,
    nodeSynergiesChimps,
    hubNodesDirect,
    hubDirectMkCount,
    hubNodesChimps,
    hubNodesCombined: [],
    hubCombinedMkCount: new Uint16Array(0),
    combinedIncidentByNode: [],
    presetCache: new Map(),
    applicableMksByNode,
    classAndGlobalMksByNode,
    affectedEntitiesByMk,
    uniqueDegreeAll,
    uniqueDegreeChimps,
    pathAdjNormal,
    pathAdjChimps,
    classWideBuilt: false,
    classWideEdges: [],
    classWideSrcIdx: new Int16Array(0),
    classWideTgtIdx: new Int16Array(0),
    classWidePairType: new Uint8Array(0),
    classWideIsParagon: new Uint8Array(0),
    classWideByNode: [],
    combinedByNode: [],
    allAndClassAdj: [],
  };

  return _index;
}

function ensureClassWideIndex(idx: IndexedEngineData): void {
  if (idx.classWideBuilt) return;

  const existingPairs = new Set<string>();
  for (let i = 0; i < SYNERGIES.length; i += 1) {
    const e = SYNERGIES[i];
    existingPairs.add(pairKey(e.sourceId, e.targetId));
  }

  const synthesized: SynergyEdge[] = [];
  for (let m = 0; m < MONKEY_KNOWLEDGE.length; m += 1) {
    const mk = MONKEY_KNOWLEDGE[m];
    let targets: readonly AnyNode[];
    if (mk.scope === 'all-heroes') {
      targets = HEROES;
    } else if (mk.scope === 'tower-category') {
      targets = TOWERS.filter((tower) => mk.affectedCategories.includes(tower.category));
    } else if (mk.scope === 'paragon') {
      targets = TOWERS.filter((tower) => Boolean(tower.paragonName));
    } else {
      continue;
    }

    for (let t = 0; t < targets.length; t += 1) {
      const target = targets[t];
      const key = pairKey(mk.id, target.id);
      if (existingPairs.has(key)) continue;
      existingPairs.add(key);

      synthesized.push({
        id: `syn:class__${mk.id.slice(3)}__${target.id.replace(':', '-')}`,
        sourceId: mk.id,
        targetId: target.id,
        direction: 'source-buffs-target',
        kind: 'mk-upgrade',
        strength: 'B',
        title: mk.name,
        mechanism: mk.description,
        sourceDetail: `${mk.name} (${mk.tree} MK)`,
        targetDetail: target.name,
        chimpsLegal: false,
        tags: Array.from(new Set([...mk.tags, 'class-wide-mk'])),
        autoGenerated: true,
        isClassWideMk: true,
      });
    }
  }

  synthesized.sort((a, b) => a.id.localeCompare(b.id));

  const cwLen = synthesized.length;
  const cwSrcIdx = new Int16Array(cwLen);
  const cwTgtIdx = new Int16Array(cwLen);
  const cwPairType = new Uint8Array(cwLen);
  const cwIsParagon = new Uint8Array(cwLen);
  const classWideByNode: SynergyEdge[][] = Array.from({ length: idx.nodeCount }, () => []);
  const allAndClassAdj: Array<Array<{ edgeIdx: number; otherIdx: number }>> = Array.from(
    { length: idx.nodeCount },
    (_, u) =>
      idx.incidentAll[u].map((entry) => ({
        edgeIdx: entry.edgeIdx,
        otherIdx: entry.otherIdx,
      })),
  );

  for (let i = 0; i < cwLen; i += 1) {
    const edge = synthesized[i];
    const sIdx = idx.nodeIndexById.get(edge.sourceId) ?? -1;
    const tIdx = idx.nodeIndexById.get(edge.targetId) ?? -1;
    cwSrcIdx[i] = sIdx;
    cwTgtIdx[i] = tIdx;
    if (sIdx >= 0 && tIdx >= 0) {
      const src = ALL_NODES[sIdx];
      const tgt = ALL_NODES[tIdx];
      cwPairType[i] = computePairType(src, tgt);
      cwIsParagon[i] = computeIsParagonEdge(edge, src, tgt);
      classWideByNode[sIdx].push(edge);
      if (tIdx !== sIdx) classWideByNode[tIdx].push(edge);

      const globalEdgeIdx = idx.baseEdgeCount + i;
      allAndClassAdj[sIdx].push({ edgeIdx: globalEdgeIdx, otherIdx: tIdx });
      if (tIdx !== sIdx) {
        allAndClassAdj[tIdx].push({ edgeIdx: globalEdgeIdx, otherIdx: sIdx });
      }
    }
  }

  const combinedByNode: SynergyEdge[][] = new Array(idx.nodeCount);
  const combinedIncidentByNode: Array<Array<{ edge: SynergyEdge; otherIdx: number }>> =
    new Array(idx.nodeCount);
  const hubNodesCombined: AnyNode[][] = new Array(idx.nodeCount);
  const hubCombinedMkCount = new Uint16Array(idx.nodeCount);
  const seenComb = new Int32Array(idx.nodeCount);
  let combTok = 0;

  for (let u = 0; u < idx.nodeCount; u += 1) {
    const cw = classWideByNode[u];
    if (cw.length === 0) {
      combinedByNode[u] = idx.directAllByNode[u];
      combinedIncidentByNode[u] = idx.incidentAll[u];
      hubNodesCombined[u] = idx.hubNodesDirect[u];
      hubCombinedMkCount[u] = idx.hubDirectMkCount[u];
    } else {
      const mergedEntries: Array<{ edge: SynergyEdge; otherIdx: number }> = [];
      const incAll = idx.incidentAll[u];
      for (let k = 0; k < incAll.length; k += 1) {
        mergedEntries.push({ edge: incAll[k].edge, otherIdx: incAll[k].otherIdx });
      }
      for (let k = 0; k < cw.length; k += 1) {
        const e = cw[k];
        const otherId = e.sourceId === ALL_NODES[u].id ? e.targetId : e.sourceId;
        const otherIdx = idx.nodeIndexById.get(otherId)!;
        mergedEntries.push({ edge: e, otherIdx });
      }
      mergedEntries.sort((a, b) => compareEdgesByStrengthThenTitle(a.edge, b.edge));
      combinedIncidentByNode[u] = mergedEntries;

      const mergedEdges: SynergyEdge[] = new Array(mergedEntries.length);
      combTok += 1;
      const neighbors: number[] = [];
      let mkC = 0;
      for (let k = 0; k < mergedEntries.length; k += 1) {
        mergedEdges[k] = mergedEntries[k].edge;
        const otherIdx = mergedEntries[k].otherIdx;
        if (otherIdx !== u && seenComb[otherIdx] !== combTok) {
          seenComb[otherIdx] = combTok;
          neighbors.push(otherIdx);
          if (otherIdx >= idx.entityCount) mkC += 1;
        }
      }
      neighbors.sort((a, b) => idx.nodeHubOrder[a] - idx.nodeHubOrder[b]);
      const combHub: AnyNode[] = new Array(neighbors.length + 1);
      combHub[0] = ALL_NODES[u];
      for (let k = 0; k < neighbors.length; k += 1) {
        combHub[k + 1] = ALL_NODES[neighbors[k]];
      }
      combinedByNode[u] = mergedEdges;
      hubNodesCombined[u] = combHub;
      hubCombinedMkCount[u] = mkC;
    }
  }

  idx.classWideEdges = synthesized;
  idx.classWideSrcIdx = cwSrcIdx;
  idx.classWideTgtIdx = cwTgtIdx;
  idx.classWidePairType = cwPairType;
  idx.classWideIsParagon = cwIsParagon;
  idx.classWideByNode = classWideByNode;
  idx.combinedByNode = combinedByNode;
  idx.combinedIncidentByNode = combinedIncidentByNode;
  idx.hubNodesCombined = hubNodesCombined;
  idx.hubCombinedMkCount = hubCombinedMkCount;
  idx.allAndClassAdj = allAndClassAdj;
  idx.classWideBuilt = true;
}

// Reusable scratch buffers (zero GC pressure on hot paths)
let _scratchCapacityNodes = 0;
let _scratchCapacityEdges = 0;
let _stampCounter = 0;
let _visStamp = new Int32Array(0);
let _visStamp2 = new Int32Array(0);
let _edgeStamp = new Int32Array(0);
let _bfsVisited = new Int32Array(0);
let _bfsParentNode = new Int32Array(0);
let _bfsQueue = new Int32Array(0);
let _bfsParentEdge: Array<SynergyEdge | null> = [];
let _candCount = new Int32Array(0);
let _candScore = new Int32Array(0);
let _candStamp = new Int32Array(0);
let _inSetStamp = new Int32Array(0);
let _inHeroPartnerStamp = new Int32Array(0);

function ensureScratch(nodeCount: number, edgeCount: number): void {
  if (nodeCount > _scratchCapacityNodes) {
    _scratchCapacityNodes = nodeCount;
    _visStamp = new Int32Array(nodeCount);
    _visStamp2 = new Int32Array(nodeCount);
    _bfsVisited = new Int32Array(nodeCount);
    _bfsParentNode = new Int32Array(nodeCount);
    _bfsQueue = new Int32Array(nodeCount);
    _bfsParentEdge = new Array<SynergyEdge | null>(nodeCount).fill(null);
    _candCount = new Int32Array(nodeCount);
    _candScore = new Int32Array(nodeCount);
    _candStamp = new Int32Array(nodeCount);
    _inSetStamp = new Int32Array(nodeCount);
    _inHeroPartnerStamp = new Int32Array(nodeCount);
  }
  if (edgeCount > _scratchCapacityEdges) {
    _scratchCapacityEdges = edgeCount;
    _edgeStamp = new Int32Array(edgeCount);
  }
}

function nextStamp(): number {
  _stampCounter += 1;
  if (_stampCounter >= 0x7ffffff0) {
    _visStamp.fill(0);
    _visStamp2.fill(0);
    _edgeStamp.fill(0);
    _bfsVisited.fill(0);
    _candStamp.fill(0);
    _inSetStamp.fill(0);
    _inHeroPartnerStamp.fill(0);
    _stampCounter = 1;
  }
  return _stampCounter;
}

// Fast degree count lookup for CatalogPage (avoids scanning SYNERGIES in UI)
export function getEntitySynergyCount(entityId: string, chimpsMode: boolean): number {
  const idx = getIndex();
  const nIdx = idx.nodeIndexById.get(entityId);
  if (nIdx === undefined) return 0;
  return chimpsMode ? idx.uniqueDegreeChimps[nIdx] : idx.uniqueDegreeAll[nIdx];
}

// ============================================================================
// Public Engine API
// ============================================================================

export function applyPreset(
  preset: GraphPreset,
  current?: GraphFilterState,
): GraphFilterState {
  const chimpsMode = current?.chimpsMode ?? false;
  const includeClassWideMkEdges = current?.includeClassWideMkEdges ?? false;

  const base: GraphFilterState = {
    ...DEFAULT_FILTER_STATE,
    preset,
    chimpsMode,
    includeClassWideMkEdges,
    focusNodeId: null,
    searchQuery: '',
    hopDepth: 1,
  };

  switch (preset) {
    case 'all':
      return {
        ...base,
        nodeTypes: ['tower', 'hero', 'mk'],
        synergyKinds: [...SYNERGY_KINDS],
      };
    case 'heroes-mk':
      return {
        ...base,
        nodeTypes: ['hero', 'mk'],
        synergyKinds: [...SYNERGY_KINDS],
      };
    case 'heroes-towers':
      return {
        ...base,
        nodeTypes: ['hero', 'tower'],
        synergyKinds: [...SYNERGY_KINDS],
      };
    case 'towers-mk':
      return {
        ...base,
        nodeTypes: ['tower', 'mk'],
        synergyKinds: [...SYNERGY_KINDS],
      };
    case 'tower-combos':
      return {
        ...base,
        nodeTypes: ['tower'],
        synergyKinds: SYNERGY_KINDS.filter((kind) => kind !== 'mk-upgrade'),
      };
    case 'paragons':
      return {
        ...base,
        nodeTypes: ['tower', 'hero', 'mk'],
        synergyKinds: [...SYNERGY_KINDS],
      };
  }
}

const EMPTY_NODE_SYNERGIES: NodeSynergiesResult = {
  directOutgoing: [],
  directIncoming: [],
  allDirect: [],
  applicableClassAndGlobalMks: [],
  affectedEntities: [],
};

export function getApplicableMksForNode(
  nodeId: string,
  opts?: { chimpsMode?: boolean },
): MonkeyKnowledgeNode[] {
  if (opts?.chimpsMode) {
    return [];
  }
  const idx = getIndex();
  const nIdx = idx.nodeIndexById.get(nodeId);
  if (nIdx === undefined || nIdx >= idx.entityCount) {
    return [];
  }
  return idx.applicableMksByNode[nIdx];
}

export function getAffectedEntitiesForMk(mkId: string): AnyNode[] {
  const idx = getIndex();
  const nIdx = idx.nodeIndexById.get(mkId);
  if (nIdx === undefined || nIdx < idx.entityCount) {
    return [];
  }
  return idx.affectedEntitiesByMk[nIdx - idx.entityCount];
}

export function getNodeSynergies(
  nodeId: string,
  opts?: { chimpsMode?: boolean },
): NodeSynergiesResult {
  const idx = getIndex();
  const nIdx = idx.nodeIndexById.get(nodeId);
  if (nIdx === undefined) {
    return EMPTY_NODE_SYNERGIES;
  }
  return opts?.chimpsMode ? idx.nodeSynergiesChimps[nIdx] : idx.nodeSynergiesNormal[nIdx];
}

const HUB_DEFAULT_NODE_TYPES: NodeType[] = ['tower', 'hero', 'mk'];

export function getEntityHubGraph(
  entityId: string,
  opts?: EntityHubGraphOptions,
): EntityHubGraphResult | null {
  const chimpsMode = Boolean(opts?.chimpsMode);
  const includeClassWideMk = Boolean(opts?.includeClassWideMk) && !chimpsMode;
  const idx = getIndex();
  const centerIdx = idx.nodeIndexById.get(entityId);

  if (centerIdx === undefined || (chimpsMode && centerIdx >= idx.entityCount)) {
    return null;
  }

  const centerNode = ALL_NODES[centerIdx];

  let allowedMask = 7; // tower | hero | mk
  if (opts?.neighborTypes) {
    allowedMask = 0;
    const nt = opts.neighborTypes;
    for (let i = 0; i < nt.length; i += 1) {
      allowedMask |= NODE_TYPE_TO_BIT[nt[i]];
    }
  }
  if (chimpsMode) {
    allowedMask &= ~4; // remove mk
  }

  let classWideMkCount = 0;
  if (!chimpsMode) {
    ensureClassWideIndex(idx);
    classWideMkCount = idx.classWideByNode[centerIdx].length;
  }

  const allTypesAllowed = allowedMask === 7 || (chimpsMode && allowedMask === 3);
  const applicableClassAndGlobalMks =
    chimpsMode || centerIdx >= idx.entityCount
      ? []
      : idx.classAndGlobalMksByNode[centerIdx];

  const filterState: GraphFilterState = {
    ...DEFAULT_FILTER_STATE,
    preset: 'all',
    nodeTypes: HUB_DEFAULT_NODE_TYPES,
    chimpsMode,
    includeClassWideMkEdges: includeClassWideMk,
    focusNodeId: entityId,
    hopDepth: 1,
  };

  // Fast path: all neighbor types allowed -> O(1) directly from precomputed hub arrays!
  if (allTypesAllowed) {
    if (chimpsMode) {
      return {
        centerNode,
        nodes: idx.hubNodesChimps[centerIdx],
        edges: idx.chimpsAllByNode[centerIdx],
        filterState,
        directMkCount: 0,
        classWideMkCount: 0,
        applicableClassAndGlobalMks,
      };
    }
    if (includeClassWideMk) {
      return {
        centerNode,
        nodes: idx.hubNodesCombined[centerIdx],
        edges: idx.combinedByNode[centerIdx],
        filterState,
        directMkCount: idx.hubCombinedMkCount[centerIdx],
        classWideMkCount,
        applicableClassAndGlobalMks,
      };
    }
    return {
      centerNode,
      nodes: idx.hubNodesDirect[centerIdx],
      edges: idx.directAllByNode[centerIdx],
      filterState,
      directMkCount: idx.hubDirectMkCount[centerIdx],
      classWideMkCount,
      applicableClassAndGlobalMks,
    };
  }

  // Filtered neighborTypes path (still zero Map.get, zero localeCompare)
  const sourceIncident = chimpsMode
    ? idx.incidentChimps[centerIdx]
    : includeClassWideMk
      ? idx.combinedIncidentByNode[centerIdx]
      : idx.incidentAll[centerIdx];

  ensureScratch(idx.nodeCount, idx.baseEdgeCount);
  const stamp = nextStamp();
  const edges: SynergyEdge[] = [];
  const neighborIndices: number[] = [];
  let directMkCount = 0;

  for (let i = 0; i < sourceIncident.length; i += 1) {
    const entry = sourceIncident[i];
    const otherIdx = entry.otherIdx;
    if (otherIdx !== centerIdx && (allowedMask & idx.nodeTypeBit[otherIdx]) === 0) {
      continue;
    }
    edges.push(entry.edge);
    if (otherIdx !== centerIdx && _visStamp[otherIdx] !== stamp) {
      _visStamp[otherIdx] = stamp;
      neighborIndices.push(otherIdx);
      if (otherIdx >= idx.entityCount) {
        directMkCount += 1;
      }
    }
  }

  const hubOrder = idx.nodeHubOrder;
  neighborIndices.sort((a, b) => hubOrder[a] - hubOrder[b]);

  const nodes: AnyNode[] = new Array(neighborIndices.length + 1);
  nodes[0] = centerNode;
  for (let i = 0; i < neighborIndices.length; i += 1) {
    nodes[i + 1] = ALL_NODES[neighborIndices[i]];
  }

  return {
    centerNode,
    nodes,
    edges,
    filterState,
    directMkCount,
    classWideMkCount,
    applicableClassAndGlobalMks,
  };
}

export function synthesizeClassWideMkEdges(chimpsMode: boolean): SynergyEdge[] {
  if (chimpsMode) {
    return [];
  }
  const idx = getIndex();
  ensureClassWideIndex(idx);
  return idx.classWideEdges;
}

const PRESET_CODE: Record<GraphPreset, number> = {
  all: 0,
  'heroes-mk': 1,
  'heroes-towers': 2,
  'towers-mk': 3,
  'tower-combos': 4,
  paragons: 5,
};

export function filterGraph(state: GraphFilterState): FilteredGraphResult {
  const idx = getIndex();
  const chimpsMode = state.chimpsMode;
  const includeCw = state.includeClassWideMkEdges && !chimpsMode;
  if (includeCw) {
    ensureClassWideIndex(idx);
  }

  // Build compact integer bitmasks (zero Set allocations)
  let allowedTypesMask = 0;
  for (let i = 0; i < state.nodeTypes.length; i += 1) {
    allowedTypesMask |= NODE_TYPE_TO_BIT[state.nodeTypes[i]];
  }
  if (chimpsMode) allowedTypesMask &= ~4;

  let allowedCatMask = 0;
  for (let i = 0; i < state.towerCategories.length; i += 1) {
    allowedCatMask |= TOWER_CAT_TO_BIT[state.towerCategories[i]];
  }

  let allowedTreeMask = 0;
  for (let i = 0; i < state.mkTrees.length; i += 1) {
    allowedTreeMask |= MK_TREE_TO_BIT[state.mkTrees[i]];
  }

  let allowedKindMask = 0;
  for (let i = 0; i < state.synergyKinds.length; i += 1) {
    allowedKindMask |= SYNERGY_KIND_TO_BIT[state.synergyKinds[i]];
  }

  let allowedStrengthMask = 0;
  for (let i = 0; i < state.strengths.length; i += 1) {
    allowedStrengthMask |= STRENGTH_TO_BIT[state.strengths[i]];
  }

  // Early check for invalid focusNodeId
  let focusIdx = -1;
  if (state.focusNodeId) {
    const fIdx = idx.nodeIndexById.get(state.focusNodeId);
    if (fIdx === undefined || (chimpsMode && fIdx >= idx.entityCount)) {
      return {
        nodes: [],
        edges: [],
        totalNodes: idx.nodeCount,
        totalEdges: idx.baseEdgeCount,
      };
    }
    focusIdx = fIdx;
  }

  const normalizedQuery = state.searchQuery.trim().toLowerCase();
  const preset = state.preset;

  // Compact integer key for the static filter configuration (preset + bitmasks + chimps + cw)
  // Bit layout fits cleanly in a safe integer (< 2^31):
  // preset(3) | types(3) | cat(4) | tree(6) | kind(7) | strength(3) | chimps(1) | cw(1) = 28 bits!
  const baseFilterKey =
    PRESET_CODE[preset] |
    (allowedTypesMask << 3) |
    (allowedCatMask << 6) |
    (allowedTreeMask << 10) |
    (allowedKindMask << 16) |
    (allowedStrengthMask << 23) |
    ((chimpsMode ? 1 : 0) << 26) |
    ((includeCw ? 1 : 0) << 27);

  let baseEntry = idx.presetCache.get(baseFilterKey);
  if (baseEntry === undefined) {
    const totalEdgeCapacity = includeCw
      ? idx.baseEdgeCount + idx.classWideEdges.length
      : idx.baseEdgeCount;
    ensureScratch(idx.nodeCount, totalEdgeCapacity);

    // 1. Mark base nodes passing type / category / tree / CHIMPS filters
    const baseNodeStamp = nextStamp();
    const baseNodeIndices: number[] = [];
    const { nodeTypeBit, nodeCatBit, nodeTreeBit, nodeCount } = idx;

    for (let i = 0; i < nodeCount; i += 1) {
      const tb = nodeTypeBit[i];
      if ((allowedTypesMask & tb) === 0) continue;
      if (tb === 1 && (allowedCatMask & nodeCatBit[i]) === 0) continue;
      if (tb === 4 && (allowedTreeMask & nodeTreeBit[i]) === 0) continue;
      _visStamp[i] = baseNodeStamp;
      baseNodeIndices.push(i);
    }

    // 2 & 3. Filter edges by CHIMPS / kind / strength / endpoints + preset rule in one pass
    const requiredPairType =
      preset === 'heroes-mk'
        ? PAIR_HERO_MK
        : preset === 'heroes-towers'
          ? PAIR_HERO_TOWER
          : preset === 'towers-mk'
            ? PAIR_TOWER_MK
            : preset === 'tower-combos'
              ? PAIR_TOWER_TOWER
              : 0;
    const isParagonsPreset = preset === 'paragons';
    const needEdgeEndpointMark =
      preset === 'heroes-mk' || preset === 'towers-mk' || isParagonsPreset;
    const endpointStamp = needEdgeEndpointMark ? nextStamp() : 0;

    const edges: SynergyEdge[] = [];
    const edgeIndices: number[] = [];

    const {
      baseEdgeCount,
      edgeSrcIdx,
      edgeTgtIdx,
      edgeChimpsLegal,
      edgeKindBit,
      edgeStrengthBit,
      edgePairType,
      edgeIsParagon,
    } = idx;

    for (let i = 0; i < baseEdgeCount; i += 1) {
      if (chimpsMode && edgeChimpsLegal[i] === 0) continue;
      if ((allowedKindMask & edgeKindBit[i]) === 0) continue;
      if ((allowedStrengthMask & edgeStrengthBit[i]) === 0) continue;
      const sIdx = edgeSrcIdx[i];
      const tIdx = edgeTgtIdx[i];
      if (_visStamp[sIdx] !== baseNodeStamp || _visStamp[tIdx] !== baseNodeStamp) {
        continue;
      }
      if (requiredPairType !== 0 && edgePairType[i] !== requiredPairType) continue;
      if (isParagonsPreset && edgeIsParagon[i] === 0) continue;

      edges.push(SYNERGIES[i]);
      edgeIndices.push(i);
      if (needEdgeEndpointMark) {
        _visStamp2[sIdx] = endpointStamp;
        _visStamp2[tIdx] = endpointStamp;
      }
    }

    if (includeCw && (allowedKindMask & 32) !== 0 && (allowedStrengthMask & 4) !== 0) {
      const cwEdges = idx.classWideEdges;
      const cwSrc = idx.classWideSrcIdx;
      const cwTgt = idx.classWideTgtIdx;
      const cwPair = idx.classWidePairType;
      const cwPara = idx.classWideIsParagon;

      for (let i = 0; i < cwEdges.length; i += 1) {
        const sIdx = cwSrc[i];
        const tIdx = cwTgt[i];
        if (_visStamp[sIdx] !== baseNodeStamp || _visStamp[tIdx] !== baseNodeStamp) {
          continue;
        }
        if (requiredPairType !== 0 && cwPair[i] !== requiredPairType) continue;
        if (isParagonsPreset && cwPara[i] === 0) continue;

        edges.push(cwEdges[i]);
        edgeIndices.push(baseEdgeCount + i);
        if (needEdgeEndpointMark) {
          _visStamp2[sIdx] = endpointStamp;
          _visStamp2[tIdx] = endpointStamp;
        }
      }
    }

    // Apply preset node filtering
    let visibleNodeIndices: number[];
    const visibleStamp = nextStamp();

    if (preset === 'all') {
      visibleNodeIndices = baseNodeIndices;
      for (let i = 0; i < visibleNodeIndices.length; i += 1) {
        _visStamp[visibleNodeIndices[i]] = visibleStamp;
      }
    } else {
      visibleNodeIndices = [];
      for (let i = 0; i < baseNodeIndices.length; i += 1) {
        const nIdx = baseNodeIndices[i];
        const tb = nodeTypeBit[nIdx];
        let keep = false;
        switch (preset) {
          case 'heroes-mk':
            keep =
              tb === 2 ||
              (tb === 4 &&
                (idx.nodeIsHeroesTreeMk[nIdx] === 1 || _visStamp2[nIdx] === endpointStamp));
            break;
          case 'heroes-towers':
            keep = tb === 2 || tb === 1;
            break;
          case 'towers-mk':
            keep = tb === 1 || (tb === 4 && _visStamp2[nIdx] === endpointStamp);
            break;
          case 'tower-combos':
            keep = tb === 1;
            break;
          case 'paragons':
            keep =
              _visStamp2[nIdx] === endpointStamp || idx.nodeIsParagonBase[nIdx] === 1;
            break;
        }
        if (keep) {
          _visStamp[nIdx] = visibleStamp;
          visibleNodeIndices.push(nIdx);
        }
      }
    }

    let finalEdges = edges;
    let finalEdgeIndices = edgeIndices;
    if (preset !== 'all') {
      const filteredEdges: SynergyEdge[] = [];
      const filteredEdgeIndices: number[] = [];
      const cwSrc = idx.classWideSrcIdx;
      const cwTgt = idx.classWideTgtIdx;
      for (let i = 0; i < edges.length; i += 1) {
        const eIdx = edgeIndices[i];
        const sIdx = eIdx < baseEdgeCount ? edgeSrcIdx[eIdx] : cwSrc[eIdx - baseEdgeCount];
        const tIdx = eIdx < baseEdgeCount ? edgeTgtIdx[eIdx] : cwTgt[eIdx - baseEdgeCount];
        if (_visStamp[sIdx] === visibleStamp && _visStamp[tIdx] === visibleStamp) {
          filteredEdges.push(edges[i]);
          filteredEdgeIndices.push(eIdx);
        }
      }
      finalEdges = filteredEdges;
      finalEdgeIndices = filteredEdgeIndices;
    }

    const baseNodes: AnyNode[] = new Array(visibleNodeIndices.length);
    for (let i = 0; i < visibleNodeIndices.length; i += 1) {
      baseNodes[i] = ALL_NODES[visibleNodeIndices[i]];
    }

    baseEntry = {
      nodes: baseNodes,
      edges: finalEdges,
      nodeIndices: visibleNodeIndices,
      edgeIndices: finalEdgeIndices,
    };
    // Bounded cache (clear if > 64 distinct custom bitmask combinations)
    if (idx.presetCache.size >= 64) idx.presetCache.clear();
    idx.presetCache.set(baseFilterKey, baseEntry);
  }

  // Fast path: no focus isolation and no search query -> O(1) directly from base preset view!
  if (focusIdx < 0 && normalizedQuery.length === 0) {
    return {
      nodes: baseEntry.nodes,
      edges: baseEntry.edges,
      totalNodes: idx.nodeCount,
      totalEdges: idx.baseEdgeCount,
    };
  }

  const totalEdgeCapacity = includeCw
    ? idx.baseEdgeCount + idx.classWideEdges.length
    : idx.baseEdgeCount;
  ensureScratch(idx.nodeCount, totalEdgeCapacity);

  const { baseEdgeCount, edgeSrcIdx, edgeTgtIdx } = idx;
  const cwSrc = idx.classWideSrcIdx;
  const cwTgt = idx.classWideTgtIdx;

  let visibleNodeIndices = baseEntry.nodeIndices;
  let finalEdges = baseEntry.edges;
  let finalEdgeIndices = baseEntry.edgeIndices;

  // 4. Focus node BFS isolation (1-hop or 2-hop)
  if (focusIdx >= 0) {
    const activeEdgeStamp = nextStamp();
    for (let i = 0; i < finalEdgeIndices.length; i += 1) {
      _edgeStamp[finalEdgeIndices[i]] = activeEdgeStamp;
    }

    const bfsStamp = nextStamp();
    _bfsVisited[focusIdx] = bfsStamp;
    const visitedNodes: number[] = [focusIdx];
    let frontierStart = 0;
    let frontierEnd = 1;

    const adjBase = includeCw ? idx.allAndClassAdj : null;
    const adjDirect = idx.incidentAll;

    for (let hop = 0; hop < state.hopDepth; hop += 1) {
      const nextStart = frontierEnd;
      for (let f = frontierStart; f < frontierEnd; f += 1) {
        const u = visitedNodes[f];
        if (adjBase !== null) {
          const list = adjBase[u];
          for (let k = 0; k < list.length; k += 1) {
            const entry = list[k];
            if (_edgeStamp[entry.edgeIdx] !== activeEdgeStamp) continue;
            const v = entry.otherIdx;
            if (_bfsVisited[v] !== bfsStamp) {
              _bfsVisited[v] = bfsStamp;
              visitedNodes.push(v);
            }
          }
        } else {
          const list = adjDirect[u];
          for (let k = 0; k < list.length; k += 1) {
            const entry = list[k];
            if (_edgeStamp[entry.edgeIdx] !== activeEdgeStamp) continue;
            const v = entry.otherIdx;
            if (_bfsVisited[v] !== bfsStamp) {
              _bfsVisited[v] = bfsStamp;
              visitedNodes.push(v);
            }
          }
        }
      }
      frontierStart = nextStart;
      frontierEnd = visitedNodes.length;
      if (frontierStart === frontierEnd) break;
    }

    const idRank = idx.nodeIdRank;
    visitedNodes.sort((a, b) => idRank[a] - idRank[b]);
    visibleNodeIndices = visitedNodes;

    // Collect edges between visitedNodes (visit only incident edges of visitedNodes when smaller than finalEdges!)
    const bfsEdges: SynergyEdge[] = [];
    const bfsEdgeIndices: number[] = [];
    for (let i = 0; i < finalEdges.length; i += 1) {
      const eIdx = finalEdgeIndices[i];
      const sIdx = eIdx < baseEdgeCount ? edgeSrcIdx[eIdx] : cwSrc[eIdx - baseEdgeCount];
      const tIdx = eIdx < baseEdgeCount ? edgeTgtIdx[eIdx] : cwTgt[eIdx - baseEdgeCount];
      if (_bfsVisited[sIdx] === bfsStamp && _bfsVisited[tIdx] === bfsStamp) {
        bfsEdges.push(finalEdges[i]);
        bfsEdgeIndices.push(eIdx);
      }
    }
    finalEdges = bfsEdges;
    finalEdgeIndices = bfsEdgeIndices;
  }

  // 5. Search query filtering using pre-lowercased search text
  if (normalizedQuery.length > 0) {
    const searchStamp = nextStamp();
    const matchedIndices: number[] = [];
    const searchText = idx.nodeSearchText;

    for (let i = 0; i < visibleNodeIndices.length; i += 1) {
      const nIdx = visibleNodeIndices[i];
      if (searchText[nIdx].indexOf(normalizedQuery) !== -1) {
        _visStamp[nIdx] = searchStamp;
        matchedIndices.push(nIdx);
      }
    }
    visibleNodeIndices = matchedIndices;

    const searchedEdges: SynergyEdge[] = [];
    for (let i = 0; i < finalEdges.length; i += 1) {
      const eIdx = finalEdgeIndices[i];
      const sIdx = eIdx < baseEdgeCount ? edgeSrcIdx[eIdx] : cwSrc[eIdx - baseEdgeCount];
      const tIdx = eIdx < baseEdgeCount ? edgeTgtIdx[eIdx] : cwTgt[eIdx - baseEdgeCount];
      if (_visStamp[sIdx] === searchStamp && _visStamp[tIdx] === searchStamp) {
        searchedEdges.push(finalEdges[i]);
      }
    }
    finalEdges = searchedEdges;
  }

  const nodes: AnyNode[] = new Array(visibleNodeIndices.length);
  for (let i = 0; i < visibleNodeIndices.length; i += 1) {
    nodes[i] = ALL_NODES[visibleNodeIndices[i]];
  }

  return {
    nodes,
    edges: finalEdges,
    totalNodes: idx.nodeCount,
    totalEdges: idx.baseEdgeCount,
  };
}

function unpackCoverageMask(mask: number): CoverageMap {
  return {
    camo: (mask & COV_CAMO) !== 0,
    lead: (mask & COV_LEAD) !== 0,
    purple: (mask & COV_PURPLE) !== 0,
    ddt: (mask & COV_DDT) !== 0,
    moab: (mask & COV_MOAB) !== 0,
    economy: (mask & COV_ECONOMY) !== 0,
    buff: (mask & COV_BUFF) !== 0,
    debuff: (mask & COV_DEBUFF) !== 0,
    cooldown: (mask & COV_COOLDOWN) !== 0,
  };
}

function extractSampleTitles(
  incident: IncidentEdgeEntry[],
  partnerStampArr: Int32Array,
  partnerStamp: number,
  maxTitles: number,
): string[] {
  const titles: string[] = [];
  for (let i = 0; i < incident.length; i += 1) {
    const entry = incident[i];
    if (partnerStampArr[entry.otherIdx] === partnerStamp) {
      titles.push(entry.edge.title);
      if (titles.length === maxTitles) break;
    }
  }
  return titles;
}

export function analyzeSquad(input: SquadInput): SquadAnalysis {
  const idx = getIndex();
  const chimpsMode = Boolean(input.chimpsMode);
  ensureScratch(idx.nodeCount, idx.baseEdgeCount);

  const {
    nodeIndexById,
    towerCount,
    entityCount,
    mkCount,
    nodeNameRank,
    mkAppliesToEntity,
    mkEntityMaskLo,
    mkEntityMaskHi,
    mkScopeCode,
    entityCoverageMask,
    mkCoverageMask,
  } = idx;

  const incidentByNode = chimpsMode ? idx.incidentChimps : idx.incidentAll;

  let heroIdx = -1;
  let hero: HeroNode | null = null;
  if (input.heroId) {
    const hIdx = nodeIndexById.get(input.heroId);
    if (hIdx !== undefined && hIdx >= towerCount && hIdx < entityCount) {
      heroIdx = hIdx;
      hero = ALL_NODES[hIdx] as HeroNode;
    }
  }

  const squadAllStamp = nextStamp();
  const heroPartnerStamp = nextStamp();
  const squadEntityIndices: number[] = [];
  const squadAllIndices: number[] = [];
  let squadMaskLo = 0;
  let squadMaskHi = 0;

  if (heroIdx >= 0) {
    _inSetStamp[heroIdx] = squadAllStamp;
    squadEntityIndices.push(heroIdx);
    squadAllIndices.push(heroIdx);
    if (heroIdx < 32) squadMaskLo |= 1 << heroIdx;
    else squadMaskHi |= 1 << (heroIdx - 32);
  }

  const towers: TowerNode[] = [];
  for (let i = 0; i < input.towerIds.length; i += 1) {
    if (towers.length >= MAX_SQUAD_TOWERS) break;
    const tIdx = nodeIndexById.get(input.towerIds[i]);
    if (tIdx === undefined || tIdx >= towerCount) continue;
    if (_inSetStamp[tIdx] === squadAllStamp) continue;
    _inSetStamp[tIdx] = squadAllStamp;
    _inHeroPartnerStamp[tIdx] = heroPartnerStamp;
    towers.push(ALL_NODES[tIdx] as TowerNode);
    squadEntityIndices.push(tIdx);
    squadAllIndices.push(tIdx);
    if (tIdx < 32) squadMaskLo |= 1 << tIdx;
    else squadMaskHi |= 1 << (tIdx - 32);
  }

  const enabledMks: MonkeyKnowledgeNode[] = [];
  const enabledMkIndices: number[] = [];
  const enabledNonUniversalMkIndices: number[] = [];
  let mkPointsUsed = 0;

  if (!chimpsMode) {
    for (let i = 0; i < input.enabledMkIds.length; i += 1) {
      const mNodeIdx = nodeIndexById.get(input.enabledMkIds[i]);
      if (mNodeIdx === undefined || mNodeIdx < entityCount) continue;
      if (_inSetStamp[mNodeIdx] === squadAllStamp) continue;
      _inSetStamp[mNodeIdx] = squadAllStamp;
      _inHeroPartnerStamp[mNodeIdx] = heroPartnerStamp;
      const mk = ALL_NODES[mNodeIdx] as MonkeyKnowledgeNode;
      enabledMks.push(mk);
      enabledMkIndices.push(mNodeIdx);
      if (mkScopeCode[mNodeIdx - entityCount] !== 4) {
        enabledNonUniversalMkIndices.push(mNodeIdx);
      }
      squadAllIndices.push(mNodeIdx);
      mkPointsUsed += mk.mkPointsCost;
    }
  }

  // Find activeEdges by visiting ONLY incident edges of squadAll members
  const activeEdgeStamp = nextStamp();
  const directMkStamp = nextStamp();
  const activeEdgeIndices: number[] = [];
  let activeEdgesScore = 0;

  for (let i = 0; i < squadAllIndices.length; i += 1) {
    const u = squadAllIndices[i];
    const inc = incidentByNode[u];
    for (let j = 0; j < inc.length; j += 1) {
      const entry = inc[j];
      if (_inSetStamp[entry.otherIdx] !== squadAllStamp) continue;
      if (_edgeStamp[entry.edgeIdx] === activeEdgeStamp) continue;
      _edgeStamp[entry.edgeIdx] = activeEdgeStamp;
      activeEdgeIndices.push(entry.edgeIdx);
      activeEdgesScore += entry.weight;
      if (u >= entityCount) _visStamp[u] = directMkStamp;
      if (entry.otherIdx >= entityCount) _visStamp[entry.otherIdx] = directMkStamp;
    }
  }

  const edgeSortRank = idx.edgeSortRank;
  activeEdgeIndices.sort((a, b) => edgeSortRank[a] - edgeSortRank[b]);
  const activeEdges: SynergyEdge[] = new Array(activeEdgeIndices.length);
  for (let i = 0; i < activeEdgeIndices.length; i += 1) {
    activeEdges[i] = SYNERGIES[activeEdgeIndices[i]];
  }

  // Applicable active MKs + combined coverage bitmask
  let covMask = 0;
  for (let i = 0; i < squadEntityIndices.length; i += 1) {
    covMask |= entityCoverageMask[squadEntityIndices[i]];
  }

  const applicableActiveMks: MonkeyKnowledgeNode[] = [];
  let nonDirectApplicableMkCount = 0;
  if (!chimpsMode) {
    for (let i = 0; i < enabledMkIndices.length; i += 1) {
      const mNodeIdx = enabledMkIndices[i];
      const mIdx = mNodeIdx - entityCount;
      const applicable =
        mkScopeCode[mIdx] === 4 ||
        ((mkEntityMaskLo[mIdx] & squadMaskLo) | (mkEntityMaskHi[mIdx] & squadMaskHi)) !== 0;
      if (applicable) {
        applicableActiveMks.push(enabledMks[i]);
        covMask |= mkCoverageMask[mIdx];
        if (_visStamp[mNodeIdx] !== directMkStamp) {
          nonDirectApplicableMkCount += 1;
        }
      }
    }
  }

  const synergyScore = activeEdgesScore + nonDirectApplicableMkCount * NON_DIRECT_MK_SCORE;
  const coverage = unpackCoverageMask(covMask);

  // ---- Inverted accumulation for Recommended Heroes (against heroPartnerStamp) ----
  const heroCandStamp = nextStamp();
  for (let i = 0; i < squadAllIndices.length; i += 1) {
    const u = squadAllIndices[i];
    if (_inHeroPartnerStamp[u] !== heroPartnerStamp) continue;
    const inc = incidentByNode[u];
    for (let j = 0; j < inc.length; j += 1) {
      const entry = inc[j];
      const v = entry.otherIdx;
      // Only consider candidate heroes (towerCount <= v < entityCount) != heroIdx
      if (v < towerCount || v >= entityCount || v === heroIdx) continue;
      if (_candStamp[v] !== heroCandStamp) {
        _candStamp[v] = heroCandStamp;
        _candCount[v] = 1;
        _candScore[v] = entry.weight;
      } else {
        _candCount[v] += 1;
        _candScore[v] += entry.weight;
      }
    }
  }

  // Evaluate candidate heroes & maintain top 5
  const topHeroIdx: number[] = [];
  const topHeroScore: number[] = [];
  const topHeroCount: number[] = [];

  for (let h = towerCount; h < entityCount; h += 1) {
    if (h === heroIdx) continue;
    const count = _candStamp[h] === heroCandStamp ? _candCount[h] : 0;
    let score = _candStamp[h] === heroCandStamp ? _candScore[h] : 0;

    if (!chimpsMode && enabledNonUniversalMkIndices.length > 0) {
      // Check non-direct enabled non-universal MKs applicable to candidate hero h
      let bonusCount = 0;
      if (count > 0) {
        const connectedMkStamp = nextStamp();
        const inc = incidentByNode[h];
        for (let k = 0; k < inc.length; k += 1) {
          const e = inc[k];
          if (e.isOtherMk && _inHeroPartnerStamp[e.otherIdx] === heroPartnerStamp) {
            _visStamp[e.otherIdx] = connectedMkStamp;
          }
        }
        for (let k = 0; k < enabledNonUniversalMkIndices.length; k += 1) {
          const mNodeIdx = enabledNonUniversalMkIndices[k];
          if (_visStamp[mNodeIdx] === connectedMkStamp) continue;
          if (mkAppliesToEntity[(mNodeIdx - entityCount) * entityCount + h] === 1) {
            bonusCount += 1;
          }
        }
      } else {
        for (let k = 0; k < enabledNonUniversalMkIndices.length; k += 1) {
          const mNodeIdx = enabledNonUniversalMkIndices[k];
          if (mkAppliesToEntity[(mNodeIdx - entityCount) * entityCount + h] === 1) {
            bonusCount += 1;
          }
        }
      }
      score += bonusCount * NON_DIRECT_MK_SCORE;
    }

    insertTopK(topHeroIdx, topHeroScore, topHeroCount, 5, h, score, count, nodeNameRank);
  }

  const recommendedHeroes: SquadRecommendation<HeroNode>[] = new Array(topHeroIdx.length);
  for (let i = 0; i < topHeroIdx.length; i += 1) {
    const h = topHeroIdx[i];
    recommendedHeroes[i] = {
      node: ALL_NODES[h] as HeroNode,
      newSynergyCount: topHeroCount[i],
      scoreDelta: topHeroScore[i],
      sampleTitles:
        topHeroCount[i] > 0
          ? extractSampleTitles(incidentByNode[h], _inHeroPartnerStamp, heroPartnerStamp, 3)
          : [],
    };
  }

  // ---- Inverted accumulation for Recommended Towers & MKs (against squadAllStamp) ----
  const allCandStamp = nextStamp();
  for (let i = 0; i < squadAllIndices.length; i += 1) {
    const u = squadAllIndices[i];
    const inc = incidentByNode[u];
    for (let j = 0; j < inc.length; j += 1) {
      const entry = inc[j];
      const v = entry.otherIdx;
      if (_inSetStamp[v] === squadAllStamp) continue;
      if (_candStamp[v] !== allCandStamp) {
        _candStamp[v] = allCandStamp;
        _candCount[v] = 1;
        _candScore[v] = entry.weight;
      } else {
        _candCount[v] += 1;
        _candScore[v] += entry.weight;
      }
    }
  }

  // Evaluate candidate towers & maintain top 8
  const topTowerIdx: number[] = [];
  const topTowerScore: number[] = [];
  const topTowerCount: number[] = [];

  for (let t = 0; t < towerCount; t += 1) {
    if (_inSetStamp[t] === squadAllStamp) continue;
    const count = _candStamp[t] === allCandStamp ? _candCount[t] : 0;
    let score = _candStamp[t] === allCandStamp ? _candScore[t] : 0;

    if (!chimpsMode && enabledNonUniversalMkIndices.length > 0) {
      let bonusCount = 0;
      if (count > 0) {
        const connectedMkStamp = nextStamp();
        const inc = incidentByNode[t];
        for (let k = 0; k < inc.length; k += 1) {
          const e = inc[k];
          if (e.isOtherMk && _inSetStamp[e.otherIdx] === squadAllStamp) {
            _visStamp[e.otherIdx] = connectedMkStamp;
          }
        }
        for (let k = 0; k < enabledNonUniversalMkIndices.length; k += 1) {
          const mNodeIdx = enabledNonUniversalMkIndices[k];
          if (_visStamp[mNodeIdx] === connectedMkStamp) continue;
          if (mkAppliesToEntity[(mNodeIdx - entityCount) * entityCount + t] === 1) {
            bonusCount += 1;
          }
        }
      } else {
        for (let k = 0; k < enabledNonUniversalMkIndices.length; k += 1) {
          const mNodeIdx = enabledNonUniversalMkIndices[k];
          if (mkAppliesToEntity[(mNodeIdx - entityCount) * entityCount + t] === 1) {
            bonusCount += 1;
          }
        }
      }
      score += bonusCount * NON_DIRECT_MK_SCORE;
    }

    insertTopK(topTowerIdx, topTowerScore, topTowerCount, 8, t, score, count, nodeNameRank);
  }

  const recommendedTowers: SquadRecommendation<TowerNode>[] = new Array(topTowerIdx.length);
  for (let i = 0; i < topTowerIdx.length; i += 1) {
    const t = topTowerIdx[i];
    recommendedTowers[i] = {
      node: ALL_NODES[t] as TowerNode,
      newSynergyCount: topTowerCount[i],
      scoreDelta: topTowerScore[i],
      sampleTitles:
        topTowerCount[i] > 0
          ? extractSampleTitles(incidentByNode[t], _inSetStamp, squadAllStamp, 3)
          : [],
    };
  }

  // Evaluate candidate MKs & maintain top 12 (empty when CHIMPS mode)
  let recommendedMks: SquadRecommendation<MonkeyKnowledgeNode>[] = [];
  if (!chimpsMode) {
    const topMkIdx: number[] = [];
    const topMkScore: number[] = [];
    const topMkCount: number[] = [];

    for (let m = 0; m < mkCount; m += 1) {
      const mNodeIdx = entityCount + m;
      if (_inSetStamp[mNodeIdx] === squadAllStamp) continue;
      const count = _candStamp[mNodeIdx] === allCandStamp ? _candCount[mNodeIdx] : 0;
      let score = _candStamp[mNodeIdx] === allCandStamp ? _candScore[mNodeIdx] : 0;

      if (count === 0) {
        if (
          mkScopeCode[m] === 4 ||
          ((mkEntityMaskLo[m] & squadMaskLo) | (mkEntityMaskHi[m] & squadMaskHi)) !== 0
        ) {
          score = NON_DIRECT_MK_SCORE;
        }
      }

      if (topMkIdx.length === 12 && score < topMkScore[11]) continue;
      insertTopK(topMkIdx, topMkScore, topMkCount, 12, mNodeIdx, score, count, nodeNameRank);
    }

    recommendedMks = new Array(topMkIdx.length);
    for (let i = 0; i < topMkIdx.length; i += 1) {
      const mNodeIdx = topMkIdx[i];
      const mk = ALL_NODES[mNodeIdx] as MonkeyKnowledgeNode;
      const count = topMkCount[i];
      const score = topMkScore[i];
      recommendedMks[i] = {
        node: mk,
        newSynergyCount: count,
        scoreDelta: score,
        sampleTitles:
          count > 0
            ? extractSampleTitles(incidentByNode[mNodeIdx], _inSetStamp, squadAllStamp, 3)
            : score > 0
              ? [mk.description]
              : [],
      };
    }
  }

  return {
    hero,
    towers,
    enabledMks,
    activeEdges,
    applicableActiveMks,
    coverage,
    synergyScore,
    mkPointsUsed,
    recommendedHeroes,
    recommendedTowers,
    recommendedMks,
  };
}

function insertTopK(
  idxs: number[],
  scores: number[],
  counts: number[],
  k: number,
  candIdx: number,
  candScore: number,
  candCount: number,
  nameRank: Int32Array,
): void {
  const len = idxs.length;
  const candRank = nameRank[candIdx];

  // Quick reject if full and worse than current last element
  if (len === k) {
    const last = len - 1;
    if (
      candScore < scores[last] ||
      (candScore === scores[last] &&
        (candCount < counts[last] ||
          (candCount === counts[last] && candRank >= nameRank[idxs[last]])))
    ) {
      return;
    }
  }

  let pos = len < k ? len : k - 1;
  while (pos > 0) {
    const prev = pos - 1;
    const pScore = scores[prev];
    if (
      candScore > pScore ||
      (candScore === pScore &&
        (candCount > counts[prev] ||
          (candCount === counts[prev] && candRank < nameRank[idxs[prev]])))
    ) {
      idxs[pos] = idxs[prev];
      scores[pos] = pScore;
      counts[pos] = counts[prev];
      pos = prev;
    } else {
      break;
    }
  }
  idxs[pos] = candIdx;
  scores[pos] = candScore;
  counts[pos] = candCount;
}

export function getAutoRecommendedMkIds(
  heroId: string | null,
  towerIds: string[],
  limit = 15,
): string[] {
  if (limit <= 0) return [];
  const idx = getIndex();
  ensureScratch(idx.nodeCount, idx.baseEdgeCount);

  const {
    nodeIndexById,
    towerCount,
    entityCount,
    mkCount,
    nodeCatIdx,
    nodeHasParagon,
    mkScopeCode,
    mkAffectedCatMask,
    mkPointsCost,
    nodeIdRank,
    incidentAll,
  } = idx;

  const squadStamp = nextStamp();
  const squadIndices: number[] = [];
  let hasHero = false;
  let hasParagonTower = false;
  let cat0 = 0;
  let cat1 = 0;
  let cat2 = 0;
  let cat3 = 0;

  if (heroId) {
    const hIdx = nodeIndexById.get(heroId);
    if (hIdx !== undefined && hIdx >= towerCount && hIdx < entityCount) {
      _inSetStamp[hIdx] = squadStamp;
      squadIndices.push(hIdx);
      hasHero = true;
    }
  }

  let seenTowerCount = 0;
  for (let i = 0; i < towerIds.length; i += 1) {
    if (seenTowerCount >= MAX_SQUAD_TOWERS) break;
    const tIdx = nodeIndexById.get(towerIds[i]);
    if (tIdx === undefined || tIdx >= towerCount) continue;
    if (_inSetStamp[tIdx] === squadStamp) continue;
    _inSetStamp[tIdx] = squadStamp;
    squadIndices.push(tIdx);
    seenTowerCount += 1;
    if (nodeHasParagon[tIdx] === 1) hasParagonTower = true;
    const c = nodeCatIdx[tIdx];
    if (c === 0) cat0 += 1;
    else if (c === 1) cat1 += 1;
    else if (c === 2) cat2 += 1;
    else if (c === 3) cat3 += 1;
  }

  // Inverted pass: visit ONLY edges incident to the <=7 squad entities!
  const mkStamp = nextStamp();
  for (let i = 0; i < squadIndices.length; i += 1) {
    const inc = incidentAll[squadIndices[i]];
    for (let j = 0; j < inc.length; j += 1) {
      const entry = inc[j];
      const v = entry.otherIdx;
      if (v < entityCount) continue;
      if (_candStamp[v] !== mkStamp) {
        _candStamp[v] = mkStamp;
        _candScore[v] = entry.weight;
      } else {
        _candScore[v] += entry.weight;
      }
    }
  }

  // Collect positive-scoring MKs using top-K insertion (exact tie-break: score desc, mkPointsCost asc, idRank asc)
  const k = Math.min(limit, mkCount);
  const topNodeIdx: number[] = [];
  const topScores: number[] = [];

  for (let m = 0; m < mkCount; m += 1) {
    const mNodeIdx = entityCount + m;
    let score = _candStamp[mNodeIdx] === mkStamp ? _candScore[mNodeIdx] : 0;
    const scope = mkScopeCode[m];

    if (scope === 5 && hasParagonTower) {
      score += 7;
    } else if (scope === 3 && hasHero) {
      score += 6;
    } else if (scope === 1) {
      const mask = mkAffectedCatMask[m];
      let matching = 0;
      if ((mask & 1) !== 0) matching += cat0;
      if ((mask & 2) !== 0) matching += cat1;
      if ((mask & 4) !== 0) matching += cat2;
      if ((mask & 8) !== 0) matching += cat3;
      score += matching * 5;
    } else if (scope === 4) {
      score += 4;
    }

    if (score <= 0) continue;

    const len = topNodeIdx.length;
    const cost = mkPointsCost[m];
    const idRank = nodeIdRank[mNodeIdx];

    if (len === k) {
      const last = len - 1;
      const lastIdx = topNodeIdx[last];
      const lastScore = topScores[last];
      if (
        score < lastScore ||
        (score === lastScore &&
          (cost > mkPointsCost[lastIdx - entityCount] ||
            (cost === mkPointsCost[lastIdx - entityCount] && idRank >= nodeIdRank[lastIdx])))
      ) {
        continue;
      }
    }

    let pos = len < k ? len : k - 1;
    while (pos > 0) {
      const prev = pos - 1;
      const prevIdx = topNodeIdx[prev];
      const prevScore = topScores[prev];
      const prevCost = mkPointsCost[prevIdx - entityCount];
      if (
        score > prevScore ||
        (score === prevScore &&
          (cost < prevCost || (cost === prevCost && idRank < nodeIdRank[prevIdx])))
      ) {
        topNodeIdx[pos] = prevIdx;
        topScores[pos] = prevScore;
        pos = prev;
      } else {
        break;
      }
    }
    topNodeIdx[pos] = mNodeIdx;
    topScores[pos] = score;
  }

  const out: string[] = new Array(topNodeIdx.length);
  for (let i = 0; i < topNodeIdx.length; i += 1) {
    out[i] = ALL_NODES[topNodeIdx[i]].id;
  }
  return out;
}

export function findShortestSynergyPath(
  fromId: string,
  toId: string,
  opts?: { chimpsMode?: boolean },
): SynergyPathResult | null {
  const idx = getIndex();
  const chimpsMode = Boolean(opts?.chimpsMode);
  const fromIdx = idx.nodeIndexById.get(fromId);
  const toIdx = idx.nodeIndexById.get(toId);
  if (fromIdx === undefined || toIdx === undefined) {
    return null;
  }
  if (chimpsMode && (fromIdx >= idx.entityCount || toIdx >= idx.entityCount)) {
    return null;
  }
  if (fromIdx === toIdx) {
    return { nodeIds: [fromId], edges: [] };
  }

  ensureScratch(idx.nodeCount, idx.baseEdgeCount);
  const adj = chimpsMode ? idx.pathAdjChimps : idx.pathAdjNormal;
  const stamp = nextStamp();

  _bfsVisited[fromIdx] = stamp;
  _bfsQueue[0] = fromIdx;
  let head = 0;
  let tail = 1;

  while (head < tail) {
    const currentIdx = _bfsQueue[head];
    head += 1;
    const neighbors = adj[currentIdx];
    const len = neighbors.length;

    for (let i = 0; i < len; i += 1) {
      const entry = neighbors[i];
      const neighborIdx = entry.neighborIdx;
      if (_bfsVisited[neighborIdx] === stamp) continue;
      _bfsVisited[neighborIdx] = stamp;
      _bfsParentNode[neighborIdx] = currentIdx;
      _bfsParentEdge[neighborIdx] = entry.edge;

      if (neighborIdx === toIdx) {
        const nodeIds: string[] = [toId];
        const edges: SynergyEdge[] = [];
        let cursor = toIdx;
        while (cursor !== fromIdx) {
          edges.push(_bfsParentEdge[cursor]!);
          cursor = _bfsParentNode[cursor];
          nodeIds.push(ALL_NODES[cursor].id);
        }
        nodeIds.reverse();
        edges.reverse();
        return { nodeIds, edges };
      }

      _bfsQueue[tail] = neighborIdx;
      tail += 1;
    }
  }

  return null;
}

