import data from './standardRounds.json';

export interface Round {
  round: number;
  counts: Partial<Record<string, number>>;
}

export const rounds: readonly Round[] = data;
export const superCeramicStart = 81;
export const threats: Partial<Record<number, string>> = {
  24: 'First Camo',
  25: 'First Purples',
  28: 'First Leads',
  38: 'First Ceramics',
  40: 'First MOAB',
  59: 'Camo Leads',
  60: 'First BFB',
  63: 'Three Ceramic rushes',
  76: 'Regrow Ceramic rush',
  78: 'Camo Ceramic rush',
  80: 'First ZOMG',
  [superCeramicStart]: 'Super Ceramics begin',
  83: 'First direct Super Ceramic rush',
  91: 'Fortified Super Ceramic rush',
  90: 'First DDTs',
  93: 'DDTs and Fortified BFBs',
  95: 'Mass DDT rush',
  98: 'Fortified BFB swarm',
  99: 'Fortified DDTs',
  100: 'The BAD',
};

export function bloonName(type: string, round: number) {
  const [base, ...traits] = type.split(/(?=[A-Z])/);
  if (base === 'Ceramic' && round >= superCeramicStart) return [...traits, 'Super Ceramic'].join(' ');
  return [...traits, /^(Moab|Bfb|Zomg|Ddt|Bad)$/.test(base) ? base.toUpperCase() : base].join(' ');
}

export function counters({ counts, round }: Round) {
  const types = Object.keys(counts);
  const has = (pattern: RegExp) => types.some(type => pattern.test(type));
  const picks: { id: string; upgrade: string; tip: string }[] = [];
  function add(tower: string, upgrade: string, tip: string) {
    picks.push({ id: 'tower:' + tower, upgrade, tip });
  }

  if (counts.Bad) {
    add('monkey-sub', 'First Strike Capability', 'On water maps, time the missile for the damaged BAD. Keep DDT coverage ready for its children.');
  }
  if (has(/Ddt|Bad/)) {
    add('monkey-village', 'Monkey Intelligence Bureau', 'Keep fast damage dealers in range so they can see DDTs and bypass Lead and Black immunities.');
  } else if (has(/Lead.*Camo/)) {
    add('monkey-village', 'Radar Scanner', 'Place Lead damage in its radius to hit Camo Leads.');
  } else if (has(/Camo|Purple/)) {
    add('ninja-monkey', 'Ninja Monkey', 'Base shurikens see Camo and pop Purples. Upgrade to Bloonjitsu for more projectiles.');
  }
  if (has(/BfbFortified|MoabFortified/)) {
    add('mortar-monkey', 'Shattering Shells', 'Strip Fortified from BFBs and MOABs near the entrance before they reach your main defense.');
  }
  if (has(/Moab|Bfb|Zomg|Ddt/)) {
    add('bomb-shooter', 'MOAB Assassin', 'Use the missile against blimps and save area damage for the Bloons inside.');
  }
  if (round >= superCeramicStart && has(/Ceramic|Moab|Bfb|Zomg|Ddt|Bad/)) {
    add('glue-gunner', 'The Bloon Solver', 'Place it just past your blimp damage so corrosive glue hits exposed Super Ceramics early. Add Radar Scanner for Camo children.');
    add('heli-pilot', 'Downdraft', 'Hover over the cleanup area to blow Super Ceramics back into range of your damage dealers.');
  } else if (has(/Ceramic|Rainbow|Bfb|Zomg|Ddt|Bad/)) {
    add('dart-monkey', 'Juggernaut', 'Aim down a straight lane to pierce packed Ceramics. Add Enhanced Eyesight for Camo.');
  }
  if (has(/Lead/) && !has(/Ddt/)) {
    add('sniper-monkey', 'Full Metal Jacket', 'Target Strong to break Leads. Add Night Vision Goggles for Camo Leads.');
  }
  if (!picks.length || has(/Regrow/) && round < 40) {
    add('dart-monkey', 'Triple Shot', 'Start with a Dart Monkey at a bend. Upgrade for grouped Bloons before Regrow layers can recover.');
  }
  return picks;
}
