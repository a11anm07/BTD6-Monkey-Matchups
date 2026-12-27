import type {
  AnyNode,
  CoverageKey,
  MkScope,
  MkTree,
  NodeType,
  Placement,
  SynergyDirection,
  SynergyKind,
  SynergyStrength,
  TowerCategory,
} from '../data/types';
import type { GraphPreset } from '../engine/synergyEngine';

export const PALETTE = {
  canvas: '#fdf6e3',
  surface: '#fffdf7',
  card: '#fffbf0',
  border: '#1b2442',
  ink: '#1b2442',
  cornflower: '#324376',
  yonder: '#586ba4',
  buff: '#f5dd90',
  tangerine: '#f68e5f',
  bittersweet: '#f76c5e',
  hero: '#d9483b',
  heroSurface: '#f76c5e',
  mk: '#586ba4',
  mkSurface: '#e6eaf6',
} as const;

export const TOWER_CATEGORY_META: Record<
  TowerCategory,
  {
    label: string;
    shortLabel: string;
    hex: string;
    cardBg: string;
    iconFill: string;
    badgeClass: string;
    chipActiveClass: string;
    dotClass: string;
    textClass: string;
  }
> = {
  Primary: {
    label: 'Primary',
    shortLabel: 'PRI',
    hex: '#586ba4',
    cardBg: '#586ba4',
    iconFill: '#586ba4',
    badgeClass: 'bg-[#586ba4] text-[#fffdf7] border-[#1b2442]',
    chipActiveClass: 'bg-[#324376] text-[#fffdf7] border-[#1b2442]',
    dotClass: 'bg-[#586ba4]',
    textClass: 'text-[#586ba4]',
  },
  Military: {
    label: 'Military',
    shortLabel: 'MIL',
    hex: '#324376',
    cardBg: '#324376',
    iconFill: '#324376',
    badgeClass: 'bg-[#324376] text-[#fffdf7] border-[#1b2442]',
    chipActiveClass: 'bg-[#324376] text-[#fffdf7] border-[#1b2442]',
    dotClass: 'bg-[#324376]',
    textClass: 'text-[#324376]',
  },
  Magic: {
    label: 'Magic',
    shortLabel: 'MAG',
    hex: '#f68e5f',
    cardBg: '#f68e5f',
    iconFill: '#f68e5f',
    badgeClass: 'bg-[#f68e5f] text-[#1b2442] border-[#1b2442]',
    chipActiveClass: 'bg-[#324376] text-[#fffdf7] border-[#1b2442]',
    dotClass: 'bg-[#f68e5f]',
    textClass: 'text-[#d16336]',
  },
  Support: {
    label: 'Support',
    shortLabel: 'SUP',
    hex: '#c49b27',
    cardBg: '#f5dd90',
    iconFill: '#f5dd90',
    badgeClass: 'bg-[#f5dd90] text-[#1b2442] border-[#1b2442]',
    chipActiveClass: 'bg-[#324376] text-[#fffdf7] border-[#1b2442]',
    dotClass: 'bg-[#f5dd90]',
    textClass: 'text-[#9a7817]',
  },
};

export const MK_TREE_META: Record<
  MkTree,
  {
    label: string;
    shortLabel: string;
    hex: string;
    badgeClass: string;
    chipActiveClass: string;
    dotClass: string;
  }
> = {
  Primary: {
    label: 'Primary MK',
    shortLabel: 'PRI MK',
    hex: '#586ba4',
    badgeClass: 'bg-[#e6eaf6] text-[#1b2442] border-[#1b2442]',
    chipActiveClass: 'bg-[#324376] text-[#fffdf7] border-[#1b2442]',
    dotClass: 'bg-[#586ba4]',
  },
  Military: {
    label: 'Military MK',
    shortLabel: 'MIL MK',
    hex: '#324376',
    badgeClass: 'bg-[#e6eaf6] text-[#1b2442] border-[#1b2442]',
    chipActiveClass: 'bg-[#324376] text-[#fffdf7] border-[#1b2442]',
    dotClass: 'bg-[#324376]',
  },
  Magic: {
    label: 'Magic MK',
    shortLabel: 'MAG MK',
    hex: '#f68e5f',
    badgeClass: 'bg-[#fdebe6] text-[#1b2442] border-[#1b2442]',
    chipActiveClass: 'bg-[#324376] text-[#fffdf7] border-[#1b2442]',
    dotClass: 'bg-[#f68e5f]',
  },
  Support: {
    label: 'Support MK',
    shortLabel: 'SUP MK',
    hex: '#c49b27',
    badgeClass: 'bg-[#fbf0c8] text-[#1b2442] border-[#1b2442]',
    chipActiveClass: 'bg-[#324376] text-[#fffdf7] border-[#1b2442]',
    dotClass: 'bg-[#f5dd90]',
  },
  Heroes: {
    label: 'Heroes MK',
    shortLabel: 'HERO MK',
    hex: '#f76c5e',
    badgeClass: 'bg-[#fdebe6] text-[#1b2442] border-[#1b2442]',
    chipActiveClass: 'bg-[#324376] text-[#fffdf7] border-[#1b2442]',
    dotClass: 'bg-[#f76c5e]',
  },
  Powers: {
    label: 'Powers MK',
    shortLabel: 'PWR MK',
    hex: '#586ba4',
    badgeClass: 'bg-[#e6eaf6] text-[#1b2442] border-[#1b2442]',
    chipActiveClass: 'bg-[#324376] text-[#fffdf7] border-[#1b2442]',
    dotClass: 'bg-[#586ba4]',
  },
};

export const NODE_TYPE_META: Record<
  NodeType,
  {
    label: string;
    pluralLabel: string;
    hex: string;
    badgeClass: string;
  }
> = {
  tower: {
    label: 'Monkey',
    pluralLabel: 'Monkeys',
    hex: '#586ba4',
    badgeClass: 'bg-[#586ba4] text-[#fffdf7] border-[#1b2442]',
  },
  hero: {
    label: 'Hero',
    pluralLabel: 'Heroes',
    hex: '#f76c5e',
    badgeClass: 'bg-[#f76c5e] text-[#1b2442] border-[#1b2442]',
  },
  mk: {
    label: 'Monkey Knowledge',
    pluralLabel: 'MK',
    hex: '#586ba4',
    badgeClass: 'bg-[#e6eaf6] text-[#1b2442] border-[#1b2442]',
  },
};

export const SYNERGY_KIND_META: Record<
  SynergyKind,
  {
    label: string;
    shortLabel: string;
    hex: string;
    badgeClass: string;
    chipActiveClass: string;
  }
> = {
  buff: {
    label: 'Buff',
    shortLabel: 'BUFF',
    hex: '#324376',
    badgeClass: 'bg-[#324376] text-[#fffdf7] border-[#1b2442]',
    chipActiveClass: 'bg-[#324376] text-[#fffdf7] border-[#1b2442]',
  },
  debuff: {
    label: 'Debuff',
    shortLabel: 'DEBUFF',
    hex: '#f76c5e',
    badgeClass: 'bg-[#f76c5e] text-[#1b2442] border-[#1b2442]',
    chipActiveClass: 'bg-[#324376] text-[#fffdf7] border-[#1b2442]',
  },
  economy: {
    label: 'Economy',
    shortLabel: 'ECON',
    hex: '#c49b27',
    badgeClass: 'bg-[#f5dd90] text-[#1b2442] border-[#1b2442]',
    chipActiveClass: 'bg-[#324376] text-[#fffdf7] border-[#1b2442]',
  },
  utility: {
    label: 'Utility',
    shortLabel: 'UTIL',
    hex: '#586ba4',
    badgeClass: 'bg-[#586ba4] text-[#fffdf7] border-[#1b2442]',
    chipActiveClass: 'bg-[#324376] text-[#fffdf7] border-[#1b2442]',
  },
  combo: {
    label: 'Combo',
    shortLabel: 'COMBO',
    hex: '#e06d3b',
    badgeClass: 'bg-[#f68e5f] text-[#1b2442] border-[#1b2442]',
    chipActiveClass: 'bg-[#324376] text-[#fffdf7] border-[#1b2442]',
  },
  'mk-upgrade': {
    label: 'MK Upgrade',
    shortLabel: 'MK',
    hex: '#586ba4',
    badgeClass: 'bg-[#e6eaf6] text-[#1b2442] border-[#1b2442]',
    chipActiveClass: 'bg-[#324376] text-[#fffdf7] border-[#1b2442]',
  },
  paragon: {
    label: 'Paragon',
    shortLabel: 'PARA',
    hex: '#b58b1a',
    badgeClass: 'bg-[#f5dd90] text-[#1b2442] border-[#1b2442]',
    chipActiveClass: 'bg-[#324376] text-[#fffdf7] border-[#1b2442]',
  },
};

export const SYNERGY_STRENGTH_META: Record<
  SynergyStrength,
  {
    label: string;
    description: string;
    hex: string;
    badgeClass: string;
    cellClass: string;
    strokeWidth: number;
    defaultOpacity: number;
  }
> = {
  S: {
    label: 'S',
    description: 'Meta-defining synergy',
    hex: '#f76c5e',
    badgeClass: 'bg-[#f76c5e] text-[#1b2442] border-[#1b2442] font-extrabold',
    cellClass:
      'bg-[#f76c5e] text-[#1b2442] border-[#1b2442] hover:bg-[#f68e5f]',
    strokeWidth: 2.5,
    defaultOpacity: 0.72,
  },
  A: {
    label: 'A',
    description: 'Strong reliable synergy',
    hex: '#f68e5f',
    badgeClass: 'bg-[#f5dd90] text-[#1b2442] border-[#1b2442] font-bold',
    cellClass:
      'bg-[#f5dd90] text-[#1b2442] border-[#1b2442] hover:bg-[#fbf0c8]',
    strokeWidth: 1.7,
    defaultOpacity: 0.52,
  },
  B: {
    label: 'B',
    description: 'Situational or direct MK link',
    hex: '#586ba4',
    badgeClass: 'bg-[#e6eaf6] text-[#1b2442] border-[#1b2442] font-bold',
    cellClass:
      'bg-[#e6eaf6] text-[#1b2442] border-[#1b2442] hover:bg-[#f5dd90]',
    strokeWidth: 1.15,
    defaultOpacity: 0.36,
  },
};

export const PLACEMENT_META: Record<
  Placement,
  { label: string; shortLabel: string; badgeClass: string }
> = {
  land: {
    label: 'Land',
    shortLabel: 'Land',
    badgeClass: 'bg-[#fffdf7] text-[#1b2442] border-[#1b2442]',
  },
  water: {
    label: 'Water',
    shortLabel: 'Water',
    badgeClass: 'bg-[#586ba4] text-[#fffdf7] border-[#1b2442]',
  },
  'land-or-water': {
    label: 'Land / Water',
    shortLabel: 'Amphibious',
    badgeClass: 'bg-[#f5dd90] text-[#1b2442] border-[#1b2442]',
  },
};

export const MK_SCOPE_LABELS: Record<MkScope, string> = {
  'specific-tower': 'Specific Monkey',
  'tower-category': 'Monkey Class',
  'specific-hero': 'Specific Hero',
  'all-heroes': 'All Heroes',
  universal: 'Global / Universal',
  paragon: 'Paragon',
  power: 'Powers',
};

export const DIRECTION_LABELS: Record<SynergyDirection, string> = {
  'source-buffs-target': 'Source → Target',
  bidirectional: 'Mutual ↔',
  combo: 'Combo ⚡',
};

export const COVERAGE_META: Record<
  CoverageKey,
  { label: string; shortLabel: string; description: string }
> = {
  camo: { label: 'Camo', shortLabel: 'Camo', description: 'Camo detection or decamo' },
  lead: { label: 'Lead', shortLabel: 'Lead', description: 'Lead & Frozen popping' },
  purple: { label: 'Purple', shortLabel: 'Purple', description: 'Purple Bloon popping' },
  ddt: { label: 'DDT', shortLabel: 'DDT', description: 'Camo + Lead + Black anti-DDT' },
  moab: { label: 'MOAB', shortLabel: 'MOAB', description: 'Heavy MOAB-class DPS or stall' },
  economy: { label: 'Economy', shortLabel: 'Econ', description: 'Bonus cash generation or discounts' },
  buff: { label: 'Buff', shortLabel: 'Buff', description: 'Allied tower/hero stat amplification' },
  debuff: { label: 'Debuff', shortLabel: 'Debuff', description: 'Enemy damage amp, slow, or strip' },
  cooldown: { label: 'Cooldown', shortLabel: 'CD', description: 'Ability cooldown reduction' },
};

export const PRESET_META: Array<{
  id: GraphPreset;
  label: string;
  description: string;
  requiresMk?: boolean;
}> = [
  {
    id: 'all',
    label: 'All Entities',
    description: 'Full tri-layer Atlas: Heroes, Monkeys & MK',
  },
  {
    id: 'heroes-mk',
    label: 'Heroes ↔ MK',
    description: 'All 18 Heroes & Hero-relevant Monkey Knowledge',
    requiresMk: true,
  },
  {
    id: 'heroes-towers',
    label: 'Heroes ↔ Monkeys',
    description: 'Hero buffs, auras & Monkey pairings',
  },
  {
    id: 'towers-mk',
    label: 'Monkeys ↔ MK',
    description: 'Tower-specific Monkey Knowledge upgrades',
    requiresMk: true,
  },
  {
    id: 'tower-combos',
    label: 'Tower Combos',
    description: 'Monkey ↔ Monkey buffs, debuffs & combos',
  },
  {
    id: 'paragons',
    label: 'Paragons & Bosses',
    description: 'Paragon towers, Paragon MKs & multipliers',
  },
];

export function isNodeCardDark(node: AnyNode): boolean {
  return (
    node.nodeType === 'tower' &&
    (node.category === 'Primary' || node.category === 'Military')
  );
}

export function getNodeCardBackground(node: AnyNode): string {
  if (node.nodeType === 'hero') return PALETTE.heroSurface;
  if (node.nodeType === 'tower') return TOWER_CATEGORY_META[node.category].cardBg;
  return PALETTE.mkSurface;
}

export function getNodeAccentColor(node: AnyNode): string {
  if (node.nodeType === 'hero') return PALETTE.hero;
  if (node.nodeType === 'tower') return TOWER_CATEGORY_META[node.category].hex;
  return PALETTE.mk;
}

export function getNodeTreeOrCategoryColor(node: AnyNode): string {
  if (node.nodeType === 'hero') return PALETTE.hero;
  if (node.nodeType === 'tower') return TOWER_CATEGORY_META[node.category].hex;
  return MK_TREE_META[node.tree].hex;
}

export function getNodeCategoryLabel(node:
  | { nodeType: 'hero' }
  | { nodeType: 'tower'; category: TowerCategory }
  | { nodeType: 'mk'; tree: MkTree },
): string {
  if (node.nodeType === 'hero') return 'Hero';
  if (node.nodeType === 'tower') return node.category;
  return `${node.tree} MK`;
}

export function getNodeBadgeClasses(node: AnyNode): string {
  if (node.nodeType === 'hero') return NODE_TYPE_META.hero.badgeClass;
  if (node.nodeType === 'tower') return TOWER_CATEGORY_META[node.category].badgeClass;
  return MK_TREE_META[node.tree].badgeClass;
}

export function getNodeMonogram(name: string): string {
  const cleaned = name
    .replace(/\([^)]*\)/g, '')
    .replace(/[^A-Za-z0-9\s'-]/g, '')
    .trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 0) return '??';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

const US_NUMBER_FORMAT = new Intl.NumberFormat('en-US');

function pad3(n: number): string {
  return n < 10 ? `00${n}` : n < 100 ? `0${n}` : `${n}`;
}

export function formatCash(amount: number): string {
  if (Number.isInteger(amount)) {
    const neg = amount < 0;
    const n = neg ? -amount : amount;
    if (n < 1000) {
      return neg ? `$-${n}` : `$${n}`;
    }
    if (n < 1000000) {
      const hi = (n / 1000) | 0;
      const lo = n - hi * 1000;
      return neg ? `$-${hi},${pad3(lo)}` : `$${hi},${pad3(lo)}`;
    }
    if (n < 1000000000) {
      const m = (n / 1000000) | 0;
      const rem = n - m * 1000000;
      const k = (rem / 1000) | 0;
      const lo = rem - k * 1000;
      return neg ? `$-${m},${pad3(k)},${pad3(lo)}` : `$${m},${pad3(k)},${pad3(lo)}`;
    }
    const s = String(n);
    let out = '';
    let i = s.length;
    while (i > 3) {
      out = `,${s.slice(i - 3, i)}${out}`;
      i -= 3;
    }
    return neg ? `$-${s.slice(0, i)}${out}` : `$${s.slice(0, i)}${out}`;
  }
  return `$${US_NUMBER_FORMAT.format(amount)}`;
}
