import { useState, type FormEvent, type KeyboardEvent } from "react";
import { Send } from "lucide-react";

interface ChatInputProps {
  onSend: (question: string) => void;
  disabled: boolean;
}

const MAX_LEN = 500;

export function ChatInput({ onSend, disabled }: ChatInputProps) {
  const [value, setValue] = useState("");
  const trimmed = value.trim();

  function submit() {
    if (disabled || trimmed.length < 2) return;
    onSend(trimmed);
    setValue("");
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    submit();
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="border-t border-slate-800 bg-slate-900/90 px-4 sm:px-6 py-3"
    >
      <div className="max-w-5xl mx-auto flex items-end gap-2">
        <div className="flex-1 relative">
          <textarea
            id="chat-question-input"
            name="question"
            aria-label="Ask a banking business question"
            rows={1}
            value={value}
            maxLength={MAX_LEN}
            disabled={disabled}
            onKeyDown={handleKeyDown}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Ask a banking question..."
            className="w-full resize-none overflow-hidden rounded-xl bg-slate-950 border border-slate-700 focus:border-blue-500 focus:outline-none px-4 py-2.5 pr-16 text-sm text-slate-100 placeholder:text-slate-500 disabled:opacity-60"
          />
          <span className="absolute right-3 bottom-2.5 text-[11px] text-slate-500">
            {value.length}/{MAX_LEN}
          </span>
        </div>
        <button
          type="submit"
          disabled={disabled || trimmed.length < 2}
          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 disabled:text-slate-400 text-white text-sm font-medium px-4 py-2.5 transition"
        >
          <Send className="h-4 w-4" />
          <span className="hidden sm:inline">Ask</span>
        </button>
      </div>
    </form>
  );
}
