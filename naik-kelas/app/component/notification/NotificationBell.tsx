"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { createClient } from "../../../lib/supabase/client";

type NotificationItem = {
  id: string;
  type: string;
  title: string;
  message: string;
  related_booking_id: string | null;
  related_conversation_id: string | null;
  is_read: boolean;
  created_at: string;
};

function isMissingConversationColumn(error: {
  code?: string;
  message: string;
}) {
  return (
    (error.code === "42703" || error.code === "PGRST204") &&
    error.message.includes("related_conversation_id")
  );
}

function formatNotificationTime(value: string) {
  const date = new Date(value);

  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function getTypeLabel(type: string) {
  switch (type) {
    case "message":
      return "PESAN";

    case "booking":
      return "BOOKING";

    case "payment":
      return "PEMBAYARAN";

    case "verification":
      return "VERIFIKASI";

    case "review":
      return "ULASAN";

    case "reminder":
      return "PENGINGAT";

    default:
      return "SISTEM";
  }
}

export default function NotificationBell() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [notifications, setNotifications] = useState<NotificationItem[]>(
    [],
  );

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [openingId, setOpeningId] = useState<string | null>(null);

  const wrapperRef = useRef<HTMLDivElement | null>(null);

  const loadNotifications = useCallback(async () => {
    setLoading(true);

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) {
        throw authError;
      }

      if (!user) {
        setNotifications([]);
        return;
      }

      const { data, error } = await supabase
        .from("notifications")
        .select(
          `
            id,
            type,
            title,
            message,
            related_booking_id,
            related_conversation_id,
            is_read,
            created_at
          `,
        )
        .eq("user_id", user.id)
        .order("created_at", {
          ascending: false,
        })
        .limit(10);

      if (error) {
        if (isMissingConversationColumn(error)) {
          const {
            data: legacyData,
            error: legacyError,
          } = await supabase
            .from("notifications")
            .select(
              `
                id,
                type,
                title,
                message,
                related_booking_id,
                is_read,
                created_at
              `,
            )
            .eq("user_id", user.id)
            .order("created_at", {
              ascending: false,
            })
            .limit(10);

          if (legacyError) {
            console.error(
              "Gagal mengambil notifikasi:",
              legacyError.message,
            );
            setNotifications([]);
            return;
          }

          setNotifications(
            (legacyData ?? []).map((notification) => ({
              ...notification,
              related_conversation_id: null,
            })) as NotificationItem[],
          );
          return;
        }

        console.error(
          "Gagal mengambil notifikasi:",
          error.message,
        );
        setNotifications([]);
        return;
      }

      setNotifications((data ?? []) as NotificationItem[]);
    } catch (error) {
      console.error(
        "Gagal mengambil notifikasi:",
        error instanceof Error ? error.message : "Kesalahan tidak diketahui.",
      );
      setNotifications([]);
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    async function initNotifications() {
      await loadNotifications();
    }

    void initNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, []);

  async function markAsRead(notificationId: string) {
    const { error } = await supabase.rpc("mark_notification_read", {
      p_notification_id: notificationId,
    });

    if (error) {
      console.error(
        "Gagal menandai notifikasi:",
        error.message,
      );
      return;
    }

    setNotifications((current) =>
      current.map((notification) =>
        notification.id === notificationId
          ? {
              ...notification,
              is_read: true,
            }
          : notification,
      ),
    );
  }

  async function findConversationFromBooking(
    bookingId: string,
  ): Promise<string | null> {
    const { data, error } = await supabase
      .from("conversations")
      .select("id")
      .eq("booking_id", bookingId)
      .maybeSingle();

    if (error) {
      console.error(
        "Gagal mencari conversation berdasarkan booking:",
        error.message,
      );

      return null;
    }

    return data?.id ?? null;
  }

  async function handleNotificationClick(
    notification: NotificationItem,
  ) {
    if (openingId) {
      return;
    }

    setOpeningId(notification.id);

    /*
     * Tandai sebagai sudah dibaca.
     */
    await markAsRead(notification.id);

    /*
     * =====================================================
     * PRIORITAS 1
     * NOTIFIKASI PESAN + CONVERSATION ID
     * =====================================================
     *
     * Ini adalah jalur utama.
     *
     * Contoh:
     *
     * notification
     *      ↓
     * related_conversation_id
     *      ↓
     * /chat?conversation=...
     */
    if (
      notification.type === "message" &&
      notification.related_conversation_id
    ) {
      setOpen(false);

      router.push(
        `/chat?conversation=${notification.related_conversation_id}`,
      );

      return;
    }

    /*
     * =====================================================
     * PRIORITAS 2
     * NOTIFIKASI PESAN LAMA
     * =====================================================
     *
     * Notifikasi lama mungkin belum mempunyai
     * related_conversation_id.
     *
     * Kalau punya booking ID, kita cari conversation
     * berdasarkan booking tersebut.
     */
    if (
      notification.type === "message" &&
      notification.related_booking_id
    ) {
      const conversationId = await findConversationFromBooking(
        notification.related_booking_id,
      );

      if (conversationId) {
        setOpen(false);

        router.push(`/chat?conversation=${conversationId}`);

        return;
      }
    }

    /*
     * =====================================================
     * PRIORITAS 3
     * NOTIFIKASI BOOKING BIASA
     * =====================================================
     *
     * Hanya notifikasi yang BUKAN pesan yang
     * diarahkan ke booking.
     */
    if (notification.related_booking_id) {
      setOpen(false);

      router.push(
        `/booking/${notification.related_booking_id}`,
      );

      return;
    }

    /*
     * Tidak ada tujuan navigasi.
     */
    setOpeningId(null);
  }

  const unreadCount = notifications.filter(
    (notification) => !notification.is_read,
  ).length;

  return (
    <div
      ref={wrapperRef}
      className="relative"
    >
      {/* BELL BUTTON */}

      <button
        type="button"
        onClick={() => {
          setOpen((current) => !current);

          if (!open) {
            loadNotifications();
          }
        }}
        aria-label="Notifikasi"
        className="relative flex h-10 w-10 items-center justify-center rounded-full border border-white/10 text-white/70 transition hover:border-white/25 hover:text-white"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>

        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#c8ad78] px-1 text-[10px] font-bold text-black">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {/* DROPDOWN */}

      {open && (
        <div className="absolute right-0 top-12 z-50 w-[360px] overflow-hidden rounded-2xl border border-white/10 bg-[#11110f] shadow-2xl">
          {/* HEADER */}

          <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
            <div>
              <p className="text-xs font-semibold tracking-[0.25em] text-[#c8ad78]">
                NAIK KELAS
              </p>

              <h3 className="mt-1 font-serif text-xl text-white">
                Notifikasi
              </h3>
            </div>

            {unreadCount > 0 && (
              <span className="text-xs text-white/40">
                {unreadCount} baru
              </span>
            )}
          </div>

          {/* CONTENT */}

          {loading ? (
            <div className="px-5 py-8 text-center text-sm text-white/40">
              Memuat notifikasi...
            </div>
          ) : notifications.length === 0 ? (
            <div className="px-5 py-8 text-center text-sm text-white/40">
              Belum ada notifikasi.
            </div>
          ) : (
            <div className="max-h-[430px] overflow-y-auto">
              {notifications.map((notification) => {
                const isMessage =
                  notification.type === "message";

                const hasDestination =
                  Boolean(
                    notification.related_conversation_id,
                  ) ||
                  Boolean(
                    notification.related_booking_id,
                  );

                return (
                  <button
                    key={notification.id}
                    type="button"
                    disabled={openingId !== null}
                    onClick={() =>
                      handleNotificationClick(
                        notification,
                      )
                    }
                    className={`group block w-full border-b border-white/[0.06] px-5 py-4 text-left transition last:border-b-0 ${
                      notification.is_read
                        ? "bg-transparent hover:bg-white/[0.03]"
                        : "bg-[#c8ad78]/[0.06] hover:bg-[#c8ad78]/[0.10]"
                    }`}
                  >
                    <div className="flex gap-3">
                      {/* STATUS DOT */}

                      <div className="pt-1">
                        <span
                          className={`block h-2 w-2 rounded-full ${
                            notification.is_read
                              ? "bg-white/10"
                              : "bg-[#c8ad78]"
                          }`}
                        />
                      </div>

                      {/* TEXT */}

                      <div className="min-w-0 flex-1">
                        <div className="mb-1 flex items-center justify-between gap-3">
                          <span className="text-[9px] font-semibold tracking-[0.22em] text-[#c8ad78]">
                            {getTypeLabel(
                              notification.type,
                            )}
                          </span>

                          <span className="shrink-0 text-[10px] text-white/25">
                            {formatNotificationTime(
                              notification.created_at,
                            )}
                          </span>
                        </div>

                        <p className="truncate text-sm font-medium text-white/85">
                          {notification.title}
                        </p>

                        <p className="mt-1 line-clamp-2 text-xs leading-5 text-white/45">
                          {notification.message}
                        </p>

                        {/* DESTINATION */}

                        <div className="mt-3">
                          {openingId ===
                          notification.id ? (
                            <span className="text-[11px] font-medium text-[#c8ad78]">
                              Membuka...
                            </span>
                          ) : isMessage &&
                            notification.related_conversation_id ? (
                            <span className="text-[11px] font-medium text-[#c8ad78] group-hover:text-white">
                              Buka chat →
                            </span>
                          ) : isMessage &&
                            notification.related_booking_id &&
                            hasDestination ? (
                            <span className="text-[11px] font-medium text-[#c8ad78] group-hover:text-white">
                              Buka chat →
                            </span>
                          ) : notification.related_booking_id ? (
                            <span className="text-[11px] font-medium text-white/35 group-hover:text-[#c8ad78]">
                              Buka booking →
                            </span>
                          ) : (
                            <span className="text-[11px] text-white/20">
                              Tidak ada tujuan
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* FOOTER */}

          <div className="border-t border-white/10 px-5 py-3">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                router.push("/notifikasi");
              }}
              className="w-full text-center text-xs font-medium text-white/40 transition hover:text-[#c8ad78]"
            >
              Lihat semua notifikasi →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}