import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import {
  ArrowDownAZ,
  ArrowRight,
  ChartNoAxesCombined,
  ChevronDown,
  Grid2X2,
  Heart,
  List,
  Search,
  SearchX,
  X,
} from 'lucide-react';
import { HEROES, TOWERS } from '../data/catalog';
import type { CatalogEntity } from '../data/catalog';
import type { TowerCategory } from '../data/types';
import { portraitSources } from './EntityPortrait';
import { TowerCard } from './TowerCard';

const bannerImages = [
  '/images/heroes/adora.webp',
  '/images/towers/dart-monkey.webp',
  '/images/towers/monkey-buccaneer.webp',
];

const filters = [
  ['all', 'All'],
  ['hero', 'Heroes'],
  ['Primary', 'Primary'],
  ['Military', 'Military'],
  ['Magic', 'Magic'],
  ['Support', 'Support'],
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
  const sorted = [...HEROES, ...TOWERS].sort((a, b) => a.name.localeCompare(b.name));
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

function synergyCount(entity: CatalogEntity, chimpsMode: boolean) {
  return chimpsMode ? entity.chimpsSynergyCount : entity.synergyCount;
}

function filterAndSortEntities(
  entities: readonly CatalogEntity[],
  term: string,
  category: CatalogOptions['category'],
  sort: CatalogOptions['sort'],
  favoritesOnly: boolean,
  favSet: ReadonlySet<string>,
  chimpsMode: boolean,
): CatalogEntity[] {
  buildCatalogIndex();
  const filtered: CatalogEntity[] = [];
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
      const diff = synergyCount(b, chimpsMode) - synergyCount(a, chimpsMode);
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
  const catalog = useRef<HTMLElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const emptyAction = useRef<HTMLButtonElement>(null);
  const focusAfterRemoval = useRef<HTMLButtonElement | null | undefined>(undefined);

  useEffect(() => {
    function focusSearch(e: KeyboardEvent) {
      if (
        (e.key !== '/' && e.code !== 'Slash') ||
        !e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        e.defaultPrevented ||
        e.isComposing ||
        e.getModifierState('AltGraph') ||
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

  const handleFavorite = useCallback((id: string, button: HTMLButtonElement) => {
    if (favoritesOnly && catalog.current) {
      const buttons = Array.from(catalog.current.querySelectorAll<HTMLButtonElement>('.favorite'));
      const index = buttons.indexOf(button);
      if (index >= 0) focusAfterRemoval.current = buttons[index + 1] ?? buttons[index - 1] ?? null;
    }
    onFavorite(id);
  }, [favoritesOnly, onFavorite]);

  useLayoutEffect(() => {
    if (focusAfterRemoval.current === undefined) return;
    const next = focusAfterRemoval.current;
    focusAfterRemoval.current = undefined;
    (next?.isConnected ? next : emptyAction.current ?? search.current)?.focus();
  }, [favorites]);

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
    <main className="wrap catalog" ref={catalog}>
      <section className="banner" data-favorites={favoritesOnly}>
        <div className="banner-copy">
          <h1 id="page-heading" tabIndex={-1}>{favoritesOnly ? 'Favorites' : 'Heroes & Monkeys'}</h1>
          <p>{favoritesOnly ? 'Heroes and monkeys saved on this device.' : 'Explore synergies, upgrades, and Monkey Knowledge.'}</p>
          <a className="round-link" href="#/rounds">
            <ChartNoAxesCombined size={20} aria-hidden="true" />
            Round threat timeline
            <ArrowRight size={18} aria-hidden="true" />
          </a>
          <div className="search-field">
            <Search size={21} />
            <input
              ref={search}
              id="catalog-search"
              name="catalog-search"
              aria-label="Search heroes or monkeys"
              aria-keyshortcuts="Alt+/"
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
              <kbd>Alt + /</kbd>
            )}
          </div>
        </div>
        {!favoritesOnly && (
          <div className="banner-art" aria-hidden="true">
            {bannerImages.map(path => (
              <img key={path} src={path} srcSet={portraitSources(path)} alt="" loading="lazy" />
            ))}
          </div>
        )}
      </section>
      <div className="catalog-tools">
        <div className="filters" role="group" aria-label="Filter by type or category">
          {filters.map(([id, label]) => (
            <button
              key={id}
              aria-pressed={category === id}
              onClick={() => onChange({ ...options, category: id })}
            >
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
        ({ id, label, entries }) =>
          entries.length > 0 && (
            <section key={id} className="group-section" data-testid={id + '-section'}>
              <h2>
                {label}
                <span className="count">{entries.length}</span>
              </h2>
              <div className={'entries ' + view + '-view'} data-testid={id + '-grid'}>
                {entries.map((entity) => (
                  <TowerCard
                    key={entity.id}
                    entity={entity}
                    synergyCount={synergyCount(entity, chimpsMode)}
                    favorite={favSet.has(entity.id)}
                    onFavorite={handleFavorite}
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
          <button
            className="action"
            ref={emptyAction}
            onClick={() => {
              onChange({ ...defaultOptions, view, sort });
              search.current?.focus();
            }}
          >
            {favoritesOnly ? 'Browse all heroes and monkeys' : 'Clear filters'}
          </button>
        </section>
      )}
    </main>
  );
}
