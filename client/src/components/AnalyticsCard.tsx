import { useRef, useState } from "react";
import { AlertTriangle, ChevronDown, ChevronUp, ShieldCheck } from "lucide-react";
import type { AnalyticsResponse } from "../types/analytics";
import { ChartRenderer } from "./ChartRenderer";
import { CopyToolbar } from "./CopyToolbar";
import { DataTable } from "./DataTable";
import { KpiGrid } from "./KpiGrid";
import { MarkdownAnswer } from "./MarkdownAnswer";
import { PromptSuggestions } from "./PromptSuggestions";

interface AnalyticsCardProps {
  response: AnalyticsResponse;
  durationMs?: number;
  disabled?: boolean;
  onFollowUp: (question: string) => void;
}

export function AnalyticsCard({
  response,
  durationMs,
  disabled = false,
  onFollowUp,
}: AnalyticsCardProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const [showQuery, setShowQuery] = useState(false);

  const isOutOfScope = response.status === "out_of_scope";

  return (
    <div
      className={`rounded-2xl border p-4 sm:p-5 space-y-4 ${
        isOutOfScope
          ? "bg-amber-950/20 border-amber-800/50"
          : "bg-slate-900 border-slate-800"
      }`}
    >
      {/* Markdown Answer */}
      <div className="flex items-start gap-2.5">
        {isOutOfScope && (
          <AlertTriangle className="h-4 w-4 text-amber-400 mt-1 shrink-0" />
        )}
        <MarkdownAnswer content={response.answer} />
      </div>

      {/* Metadata pills & query transparency toggle */}
      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-950/60 border border-emerald-800/60 text-emerald-300 px-2.5 py-0.5">
          <ShieldCheck className="h-3 w-3" />
          Safe Read-Only ORM
        </span>
        {response.datasetsUsed.map((ds, idx) => (
          <span
            key={`${ds}-${idx}`}
            className="rounded-full bg-slate-800 border border-slate-700 text-slate-300 px-2.5 py-0.5 font-mono"
          >
            {ds}
          </span>
        ))}
        {durationMs !== undefined && durationMs > 0 && (
          <span className="text-slate-500 ml-auto">{(durationMs / 1000).toFixed(2)}s</span>
        )}
        <button
          type="button"
          onClick={() => setShowQuery((prev) => !prev)}
          className="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300"
        >
          {showQuery ? "Hide query" : "View query"}
          {showQuery ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        </button>
      </div>

      {showQuery && (
        <pre className="text-[11px] font-mono bg-slate-950 border border-slate-800 rounded-lg p-3 text-slate-300 overflow-x-auto whitespace-pre-wrap">
          {response.queryPreview}
        </pre>
      )}

      {/* Generative UI Blocks */}
      {response.kpis.length > 0 && <KpiGrid kpis={response.kpis} />}
      {response.chart && <ChartRenderer chart={response.chart} chartRef={chartRef} />}
      {response.table && <DataTable table={response.table} />}

      {/* Follow-ups */}
      {response.suggestedFollowUps.length > 0 && (
        <div className="space-y-2">
          <p className="text-[11px] text-slate-400 font-medium">Suggested follow-ups</p>
          <PromptSuggestions
            questions={response.suggestedFollowUps}
            onSelect={onFollowUp}
            disabled={disabled}
          />
        </div>
      )}

      <CopyToolbar response={response} chartRef={chartRef} />
    </div>
  );
}
