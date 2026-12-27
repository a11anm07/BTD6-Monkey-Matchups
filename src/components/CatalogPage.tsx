import { useEffect, useMemo, useRef } from 'react';
import {
  ArrowDownAZ,
  ChevronDown,
  Crosshair,
  Crown,
  Grid2X2,
  Heart,
  LayoutGrid,
  List,
  Search,
  SearchX,
  Shield,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { HEROES, TOWERS } from '../data';
import type { HeroNode, TowerCategory, TowerNode } from '../data/types';
import { getEntitySynergyCount } from '../engine/synergyEngine';
import { TowerCard } from './TowerCard';

const filters = [
  ['all', 'All', LayoutGrid, 'currentColor'],
  ['hero', 'Heroes', Crown, '#e4880d'],
  ['Primary', 'Primary', Crosshair, '#3083e9'],
  ['Military', 'Military', Shield, '#4d9944'],
  ['Magic', 'Magic', Sparkles, '#9651dd'],
  ['Support', 'Support', Wrench, '#dd6736'],
] as const;

export interface CatalogOptions {
  query: string;
  category: 'all' | 'hero' | TowerCategory;
  sort: 'name' | 'cost' | 'synergies';
  view: 'grid' | 'list';
  favoritesOnly: boolean;
}

export const defaultOptions: CatalogOptions = {
  query: '',
  category: 'all',
  sort: 'name',
  view: 'grid',
  favoritesOnly: false,
};

interface CatalogPageProps {
  chimpsMode: boolean;
  options: CatalogOptions;
  onChange: (options: CatalogOptions) => void;
  favorites: string[];
  favoriteSet?: ReadonlySet<string>;
  onFavorite: (id: string) => void;
  onSelectEntity: (id: string) => void;
}

// Precompute normalized searchable text & name sort rank once for all heroes/towers
const SEARCH_TEXT_BY_ID = new Map<string, string>();
const NAME_RANK_BY_ID = new Map<string, number>();

function buildCatalogIndex() {
  if (SEARCH_TEXT_BY_ID.size > 0) return;
  const all: Array<HeroNode | TowerNode> = [...HEROES, ...TOWERS];
  const sorted = all.slice().sort((a, b) => a.name.localeCompare(b.name));
  for (let i = 0; i < sorted.length; i += 1) {
    const entity = sorted[i];
    NAME_RANK_BY_ID.set(entity.id, i);
    const type = entity.nodeType === 'hero' ? 'hero' : entity.category;
    const fields = [entity.name, entity.summary, type, ...entity.roles];
    if (entity.nodeType === 'tower' && entity.paragonName) fields.push(entity.paragonName);
    SEARCH_TEXT_BY_ID.set(
      entity.id,
      fields.join('\0').toLowerCase().replaceAll('-', ' '),
    );
  }
}

function filterAndSortEntities(
  entities: readonly (HeroNode | TowerNode)[],
  term: string,
  category: CatalogOptions['category'],
  sort: CatalogOptions['sort'],
  favoritesOnly: boolean,
  favSet: ReadonlySet<string>,
  chimpsMode: boolean,
): Array<HeroNode | TowerNode> {
  buildCatalogIndex();
  const filtered: Array<HeroNode | TowerNode> = [];
  for (let i = 0; i < entities.length; i += 1) {
    const entity = entities[i];
    if (favoritesOnly && !favSet.has(entity.id)) continue;
    const type = entity.nodeType === 'hero' ? 'hero' : entity.category;
    if (category !== 'all' && type !== category) continue;
    if (term.length > 0 && !(SEARCH_TEXT_BY_ID.get(entity.id)?.includes(term) ?? false)) {
      continue;
    }
    filtered.push(entity);
  }

  filtered.sort((a, b) => {
    if (sort === 'cost' && a.baseCost !== b.baseCost) return a.baseCost - b.baseCost;
    if (sort === 'synergies') {
      const diff =
        getEntitySynergyCount(b.id, chimpsMode) -
        getEntitySynergyCount(a.id, chimpsMode);
      if (diff !== 0) return diff;
    }
    return (NAME_RANK_BY_ID.get(a.id) ?? 0) - (NAME_RANK_BY_ID.get(b.id) ?? 0);
  });

  return filtered;
}

export function CatalogPage({
  chimpsMode,
  options,
  onChange,
  favorites,
  favoriteSet,
  onFavorite,
  onSelectEntity,
}: CatalogPageProps) {
  const { query, category, sort, view, favoritesOnly } = options;
  const search = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function focusSearch(e: KeyboardEvent) {
      if (
        e.key !== '/' ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        document.querySelector('dialog[open]')
      )
        return;
      if (
        e.target instanceof HTMLElement &&
        (e.target.isContentEditable || e.target.matches('input, textarea, select'))
      )
        return;
      e.preventDefault();
      search.current?.focus();
    }
    window.addEventListener('keydown', focusSearch);
    return () => window.removeEventListener('keydown', focusSearch);
  }, []);

  const favSet = useMemo(
    () => favoriteSet ?? new Set(favorites),
    [favoriteSet, favorites],
  );

  const term = query.trim().toLowerCase().replaceAll('-', ' ');

  // Only recompute filtered/sorted lists when relevant filter/sort inputs actually change
  const effectiveFavSet = favoritesOnly ? favSet : null;
  const effectiveChimps = sort === 'synergies' ? chimpsMode : false;

  const groups = useMemo(() => {
    const activeFavs = effectiveFavSet ?? favSet;
    return [
      {
        id: 'heroes',
        label: 'Heroes',
        icon: Crown,
        entries: filterAndSortEntities(
          HEROES,
          term,
          category,
          sort,
          favoritesOnly,
          activeFavs,
          effectiveChimps,
        ),
      },
      {
        id: 'monkeys',
        label: 'Monkeys',
        icon: Crosshair,
        entries: filterAndSortEntities(
          TOWERS,
          term,
          category,
          sort,
          favoritesOnly,
          activeFavs,
          effectiveChimps,
        ),
      },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [term, category, sort, favoritesOnly, effectiveFavSet, effectiveChimps]);

  const total = groups[0].entries.length + groups[1].entries.length;
  const noFavorites = favoritesOnly && favorites.length === 0;
  const clearSearch = () => {
    onChange({ ...options, query: '' });
    search.current?.focus();
  };

  return (
    <main className="wrap catalog">
      <section className="banner">
        <h1>{favoritesOnly ? 'Favorites' : 'Heroes & Monkeys'}</h1>
        <p>Explore synergies, upgrades, and Monkey Knowledge.</p>
        <div className="search-field">
          <Search size={21} />
          <input
            ref={search}
            id="catalog-search"
            name="catalog-search"
            aria-label="Search heroes or monkeys"
            placeholder="Search heroes or monkeys..."
            value={query}
            onChange={(e) => onChange({ ...options, query: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Escape') clearSearch();
            }}
          />
          {query ? (
            <button className="icon-button" onClick={clearSearch} aria-label="Clear search">
              <X size={18} />
            </button>
          ) : (
            <kbd>/</kbd>
          )}
        </div>
      </section>
      <div className="catalog-tools">
        <div className="filters" role="group" aria-label="Filter by type or category">
          {filters.map(([id, label, Icon, color]) => (
            <button
              key={id}
              aria-pressed={category === id}
              onClick={() => onChange({ ...options, category: id })}
            >
              <Icon size={17} color={category === id ? 'currentColor' : color} strokeWidth={2.5} />
              {label}
            </button>
          ))}
        </div>
        <div className="display-tools">
          <label className="sort">
            <ArrowDownAZ size={18} />
            <select
              aria-label="Sort within groups"
              value={sort}
              onChange={(e) =>
                onChange({ ...options, sort: e.target.value as CatalogOptions['sort'] })
              }
            >
              <option value="name">Name A–Z</option>
              <option value="cost">Lowest cost</option>
              <option value="synergies">Most synergies</option>
            </select>
            <ChevronDown size={16} />
          </label>
          <div className="view-switch" role="group" aria-label="Display">
            <button
              aria-label="Grid view"
              aria-pressed={view === 'grid'}
              onClick={() => onChange({ ...options, view: 'grid' })}
            >
              <Grid2X2 size={18} />
            </button>
            <button
              aria-label="List view"
              aria-pressed={view === 'list'}
              onClick={() => onChange({ ...options, view: 'list' })}
            >
              <List size={20} />
            </button>
          </div>
        </div>
      </div>
      <span role="status" className="sr-only">
        {total} results
      </span>
      {groups.map(
        ({ id, label, icon: Icon, entries }) =>
          entries.length > 0 && (
            <section key={id} className="group-section" data-testid={id + '-section'}>
              <h2>
                <Icon size={25} strokeWidth={2.25} />
                {label}
                <span className="count">{entries.length}</span>
              </h2>
              <div className={'entries ' + view + '-view'} data-testid={id + '-grid'}>
                {entries.map((entity) => (
                  <TowerCard
                    key={entity.id}
                    entity={entity}
                    synergyCount={getEntitySynergyCount(entity.id, chimpsMode)}
                    favorite={favSet.has(entity.id)}
                    onFavorite={onFavorite}
                    onSelect={onSelectEntity}
                  />
                ))}
              </div>
            </section>
          ),
      )}
      {!total && (
        <section className="empty">
          {noFavorites ? <Heart size={32} /> : <SearchX size={32} />}
          <h2>{noFavorites ? 'No favorites yet' : 'No matches found'}</h2>
          <p>
            {noFavorites
              ? 'Select the heart on a hero or monkey to save it here.'
              : 'Try another name or category.'}
          </p>
          <button className="action" onClick={() => onChange({ ...defaultOptions, view, sort })}>
            {favoritesOnly ? 'Browse all heroes and monkeys' : 'Clear filters'}
          </button>
        </section>
      )}
    </main>
  );
}
