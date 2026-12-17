"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { usePathname } from "next/navigation";

type AiMessage = {
  role: "user" | "assistant";
  content: string;
};

export default function AiAssistantWidget() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending, isOpen]);

  async function sendQuestion(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    const content = question.trim();

    if (!content || sending) {
      return;
    }

    const nextMessages = [
      ...messages.slice(-15),
      { role: "user" as const, content },
    ];

    setMessages(nextMessages);
    setQuestion("");
    setSending(true);
    setError("");

    try {
      const response = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: nextMessages }),
      });

      const result = (await response.json()) as {
        answer?: string;
        error?: string;
      };

      if (!response.ok) {
        throw new Error(result.error ?? "Gagal menghubungi AI.");
      }

      const answer = result.answer;

      if (!answer) {
        throw new Error("AI tidak memberikan jawaban. Coba lagi.");
      }

      setMessages((current) => [
        ...current,
        { role: "assistant", content: answer },
      ]);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Gagal menghubungi AI. Coba lagi.",
      );
    } finally {
      setSending(false);
    }
  }

  function handleQuestionKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void sendQuestion();
    }
  }

  if (pathname.startsWith("/login") || pathname.startsWith("/register")) {
    return null;
  }

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {isOpen && (
        <section
          aria-label="AI Assistant"
          className="mb-3 w-[min(22rem,calc(100vw-2.5rem))] overflow-hidden rounded-2xl border border-white/10 bg-[#111318] text-white shadow-2xl shadow-black/40"
        >
          <div className="flex items-start justify-between border-b border-white/[0.08] px-4 py-4">
            <div>
              <p className="text-sm font-bold">Naik Kelas AI</p>
              <p className="mt-1 text-xs text-[#9ca3af]">
                Ada yang ingin kamu tanyakan?
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Tutup AI Assistant"
              className="rounded-lg p-1 text-[#9ca3af] transition hover:bg-white/[0.08] hover:text-white"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                fill="none"
                className="h-5 w-5"
              >
                <path
                  d="m5 5 10 10M15 5 5 15"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>

          <div
            aria-live="polite"
            className="max-h-72 space-y-3 overflow-y-auto px-4 py-3"
          >
            {messages.length === 0 ? (
              <p className="rounded-xl bg-white/[0.04] p-3 text-xs leading-5 text-[#b4bdc9]">
                Tanya tentang strategi belajar, materi kuliah, atau cara
                menemukan tutor yang tepat.
              </p>
            ) : (
              messages.map((message, index) => (
                <div
                  key={`${message.role}-${index}`}
                  className={`flex ${
                    message.role === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  <p
                    className={`max-w-[90%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm leading-5 ${
                      message.role === "user"
                        ? "bg-blue-600 text-white"
                        : "border border-white/[0.08] bg-white/[0.05] text-[#e5e7eb]"
                    }`}
                  >
                    {message.content}
                  </p>
                </div>
              ))
            )}
            {sending && (
              <p className="text-xs text-[#9ca3af]">AI sedang menjawab...</p>
            )}
            <div ref={messagesEndRef} />
          </div>

          <form onSubmit={(event) => void sendQuestion(event)} className="p-4 pt-1">
            <label htmlFor="ai-assistant-question" className="sr-only">
              Pertanyaan untuk AI Assistant
            </label>
            <textarea
              id="ai-assistant-question"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={handleQuestionKeyDown}
              rows={3}
              maxLength={4000}
              placeholder="Contoh: Skill apa yang cocok untuk saya pelajari?"
              className="w-full resize-none rounded-xl border border-white/[0.1] bg-[#0b0d11] px-3 py-3 text-sm text-white outline-none placeholder:text-[#707887] focus:border-blue-500/50"
            />
            {error && (
              <p role="alert" className="mt-2 text-xs leading-5 text-red-300">
                {error}
              </p>
            )}
            <div className="mt-3 flex items-center justify-between gap-3">
              <p className="text-[11px] leading-4 text-[#8992a1]">
                Jawaban AI dapat keliru. Enter untuk kirim.
              </p>
              <button
                type="button"
                onClick={() => void sendQuestion()}
                disabled={sending || !question.trim()}
                className="shrink-0 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {sending ? "Mengirim..." : "Kirim"}
              </button>
            </div>
          </form>
        </section>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-label={isOpen ? "Tutup AI Assistant" : "Buka AI Assistant"}
        aria-expanded={isOpen}
        className="ml-auto flex h-12 w-12 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg shadow-blue-950/40 transition hover:bg-blue-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-300"
      >
        {isOpen ? (
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            fill="none"
            className="h-6 w-6"
          >
            <path
              d="m5 5 10 10M15 5 5 15"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
        ) : (
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            className="h-6 w-6"
          >
            <path
              d="M5 18.5 3.8 21l4.1-1.2c1.2.6 2.6.9 4.1.9 4.8 0 8.7-3.5 8.7-7.8S16.8 5 12 5s-8.7 3.5-8.7 7.9c0 2.1.9 4 2.4 5.6Z"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path
              d="M12.1 8.4 10 12h2.5l-.7 3.6 3.1-4.5h-2.6l1-2.7h-1.2Z"
              fill="currentColor"
            />
          </svg>
        )}
      </button>
    </div>
  );
}
