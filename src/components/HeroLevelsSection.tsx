import { Sparkles } from 'lucide-react';
import type { HeroNode } from '../data/types';

interface HeroLevelsSectionProps {
  hero: HeroNode;
}

export function HeroLevelsSection({ hero }: HeroLevelsSectionProps) {
  const highlightLevels = new Set(
    hero.synergyHighlights.map((item) => item.level),
  );
  const milestoneLevels = new Set([3, 10, 20]);

  return (
    <section
      aria-labelledby="hero-levels-heading"
      data-testid="hero-levels-section"
      className="space-y-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-1">
          <h2
            id="hero-levels-heading"
            className="text-xl font-bold tracking-tight text-slate-50"
          >
            Levels 1–20
          </h2>
          <p className="text-xs sm:text-sm text-slate-400">
            XP speed: <span className="font-semibold text-slate-200">{hero.xpSpeed}</span>
            {' · '}Complete level progression and synergy milestones.
          </p>
        </div>
      </div>

      {hero.synergyHighlights.length > 0 && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/5 p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-rose-300">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Key Synergy Milestones</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {hero.synergyHighlights.map((item) => (
              <div
                key={`${item.level}-${item.effect}`}
                className="flex items-start gap-2.5 rounded-xl border border-[#334155] bg-[#111827] px-3 py-2.5"
              >
                <span className="shrink-0 rounded-md border border-rose-500/45 bg-rose-500/15 px-2 py-0.5 text-xs font-bold text-rose-200 tabular-nums">
                  Lv. {item.level}
                </span>
                <p className="text-xs text-slate-200 leading-relaxed">
                  {item.effect}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {hero.levels.length === 0 ? (
        <div className="rounded-2xl border border-[#334155] bg-[#111827] p-6 text-sm text-slate-400">
          Detailed level descriptions have not been loaded for {hero.name} yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {hero.levels.map((entry) => {
            const isSynergy = highlightLevels.has(entry.level);
            const isMilestone = milestoneLevels.has(entry.level);
            const cardBorder = isSynergy
              ? 'border-rose-500/45 bg-[#151c2e]'
              : isMilestone
                ? 'border-amber-500/40 bg-[#141c2c]'
                : 'border-[#334155] bg-[#111827]';
            const badgeClass = isSynergy
              ? 'border-rose-400/60 bg-rose-500/20 text-rose-100'
              : isMilestone
                ? 'border-amber-400/60 bg-amber-500/15 text-amber-200'
                : 'border-[#334155] bg-[#1E293B] text-slate-200';

            return (
              <div
                key={entry.level}
                data-testid={`hero-level-${entry.level}`}
                className={`flex items-start gap-3 rounded-xl border p-3.5 ${cardBorder}`}
              >
                <span
                  className={`shrink-0 rounded-lg border px-2.5 py-1 text-xs font-bold tabular-nums min-w-[56px] text-center ${badgeClass}`}
                >
                  Lv. {entry.level}
                </span>
                <p className="text-xs sm:text-[13px] text-slate-200 leading-relaxed">
                  {entry.description}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
