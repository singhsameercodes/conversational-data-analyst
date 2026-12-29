import { useEffect, useRef, useState, type RefObject } from "react";
import { AlertCircle, Check, Code2, Copy, Image, Table } from "lucide-react";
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
  const [toast, setToast] = useState<{ label: string; isError?: boolean } | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  function flash(label: string, isError = false) {
    if (timerRef.current) clearTimeout(timerRef.current);
    setToast({ label, isError });
    timerRef.current = setTimeout(() => setToast(null), 2200);
  }

  async function runAction(action: () => Promise<string>, fallbackError: string) {
    try {
      const label = await action();
      flash(label);
    } catch {
      flash(fallbackError, true);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80">
      <button
        type="button"
        onClick={() =>
          void runAction(async () => {
            await copyText(response.answer);
            return "Answer copied";
          }, "Copy failed")
        }
        className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-300 hover:text-white bg-slate-800/80 hover:bg-slate-700 border border-slate-700 rounded-md px-2.5 py-1 transition"
      >
        <Copy className="h-3 w-3" />
        Copy Answer
      </button>

      {response.table && (
        <button
          type="button"
          onClick={() =>
            void runAction(async () => {
              await copyText(tableToCsv(response.table!));
              return "CSV copied";
            }, "CSV copy failed")
          }
          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-300 hover:text-white bg-slate-800/80 hover:bg-slate-700 border border-slate-700 rounded-md px-2.5 py-1 transition"
        >
          <Table className="h-3 w-3" />
          Copy CSV
        </button>
      )}

      <button
        type="button"
        onClick={() =>
          void runAction(async () => {
            await copyJson(response);
            return "JSON copied";
          }, "JSON copy failed")
        }
        className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-300 hover:text-white bg-slate-800/80 hover:bg-slate-700 border border-slate-700 rounded-md px-2.5 py-1 transition"
      >
        <Code2 className="h-3 w-3" />
        Copy JSON
      </button>

      {response.chart && (
        <button
          type="button"
          onClick={() =>
            void runAction(async () => {
              const mode = await copyOrDownloadChartPng(chartRef.current);
              return mode === "copied" ? "Chart PNG copied" : "Chart PNG downloaded";
            }, "Chart export failed")
          }
          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-300 hover:text-white bg-slate-800/80 hover:bg-slate-700 border border-slate-700 rounded-md px-2.5 py-1 transition"
        >
          <Image className="h-3 w-3" />
          Copy Chart
        </button>
      )}

      {toast && (
        <span
          role="status"
          className={`inline-flex items-center gap-1 text-[11px] font-medium ml-auto ${
            toast.isError ? "text-red-400" : "text-emerald-400"
          }`}
        >
          {toast.isError ? <AlertCircle className="h-3 w-3" /> : <Check className="h-3 w-3" />}
          {toast.label}
        </span>
      )}
    </div>
  );
}
