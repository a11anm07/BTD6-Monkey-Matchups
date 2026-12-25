import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Grid3X3,
  Network,
  Search,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { ALL_NODES, DATASET } from '../data';
import type { AnyNode } from '../data/types';
import type { GraphPreset } from '../engine/synergyEngine';
import { EntityGlyph } from './EntityBadge';
import { getNodeBadgeClasses, getNodeCategoryLabel, PRESET_META } from './theme';

export type ActiveView = 'graph' | 'matrix' | 'squad';

interface TopBarProps {
  activeView: ActiveView;
  activePreset?: GraphPreset;
  onViewChange: (view: ActiveView) => void;
  chimpsMode: boolean;
  onToggleChimps: () => void;
  visibleEdgeCount: number;
  visibleTowerCount: number;
  visibleHeroCount: number;
  visibleMkCount: number;
  onSelectNode: (nodeId: string) => void;
}

function scoreMatch(node: AnyNode, query: string): number {
  const q = query.trim().toLowerCase();
  if (!q) return 0;
  const name = node.name.toLowerCase();
  if (name === q) return 1000;
  if (name.startsWith(q)) return 600;
  if (name.includes(q)) return 350;
  if (node.id.toLowerCase().includes(q)) return 200;

  if (node.nodeType === 'tower') {
    if (node.paragonName?.toLowerCase().includes(q)) return 180;
    if (node.category.toLowerCase().includes(q)) return 120;
    if (node.roles.some((r) => r.toLowerCase().includes(q))) return 90;
  } else if (node.nodeType === 'hero') {
    if (node.roles.some((r) => r.toLowerCase().includes(q))) return 90;
    if (node.summary.toLowerCase().includes(q)) return 60;
  } else {
    if (node.tree.toLowerCase().includes(q)) return 110;
    if (node.tags.some((t) => t.toLowerCase().includes(q))) return 80;
    if (node.description.toLowerCase().includes(q)) return 50;
  }
  return 0;
}

export function TopBar({
  activeView,
  activePreset = 'all',
  onViewChange,
  chimpsMode,
  onToggleChimps,
  visibleEdgeCount,
  visibleTowerCount,
  visibleHeroCount,
  visibleMkCount,
  onSelectNode,
}: TopBarProps) {
  const [query, setQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const searchResults = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed) return [];
    return ALL_NODES.filter((node) => !(chimpsMode && node.nodeType === 'mk'))
      .map((node) => ({ node, score: scoreMatch(node, trimmed) }))
      .filter((entry) => entry.score > 0)
      .sort(
        (a, b) =>
          b.score - a.score ||
          a.node.name.localeCompare(b.node.name),
      )
      .slice(0, 12)
      .map((entry) => entry.node);
  }, [query, chimpsMode]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, chimpsMode]);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const handlePick = (node: AnyNode) => {
    onSelectNode(node.id);
    setQuery('');
    setDropdownOpen(false);
    inputRef.current?.blur();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setDropdownOpen(false);
      return;
    }
    if (!dropdownOpen && searchResults.length > 0 && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setDropdownOpen(true);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (searchResults.length > 0) {
        setActiveIndex((prev) => (prev + 1) % searchResults.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (searchResults.length > 0) {
        setActiveIndex((prev) => (prev - 1 + searchResults.length) % searchResults.length);
      }
    } else if (e.key === 'Enter' && searchResults.length > 0) {
      e.preventDefault();
      const target = searchResults[activeIndex] ?? searchResults[0];
      if (target) handlePick(target);
    }
  };

  const mkDisplayCount = chimpsMode ? 0 : visibleMkCount;
  const activePresetLabel =
    PRESET_META.find((p) => p.id === activePreset)?.label ?? 'All Entities';

  const navItems: Array<{ id: ActiveView; label: string; icon: typeof Network }> = [
    { id: 'graph', label: 'Network Map', icon: Network },
    { id: 'matrix', label: 'Synergy Matrix', icon: Grid3X3 },
    { id: 'squad', label: 'Squad Builder', icon: Users },
  ];

  return (
    <header className="h-14 shrink-0 border-b border-[#334155] bg-[#111827] px-3.5 flex items-center justify-between gap-3 z-30">
      {/* Brand + Dataset Pill */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2 shrink-0">
          <svg
            width="28"
            height="28"
            viewBox="0 0 28 28"
            fill="none"
            className="shrink-0"
            aria-hidden="true"
          >
            <rect
              x="1.5"
              y="1.5"
              width="25"
              height="25"
              rx="6"
              fill="#0B1120"
              stroke="#334155"
              strokeWidth="1.5"
            />
            <circle cx="14" cy="14" r="8.5" stroke="#06B6D4" strokeWidth="1.2" strokeDasharray="3 2.5" />
            <circle cx="14" cy="14" r="4.2" fill="#F43F5E33" stroke="#F43F5E" strokeWidth="1.5" />
            <circle cx="14" cy="5.5" r="2" fill="#3B82F6" />
            <circle cx="21.4" cy="18.3" r="2" fill="#22C55E" />
            <circle cx="6.6" cy="18.3" r="2" fill="#F59E0B" />
          </svg>
          <div className="flex items-center gap-2">
            <h1 className="text-sm font-bold tracking-tight text-slate-50 whitespace-nowrap">
              BTD6 Synergy Atlas
            </h1>
            <span className="rounded bg-cyan-500/15 border border-cyan-500/40 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-cyan-300 tabular-nums">
              v{DATASET.meta.gameVersion}
            </span>
          </div>
        </div>

        <div
          data-testid="dataset-counts-pill"
          title={`Live counts for the active "${activePresetLabel}" preset and sidebar filters`}
          className="hidden xl:flex items-center gap-1.5 rounded-full border border-[#334155] bg-[#0B1120]/90 px-2.5 py-1 text-[11px] text-slate-300 whitespace-nowrap tabular-nums"
        >
          <span className="text-blue-300 font-medium">{visibleTowerCount} Monkeys</span>
          <span className="text-slate-600">·</span>
          <span className="text-rose-300 font-medium">{visibleHeroCount} Heroes</span>
          <span className="text-slate-600">·</span>
          <span className={chimpsMode ? 'text-slate-500 line-through' : 'text-cyan-300 font-medium'}>
            {mkDisplayCount} MK
          </span>
          <span className="text-slate-600">·</span>
          <span className="text-emerald-300 font-medium">{visibleEdgeCount} Synergies</span>
        </div>
      </div>

      {/* Instant Search Autocomplete */}
      <div ref={containerRef} className="relative flex-1 max-w-sm min-w-[200px]">
        <div className="relative flex items-center">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
          <input
            ref={inputRef}
            id="atlas-global-search"
            name="atlas-global-search"
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setDropdownOpen(true);
            }}
            onFocus={() => {
              if (query.trim()) setDropdownOpen(true);
            }}
            onKeyDown={handleKeyDown}
            placeholder={
              chimpsMode
                ? 'Search Heroes or Monkeys (MK disabled)...'
                : 'Search Heroes, Monkeys, or MK...'
            }
            aria-label="Search entities"
            role="combobox"
            aria-expanded={dropdownOpen && searchResults.length > 0}
            aria-autocomplete="list"
            className="w-full rounded-md border border-[#334155] bg-[#1E293B] pl-8 pr-7 py-1.5 text-xs text-slate-100 placeholder:text-slate-400 focus:border-cyan-400/70 focus:outline-none focus:ring-1 focus:ring-cyan-400/40 transition-colors"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setDropdownOpen(false);
              }}
              aria-label="Clear search"
              className="absolute right-2 text-slate-400 hover:text-slate-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {dropdownOpen && query.trim().length > 0 && (
          <div
            role="listbox"
            className="absolute left-0 right-0 top-full mt-1.5 rounded-lg border border-[#334155] bg-[#111827] shadow-2xl overflow-hidden z-50 max-h-80 overflow-y-auto"
          >
            {searchResults.length === 0 ? (
              <div className="px-3 py-3 text-xs text-slate-400">
                No matching {chimpsMode ? 'Heroes or Monkeys' : 'entities'} for “{query}”.
              </div>
            ) : (
              searchResults.map((node, index) => {
                const isActive = index === activeIndex;
                return (
                  <button
                    key={node.id}
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => handlePick(node)}
                    className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-left text-xs transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#1E293B] text-white'
                        : 'text-slate-200 hover:bg-[#1E293B]/70'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <EntityGlyph node={node} size={15} />
                      <span className="font-medium truncate">{node.name}</span>
                    </div>
                    <span
                      className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-medium ${getNodeBadgeClasses(node)}`}
                    >
                      {getNodeCategoryLabel(node)}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* View Switcher + CHIMPS Mode */}
      <div className="flex items-center gap-2.5 shrink-0">
        <nav
          aria-label="Primary view switcher"
          className="inline-flex items-center rounded-lg border border-[#334155] bg-[#0B1120] p-0.5"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onViewChange(item.id)}
                aria-pressed={active}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                  active
                    ? 'bg-[#1E293B] text-slate-50 shadow-sm ring-1 ring-slate-600/80'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={onToggleChimps}
          aria-pressed={chimpsMode}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
            chimpsMode
              ? 'border-rose-500/80 bg-rose-500/20 text-rose-100 shadow-[0_0_12px_rgba(244,63,94,0.25)]'
              : 'border-[#334155] bg-[#1E293B] text-slate-200 hover:border-amber-500/60 hover:text-amber-200'
          }`}
        >
          {chimpsMode ? (
            <ShieldAlert className="w-3.5 h-3.5 text-amber-300" />
          ) : (
            <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
          )}
          <span>CHIMPS Mode</span>
          {chimpsMode && (
            <span className="rounded bg-amber-500/25 border border-amber-400/60 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-200">
              MK Disabled
            </span>
          )}
        </button>
      </div>
    </header>
  );
}
