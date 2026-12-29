import type { KpiCard } from "../types/analytics";

export function KpiGrid({ kpis }: { kpis: KpiCard[] }) {
  if (kpis.length === 0) return null;

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {kpis.map((kpi, idx) => (
        <div
          key={`${kpi.label}-${idx}`}
          className="rounded-xl bg-slate-950/70 border border-slate-800 px-3.5 py-3"
        >
          <p className="text-[11px] uppercase tracking-wider text-slate-400 font-medium">
            {kpi.label}
          </p>
          <p className="text-lg sm:text-xl font-bold text-white mt-1 tabular-nums">
            {kpi.value}
          </p>
          {kpi.hint && (
            <p className="text-[11px] text-slate-500 mt-0.5 truncate">{kpi.hint}</p>
          )}
        </div>
      ))}
    </div>
  );
}
