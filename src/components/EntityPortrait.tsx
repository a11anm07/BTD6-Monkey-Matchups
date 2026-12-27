import { memo, useState } from 'react';
import type { HeroNode, TowerNode } from '../data/types';
import { getNodeMonogram } from './theme';

export const EntityPortrait = memo(function EntityPortrait({
  entity,
}: {
  entity:
    | Pick<HeroNode, 'id' | 'nodeType' | 'name' | 'imagePath'>
    | Pick<TowerNode, 'id' | 'nodeType' | 'name' | 'imagePath' | 'category'>;
}) {
  const [failed, setFailed] = useState(false);
  const category = entity.nodeType === 'tower' ? entity.category : 'Hero';
  return (
    <span className="portrait" data-category={category} aria-hidden="true">
      {entity.imagePath && !failed ? (
        <img src={entity.imagePath} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />
      ) : (
        getNodeMonogram(entity.name)
      )}
    </span>
  );
});
