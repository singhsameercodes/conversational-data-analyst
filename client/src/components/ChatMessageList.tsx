import { useEffect, useRef } from "react";
import { AlertCircle, Bot, Loader2, User } from "lucide-react";
import type { ChatMessage } from "../types/analytics";
import { AnalyticsCard } from "./AnalyticsCard";

interface ChatMessageListProps {
  messages: ChatMessage[];
  loading: boolean;
  onFollowUp: (question: string) => void;
}

export function ChatMessageList({
  messages,
  loading,
  onFollowUp,
}: ChatMessageListProps) {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  return (
    <div className="space-y-5">
      {messages.map((msg) =>
        msg.role === "user" ? (
          <div key={msg.id} className="flex justify-end gap-2.5">
            <div className="max-w-xl rounded-2xl rounded-tr-sm bg-blue-600 text-white px-4 py-2.5 text-sm shadow break-words">
              {msg.content}
            </div>
            <div className="h-8 w-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0 text-slate-300">
              <User className="h-4 w-4" />
            </div>
          </div>
        ) : (
          <div key={msg.id} className="flex gap-2.5 items-start">
            <div className="h-8 w-8 rounded-full bg-blue-600/20 border border-blue-500/40 flex items-center justify-center shrink-0 text-blue-400">
              <Bot className="h-4 w-4" />
            </div>
            <div className="flex-1 min-w-0">
              {msg.errorMessage ? (
                <div className="rounded-xl bg-red-950/40 border border-red-800/70 px-4 py-3 text-sm text-red-200 flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 text-red-400 mt-0.5 shrink-0" />
                  <span>{msg.errorMessage}</span>
                </div>
              ) : (
                msg.response && (
                  <AnalyticsCard
                    response={msg.response}
                    durationMs={msg.durationMs}
                    disabled={loading}
                    onFollowUp={onFollowUp}
                  />
                )
              )}
            </div>
          </div>
        ),
      )}

      {loading && (
        <div className="flex gap-2.5 items-center">
          <div className="h-8 w-8 rounded-full bg-blue-600/20 border border-blue-500/40 flex items-center justify-center text-blue-400">
            <Loader2 className="h-4 w-4 animate-spin" />
          </div>
          <div className="rounded-xl bg-slate-900 border border-slate-800 px-4 py-2.5 text-xs text-slate-300">
            Selecting dataset → Executing safe Drizzle query → Generating visualization...
          </div>
        </div>
      )}

      <div ref={endRef} />
    </div>
  );
}
