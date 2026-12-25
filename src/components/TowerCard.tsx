import { Crown } from 'lucide-react';
import type { HeroNode, TowerNode } from '../data/types';
import { EntityGlyph } from './EntityBadge';
import { EntityPortrait } from './EntityPortrait';
import { formatCash, getNodeCategoryLabel } from './theme';

interface TowerCardProps {
  entity: HeroNode | TowerNode;
  synergyCount: number;
  onSelect: (entityId: string) => void;
}

type ArenaTheme = 'hero' | 'Primary' | 'Military' | 'Magic' | 'Support';

function hashEntityId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i += 1) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function getArenaTheme(entity: HeroNode | TowerNode): ArenaTheme {
  return entity.nodeType === 'hero' ? 'hero' : entity.category;
}

function getMedallionGradient(theme: ArenaTheme): string {
  switch (theme) {
    case 'hero':
      return 'linear-gradient(180deg, #ff816c 0%, #e04637 55%, #b5261d 100%)';
    case 'Primary':
      return 'linear-gradient(180deg, #5dc0ff 0%, #2b8be2 55%, #195da3 100%)';
    case 'Military':
      return 'linear-gradient(180deg, #52cf72 0%, #259c47 55%, #176c2e 100%)';
    case 'Magic':
      return 'linear-gradient(180deg, #b87dff 0%, #7d3fe0 55%, #5121a1 100%)';
    case 'Support':
      return 'linear-gradient(180deg, #ffe678 0%, #f0b12a 55%, #c47d11 100%)';
  }
}

function CardArenaBackdrop({
  theme,
  seed,
}: {
  theme: ArenaTheme;
  seed: number;
}) {
  const variant = seed % 3;
  const flip = (seed >> 2) % 2 === 1;
  const pathD =
    variant === 0
      ? 'M -12 108 C 52 102, 74 44, 152 46 C 228 48, 248 118, 336 106'
      : variant === 1
        ? 'M -12 42 C 74 40, 82 146, 162 140 C 234 134, 242 54, 336 58'
        : 'M 42 -12 C 48 64, 242 52, 232 114 C 224 162, 86 150, 128 214';

  const bushTransform = flip ? 'translate(320 0) scale(-1 1)' : undefined;

  if (theme === 'hero') {
    return (
      <svg
        viewBox="0 0 320 200"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 w-full h-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`hero-bg-${seed % 7}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#d9582e" />
            <stop offset="55%" stopColor="#b84220" />
            <stop offset="100%" stopColor="#7a2614" />
          </linearGradient>
          <radialGradient id={`hero-sun-${seed % 7}`} cx="50%" cy="46%" r="58%">
            <stop offset="0%" stopColor="#ffe58c" stopOpacity="0.65" />
            <stop offset="55%" stopColor="#f59a38" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#7a2614" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="320" height="200" fill={`url(#hero-bg-${seed % 7})`} />
        <g opacity="0.16" fill="#fff2b5">
          <polygon points="160,96 20,0 78,0" />
          <polygon points="160,96 130,0 192,0" />
          <polygon points="160,96 244,0 302,0" />
          <polygon points="160,96 320,56 320,122" />
          <polygon points="160,96 0,58 0,124" />
          <polygon points="160,96 38,200 108,200" />
          <polygon points="160,96 210,200 282,200" />
        </g>
        <rect width="320" height="200" fill={`url(#hero-sun-${seed % 7})`} />
        <ellipse
          cx="160"
          cy="104"
          rx="102"
          ry="62"
          fill="#9d5830"
          stroke="#592211"
          strokeWidth="5"
        />
        <ellipse
          cx="160"
          cy="102"
          rx="84"
          ry="50"
          fill="#c48a4c"
          stroke="#75391d"
          strokeWidth="4"
        />
        <ellipse
          cx="160"
          cy="100"
          rx="58"
          ry="34"
          fill="#dfb06a"
          stroke="#f7d68c"
          strokeWidth="2.5"
        />
        <g opacity="0.72">
          <circle cx="44" cy="160" r="18" fill="#5e2012" />
          <circle cx="64" cy="176" r="14" fill="#732917" />
          <circle cx="280" cy="44" r="16" fill="#732917" />
          <circle cx="298" cy="162" r="20" fill="#5e2012" />
        </g>
      </svg>
    );
  }

  if (theme === 'Military') {
    return (
      <svg
        viewBox="0 0 320 200"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 w-full h-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`mil-water-${seed % 7}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1b5e8a" />
            <stop offset="50%" stopColor="#2780b5" />
            <stop offset="100%" stopColor="#174c70" />
          </linearGradient>
        </defs>
        <rect width="320" height="200" fill={`url(#mil-water-${seed % 7})`} />
        <g stroke="#7dd0ff" strokeWidth="2.5" strokeLinecap="round" opacity="0.28" fill="none">
          <path d="M 18 36 Q 40 28 62 36" />
          <path d="M 220 28 Q 248 20 274 28" />
          <path d="M 42 162 Q 70 154 96 162" />
          <path d="M 238 158 Q 262 150 286 158" />
          <path d="M 136 178 Q 160 172 184 178" />
        </g>
        {/* Sandy corner shoal */}
        <g transform={bushTransform}>
          <path
            d="M 0 0 L 96 0 C 82 36, 44 58, 0 70 Z"
            fill="#c9b17b"
            stroke="#8a7445"
            strokeWidth="3"
          />
          <path
            d="M 0 0 L 72 0 C 62 24, 34 40, 0 48 Z"
            fill="#4d8f3b"
          />
        </g>
        {/* Runway / naval deck */}
        <g transform={variant === 1 ? 'rotate(-8 160 100)' : 'rotate(6 160 100)'}>
          <rect
            x="-20"
            y="64"
            width="360"
            height="72"
            rx="10"
            fill="#56697a"
            stroke="#263340"
            strokeWidth="5"
          />
          <line
            x1="-12"
            y1="100"
            x2="332"
            y2="100"
            stroke="#f2c94c"
            strokeWidth="4"
            strokeDasharray="16 12"
          />
          <line
            x1="-12"
            y1="72"
            x2="332"
            y2="72"
            stroke="#cbd7e2"
            strokeWidth="2"
            opacity="0.55"
          />
          <line
            x1="-12"
            y1="128"
            x2="332"
            y2="128"
            stroke="#cbd7e2"
            strokeWidth="2"
            opacity="0.55"
          />
        </g>
        {/* Helipad ring */}
        <circle
          cx="276"
          cy="158"
          r="22"
          fill="#4a5d6d"
          stroke="#263340"
          strokeWidth="3"
        />
        <circle
          cx="276"
          cy="158"
          r="14"
          fill="none"
          stroke="#f2c94c"
          strokeWidth="2.5"
          strokeDasharray="6 4"
        />
      </svg>
    );
  }

  if (theme === 'Magic') {
    return (
      <svg
        viewBox="0 0 320 200"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 w-full h-full"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={`mag-bg-${seed % 7}`} cx="50%" cy="50%" r="72%">
            <stop offset="0%" stopColor="#6c39bf" />
            <stop offset="58%" stopColor="#452080" />
            <stop offset="100%" stopColor="#26104a" />
          </radialGradient>
        </defs>
        <rect width="320" height="200" fill={`url(#mag-bg-${seed % 7})`} />
        <g transform={bushTransform}>
          <path
            d={pathD}
            fill="none"
            stroke="#241038"
            strokeWidth="44"
            strokeLinecap="round"
          />
          <path
            d={pathD}
            fill="none"
            stroke="#73668f"
            strokeWidth="34"
            strokeLinecap="round"
          />
          <path
            d={pathD}
            fill="none"
            stroke="#9a8cb8"
            strokeWidth="22"
            strokeLinecap="round"
            strokeDasharray="16 12"
            opacity="0.7"
          />
        </g>
        {/* Glowing arcane rune ring */}
        <circle
          cx="160"
          cy="100"
          r="58"
          fill="none"
          stroke="#c99bff"
          strokeWidth="2.5"
          opacity="0.55"
        />
        <circle
          cx="160"
          cy="100"
          r="46"
          fill="none"
          stroke="#f1d3ff"
          strokeWidth="2"
          strokeDasharray="7 6"
          opacity="0.65"
        />
        {/* Crystal sparkles */}
        <g fill="#e8c8ff" opacity="0.85">
          <polygon points="48,38 52,48 62,52 52,56 48,66 44,56 34,52 44,48" />
          <polygon points="272,44 275,51 282,54 275,57 272,64 269,57 262,54 269,51" />
          <polygon points="62,158 65,164 71,167 65,170 62,176 59,170 53,167 59,164" />
          <polygon points="262,148 266,156 274,160 266,164 262,172 258,164 250,160 258,156" />
        </g>
      </svg>
    );
  }

  if (theme === 'Support') {
    return (
      <svg
        viewBox="0 0 320 200"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 w-full h-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`sup-bg-${seed % 7}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#84c93a" />
            <stop offset="55%" stopColor="#62a827" />
            <stop offset="100%" stopColor="#437d1b" />
          </linearGradient>
        </defs>
        <rect width="320" height="200" fill={`url(#sup-bg-${seed % 7})`} />
        <g opacity="0.18" fill="#fff199">
          <polygon points="0,0 130,0 60,200 0,200" />
          <polygon points="180,0 260,0 170,200 105,200" />
        </g>
        <g transform={bushTransform}>
          <path
            d={pathD}
            fill="none"
            stroke="#5e401d"
            strokeWidth="44"
            strokeLinecap="round"
          />
          <path
            d={pathD}
            fill="none"
            stroke="#d4a259"
            strokeWidth="34"
            strokeLinecap="round"
          />
          <path
            d={pathD}
            fill="none"
            stroke="#e8c37c"
            strokeWidth="22"
            strokeLinecap="round"
            strokeDasharray="18 10"
            opacity="0.72"
          />
        </g>
        {/* Golden orchard crates / bushes */}
        <g>
          <rect
            x="24"
            y="142"
            width="28"
            height="22"
            rx="4"
            fill="#d99326"
            stroke="#5e3609"
            strokeWidth="3"
          />
          <line x1="24" y1="153" x2="52" y2="153" stroke="#7d4a11" strokeWidth="2.5" />
          <circle cx="288" cy="40" r="24" fill="#3b7217" />
          <circle cx="272" cy="46" r="15" fill="#4f9421" />
          <circle cx="286" cy="36" r="4" fill="#ffd94a" />
          <circle cx="298" cy="44" r="3.5" fill="#ffd94a" />
          <circle cx="274" cy="48" r="3.5" fill="#ffd94a" />
        </g>
      </svg>
    );
  }

  // Default: Primary (Monkey Meadow bright lime grass + stone path)
  return (
    <svg
      viewBox="0 0 320 200"
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 w-full h-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`pri-bg-${seed % 7}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#7ed336" />
          <stop offset="55%" stopColor="#5db521" />
          <stop offset="100%" stopColor="#438e17" />
        </linearGradient>
      </defs>
      <rect width="320" height="200" fill={`url(#pri-bg-${seed % 7})`} />
      {/* Subtle meadow patches */}
      <ellipse cx="64" cy="154" rx="52" ry="28" fill="#89db42" opacity="0.35" />
      <ellipse cx="258" cy="46" rx="46" ry="24" fill="#489919" opacity="0.35" />
      {/* Curved stone track */}
      <g transform={bushTransform}>
        <path
          d={pathD}
          fill="none"
          stroke="#595d4c"
          strokeWidth="44"
          strokeLinecap="round"
        />
        <path
          d={pathD}
          fill="none"
          stroke="#a8a59a"
          strokeWidth="35"
          strokeLinecap="round"
        />
        <path
          d={pathD}
          fill="none"
          stroke="#cfccc2"
          strokeWidth="22"
          strokeLinecap="round"
          strokeDasharray="17 11"
        />
      </g>
      {/* Corner bushes & tiny meadow flowers */}
      <g transform={bushTransform}>
        <circle cx="24" cy="24" r="24" fill="#327314" />
        <circle cx="44" cy="14" r="18" fill="#3f8f1a" />
        <circle cx="14" cy="46" r="16" fill="#48a11f" />
        <circle cx="294" cy="176" r="24" fill="#327314" />
        <circle cx="272" cy="186" r="16" fill="#48a11f" />
      </g>
      <g>
        <circle cx="96" cy="158" r="3.5" fill="#fffdf7" />
        <circle cx="96" cy="158" r="1.4" fill="#ffd94a" />
        <circle cx="222" cy="36" r="3.2" fill="#fffdf7" />
        <circle cx="222" cy="36" r="1.3" fill="#ffd94a" />
        <circle cx="252" cy="146" r="3" fill="#ffe66d" />
        <circle cx="62" cy="74" r="2.8" fill="#fffdf7" />
      </g>
    </svg>
  );
}

function RibbonMedalSlot({
  earned,
  color,
  title,
}: {
  earned: boolean;
  color: string;
  title: string;
}) {
  return (
    <span
      title={`${title}${earned ? '' : ' (not innate)'}`}
      data-earned={earned}
      className="inline-flex flex-col items-center gap-[2px]"
    >
      <svg
        width="17"
        height="19"
        viewBox="0 0 18 20"
        fill="none"
        className="w-[15px] h-[17px] sm:w-[17px] sm:h-[19px]"
        aria-hidden="true"
      >
        <path
          d="M3.5 2H14.5C15.3 2 16 2.7 16 3.5V12.2C16 12.8 15.7 13.4 15.2 13.7L9.8 17.6C9.3 17.9 8.7 17.9 8.2 17.6L2.8 13.7C2.3 13.4 2 12.8 2 12.2V3.5C2 2.7 2.7 2 3.5 2Z"
          fill={earned ? color : '#967038'}
          fillOpacity={earned ? 1 : 0.45}
          stroke={earned ? '#2c1a08' : '#6c4e24'}
          strokeOpacity={earned ? 1 : 0.55}
          strokeWidth="1.6"
        />
        {earned && (
          <path
            d="M4.2 3.8H13.8V6.2C11.4 7.4 6.6 7.4 4.2 6.2V3.8Z"
            fill="#ffffff"
            fillOpacity="0.35"
          />
        )}
      </svg>
      <svg
        width="10"
        height="10"
        viewBox="0 0 12 12"
        fill="none"
        className="w-[8px] h-[8px] sm:w-[10px] sm:h-[10px]"
        aria-hidden="true"
      >
        <path
          d="M6 1L7.4 4.1L10.8 4.4L8.2 6.6L9 10L6 8.2L3 10L3.8 6.6L1.2 4.4L4.6 4.1L6 1Z"
          fill={earned ? '#ffe46b' : '#967038'}
          fillOpacity={earned ? 1 : 0.42}
          stroke={earned ? '#3b2409' : '#6c4e24'}
          strokeOpacity={earned ? 1 : 0.45}
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

export function TowerCard({ entity, synergyCount, onSelect }: TowerCardProps) {
  const theme = getArenaTheme(entity);
  const seed = hashEntityId(entity.id);
  const hasImage = Boolean(entity.imagePath);
  const paragonName = entity.nodeType === 'tower' ? entity.paragonName : null;

  const medals = [
    { label: 'Camo', earned: entity.coverage.camo, color: '#39c854' },
    { label: 'Lead', earned: entity.coverage.lead, color: '#e67e22' },
    { label: 'MOAB', earned: entity.coverage.moab, color: '#e0443e' },
    {
      label: 'Buff / Utility',
      earned:
        entity.coverage.buff ||
        entity.coverage.debuff ||
        entity.coverage.cooldown,
      color: '#3898ff',
    },
    {
      label: paragonName ? 'Economy / Paragon' : 'Economy',
      earned: entity.coverage.economy || Boolean(paragonName),
      color: '#f4c430',
    },
  ];

  return (
    <button
      type="button"
      data-testid={`entity-card-${entity.id}`}
      data-entity-type={entity.nodeType}
      onClick={() => onSelect(entity.id)}
      className="btd-level-card group relative w-full text-left flex flex-col p-2 sm:p-2.5 pt-3.5 sm:pt-4 mt-3 cursor-pointer"
    >
      {/* Straddling BTD6 Uppercase Title */}
      <h3 className="btd-card-title uppercase absolute -top-3 sm:-top-3.5 left-1.5 right-1.5 z-20 text-center text-[14px] sm:text-[20px] leading-none truncate px-1 pointer-events-none">
        {entity.name}
      </h3>

      {/* Inset Landscape Map Viewport */}
      <div className="relative w-full aspect-[16/10] rounded-[10px] overflow-hidden border-2 border-[#6e4c1f] shadow-[inset_0_2px_6px_rgba(0,0,0,0.38)] bg-[#355a30]">
        <CardArenaBackdrop theme={theme} seed={seed} />

        {/* Subtle Top/Bottom Contrast Scrim */}
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/32 via-transparent to-black/38"
          aria-hidden="true"
        />

        {/* Center Portrait or Glossy BTD6 Category Medallion */}
        <div className="absolute inset-0 flex items-center justify-center z-10 pointer-events-none">
          <EntityPortrait
            imagePath={entity.imagePath}
            name={entity.name}
            size="card"
          />
          {!hasImage && (
            <div className="relative flex items-center justify-center">
              <span
                className="absolute -bottom-1.5 h-3 w-12 sm:w-16 rounded-full bg-black/38 blur-[2px]"
                aria-hidden="true"
              />
              <span
                className="relative grid place-items-center w-14 h-14 sm:w-[70px] sm:h-[70px] rounded-full border-[3px] border-[#ffffff] shadow-[0_0_0_2.5px_#1f1307,0_5px_10px_rgba(0,0,0,0.45)] overflow-hidden transition-transform duration-150 group-hover:scale-105"
                style={{ background: getMedallionGradient(theme) }}
              >
                <span
                  className="pointer-events-none absolute inset-x-1 top-1 h-[44%] rounded-full bg-gradient-to-b from-white/55 to-white/5"
                  aria-hidden="true"
                />
                <EntityGlyph node={entity} size={36} className="relative z-10 w-8 h-8 sm:w-9 sm:h-9" />
              </span>
            </div>
          )}
        </div>

        {/* Top-Left Paragon or Hero XP Badge */}
        {paragonName ? (
          <span
            title={paragonName}
            className="absolute top-1.5 left-1.5 z-20 inline-flex items-center gap-0.5 rounded-full border-[1.5px] border-[#221204] bg-gradient-to-b from-[#9c52ff] to-[#5a1ec2] px-1.5 py-0.5 text-[9px] sm:text-[10px] font-extrabold text-[#ffe875] shadow-[0_1.5px_0_#221204] leading-none"
          >
            <Crown className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" strokeWidth={2.5} />
            <span className="hidden sm:inline">Paragon</span>
          </span>
        ) : (
          entity.nodeType === 'hero' && (
            <span className="absolute top-1.5 left-1.5 z-20 inline-flex items-center rounded-full border border-white/25 bg-[#121b2b]/75 px-1.5 py-0.5 text-[9px] sm:text-[10px] font-bold text-[#eef8f4] backdrop-blur-[2px] leading-none">
              {entity.xpSpeed} XP
            </span>
          )
        )}

        {/* Top-Right Cash Coin Pill */}
        <span
          data-testid={`entity-price-${entity.id}`}
          className="absolute top-1.5 right-1.5 z-20 inline-flex items-center rounded-full border-[1.5px] border-[#382107] bg-gradient-to-b from-[#ffe470] to-[#e49e1c] px-1.5 sm:px-2 py-0.5 text-[10px] sm:text-[11px] font-extrabold text-[#221204] shadow-[0_2px_0_#382107] tabular-nums leading-none"
        >
          {formatCash(entity.baseCost)}
        </span>

        {/* Bottom-Left Category Badge */}
        <span className="absolute bottom-1.5 left-1.5 z-20 inline-flex items-center rounded-full border border-white/25 bg-[#121b2b]/78 px-2 py-0.5 text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wide text-white leading-none">
          {getNodeCategoryLabel(entity)}
        </span>
      </div>

      {/* Bottom Parchment Medal Tray */}
      <div className="pt-2 pb-0.5 px-1 flex flex-col items-center gap-1">
        <div
          data-testid="card-medals"
          className="w-full flex items-center justify-around max-w-[230px]"
        >
          {medals.map((m) => (
            <RibbonMedalSlot
              key={m.label}
              earned={m.earned}
              color={m.color}
              title={m.label}
            />
          ))}
        </div>
        <span className="text-[11px] sm:text-xs font-extrabold text-[#3a230a] tabular-nums leading-tight">
          {synergyCount} synergies
        </span>
      </div>
    </button>
  );
}
