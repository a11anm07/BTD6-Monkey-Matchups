import {
  ALL_NODES,
  COVERAGE_KEYS,
  HEROES,
  MK_TREES,
  MONKEY_KNOWLEDGE,
  NODE_BY_ID,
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

export function getApplicableMksForNode(
  nodeId: string,
  opts?: { chimpsMode?: boolean },
): MonkeyKnowledgeNode[] {
  if (opts?.chimpsMode) {
    return [];
  }
  const node = getNodeById(nodeId);
  if (!node || node.nodeType === 'mk') {
    return [];
  }
  return MONKEY_KNOWLEDGE.filter((mk) => isMkApplicableToNode(mk, node));
}

export function getAffectedEntitiesForMk(mkId: string): AnyNode[] {
  const mk = getNodeById(mkId);
  if (!mk || mk.nodeType !== 'mk') {
    return [];
  }
  return [...HEROES, ...TOWERS]
    .filter((entity) => isMkApplicableToNode(mk, entity))
    .sort((a, b) => a.id.localeCompare(b.id));
}

export function getNodeSynergies(
  nodeId: string,
  opts?: { chimpsMode?: boolean },
): NodeSynergiesResult {
  const chimpsMode = Boolean(opts?.chimpsMode);
  const node = getNodeById(nodeId);

  if (!node || (chimpsMode && node.nodeType === 'mk')) {
    return {
      directOutgoing: [],
      directIncoming: [],
      allDirect: [],
      applicableClassAndGlobalMks: [],
      affectedEntities: [],
    };
  }

  const allDirect = SYNERGIES.filter((edge) => {
    if (edge.sourceId !== nodeId && edge.targetId !== nodeId) {
      return false;
    }
    if (chimpsMode && !isEdgeAllowedInChimps(edge)) {
      return false;
    }
    return true;
  }).sort(compareEdgesByStrengthThenTitle);

  const directOutgoing = allDirect.filter((edge) => edge.sourceId === nodeId);
  const directIncoming = allDirect.filter((edge) => edge.targetId === nodeId);

  const directMkIds = new Set<string>();
  for (const edge of allDirect) {
    if (edge.sourceId.startsWith('mk:')) directMkIds.add(edge.sourceId);
    if (edge.targetId.startsWith('mk:')) directMkIds.add(edge.targetId);
  }

  const applicableClassAndGlobalMks =
    chimpsMode || node.nodeType === 'mk'
      ? []
      : getApplicableMksForNode(nodeId, { chimpsMode }).filter(
          (mk) =>
            !directMkIds.has(mk.id) &&
            mk.scope !== 'specific-tower' &&
            mk.scope !== 'specific-hero',
        );

  const affectedEntities =
    node.nodeType === 'mk' ? getAffectedEntitiesForMk(nodeId) : [];

  return {
    directOutgoing,
    directIncoming,
    allDirect,
    applicableClassAndGlobalMks,
    affectedEntities,
  };
}

export function getEntityHubGraph(
  entityId: string,
  opts?: EntityHubGraphOptions,
): EntityHubGraphResult | null {
  const chimpsMode = Boolean(opts?.chimpsMode);
  const includeClassWideMk = Boolean(opts?.includeClassWideMk) && !chimpsMode;
  const centerNode = getNodeById(entityId);

  if (!centerNode || (chimpsMode && centerNode.nodeType === 'mk')) {
    return null;
  }

  const allowedNeighborTypes = new Set<NodeType>(
    opts?.neighborTypes ?? ['hero', 'tower', 'mk'],
  );
  if (chimpsMode) {
    allowedNeighborTypes.delete('mk');
  }

  const classWideCandidates = chimpsMode
    ? []
    : synthesizeClassWideMkEdges(false).filter(
        (edge) => edge.sourceId === entityId || edge.targetId === entityId,
      );
  const classWideMkCount = classWideCandidates.length;

  const edgePool: SynergyEdge[] = includeClassWideMk
    ? [...SYNERGIES, ...classWideCandidates]
    : [...SYNERGIES];

  const neighborMap = new Map<string, AnyNode>();
  const directMkIds = new Set<string>();
  const edges: SynergyEdge[] = [];

  for (const edge of edgePool) {
    if (edge.sourceId !== entityId && edge.targetId !== entityId) {
      continue;
    }
    if (chimpsMode && !isEdgeAllowedInChimps(edge)) {
      continue;
    }
    const otherId = edge.sourceId === entityId ? edge.targetId : edge.sourceId;
    const otherNode = NODE_BY_ID.get(otherId);
    if (!otherNode) {
      continue;
    }
    if (otherId !== entityId && !allowedNeighborTypes.has(otherNode.nodeType)) {
      continue;
    }
    edges.push(edge);
    if (otherId !== entityId) {
      neighborMap.set(otherId, otherNode);
      if (otherNode.nodeType === 'mk') {
        directMkIds.add(otherNode.id);
      }
    }
  }

  edges.sort(compareEdgesByStrengthThenTitle);

  const typeOrder: Record<NodeType, number> = { hero: 0, tower: 1, mk: 2 };
  const sortedNeighbors = Array.from(neighborMap.values()).sort(
    (a, b) =>
      typeOrder[a.nodeType] - typeOrder[b.nodeType] ||
      a.name.localeCompare(b.name),
  );

  const nodes: AnyNode[] = [centerNode, ...sortedNeighbors];
  const nodeSynergies = getNodeSynergies(entityId, { chimpsMode });

  const filterState: GraphFilterState = {
    ...DEFAULT_FILTER_STATE,
    preset: 'all',
    nodeTypes: ['tower', 'hero', 'mk'],
    chimpsMode,
    includeClassWideMkEdges: includeClassWideMk,
    focusNodeId: entityId,
    hopDepth: 1,
  };

  return {
    centerNode,
    nodes,
    edges,
    filterState,
    directMkCount: directMkIds.size,
    classWideMkCount,
    applicableClassAndGlobalMks: nodeSynergies.applicableClassAndGlobalMks,
  };
}

let cachedClassWideMkEdges: SynergyEdge[] | null = null;

export function synthesizeClassWideMkEdges(chimpsMode: boolean): SynergyEdge[] {
  if (chimpsMode) {
    return [];
  }
  if (cachedClassWideMkEdges !== null) {
    return cachedClassWideMkEdges;
  }

  const existingPairs = new Set<string>(
    SYNERGIES.map((edge) => pairKey(edge.sourceId, edge.targetId)),
  );

  const synthesized: SynergyEdge[] = [];

  for (const mk of MONKEY_KNOWLEDGE) {
    let targets: AnyNode[] = [];
    if (mk.scope === 'all-heroes') {
      targets = [...HEROES];
    } else if (mk.scope === 'tower-category') {
      targets = TOWERS.filter((tower) =>
        mk.affectedCategories.includes(tower.category),
      );
    } else if (mk.scope === 'paragon') {
      targets = TOWERS.filter((tower) => Boolean(tower.paragonName));
    } else {
      continue;
    }

    for (const target of targets) {
      const key = pairKey(mk.id, target.id);
      if (existingPairs.has(key)) {
        continue;
      }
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
  cachedClassWideMkEdges = synthesized;
  return cachedClassWideMkEdges;
}

function matchesSearchQuery(node: AnyNode, normalizedQuery: string): boolean {
  if (node.name.toLowerCase().includes(normalizedQuery)) return true;
  if (node.id.toLowerCase().includes(normalizedQuery)) return true;

  if (node.nodeType === 'tower') {
    if (node.category.toLowerCase().includes(normalizedQuery)) return true;
    if (node.summary.toLowerCase().includes(normalizedQuery)) return true;
    if (node.paragonName?.toLowerCase().includes(normalizedQuery)) return true;
    if (node.roles.some((r) => r.toLowerCase().includes(normalizedQuery))) return true;
    return false;
  }

  if (node.nodeType === 'hero') {
    if (node.summary.toLowerCase().includes(normalizedQuery)) return true;
    if (node.roles.some((r) => r.toLowerCase().includes(normalizedQuery))) return true;
    return false;
  }

  if (node.tree.toLowerCase().includes(normalizedQuery)) return true;
  if (node.description.toLowerCase().includes(normalizedQuery)) return true;
  if (node.tags.some((t) => t.toLowerCase().includes(normalizedQuery))) return true;
  return false;
}

function isParagonRelevantEdge(edge: SynergyEdge): boolean {
  if (edge.kind === 'paragon' || edge.tags.includes('paragon')) {
    return true;
  }
  const source = NODE_BY_ID.get(edge.sourceId);
  const target = NODE_BY_ID.get(edge.targetId);
  if (source?.nodeType === 'mk' && source.scope === 'paragon') return true;
  if (target?.nodeType === 'mk' && target.scope === 'paragon') return true;
  return false;
}

export function filterGraph(state: GraphFilterState): FilteredGraphResult {
  const allowedTypes = new Set<NodeType>(
    state.chimpsMode
      ? state.nodeTypes.filter((t) => t !== 'mk')
      : state.nodeTypes,
  );
  const allowedCategories = new Set<TowerCategory>(state.towerCategories);
  const allowedTrees = new Set<MkTree>(state.mkTrees);
  const allowedKinds = new Set<SynergyKind>(state.synergyKinds);
  const allowedStrengths = new Set<SynergyStrength>(state.strengths);

  // 1. Filter base nodes by type, category/tree, and CHIMPS mode
  const baseNodes = ALL_NODES.filter((node) => {
    if (!allowedTypes.has(node.nodeType)) return false;
    if (state.chimpsMode && node.nodeType === 'mk') return false;
    if (node.nodeType === 'tower' && !allowedCategories.has(node.category)) {
      return false;
    }
    if (node.nodeType === 'mk' && !allowedTrees.has(node.tree)) {
      return false;
    }
    return true;
  });
  const baseNodeIds = new Set(baseNodes.map((n) => n.id));

  // 2. Build candidate edge pool
  const edgePool: SynergyEdge[] =
    state.includeClassWideMkEdges && !state.chimpsMode
      ? [...SYNERGIES, ...synthesizeClassWideMkEdges(false)]
      : [...SYNERGIES];

  const baseEdges = edgePool.filter((edge) => {
    if (state.chimpsMode && !isEdgeAllowedInChimps(edge)) return false;
    if (!allowedKinds.has(edge.kind)) return false;
    if (!allowedStrengths.has(edge.strength)) return false;
    if (!baseNodeIds.has(edge.sourceId) || !baseNodeIds.has(edge.targetId)) {
      return false;
    }
    return true;
  });

  // 3. Apply preset structural rules
  let nodes: AnyNode[] = baseNodes;
  let edges: SynergyEdge[] = baseEdges;

  switch (state.preset) {
    case 'heroes-mk': {
      edges = baseEdges.filter((edge) => {
        const src = NODE_BY_ID.get(edge.sourceId);
        const tgt = NODE_BY_ID.get(edge.targetId);
        if (!src || !tgt) return false;
        return (
          (src.nodeType === 'hero' && tgt.nodeType === 'mk') ||
          (src.nodeType === 'mk' && tgt.nodeType === 'hero')
        );
      });
      const connectedMkIds = new Set<string>();
      for (const edge of edges) {
        if (edge.sourceId.startsWith('mk:')) connectedMkIds.add(edge.sourceId);
        if (edge.targetId.startsWith('mk:')) connectedMkIds.add(edge.targetId);
      }
      nodes = baseNodes.filter((node) => {
        if (node.nodeType === 'hero') return true;
        if (node.nodeType === 'mk') {
          return node.tree === 'Heroes' || connectedMkIds.has(node.id);
        }
        return false;
      });
      break;
    }

    case 'heroes-towers': {
      edges = baseEdges.filter((edge) => {
        const src = NODE_BY_ID.get(edge.sourceId);
        const tgt = NODE_BY_ID.get(edge.targetId);
        if (!src || !tgt) return false;
        return (
          (src.nodeType === 'hero' && tgt.nodeType === 'tower') ||
          (src.nodeType === 'tower' && tgt.nodeType === 'hero')
        );
      });
      nodes = baseNodes.filter(
        (node) => node.nodeType === 'hero' || node.nodeType === 'tower',
      );
      break;
    }

    case 'towers-mk': {
      edges = baseEdges.filter((edge) => {
        const src = NODE_BY_ID.get(edge.sourceId);
        const tgt = NODE_BY_ID.get(edge.targetId);
        if (!src || !tgt) return false;
        return (
          (src.nodeType === 'tower' && tgt.nodeType === 'mk') ||
          (src.nodeType === 'mk' && tgt.nodeType === 'tower')
        );
      });
      const connectedMkIds = new Set<string>();
      for (const edge of edges) {
        if (edge.sourceId.startsWith('mk:')) connectedMkIds.add(edge.sourceId);
        if (edge.targetId.startsWith('mk:')) connectedMkIds.add(edge.targetId);
      }
      nodes = baseNodes.filter((node) => {
        if (node.nodeType === 'tower') return true;
        if (node.nodeType === 'mk') return connectedMkIds.has(node.id);
        return false;
      });
      break;
    }

    case 'tower-combos': {
      edges = baseEdges.filter((edge) => {
        const src = NODE_BY_ID.get(edge.sourceId);
        const tgt = NODE_BY_ID.get(edge.targetId);
        return src?.nodeType === 'tower' && tgt?.nodeType === 'tower';
      });
      nodes = baseNodes.filter((node) => node.nodeType === 'tower');
      break;
    }

    case 'paragons': {
      edges = baseEdges.filter(isParagonRelevantEdge);
      const paragonEndpointIds = new Set<string>();
      for (const edge of edges) {
        paragonEndpointIds.add(edge.sourceId);
        paragonEndpointIds.add(edge.targetId);
      }
      nodes = baseNodes.filter((node) => {
        if (paragonEndpointIds.has(node.id)) return true;
        if (node.nodeType === 'tower' && Boolean(node.paragonName)) return true;
        if (
          node.nodeType === 'mk' &&
          (node.scope === 'paragon' ||
            node.tags.includes('paragon') ||
            node.id === 'mk:master-double-cross')
        ) {
          return true;
        }
        return false;
      });
      break;
    }

    case 'all':
      break;
  }

  // Ensure edge endpoints are strictly within current nodes
  let visibleNodeIds = new Set(nodes.map((n) => n.id));
  edges = edges.filter(
    (edge) =>
      visibleNodeIds.has(edge.sourceId) && visibleNodeIds.has(edge.targetId),
  );

  // 4. Focus node BFS isolation (1-hop or 2-hop)
  if (state.focusNodeId) {
    const focusNode = NODE_BY_ID.get(state.focusNodeId);
    if (!focusNode || (state.chimpsMode && focusNode.nodeType === 'mk')) {
      return {
        nodes: [],
        edges: [],
        totalNodes: ALL_NODES.length,
        totalEdges: SYNERGIES.length,
      };
    }

    const adjacency = new Map<string, Set<string>>();
    for (const edge of edges) {
      if (!adjacency.has(edge.sourceId)) adjacency.set(edge.sourceId, new Set());
      if (!adjacency.has(edge.targetId)) adjacency.set(edge.targetId, new Set());
      adjacency.get(edge.sourceId)!.add(edge.targetId);
      adjacency.get(edge.targetId)!.add(edge.sourceId);
    }

    const visited = new Set<string>([focusNode.id]);
    let frontier = new Set<string>([focusNode.id]);

    for (let hop = 0; hop < state.hopDepth; hop += 1) {
      const nextFrontier = new Set<string>();
      for (const currentId of frontier) {
        const neighbors = adjacency.get(currentId);
        if (!neighbors) continue;
        for (const neighborId of neighbors) {
          if (!visited.has(neighborId)) {
            visited.add(neighborId);
            nextFrontier.add(neighborId);
          }
        }
      }
      frontier = nextFrontier;
      if (frontier.size === 0) break;
    }

    const nodeMap = new Map(nodes.map((n) => [n.id, n]));
    if (!nodeMap.has(focusNode.id)) {
      nodeMap.set(focusNode.id, focusNode);
    }

    nodes = Array.from(visited)
      .map((id) => nodeMap.get(id))
      .filter((n): n is AnyNode => Boolean(n))
      .sort((a, b) => a.id.localeCompare(b.id));

    visibleNodeIds = new Set(nodes.map((n) => n.id));
    edges = edges.filter(
      (edge) =>
        visibleNodeIds.has(edge.sourceId) && visibleNodeIds.has(edge.targetId),
    );
  }

  // 5. Search query filtering
  const normalizedQuery = state.searchQuery.trim().toLowerCase();
  if (normalizedQuery.length > 0) {
    nodes = nodes.filter((node) => matchesSearchQuery(node, normalizedQuery));
    visibleNodeIds = new Set(nodes.map((n) => n.id));
    edges = edges.filter(
      (edge) =>
        visibleNodeIds.has(edge.sourceId) && visibleNodeIds.has(edge.targetId),
    );
  }

  return {
    nodes,
    edges,
    totalNodes: ALL_NODES.length,
    totalEdges: SYNERGIES.length,
  };
}

function emptyCoverage(): CoverageMap {
  return Object.fromEntries(
    COVERAGE_KEYS.map((key) => [key, false]),
  ) as CoverageMap;
}

/**
 * Computes combined squad coverage by OR-ing innate Hero + Tower coverage,
 * plus verified MK-granted coverage bonuses from active applicable MKs
 * (only when CHIMPS mode is disabled):
 * - camo: MKs tagged 'camo' (e.g. Bionic Augmentation for Boomerang Monkey)
 * - purple: MKs tagged 'purple-popping' (e.g. Strike Down the False for Super Monkey)
 * - ddt: MKs tagged 'ddt' (e.g. Paint Stripper for Mortar Monkey)
 * - economy: MKs tagged 'economy', 'income', or 'starting-cash'
 * - cooldown: MKs tagged 'cooldown'
 * - buff: MKs tagged 'buff'
 */
function computeSquadCoverage(
  hero: HeroNode | null,
  towers: TowerNode[],
  applicableActiveMks: MonkeyKnowledgeNode[],
  chimpsMode: boolean,
): CoverageMap {
  const coverage = emptyCoverage();

  const entities: Array<HeroNode | TowerNode> = [
    ...(hero ? [hero] : []),
    ...towers,
  ];

  for (const entity of entities) {
    for (const key of COVERAGE_KEYS) {
      if (entity.coverage[key]) {
        coverage[key] = true;
      }
    }
  }

  if (!chimpsMode) {
    for (const mk of applicableActiveMks) {
      const tags = new Set(mk.tags);
      if (tags.has('camo')) coverage.camo = true;
      if (tags.has('purple-popping')) coverage.purple = true;
      if (tags.has('ddt')) coverage.ddt = true;
      if (tags.has('economy') || tags.has('income') || tags.has('starting-cash')) {
        coverage.economy = true;
      }
      if (tags.has('cooldown')) coverage.cooldown = true;
      if (tags.has('buff')) coverage.buff = true;
    }
  }

  return coverage;
}

function scoreDirectEdges(edges: SynergyEdge[]): number {
  let score = 0;
  for (const edge of edges) {
    score += STRENGTH_WEIGHT[edge.strength];
  }
  return score;
}

function getDirectEdgesConnectingCandidate(
  candidateId: string,
  partnerIds: Set<string>,
  chimpsMode: boolean,
): SynergyEdge[] {
  return SYNERGIES.filter((edge) => {
    if (chimpsMode && !isEdgeAllowedInChimps(edge)) return false;
    if (edge.sourceId === candidateId && partnerIds.has(edge.targetId)) {
      return true;
    }
    if (edge.targetId === candidateId && partnerIds.has(edge.sourceId)) {
      return true;
    }
    return false;
  }).sort(compareEdgesByStrengthThenTitle);
}

export function analyzeSquad(input: SquadInput): SquadAnalysis {
  const chimpsMode = Boolean(input.chimpsMode);

  const rawHero = input.heroId ? getNodeById(input.heroId) : undefined;
  const hero: HeroNode | null =
    rawHero && rawHero.nodeType === 'hero' ? rawHero : null;

  const seenTowerIds = new Set<string>();
  const towers: TowerNode[] = [];
  for (const id of input.towerIds) {
    if (towers.length >= MAX_SQUAD_TOWERS) break;
    if (seenTowerIds.has(id)) continue;
    const node = getNodeById(id);
    if (node && node.nodeType === 'tower') {
      seenTowerIds.add(id);
      towers.push(node);
    }
  }

  const seenMkIds = new Set<string>();
  const enabledMks: MonkeyKnowledgeNode[] = [];
  if (!chimpsMode) {
    for (const id of input.enabledMkIds) {
      if (seenMkIds.has(id)) continue;
      const node = getNodeById(id);
      if (node && node.nodeType === 'mk') {
        seenMkIds.add(id);
        enabledMks.push(node);
      }
    }
  }

  const squadEntities: Array<HeroNode | TowerNode> = [
    ...(hero ? [hero] : []),
    ...towers,
  ];
  const squadEntityIds = new Set<string>(squadEntities.map((n) => n.id));
  const squadAllIds = new Set<string>([
    ...squadEntityIds,
    ...enabledMks.map((m) => m.id),
  ]);

  const activeEdges = SYNERGIES.filter((edge) => {
    if (chimpsMode && !isEdgeAllowedInChimps(edge)) return false;
    return squadAllIds.has(edge.sourceId) && squadAllIds.has(edge.targetId);
  }).sort(compareEdgesByStrengthThenTitle);

  const directEdgeMkIds = new Set<string>();
  for (const edge of activeEdges) {
    if (edge.sourceId.startsWith('mk:')) directEdgeMkIds.add(edge.sourceId);
    if (edge.targetId.startsWith('mk:')) directEdgeMkIds.add(edge.targetId);
  }

  const applicableActiveMks = chimpsMode
    ? []
    : enabledMks.filter(
        (mk) =>
          mk.scope === 'universal' ||
          squadEntities.some((entity) => isMkApplicableToNode(mk, entity)),
      );

  const nonDirectApplicableMkCount = applicableActiveMks.filter(
    (mk) => !directEdgeMkIds.has(mk.id),
  ).length;

  const synergyScore =
    scoreDirectEdges(activeEdges) +
    nonDirectApplicableMkCount * NON_DIRECT_MK_SCORE;

  const mkPointsUsed = enabledMks.reduce((sum, mk) => sum + mk.mkPointsCost, 0);

  const coverage = computeSquadCoverage(
    hero,
    towers,
    applicableActiveMks,
    chimpsMode,
  );

  // Recommend top 5 Heroes (evaluated against selected towers + enabled MKs)
  const heroPartnerIds = new Set<string>([
    ...towers.map((t) => t.id),
    ...enabledMks.map((m) => m.id),
  ]);
  const recommendedHeroes: SquadRecommendation<HeroNode>[] = HEROES.filter(
    (candidate) => candidate.id !== hero?.id,
  )
    .map((candidate) => {
      const connectingEdges = getDirectEdgesConnectingCandidate(
        candidate.id,
        heroPartnerIds,
        chimpsMode,
      );
      const connectedMkIds = new Set<string>();
      for (const edge of connectingEdges) {
        if (edge.sourceId.startsWith('mk:')) connectedMkIds.add(edge.sourceId);
        if (edge.targetId.startsWith('mk:')) connectedMkIds.add(edge.targetId);
      }
      const nonDirectEnabledMkBonus = chimpsMode
        ? 0
        : enabledMks.filter(
            (mk) =>
              !connectedMkIds.has(mk.id) &&
              mk.scope !== 'universal' &&
              isMkApplicableToNode(mk, candidate),
          ).length * NON_DIRECT_MK_SCORE;

      return {
        node: candidate,
        newSynergyCount: connectingEdges.length,
        scoreDelta: scoreDirectEdges(connectingEdges) + nonDirectEnabledMkBonus,
        sampleTitles: connectingEdges.slice(0, 3).map((e) => e.title),
      };
    })
    .sort(
      (a, b) =>
        b.scoreDelta - a.scoreDelta ||
        b.newSynergyCount - a.newSynergyCount ||
        a.node.name.localeCompare(b.node.name),
    )
    .slice(0, 5);

  // Recommend top 8 Towers (evaluated against current hero + towers + enabled MKs)
  const recommendedTowers: SquadRecommendation<TowerNode>[] = TOWERS.filter(
    (candidate) => !seenTowerIds.has(candidate.id),
  )
    .map((candidate) => {
      const connectingEdges = getDirectEdgesConnectingCandidate(
        candidate.id,
        squadAllIds,
        chimpsMode,
      );
      const connectedMkIds = new Set<string>();
      for (const edge of connectingEdges) {
        if (edge.sourceId.startsWith('mk:')) connectedMkIds.add(edge.sourceId);
        if (edge.targetId.startsWith('mk:')) connectedMkIds.add(edge.targetId);
      }
      const nonDirectEnabledMkBonus = chimpsMode
        ? 0
        : enabledMks.filter(
            (mk) =>
              !connectedMkIds.has(mk.id) &&
              mk.scope !== 'universal' &&
              isMkApplicableToNode(mk, candidate),
          ).length * NON_DIRECT_MK_SCORE;

      return {
        node: candidate,
        newSynergyCount: connectingEdges.length,
        scoreDelta: scoreDirectEdges(connectingEdges) + nonDirectEnabledMkBonus,
        sampleTitles: connectingEdges.slice(0, 3).map((e) => e.title),
      };
    })
    .sort(
      (a, b) =>
        b.scoreDelta - a.scoreDelta ||
        b.newSynergyCount - a.newSynergyCount ||
        a.node.name.localeCompare(b.node.name),
    )
    .slice(0, 8);

  // Recommend top 12 MKs (empty when CHIMPS mode is enabled)
  const recommendedMks: SquadRecommendation<MonkeyKnowledgeNode>[] = chimpsMode
    ? []
    : MONKEY_KNOWLEDGE.filter((candidate) => !seenMkIds.has(candidate.id))
        .map((candidate) => {
          const connectingEdges = getDirectEdgesConnectingCandidate(
            candidate.id,
            squadAllIds,
            false,
          );
          const hasDirectEdge = connectingEdges.length > 0;
          const isApplicable =
            candidate.scope === 'universal' ||
            squadEntities.some((entity) =>
              isMkApplicableToNode(candidate, entity),
            );
          const classBonus = !hasDirectEdge && isApplicable ? NON_DIRECT_MK_SCORE : 0;

          return {
            node: candidate,
            newSynergyCount: connectingEdges.length,
            scoreDelta: scoreDirectEdges(connectingEdges) + classBonus,
            sampleTitles:
              connectingEdges.length > 0
                ? connectingEdges.slice(0, 3).map((e) => e.title)
                : isApplicable
                  ? [candidate.description]
                  : [],
          };
        })
        .sort(
          (a, b) =>
            b.scoreDelta - a.scoreDelta ||
            b.newSynergyCount - a.newSynergyCount ||
            a.node.name.localeCompare(b.node.name),
        )
        .slice(0, 12);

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

export function getAutoRecommendedMkIds(
  heroId: string | null,
  towerIds: string[],
  limit = 15,
): string[] {
  const squadEntities: Array<HeroNode | TowerNode> = [];
  if (heroId) {
    const heroNode = getNodeById(heroId);
    if (heroNode && heroNode.nodeType === 'hero') {
      squadEntities.push(heroNode);
    }
  }
  const seenTowers = new Set<string>();
  for (const id of towerIds) {
    if (seenTowers.size >= MAX_SQUAD_TOWERS) break;
    if (seenTowers.has(id)) continue;
    const node = getNodeById(id);
    if (node && node.nodeType === 'tower') {
      seenTowers.add(id);
      squadEntities.push(node);
    }
  }

  const squadIds = new Set(squadEntities.map((n) => n.id));
  const hasHero = squadEntities.some((n) => n.nodeType === 'hero');
  const squadTowers = squadEntities.filter(
    (n): n is TowerNode => n.nodeType === 'tower',
  );
  const hasParagonTower = squadTowers.some((t) => Boolean(t.paragonName));

  const ranked = MONKEY_KNOWLEDGE.map((mk) => {
    const directEdges = getDirectEdgesConnectingCandidate(
      mk.id,
      squadIds,
      false,
    );
    let score = scoreDirectEdges(directEdges);

    if (mk.scope === 'paragon' && hasParagonTower) {
      score += 7;
    } else if (mk.scope === 'all-heroes' && hasHero) {
      score += 6;
    } else if (mk.scope === 'tower-category') {
      const matchingCount = squadTowers.filter((t) =>
        mk.affectedCategories.includes(t.category),
      ).length;
      score += matchingCount * 5;
    } else if (mk.scope === 'universal') {
      score += 4;
    }

    return { mk, score };
  })
    .filter((entry) => entry.score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.mk.mkPointsCost - b.mk.mkPointsCost ||
        a.mk.id.localeCompare(b.mk.id),
    );

  return ranked.slice(0, Math.max(0, limit)).map((entry) => entry.mk.id);
}

export function findShortestSynergyPath(
  fromId: string,
  toId: string,
  opts?: { chimpsMode?: boolean },
): SynergyPathResult | null {
  const chimpsMode = Boolean(opts?.chimpsMode);
  const fromNode = NODE_BY_ID.get(fromId);
  const toNode = NODE_BY_ID.get(toId);
  if (!fromNode || !toNode) {
    return null;
  }
  if (chimpsMode && (fromNode.nodeType === 'mk' || toNode.nodeType === 'mk')) {
    return null;
  }
  if (fromId === toId) {
    return { nodeIds: [fromId], edges: [] };
  }

  const adjacency = new Map<string, Array<{ neighborId: string; edge: SynergyEdge }>>();
  for (const edge of SYNERGIES) {
    if (chimpsMode && !isEdgeAllowedInChimps(edge)) continue;
    if (!adjacency.has(edge.sourceId)) adjacency.set(edge.sourceId, []);
    if (!adjacency.has(edge.targetId)) adjacency.set(edge.targetId, []);
    adjacency.get(edge.sourceId)!.push({ neighborId: edge.targetId, edge });
    adjacency.get(edge.targetId)!.push({ neighborId: edge.sourceId, edge });
  }

  // Deterministic ordering: stronger edges first, then neighborId
  for (const entries of adjacency.values()) {
    entries.sort(
      (a, b) =>
        STRENGTH_RANK[a.edge.strength] - STRENGTH_RANK[b.edge.strength] ||
        a.neighborId.localeCompare(b.neighborId) ||
        a.edge.id.localeCompare(b.edge.id),
    );
  }

  const visited = new Set<string>([fromId]);
  const parent = new Map<string, { prevId: string; edge: SynergyEdge }>();
  const queue: string[] = [fromId];
  let head = 0;

  while (head < queue.length) {
    const currentId = queue[head];
    head += 1;
    const neighbors = adjacency.get(currentId);
    if (!neighbors) continue;

    for (const { neighborId, edge } of neighbors) {
      if (visited.has(neighborId)) continue;
      visited.add(neighborId);
      parent.set(neighborId, { prevId: currentId, edge });
      if (neighborId === toId) {
        const nodeIds: string[] = [toId];
        const edges: SynergyEdge[] = [];
        let cursor = toId;
        while (cursor !== fromId) {
          const step = parent.get(cursor)!;
          edges.push(step.edge);
          nodeIds.push(step.prevId);
          cursor = step.prevId;
        }
        nodeIds.reverse();
        edges.reverse();
        return { nodeIds, edges };
      }
      queue.push(neighborId);
    }
  }

  return null;
}
