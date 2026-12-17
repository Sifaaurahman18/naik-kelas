"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "../../lib/supabase/client";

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

type Profile = {
  id: string;
  full_name: string | null;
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

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function notificationLabel(type: string) {
  switch (type) {
    case "booking":
      return "BOOKING";

    case "payment":
      return "PEMBAYARAN";

    case "verification":
      return "VERIFIKASI";

    case "message":
      return "PESAN";

    case "reminder":
      return "PENGINGAT";

    case "review":
      return "ULASAN";

    default:
      return "SISTEM";
  }
}

export default function NotificationPage() {
  const router = useRouter();
  const supabase = createClient();

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function loadNotifications() {
    setLoading(true);
    setError("");

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      setError("Kamu harus login terlebih dahulu.");
      setLoading(false);
      return;
    }

    const { data, error: notificationError } = await supabase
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
      .order("created_at", { ascending: false });

    if (notificationError) {
      if (isMissingConversationColumn(notificationError)) {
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
          .order("created_at", { ascending: false });

        if (legacyError) {
          console.error(legacyError);
          setError(legacyError.message);
          setNotifications([]);
          setLoading(false);
          return;
        }

        setNotifications(
          (legacyData ?? []).map((notification) => ({
            ...notification,
            related_conversation_id: null,
          })) as NotificationItem[],
        );
        setLoading(false);
        return;
      }

      console.error(notificationError);
      setError(notificationError.message);
      setNotifications([]);
      setLoading(false);
      return;
    }

    setNotifications((data ?? []) as NotificationItem[]);
    setLoading(false);
  }

  useEffect(() => {
    loadNotifications();
  }, []);

  async function markAsRead(notificationId: string) {
    const { error } = await supabase.rpc("mark_notification_read", {
      p_notification_id: notificationId,
    });

    if (error) {
      console.error("Gagal menandai notifikasi:", error);
      return;
    }

    setNotifications((current) =>
      current.map((item) =>
        item.id === notificationId
          ? {
              ...item,
              is_read: true,
            }
          : item,
      ),
    );
  }

  async function markAllAsRead() {
    const { data: authData } = await supabase.auth.getUser();

    if (!authData.user) {
      return;
    }

    const { error } = await supabase
      .from("notifications")
      .update({
        is_read: true,
      })
      .eq("user_id", authData.user.id)
      .eq("is_read", false);

    if (error) {
      console.error("Gagal menandai semua notifikasi:", error);
      return;
    }

    setNotifications((current) =>
      current.map((item) => ({
        ...item,
        is_read: true,
      })),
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
        error,
      );

      return null;
    }

    return data?.id ?? null;
  }

  async function openNotification(notification: NotificationItem) {
    if (openingId) {
      return;
    }

    setOpeningId(notification.id);

    await markAsRead(notification.id);

    /*
     * PRIORITAS 1
     * Kalau notification sudah mempunyai conversation ID,
     * langsung buka chat.
     */
    if (
      notification.type === "message" &&
      notification.related_conversation_id
    ) {
      router.push(
        `/chat?conversation=${notification.related_conversation_id}`,
      );
      return;
    }

    /*
     * PRIORITAS 2
     * Notifikasi lama mungkin hanya punya booking ID.
     *
     * Kita cari conversation yang terhubung dengan booking tersebut.
     */
    if (
      notification.type === "message" &&
      notification.related_booking_id
    ) {
      const conversationId = await findConversationFromBooking(
        notification.related_booking_id,
      );

      if (conversationId) {
        router.push(`/chat?conversation=${conversationId}`);
        return;
      }
    }

    /*
     * PRIORITAS 3
     * Kalau bukan notifikasi pesan, baru buka booking.
     */
    if (notification.related_booking_id) {
      router.push(`/booking/${notification.related_booking_id}`);
      return;
    }

    /*
     * Tidak ada tujuan.
     */
    setOpeningId(null);
  }

  const unreadCount = notifications.filter(
    (notification) => !notification.is_read,
  ).length;

  return (
    <main className="min-h-screen bg-[#0b0b0b] px-6 py-10 text-[#f2eee5] md:px-10">
      <div className="mx-auto max-w-5xl">
        <header className="mb-10 flex flex-col gap-6 border-b border-white/10 pb-8 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="mb-3 text-xs font-semibold tracking-[0.35em] text-[#c8ad78]">
              NAIK KELAS / PEMBERITAHUAN
            </p>

            <h1 className="font-serif text-5xl leading-none tracking-tight md:text-6xl">
              Notifikasi
            </h1>

            <p className="mt-4 max-w-2xl text-sm leading-7 text-white/55">
              Semua kabar penting tentang booking, pembayaran, verifikasi,
              dan percakapan Naik Kelas.
            </p>
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllAsRead}
              className="w-fit border border-white/15 px-5 py-3 text-sm text-white/75 transition hover:border-[#c8ad78] hover:text-[#f2eee5]"
            >
              Tandai semua dibaca ({unreadCount})
            </button>
          )}
        </header>

        {error && (
          <div className="mb-6 border border-red-500/30 bg-red-500/10 px-5 py-4 text-sm text-red-200">
            {error}
          </div>
        )}

        {loading ? (
          <div className="border border-white/10 bg-white/[0.02] px-6 py-12 text-center text-sm text-white/45">
            Memuat notifikasi...
          </div>
        ) : notifications.length === 0 ? (
          <div className="border border-white/10 bg-white/[0.02] px-6 py-16 text-center">
            <p className="font-serif text-3xl text-white/80">
              Belum ada notifikasi
            </p>

            <p className="mt-3 text-sm text-white/40">
              Notifikasi baru akan muncul ketika ada aktivitas pada akunmu.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {notifications.map((notification) => {
              const isMessage = notification.type === "message";

              const canOpen =
                Boolean(notification.related_conversation_id) ||
                Boolean(notification.related_booking_id);

              return (
                <button
                  key={notification.id}
                  type="button"
                  disabled={openingId !== null}
                  onClick={() => openNotification(notification)}
                  className={`group block w-full border p-5 text-left transition ${
                    notification.is_read
                      ? "border-white/10 bg-white/[0.015] hover:border-white/20"
                      : "border-[#c8ad78]/30 bg-[#c8ad78]/[0.06] hover:border-[#c8ad78]/60"
                  } ${
                    canOpen
                      ? "cursor-pointer"
                      : "cursor-default"
                  }`}
                >
                  <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="mb-3 flex flex-wrap items-center gap-3">
                        <span className="text-[10px] font-semibold tracking-[0.28em] text-[#c8ad78]">
                          {notificationLabel(notification.type)}
                        </span>

                        {!notification.is_read && (
                          <span className="h-1.5 w-1.5 rounded-full bg-[#c8ad78]" />
                        )}
                      </div>

                      <h2 className="font-serif text-2xl text-white/90">
                        {notification.title}
                      </h2>

                      <p className="mt-2 text-sm leading-6 text-white/55">
                        {notification.message}
                      </p>

                      <p className="mt-4 text-xs text-white/30">
                        {formatDate(notification.created_at)}
                      </p>
                    </div>

                    <div className="shrink-0">
                      {openingId === notification.id ? (
                        <span className="text-xs font-medium text-[#c8ad78]">
                          Membuka...
                        </span>
                      ) : isMessage &&
                        notification.related_conversation_id ? (
                        <span className="text-xs font-medium text-[#c8ad78] transition group-hover:text-white">
                          Buka chat →
                        </span>
                      ) : isMessage &&
                        notification.related_booking_id ? (
                        <span className="text-xs font-medium text-[#c8ad78] transition group-hover:text-white">
                          Buka percakapan →
                        </span>
                      ) : notification.related_booking_id ? (
                        <span className="text-xs font-medium text-white/45 transition group-hover:text-[#c8ad78]">
                          Buka booking →
                        </span>
                      ) : (
                        <span className="text-xs text-white/25">
                          Tidak ada tujuan
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}