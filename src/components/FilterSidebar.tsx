import {
  ChevronLeft,
  ChevronRight,
  Crosshair,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import {
  DATASET,
  MK_TREES,
  SYNERGY_KINDS,
  SYNERGY_STRENGTHS,
  TOWER_CATEGORIES,
  getNodeById,
} from '../data';
import type {
  MkTree,
  NodeType,
  SynergyKind,
  SynergyStrength,
  TowerCategory,
} from '../data/types';
import type { GraphFilterState, GraphPreset } from '../engine/synergyEngine';
import { EntityBadge } from './EntityBadge';
import {
  MK_TREE_META,
  PRESET_META,
  SYNERGY_KIND_META,
  SYNERGY_STRENGTH_META,
  TOWER_CATEGORY_META,
} from './theme';

interface FilterSidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  filterState: GraphFilterState;
  onApplyPreset: (preset: GraphPreset) => void;
  onUpdateFilters: (updater: (prev: GraphFilterState) => GraphFilterState) => void;
  onResetFilters: () => void;
  visibleNodeCount: number;
  visibleEdgeCount: number;
}

export function FilterSidebar({
  collapsed,
  onToggleCollapse,
  filterState,
  onApplyPreset,
  onUpdateFilters,
  onResetFilters,
  visibleNodeCount,
  visibleEdgeCount,
}: FilterSidebarProps) {
  const focusNode = filterState.focusNodeId
    ? getNodeById(filterState.focusNodeId)
    : undefined;

  const toggleHeroType = () => {
    onUpdateFilters((prev) => {
      const hasHero = prev.nodeTypes.includes('hero');
      const nextTypes: NodeType[] = hasHero
        ? prev.nodeTypes.filter((t) => t !== 'hero')
        : [...prev.nodeTypes, 'hero'];
      return { ...prev, nodeTypes: nextTypes };
    });
  };

  const toggleTowerCategory = (category: TowerCategory) => {
    onUpdateFilters((prev) => {
      const hasTowerType = prev.nodeTypes.includes('tower');
      const hasCat = prev.towerCategories.includes(category);
      if (!hasTowerType) {
        return {
          ...prev,
          nodeTypes: [...prev.nodeTypes, 'tower'],
          towerCategories: [category],
        };
      }
      const nextCats = hasCat
        ? prev.towerCategories.filter((c) => c !== category)
        : [...prev.towerCategories, category];
      return {
        ...prev,
        towerCategories: nextCats,
      };
    });
  };

  const toggleMkTree = (tree: MkTree) => {
    if (filterState.chimpsMode) return;
    onUpdateFilters((prev) => {
      const hasMkType = prev.nodeTypes.includes('mk');
      const hasTree = prev.mkTrees.includes(tree);
      if (!hasMkType) {
        return {
          ...prev,
          nodeTypes: [...prev.nodeTypes, 'mk'],
          mkTrees: [tree],
        };
      }
      const nextTrees = hasTree
        ? prev.mkTrees.filter((t) => t !== tree)
        : [...prev.mkTrees, tree];
      return {
        ...prev,
        mkTrees: nextTrees,
      };
    });
  };

  const toggleSynergyKind = (kind: SynergyKind) => {
    onUpdateFilters((prev) => {
      const has = prev.synergyKinds.includes(kind);
      return {
        ...prev,
        synergyKinds: has
          ? prev.synergyKinds.filter((k) => k !== kind)
          : [...prev.synergyKinds, kind],
      };
    });
  };

  const toggleStrength = (strength: SynergyStrength) => {
    onUpdateFilters((prev) => {
      const has = prev.strengths.includes(strength);
      return {
        ...prev,
        strengths: has
          ? prev.strengths.filter((s) => s !== strength)
          : [...prev.strengths, strength],
      };
    });
  };

  if (collapsed) {
    return (
      <aside className="w-11 shrink-0 border-r border-[#334155] bg-[#111827] flex flex-col items-center py-3 gap-3 z-20">
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label="Expand filters sidebar"
          title="Expand filters"
          className="w-8 h-8 rounded-md border border-[#334155] bg-[#1E293B] text-slate-300 hover:text-white hover:border-cyan-400/60 flex items-center justify-center transition-colors cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
        <div className="flex flex-col items-center gap-1 text-slate-500">
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span className="[writing-mode:vertical-rl] rotate-180 text-[10px] uppercase tracking-widest font-semibold mt-1">
            Filters
          </span>
        </div>
      </aside>
    );
  }

  const heroActive = filterState.nodeTypes.includes('hero');
  const towerTypeActive = filterState.nodeTypes.includes('tower');
  const mkTypeActive = !filterState.chimpsMode && filterState.nodeTypes.includes('mk');

  return (
    <aside className="w-72 shrink-0 border-r border-[#334155] bg-[#111827] flex flex-col h-full overflow-hidden z-20">
      {/* Sidebar Header */}
      <div className="px-3.5 py-2.5 border-b border-[#334155] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-3.5 h-3.5 text-cyan-400" />
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-200">
            Atlas Controls
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] text-slate-400 tabular-nums">
            {visibleNodeCount}n · {visibleEdgeCount}e
          </span>
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Collapse filters sidebar"
            title="Collapse sidebar"
            className="w-6 h-6 rounded border border-[#334155] bg-[#1E293B] text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable Filter Sections */}
      <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-4">
        {/* Ego-Focus Banner */}
        {focusNode && (
          <div className="rounded-lg border border-cyan-500/50 bg-cyan-500/10 p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-1">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                <Crosshair className="w-3.5 h-3.5" />
                <span>Ego Isolation</span>
              </div>
              <button
                type="button"
                onClick={() =>
                  onUpdateFilters((prev) => ({ ...prev, focusNodeId: null }))
                }
                aria-label="Clear focus"
                className="text-cyan-300/80 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <EntityBadge node={focusNode} size="sm" showCategory />
            <div className="flex items-center gap-1.5">
              {([1, 2] as const).map((depth) => (
                <button
                  key={depth}
                  type="button"
                  onClick={() =>
                    onUpdateFilters((prev) => ({ ...prev, hopDepth: depth }))
                  }
                  className={`flex-1 rounded border px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                    filterState.hopDepth === depth
                      ? 'border-cyan-400 bg-cyan-500/25 text-cyan-100'
                      : 'border-[#334155] bg-[#1E293B] text-slate-300 hover:text-white'
                  }`}
                >
                  {depth}-Hop
                </button>
              ))}
              <button
                type="button"
                onClick={() =>
                  onUpdateFilters((prev) => ({ ...prev, focusNodeId: null }))
                }
                className="rounded border border-[#334155] bg-[#1E293B] px-2 py-1 text-[11px] text-slate-300 hover:text-white hover:border-slate-500 cursor-pointer"
              >
                Clear Focus
              </button>
            </div>
          </div>
        )}

        {/* Preset Lenses */}
        <section>
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
            Preset Lenses
          </h2>
          <div className="grid grid-cols-2 gap-1.5">
            {PRESET_META.map((preset) => {
              const active = filterState.preset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onApplyPreset(preset.id)}
                  aria-pressed={active}
                  title={preset.description}
                  className={`rounded-md border px-2 py-1.5 text-left text-[11px] font-medium transition-all cursor-pointer ${
                    active
                      ? 'border-cyan-400/75 bg-cyan-500/15 text-cyan-100 shadow-sm'
                      : 'border-[#334155] bg-[#1E293B]/80 text-slate-300 hover:border-slate-500 hover:text-white'
                  }`}
                >
                  <div className="truncate">{preset.label}</div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Entity Types & Categories */}
        <section className="space-y-2.5">
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Entity Layers
          </h2>

          {/* Heroes Toggle */}
          <button
            type="button"
            onClick={toggleHeroType}
            aria-pressed={heroActive}
            className={`w-full flex items-center justify-between rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              heroActive
                ? 'border-rose-400/65 bg-rose-500/15 text-rose-100'
                : 'border-[#334155] bg-[#1E293B]/60 text-slate-400 hover:text-slate-200'
            }`}
          >
            <span className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-rose-500" />
              <span>Heroes</span>
            </span>
            <span className="text-[11px] tabular-nums opacity-80">
              {DATASET.meta.heroCount}
            </span>
          </button>

          {/* Tower Categories */}
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Monkeys ({DATASET.meta.towerCount})
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {TOWER_CATEGORIES.map((category) => {
                const meta = TOWER_CATEGORY_META[category];
                const active =
                  towerTypeActive && filterState.towerCategories.includes(category);
                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() => toggleTowerCategory(category)}
                    aria-pressed={active}
                    className={`flex items-center justify-between rounded-md border px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                      active
                        ? meta.chipActiveClass
                        : 'border-[#334155] bg-[#1E293B]/60 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${meta.dotClass}`} />
                      <span className="truncate">{meta.label}</span>
                    </span>
                    <span className="text-[10px] opacity-75 tabular-nums">
                      {DATASET.meta.towerCategories[category]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* MK Trees */}
          <div className={filterState.chimpsMode ? 'opacity-45' : ''}>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                MK Trees ({DATASET.meta.mkCount})
              </span>
              {filterState.chimpsMode && (
                <span className="text-[10px] font-semibold text-amber-300">
                  CHIMPS Off
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {MK_TREES.map((tree) => {
                const meta = MK_TREE_META[tree];
                const active = mkTypeActive && filterState.mkTrees.includes(tree);
                return (
                  <button
                    key={tree}
                    type="button"
                    disabled={filterState.chimpsMode}
                    onClick={() => toggleMkTree(tree)}
                    aria-pressed={active}
                    className={`flex items-center justify-between rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                      filterState.chimpsMode
                        ? 'border-[#334155] bg-[#1E293B]/40 text-slate-500 cursor-not-allowed'
                        : active
                          ? meta.chipActiveClass + ' cursor-pointer'
                          : 'border-[#334155] bg-[#1E293B]/60 text-slate-400 hover:text-slate-200 cursor-pointer'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${meta.dotClass}`} />
                      <span className="truncate">{tree}</span>
                    </span>
                    <span className="text-[10px] opacity-75 tabular-nums">
                      {DATASET.meta.mkTrees[tree]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Synergy Kind Chips */}
        <section>
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
            Synergy Kind
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {SYNERGY_KINDS.map((kind) => {
              const meta = SYNERGY_KIND_META[kind];
              const active = filterState.synergyKinds.includes(kind);
              const disabled = filterState.chimpsMode && kind === 'mk-upgrade';
              return (
                <button
                  key={kind}
                  type="button"
                  disabled={disabled}
                  onClick={() => toggleSynergyKind(kind)}
                  aria-pressed={active && !disabled}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                    disabled
                      ? 'border-[#334155] bg-[#1E293B]/30 text-slate-600 cursor-not-allowed'
                      : active
                        ? meta.chipActiveClass + ' cursor-pointer'
                        : 'border-[#334155] bg-[#1E293B]/60 text-slate-400 hover:text-slate-200 cursor-pointer'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: disabled ? '#475569' : meta.hex }}
                  />
                  <span>{meta.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Synergy Strength */}
        <section>
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
            Strength Tier
          </h2>
          <div className="grid grid-cols-3 gap-1.5">
            {SYNERGY_STRENGTHS.map((tier) => {
              const meta = SYNERGY_STRENGTH_META[tier];
              const active = filterState.strengths.includes(tier);
              return (
                <button
                  key={tier}
                  type="button"
                  onClick={() => toggleStrength(tier)}
                  aria-pressed={active}
                  title={meta.description}
                  className={`rounded-md border px-2 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                    active
                      ? meta.badgeClass
                      : 'border-[#334155] bg-[#1E293B]/60 text-slate-500 hover:text-slate-200'
                  }`}
                >
                  Tier {tier}
                </button>
              );
            })}
          </div>
        </section>

        {/* Graph Options */}
        <section className="space-y-2 pt-1 border-t border-[#334155]/80">
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Graph Options
          </h2>
          <label
            htmlFor="filter-class-wide-mk"
            className={`flex items-start justify-between gap-2 rounded-md border border-[#334155] bg-[#1E293B]/70 px-2.5 py-2 text-xs ${
              filterState.chimpsMode
                ? 'opacity-45 cursor-not-allowed'
                : 'cursor-pointer hover:border-slate-500'
            }`}
          >
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 font-medium text-slate-200">
                <Sparkles className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span>Show Class-Wide MK Edges</span>
              </div>
              <p className="text-[10px] leading-snug text-slate-400">
                Synthesize edges for All-Hero, Category & Paragon MKs.
              </p>
            </div>
            <input
              id="filter-class-wide-mk"
              name="includeClassWideMkEdges"
              type="checkbox"
              disabled={filterState.chimpsMode}
              checked={!filterState.chimpsMode && filterState.includeClassWideMkEdges}
              onChange={(e) =>
                onUpdateFilters((prev) => ({
                  ...prev,
                  includeClassWideMkEdges: e.target.checked,
                }))
              }
              className="mt-0.5 accent-cyan-400 cursor-pointer"
            />
          </label>

          <button
            type="button"
            onClick={onResetFilters}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-md border border-[#334155] bg-[#1E293B] px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white hover:border-slate-500 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset All</span>
          </button>
        </section>
      </div>
    </aside>
  );
}
