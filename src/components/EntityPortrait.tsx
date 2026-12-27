import { memo, useState } from 'react';
import type { HeroNode, TowerNode } from '../data/types';
import { getNodeMonogram } from './theme';

// Native lazy loading can request almost the entire grid on a fast connection.
// Share one observer and fetch portraits just ahead of the viewport.
const waiting = new WeakMap<Element, () => void>();
const observer = typeof IntersectionObserver === 'undefined' ? null :
  new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      waiting.get(entry.target)?.();
      observer?.unobserve(entry.target);
      waiting.delete(entry.target);
    }
  }, { rootMargin: '180px 0px' });

export function portraitSources(path: string) {
  return `/thumbs/160${path} 1x, /thumbs/256${path} 2x, ${path} 3x`;
}

export const EntityPortrait = memo(function EntityPortrait({
  entity,
  compact = false,
}: {
  compact?: boolean;
  entity:
    | Pick<HeroNode, 'id' | 'nodeType' | 'name' | 'imagePath'>
    | Pick<TowerNode, 'id' | 'nodeType' | 'name' | 'imagePath' | 'category'>;
}) {
  const [nearby, setNearby] = useState(!compact || !observer);
  function observe(element: HTMLSpanElement | null) {
    if (!observer || !element || nearby) return;
    waiting.set(element, () => setNearby(true));
    observer.observe(element);
    return () => {
      observer.unobserve(element);
      waiting.delete(element);
    };
  }
  const [failed, setFailed] = useState(false);
  const category = entity.nodeType === 'tower' ? entity.category : 'Hero';
  return (
    <span ref={observe} className="portrait" data-category={category} aria-hidden="true">
      {!nearby ? null : entity.imagePath && !failed ? (
        <img
          src={entity.imagePath}
          srcSet={compact ? portraitSources(entity.imagePath) : undefined}
          alt=""
          decoding="async"
          onError={() => setFailed(true)}
        />
      ) : (
        getNodeMonogram(entity.name)
      )}
    </span>
  );
});
