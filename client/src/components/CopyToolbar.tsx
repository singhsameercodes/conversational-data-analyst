import { useState, type RefObject } from "react";
import { Check, Code2, Copy, Image, Table } from "lucide-react";
import type { AnalyticsResponse } from "../types/analytics";
import {
  copyJson,
  copyOrDownloadChartPng,
  copyText,
  tableToCsv,
} from "../utils/exportUtils";

interface CopyToolbarProps {
  response: AnalyticsResponse;
  chartRef: RefObject<HTMLDivElement>;
}

export function CopyToolbar({ response, chartRef }: CopyToolbarProps) {
  const [status, setStatus] = useState<string | null>(null);

  function flash(label: string) {
    setStatus(label);
    setTimeout(() => setStatus(null), 1800);
  }

  return (
    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80">
      <button
        type="button"
        onClick={async () => {
          await copyText(response.answer);
          flash("Answer copied");
        }}
        className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-300 hover:text-white bg-slate-800/80 hover:bg-slate-700 border border-slate-700 rounded-md px-2.5 py-1 transition"
      >
        <Copy className="h-3 w-3" />
        Copy Answer
      </button>

      {response.table && (
        <button
          type="button"
          onClick={async () => {
            await copyText(tableToCsv(response.table!));
            flash("CSV copied");
          }}
          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-300 hover:text-white bg-slate-800/80 hover:bg-slate-700 border border-slate-700 rounded-md px-2.5 py-1 transition"
        >
          <Table className="h-3 w-3" />
          Copy CSV
        </button>
      )}

      <button
        type="button"
        onClick={async () => {
          await copyJson(response);
          flash("JSON copied");
        }}
        className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-300 hover:text-white bg-slate-800/80 hover:bg-slate-700 border border-slate-700 rounded-md px-2.5 py-1 transition"
      >
        <Code2 className="h-3 w-3" />
        Copy JSON
      </button>

      {response.chart && (
        <button
          type="button"
          onClick={async () => {
            const mode = await copyOrDownloadChartPng(chartRef.current);
            flash(mode === "copied" ? "Chart PNG copied" : "Chart PNG downloaded");
          }}
          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-300 hover:text-white bg-slate-800/80 hover:bg-slate-700 border border-slate-700 rounded-md px-2.5 py-1 transition"
        >
          <Image className="h-3 w-3" />
          Copy Chart
        </button>
      )}

      {status && (
        <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400 font-medium ml-auto">
          <Check className="h-3 w-3" />
          {status}
        </span>
      )}
    </div>
  );
}
