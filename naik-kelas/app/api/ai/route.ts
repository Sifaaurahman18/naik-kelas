import { createClient } from "../../../lib/supabase/server";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

const MAX_MESSAGES = 16;
const MAX_MESSAGE_LENGTH = 4000;
const MAX_TOTAL_LENGTH = 12000;

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return Response.json(
      { error: "Masuk ke akun terlebih dahulu untuk menggunakan AI." },
      { status: 401 },
    );
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Format permintaan tidak valid." },
      { status: 400 },
    );
  }

  const messages = (
    body as { messages?: unknown } | null
  )?.messages;

  if (!Array.isArray(messages) || messages.length === 0 || messages.length > MAX_MESSAGES) {
    return Response.json(
      { error: "Percakapan tidak valid atau terlalu panjang." },
      { status: 400 },
    );
  }

  const validMessages: ChatMessage[] = [];

  for (const message of messages) {
    if (
      typeof message !== "object" ||
      message === null ||
      !("role" in message) ||
      !("content" in message) ||
      (message.role !== "user" && message.role !== "assistant") ||
      typeof message.content !== "string"
    ) {
      return Response.json(
        { error: "Isi pesan tidak valid." },
        { status: 400 },
      );
    }

    const content = message.content.trim();

    if (!content || content.length > MAX_MESSAGE_LENGTH) {
      return Response.json(
        { error: "Pesan harus berisi 1-4000 karakter." },
        { status: 400 },
      );
    }

    validMessages.push({
      role: message.role,
      content,
    });
  }

  if (
    validMessages.at(-1)?.role !== "user" ||
    validMessages.reduce(
      (length, message) => length + message.content.length,
      0,
    ) > MAX_TOTAL_LENGTH
  ) {
    return Response.json(
      { error: "Percakapan tidak valid atau terlalu panjang." },
      { status: 400 },
    );
  }

  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    return Response.json(
      { error: "AI belum dikonfigurasi. Tambahkan OPENAI_API_KEY di environment server." },
      { status: 503 },
    );
  }

  try {
    const providerResponse = await fetch(
      "https://api.openai.com/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [
            {
              role: "system",
              content:
                "Kamu adalah Naik Kelas AI, asisten belajar berbahasa Indonesia. Bantu pengguna memahami materi, menyusun rencana belajar, memilih keterampilan, dan menggunakan marketplace tutor Naik Kelas. Jawab dengan ramah, jelas, dan praktis. Jika pertanyaan di luar konteks belajar, tetap bantu secara singkat dan aman. Jangan mengaku memiliki akses ke akun atau data privat pengguna.",
            },
            ...validMessages,
          ],
          max_tokens: 700,
        }),
        signal: AbortSignal.timeout(30_000),
      },
    );

    if (!providerResponse.ok) {
      console.error(
        "AI provider request failed:",
        providerResponse.status,
      );
      return Response.json(
        { error: "Layanan AI sedang bermasalah. Coba lagi sebentar." },
        { status: 502 },
      );
    }

    const result: unknown = await providerResponse.json();
    const answer = (
      result as {
        choices?: Array<{
          message?: { content?: unknown };
        }>;
      }
    ).choices?.[0]?.message?.content;

    if (typeof answer !== "string" || !answer.trim()) {
      console.error("AI provider returned an empty response.");
      return Response.json(
        { error: "AI tidak memberikan jawaban. Coba kirim pertanyaan lain." },
        { status: 502 },
      );
    }

    return Response.json({ answer: answer.trim() });
  } catch (error) {
    console.error(
      "AI request failed:",
      error instanceof Error ? error.message : "Unknown server error",
    );
    return Response.json(
      { error: "Tidak dapat menghubungi layanan AI. Coba lagi sebentar." },
      { status: 502 },
    );
  }
}
