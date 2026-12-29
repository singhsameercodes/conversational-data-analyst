import { ArrowUpRight } from "lucide-react";

interface PromptSuggestionsProps {
  questions: string[];
  onSelect: (question: string) => void;
  disabled?: boolean;
}

export function PromptSuggestions({
  questions,
  onSelect,
  disabled = false,
}: PromptSuggestionsProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {questions.map((q) => (
        <button
          key={q}
          type="button"
          disabled={disabled}
          onClick={() => onSelect(q)}
          className="inline-flex items-center gap-1.5 text-xs text-slate-200 bg-slate-800/80 hover:bg-blue-600/20 hover:border-blue-500/50 border border-slate-700 rounded-full px-3 py-1.5 transition disabled:opacity-50"
        >
          <span>{q}</span>
          <ArrowUpRight className="h-3 w-3 text-slate-400" />
        </button>
      ))}
    </div>
  );
}
