import { useCallback, useEffect, useRef, useState } from "react";
import { BarChart3 } from "lucide-react";
import { ChatInput } from "./components/ChatInput";
import { ChatMessageList } from "./components/ChatMessageList";
import { Header } from "./components/Header";
import { PromptSuggestions } from "./components/PromptSuggestions";
import { askAnalyst, fetchExamples, fetchHealth } from "./services/api";
import type { ChatMessage, HealthData } from "./types/analytics";

const DEFAULT_EXAMPLES: string[] = [
  "Show monthly onboarding applications by customer segment.",
  "Which branches have the highest rejection rate?",
  "Compare retail and SME onboarding volumes.",
  "Show the top five customers by transaction value.",
];

export function App() {
  const [threadId, setThreadId] = useState<string>(() => crypto.randomUUID());
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [examples, setExamples] = useState<string[]>(DEFAULT_EXAMPLES);
  const [health, setHealth] = useState<HealthData | null>(null);
  const [healthError, setHealthError] = useState(false);
  const [loading, setLoading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const epochRef = useRef(0);

  useEffect(() => {
    fetchHealth()
      .then((h) => {
        setHealth(h);
        setHealthError(false);
      })
      .catch(() => setHealthError(true));

    fetchExamples()
      .then(setExamples)
      .catch(() => {
        /* keep default examples */
      });

    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleSend = useCallback(
    async (question: string) => {
      const epoch = epochRef.current;
      const controller = new AbortController();
      abortRef.current = controller;

      const userMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: "user",
        content: question,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userMsg]);
      setLoading(true);

      try {
        const result = await askAnalyst({
          question,
          threadId,
          signal: controller.signal,
        });
        if (epoch !== epochRef.current) return;
        setThreadId(result.threadId);
        setMessages((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            timestamp: new Date().toISOString(),
            durationMs: result.durationMs,
            response: result.data,
          },
        ]);
      } catch (err) {
        if (epoch !== epochRef.current) return;
        if (err instanceof DOMException && err.name === "AbortError") return;
        setMessages((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            timestamp: new Date().toISOString(),
            errorMessage:
              err instanceof Error
                ? err.message
                : "Something went wrong while analyzing your question.",
          },
        ]);
      } finally {
        if (epoch === epochRef.current) {
          setLoading(false);
        }
      }
    },
    [threadId],
  );

  function handleNewChat() {
    epochRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(false);
    setMessages([]);
    setThreadId(crypto.randomUUID());
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      <Header health={health} healthError={healthError} onNewChat={handleNewChat} />

      <main className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
        <div className="max-w-5xl mx-auto">
          {messages.length === 0 ? (
            <div className="py-12 sm:py-16 text-center space-y-6">
              <div className="mx-auto h-14 w-14 rounded-2xl bg-blue-600/15 border border-blue-500/30 flex items-center justify-center text-blue-400">
                <BarChart3 className="h-7 w-7" />
              </div>
              <div className="space-y-2 max-w-2xl mx-auto">
                <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                  Ask your banking data anything
                </h2>
                <p className="text-sm text-slate-400">
                  Powered by an autonomous LangGraph agent with DeepSeek Flash and safe,
                  read-only Drizzle ORM queries over SQLite banking datasets.
                </p>
              </div>
              <div className="flex justify-center">
                <PromptSuggestions
                  questions={examples}
                  onSelect={handleSend}
                  disabled={loading}
                />
              </div>
            </div>
          ) : (
            <ChatMessageList
              messages={messages}
              loading={loading}
              onFollowUp={handleSend}
            />
          )}
        </div>
      </main>

      <ChatInput onSend={handleSend} disabled={loading} />
    </div>
  );
}

export default App;
