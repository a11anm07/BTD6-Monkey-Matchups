import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Crosshair,
  HeartHandshake,
  LayoutGrid,
  Search,
  Sparkles,
  Swords,
  X,
} from 'lucide-react';
import { HEROES, SYNERGIES, TOWERS } from '../data';
import type { HeroNode, TowerCategory, TowerNode } from '../data/types';
import { SiteFooter, SiteHeader } from './SiteChrome';
import { TowerCard } from './TowerCard';

type CatalogFilter = 'all' | 'hero' | TowerCategory;

const CATEGORY_ORDER: Record<TowerCategory, number> = {
  Primary: 0,
  Military: 1,
  Magic: 2,
  Support: 3,
};

const FILTER_OPTIONS: Array<{
  id: CatalogFilter;
  label: string;
  gradient: string;
  activeGradient: string;
}> = [
  {
    id: 'all',
    label: 'All',
    gradient: 'linear-gradient(180deg, #32b8ff 0%, #1678d6 100%)',
    activeGradient: 'linear-gradient(180deg, #63d0ff 0%, #1c8cf0 100%)',
  },
  {
    id: 'hero',
    label: 'Heroes',
    gradient: 'linear-gradient(180deg, #ff7961 0%, #c92d20 100%)',
    activeGradient: 'linear-gradient(180deg, #ff9982 0%, #e03c2e 100%)',
  },
  {
    id: 'Primary',
    label: 'Primary',
    gradient: 'linear-gradient(180deg, #569dff 0%, #245cb5 100%)',
    activeGradient: 'linear-gradient(180deg, #77b2ff 0%, #2f70d6 100%)',
  },
  {
    id: 'Military',
    label: 'Military',
    gradient: 'linear-gradient(180deg, #4bcc6c 0%, #1f8a3e 100%)',
    activeGradient: 'linear-gradient(180deg, #6ae089 0%, #29a84d 100%)',
  },
  {
    id: 'Magic',
    label: 'Magic',
    gradient: 'linear-gradient(180deg, #b373ff 0%, #6b2ec4 100%)',
    activeGradient: 'linear-gradient(180deg, #c999ff 0%, #833ee8 100%)',
  },
  {
    id: 'Support',
    label: 'Support',
    gradient: 'linear-gradient(180deg, #ffde5c 0%, #d48b13 100%)',
    activeGradient: 'linear-gradient(180deg, #ffe885 0%, #e8a11c 100%)',
  },
];

function FilterIcon({ id }: { id: CatalogFilter }) {
  const props = {
    className: 'w-4 h-4 shrink-0 drop-shadow-[0_1px_1px_rgba(0,0,0,0.45)]',
    strokeWidth: 2.4,
    'aria-hidden': true as const,
  };
  switch (id) {
    case 'all':
      return <LayoutGrid {...props} />;
    case 'hero':
      return <Swords {...props} />;
    case 'Primary':
      return <Crosshair {...props} />;
    case 'Military':
      return (
        <svg
          viewBox="0 0 24 24"
          className="w-4 h-4 shrink-0 drop-shadow-[0_1px_1px_rgba(0,0,0,0.45)]"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
          aria-hidden="true"
        >
          <path d="M12 3l7 4v5c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V7l7-4z" />
        </svg>
      );
    case 'Magic':
      return <Sparkles {...props} />;
    case 'Support':
      return <HeartHandshake {...props} />;
  }
}

function SceneryBackdrop() {
  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full scale-[1.06] blur-[7px] opacity-90"
      >
        <defs>
          <linearGradient id="btd-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#146c8e" />
            <stop offset="48%" stopColor="#2ea1b8" />
            <stop offset="78%" stopColor="#48b28c" />
            <stop offset="100%" stopColor="#1c4e38" />
          </linearGradient>
          <radialGradient id="btd-sun-glow" cx="50%" cy="22%" r="48%">
            <stop offset="0%" stopColor="#fff2a8" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#2ea1b8" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="1440" height="900" fill="url(#btd-sky)" />
        <rect width="1440" height="900" fill="url(#btd-sun-glow)" />

        {/* Soft drifting clouds */}
        <g fill="#dff8ff" opacity="0.26">
          <ellipse cx="220" cy="140" rx="150" ry="44" />
          <ellipse cx="290" cy="126" rx="95" ry="38" />
          <ellipse cx="1160" cy="150" rx="180" ry="48" />
          <ellipse cx="1080" cy="134" rx="110" ry="38" />
          <ellipse cx="720" cy="96" rx="135" ry="34" />
        </g>

        {/* Distant hills & village silhouette */}
        <path
          d="M -60 600 Q 220 430 510 545 T 1060 510 T 1500 560 L 1500 920 L -60 920 Z"
          fill="#226e53"
        />
        <g fill="#8c6230" opacity="0.42">
          <rect x="655" y="425" width="90" height="125" rx="8" />
          <polygon points="635,432 700,368 765,432" fill="#a8432a" />
          <circle cx="700" cy="465" r="18" fill="#ffe085" opacity="0.55" />
        </g>
        <path
          d="M -80 680 Q 320 535 720 650 T 1520 615 L 1520 920 L -80 920 Z"
          fill="#297d42"
        />

        {/* Sunlit path vanishing into distance */}
        <path
          d="M 655 560 L 745 560 L 960 920 L 440 920 Z"
          fill="#c4ad7d"
          opacity="0.34"
        />

        {/* Foreground tropical silhouettes */}
        <g fill="#123d2d">
          <circle cx="90" cy="760" r="180" />
          <circle cx="240" cy="850" r="130" />
          <circle cx="1350" cy="770" r="190" />
          <circle cx="1180" cy="860" r="135" />
          <circle cx="40" cy="460" r="110" fill="#174c3e" opacity="0.7" />
          <circle cx="1410" cy="440" r="120" fill="#174c3e" opacity="0.7" />
        </g>
      </svg>
      <div className="absolute inset-0 bg-gradient-to-b from-[#0b2f40]/28 via-transparent to-[#092119]/42" />
    </div>
  );
}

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
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'SELECT' ||
          target.isContentEditable
        ) {
          return;
        }
      }
      e.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const cycleFilter = (delta: number) => {
    const idx = FILTER_OPTIONS.findIndex((o) => o.id === activeFilter);
    const nextIdx =
      (idx + delta + FILTER_OPTIONS.length) % FILTER_OPTIONS.length;
    setActiveFilter(FILTER_OPTIONS[nextIdx].id);
  };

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
    <div className="btd-front-shell relative min-h-screen flex flex-col overflow-x-clip">
      <SceneryBackdrop />

      <SiteHeader
        variant="btd"
        chimpsMode={chimpsMode}
        onToggleChimps={onToggleChimps}
      />

      <main className="relative z-10 flex-1 w-[min(1152px,92%)] mx-auto">
        <section className="pt-5 sm:pt-9 pb-2 text-center">
          <h1 className="btd-title uppercase text-[30px] sm:text-[46px] leading-[1.08] break-words mb-2">
            Pick a Monkey, Map Every Synergy
          </h1>
          <p className="text-[14px] sm:text-[18px] font-semibold text-[#eef8f4] drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)] tracking-[-0.01em] mb-5 sm:mb-7">
            Explore all 18 Heroes, 27 Monkeys, upgrades, and Monkey Knowledge links.
          </p>

          <div className="max-w-[660px] mx-auto">
            <div className="btd-search-bezel h-[56px] sm:h-[68px] rounded-full bg-[#fff9e8] px-4 sm:px-6 flex items-center gap-3 sm:gap-3.5">
              <Search
                className="w-5 h-5 sm:w-6 sm:h-6 text-[#4a2f0f] shrink-0"
                strokeWidth={2.6}
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                id="catalog-search"
                name="catalog-search"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search heroes or monkeys..."
                aria-label="Search heroes or monkeys"
                className="flex-1 min-w-0 bg-transparent border-0 text-[16px] sm:text-[19px] font-bold tracking-[-0.015em] text-[#2e1c0a] placeholder:text-[#7c613f] focus:outline-none"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className="grid place-items-center w-9 h-9 rounded-full text-[#3a230a] hover:bg-[#f2dfb0] transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" strokeWidth={2.6} />
                </button>
              ) : (
                <kbd className="hidden sm:inline-flex items-center justify-center rounded-lg border-2 border-[#a88246] bg-[#f7e8c1] px-2.5 py-0.5 font-mono text-[14px] font-extrabold text-[#4a2f0f] shrink-0">
                  /
                </kbd>
              )}
            </div>
          </div>

          {/* Category Filter Deck with BTD6 Yellow Arrows & Navigation Dots */}
          <div className="pt-6 sm:pt-7 flex flex-col items-center gap-3.5">
            <div className="flex items-center justify-center gap-2 sm:gap-3 max-w-full">
              <button
                type="button"
                aria-label="Previous category"
                onClick={() => cycleFilter(-1)}
                className="btd-glossy-btn shrink-0 grid place-items-center w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-gradient-to-b from-[#ffe96e] to-[#f0a513] text-[#2e1c0a] cursor-pointer"
              >
                <ChevronLeft
                  className="relative z-10 w-5 h-5 sm:w-6 sm:h-6 -ml-0.5"
                  strokeWidth={3.2}
                />
              </button>

              <div
                className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5"
                role="group"
                aria-label="Filter by type or category"
              >
                {FILTER_OPTIONS.map((opt) => {
                  const active = activeFilter === opt.id;
                  const isLightBg = opt.id === 'Support';
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setActiveFilter(opt.id)}
                      style={{
                        background: active ? opt.activeGradient : opt.gradient,
                        boxShadow: active
                          ? '0 0 0 2.5px #ffe46b, 0 0 14px rgba(255,228,107,0.65), 0 4px 0 #132138'
                          : undefined,
                      }}
                      className={`btd-glossy-btn inline-flex items-center justify-center gap-1.5 min-h-[38px] sm:min-h-[42px] px-3 sm:px-[17px] py-1.5 rounded-full text-[12px] sm:text-[14px] font-extrabold cursor-pointer ${
                        isLightBg ? 'text-[#2b1804]' : 'text-white'
                      } ${active ? 'scale-[1.05]' : 'opacity-92 hover:opacity-100'}`}
                    >
                      <span className="relative z-10 inline-flex items-center gap-1.5">
                        <FilterIcon id={opt.id} />
                        <span
                          className={
                            isLightBg
                              ? ''
                              : 'drop-shadow-[0_1px_1px_rgba(0,0,0,0.5)]'
                          }
                        >
                          {opt.label}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                aria-label="Next category"
                onClick={() => cycleFilter(1)}
                className="btd-glossy-btn shrink-0 grid place-items-center w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-gradient-to-b from-[#ffe96e] to-[#f0a513] text-[#2e1c0a] cursor-pointer"
              >
                <ChevronRight
                  className="relative z-10 w-5 h-5 sm:w-6 sm:h-6 ml-0.5"
                  strokeWidth={3.2}
                />
              </button>
            </div>

            {/* Bottom BTD6 Category Navigation Dots */}
            <div
              className="flex items-center justify-center gap-2"
              aria-label="Category quick dots"
            >
              {FILTER_OPTIONS.map((opt) => {
                const active = activeFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-label={`Show ${opt.label}`}
                    aria-pressed={active}
                    onClick={() => setActiveFilter(opt.id)}
                    className={`rounded-full transition-all duration-150 cursor-pointer ${
                      active
                        ? 'w-3.5 h-3.5 bg-[#32b2ff] ring-2 ring-[#9de0ff]/80 shadow-[0_0_8px_rgba(50,178,255,0.85)]'
                        : 'w-2.5 h-2.5 bg-[#0d1b38]/90 hover:bg-[#1e3a6e]'
                    }`}
                  />
                );
              })}
            </div>
          </div>
        </section>

        <div className="pt-8 sm:pt-11 space-y-12">
          {totalMatches === 0 ? (
            <div className="btd-level-card max-w-lg mx-auto px-6 py-9 text-center space-y-4">
              <p className="btd-card-title uppercase text-2xl">
                No Matches Found
              </p>
              <p className="text-sm font-bold text-[#3a230a]">
                No heroes or monkeys match “{query}”.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setActiveFilter('all');
                }}
                className="btd-glossy-btn inline-flex items-center gap-2 rounded-full bg-gradient-to-b from-[#ffe96e] to-[#f0a513] px-5 py-2.5 text-sm font-extrabold text-[#2e1c0a] cursor-pointer"
              >
                <span className="relative z-10">Clear search</span>
              </button>
            </div>
          ) : (
            <>
              {filteredHeroes.length > 0 && (
                <section
                  aria-labelledby="heroes-heading"
                  data-testid="heroes-section"
                  className="space-y-6"
                >
                  <div className="flex items-center gap-3">
                    <h2
                      id="heroes-heading"
                      className="btd-title uppercase text-[26px] sm:text-[34px]"
                    >
                      Heroes
                    </h2>
                    <span className="inline-flex items-center rounded-full border-2 border-white/90 bg-gradient-to-b from-[#ff7961] to-[#c92d20] px-3 py-0.5 text-xs font-extrabold text-white shadow-[0_0_0_2px_#132138,0_2px_0_#132138] tabular-nums">
                      {filteredHeroes.length}
                    </span>
                  </div>

                  <div
                    data-testid="heroes-grid"
                    className="grid grid-cols-2 lg:grid-cols-3 gap-x-3.5 gap-y-7 sm:gap-x-7 sm:gap-y-9"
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
                  className="space-y-6"
                >
                  <div className="flex items-center gap-3">
                    <h2
                      id="monkeys-heading"
                      className="btd-title uppercase text-[26px] sm:text-[34px]"
                    >
                      Monkeys
                    </h2>
                    <span className="inline-flex items-center rounded-full border-2 border-white/90 bg-gradient-to-b from-[#32b8ff] to-[#1678d6] px-3 py-0.5 text-xs font-extrabold text-white shadow-[0_0_0_2px_#132138,0_2px_0_#132138] tabular-nums">
                      {filteredTowers.length}
                    </span>
                  </div>

                  <div
                    data-testid="monkeys-grid"
                    className="grid grid-cols-2 lg:grid-cols-3 gap-x-3.5 gap-y-7 sm:gap-x-7 sm:gap-y-9"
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
        </div>
      </main>

      <SiteFooter variant="btd" />
    </div>
  );
}
