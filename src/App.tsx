import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { preloadDetails } from './data/loadDetails';
import { getCatalogEntity } from './data/catalog';
import { RoundTimeline } from './components/RoundTimeline';
import { CatalogPage, defaultOptions } from './components/CatalogPage';
import { EntityDetailPage } from './components/EntityDetailPage';
import { SiteFooter, SiteHeader } from './components/SiteChrome';
import { catalogHref, entityHref } from './navigation';

export function currentEntity() {
  const id = window.location.hash.match(/^#\/entity\/(.+)$/)?.[1];
  if (!id) return;
  try {
    return getCatalogEntity(decodeURIComponent(id));
  } catch {
    // Malformed links open the catalog.
  }
}

// Native hash links create entries without state. Tag each entry once so
// Back and Forward preserve whether Escape can safely stay in the app.
function markEntry(hasAppBack: boolean) {
  if (history.state?.atlasBack === undefined) {
    history.replaceState({ ...history.state, atlasBack: hasAppBack }, '');
  }
}

const storageKey = 'atlas.favorites';
function readFavorites(): string[] {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    if (Array.isArray(ids)) return ids.filter((id) => typeof id === 'string' && getCatalogEntity(id));
  } catch {
    // The catalog also works with storage disabled.
  }
  return [];
}

export default function App() {
  const [selectedRound, selectRound] = useState(40);
  const [timeline, setTimeline] = useState(window.location.hash === '#/rounds');
  const [entity, setEntity] = useState(currentEntity);
  const [chimpsMode, setChimpsMode] = useState(false);
  const [options, setOptions] = useState(defaultOptions);
  const [favorites, setFavorites] = useState(readFavorites);
  const catalogScroll = useRef(0);
  const catalogOrigin = useRef<string | null>(null);
  const previousEntity = useRef(entity);
  const entityRef = useRef(entity);
  entityRef.current = entity;

  const favoriteSet = useMemo(() => new Set(favorites), [favorites]);

  useEffect(() => {
    markEntry(false);
    const sync = () => {
      markEntry(true);
      const showTimeline = window.location.hash === '#/rounds';
      if (showTimeline) {
        catalogOrigin.current = null;
        catalogScroll.current = 0;
      }
      setTimeline(showTimeline);
      setEntity(currentEntity());
    };
    const goBack = (event: KeyboardEvent) => {
      if (
        event.key !== 'Escape' || event.defaultPrevented || event.repeat || event.isComposing ||
        event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        document.querySelector('dialog[open], [aria-modal="true"]') ||
        (event.target instanceof HTMLElement &&
          (event.target.isContentEditable || event.target.matches('input, textarea, select'))) ||
        (window.location.hash !== '#/rounds' && !currentEntity())
      ) return;

      event.preventDefault();
      if (history.state?.atlasBack) {
        history.back();
      } else {
        // A direct link has no known in-app predecessor.
        history.replaceState(history.state, '', catalogHref);
        sync();
      }
    };
    window.addEventListener('hashchange', sync);
    window.addEventListener('keydown', goBack);
    return () => {
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('keydown', goBack);
    };
  }, []);

  useLayoutEffect(() => {
    document.title = timeline ? 'Round threat timeline · Monkey Matchups' : entity ? entity.name + ' · Monkey Matchups' : 'Monkey Matchups';
    window.scrollTo({ top: timeline || entity ? 0 : catalogScroll.current });
    if (timeline || previousEntity.current !== entity) {
      const origin = !timeline && !entity && catalogOrigin.current
        ? document.getElementById('catalog-card-' + catalogOrigin.current)
        : null;
      if (origin) origin.focus();
      else document.getElementById('page-heading')?.focus({ preventScroll: true });
      previousEntity.current = entity;
    }
  }, [entity, timeline]);

  const openEntity = useCallback((id: string) => {
    if (!entityRef.current) {
      catalogScroll.current = window.scrollY;
      catalogOrigin.current = id;
    }
    preloadDetails(id);
    window.location.hash = entityHref(id);
    markEntry(true);
    setEntity(currentEntity());
  }, []);

  const browse = useCallback(() => {
    if (window.location.hash === '#/rounds' || entityRef.current) window.location.hash = catalogHref;
    setEntity(undefined);
  }, []);

  const showCatalog = useCallback(
    (favoritesOnly: boolean) => {
      catalogScroll.current = 0;
      catalogOrigin.current = null;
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
    catalogOrigin.current = null;
    const isDetail = Boolean(entityRef.current) || window.location.hash === '#/rounds';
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
        favoritesOnly={!timeline && !entity && options.favoritesOnly}
        onFavorites={handleFavorites}
      />
      {timeline ? <RoundTimeline selected={selectedRound} select={selectRound} /> : entity ? (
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
