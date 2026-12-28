import { bloonName, rounds, superCeramicStart } from './rounds';

// Outer layer only, before round scaling. Speed is relative to a Red.
const layers: Record<string, { hp: number; speed: number; note?: string }> = {
  Red: { hp: 1, speed: 1 },
  Blue: { hp: 1, speed: 1.4 },
  Green: { hp: 1, speed: 1.8 },
  Yellow: { hp: 1, speed: 3.2 },
  Pink: { hp: 1, speed: 3.5 },
  Black: { hp: 1, speed: 1.8, note: 'Resists explosions.' },
  White: { hp: 1, speed: 2, note: 'Resists cold.' },
  Purple: { hp: 1, speed: 3, note: 'Resists energy, fire and plasma.' },
  Zebra: { hp: 1, speed: 1.8, note: 'Resists explosions and cold.' },
  Lead: { hp: 1, speed: 1, note: 'Resists sharp, cold and energy attacks.' },
  Rainbow: { hp: 1, speed: 2.2 },
  Ceramic: { hp: 10, speed: 2.5, note: 'Releases two Rainbows.' },
  SuperCeramic: { hp: 60, speed: 2.5, note: 'Releases one Rainbow.' },
  Moab: { hp: 200, speed: 1, note: 'Releases four Ceramics.' },
  Bfb: { hp: 700, speed: 0.25, note: 'Releases four MOABs.' },
  Zomg: { hp: 4000, speed: 0.18, note: 'Releases four BFBs.' },
  Ddt: { hp: 400, speed: 2.64, note: 'Has Lead and Black immunities. Releases four Camo Regrow Super Ceramics.' },
  Bad: { hp: 20000, speed: 0.18, note: 'Resists slows and stuns. Releases two ZOMGs and three DDTs.' },
};

function stats(type: string, round: number) {
  const [base, ...traits] = type.split(/(?=[A-Z])/);
  const layer = layers[base === 'Ceramic' && round >= superCeramicStart ? 'SuperCeramic' : base];
  const multiplier = traits.includes('Fortified') ? (base === 'Lead' ? 4 : 2) : 1;
  const note = [
    layer.note,
    traits.includes('Camo') && 'Requires Camo detection.',
    traits.includes('Regrow') && 'Can regrow lost layers.',
  ].filter(Boolean).join(' ');
  return { name: bloonName(type, round), hp: layer.hp * multiplier, speed: layer.speed, note };
}

const seen = new Set<string>();
export const debuts = rounds.map(({ counts, round }) =>
  Object.keys(counts).map(type => stats(type, round)).filter(({ name }) => {
    if (seen.has(name)) return false;
    seen.add(name);
    return true;
  })
);
