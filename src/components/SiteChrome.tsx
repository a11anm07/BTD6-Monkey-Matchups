import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { DATASET } from '../data';

interface SiteHeaderProps {
  chimpsMode: boolean;
  onToggleChimps: () => void;
  onBrandClick?: () => void;
  variant?: 'btd' | 'paper';
}

function BrandMark() {
  return (
    <svg
      width="40"
      height="40"
      viewBox="0 0 36 36"
      fill="none"
      className="shrink-0 w-8 h-8 sm:w-10 sm:h-10 -rotate-6"
      aria-hidden="true"
    >
      <rect
        x="2.5"
        y="2.5"
        width="31"
        height="31"
        rx="9"
        fill="#f5dd90"
        stroke="#1b2442"
        strokeWidth="2.8"
      />
      <circle
        cx="18"
        cy="18"
        r="5.2"
        fill="#f76c5e"
        stroke="#1b2442"
        strokeWidth="2"
      />
      <circle
        cx="18"
        cy="8.5"
        r="2.6"
        fill="#586ba4"
        stroke="#1b2442"
        strokeWidth="1.5"
      />
      <circle
        cx="26.5"
        cy="23.2"
        r="2.6"
        fill="#324376"
        stroke="#1b2442"
        strokeWidth="1.5"
      />
      <circle
        cx="9.5"
        cy="23.2"
        r="2.6"
        fill="#f68e5f"
        stroke="#1b2442"
        strokeWidth="1.5"
      />
    </svg>
  );
}

export function SiteHeader({
  chimpsMode,
  onToggleChimps,
  onBrandClick,
  variant = 'paper',
}: SiteHeaderProps) {
  const isBtd = variant === 'btd';

  const brandInner = (
    <>
      <BrandMark />
      <span
        className={
          isBtd
            ? 'btd-title uppercase text-[19px] sm:text-[32px] leading-none'
            : 'font-display text-[17px] sm:text-[30px] tracking-[-0.045em] text-[#1b2442] leading-tight'
        }
      >
        BTD6 Synergy Atlas
      </span>
      <span
        className={
          isBtd
            ? 'hidden md:inline-flex items-center rounded-full border-2 border-[#2e1c0a] bg-gradient-to-b from-[#ffe470] to-[#e49e1c] px-2.5 py-0.5 text-[11px] font-extrabold text-[#221204] shadow-[0_2px_0_#2e1c0a] tabular-nums leading-none'
            : 'hidden md:inline-flex items-center rounded-full border-2 border-[#1b2442] bg-[#fffbf0] px-2 py-0.5 text-[11px] font-extrabold text-[#1b2442] tabular-nums leading-none'
        }
      >
        v{DATASET.meta.gameVersion}
      </span>
    </>
  );

  return (
    <header className="relative z-10 w-[min(1152px,92%)] mx-auto pt-5 pb-3 sm:pt-7 sm:pb-4 flex items-center justify-between gap-3">
      {onBrandClick ? (
        <button
          type="button"
          onClick={onBrandClick}
          className="inline-flex items-center gap-2 sm:gap-2.5 text-left cursor-pointer hover:-translate-y-0.5 transition-transform"
        >
          {brandInner}
        </button>
      ) : (
        <div className="inline-flex items-center gap-2 sm:gap-2.5">
          {brandInner}
        </div>
      )}

      {isBtd ? (
        <button
          type="button"
          onClick={onToggleChimps}
          aria-pressed={chimpsMode}
          className={`btd-glossy-btn inline-flex items-center gap-1.5 sm:gap-2 rounded-full px-3 sm:px-5 min-h-[40px] sm:min-h-[46px] text-xs sm:text-[15px] font-extrabold text-white shrink-0 cursor-pointer ${
            chimpsMode
              ? 'bg-gradient-to-b from-[#ff6b4a] to-[#cc2929]'
              : 'bg-gradient-to-b from-[#31b6ff] to-[#1279d8]'
          }`}
        >
          <span className="relative z-10 inline-flex items-center gap-1.5 sm:gap-2">
            {chimpsMode ? (
              <ShieldAlert className="w-4 h-4 shrink-0 text-white" strokeWidth={2.5} />
            ) : (
              <ShieldCheck className="w-4 h-4 shrink-0 text-white" strokeWidth={2.4} />
            )}
            <span className="whitespace-nowrap drop-shadow-[0_1px_1px_rgba(0,0,0,0.45)]">
              CHIMPS Mode
            </span>
            {chimpsMode && (
              <span className="rounded-full border border-[#3a2008] bg-[#ffe46b] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-[#241305] leading-none">
                No MK
              </span>
            )}
          </span>
        </button>
      ) : (
        <button
          type="button"
          onClick={onToggleChimps}
          aria-pressed={chimpsMode}
          className={`yt-btn inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-5 min-h-[40px] sm:min-h-[46px] text-xs sm:text-[15px] font-extrabold text-[#1b2442] shrink-0 cursor-pointer ${
            chimpsMode ? 'bg-[#f5dd90]' : 'bg-[#fffdf7]'
          }`}
        >
          {chimpsMode ? (
            <ShieldAlert className="w-4 h-4 shrink-0 text-[#1b2442]" strokeWidth={2.4} />
          ) : (
            <ShieldCheck className="w-4 h-4 shrink-0 text-[#1b2442]" strokeWidth={2.2} />
          )}
          <span className="whitespace-nowrap">CHIMPS Mode</span>
          {chimpsMode && (
            <span className="rounded-full bg-[#324376] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#fffdf7] leading-none">
              No MK
            </span>
          )}
        </button>
      )}
    </header>
  );
}

export function SiteFooter({ variant = 'paper' }: { variant?: 'btd' | 'paper' }) {
  const isBtd = variant === 'btd';
  return (
    <footer
      className={`relative z-10 w-[min(1152px,92%)] mx-auto mt-16 border-t-2 border-dashed py-7 flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left ${
        isBtd ? 'border-[#f5dd90]/30' : 'border-[#324376]/25'
      }`}
    >
      <span
        className={
          isBtd
            ? 'btd-title uppercase text-lg'
            : 'font-display text-lg text-[#1b2442]'
        }
      >
        BTD6 Synergy Atlas
      </span>
      <span
        className={`text-sm font-medium ${
          isBtd ? 'text-[#f5e7c2]' : 'text-[#586ba4]'
        }`}
      >
        Bloons TD 6 v{DATASET.meta.gameVersion} · Heroes, Monkeys &amp; Monkey Knowledge
      </span>
    </footer>
  );
}
