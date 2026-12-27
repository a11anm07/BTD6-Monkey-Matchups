import { memo, useState } from 'react';
import type { HeroNode, TowerNode } from '../data/types';
import { getNodeMonogram } from './theme';

const colors: Record<string, string> = {
  'admiral-brickell': '#94d8ff',
  adora: '#ffda7b',
  benjamin: '#93e7bb',
  'captain-churchill': '#bbdb8b',
  corvus: '#c0a5fa',
  'dan-d-monke': '#ffae98',
  etienne: '#94e3f1',
  ezili: '#d8a7f4',
  geraldo: '#ffcf90',
  gwendolin: '#ff9c7e',
  'obyn-greenfoot': '#80ddba',
  'pat-fusty': '#ffc391',
  psi: '#c5b1ff',
  quincy: '#98c8ff',
  rosalia: '#ffb699',
  sauda: '#95daee',
  silas: '#b2d6ff',
  'striker-jones': '#bddc90',
  Primary: '#9dd8ff',
  Military: '#b7df9a',
  Magic: '#ceb7fc',
  Support: '#ffda85',
};

export const EntityPortrait = memo(function EntityPortrait({
  entity,
}: {
  entity:
    | Pick<HeroNode, 'id' | 'nodeType' | 'name' | 'imagePath'>
    | Pick<TowerNode, 'id' | 'nodeType' | 'name' | 'imagePath' | 'category'>;
}) {
  const [failed, setFailed] = useState(false);
  const color = colors[entity.nodeType === 'tower' ? entity.category : entity.id.split(':')[1]];
  return (
    <span className="portrait" style={{ backgroundColor: color }} aria-hidden="true">
      {entity.imagePath && !failed ? (
        <img src={entity.imagePath} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />
      ) : (
        getNodeMonogram(entity.name)
      )}
    </span>
  );
});
