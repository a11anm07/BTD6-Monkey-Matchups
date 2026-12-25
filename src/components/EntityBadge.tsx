import type { AnyNode, SynergyKind, SynergyStrength } from '../data/types';
import {
  getNodeBadgeClasses,
  getNodeCardBackground,
  getNodeCategoryLabel,
  isNodeCardDark,
  SYNERGY_KIND_META,
  SYNERGY_STRENGTH_META,
} from './theme';

interface EntityGlyphProps {
  node: AnyNode;
  size?: number;
  className?: string;
}

export function EntityGlyph({ node, size = 16, className = '' }: EntityGlyphProps) {
  const fill = getNodeCardBackground(node);
  const stroke = '#1b2442';
  const detailFill = isNodeCardDark(node) ? '#fffdf7' : '#1b2442';

  if (node.nodeType === 'hero') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 20 20"
        fill="none"
        className={`shrink-0 ${className}`}
        aria-hidden="true"
      >
        <path
          d="M10 1.8L17.2 4.8V10.1C17.2 14.3 14.1 17.5 10 18.7C5.9 17.5 2.8 14.3 2.8 10.1V4.8L10 1.8Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M10 5.3L11.2 8L14.1 8.3L11.9 10.2L12.6 13.1L10 11.6L7.4 13.1L8.1 10.2L5.9 8.3L8.8 8L10 5.3Z"
          fill={stroke}
        />
      </svg>
    );
  }

  if (node.nodeType === 'mk') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 20 20"
        fill="none"
        className={`shrink-0 ${className}`}
        aria-hidden="true"
      >
        <path
          d="M3 4.5C5.5 4.5 7.8 5.2 10 6.6C12.2 5.2 14.5 4.5 17 4.5V14.8C14.5 14.8 12.2 15.5 10 16.9C7.8 15.5 5.5 14.8 3 14.8V4.5Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <path d="M10 6.6V16.6" stroke={stroke} strokeWidth="1.5" />
        <circle cx="14.5" cy="5.2" r="2.2" fill="#586ba4" stroke={stroke} strokeWidth="1" />
      </svg>
    );
  }

  switch (node.category) {
    case 'Primary':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 20 20"
          fill="none"
          className={`shrink-0 ${className}`}
          aria-hidden="true"
        >
          <polygon
            points="10,2 17,6 17,14 10,18 3,14 3,6"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="10" cy="10" r="2.6" fill={detailFill} />
        </svg>
      );
    case 'Military':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 20 20"
          fill="none"
          className={`shrink-0 ${className}`}
          aria-hidden="true"
        >
          <circle
            cx="10"
            cy="10"
            r="6.6"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.8"
          />
          <path
            d="M10 1.8V5M10 15V18.2M1.8 10H5M15 10H18.2"
            stroke={detailFill}
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <circle cx="10" cy="10" r="2.1" fill={detailFill} />
        </svg>
      );
    case 'Magic':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 20 20"
          fill="none"
          className={`shrink-0 ${className}`}
          aria-hidden="true"
        >
          <path
            d="M10 2L17.6 10L10 18L2.4 10L10 2Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="10" cy="10" r="2.7" fill={detailFill} />
        </svg>
      );
    case 'Support':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 20 20"
          fill="none"
          className={`shrink-0 ${className}`}
          aria-hidden="true"
        >
          <rect
            x="3.2"
            y="3.2"
            width="13.6"
            height="13.6"
            rx="3.2"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.8"
          />
          <path
            d="M10 6.2V13.8M6.2 10H13.8"
            stroke={detailFill}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
  }
}

interface EntityBadgeProps {
  node: AnyNode;
  size?: 'xs' | 'sm' | 'md';
  showCategory?: boolean;
  onClick?: () => void;
  className?: string;
}

export function EntityBadge({
  node,
  size = 'sm',
  showCategory = false,
  onClick,
  className = '',
}: EntityBadgeProps) {
  const badgeStyle = getNodeBadgeClasses(node);
  const sizeClasses =
    size === 'xs'
      ? 'px-2 py-0.5 text-[11px] gap-1'
      : size === 'md'
        ? 'px-3 py-1 text-xs gap-1.5'
        : 'px-2.5 py-0.5 text-xs gap-1.5';
  const glyphSize = size === 'xs' ? 12 : size === 'md' ? 16 : 14;

  const content = (
    <>
      <EntityGlyph node={node} size={glyphSize} />
      <span className="truncate font-bold">{node.name}</span>
      {showCategory && (
        <span className="text-[10px] font-extrabold uppercase tracking-wider opacity-80 shrink-0">
          {getNodeCategoryLabel(node)}
        </span>
      )}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`inline-flex items-center max-w-full rounded-full border-[1.5px] transition-all hover:-translate-y-0.5 hover:shadow-[2px_2px_0_#1b2442] active:translate-y-0 active:shadow-none cursor-pointer ${badgeStyle} ${sizeClasses} ${className}`}
      >
        {content}
      </button>
    );
  }

  return (
    <span
      className={`inline-flex items-center max-w-full rounded-full border-[1.5px] ${badgeStyle} ${sizeClasses} ${className}`}
    >
      {content}
    </span>
  );
}

export function StrengthBadge({
  strength,
  size = 'sm',
}: {
  strength: SynergyStrength;
  size?: 'xs' | 'sm';
}) {
  const meta = SYNERGY_STRENGTH_META[strength];
  return (
    <span
      title={meta.description}
      className={`inline-flex items-center justify-center rounded-full border-[1.5px] tabular-nums ${meta.badgeClass} ${
        size === 'xs'
          ? 'h-[18px] min-w-[18px] px-1 text-[10px]'
          : 'h-[22px] min-w-[22px] px-1.5 text-[11px]'
      }`}
    >
      {meta.label}
    </span>
  );
}

export function KindBadge({
  kind,
  size = 'sm',
}: {
  kind: SynergyKind;
  size?: 'xs' | 'sm';
}) {
  const meta = SYNERGY_KIND_META[kind];
  return (
    <span
      className={`inline-flex items-center rounded-full border-[1.5px] font-bold whitespace-nowrap ${meta.badgeClass} ${
        size === 'xs' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-[11px]'
      }`}
    >
      {meta.label}
    </span>
  );
}
