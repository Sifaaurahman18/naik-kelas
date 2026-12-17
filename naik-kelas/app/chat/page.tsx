"use client";

import Image from "next/image";
import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "../../lib/supabase/client";
import { ProgramIcon } from "../program/_components/ProgramIcon";

type Conversation = {
  id: string;
  booking_id: string | null;
  created_at: string;
  updated_at: string;
};

type Participant = {
  id: string;
  conversation_id: string;
  user_id: string;
  joined_at: string;
  last_read_at: string | null;
};

type Profile = {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  university: string | null;
  study_program: string | null;
};

type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  message_type: "text" | "system";
  content: string;
  created_at: string;
};

type ConversationItem = {
  conversation: Conversation;
  participant: Participant | null;
  profile: Profile | null;
  lastMessage: Message | null;
  unreadCount: number;
};

function getErrorMessage(error: unknown) {
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }

  return error instanceof Error
    ? error.message
    : "Terjadi kesalahan saat memuat chat.";
}

function ChatPageContent() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const searchParams = useSearchParams();

  const requestedConversationId =
    searchParams.get("conversation");

  const [userId, setUserId] = useState<string | null>(
    null,
  );

  const [conversations, setConversations] = useState<
    ConversationItem[]
  >([]);

  const [selectedConversationId, setSelectedConversationId] =
    useState<string | null>(
      requestedConversationId,
    );

  const [messages, setMessages] = useState<Message[]>([]);

  const [messageText, setMessageText] = useState("");

  const [loading, setLoading] = useState(true);

  const [loadingMessages, setLoadingMessages] =
    useState(false);

  const [sending, setSending] = useState(false);

  const [error, setError] = useState("");

  const messagesEndRef =
    useRef<HTMLDivElement | null>(null);

  const selectedConversation = conversations.find(
    (item) =>
      item.conversation.id ===
      selectedConversationId,
  );

  const scrollToBottom = useCallback(() => {
    requestAnimationFrame(() => {
      messagesEndRef.current?.scrollIntoView({
        behavior: "smooth",
      });
    });
  }, []);

  const loadConversations = useCallback(
    async (currentUserId: string) => {
      setLoading(true);
      setError("");

      try {
        const {
          data: participantRows,
          error: participantError,
        } = await supabase
          .from("conversation_participants")
          .select(
            "id, conversation_id, user_id, joined_at, last_read_at",
          )
          .eq("user_id", currentUserId);

        if (participantError) {
          throw participantError;
        }

        if (
          !participantRows ||
          participantRows.length === 0
        ) {
          setConversations([]);
          setLoading(false);
          return;
        }

        const conversationIds =
          participantRows.map(
            (row) => row.conversation_id,
          );

        const {
          data: conversationRows,
          error: conversationError,
        } = await supabase
          .from("conversations")
          .select(
            "id, booking_id, created_at, updated_at",
          )
          .in("id", conversationIds)
          .not("booking_id", "is", null)
          .order("updated_at", {
            ascending: false,
          });

        if (conversationError) {
          throw conversationError;
        }

        const result: ConversationItem[] = [];

        for (const conversation of
          conversationRows ?? []) {
          const ownParticipant = (
            participantRows as Participant[]
          ).find(
            (item) =>
              item.conversation_id ===
              conversation.id,
          );

          const {
            data: otherParticipant,
            error: otherParticipantError,
          } = await supabase
            .from("conversation_participants")
            .select(
              "id, conversation_id, user_id, joined_at, last_read_at",
            )
            .eq(
              "conversation_id",
              conversation.id,
            )
            .neq("user_id", currentUserId)
            .limit(1)
            .maybeSingle();

          if (otherParticipantError) {
            throw otherParticipantError;
          }

          let profile: Profile | null = null;

          if (otherParticipant?.user_id) {
            const { data: profileData, error: profileError } =
              await supabase.rpc(
                "get_conversation_peer_profile",
                {
                  p_conversation_id: conversation.id,
                },
              );

            if (profileError) {
              throw profileError;
            }

            profile =
              (profileData?.[0] as Profile | undefined) ??
              null;
          }

          const {
            data: lastMessage,
            error: lastMessageError,
          } =
            await supabase
              .from("messages")
              .select(
                "id, conversation_id, sender_id, message_type, content, created_at",
              )
              .eq(
                "conversation_id",
                conversation.id,
              )
              .order("created_at", {
                ascending: false,
              })
              .limit(1)
              .maybeSingle();

          if (lastMessageError) {
            throw lastMessageError;
          }

          let unreadCount = 0;

          if (ownParticipant?.last_read_at) {
            const { count, error: unreadError } = await supabase
              .from("messages")
              .select("id", {
                count: "exact",
                head: true,
              })
              .eq(
                "conversation_id",
                conversation.id,
              )
              .neq(
                "sender_id",
                currentUserId,
              )
              .gt(
                "created_at",
                ownParticipant.last_read_at,
              );

            if (unreadError) {
              throw unreadError;
            }

            unreadCount = count ?? 0;
          } else {
            const { count, error: unreadError } = await supabase
              .from("messages")
              .select("id", {
                count: "exact",
                head: true,
              })
              .eq(
                "conversation_id",
                conversation.id,
              )
              .neq(
                "sender_id",
                currentUserId,
              );

            if (unreadError) {
              throw unreadError;
            }

            unreadCount = count ?? 0;
          }

          result.push({
            conversation:
              conversation as Conversation,
            participant:
              otherParticipant as Participant | null,
            profile,
            lastMessage:
              lastMessage as Message | null,
            unreadCount,
          });
        }

        setConversations(result);

        if (
          requestedConversationId &&
          result.some(
            (item) =>
              item.conversation.id ===
              requestedConversationId,
          )
        ) {
          setSelectedConversationId(
            requestedConversationId,
          );
        } else if (result.length > 0) {
          setSelectedConversationId((current) =>
            current &&
            result.some(
              (item) => item.conversation.id === current,
            )
              ? current
              : result[0].conversation.id,
          );
        }
      } catch (err) {
        console.error(
          "Gagal memuat percakapan:",
          getErrorMessage(err),
        );

        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [
      requestedConversationId,
      supabase,
    ],
  );

  const loadMessages = useCallback(
    async (conversationId: string) => {
      setLoadingMessages(true);
      setMessages([]);

      try {
        const { data, error: messageError } =
          await supabase
            .from("messages")
            .select(
              "id, conversation_id, sender_id, message_type, content, created_at",
            )
            .eq(
              "conversation_id",
              conversationId,
            )
            .order("created_at", {
              ascending: true,
            });

        if (messageError) {
          throw messageError;
        }

        setMessages((data ?? []) as Message[]);

        const { error: readError } =
          await supabase.rpc(
            "mark_chat_conversation_read",
            {
              p_conversation_id:
                conversationId,
            },
          );

        if (readError) {
          console.error(
            "Gagal menandai chat sebagai dibaca:",
            readError.message,
          );
        } else {
          setConversations((current) =>
            current.map((item) =>
              item.conversation.id ===
              conversationId
                ? {
                    ...item,
                    unreadCount: 0,
                  }
                : item,
            ),
          );
        }
      } catch (loadError) {
        console.error(
          "Gagal memuat pesan:",
          getErrorMessage(loadError),
        );
        setError(getErrorMessage(loadError));
      } finally {
        setLoadingMessages(false);
        setTimeout(scrollToBottom, 50);
      }
    },
    [scrollToBottom, supabase],
  );

  const sendMessage = useCallback(
    async () => {
      const content = messageText.trim();

      if (
        !content ||
        !selectedConversationId ||
        !userId ||
        sending
      ) {
        return;
      }

      if (content.length > 5000) {
        setError(
          "Pesan maksimal 5000 karakter.",
        );
        return;
      }

      setSending(true);
      setError("");

      const optimisticId =
        `temp-${Date.now()}`;

      const optimisticMessage: Message = {
        id: optimisticId,
        conversation_id:
          selectedConversationId,
        sender_id: userId,
        message_type: "text",
        content,
        created_at:
          new Date().toISOString(),
      };

      setMessages((current) => [
        ...current,
        optimisticMessage,
      ]);

      setMessageText("");

      const { data, error: insertError } =
        await supabase
          .from("messages")
          .insert({
            conversation_id:
              selectedConversationId,
            sender_id: userId,
            message_type: "text",
            content,
          })
          .select(
            "id, conversation_id, sender_id, message_type, content, created_at",
          )
          .single();

      if (insertError) {
        setMessages((current) =>
          current.filter(
            (message) =>
              message.id !==
              optimisticId,
          ),
        );

        setMessageText(content);
        setError(insertError.message);
        setSending(false);

        return;
      }

      const insertedMessage =
        data as Message;

      setMessages((current) =>
        current.map((message) =>
          message.id === optimisticId
            ? insertedMessage
            : message,
        ),
      );

      setConversations((current) =>
        current
          .map((item) =>
            item.conversation.id ===
            selectedConversationId
              ? {
                  ...item,
                  lastMessage:
                    insertedMessage,
                  conversation: {
                    ...item.conversation,
                    updated_at:
                      insertedMessage.created_at,
                  },
                }
              : item,
          )
          .sort(
            (a, b) =>
              new Date(
                b.conversation.updated_at,
              ).getTime() -
              new Date(
                a.conversation.updated_at,
              ).getTime(),
          ),
      );

      setSending(false);
      scrollToBottom();
    },
    [
      messageText,
      scrollToBottom,
      selectedConversationId,
      sending,
      supabase,
      userId,
    ],
  );

  const handleComposerKeyDown = (
    event: KeyboardEvent<HTMLTextAreaElement>,
  ) => {
    if (
      event.key === "Enter" &&
      !event.shiftKey
    ) {
      event.preventDefault();
      void sendMessage();
    }
  };

  useEffect(() => {
    async function init() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push("/login");
        return;
      }

      setUserId(user.id);

      await loadConversations(user.id);
    }

    void init();
  }, [
    loadConversations,
    router,
    supabase,
  ]);

  useEffect(() => {
    const conversationId = selectedConversationId;

    if (!conversationId) {
      return;
    }

    async function initMessages(id: string) {
      await loadMessages(id);
    }

    void initMessages(conversationId);
  }, [
    loadMessages,
    selectedConversationId,
  ]);

  useEffect(() => {
    if (!selectedConversationId) {
      return;
    }

    const channel = supabase
      .channel(
        `chat-${selectedConversationId}`,
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter:
            `conversation_id=eq.${selectedConversationId}`,
        },
        (payload) => {
          const incoming =
            payload.new as Message;

          setMessages((current) => {
            if (
              current.some(
                (message) =>
                  message.id ===
                  incoming.id,
              )
            ) {
              return current;
            }

            return [
              ...current,
              incoming,
            ];
          });

          setConversations((current) =>
            current.map((item) =>
              item.conversation.id ===
              selectedConversationId
                ? {
                    ...item,
                    lastMessage:
                      incoming,
                    conversation: {
                      ...item.conversation,
                      updated_at:
                        incoming.created_at,
                    },
                  }
                : item,
            ),
          );

          setTimeout(
            scrollToBottom,
            50,
          );
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(
        channel,
      );
    };
  }, [
    scrollToBottom,
    selectedConversationId,
    supabase,
  ]);

  const formatTime = (
    value: string,
  ) => {
    return new Intl.DateTimeFormat(
      "id-ID",
      {
        hour: "2-digit",
        minute: "2-digit",
      },
    ).format(new Date(value));
  };

  const formatConversationTime = (
    value: string,
  ) => {
    const date = new Date(value);
    const now = new Date();

    if (
      date.toDateString() ===
      now.toDateString()
    ) {
      return formatTime(value);
    }

    return new Intl.DateTimeFormat(
      "id-ID",
      {
        day: "2-digit",
        month: "short",
      },
    ).format(date);
  };

  const initials = (
    name: string | null,
  ) => {
    if (!name) {
      return "U";
    }

    return name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase();
  };

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#080b11] text-white">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_78%_8%,rgba(59,130,246,0.10),transparent_30%),radial-gradient(circle_at_10%_70%,rgba(34,211,238,0.05),transparent_28%)]" />
      <div className="relative mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <div className="mb-4 flex items-center gap-3">
              <Image
                src="/naik-kelas-logo-v2.png"
                alt="Naik Kelas"
                width={180}
                height={180}
                priority
                className="h-10 w-auto rounded-lg"
              />
            </div>

            <h1 className="text-4xl font-black leading-none tracking-tight sm:text-5xl">
              Chat
            </h1>

            <p className="mt-3 max-w-xl text-sm leading-6 text-white/50">
              Chat tersedia setelah booking
              diterima oleh tutor.
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              router.push(
                "/booking/saya",
              )
            }
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-blue-950/25 transition hover:bg-blue-500 sm:text-sm"
          >
            <ProgramIcon name="calendar" className="h-4 w-4" />
            Booking Saya
          </button>
        </div>

        {error && (
          <div className="mb-4 flex items-start gap-3 rounded-2xl border border-rose-300/20 bg-rose-300/[0.08] px-4 py-3 text-sm text-rose-100">
            <ProgramIcon name="circle-info" className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        <div className="grid h-[calc(100dvh-185px)] min-h-[560px] max-h-[840px] grid-rows-[180px_minmax(0,1fr)] overflow-hidden rounded-[2rem] border border-blue-200/[0.10] bg-gradient-to-br from-[#111720] to-[#0d1118] shadow-2xl shadow-black/30 lg:grid-cols-[320px_minmax(0,1fr)] lg:grid-rows-1">

          <aside className="min-h-0 overflow-y-auto border-b border-white/[0.08] bg-[#0d131b]/80 lg:border-b-0 lg:border-r">
            <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-blue-200/70">
                  Booking aktif
                </p>
                <p className="mt-1 text-xs text-white/35">
                  Percakapanmu
                </p>
              </div>
              {!loading && conversations.length > 0 && (
                <span className="rounded-full border border-blue-200/15 bg-blue-300/[0.08] px-2.5 py-1 text-[11px] font-bold text-blue-100">
                  {conversations.length}
                </span>
              )}
            </div>

            <div className="p-3">
              {loading ? (
                <div className="space-y-3 p-2">
                  {[1, 2, 3].map(
                    (item) => (
                      <div
                        key={item}
                        className="h-16 animate-pulse rounded-2xl border border-white/[0.06] bg-white/[0.03]"
                      />
                    ),
                  )}
                </div>
              ) : conversations.length ===
                0 ? (
                <div className="p-5">
                  <div className="rounded-2xl border border-dashed border-blue-200/15 bg-blue-300/[0.025] p-5">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-blue-200/15 bg-blue-300/[0.07] text-blue-200">
                      <ProgramIcon name="message-square" className="h-5 w-5" />
                    </span>
                    <p className="mt-4 text-base font-bold text-white">
                      Belum ada chat
                    </p>

                    <p className="mt-2 text-xs leading-5 text-white/45">
                      Chat akan otomatis
                      tersedia setelah tutor
                      menerima booking kamu.
                    </p>
                    <button
                      type="button"
                      onClick={() => router.push("/booking/saya")}
                      className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-blue-200 transition hover:text-blue-100"
                    >
                      Lihat booking
                      <ProgramIcon name="arrow-right" className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-1">
                  {conversations.map(
                    (item) => {
                      const active =
                        item.conversation
                          .id ===
                        selectedConversationId;

                      const name =
                        item.profile
                          ?.full_name ??
                        "Pengguna Naik Kelas";

                      return (
                        <button
                          key={
                            item
                              .conversation
                              .id
                          }
                          type="button"
                          onClick={() =>
                            setSelectedConversationId(
                              item
                                .conversation
                                .id,
                            )
                          }
                          className={`flex w-full items-center gap-3 rounded-2xl p-3 text-left transition ${
                            active
                              ? "border border-blue-300/20 bg-blue-500/[0.12] shadow-lg shadow-blue-950/10"
                              : "border border-transparent hover:bg-white/[0.04]"
                          }`}
                        >
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-blue-200/15 bg-blue-300/[0.08] text-xs font-bold text-blue-100">
                            {item.profile
                              ?.avatar_url ? (
                              <img
                                src={
                                  item
                                    .profile
                                    .avatar_url
                                }
                                alt={
                                  name
                                }
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              initials(
                                name,
                              )
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="truncate text-sm font-semibold">
                                {name}
                              </p>

                              {item.lastMessage && (
                                <span className="shrink-0 text-[10px] text-white/35">
                                  {formatConversationTime(
                                    item
                                      .lastMessage
                                      .created_at,
                                  )}
                                </span>
                              )}
                            </div>

                            <div className="mt-1 flex items-center justify-between gap-2">
                              <p className="truncate text-xs text-white/40">
                                {item
                                  .lastMessage
                                  ?.content ??
                                  "Belum ada pesan"}
                              </p>

                              {item.unreadCount >
                                0 && (
                                <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#2563eb] px-1.5 text-[10px] font-bold text-white">
                                  {item.unreadCount >
                                  99
                                    ? "99+"
                                    : item.unreadCount}
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                      );
                    },
                  )}
                </div>
              )}
            </div>
          </aside>

          <section className="flex min-h-0 flex-col">
            {!selectedConversation ? (
              <div className="relative flex flex-1 items-center justify-center overflow-hidden p-8">
                <div className="pointer-events-none absolute h-80 w-80 rounded-full bg-blue-500/[0.06] blur-[100px]" />
                <div className="relative max-w-md text-center">
                  <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-[1.75rem] border border-blue-200/20 bg-gradient-to-br from-blue-400/15 to-cyan-300/[0.06] text-blue-200 shadow-xl shadow-blue-950/20">
                    <ProgramIcon name="message-square" className="h-8 w-8" />
                  </div>

                  <h2 className="text-2xl font-black tracking-tight sm:text-3xl">
                    Ruang chat untuk belajarmu
                  </h2>

                  <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-white/45">
                    Percakapan akan muncul otomatis setelah tutor menerima
                    booking. Atur sesi belajarmu untuk mulai terhubung.
                  </p>

                  <button
                    type="button"
                    onClick={() => router.push("/booking/saya")}
                    className="mt-6 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-blue-950/25 transition hover:bg-blue-500"
                  >
                    <ProgramIcon name="calendar" className="h-4 w-4" />
                    Lihat booking saya
                  </button>
                </div>
              </div>
            ) : (
              <>
                <header className="flex items-center gap-3 border-b border-white/[0.08] bg-[#111720] px-5 py-4">
                  <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-full border border-blue-400/20 bg-blue-500/[0.10] text-xs font-bold text-blue-200">
                    {selectedConversation
                      .profile
                      ?.avatar_url ? (
                      <img
                        src={
                          selectedConversation
                            .profile
                            .avatar_url
                        }
                        alt={
                          selectedConversation
                            .profile
                            .full_name ??
                          "Pengguna Naik Kelas"
                        }
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      initials(
                        selectedConversation
                          .profile
                          ?.full_name ??
                          null,
                      )
                    )}
                  </div>

                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-semibold">
                      {selectedConversation
                        .profile
                        ?.full_name ??
                        "Pengguna Naik Kelas"}
                    </h2>

                    <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-white/45">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      Percakapan booking aktif
                    </p>
                  </div>
                </header>

                <div className="flex-1 overflow-y-auto px-5 py-6">
                  {loadingMessages ? (
                    <div className="flex h-full items-center justify-center text-sm text-white/45">
                      Memuat pesan...
                    </div>
                  ) : messages.length ===
                    0 ? (
                    <div className="flex h-full items-center justify-center">
                      <div className="max-w-sm text-center">
                        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-blue-200/15 bg-blue-300/[0.07] text-blue-200">
                          <ProgramIcon name="message-square" className="h-5 w-5" />
                        </span>
                        <p className="mt-4 text-xl font-black tracking-tight">
                          Mulai percakapan
                        </p>

                        <p className="mt-2 text-sm leading-6 text-white/45">
                          Booking sudah diterima.
                          Sekarang kamu bisa
                          berkomunikasi dengan
                          tutor.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="mx-auto flex max-w-3xl flex-col gap-3">
                      {messages.map(
                        (message) => {
                          const own =
                            message.sender_id ===
                            userId;

                          if (
                            message.message_type ===
                            "system"
                          ) {
                            return (
                              <div
                                key={
                                  message.id
                                }
                                className="my-2 text-center"
                              >
                                <span className="inline-block rounded-full border border-white/[0.08] bg-[#171c23] px-3 py-1.5 text-[11px] text-white/50">
                                  {
                                    message.content
                                  }
                                </span>
                              </div>
                            );
                          }

                          return (
                            <div
                              key={
                                message.id
                              }
                              className={`flex ${
                                own
                                  ? "justify-end"
                                  : "justify-start"
                              }`}
                            >
                              <div
                                className={`max-w-[78%] rounded-2xl px-4 py-3 ${
                                  own
                                    ? "rounded-br-md bg-[#2563eb] text-white shadow-lg shadow-blue-950/20"
                                    : "rounded-bl-md border border-white/[0.07] bg-[#1a2028] text-[#edf1f7]"
                                }`}
                              >
                                <p className="whitespace-pre-wrap break-words text-sm leading-6">
                                  {
                                    message.content
                                  }
                                </p>

                                <p
                                  className={`mt-1 text-[10px] ${
                                    own
                                      ? "text-blue-100/70"
                                      : "text-[#7f8998]"
                                  }`}
                                >
                                  {formatTime(
                                    message.created_at,
                                  )}
                                </p>
                              </div>
                            </div>
                          );
                        },
                      )}

                      <div ref={messagesEndRef} />
                    </div>
                  )}
                </div>

                <div className="border-t border-white/[0.08] bg-[#0d131b] p-4">
                  <div className="mx-auto max-w-3xl">
                    <div className="flex items-end gap-2 rounded-2xl border border-white/[0.10] bg-[#151a21] p-2 shadow-inner shadow-black/10 transition focus-within:border-blue-400/40 focus-within:ring-2 focus-within:ring-blue-500/10">
                      <textarea
                        value={messageText}
                        onChange={(event) =>
                          setMessageText(
                            event.target.value,
                          )
                        }
                        onKeyDown={
                          handleComposerKeyDown
                        }
                        placeholder="Tulis pesan..."
                        rows={2}
                        maxLength={5000}
                        className="min-h-[48px] flex-1 resize-none bg-transparent px-2 py-2 text-sm leading-6 outline-none placeholder:text-white/30"
                      />

                      <button
                        type="button"
                        onClick={() =>
                          void sendMessage()
                        }
                        disabled={
                          sending ||
                          !messageText.trim()
                        }
                        className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-blue-950/25 transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {sending
                          ? "..."
                          : (
                            <>
                              Kirim
                              <ProgramIcon name="arrow-right" className="h-4 w-4" />
                            </>
                          )}
                      </button>
                    </div>

                    <p className="mt-2 px-2 text-[10px] text-white/30">
                      Enter untuk mengirim ·
                      Shift + Enter untuk baris
                      baru
                    </p>
                  </div>
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}

export default function ChatPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#080b11] text-white">
          <div className="flex min-h-screen items-center justify-center text-sm text-white/45">
            Memuat chat...
          </div>
        </main>
      }
    >
      <ChatPageContent />
    </Suspense>
  );
}