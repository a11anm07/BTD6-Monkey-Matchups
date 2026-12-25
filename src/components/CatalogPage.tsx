import { useMemo, useState } from 'react';
import { Search, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import { DATASET, HEROES, SYNERGIES, TOWERS } from '../data';
import type { HeroNode, TowerCategory, TowerNode } from '../data/types';
import { TowerCard } from './TowerCard';
import { TOWER_CATEGORY_META } from './theme';

type CatalogFilter = 'all' | 'hero' | TowerCategory;

const CATEGORY_ORDER: Record<TowerCategory, number> = {
  Primary: 0,
  Military: 1,
  Magic: 2,
  Support: 3,
};

const FILTER_OPTIONS: Array<{ id: CatalogFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'hero', label: 'Heroes' },
  { id: 'Primary', label: 'Primary' },
  { id: 'Military', label: 'Military' },
  { id: 'Magic', label: 'Magic' },
  { id: 'Support', label: 'Support' },
];

interface CatalogPageProps {
  chimpsMode: boolean;
  onToggleChimps: () => void;
  onSelectEntity: (entityId: string) => void;
}

export function CatalogPage({
  chimpsMode,
  onToggleChimps,
  onSelectEntity,
}: CatalogPageProps) {
  const [query, setQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<CatalogFilter>('all');

  const synergyCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const edge of SYNERGIES) {
      if (
        chimpsMode &&
        (!edge.chimpsLegal ||
          edge.sourceId.startsWith('mk:') ||
          edge.targetId.startsWith('mk:'))
      ) {
        continue;
      }
      counts.set(edge.sourceId, (counts.get(edge.sourceId) ?? 0) + 1);
      if (edge.targetId !== edge.sourceId) {
        counts.set(edge.targetId, (counts.get(edge.targetId) ?? 0) + 1);
      }
    }
    return counts;
  }, [chimpsMode]);

  const sortedHeroes = useMemo(
    () => [...HEROES].sort((a, b) => a.name.localeCompare(b.name)),
    [],
  );

  const sortedTowers = useMemo(
    () =>
      [...TOWERS].sort(
        (a, b) =>
          CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category] ||
          a.name.localeCompare(b.name),
      ),
    [],
  );

  const normalizedQuery = query.trim().toLowerCase();

  const matchesSearch = (entity: HeroNode | TowerNode) => {
    if (!normalizedQuery) return true;
    if (entity.name.toLowerCase().includes(normalizedQuery)) return true;
    if (entity.summary.toLowerCase().includes(normalizedQuery)) return true;
    if (entity.roles.some((r) => r.toLowerCase().includes(normalizedQuery))) {
      return true;
    }
    if (entity.nodeType === 'tower') {
      if (entity.category.toLowerCase().includes(normalizedQuery)) return true;
      if (entity.paragonName?.toLowerCase().includes(normalizedQuery)) {
        return true;
      }
    }
    return false;
  };

  const filteredHeroes = useMemo(() => {
    if (activeFilter !== 'all' && activeFilter !== 'hero') return [];
    return sortedHeroes.filter(matchesSearch);
  }, [activeFilter, sortedHeroes, normalizedQuery]);

  const filteredTowers = useMemo(() => {
    if (activeFilter === 'hero') return [];
    return sortedTowers.filter((tower) => {
      if (activeFilter !== 'all' && tower.category !== activeFilter) {
        return false;
      }
      return matchesSearch(tower);
    });
  }, [activeFilter, sortedTowers, normalizedQuery]);

  const totalMatches = filteredHeroes.length + filteredTowers.length;

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100">
      <header className="sticky top-0 z-30 border-b border-[#334155] bg-[#111827]/95 backdrop-blur">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <svg
                width="28"
                height="28"
                viewBox="0 0 28 28"
                fill="none"
                className="shrink-0"
                aria-hidden="true"
              >
                <rect
                  x="1.5"
                  y="1.5"
                  width="25"
                  height="25"
                  rx="6"
                  fill="#0B1120"
                  stroke="#334155"
                  strokeWidth="1.5"
                />
                <circle
                  cx="14"
                  cy="14"
                  r="8.5"
                  stroke="#06B6D4"
                  strokeWidth="1.2"
                  strokeDasharray="3 2.5"
                />
                <circle
                  cx="14"
                  cy="14"
                  r="4.2"
                  fill="#F43F5E33"
                  stroke="#F43F5E"
                  strokeWidth="1.5"
                />
                <circle cx="14" cy="5.5" r="2" fill="#3B82F6" />
                <circle cx="21.4" cy="18.3" r="2" fill="#22C55E" />
                <circle cx="6.6" cy="18.3" r="2" fill="#F59E0B" />
              </svg>
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-50">
                  BTD6 Synergy Atlas
                </h1>
                <span className="rounded bg-cyan-500/15 border border-cyan-500/40 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-300 tabular-nums">
                  v{DATASET.meta.gameVersion}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleChimps}
              aria-pressed={chimpsMode}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                chimpsMode
                  ? 'border-rose-500/80 bg-rose-500/20 text-rose-100'
                  : 'border-[#334155] bg-[#1E293B] text-slate-200 hover:border-amber-500/60 hover:text-amber-200'
              }`}
            >
              {chimpsMode ? (
                <ShieldAlert className="w-3.5 h-3.5 text-amber-300" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
              )}
              <span>CHIMPS Mode</span>
              {chimpsMode && (
                <span className="rounded bg-amber-500/25 border border-amber-400/60 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-200">
                  No MK
                </span>
              )}
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="catalog-search"
                name="catalog-search"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search heroes or monkeys..."
                aria-label="Search heroes or monkeys"
                className="w-full rounded-xl border border-[#334155] bg-[#0B1120] pl-9 pr-9 py-2 text-sm text-slate-100 placeholder:text-slate-400 focus:border-cyan-400/70 focus:outline-none focus:ring-1 focus:ring-cyan-400/40"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label="Filter by type or category"
            >
              {FILTER_OPTIONS.map((opt) => {
                const active = activeFilter === opt.id;
                let activeClass =
                  'bg-cyan-500/20 text-cyan-100 border-cyan-400/60';
                if (opt.id === 'hero') {
                  activeClass =
                    'bg-rose-500/20 text-rose-100 border-rose-400/60';
                } else if (opt.id !== 'all') {
                  activeClass = TOWER_CATEGORY_META[opt.id].chipActiveClass;
                }
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setActiveFilter(opt.id)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? activeClass
                        : 'border-[#334155] bg-[#1E293B] text-slate-300 hover:text-white hover:border-slate-500'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-10">
        {totalMatches === 0 ? (
          <div className="rounded-2xl border border-[#334155] bg-[#111827] px-6 py-12 text-center space-y-3">
            <p className="text-sm font-semibold text-slate-200">
              No heroes or monkeys match “{query}”.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setActiveFilter('all');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/50 bg-cyan-500/15 px-3.5 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 cursor-pointer"
            >
              Clear search
            </button>
          </div>
        ) : (
          <>
            {filteredHeroes.length > 0 && (
              <section
                aria-labelledby="heroes-heading"
                data-testid="heroes-section"
                className="space-y-4"
              >
                <div className="flex items-center gap-2.5">
                  <h2
                    id="heroes-heading"
                    className="text-xl font-bold tracking-tight text-slate-50"
                  >
                    Heroes
                  </h2>
                  <span className="rounded-full border border-rose-500/40 bg-rose-500/15 px-2.5 py-0.5 text-xs font-semibold text-rose-200 tabular-nums">
                    {filteredHeroes.length}
                  </span>
                </div>

                <div
                  data-testid="heroes-grid"
                  className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5"
                >
                  {filteredHeroes.map((hero) => (
                    <TowerCard
                      key={hero.id}
                      entity={hero}
                      synergyCount={synergyCounts.get(hero.id) ?? 0}
                      onSelect={onSelectEntity}
                    />
                  ))}
                </div>
              </section>
            )}

            {filteredTowers.length > 0 && (
              <section
                aria-labelledby="monkeys-heading"
                data-testid="monkeys-section"
                className="space-y-4"
              >
                <div className="flex items-center gap-2.5">
                  <h2
                    id="monkeys-heading"
                    className="text-xl font-bold tracking-tight text-slate-50"
                  >
                    Monkeys
                  </h2>
                  <span className="rounded-full border border-blue-500/40 bg-blue-500/15 px-2.5 py-0.5 text-xs font-semibold text-blue-200 tabular-nums">
                    {filteredTowers.length}
                  </span>
                </div>

                <div
                  data-testid="monkeys-grid"
                  className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5"
                >
                  {filteredTowers.map((tower) => (
                    <TowerCard
                      key={tower.id}
                      entity={tower}
                      synergyCount={synergyCounts.get(tower.id) ?? 0}
                      onSelect={onSelectEntity}
                    />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
