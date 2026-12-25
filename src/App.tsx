import { DATASET } from './data';

export default function App() {
  const { meta } = DATASET;

  return (
    <main className="min-h-screen bg-[#0B1120] text-slate-100 flex items-center justify-center p-6">
      <section className="max-w-2xl w-full rounded-xl border border-slate-700/80 bg-[#111827] p-8 shadow-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-400">
          Bloons TD 6 Compiled Synergy Dataset
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-50">
          BTD6 Synergy Atlas — v{meta.gameVersion}
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Core data compiler and synergy engine initialized.
        </p>

        <dl className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-lg border border-slate-700/70 bg-[#1E293B] p-4">
            <dt className="text-xs text-slate-400">Towers</dt>
            <dd className="mt-1 text-2xl font-semibold text-blue-400">
              {meta.towerCount}
            </dd>
          </div>
          <div className="rounded-lg border border-slate-700/70 bg-[#1E293B] p-4">
            <dt className="text-xs text-slate-400">Heroes</dt>
            <dd className="mt-1 text-2xl font-semibold text-rose-400">
              {meta.heroCount}
            </dd>
          </div>
          <div className="rounded-lg border border-slate-700/70 bg-[#1E293B] p-4">
            <dt className="text-xs text-slate-400">Monkey Knowledge</dt>
            <dd className="mt-1 text-2xl font-semibold text-cyan-400">
              {meta.mkCount}
            </dd>
          </div>
          <div className="rounded-lg border border-slate-700/70 bg-[#1E293B] p-4">
            <dt className="text-xs text-slate-400">Synergies</dt>
            <dd className="mt-1 text-2xl font-semibold text-emerald-400">
              {meta.totalSynergyCount}
            </dd>
          </div>
        </dl>
      </section>
    </main>
  );
}
