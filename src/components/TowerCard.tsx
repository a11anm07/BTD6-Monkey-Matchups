import type { HeroNode, TowerNode } from '../data/types';
import { EntityPortrait } from './EntityPortrait';
import {
  formatCash,
  getNodeAccentColor,
  getNodeBadgeClasses,
  getNodeCategoryLabel,
} from './theme';

interface TowerCardProps {
  entity: HeroNode | TowerNode;
  synergyCount: number;
  onSelect: (entityId: string) => void;
}

export function TowerCard({ entity, synergyCount, onSelect }: TowerCardProps) {
  const accent = getNodeAccentColor(entity);

  return (
    <button
      type="button"
      data-testid={`entity-card-${entity.id}`}
      data-entity-type={entity.nodeType}
      onClick={() => onSelect(entity.id)}
      className="group w-full text-left flex items-start gap-4 rounded-2xl border border-[#334155] bg-[#111827] p-4 transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#151f33] hover:shadow-xl focus:outline-none focus:ring-2 focus:ring-cyan-400/60 cursor-pointer"
      style={{
        ['--card-accent' as string]: accent,
      }}
    >
      <EntityPortrait
        imagePath={entity.imagePath}
        name={entity.name}
        size="card"
        accentColor={accent}
      />

      <div className="min-w-0 flex-1 flex flex-col gap-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <h3 className="text-base font-bold tracking-tight text-slate-50 leading-snug group-hover:text-white truncate">
              {entity.name}
            </h3>
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${getNodeBadgeClasses(entity)}`}
              >
                {getNodeCategoryLabel(entity)}
              </span>
              <span className="text-[11px] font-medium text-slate-400 tabular-nums">
                {synergyCount} synergies
              </span>
            </div>
          </div>

          <span
            data-testid={`entity-price-${entity.id}`}
            className="shrink-0 rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-sm font-bold text-amber-300 tabular-nums"
          >
            {formatCash(entity.baseCost)}
          </span>
        </div>

        <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed line-clamp-3">
          {entity.summary}
        </p>
      </div>
    </button>
  );
}
