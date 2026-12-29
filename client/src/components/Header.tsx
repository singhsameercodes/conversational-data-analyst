import { Database, RefreshCw, Sparkles } from "lucide-react";
import type { HealthData } from "../types/analytics";

interface HeaderProps {
  health: HealthData | null;
  healthError: boolean;
  onNewChat: () => void;
}

export function Header({ health, healthError, onNewChat }: HeaderProps) {
  return (
    <header className="border-b border-slate-800 bg-slate-900/90 backdrop-blur px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <div className="h-9 w-9 rounded-xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center text-blue-400">
          <Sparkles className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-base sm:text-lg font-semibold text-white leading-tight">
            Conversational Data Analyst
          </h1>
          <p className="text-xs text-slate-400">
            LangGraph Autonomous Agent · DeepSeek Flash · Drizzle ORM (SQLite)
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        {health ? (
          <>
            <div className="hidden md:flex items-center gap-2 text-xs text-slate-300 bg-slate-800/80 border border-slate-700 rounded-full px-3 py-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              <Database className="h-3.5 w-3.5 text-slate-400" />
              <span>
                {health.counts.branches} branches · {health.counts.customers} customers ·{" "}
                {health.counts.onboardingApplications} apps · {health.counts.transactions} txns
              </span>
            </div>
            <div className="flex md:hidden items-center gap-1.5 text-[11px] text-slate-300 bg-slate-800/80 border border-slate-700 rounded-full px-2.5 py-1">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              <span>DB Live</span>
            </div>
          </>
        ) : (
          <div
            className={`text-xs rounded-full px-3 py-1.5 border ${
              healthError
                ? "bg-red-950/60 border-red-800 text-red-300"
                : "bg-slate-800 border-slate-700 text-slate-400"
            }`}
          >
            {healthError ? "Backend offline" : "Connecting DB..."}
          </div>
        )}

        <button
          type="button"
          onClick={onNewChat}
          className="inline-flex items-center gap-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg px-3 py-1.5 transition"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          New Chat
        </button>
      </div>
    </header>
  );
}
