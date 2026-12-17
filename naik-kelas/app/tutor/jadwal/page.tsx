"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { createClient } from "../../../lib/supabase/client";

type TutorProfile = {
  id: string;
  user_id: string;
  verification_status: string;
  is_accepting_students: boolean;
};

type Availability = {
  id: string;
  tutor_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  is_active: boolean;
};

type DayConfig = {
  value: number;
  label: string;
  short: string;
};

const DAYS: DayConfig[] = [
  {
    value: 1,
    label: "Senin",
    short: "Sen",
  },
  {
    value: 2,
    label: "Selasa",
    short: "Sel",
  },
  {
    value: 3,
    label: "Rabu",
    short: "Rab",
  },
  {
    value: 4,
    label: "Kamis",
    short: "Kam",
  },
  {
    value: 5,
    label: "Jumat",
    short: "Jum",
  },
  {
    value: 6,
    label: "Sabtu",
    short: "Sab",
  },
  {
    value: 0,
    label: "Minggu",
    short: "Min",
  },
];

const TIME_OPTIONS = [
  "06:00",
  "06:30",
  "07:00",
  "07:30",
  "08:00",
  "08:30",
  "09:00",
  "09:30",
  "10:00",
  "10:30",
  "11:00",
  "11:30",
  "12:00",
  "12:30",
  "13:00",
  "13:30",
  "14:00",
  "14:30",
  "15:00",
  "15:30",
  "16:00",
  "16:30",
  "17:00",
  "17:30",
  "18:00",
  "18:30",
  "19:00",
  "19:30",
  "20:00",
  "20:30",
  "21:00",
  "21:30",
  "22:00",
];

function formatTime(time: string) {
  return time.slice(0, 5);
}

function getDayName(dayOfWeek: number) {
  return (
    DAYS.find(
      (day) => day.value === dayOfWeek,
    )?.label ?? "Hari"
  );
}
function getDayAvailability(
  availability: Availability[],
  dayOfWeek: number,
) {
  return availability
    .filter(
      (item) =>
        item.day_of_week === dayOfWeek &&
        item.is_active,
    )
    .sort((a, b) =>
      a.start_time.localeCompare(
        b.start_time,
      ),
    );
}

function timeToMinutes(time: string) {
  const [hour, minute] = time
    .slice(0, 5)
    .split(":")
    .map(Number);

  return hour * 60 + minute;
}

function hasTimeOverlap(
  startTime: string,
  endTime: string,
  existingStart: string,
  existingEnd: string,
) {
  const start = timeToMinutes(startTime);
  const end = timeToMinutes(endTime);
  const existingStartMinutes =
    timeToMinutes(existingStart);
  const existingEndMinutes =
    timeToMinutes(existingEnd);

  return (
    start < existingEndMinutes &&
    end > existingStartMinutes
  );
}

export default function TutorSchedulePage() {
  const router = useRouter();

  const supabase = useMemo(
    () => createClient(),
    [],
  );

  const [loading, setLoading] =
    useState(true);

  const [saving, setSaving] =
    useState(false);

  const [tutor, setTutor] =
    useState<TutorProfile | null>(null);

  const [availability, setAvailability] =
    useState<Availability[]>([]);

  const [errorMessage, setErrorMessage] =
    useState("");

  const [successMessage, setSuccessMessage] =
    useState("");

  const [selectedDay, setSelectedDay] =
    useState<number>(1);

  const [startTime, setStartTime] =
    useState("08:00");

  const [endTime, setEndTime] =
    useState("20:00");

  const loadData = useCallback(
    async () => {
      setLoading(true);
      setErrorMessage("");

      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (userError) {
          console.error(userError);

          setErrorMessage(
            "Sesi login tidak dapat diperiksa.",
          );

          setLoading(false);
          return;
        }

        if (!user) {
          router.replace("/login");
          return;
        }

        const {
          data: tutorData,
          error: tutorError,
        } = await supabase
          .from("tutor_profiles")
          .select(
            `
              id,
              user_id,
              verification_status,
              is_accepting_students
            `,
          )
          .eq("user_id", user.id)
          .limit(1)
          .maybeSingle();

        if (tutorError) {
          console.error(tutorError);

          setErrorMessage(
            "Gagal memuat profil tutor.",
          );

          setTutor(null);
          setAvailability([]);
          setLoading(false);
          return;
        }

        if (!tutorData) {
          setTutor(null);
          setAvailability([]);
          setLoading(false);
          return;
        }

        const tutorProfile =
          tutorData as TutorProfile;

        setTutor(tutorProfile);

        const {
          data: availabilityData,
          error: availabilityError,
        } = await supabase
          .from("tutor_availability")
          .select(
            `
              id,
              tutor_id,
              day_of_week,
              start_time,
              end_time,
              is_active
            `,
          )
          .eq("tutor_id", tutorProfile.id)
          .order("day_of_week", {
            ascending: true,
          })
          .order("start_time", {
            ascending: true,
          });

        if (availabilityError) {
          console.error(
            availabilityError,
          );

          setErrorMessage(
            "Gagal memuat jadwal tutor.",
          );

          setAvailability([]);
          setLoading(false);
          return;
        }

        setAvailability(
          (availabilityData ??
            []) as Availability[],
        );
      } catch (error) {
        console.error(
          "Failed to load tutor schedule:",
          error,
        );

        setErrorMessage(
          "Terjadi kesalahan saat memuat jadwal tutor.",
        );
      } finally {
        setLoading(false);
      }
    },
    [router, supabase],
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function addAvailability() {
    setErrorMessage("");
    setSuccessMessage("");

    if (!tutor) {
      setErrorMessage(
        "Profil tutor belum ditemukan.",
      );
      return;
    }

    const startMinutes =
      timeToMinutes(startTime);

    const endMinutes =
      timeToMinutes(endTime);

    if (startMinutes >= endMinutes) {
      setErrorMessage(
        "Jam selesai harus lebih besar daripada jam mulai.",
      );
      return;
    }

    const selectedDayItems =
      availability.filter(
        (item) =>
          item.day_of_week ===
            selectedDay &&
          item.is_active,
      );

    const overlapping =
      selectedDayItems.find((item) =>
        hasTimeOverlap(
          startTime,
          endTime,
          item.start_time,
          item.end_time,
        ),
      );

    if (overlapping) {
      setErrorMessage(
        `Jadwal ${getDayName(
          selectedDay,
        )} ${formatTime(
          overlapping.start_time,
        )}–${formatTime(
          overlapping.end_time,
        )} bertabrakan dengan waktu yang kamu pilih.`,
      );
      return;
    }

    setSaving(true);

    try {
      const {
        data,
        error,
      } = await supabase
        .from("tutor_availability")
        .insert({
          tutor_id: tutor.id,
          day_of_week: selectedDay,
          start_time: startTime,
          end_time: endTime,
          is_active: true,
        })
        .select(
          `
            id,
            tutor_id,
            day_of_week,
            start_time,
            end_time,
            is_active
          `,
        )
        .single();

      if (error) {
        console.error(error);

        setErrorMessage(
          error.message ||
            "Gagal menambahkan jadwal.",
        );

        return;
      }

      if (!data) {
        setErrorMessage(
          "Jadwal tidak berhasil dibuat.",
        );
        return;
      }

      const newAvailability =
        data as Availability;

      setAvailability((current) =>
        [...current, newAvailability].sort(
          (a, b) => {
            if (
              a.day_of_week !==
              b.day_of_week
            ) {
              return (
                a.day_of_week -
                b.day_of_week
              );
            }

            return a.start_time.localeCompare(
              b.start_time,
            );
          },
        ),
      );

      setSuccessMessage(
        `Jadwal ${getDayName(
          selectedDay,
        )} ${formatTime(
          startTime,
        )}–${formatTime(
          endTime,
        )} berhasil ditambahkan.`,
      );
    } catch (error) {
      console.error(
        "Failed to add availability:",
        error,
      );

      setErrorMessage(
        "Terjadi kesalahan saat menambahkan jadwal.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteAvailability(
    id: string,
  ) {
    setErrorMessage("");
    setSuccessMessage("");

    const item =
      availability.find(
        (entry) => entry.id === id,
      );

    if (!item) {
      return;
    }

    const confirmed =
      window.confirm(
        `Hapus jadwal ${getDayName(
          item.day_of_week,
        )} ${formatTime(
          item.start_time,
        )}–${formatTime(
          item.end_time,
        )}?`,
      );

    if (!confirmed) {
      return;
    }

    setSaving(true);

    try {
      const { error } =
        await supabase
          .from("tutor_availability")
          .delete()
          .eq("id", id)
          .eq("tutor_id", item.tutor_id);

      if (error) {
        console.error(error);

        setErrorMessage(
          error.message ||
            "Gagal menghapus jadwal.",
        );

        return;
      }

      setAvailability((current) =>
        current.filter(
          (entry) =>
            entry.id !== id,
        ),
      );

      setSuccessMessage(
        `Jadwal ${getDayName(
          item.day_of_week,
        )} ${formatTime(
          item.start_time,
        )}–${formatTime(
          item.end_time,
        )} berhasil dihapus.`,
      );
    } catch (error) {
      console.error(
        "Failed to delete availability:",
        error,
      );

      setErrorMessage(
        "Terjadi kesalahan saat menghapus jadwal.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-[#11110f] text-[#f1ede4]">
        <div className="mx-auto flex min-h-screen max-w-5xl items-center justify-center px-6">
          <div className="text-center">
            <div className="mx-auto h-8 w-8 animate-spin rounded-full border border-[#6f6b63] border-t-[#f1ede4]" />

            <p className="mt-4 text-sm text-[#aaa59b]">
              Memuat pengaturan jadwal...
            </p>
          </div>
        </div>
      </main>
    );
  }

  if (!tutor) {
    return (
      <main className="min-h-screen bg-[#11110f] px-6 py-12 text-[#f1ede4]">
        <div className="mx-auto max-w-2xl border border-[#35332f] bg-[#181815] p-8">
          <p className="text-sm uppercase tracking-[0.18em] text-[#9b9589]">
            Naik Kelas
          </p>

          <h1 className="mt-3 font-serif text-3xl">
            Profil tutor tidak ditemukan
          </h1>

          <p className="mt-3 text-sm leading-7 text-[#aaa59b]">
            Akun ini belum memiliki profil
            tutor yang dapat digunakan untuk
            mengatur jadwal.
          </p>

          <Link
            href="/dashboard"
            className="mt-6 inline-flex bg-[#eee8dc] px-5 py-3 text-sm font-semibold text-[#171613] transition hover:bg-white"
          >
            Kembali ke dashboard
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#11110f] text-[#f1ede4]">
      <div className="mx-auto max-w-6xl px-5 py-8 md:px-8 md:py-12">
        <header className="flex flex-col gap-5 border-b border-[#302e2a] pb-8 md:flex-row md:items-end md:justify-between">
          <div>
            <Link
              href="/dashboard"
              className="text-sm text-[#aaa59b] transition hover:text-[#f1ede4]"
            >
              Kembali ke dashboard
            </Link>

            <p className="mt-8 text-xs uppercase tracking-[0.22em] text-[#8f897e]">
              Tutor workspace
            </p>

            <h1 className="mt-3 font-serif text-4xl leading-tight md:text-5xl">
              Atur jadwal mengajar
            </h1>

            <p className="mt-4 max-w-2xl text-sm leading-7 text-[#aaa59b]">
              Tentukan kapan kamu menerima
              sesi belajar. Learner hanya akan
              melihat slot yang berada dalam
              jam tersedia.
            </p>
          </div>

          <div className="self-start border border-[#3b3934] px-4 py-2 text-xs text-[#b8b1a5] md:self-auto">
            {tutor.verification_status ===
            "approved"
              ? "Tutor terverifikasi"
              : "Belum terverifikasi"}
          </div>
        </header>

        {tutor.verification_status !==
          "approved" && (
          <section className="mt-8 border border-[#5c4930] bg-[#211c15] p-5">
            <p className="text-sm font-semibold text-[#e4c58e]">
              Profil tutor belum
              terverifikasi
            </p>

            <p className="mt-2 text-sm leading-6 text-[#b7aa94]">
              Kamu tetap dapat menyiapkan
              jadwal. Namun learner baru
              dapat melakukan booking setelah
              profil tutor disetujui admin.
            </p>
          </section>
        )}

        {!tutor.is_accepting_students && (
          <section className="mt-4 border border-[#5c4930] bg-[#211c15] p-5">
            <p className="text-sm font-semibold text-[#e4c58e]">
              Penerimaan learner sedang
              dinonaktifkan
            </p>

            <p className="mt-2 text-sm leading-6 text-[#b7aa94]">
              Jadwal tetap dapat diatur,
              tetapi learner belum dapat
              membuat booking baru selama
              penerimaan siswa dinonaktifkan.
            </p>
          </section>
        )}

        <section className="mt-8 border border-[#302e2a] bg-[#181815] p-6 md:p-8">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-[#817c72]">
              Tambah jadwal
            </p>

            <h2 className="mt-2 font-serif text-2xl">
              Jam tersedia
            </h2>

            <p className="mt-2 text-sm leading-6 text-[#99948a]">
              Buka satu atau beberapa rentang
              waktu dalam satu hari. Jadwal
              yang saling bertabrakan tidak
              dapat ditambahkan.
            </p>
          </div>

          <div className="mt-7 grid gap-5 md:grid-cols-3">
            <div>
              <label
                htmlFor="schedule-day"
                className="mb-2 block text-sm font-medium text-[#d8d2c7]"
              >
                Hari
              </label>

              <select
                id="schedule-day"
                value={selectedDay}
                onChange={(event) =>
                  setSelectedDay(
                    Number(
                      event.target.value,
                    ),
                  )
                }
                disabled={saving}
                className="w-full border border-[#393733] bg-[#11110f] px-4 py-3 text-sm text-[#f1ede4] outline-none transition focus:border-[#8c867b] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {DAYS.map((day) => (
                  <option
                    key={day.value}
                    value={day.value}
                  >
                    {day.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="schedule-start"
                className="mb-2 block text-sm font-medium text-[#d8d2c7]"
              >
                Mulai
              </label>

              <select
                id="schedule-start"
                value={startTime}
                onChange={(event) =>
                  setStartTime(
                    event.target.value,
                  )
                }
                disabled={saving}
                className="w-full border border-[#393733] bg-[#11110f] px-4 py-3 text-sm text-[#f1ede4] outline-none transition focus:border-[#8c867b] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {TIME_OPTIONS.map(
                  (time) => (
                    <option
                      key={time}
                      value={time}
                    >
                      {time}
                    </option>
                  ),
                )}
              </select>
            </div>

            <div>
              <label
                htmlFor="schedule-end"
                className="mb-2 block text-sm font-medium text-[#d8d2c7]"
              >
                Selesai
              </label>

              <select
                id="schedule-end"
                value={endTime}
                onChange={(event) =>
                  setEndTime(
                    event.target.value,
                  )
                }
                disabled={saving}
                className="w-full border border-[#393733] bg-[#11110f] px-4 py-3 text-sm text-[#f1ede4] outline-none transition focus:border-[#8c867b] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {TIME_OPTIONS.map(
                  (time) => (
                    <option
                      key={time}
                      value={time}
                    >
                      {time}
                    </option>
                  ),
                )}
              </select>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={addAvailability}
              disabled={saving}
              className="bg-[#eee8dc] px-6 py-3 text-sm font-semibold text-[#171613] transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving
                ? "Menyimpan..."
                : "Tambah jadwal"}
            </button>

            <p className="text-xs text-[#625f58]">
              {getDayName(
                selectedDay,
              )}{" "}
              {formatTime(startTime)}–
              {formatTime(endTime)}
            </p>
          </div>

          {errorMessage && (
            <div className="mt-5 border border-[#613d3d] bg-[#241817] px-4 py-3 text-sm leading-6 text-[#dfb3ad]">
              {errorMessage}
            </div>
          )}

          {successMessage && (
            <div className="mt-5 border border-[#3d5142] bg-[#182019] px-4 py-3 text-sm leading-6 text-[#b9d0bc]">
              {successMessage}
            </div>
          )}
        </section>

        <section className="mt-8">
          <div className="mb-5">
            <p className="text-xs uppercase tracking-[0.18em] text-[#817c72]">
              Jadwal mingguan
            </p>

            <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <h2 className="font-serif text-2xl">
                Waktu yang kamu buka
              </h2>

              <p className="text-xs text-[#625f58]">
                {availability.filter(
                  (item) =>
                    item.is_active,
                ).length}{" "}
                rentang aktif
              </p>
            </div>
          </div>

          <div className="grid gap-3">
            {DAYS.map((day) => {
              const items =
                getDayAvailability(
                  availability,
                  day.value,
                );

              return (
                <div
                  key={day.value}
                  className="grid gap-4 border border-[#302e2a] bg-[#181815] p-5 md:grid-cols-[150px_1fr]"
                >
                  <div>
                    <p className="font-medium text-[#eee8dc]">
                      {day.label}
                    </p>

                    <p className="mt-1 text-xs text-[#777269]">
                      {items.length} rentang
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {items.length === 0 ? (
                      <span className="text-sm text-[#6f6a62]">
                        Tidak tersedia
                      </span>
                    ) : (
                      items.map(
                        (item) => (
                          <div
                            key={item.id}
                            className="flex items-center gap-4 border border-[#3b3934] bg-[#11110f] px-4 py-3"
                          >
                            <div>
                              <p className="text-sm font-medium text-[#eee8dc]">
                                {formatTime(
                                  item.start_time,
                                )}{" "}
                                —{" "}
                                {formatTime(
                                  item.end_time,
                                )}
                              </p>

                              <p className="mt-1 text-xs text-[#777269]">
                                Menerima sesi
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                deleteAvailability(
                                  item.id,
                                )
                              }
                              disabled={
                                saving
                              }
                              className="text-xs text-[#a89d8e] transition hover:text-[#e3b3aa] disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              Hapus
                            </button>
                          </div>
                        ),
                      )
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="mt-8 border-t border-[#302e2a] pt-8">
          <div className="max-w-3xl">
            <p className="text-xs uppercase tracking-[0.18em] text-[#817c72]">
              Cara kerja jadwal
            </p>

            <ul className="mt-4 space-y-3 text-sm leading-7 text-[#99948a]">
              <li>
                Jadwal yang dibuat berlaku
                sebagai jadwal mingguan.
              </li>

              <li>
                Learner hanya dapat memilih
                waktu yang berada dalam jadwal
                tersedia.
              </li>

              <li>
                Booking yang sudah ada akan
                memblokir waktu yang
                bertabrakan.
              </li>

              <li>
                Kamu dapat memiliki beberapa
                rentang waktu dalam satu hari.
              </li>

              <li>
                Menghapus jadwal tidak
                membatalkan booking yang sudah
                dibuat sebelumnya.
              </li>
            </ul>
          </div>
        </section>
      </div>
    </main>
  );
}