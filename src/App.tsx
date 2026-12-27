import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { getNodeById } from './data';
import { CatalogPage, defaultOptions } from './components/CatalogPage';
import { EntityDetailPage } from './components/EntityDetailPage';
import { SiteFooter, SiteHeader } from './components/SiteChrome';

function currentEntity() {
  const id = window.location.hash.match(/^#\/entity\/(.+)$/)?.[1];
  if (!id) return;
  try {
    const node = getNodeById(decodeURIComponent(id));
    if (node && node.nodeType !== 'mk') return node;
  } catch {
    // Malformed links open the catalog.
  }
}

const storageKey = 'atlas.favorites';
function readFavorites(): string[] {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    if (Array.isArray(ids)) return ids.filter((id) => typeof id === 'string' && getNodeById(id));
  } catch {
    // The catalog also works with storage disabled.
  }
  return [];
}

export default function App() {
  const [entity, setEntity] = useState(currentEntity);
  const [chimpsMode, setChimpsMode] = useState(false);
  const [options, setOptions] = useState(defaultOptions);
  const [favorites, setFavorites] = useState(readFavorites);
  const catalogScroll = useRef(0);
  const entityRef = useRef(entity);
  entityRef.current = entity;

  const favoriteSet = useMemo(() => new Set(favorites), [favorites]);

  useEffect(() => {
    const sync = () => setEntity(currentEntity());
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);

  useLayoutEffect(() => {
    document.title = entity ? entity.name + ' · Monkey Matchups' : 'Monkey Matchups';
    window.scrollTo({ top: entity ? 0 : catalogScroll.current });
  }, [entity]);

  const openEntity = useCallback((id: string) => {
    if (!entityRef.current) catalogScroll.current = window.scrollY;
    window.location.hash = '#/entity/' + encodeURIComponent(id);
    setEntity(currentEntity());
  }, []);

  const browse = useCallback(() => {
    if (entityRef.current) window.location.hash = '#/';
    setEntity(undefined);
  }, []);

  const showCatalog = useCallback(
    (favoritesOnly: boolean) => {
      catalogScroll.current = 0;
      setOptions((prev) => ({ ...prev, query: '', category: 'all', favoritesOnly }));
      browse();
      window.scrollTo({ top: 0 });
    },
    [browse],
  );

  const toggleFavorite = useCallback((id: string) => {
    setFavorites((prev) => {
      const next = prev.includes(id)
        ? prev.filter((item) => item !== id)
        : [...prev, id];
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // Keep favorites in memory for this session.
      }
      return next;
    });
  }, []);

  const toggleChimps = useCallback(() => setChimpsMode((value) => !value), []);
  const handleBrandClick = useCallback(() => showCatalog(false), [showCatalog]);
  const handleFavorites = useCallback(() => {
    catalogScroll.current = 0;
    const isDetail = Boolean(entityRef.current);
    setOptions((prev) => ({
      ...prev,
      query: '',
      category: 'all',
      favoritesOnly: isDetail || !prev.favoritesOnly,
    }));
    browse();
    window.scrollTo({ top: 0 });
  }, [browse]);

  const handleEntityFavorite = useCallback(() => {
    if (entityRef.current) toggleFavorite(entityRef.current.id);
  }, [toggleFavorite]);

  return (
    <>
      <SiteHeader
        chimpsMode={chimpsMode}
        onToggleChimps={toggleChimps}
        onBrandClick={handleBrandClick}
        favoritesOnly={!entity && options.favoritesOnly}
        onFavorites={handleFavorites}
      />
      {entity ? (
        <EntityDetailPage
          key={entity.id}
          entity={entity}
          chimpsMode={chimpsMode}
          onBack={browse}
          onNavigateEntity={openEntity}
          favorite={favoriteSet.has(entity.id)}
          onFavorite={handleEntityFavorite}
        />
      ) : (
        <CatalogPage
          options={options}
          onChange={setOptions}
          favorites={favorites}
          favoriteSet={favoriteSet}
          onFavorite={toggleFavorite}
          chimpsMode={chimpsMode}
          onSelectEntity={openEntity}
        />
      )}
      <SiteFooter />
    </>
  );
}
