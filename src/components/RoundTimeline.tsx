import { ArrowLeft, ChevronLeft, ChevronRight, TriangleAlert } from 'lucide-react';
import { bloonName, counters, rounds, superCeramicStart, threats } from '../data/rounds';
import { debuts } from '../data/bloonDebuts';
import { catalogHref, entityHref } from '../navigation';
import './rounds.css';

interface RoundTimelineProps {
  selected: number;
  select: (round: number) => void;
}

export function RoundTimeline({ selected, select }: RoundTimelineProps) {
  const round = rounds[selected - 1];
  const newBloons = debuts[selected - 1];
  return (
    <main className="wrap round-page">
      <a href={catalogHref}><ArrowLeft size={18} /> Back to catalog</a>
      <h1 id="page-heading" tabIndex={-1}>Round threat timeline</h1>
      <p>Standard rounds 1–100 · Select a round to plan your defense.</p>
      <div className="round-layout">
        <section aria-label="Standard rounds">
          <p className="round-key"><TriangleAlert size={18} /> Highlighted rounds introduce threats or heavy rushes.</p>
          <div className="round-grid">
            {rounds.map(({ round: n }) => (
              <button key={n} aria-pressed={selected === n}
                aria-label={['Round ' + n, threats[n]].filter(Boolean).join(', ')}
                title={threats[n]} data-threat={Boolean(threats[n])}
                onClick={() => select(n)}>{n}</button>
            ))}
          </div>
        </section>
        <section className="round-details" aria-label="Round details">
          <div className="round-controls">
            <button aria-label="Previous round" disabled={selected === 1} onClick={() => select(selected - 1)}><ChevronLeft /></button>
            <h2 aria-live="polite">Round {selected}</h2>
            <button aria-label="Next round" disabled={selected === 100} onClick={() => select(selected + 1)}><ChevronRight /></button>
          </div>
          {threats[selected] && <strong className="round-key"><TriangleAlert size={18} />{threats[selected]}</strong>}
          <h3>Incoming Bloons</h3>
          <ul className="round-bloons">
            {Object.entries(round.counts).map(([type, count]) =>
              <li key={type}>{count} × {bloonName(type, selected)}</li>)}
          </ul>
          {selected === superCeramicStart && (
            <p>From round {superCeramicStart}, all Ceramics become Super Ceramics, including those inside blimps. Their shells take 60 damage to break (120 if Fortified) and release one Rainbow.</p>
          )}
          {newBloons.length > 0 && (
            <section aria-label="First appearances">
              <h3>First appearances</h3>
              <p>Base shell HP and speed relative to Red, before round scaling.</p>
              {newBloons.map(({ name, hp, speed, note }) => (
                <div className="round-debut" key={name}>
                  <strong>{name}</strong>
                  <span>{hp.toLocaleString('en-US')} HP · {speed}× speed</span>
                  {note && <p>{note}</p>}
                </div>
              ))}
            </section>
          )}
          <h3>Suggested counters</h3>
          {counters(round).map(({ id, upgrade, tip }) => (
            <div className="round-tip" key={id}>
              <a href={entityHref(id)}>{upgrade} →</a>
              <p>{tip}</p>
            </div>
          ))}
          <small>Spawn totals exclude children. Picks depend on map, budget and placement. CHIMPS mode uses the same round data.</small>
        </section>
      </div>
    </main>
  );
}
