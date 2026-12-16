import { useEffect, useRef, useState } from 'react';
import { MessageSquare, Send, Trash2 } from 'lucide-react';
import { chatApi } from '../lib/api.ts';
import type { ChatMessageRecord, UserProfile } from '../types/career.ts';

interface CareerAssistantViewProps {
  user: UserProfile;
}

const STARTER_PROMPTS = [
  'What roles best match my current education stream and skill set?',
  'How should I structure a 60-day study plan for my target role?',
  'Help me turn my academic projects into stronger resume bullet points.',
  'What leadership experiences should I highlight for entry-level interviews?',
];

export function CareerAssistantView({ user }: CareerAssistantViewProps) {
  const [messages, setMessages] = useState<ChatMessageRecord[]>([]);
  const [streamingText, setStreamingText] = useState('');
  const [pendingUserMsg, setPendingUserMsg] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    chatApi
      .getHistory()
      .then((res) => {
        if (active) setMessages(res.messages);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load chat history.');
      })
      .finally(() => {
        if (active) setLoadingHistory(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingText, pendingUserMsg]);

  async function sendText(text: string) {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    setError(null);
    setSending(true);
    setInput('');
    setPendingUserMsg(trimmed);
    setStreamingText('');

    try {
      await chatApi.streamMessage(trimmed, {
        onDelta: (delta) => {
          setStreamingText((prev) => prev + delta);
        },
        onDone: ({ userMessage, assistantMessage }) => {
          setMessages((prev) => [...prev, userMessage, assistantMessage]);
          setPendingUserMsg(null);
          setStreamingText('');
        },
        onError: (errMsg) => {
          setError(errMsg);
          setPendingUserMsg(null);
          setStreamingText('');
        },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send message.');
      setPendingUserMsg(null);
      setStreamingText('');
    } finally {
      setSending(false);
    }
  }

  async function handleClearHistory() {
    setError(null);
    try {
      await chatApi.clearHistory();
      setMessages([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not clear history.');
    }
  }

  return (
    <div className="flex flex-col h-[calc(100vh-8.5rem)] min-h-[540px] animate-panel-enter">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            AI Career Assistant
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Context-aware advisor synced with your profile ({user.educationStream || 'General'} ·{' '}
            {user.targetRole || 'Career Exploration'}) and persistent conversation history.
          </p>
        </div>

        {messages.length > 0 ? (
          <button
            type="button"
            onClick={handleClearHistory}
            disabled={sending}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear History</span>
          </button>
        ) : null}
      </div>

      {error ? (
        <div
          role="alert"
          className="mt-3 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 text-xs text-red-700 dark:text-red-300"
        >
          {error}
        </div>
      ) : null}

      {/* Conversation Area */}
      <div className="mt-4 flex-1 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] p-5 space-y-4">
        {loadingHistory ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Loading conversation history...
          </p>
        ) : messages.length === 0 && !pendingUserMsg ? (
          <div className="h-full flex flex-col items-center justify-center text-center max-w-xl mx-auto py-8">
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400">
              <MessageSquare className="h-5 w-5" />
            </div>
            <h2 className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-white">
              Ask anything about your career path
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Your assistant reads your education stream, skills, goals, and latest resume summary
              to give personalized advice.
            </p>
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendText(prompt)}
                  className="text-left rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1528] p-3 text-xs text-slate-700 dark:text-slate-300 hover:border-violet-500 transition-colors cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[82%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-[#0B1528] dark:bg-violet-600 text-white'
                      : 'border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1528] text-slate-800 dark:text-slate-100'
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}

            {pendingUserMsg ? (
              <div className="flex justify-end">
                <div className="max-w-[82%] rounded-xl bg-[#0B1528] dark:bg-violet-600 px-4 py-3 text-sm leading-relaxed text-white whitespace-pre-wrap">
                  {pendingUserMsg}
                </div>
              </div>
            ) : null}

            {sending ? (
              <div className="flex justify-start">
                <div className="max-w-[82%] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1528] px-4 py-3 text-sm leading-relaxed text-slate-800 dark:text-slate-100 whitespace-pre-wrap">
                  {streamingText || 'Thinking...'}
                </div>
              </div>
            ) : null}
            <div ref={bottomRef} />
          </>
        )}
      </div>

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendText(input);
        }}
        className="mt-3 flex gap-2.5"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about career transitions, interview strategy, certifications, or salary negotiation..."
          className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F1E38] px-4 py-3 text-sm text-slate-900 dark:text-white focus:border-violet-600 focus:outline-none"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="inline-flex items-center gap-2 rounded-xl bg-violet-600 hover:bg-violet-500 px-5 py-3 text-xs font-semibold text-white transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
        >
          <Send className="h-4 w-4" />
          <span>{sending ? 'Sending...' : 'Send'}</span>
        </button>
      </form>
    </div>
  );
}
