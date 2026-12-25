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
  canvas: '#0B1120',
  surface: '#111827',
  card: '#1E293B',
  border: '#334155',
  hero: '#F43F5E',
  mk: '#06B6D4',
} as const;

export const TOWER_CATEGORY_META: Record<
  TowerCategory,
  {
    label: string;
    shortLabel: string;
    hex: string;
    badgeClass: string;
    chipActiveClass: string;
    dotClass: string;
    textClass: string;
  }
> = {
  Primary: {
    label: 'Primary',
    shortLabel: 'PRI',
    hex: '#3B82F6',
    badgeClass: 'bg-blue-500/15 text-blue-300 border-blue-500/40',
    chipActiveClass: 'bg-blue-500/20 text-blue-200 border-blue-400/60',
    dotClass: 'bg-blue-500',
    textClass: 'text-blue-400',
  },
  Military: {
    label: 'Military',
    shortLabel: 'MIL',
    hex: '#22C55E',
    badgeClass: 'bg-green-500/15 text-green-300 border-green-500/40',
    chipActiveClass: 'bg-green-500/20 text-green-200 border-green-400/60',
    dotClass: 'bg-green-500',
    textClass: 'text-green-400',
  },
  Magic: {
    label: 'Magic',
    shortLabel: 'MAG',
    hex: '#A855F7',
    badgeClass: 'bg-purple-500/15 text-purple-300 border-purple-500/40',
    chipActiveClass: 'bg-purple-500/20 text-purple-200 border-purple-400/60',
    dotClass: 'bg-purple-500',
    textClass: 'text-purple-400',
  },
  Support: {
    label: 'Support',
    shortLabel: 'SUP',
    hex: '#F59E0B',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
    chipActiveClass: 'bg-amber-500/20 text-amber-200 border-amber-400/60',
    dotClass: 'bg-amber-500',
    textClass: 'text-amber-400',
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
    hex: '#38BDF8',
    badgeClass: 'bg-cyan-500/15 text-cyan-200 border-blue-400/45',
    chipActiveClass: 'bg-cyan-500/20 text-cyan-100 border-cyan-400/60',
    dotClass: 'bg-sky-400',
  },
  Military: {
    label: 'Military MK',
    shortLabel: 'MIL MK',
    hex: '#2DD4BF',
    badgeClass: 'bg-cyan-500/15 text-cyan-200 border-emerald-400/45',
    chipActiveClass: 'bg-cyan-500/20 text-cyan-100 border-cyan-400/60',
    dotClass: 'bg-teal-400',
  },
  Magic: {
    label: 'Magic MK',
    shortLabel: 'MAG MK',
    hex: '#818CF8',
    badgeClass: 'bg-cyan-500/15 text-cyan-200 border-purple-400/45',
    chipActiveClass: 'bg-cyan-500/20 text-cyan-100 border-cyan-400/60',
    dotClass: 'bg-indigo-400',
  },
  Support: {
    label: 'Support MK',
    shortLabel: 'SUP MK',
    hex: '#FBBF24',
    badgeClass: 'bg-cyan-500/15 text-cyan-200 border-amber-400/45',
    chipActiveClass: 'bg-cyan-500/20 text-cyan-100 border-cyan-400/60',
    dotClass: 'bg-amber-400',
  },
  Heroes: {
    label: 'Heroes MK',
    shortLabel: 'HERO MK',
    hex: '#FB7185',
    badgeClass: 'bg-cyan-500/15 text-cyan-200 border-rose-400/45',
    chipActiveClass: 'bg-cyan-500/20 text-cyan-100 border-cyan-400/60',
    dotClass: 'bg-rose-400',
  },
  Powers: {
    label: 'Powers MK',
    shortLabel: 'PWR MK',
    hex: '#06B6D4',
    badgeClass: 'bg-cyan-500/15 text-cyan-200 border-cyan-400/45',
    chipActiveClass: 'bg-cyan-500/20 text-cyan-100 border-cyan-400/60',
    dotClass: 'bg-cyan-400',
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
    hex: '#3B82F6',
    badgeClass: 'bg-slate-700/80 text-slate-200 border-slate-500/60',
  },
  hero: {
    label: 'Hero',
    pluralLabel: 'Heroes',
    hex: '#F43F5E',
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/45',
  },
  mk: {
    label: 'Monkey Knowledge',
    pluralLabel: 'MK',
    hex: '#06B6D4',
    badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/45',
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
    hex: '#10B981',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/45',
    chipActiveClass: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/70',
  },
  debuff: {
    label: 'Debuff',
    shortLabel: 'DEBUFF',
    hex: '#F43F5E',
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/45',
    chipActiveClass: 'bg-rose-500/20 text-rose-200 border-rose-400/70',
  },
  economy: {
    label: 'Economy',
    shortLabel: 'ECON',
    hex: '#F59E0B',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/45',
    chipActiveClass: 'bg-amber-500/20 text-amber-200 border-amber-400/70',
  },
  utility: {
    label: 'Utility',
    shortLabel: 'UTIL',
    hex: '#38BDF8',
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/45',
    chipActiveClass: 'bg-sky-500/20 text-sky-200 border-sky-400/70',
  },
  combo: {
    label: 'Combo',
    shortLabel: 'COMBO',
    hex: '#A855F7',
    badgeClass: 'bg-purple-500/15 text-purple-300 border-purple-500/45',
    chipActiveClass: 'bg-purple-500/20 text-purple-200 border-purple-400/70',
  },
  'mk-upgrade': {
    label: 'MK Upgrade',
    shortLabel: 'MK',
    hex: '#06B6D4',
    badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/45',
    chipActiveClass: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/70',
  },
  paragon: {
    label: 'Paragon',
    shortLabel: 'PARA',
    hex: '#EAB308',
    badgeClass: 'bg-yellow-500/15 text-yellow-200 border-yellow-500/50',
    chipActiveClass: 'bg-yellow-500/20 text-yellow-100 border-yellow-400/75',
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
    hex: '#F59E0B',
    badgeClass: 'bg-amber-500/20 text-amber-200 border-amber-400/60 font-bold',
    cellClass:
      'bg-amber-500/25 text-amber-100 border-amber-400/60 hover:bg-amber-500/35',
    strokeWidth: 2.35,
    defaultOpacity: 0.56,
  },
  A: {
    label: 'A',
    description: 'Strong reliable synergy',
    hex: '#38BDF8',
    badgeClass: 'bg-sky-500/20 text-sky-200 border-sky-400/55 font-semibold',
    cellClass: 'bg-sky-500/20 text-sky-100 border-sky-400/50 hover:bg-sky-500/30',
    strokeWidth: 1.55,
    defaultOpacity: 0.36,
  },
  B: {
    label: 'B',
    description: 'Situational or direct MK link',
    hex: '#94A3B8',
    badgeClass: 'bg-slate-600/30 text-slate-200 border-slate-500/55 font-medium',
    cellClass:
      'bg-slate-700/60 text-slate-200 border-slate-500/50 hover:bg-slate-600/70',
    strokeWidth: 1.0,
    defaultOpacity: 0.22,
  },
};

export const PLACEMENT_META: Record<
  Placement,
  { label: string; shortLabel: string; badgeClass: string }
> = {
  land: {
    label: 'Land',
    shortLabel: 'Land',
    badgeClass: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30',
  },
  water: {
    label: 'Water',
    shortLabel: 'Water',
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
  },
  'land-or-water': {
    label: 'Land / Water',
    shortLabel: 'Amphibious',
    badgeClass: 'bg-teal-500/15 text-teal-200 border-teal-500/35',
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

export function getNodeCategoryLabel(node: AnyNode): string {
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

export function formatCash(amount: number): string {
  return `$${amount.toLocaleString('en-US')}`;
}
