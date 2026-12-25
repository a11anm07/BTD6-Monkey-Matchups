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
      className="yt-sheet"
    >
      <div className="px-5 py-5 sm:px-7 sm:py-6 border-b-2 border-[#1b2442] bg-[#fffdf7]">
        <h2
          id="hero-levels-heading"
          className="font-display text-[24px] sm:text-[28px] text-[#1b2442]"
        >
          Levels 1–20
        </h2>
        <p className="text-xs sm:text-sm font-medium text-[#586ba4] mt-1">
          XP speed:{' '}
          <span className="font-extrabold text-[#1b2442]">{hero.xpSpeed}</span>
          {' · '}Complete level progression and synergy milestones.
        </p>
      </div>

      {hero.synergyHighlights.length > 0 && (
        <div className="px-5 py-5 sm:px-7 border-b-2 border-[#1b2442] bg-[#fdebe6] space-y-3">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#1b2442]">
            <Sparkles className="w-4 h-4 text-[#f76c5e]" strokeWidth={2.4} />
            <span>Key Synergy Milestones</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {hero.synergyHighlights.map((item) => (
              <div
                key={`${item.level}-${item.effect}`}
                className="flex items-start gap-2.5 rounded-xl border-2 border-[#1b2442] bg-[#fffdf7] px-3.5 py-2.5"
              >
                <span className="shrink-0 rounded-full border-[1.5px] border-[#1b2442] bg-[#f76c5e] px-2.5 py-0.5 text-xs font-extrabold text-[#1b2442] tabular-nums">
                  Lv. {item.level}
                </span>
                <p className="text-xs font-medium text-[#1b2442] leading-relaxed">
                  {item.effect}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="p-5 sm:p-7 bg-[#fffdf7]">
        {hero.levels.length === 0 ? (
          <p className="text-sm font-medium text-[#586ba4]">
            Detailed level descriptions have not been loaded for {hero.name} yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {hero.levels.map((entry) => {
              const isSynergy = highlightLevels.has(entry.level);
              const isMilestone = milestoneLevels.has(entry.level);
              const cardStyle = isSynergy
                ? 'border-[#1b2442] bg-[#fdebe6]'
                : isMilestone
                  ? 'border-[#1b2442] bg-[#fbf0c8]'
                  : 'border-[#324376]/25 bg-[#fffdf7]';
              const badgeStyle = isSynergy
                ? 'border-[#1b2442] bg-[#f76c5e] text-[#1b2442]'
                : isMilestone
                  ? 'border-[#1b2442] bg-[#f5dd90] text-[#1b2442]'
                  : 'border-[#1b2442] bg-[#fffdf7] text-[#1b2442]';

              return (
                <div
                  key={entry.level}
                  data-testid={`hero-level-${entry.level}`}
                  className={`flex items-start gap-3 rounded-xl border-2 p-3.5 ${cardStyle}`}
                >
                  <span
                    className={`shrink-0 rounded-full border-[1.5px] px-2.5 py-0.5 text-xs font-extrabold tabular-nums min-w-[58px] text-center ${badgeStyle}`}
                  >
                    Lv. {entry.level}
                  </span>
                  <p className="text-xs sm:text-[13px] font-medium text-[#1b2442] leading-relaxed">
                    {entry.description}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
