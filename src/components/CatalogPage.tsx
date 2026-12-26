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
import { HEROES, SYNERGIES, TOWERS } from '../data';
import type { HeroNode, TowerCategory, TowerNode } from '../data/types';
import { isEdgeAllowedInChimps } from '../engine/synergyEngine';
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
  onFavorite: (id: string) => void;
  onSelectEntity: (id: string) => void;
}

export function CatalogPage({
  chimpsMode,
  options,
  onChange,
  favorites,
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

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const edge of SYNERGIES) {
      if (chimpsMode && !isEdgeAllowedInChimps(edge)) continue;
      for (const id of new Set([edge.sourceId, edge.targetId])) {
        map.set(id, (map.get(id) ?? 0) + 1);
      }
    }
    return map;
  }, [chimpsMode]);

  const term = query.trim().toLowerCase().replaceAll('-', ' ');
  function results(entities: readonly (HeroNode | TowerNode)[]) {
    return entities
      .filter((entity) => {
        if (favoritesOnly && !favorites.includes(entity.id)) return false;
        const type = entity.nodeType === 'hero' ? 'hero' : entity.category;
        if (category !== 'all' && type !== category) return false;
        const fields = [entity.name, entity.summary, type, ...entity.roles];
        if (entity.nodeType === 'tower' && entity.paragonName) fields.push(entity.paragonName);
        return fields.some((field) => field.toLowerCase().replaceAll('-', ' ').includes(term));
      })
      .sort((a, b) => {
        if (sort === 'cost' && a.baseCost !== b.baseCost) return a.baseCost - b.baseCost;
        if (sort === 'synergies') {
          const diff = (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0);
          if (diff) return diff;
        }
        return a.name.localeCompare(b.name);
      });
  }

  const groups = [
    { id: 'heroes', label: 'Heroes', icon: Crown, entries: results(HEROES) },
    { id: 'monkeys', label: 'Monkeys', icon: Crosshair, entries: results(TOWERS) },
  ];
  const total = groups.reduce((sum, group) => sum + group.entries.length, 0);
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
                    synergyCount={counts.get(entity.id) ?? 0}
                    favorite={favorites.includes(entity.id)}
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
