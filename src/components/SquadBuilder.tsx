import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  GitFork,
  Plus,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import {
  ALL_NODES,
  COVERAGE_KEYS,
  HEROES,
  MK_TREES,
  MONKEY_KNOWLEDGE,
  TOWER_CATEGORIES,
  TOWERS,
  getNodeById,
} from '../data';
import type { AnyNode, MkTree, SynergyEdge, TowerCategory } from '../data/types';
import {
  analyzeSquad,
  findShortestSynergyPath,
  getAutoRecommendedMkIds,
} from '../engine/synergyEngine';
import {
  EntityBadge,
  EntityGlyph,
  KindBadge,
  StrengthBadge,
} from './EntityBadge';
import {
  COVERAGE_META,
  TOWER_CATEGORY_META,
  formatCash,
  getNodeCategoryLabel,
} from './theme';

export interface SquadState {
  heroId: string | null;
  towerIds: string[];
  enabledMkIds: string[];
}

interface SquadBuilderProps {
  squad: SquadState;
  chimpsMode: boolean;
  onChangeSquad: (updater: (prev: SquadState) => SquadState) => void;
  onSelectNode: (nodeId: string) => void;
  onSelectEdge: (edgeId: string) => void;
}

type EdgeGroupKey =
  | 'hero-tower'
  | 'tower-tower'
  | 'hero-mk'
  | 'tower-mk'
  | 'mk-mk';

const EDGE_GROUP_LABELS: Record<EdgeGroupKey, string> = {
  'hero-tower': 'Hero ↔ Monkey',
  'tower-tower': 'Monkey ↔ Monkey',
  'hero-mk': 'Hero ↔ MK',
  'tower-mk': 'Monkey ↔ MK',
  'mk-mk': 'MK ↔ MK',
};

const EDGE_GROUP_ORDER: EdgeGroupKey[] = [
  'hero-tower',
  'tower-tower',
  'hero-mk',
  'tower-mk',
  'mk-mk',
];

function classifyEdgeGroup(edge: SynergyEdge): EdgeGroupKey {
  const s = edge.sourceId.split(':')[0];
  const t = edge.targetId.split(':')[0];
  const pair = [s, t].sort().join('-');
  if (pair === 'hero-tower') return 'hero-tower';
  if (pair === 'tower-tower') return 'tower-tower';
  if (pair === 'hero-mk') return 'hero-mk';
  if (pair === 'mk-tower') return 'tower-mk';
  return 'mk-mk';
}

interface SearchableEntityPickerProps {
  label: string;
  valueId: string;
  options: AnyNode[];
  onChange: (id: string) => void;
}

function SearchableEntityPicker({
  label,
  valueId,
  options,
  onChange,
}: SearchableEntityPickerProps) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState('');
  const current = options.find((o) => o.id === valueId) ?? null;
  const pickerSlug = label.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const inputId = `squad-picker-search-${pickerSlug}`;

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return options.slice(0, 30);
    return options
      .filter(
        (n) =>
          n.name.toLowerCase().includes(q) ||
          getNodeCategoryLabel(n).toLowerCase().includes(q),
      )
      .slice(0, 30);
  }, [filter, options]);

  return (
    <div className="relative flex-1 min-w-[180px]">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
        {label}
      </div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between gap-2 rounded-md border border-[#334155] bg-[#1E293B] px-2.5 py-1.5 text-xs text-slate-100 hover:border-cyan-400/60 transition-colors cursor-pointer"
      >
        {current ? (
          <span className="flex items-center gap-1.5 truncate">
            <EntityGlyph node={current} size={14} />
            <span className="truncate font-medium">{current.name}</span>
          </span>
        ) : (
          <span className="text-slate-400">Select entity...</span>
        )}
        <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-full mt-1 rounded-lg border border-[#334155] bg-[#111827] shadow-2xl z-30 overflow-hidden">
          <div className="p-1.5 border-b border-[#334155]">
            <input
              id={inputId}
              name={inputId}
              type="text"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder={`Search ${label.toLowerCase()}...`}
              aria-label={`Search ${label.toLowerCase()}`}
              autoFocus
              className="w-full rounded border border-[#334155] bg-[#1E293B] px-2 py-1 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>
          <div className="max-h-52 overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="px-3 py-2 text-[11px] text-slate-400">
                No matches
              </div>
            ) : (
              filtered.map((node) => (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => {
                    onChange(node.id);
                    setOpen(false);
                    setFilter('');
                  }}
                  className={`w-full px-2.5 py-1.5 flex items-center justify-between gap-2 text-left text-xs hover:bg-[#1E293B] cursor-pointer ${
                    node.id === valueId
                      ? 'bg-cyan-500/15 text-cyan-200'
                      : 'text-slate-200'
                  }`}
                >
                  <span className="flex items-center gap-1.5 truncate">
                    <EntityGlyph node={node} size={13} />
                    <span className="truncate">{node.name}</span>
                  </span>
                  <span className="text-[10px] text-slate-400 shrink-0">
                    {getNodeCategoryLabel(node)}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function SquadBuilder({
  squad,
  chimpsMode,
  onChangeSquad,
  onSelectNode,
  onSelectEdge,
}: SquadBuilderProps) {
  const [heroSearch, setHeroSearch] = useState('');
  const [towerSearch, setTowerSearch] = useState('');
  const [towerCatFilter, setTowerCatFilter] = useState<TowerCategory | 'All'>('All');
  const [mkSearch, setMkSearch] = useState('');
  const [mkTreeFilter, setMkTreeFilter] = useState<MkTree | 'All'>('All');
  const [classMksExpanded, setClassMksExpanded] = useState(false);

  const [pathFromId, setPathFromId] = useState<string>('hero:obyn-greenfoot');
  const [pathToId, setPathToId] = useState<string>('tower:super-monkey');

  const pathOptions = useMemo(
    () =>
      ALL_NODES.filter((n) => !(chimpsMode && n.nodeType === 'mk')).sort((a, b) =>
        a.name.localeCompare(b.name),
      ),
    [chimpsMode],
  );

  // Keep Path Finder endpoints valid if CHIMPS mode hides an MK endpoint
  useEffect(() => {
    if (chimpsMode) {
      if (pathFromId.startsWith('mk:')) setPathFromId('hero:obyn-greenfoot');
      if (pathToId.startsWith('mk:')) setPathToId('tower:super-monkey');
    }
  }, [chimpsMode, pathFromId, pathToId]);

  const analysis = useMemo(
    () =>
      analyzeSquad({
        heroId: squad.heroId,
        towerIds: squad.towerIds,
        enabledMkIds: squad.enabledMkIds,
        chimpsMode,
      }),
    [squad, chimpsMode],
  );

  const synergyPath = useMemo(
    () => findShortestSynergyPath(pathFromId, pathToId, { chimpsMode }),
    [pathFromId, pathToId, chimpsMode],
  );

  const groupedActiveEdges = useMemo(() => {
    const groups: Record<EdgeGroupKey, SynergyEdge[]> = {
      'hero-tower': [],
      'tower-tower': [],
      'hero-mk': [],
      'tower-mk': [],
      'mk-mk': [],
    };
    for (const edge of analysis.activeEdges) {
      groups[classifyEdgeGroup(edge)].push(edge);
    }
    return groups;
  }, [analysis.activeEdges]);

  const filteredHeroes = useMemo(() => {
    const q = heroSearch.trim().toLowerCase();
    return HEROES.filter((h) => !q || h.name.toLowerCase().includes(q)).sort(
      (a, b) => a.name.localeCompare(b.name),
    );
  }, [heroSearch]);

  const filteredTowersByCategory = useMemo(() => {
    const q = towerSearch.trim().toLowerCase();
    const cats =
      towerCatFilter === 'All' ? TOWER_CATEGORIES : [towerCatFilter];
    return cats
      .map((category) => ({
        category,
        towers: TOWERS.filter(
          (t) =>
            t.category === category &&
            (!q ||
              t.name.toLowerCase().includes(q) ||
              (t.paragonName?.toLowerCase().includes(q) ?? false)),
        ).sort((a, b) => a.name.localeCompare(b.name)),
      }))
      .filter((g) => g.towers.length > 0);
  }, [towerCatFilter, towerSearch]);

  const filteredMks = useMemo(() => {
    const q = mkSearch.trim().toLowerCase();
    return MONKEY_KNOWLEDGE.filter((mk) => {
      if (mkTreeFilter !== 'All' && mk.tree !== mkTreeFilter) return false;
      if (!q) return true;
      return (
        mk.name.toLowerCase().includes(q) ||
        mk.description.toLowerCase().includes(q) ||
        mk.tree.toLowerCase().includes(q)
      );
    }).sort((a, b) => a.name.localeCompare(b.name));
  }, [mkSearch, mkTreeFilter]);

  const enabledMkSet = useMemo(
    () => new Set(squad.enabledMkIds),
    [squad.enabledMkIds],
  );

  const selectHero = (heroId: string) => {
    onChangeSquad((prev) => ({
      ...prev,
      heroId: prev.heroId === heroId ? null : heroId,
    }));
  };

  const toggleTower = (towerId: string) => {
    onChangeSquad((prev) => {
      if (prev.towerIds.includes(towerId)) {
        return {
          ...prev,
          towerIds: prev.towerIds.filter((id) => id !== towerId),
        };
      }
      if (prev.towerIds.length >= 6) return prev;
      return {
        ...prev,
        towerIds: [...prev.towerIds, towerId],
      };
    });
  };

  const toggleMk = (mkId: string) => {
    if (chimpsMode) return;
    onChangeSquad((prev) => {
      const exists = prev.enabledMkIds.includes(mkId);
      return {
        ...prev,
        enabledMkIds: exists
          ? prev.enabledMkIds.filter((id) => id !== mkId)
          : [...prev.enabledMkIds, mkId],
      };
    });
  };

  const handleAutoPickMk = () => {
    if (chimpsMode) return;
    const picked = getAutoRecommendedMkIds(squad.heroId, squad.towerIds, 15);
    onChangeSquad((prev) => ({
      ...prev,
      enabledMkIds: picked,
    }));
  };

  const handleEnableAllMk = () => {
    if (chimpsMode) return;
    onChangeSquad((prev) => ({
      ...prev,
      enabledMkIds: MONKEY_KNOWLEDGE.map((m) => m.id),
    }));
  };

  const handleClearMk = () => {
    if (chimpsMode) return;
    onChangeSquad((prev) => ({
      ...prev,
      enabledMkIds: [],
    }));
  };

  const handleClearSquad = () => {
    onChangeSquad(() => ({
      heroId: null,
      towerIds: [],
      enabledMkIds: [],
    }));
  };

  return (
    <div className="flex-1 h-full grid grid-cols-1 lg:grid-cols-12 overflow-hidden bg-[#0B1120]">
      {/* Left Column: Hero, Monkey & MK Pickers */}
      <div className="lg:col-span-5 h-full overflow-y-auto border-r border-[#334155] bg-[#111827]/70 p-4 space-y-5">
        {/* Header + Clear */}
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-100">
              Squad Loadout Configurator
            </h2>
            <p className="text-[11px] text-slate-400">
              Select 1 Hero, up to 6 Monkeys, and active Monkey Knowledge.
            </p>
          </div>
          {(squad.heroId || squad.towerIds.length > 0 || squad.enabledMkIds.length > 0) && (
            <button
              type="button"
              onClick={handleClearSquad}
              className="inline-flex items-center gap-1 rounded-md border border-[#334155] bg-[#1E293B] px-2 py-1 text-[11px] text-slate-300 hover:text-rose-200 hover:border-rose-500/50 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              <span>Clear</span>
            </button>
          )}
        </div>

        {/* 1. Hero Picker */}
        <section className="rounded-lg border border-[#334155] bg-[#111827] p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-rose-300">
              1. Hero ({squad.heroId ? '1 / 1' : '0 / 1'})
            </h3>
            {analysis.hero && (
              <EntityBadge
                node={analysis.hero}
                size="xs"
                onClick={() => onSelectNode(analysis.hero!.id)}
              />
            )}
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="squad-hero-search"
              name="squad-hero-search"
              type="text"
              value={heroSearch}
              onChange={(e) => setHeroSearch(e.target.value)}
              placeholder="Search Heroes..."
              aria-label="Search heroes in squad builder"
              className="w-full rounded-md border border-[#334155] bg-[#1E293B] pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-400 focus:border-rose-400/60 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-48 overflow-y-auto pr-0.5">
            {filteredHeroes.map((hero) => {
              const selected = squad.heroId === hero.id;
              return (
                <button
                  key={hero.id}
                  type="button"
                  onClick={() => selectHero(hero.id)}
                  aria-pressed={selected}
                  className={`flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-left text-[11px] transition-all cursor-pointer ${
                    selected
                      ? 'border-rose-400 bg-rose-500/20 text-rose-100 shadow-sm'
                      : 'border-[#334155] bg-[#1E293B]/75 text-slate-300 hover:border-slate-500 hover:text-white'
                  }`}
                >
                  <EntityGlyph node={hero} size={14} />
                  <div className="min-w-0 flex-1">
                    <div className="font-medium truncate">{hero.name}</div>
                    <div className="text-[10px] text-slate-400 tabular-nums">
                      {formatCash(hero.baseCost)}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 2. Monkey Picker */}
        <section className="rounded-lg border border-[#334155] bg-[#111827] p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-blue-300">
              2. Monkeys ({squad.towerIds.length} / 6)
            </h3>
          </div>

          {/* Selected Tower Chips */}
          {analysis.towers.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {analysis.towers.map((tower) => (
                <span
                  key={tower.id}
                  className="inline-flex items-center gap-1 rounded-md border border-[#334155] bg-[#1E293B] pl-2 pr-1 py-0.5 text-[11px] text-slate-100"
                >
                  <button
                    type="button"
                    onClick={() => onSelectNode(tower.id)}
                    className="inline-flex items-center gap-1 hover:text-cyan-300 cursor-pointer"
                  >
                    <EntityGlyph node={tower} size={12} />
                    <span className="font-medium">{tower.name}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleTower(tower.id)}
                    aria-label={`Remove ${tower.name}`}
                    className="p-0.5 rounded hover:bg-slate-700 text-slate-400 hover:text-rose-300 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          <div className="flex items-center gap-1.5 flex-wrap">
            {(['All', ...TOWER_CATEGORIES] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setTowerCatFilter(cat)}
                className={`rounded border px-2 py-0.5 text-[10px] font-semibold transition-colors cursor-pointer ${
                  towerCatFilter === cat
                    ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-100'
                    : 'border-[#334155] bg-[#1E293B] text-slate-400 hover:text-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="squad-monkey-search"
              name="squad-monkey-search"
              type="text"
              value={towerSearch}
              onChange={(e) => setTowerSearch(e.target.value)}
              placeholder="Search Monkeys..."
              aria-label="Search monkeys in squad builder"
              className="w-full rounded-md border border-[#334155] bg-[#1E293B] pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-400 focus:border-blue-400/60 focus:outline-none"
            />
          </div>

          <div className="space-y-3 max-h-64 overflow-y-auto pr-0.5">
            {filteredTowersByCategory.map(({ category, towers }) => {
              const catMeta = TOWER_CATEGORY_META[category];
              return (
                <div key={category} className="space-y-1.5">
                  <div
                    className={`text-[10px] font-bold uppercase tracking-wider ${catMeta.textClass}`}
                  >
                    {category}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {towers.map((tower) => {
                      const selected = squad.towerIds.includes(tower.id);
                      const disabled = !selected && squad.towerIds.length >= 6;
                      return (
                        <button
                          key={tower.id}
                          type="button"
                          disabled={disabled}
                          onClick={() => toggleTower(tower.id)}
                          aria-pressed={selected}
                          className={`flex items-center justify-between gap-1.5 rounded-md border px-2 py-1.5 text-left text-[11px] transition-colors ${
                            selected
                              ? catMeta.chipActiveClass + ' cursor-pointer'
                              : disabled
                                ? 'border-[#334155]/60 bg-[#1E293B]/35 text-slate-500 cursor-not-allowed'
                                : 'border-[#334155] bg-[#1E293B]/75 text-slate-300 hover:border-slate-500 hover:text-white cursor-pointer'
                          }`}
                        >
                          <span className="flex items-center gap-1.5 truncate">
                            <EntityGlyph node={tower} size={13} />
                            <span className="truncate font-medium">
                              {tower.name}
                            </span>
                          </span>
                          {selected && <Check className="w-3 h-3 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 3. Monkey Knowledge Manager */}
        <section className="rounded-lg border border-[#334155] bg-[#111827] p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
              3. Monkey Knowledge
            </h3>
            <span className="text-[11px] text-slate-400 tabular-nums">
              {chimpsMode
                ? '0 Active (CHIMPS)'
                : `${analysis.enabledMks.length} Active · ${analysis.mkPointsUsed} MK pts`}
            </span>
          </div>

          {chimpsMode && (
            <div className="rounded-md border border-rose-500/45 bg-rose-500/15 px-3 py-2 flex items-center gap-2 text-xs text-rose-200">
              <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0" />
              <span className="font-medium">Disabled in CHIMPS Mode</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={chimpsMode}
              onClick={handleAutoPickMk}
              className="inline-flex items-center gap-1 rounded-md border border-cyan-500/55 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <Wand2 className="w-3 h-3" />
              <span>Auto-Pick Best MK</span>
            </button>
            <button
              type="button"
              disabled={chimpsMode}
              onClick={handleEnableAllMk}
              className="rounded-md border border-[#334155] bg-[#1E293B] px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              Enable All MK
            </button>
            <button
              type="button"
              disabled={chimpsMode || squad.enabledMkIds.length === 0}
              onClick={handleClearMk}
              className="rounded-md border border-[#334155] bg-[#1E293B] px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              Clear MK
            </button>
          </div>

          <div className={chimpsMode ? 'opacity-45 pointer-events-none space-y-2' : 'space-y-2'}>
            <div className="flex items-center gap-1 flex-wrap">
              {(['All', ...MK_TREES] as const).map((tree) => (
                <button
                  key={tree}
                  type="button"
                  disabled={chimpsMode}
                  onClick={() => setMkTreeFilter(tree)}
                  className={`rounded border px-2 py-0.5 text-[10px] font-semibold transition-colors cursor-pointer ${
                    mkTreeFilter === tree
                      ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-100'
                      : 'border-[#334155] bg-[#1E293B] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tree}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="squad-mk-search"
                name="squad-mk-search"
                type="text"
                disabled={chimpsMode}
                value={mkSearch}
                onChange={(e) => setMkSearch(e.target.value)}
                placeholder="Search 145 Monkey Knowledge points..."
                aria-label="Search Monkey Knowledge"
                className="w-full rounded-md border border-[#334155] bg-[#1E293B] pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-400 focus:border-cyan-400/60 focus:outline-none"
              />
            </div>

            <div className="space-y-1 max-h-56 overflow-y-auto pr-0.5">
              {filteredMks.map((mk) => {
                const checked = enabledMkSet.has(mk.id);
                const checkboxId = `squad-mk-checkbox-${mk.id.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
                return (
                  <label
                    key={mk.id}
                    htmlFor={checkboxId}
                    className={`flex items-start gap-2 rounded-md border px-2.5 py-1.5 text-xs transition-colors cursor-pointer ${
                      checked
                        ? 'border-cyan-500/55 bg-cyan-500/12 text-slate-100'
                        : 'border-[#334155]/70 bg-[#1E293B]/55 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <input
                      id={checkboxId}
                      name={checkboxId}
                      type="checkbox"
                      disabled={chimpsMode}
                      checked={checked}
                      onChange={() => toggleMk(mk.id)}
                      className="mt-0.5 accent-cyan-400 cursor-pointer"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium truncate">{mk.name}</span>
                        <span className="text-[10px] text-cyan-300/80 shrink-0">
                          {mk.tree}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400 line-clamp-1">
                        {mk.description}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* Right Column: Live Analysis, Synergies, Recommendations & Path Finder */}
      <div className="lg:col-span-7 h-full overflow-y-auto p-4 space-y-5">
        {/* 1. Squad Summary Bar + 9-Badge Coverage Checklist */}
        <section className="rounded-xl border border-[#334155] bg-[#111827] p-4 space-y-3.5">
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-lg border border-[#334155] bg-[#1E293B]/80 p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Synergy Score
              </div>
              <div
                data-testid="squad-synergy-score"
                className="mt-1 text-2xl font-bold text-amber-300 tabular-nums"
              >
                {analysis.synergyScore}
              </div>
            </div>
            <div className="rounded-lg border border-[#334155] bg-[#1E293B]/80 p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Active Direct Synergies
              </div>
              <div
                data-testid="squad-active-edge-count"
                className="mt-1 text-2xl font-bold text-emerald-300 tabular-nums"
              >
                {analysis.activeEdges.length}
              </div>
            </div>
            <div className="rounded-lg border border-[#334155] bg-[#1E293B]/80 p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Applicable Class/Global MKs
              </div>
              <div className="mt-1 text-2xl font-bold text-cyan-300 tabular-nums">
                {analysis.applicableActiveMks.length}
              </div>
            </div>
          </div>

          {/* 9-Badge Coverage Checklist */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Squad Coverage Checklist
              </div>
              <span
                className={`text-[10px] font-semibold tabular-nums ${
                  COVERAGE_KEYS.every((k) => analysis.coverage[k])
                    ? 'text-emerald-300'
                    : 'text-slate-400'
                }`}
              >
                {COVERAGE_KEYS.filter((k) => analysis.coverage[k]).length} /{' '}
                {COVERAGE_KEYS.length} Covered
              </span>
            </div>
            <div
              data-testid="coverage-checklist"
              className="grid grid-cols-3 sm:grid-cols-9 gap-1.5"
            >
              {COVERAGE_KEYS.map((key) => {
                const covered = analysis.coverage[key];
                const meta = COVERAGE_META[key];
                return (
                  <div
                    key={key}
                    data-coverage-key={key}
                    data-covered={covered ? 'true' : 'false'}
                    title={`${meta.label} (${covered ? 'Covered' : 'Not covered'}): ${meta.description}`}
                    className={`rounded-md border px-2 py-1.5 flex flex-col items-center justify-center gap-0.5 text-center transition-colors ${
                      covered
                        ? 'border-emerald-400/80 bg-emerald-500/25 text-emerald-50 shadow-[inset_0_1px_0_rgba(52,211,153,0.28)]'
                        : 'border-dashed border-slate-700 bg-[#0B1120]/80 text-slate-500 opacity-65'
                    }`}
                  >
                    {covered ? (
                      <CheckCircle2
                        className="w-3.5 h-3.5 text-emerald-300"
                        strokeWidth={2.4}
                      />
                    ) : (
                      <Circle className="w-3.5 h-3.5 text-slate-600" />
                    )}
                    <span
                      className={`text-[10px] leading-none ${
                        covered ? 'font-bold text-emerald-50' : 'font-medium text-slate-500'
                      }`}
                    >
                      {meta.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 2. Active Synergies Feed */}
        <section className="rounded-xl border border-[#334155] bg-[#111827] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
              Active Squad Synergies ({analysis.activeEdges.length})
            </h3>
          </div>

          {analysis.activeEdges.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#334155] bg-[#0B1120]/60 p-5 text-center text-xs text-slate-400">
              Pick a Hero, Monkeys, or click{' '}
              <span className="text-cyan-300 font-semibold">Auto-Pick Best MK</span>{' '}
              on the left to surface direct synergies between your squad.
            </div>
          ) : (
            <div className="space-y-3.5">
              {EDGE_GROUP_ORDER.map((groupKey) => {
                const list = groupedActiveEdges[groupKey];
                if (list.length === 0) return null;
                return (
                  <div key={groupKey} className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-cyan-300 flex items-center justify-between">
                      <span>{EDGE_GROUP_LABELS[groupKey]}</span>
                      <span className="text-slate-500 tabular-nums">{list.length}</span>
                    </div>
                    <div className="space-y-1.5">
                      {list.map((edge) => {
                        const src = getNodeById(edge.sourceId);
                        const tgt = getNodeById(edge.targetId);
                        return (
                          <button
                            key={edge.id}
                            type="button"
                            onClick={() => onSelectEdge(edge.id)}
                            className="w-full rounded-lg border border-[#334155] bg-[#1E293B]/80 hover:border-cyan-400/60 p-2.5 text-left transition-colors cursor-pointer space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-slate-100">
                                {edge.title}
                              </span>
                              <div className="flex items-center gap-1 shrink-0">
                                <KindBadge kind={edge.kind} size="xs" />
                                <StrengthBadge strength={edge.strength} size="xs" />
                              </div>
                            </div>
                            <div className="flex items-center flex-wrap gap-1.5">
                              {src && <EntityBadge node={src} size="xs" />}
                              <ArrowRight className="w-3 h-3 text-slate-500" />
                              {tgt && <EntityBadge node={tgt} size="xs" />}
                            </div>
                            <p className="text-[11px] text-slate-400 line-clamp-2">
                              {edge.mechanism}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Collapsible Applicable Class & Global MK Bonuses */}
          {!chimpsMode && analysis.applicableActiveMks.length > 0 && (
            <div className="pt-2 border-t border-[#334155]/80">
              <button
                type="button"
                onClick={() => setClassMksExpanded((v) => !v)}
                className="w-full flex items-center justify-between rounded-md border border-[#334155] bg-[#0B1120]/70 px-3 py-2 text-xs font-medium text-cyan-200 hover:bg-[#1E293B] transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                  <span>
                    Applicable Class & Global MK Bonuses (
                    {analysis.applicableActiveMks.length})
                  </span>
                </span>
                {classMksExpanded ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
              {classMksExpanded && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {analysis.applicableActiveMks.map((mk) => (
                    <EntityBadge
                      key={mk.id}
                      node={mk}
                      size="xs"
                      onClick={() => onSelectNode(mk.id)}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        {/* 3. Smart Recommendations */}
        <section className="rounded-xl border border-[#334155] bg-[#111827] p-4 space-y-3.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
            Smart Recommendations
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* Recommended Heroes */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-rose-300">
                {squad.heroId ? 'Alternative Heroes' : 'Top Heroes'}
              </div>
              {analysis.recommendedHeroes.slice(0, 4).map((rec) => (
                <div
                  key={rec.node.id}
                  className="rounded-md border border-[#334155] bg-[#1E293B]/75 p-2 space-y-1"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSelectNode(rec.node.id)}
                      className="flex items-center gap-1.5 min-w-0 text-left text-xs font-medium text-slate-100 hover:text-cyan-300 cursor-pointer"
                    >
                      <EntityGlyph node={rec.node} size={13} />
                      <span className="truncate">{rec.node.name}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeSquad((prev) => ({
                          ...prev,
                          heroId: rec.node.id,
                        }))
                      }
                      className="shrink-0 inline-flex items-center gap-0.5 rounded border border-rose-500/50 bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-rose-200 hover:bg-rose-500/25 cursor-pointer"
                    >
                      <Plus className="w-2.5 h-2.5" />
                      Add
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-400">
                    <span className="text-emerald-300 font-semibold">
                      +{rec.newSynergyCount} synergies
                    </span>
                    <span className="tabular-nums">+{rec.scoreDelta} pts</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Recommended Monkeys */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-blue-300">
                Top Monkeys
              </div>
              {analysis.recommendedTowers.slice(0, 4).map((rec) => (
                <div
                  key={rec.node.id}
                  className="rounded-md border border-[#334155] bg-[#1E293B]/75 p-2 space-y-1"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSelectNode(rec.node.id)}
                      className="flex items-center gap-1.5 min-w-0 text-left text-xs font-medium text-slate-100 hover:text-cyan-300 cursor-pointer"
                    >
                      <EntityGlyph node={rec.node} size={13} />
                      <span className="truncate">{rec.node.name}</span>
                    </button>
                    <button
                      type="button"
                      disabled={squad.towerIds.length >= 6}
                      onClick={() => toggleTower(rec.node.id)}
                      className="shrink-0 inline-flex items-center gap-0.5 rounded border border-blue-500/50 bg-blue-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-blue-200 hover:bg-blue-500/25 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <Plus className="w-2.5 h-2.5" />
                      Add
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-400">
                    <span className="text-emerald-300 font-semibold">
                      +{rec.newSynergyCount} synergies
                    </span>
                    <span className="tabular-nums">+{rec.scoreDelta} pts</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Recommended MKs */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                Top Monkey Knowledge
              </div>
              {chimpsMode ? (
                <div className="rounded-md border border-[#334155] bg-[#0B1120]/60 p-3 text-[11px] text-slate-400">
                  MK recommendations are hidden in CHIMPS Mode.
                </div>
              ) : (
                analysis.recommendedMks.slice(0, 4).map((rec) => (
                  <div
                    key={rec.node.id}
                    className="rounded-md border border-[#334155] bg-[#1E293B]/75 p-2 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <button
                        type="button"
                        onClick={() => onSelectNode(rec.node.id)}
                        className="flex items-center gap-1.5 min-w-0 text-left text-xs font-medium text-slate-100 hover:text-cyan-300 cursor-pointer"
                      >
                        <EntityGlyph node={rec.node} size={13} />
                        <span className="truncate">{rec.node.name}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleMk(rec.node.id)}
                        className="shrink-0 inline-flex items-center gap-0.5 rounded border border-cyan-500/50 bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-200 hover:bg-cyan-500/25 cursor-pointer"
                      >
                        <Plus className="w-2.5 h-2.5" />
                        Add
                      </button>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-slate-400">
                      <span className="text-emerald-300 font-semibold">
                        +{rec.newSynergyCount} synergies
                      </span>
                      <span className="tabular-nums">+{rec.scoreDelta} pts</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        {/* 4. Synergy Path Finder */}
        <section className="rounded-xl border border-[#334155] bg-[#111827] p-4 space-y-3">
          <div className="flex items-center gap-2">
            <GitFork className="w-4 h-4 text-cyan-400" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
              Synergy Path Finder
            </h3>
          </div>

          <div className="flex flex-wrap items-end gap-2.5">
            <SearchableEntityPicker
              label="From Entity"
              valueId={pathFromId}
              options={pathOptions}
              onChange={setPathFromId}
            />
            <ArrowRight className="w-4 h-4 text-slate-500 mb-2 shrink-0 hidden sm:block" />
            <SearchableEntityPicker
              label="To Entity"
              valueId={pathToId}
              options={pathOptions}
              onChange={setPathToId}
            />
          </div>

          {!synergyPath ? (
            <div className="rounded-lg border border-[#334155] bg-[#0B1120]/70 p-3 text-xs text-slate-400">
              No direct synergy chain connects these two entities
              {chimpsMode ? ' under CHIMPS rules' : ''}.
            </div>
          ) : synergyPath.edges.length === 0 ? (
            <div className="rounded-lg border border-[#334155] bg-[#0B1120]/70 p-3 text-xs text-slate-400">
              Select two distinct entities to compute the shortest synergy chain.
            </div>
          ) : (
            <div className="rounded-lg border border-[#334155] bg-[#0B1120]/80 p-3 space-y-2">
              <div className="text-[11px] font-semibold text-emerald-300">
                Shortest Path: {synergyPath.edges.length}{' '}
                {synergyPath.edges.length === 1 ? 'hop' : 'hops'}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {synergyPath.nodeIds.map((nodeId, idx) => {
                  const node = getNodeById(nodeId);
                  const edge = synergyPath.edges[idx];
                  return (
                    <div key={`${nodeId}-${idx}`} className="flex items-center gap-2">
                      {node && (
                        <EntityBadge
                          node={node}
                          size="sm"
                          onClick={() => onSelectNode(node.id)}
                        />
                      )}
                      {edge && (
                        <button
                          type="button"
                          onClick={() => onSelectEdge(edge.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#334155] bg-[#1E293B] px-2 py-1 text-[11px] text-slate-200 hover:border-cyan-400/60 cursor-pointer"
                        >
                          <StrengthBadge strength={edge.strength} size="xs" />
                          <span className="max-w-[160px] truncate font-medium">
                            {edge.title}
                          </span>
                          <ArrowRight className="w-3 h-3 text-cyan-400 shrink-0" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
