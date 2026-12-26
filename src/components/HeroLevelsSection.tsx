import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import type { HeroNode } from '../data/types';

export function HeroLevelsSection({ hero }: { hero: HeroNode }) {
  const [highlightsOnly, setHighlightsOnly] = useState(false);
  return (
    <section
      tabIndex={-1}
      id="progression"
      aria-labelledby="levels-heading"
      data-testid="hero-levels-section"
      className="panel"
    >
      <div className="spread panel-title">
        <h2 id="levels-heading">Hero levels</h2>
        {hero.synergyHighlights.length > 0 && (
          <button
            className="chip"
            aria-pressed={highlightsOnly}
            onClick={() => setHighlightsOnly(!highlightsOnly)}
          >
            <Sparkles size={16} />
            Synergy milestones only
          </button>
        )}
      </div>
      <ol className="levels">
        {hero.levels.map((entry) => {
          const highlights = hero.synergyHighlights.filter((item) => item.level === entry.level);
          if (highlightsOnly && !highlights.length) return null;
          return (
            <li key={entry.level} data-testid={`hero-level-${entry.level}`}>
              <b>Lv. {entry.level}</b>
              <div>
                {entry.description}
                {highlights.map(({ effect }) => (
                  <p key={effect}>
                    <Sparkles size={17} />
                    {effect}
                  </p>
                ))}
              </div>
            </li>
          );
        })}
      </ol>
      {!hero.levels.length && (
        <p className="panel-body">Level descriptions are unavailable for {hero.name}.</p>
      )}
    </section>
  );
}
