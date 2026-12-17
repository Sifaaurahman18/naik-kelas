"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type BookingEvent = {
  id: string;
  event_type: string;
  old_status: string | null;
  new_status: string | null;
  reason: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
};

type Props = {
  bookingId: string;
};

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

function getEventTitle(event: BookingEvent) {
  switch (event.event_type) {
    case "tutor_cancelled":
      return "Tutor membatalkan booking";

    case "learner_cancelled":
      return "Learner membatalkan booking";

    case "no_show_reported":
      return "Laporan ketidakhadiran dibuat";

    default:
      if (event.new_status === "cancelled") {
        return "Booking dibatalkan";
      }

      if (event.new_status === "disputed") {
        return "Booking masuk pemeriksaan";
      }

      if (event.new_status === "completed") {
        return "Sesi selesai";
      }

      if (event.new_status === "confirmed") {
        return "Booking dikonfirmasi";
      }

      return "Aktivitas booking";
  }
}

function getEventDescription(event: BookingEvent) {
  if (event.reason) {
    return event.reason;
  }

  if (
    event.old_status &&
    event.new_status
  ) {
    return `Status berubah dari ${event.old_status.replaceAll("_", " ")} menjadi ${event.new_status.replaceAll("_", " ")}.`;
  }

  return "Perubahan tercatat pada riwayat booking.";
}

export default function BookingTimeline({
  bookingId,
}: Props) {
  const supabase = createClient();

  const [events, setEvents] = useState<BookingEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadEvents() {
      setLoading(true);
      setError("");

      const {
        data,
        error: queryError,
      } = await supabase
        .from("booking_events")
        .select(`
          id,
          event_type,
          old_status,
          new_status,
          reason,
          metadata,
          created_at
        `)
        .eq("booking_id", bookingId)
        .order("created_at", {
          ascending: false,
        });

      if (!active) {
        return;
      }

      if (queryError) {
        console.error(queryError);
        setError(
          "Riwayat booking belum dapat dimuat.",
        );
        setEvents([]);
      } else {
        setEvents(
          (data || []) as BookingEvent[],
        );
      }

      setLoading(false);
    }

    loadEvents();

    return () => {
      active = false;
    };
  }, [bookingId, supabase]);

  return (
    <section className="border border-white/10 bg-[#171714]">
      <div className="border-b border-white/10 px-6 py-5 sm:px-7">
        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/30">
          Riwayat
        </p>

        <h2 className="mt-2 font-serif text-2xl text-white">
          Perjalanan booking
        </h2>

        <p className="mt-2 text-sm leading-6 text-white/40">
          Setiap perubahan penting pada booking dicatat
          agar learner dan tutor memiliki riwayat yang jelas.
        </p>
      </div>

      <div className="p-6 sm:p-7">
        {loading && (
          <div className="py-8 text-center">
            <div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-white/10 border-t-[#d7c79e]" />

            <p className="mt-3 text-xs text-white/30">
              Memuat riwayat...
            </p>
          </div>
        )}

        {!loading && error && (
          <div className="border border-red-400/20 bg-red-400/[0.05] p-4">
            <p className="text-sm text-red-100">
              {error}
            </p>
          </div>
        )}

        {!loading &&
          !error &&
          events.length === 0 && (
            <div className="border border-dashed border-white/10 p-7 text-center">
              <p className="text-sm text-white/45">
                Belum ada perubahan tambahan pada booking.
              </p>
            </div>
          )}

        {!loading &&
          !error &&
          events.length > 0 && (
            <div className="relative">
              <div className="absolute bottom-2 left-[7px] top-2 w-px bg-white/10" />

              <div className="space-y-7">
                {events.map((event, index) => (
                  <div
                    key={event.id}
                    className="relative flex gap-5"
                  >
                    <div className="relative z-10 mt-1 flex h-4 w-4 shrink-0 items-center justify-center border border-[#d7c79e]/40 bg-[#171714]">
                      <div
                        className={`h-1.5 w-1.5 ${
                          index === 0
                            ? "bg-[#d7c79e]"
                            : "bg-white/30"
                        }`}
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                        <h3 className="text-sm font-medium text-white/80">
                          {getEventTitle(event)}
                        </h3>

                        <time className="shrink-0 text-[11px] text-white/25">
                          {formatDateTime(
                            event.created_at,
                          )}
                        </time>
                      </div>

                      <p className="mt-1 text-xs leading-5 text-white/35">
                        {getEventDescription(event)}
                      </p>

                      {event.old_status &&
                        event.new_status && (
                          <div className="mt-2 inline-flex items-center border border-white/10 bg-white/[0.025] px-2.5 py-1 text-[10px] text-white/30">
                            {event.old_status.replaceAll(
                              "_",
                              " ",
                            )}
                            {" → "}
                            {event.new_status.replaceAll(
                              "_",
                              " ",
                            )}
                          </div>
                        )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
      </div>
    </section>
  );
}