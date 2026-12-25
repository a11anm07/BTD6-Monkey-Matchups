import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Grid3X3,
  ListFilter,
  Search,
  ShieldAlert,
} from 'lucide-react';
import {
  HEROES,
  MONKEY_KNOWLEDGE,
  SYNERGIES,
  TOWERS,
  getNodeById,
} from '../data';
import type {
  AnyNode,
  SynergyEdge,
  SynergyStrength,
} from '../data/types';
import {
  synthesizeClassWideMkEdges,
  type GraphFilterState,
} from '../engine/synergyEngine';
import {
  EntityBadge,
  EntityGlyph,
  KindBadge,
  StrengthBadge,
} from './EntityBadge';
import { SYNERGY_STRENGTH_META } from './theme';

interface SynergyMatrixProps {
  filterState: GraphFilterState;
  selectedEdgeId: string | null;
  onSelectEdge: (edgeId: string) => void;
  onSelectNode: (nodeId: string) => void;
}

type MatrixSubTab = 'cross-matrix' | 'directory';
type AxisPreset =
  | 'heroes-towers'
  | 'heroes-mks'
  | 'towers-towers'
  | 'towers-mks';
type SortKey = 'strength' | 'source' | 'target' | 'kind' | 'title';

const STRENGTH_ORDER: Record<SynergyStrength, number> = { S: 0, A: 1, B: 2 };

const AXIS_OPTIONS: Array<{
  id: AxisPreset;
  label: string;
  requiresMk?: boolean;
}> = [
  { id: 'heroes-towers', label: 'Heroes × Monkeys' },
  { id: 'heroes-mks', label: 'Heroes × Hero-Relevant MKs', requiresMk: true },
  { id: 'towers-towers', label: 'Monkeys × Monkeys' },
  { id: 'towers-mks', label: 'Monkeys × Top Tower MKs', requiresMk: true },
];

function pairKey(a: string, b: string): string {
  return a < b ? `${a}||${b}` : `${b}||${a}`;
}

export function SynergyMatrix({
  filterState,
  selectedEdgeId,
  onSelectEdge,
  onSelectNode,
}: SynergyMatrixProps) {
  const [subTab, setSubTab] = useState<MatrixSubTab>('cross-matrix');
  const [axisPreset, setAxisPreset] = useState<AxisPreset>('heroes-towers');
  const [activePairKey, setActivePairKey] = useState<string | null>(null);
  const [directoryQuery, setDirectoryQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('strength');
  const [sortAsc, setSortAsc] = useState(true);

  // Gracefully switch away from MK axes when CHIMPS Mode is toggled ON
  useEffect(() => {
    if (
      filterState.chimpsMode &&
      (axisPreset === 'heroes-mks' || axisPreset === 'towers-mks')
    ) {
      setAxisPreset('heroes-towers');
      setActivePairKey(null);
    }
  }, [filterState.chimpsMode, axisPreset]);

  // Base filtered edges honoring sidebar kinds, strengths, CHIMPS, and class-wide MK option
  const filteredEdges = useMemo(() => {
    const allowedKinds = new Set(filterState.synergyKinds);
    const allowedStrengths = new Set(filterState.strengths);
    const allowedCategories = new Set(filterState.towerCategories);
    const allowedTrees = new Set(filterState.mkTrees);
    const allowedTypes = new Set(
      filterState.chimpsMode
        ? filterState.nodeTypes.filter((t) => t !== 'mk')
        : filterState.nodeTypes,
    );

    const pool =
      filterState.includeClassWideMkEdges && !filterState.chimpsMode
        ? [...SYNERGIES, ...synthesizeClassWideMkEdges(false)]
        : [...SYNERGIES];

    const isNodeAllowed = (node: AnyNode | undefined) => {
      if (!node) return false;
      if (filterState.chimpsMode && node.nodeType === 'mk') return false;
      if (!allowedTypes.has(node.nodeType)) return false;
      if (node.nodeType === 'tower' && !allowedCategories.has(node.category)) {
        return false;
      }
      if (node.nodeType === 'mk' && !allowedTrees.has(node.tree)) {
        return false;
      }
      return true;
    };

    return pool.filter((edge) => {
      if (filterState.chimpsMode && (!edge.chimpsLegal || edge.sourceId.startsWith('mk:') || edge.targetId.startsWith('mk:'))) {
        return false;
      }
      if (!allowedKinds.has(edge.kind)) return false;
      if (!allowedStrengths.has(edge.strength)) return false;
      const src = getNodeById(edge.sourceId);
      const tgt = getNodeById(edge.targetId);
      return isNodeAllowed(src) && isNodeAllowed(tgt);
    });
  }, [filterState]);

  // Edges specifically for Cross-Matrix (filtering by kind/strength/CHIMPS, independent of preset nodeType restriction)
  const matrixEdgePool = useMemo(() => {
    const allowedKinds = new Set(filterState.synergyKinds);
    const allowedStrengths = new Set(filterState.strengths);
    const pool =
      filterState.includeClassWideMkEdges && !filterState.chimpsMode
        ? [...SYNERGIES, ...synthesizeClassWideMkEdges(false)]
        : [...SYNERGIES];

    return pool.filter((edge) => {
      if (
        filterState.chimpsMode &&
        (!edge.chimpsLegal ||
          edge.sourceId.startsWith('mk:') ||
          edge.targetId.startsWith('mk:'))
      ) {
        return false;
      }
      if (!allowedKinds.has(edge.kind)) return false;
      if (!allowedStrengths.has(edge.strength)) return false;
      return true;
    });
  }, [filterState.chimpsMode, filterState.includeClassWideMkEdges, filterState.strengths, filterState.synergyKinds]);

  const { rowNodes, colNodes, cellMap } = useMemo(() => {
    const allowedCategories = new Set(filterState.towerCategories);
    const allowedTrees = new Set(filterState.mkTrees);

    const visibleHeroes = [...HEROES].sort((a, b) =>
      a.name.localeCompare(b.name),
    );
    const visibleTowers = TOWERS.filter((t) =>
      allowedCategories.has(t.category),
    ).sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));

    let rows: AnyNode[] = [];
    let cols: AnyNode[] = [];

    if (axisPreset === 'heroes-towers') {
      rows = visibleHeroes;
      cols = visibleTowers;
    } else if (axisPreset === 'towers-towers') {
      rows = visibleTowers;
      cols = visibleTowers;
    } else if (axisPreset === 'heroes-mks') {
      rows = visibleHeroes;
      const heroConnectedMkIds = new Set<string>();
      for (const edge of matrixEdgePool) {
        if (edge.sourceId.startsWith('hero:') && edge.targetId.startsWith('mk:')) {
          heroConnectedMkIds.add(edge.targetId);
        } else if (
          edge.targetId.startsWith('hero:') &&
          edge.sourceId.startsWith('mk:')
        ) {
          heroConnectedMkIds.add(edge.sourceId);
        }
      }
      cols = MONKEY_KNOWLEDGE.filter(
        (mk) =>
          allowedTrees.has(mk.tree) &&
          (mk.tree === 'Heroes' || heroConnectedMkIds.has(mk.id)),
      ).sort((a, b) => a.name.localeCompare(b.name));
    } else {
      // towers-mks: Top Tower MKs ranked by direct synergy count
      rows = visibleTowers;
      const mkEdgeCount = new Map<string, number>();
      for (const edge of matrixEdgePool) {
        if (edge.sourceId.startsWith('mk:') && edge.targetId.startsWith('tower:')) {
          mkEdgeCount.set(edge.sourceId, (mkEdgeCount.get(edge.sourceId) ?? 0) + 1);
        } else if (
          edge.targetId.startsWith('mk:') &&
          edge.sourceId.startsWith('tower:')
        ) {
          mkEdgeCount.set(edge.targetId, (mkEdgeCount.get(edge.targetId) ?? 0) + 1);
        }
      }
      cols = MONKEY_KNOWLEDGE.filter(
        (mk) => allowedTrees.has(mk.tree) && (mkEdgeCount.get(mk.id) ?? 0) > 0,
      )
        .sort(
          (a, b) =>
            (mkEdgeCount.get(b.id) ?? 0) - (mkEdgeCount.get(a.id) ?? 0) ||
            a.name.localeCompare(b.name),
        )
        .slice(0, 36);
    }

    const rowSet = new Set(rows.map((r) => r.id));
    const colSet = new Set(cols.map((c) => c.id));
    const cells = new Map<string, SynergyEdge[]>();

    for (const edge of matrixEdgePool) {
      const forward = rowSet.has(edge.sourceId) && colSet.has(edge.targetId);
      const reverse = rowSet.has(edge.targetId) && colSet.has(edge.sourceId);
      if (!forward && !reverse) continue;
      const key = pairKey(edge.sourceId, edge.targetId);
      const list = cells.get(key) ?? [];
      list.push(edge);
      cells.set(key, list);
    }

    for (const list of cells.values()) {
      list.sort(
        (a, b) =>
          STRENGTH_ORDER[a.strength] - STRENGTH_ORDER[b.strength] ||
          a.title.localeCompare(b.title),
      );
    }

    return { rowNodes: rows, colNodes: cols, cellMap: cells };
  }, [axisPreset, filterState.mkTrees, filterState.towerCategories, matrixEdgePool]);

  const activePairEdges = activePairKey ? cellMap.get(activePairKey) ?? [] : [];

  // Directory table rows
  const directoryEdges = useMemo(() => {
    const q = directoryQuery.trim().toLowerCase();
    const list = filteredEdges.filter((edge) => {
      if (!q) return true;
      const src = getNodeById(edge.sourceId);
      const tgt = getNodeById(edge.targetId);
      return (
        edge.title.toLowerCase().includes(q) ||
        edge.mechanism.toLowerCase().includes(q) ||
        edge.kind.toLowerCase().includes(q) ||
        (src?.name.toLowerCase().includes(q) ?? false) ||
        (tgt?.name.toLowerCase().includes(q) ?? false)
      );
    });

    const dir = sortAsc ? 1 : -1;
    return [...list].sort((a, b) => {
      switch (sortKey) {
        case 'strength': {
          const diff = STRENGTH_ORDER[a.strength] - STRENGTH_ORDER[b.strength];
          return diff !== 0 ? diff * dir : a.title.localeCompare(b.title);
        }
        case 'source': {
          const an = getNodeById(a.sourceId)?.name ?? a.sourceId;
          const bn = getNodeById(b.sourceId)?.name ?? b.sourceId;
          return an.localeCompare(bn) * dir;
        }
        case 'target': {
          const an = getNodeById(a.targetId)?.name ?? a.targetId;
          const bn = getNodeById(b.targetId)?.name ?? b.targetId;
          return an.localeCompare(bn) * dir;
        }
        case 'kind':
          return a.kind.localeCompare(b.kind) * dir;
        case 'title':
          return a.title.localeCompare(b.title) * dir;
      }
    });
  }, [directoryQuery, filteredEdges, sortAsc, sortKey]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return <ArrowUpDown className="w-3 h-3 opacity-40" />;
    return sortAsc ? (
      <ArrowUp className="w-3 h-3 text-cyan-300" />
    ) : (
      <ArrowDown className="w-3 h-3 text-cyan-300" />
    );
  };

  return (
    <div className="flex-1 h-full flex flex-col overflow-hidden bg-[#0B1120]">
      {/* Sub-header Toolbar */}
      <div className="shrink-0 border-b border-[#334155] bg-[#111827] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        {/* Sub-tab Switcher */}
        <div className="inline-flex items-center rounded-lg border border-[#334155] bg-[#0B1120] p-0.5">
          <button
            type="button"
            onClick={() => setSubTab('cross-matrix')}
            aria-pressed={subTab === 'cross-matrix'}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              subTab === 'cross-matrix'
                ? 'bg-[#1E293B] text-white ring-1 ring-slate-600/80'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Grid3X3 className="w-3.5 h-3.5" />
            <span>Cross-Matrix</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('directory')}
            aria-pressed={subTab === 'directory'}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              subTab === 'directory'
                ? 'bg-[#1E293B] text-white ring-1 ring-slate-600/80'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <ListFilter className="w-3.5 h-3.5" />
            <span>Synergy Directory</span>
            <span className="rounded bg-[#0B1120] px-1.5 py-0.5 text-[10px] text-slate-300 tabular-nums">
              {filteredEdges.length}
            </span>
          </button>
        </div>

        {/* Context Controls */}
        {subTab === 'cross-matrix' ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {AXIS_OPTIONS.map((opt) => {
              const disabled = Boolean(opt.requiresMk && filterState.chimpsMode);
              const active = axisPreset === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    setAxisPreset(opt.id);
                    setActivePairKey(null);
                  }}
                  aria-pressed={active}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                    disabled
                      ? 'border-[#334155] bg-[#1E293B]/30 text-slate-600 cursor-not-allowed'
                      : active
                        ? 'border-cyan-400/75 bg-cyan-500/15 text-cyan-100 cursor-pointer'
                        : 'border-[#334155] bg-[#1E293B] text-slate-300 hover:text-white cursor-pointer'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
            {filterState.chimpsMode && (
              <span className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[11px] text-amber-200">
                <ShieldAlert className="w-3 h-3" />
                MK axes hidden in CHIMPS
              </span>
            )}
          </div>
        ) : (
          <div className="relative w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={directoryQuery}
              onChange={(e) => setDirectoryQuery(e.target.value)}
              placeholder="Filter synergy title, entity, or mechanism..."
              aria-label="Filter synergy directory"
              className="w-full rounded-md border border-[#334155] bg-[#1E293B] pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-400 focus:border-cyan-400/70 focus:outline-none"
            />
          </div>
        )}
      </div>

      {/* Main Content Area */}
      {subTab === 'cross-matrix' ? (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          {/* Multi-edge pair selector strip when a populated cell is clicked */}
          {activePairEdges.length > 0 && (
            <div className="shrink-0 border-b border-[#334155] bg-[#1E293B]/90 px-4 py-2 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                Pair Synergies ({activePairEdges.length}):
              </span>
              {activePairEdges.map((edge) => (
                <button
                  key={edge.id}
                  type="button"
                  onClick={() => onSelectEdge(edge.id)}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs transition-colors cursor-pointer ${
                    edge.id === selectedEdgeId
                      ? 'border-cyan-400 bg-cyan-500/20 text-white'
                      : 'border-[#334155] bg-[#111827] text-slate-200 hover:border-slate-500'
                  }`}
                >
                  <StrengthBadge strength={edge.strength} size="xs" />
                  <KindBadge kind={edge.kind} size="xs" />
                  <span className="font-medium">{edge.title}</span>
                </button>
              ))}
            </div>
          )}

          {/* Scrollable Sticky Matrix Table */}
          <div className="flex-1 overflow-auto p-3">
            {rowNodes.length === 0 || colNodes.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                No rows or columns match the active sidebar filters.
              </div>
            ) : (
              <table className="border-separate border-spacing-0 text-xs">
                <thead>
                  <tr>
                    <th className="sticky top-0 left-0 z-30 bg-[#111827] border-b border-r border-[#334155] px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400 min-w-[168px]">
                      Entity Pair
                    </th>
                    {colNodes.map((col) => (
                      <th
                        key={col.id}
                        className="sticky top-0 z-20 bg-[#111827] border-b border-r border-[#334155]/70 px-1.5 py-2 align-bottom min-w-[58px] max-w-[78px]"
                      >
                        <button
                          type="button"
                          onClick={() => onSelectNode(col.id)}
                          title={col.name}
                          className="flex flex-col items-center gap-1 w-full text-slate-200 hover:text-cyan-300 transition-colors cursor-pointer"
                        >
                          <EntityGlyph node={col} size={14} />
                          <span className="text-[10px] font-medium leading-tight text-center line-clamp-2">
                            {col.name}
                          </span>
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rowNodes.map((row) => (
                    <tr key={row.id} className="group">
                      <th className="sticky left-0 z-10 bg-[#111827] group-hover:bg-[#1E293B] border-b border-r border-[#334155] px-2.5 py-1.5 text-left font-medium transition-colors">
                        <button
                          type="button"
                          onClick={() => onSelectNode(row.id)}
                          className="flex items-center gap-2 text-slate-200 hover:text-cyan-300 transition-colors cursor-pointer w-full text-left"
                        >
                          <EntityGlyph node={row} size={14} />
                          <span className="truncate max-w-[135px]">{row.name}</span>
                        </button>
                      </th>
                      {colNodes.map((col) => {
                        const isSelf = row.id === col.id;
                        const key = pairKey(row.id, col.id);
                        const cellEdges = isSelf ? [] : cellMap.get(key) ?? [];
                        const topEdge = cellEdges[0];
                        const isSelectedCell =
                          activePairKey === key ||
                          cellEdges.some((e) => e.id === selectedEdgeId);

                        return (
                          <td
                            key={col.id}
                            className={`border-b border-r border-[#334155]/50 p-1 text-center ${
                              isSelf ? 'bg-[#0B1120]/80' : 'bg-[#0B1120]/40 group-hover:bg-[#1E293B]/40'
                            }`}
                          >
                            {isSelf ? (
                              <span className="text-slate-700 text-[10px]">—</span>
                            ) : topEdge ? (
                              <button
                                type="button"
                                data-testid={`matrix-cell-${row.id}__${col.id}`}
                                title={`${row.name} ↔ ${col.name}: ${cellEdges.map((e) => `[${e.strength}] ${e.title}`).join(' | ')}`}
                                onClick={() => {
                                  setActivePairKey(key);
                                  onSelectEdge(topEdge.id);
                                }}
                                className={`w-full min-w-[44px] h-7 rounded border text-[11px] font-bold tabular-nums transition-all cursor-pointer ${
                                  SYNERGY_STRENGTH_META[topEdge.strength].cellClass
                                } ${
                                  isSelectedCell
                                    ? 'ring-2 ring-cyan-400 ring-offset-1 ring-offset-[#0B1120]'
                                    : ''
                                }`}
                              >
                                {cellEdges.length > 1
                                  ? `${cellEdges.length}·${topEdge.strength}`
                                  : topEdge.strength}
                              </button>
                            ) : (
                              <span className="text-slate-800 text-[10px]">·</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      ) : (
        /* Synergy Directory Table */
        <div className="flex-1 overflow-auto">
          {directoryEdges.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-slate-400 p-6">
              No synergies match the current filters and search query.
            </div>
          ) : (
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 z-10 bg-[#111827] border-b border-[#334155]">
                <tr className="text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="py-2.5 pl-4 pr-2 w-20">
                    <button
                      type="button"
                      onClick={() => handleSort('strength')}
                      className="inline-flex items-center gap-1 hover:text-white cursor-pointer"
                    >
                      <span>Tier</span>
                      {renderSortIcon('strength')}
                    </button>
                  </th>
                  <th className="py-2.5 px-2 w-48">
                    <button
                      type="button"
                      onClick={() => handleSort('source')}
                      className="inline-flex items-center gap-1 hover:text-white cursor-pointer"
                    >
                      <span>Source</span>
                      {renderSortIcon('source')}
                    </button>
                  </th>
                  <th className="py-2.5 px-2 w-48">
                    <button
                      type="button"
                      onClick={() => handleSort('target')}
                      className="inline-flex items-center gap-1 hover:text-white cursor-pointer"
                    >
                      <span>Target</span>
                      {renderSortIcon('target')}
                    </button>
                  </th>
                  <th className="py-2.5 px-2 w-28">
                    <button
                      type="button"
                      onClick={() => handleSort('kind')}
                      className="inline-flex items-center gap-1 hover:text-white cursor-pointer"
                    >
                      <span>Kind</span>
                      {renderSortIcon('kind')}
                    </button>
                  </th>
                  <th className="py-2.5 px-2 w-24">CHIMPS</th>
                  <th className="py-2.5 pl-2 pr-4">
                    <button
                      type="button"
                      onClick={() => handleSort('title')}
                      className="inline-flex items-center gap-1 hover:text-white cursor-pointer"
                    >
                      <span>Synergy & Mechanism</span>
                      {renderSortIcon('title')}
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#334155]/60">
                {directoryEdges.map((edge) => {
                  const src = getNodeById(edge.sourceId);
                  const tgt = getNodeById(edge.targetId);
                  const selected = edge.id === selectedEdgeId;
                  return (
                    <tr
                      key={edge.id}
                      onClick={() => onSelectEdge(edge.id)}
                      className={`cursor-pointer transition-colors ${
                        selected
                          ? 'bg-cyan-500/15'
                          : 'hover:bg-[#1E293B]/80'
                      }`}
                    >
                      <td className="py-2.5 pl-4 pr-2 align-top">
                        <StrengthBadge strength={edge.strength} />
                      </td>
                      <td className="py-2.5 px-2 align-top">
                        {src && <EntityBadge node={src} size="xs" />}
                      </td>
                      <td className="py-2.5 px-2 align-top">
                        {tgt && <EntityBadge node={tgt} size="xs" />}
                      </td>
                      <td className="py-2.5 px-2 align-top">
                        <KindBadge kind={edge.kind} size="xs" />
                      </td>
                      <td className="py-2.5 px-2 align-top">
                        <span
                          className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                            edge.chimpsLegal
                              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                              : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                          }`}
                        >
                          {edge.chimpsLegal ? 'Legal' : 'No MK'}
                        </span>
                      </td>
                      <td className="py-2.5 pl-2 pr-4 align-top">
                        <div className="font-semibold text-slate-100">
                          {edge.title}
                        </div>
                        <div className="text-[11px] text-slate-400 line-clamp-2 mt-0.5">
                          {edge.mechanism}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
