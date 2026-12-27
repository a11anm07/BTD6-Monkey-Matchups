import { memo } from 'react';
import { BookOpen } from 'lucide-react';
import type { AnyNode, SynergyKind, SynergyStrength } from '../data/types';
import { SYNERGY_KIND_META, SYNERGY_STRENGTH_META } from './theme';

export const EntityBadge = memo(function EntityBadge({
  node,
}: {
  node: AnyNode;
  size?: 'sm';
}) {
  return (
    <span className="partner">
      {node.nodeType === 'mk' ? (
        <BookOpen size={17} />
      ) : (
        node.imagePath && <img src={node.imagePath} alt="" decoding="async" />
      )}
      {node.name}
    </span>
  );
});

export const StrengthBadge = memo(function StrengthBadge({
  strength,
}: {
  strength: SynergyStrength;
  size?: 'xs';
}) {
  const meta = SYNERGY_STRENGTH_META[strength];
  return (
    <span className="rank" data-rank={strength} title={meta.description}>
      {meta.label}
    </span>
  );
});

export const KindBadge = memo(function KindBadge({ kind }: { kind: SynergyKind }) {
  return <span className="kind">{SYNERGY_KIND_META[kind].label}</span>;
});
