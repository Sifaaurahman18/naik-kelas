"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { createClient } from "../../../lib/supabase/client";
import { ProgramIcon, type ProgramIconName } from "../_components/ProgramIcon";

type Enrollment = {
  id: string;
  program_id: string;
  status: string;
  payment_status: string;
  amount: number;
  payment_due_at: string | null;
  created_at: string;
  participant_name: string | null;
  progress_percent: number;
  progress_note: string | null;
  progress_updated_at: string;
};

type Program = {
  id: string;
  title: string;
  category: string;
};

type Session = {
  id: string;
  program_id: string;
  session_number: number;
  starts_at: string;
  ends_at: string;
};

type EnrollmentCard = Enrollment & {
  program: Program | null;
  sessions: Session[];
};

function formatPrice(value: number) {
  return value === 0
    ? "Gratis"
    : new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
      }).format(value);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function statusLabel(status: string) {
  if (status === "pending_payment") return "Menunggu pembayaran";
  if (status === "enrolled") return "Terdaftar";
  if (status === "completed") return "Selesai";
  return "Dibatalkan";
}

function statusIcon(status: string): ProgramIconName {
  if (status === "pending_payment") return "clock";
  if (status === "completed") return "check-circle";
  if (status === "cancelled") return "x";
  return "check";
}

export default function MyProgramsPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [enrollments, setEnrollments] = useState<EnrollmentCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const loadEnrollments = useCallback(async () => {
    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (!user) {
        if (!authError || authError.name === "AuthSessionMissingError") {
          router.replace("/login");
          return;
        }

        throw authError;
      }
      if (authError) throw authError;

      const { data: enrollmentRows, error: enrollmentError } = await supabase
        .from("program_enrollments")
        .select(
          "id, program_id, status, payment_status, amount, payment_due_at, created_at, participant_name, progress_percent, progress_note, progress_updated_at",
        )
        .eq("learner_id", user.id)
        .order("created_at", { ascending: false });

      if (enrollmentError) throw enrollmentError;

      const rows = enrollmentRows ?? [];
      if (rows.length === 0) {
        setEnrollments([]);
        return;
      }

      const programIds = [...new Set(rows.map((item) => item.program_id))];
      const [
        { data: programRows, error: programError },
        { data: sessionRows, error: sessionError },
      ] = await Promise.all([
        supabase
          .from("programs")
          .select("id, title, category")
          .in("id", programIds),
        supabase
          .from("program_sessions")
          .select("id, program_id, session_number, starts_at, ends_at")
          .in("program_id", programIds)
          .order("session_number"),
      ]);

      if (programError) throw programError;
      if (sessionError) throw sessionError;

      const programsById = new Map(
        (programRows ?? []).map((program) => [program.id, program]),
      );
      const sessionsByProgram = new Map<string, Session[]>();
      for (const session of sessionRows ?? []) {
        const current = sessionsByProgram.get(session.program_id) ?? [];
        current.push(session);
        sessionsByProgram.set(session.program_id, current);
      }

      setEnrollments(
        rows.map((enrollment) => ({
          ...enrollment,
          program: programsById.get(enrollment.program_id) ?? null,
          sessions: sessionsByProgram.get(enrollment.program_id) ?? [],
        })),
      );
    } catch (error) {
      console.error("Gagal memuat program saya:", error);
      setErrorMessage(
        error instanceof Error ? error.message : "Program saya gagal dimuat.",
      );
    } finally {
      setLoading(false);
    }
  }, [router, supabase]);

  useEffect(() => {
    void Promise.resolve().then(loadEnrollments);
  }, [loadEnrollments]);

  const activeCount = enrollments.filter(
    (enrollment) => enrollment.status === "enrolled",
  ).length;
  const pendingCount = enrollments.filter(
    (enrollment) => enrollment.status === "pending_payment",
  ).length;
  const completedCount = enrollments.filter(
    (enrollment) => enrollment.status === "completed",
  ).length;

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#080b11] px-5 py-8 text-white sm:px-8 sm:py-10">
      <div className="pointer-events-none absolute -right-36 -top-32 h-96 w-96 rounded-full bg-cyan-500/[0.05] blur-[120px]" />
      <div className="relative mx-auto max-w-5xl">
        <div className="mb-6 flex items-center justify-between gap-3">
          <Link
            href="/program"
            className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-4 py-2 text-sm text-white/65 transition hover:border-white/20 hover:text-white"
          >
            <ProgramIcon name="arrow-left" className="h-4 w-4" />
            Jelajahi program
          </Link>
          <span className="hidden items-center gap-2 text-xs font-medium text-white/35 sm:inline-flex">
            <ProgramIcon name="graduation-cap" className="h-4 w-4" />
            Ruang belajar kamu
          </span>
        </div>
        <header className="relative overflow-hidden rounded-[2rem] border border-blue-300/10 bg-gradient-to-br from-[#172238] via-[#111823] to-[#101318] p-7 sm:p-9">
          <div className="pointer-events-none absolute -right-8 -top-16 h-56 w-56 rounded-full border border-white/[0.07]" />
          <div className="relative flex items-start gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-blue-200/10 bg-blue-300/[0.08] text-blue-200">
              <ProgramIcon name="book-open" className="h-7 w-7" />
            </span>
            <div>
              <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
                Program Saya
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-white/60">
                Pantau status pendaftaran, jadwal, dan progres program yang kamu ikuti.
              </p>
            </div>
          </div>
          <div className="relative mt-7 grid gap-3 sm:grid-cols-3">
            {[
              { label: "Sedang berjalan", value: activeCount, icon: "rocket" as const, color: "text-blue-200" },
              { label: "Menunggu pembayaran", value: pendingCount, icon: "clock" as const, color: "text-amber-200" },
              { label: "Selesai", value: completedCount, icon: "check-circle" as const, color: "text-emerald-200" },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-black/15 px-4 py-3"
              >
                <ProgramIcon name={item.icon} className={`h-5 w-5 ${item.color}`} />
                <div>
                  <p className="text-xl font-bold">{item.value}</p>
                  <p className="text-xs text-white/45">{item.label}</p>
                </div>
              </div>
            ))}
          </div>
        </header>

        {errorMessage && (
          <p role="alert" className="mt-6 flex items-start gap-3 rounded-2xl border border-red-400/20 bg-red-400/[0.07] p-4 text-sm text-red-200">
            <ProgramIcon name="circle-info" className="mt-0.5 h-5 w-5 shrink-0" />
            {errorMessage}
          </p>
        )}

        {loading ? (
          <div className="mt-7 space-y-4">
            {[0, 1].map((item) => (
              <div
                key={item}
                className="h-56 animate-pulse rounded-3xl border border-white/[0.07] bg-[#10151e]"
              />
            ))}
          </div>
        ) : enrollments.length === 0 ? (
          <div className="mt-7 rounded-3xl border border-dashed border-white/15 bg-gradient-to-br from-[#111824] to-[#0d1118] px-6 py-14 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-cyan-300/15 bg-cyan-300/[0.08] text-cyan-200">
              <ProgramIcon name="graduation-cap" className="h-7 w-7" />
            </div>
            <h2 className="mt-5 text-xl font-bold">Perjalanan belajarmu dimulai di sini</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-white/55">
              Program yang kamu daftarkan akan tampil di sini. Pilih topik yang
              ingin kamu kembangkan dan mulai belajar.
            </p>
            <Link
              href="/program"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-blue-500 px-5 py-3 text-sm font-semibold transition hover:bg-blue-400"
            >
              <ProgramIcon name="search" className="h-4 w-4" />
              Cari program
            </Link>
          </div>
        ) : (
          <div className="mt-7 space-y-4">
            {enrollments.map((enrollment) => (
              <article
                key={enrollment.id}
                className="overflow-hidden rounded-3xl border border-white/[0.08] bg-gradient-to-br from-[#141a24] to-[#101318] p-5 shadow-lg shadow-black/10 sm:p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                      enrollment.status === "completed"
                        ? "border-emerald-300/20 bg-emerald-300/[0.06] text-emerald-200"
                        : enrollment.status === "pending_payment"
                          ? "border-amber-300/20 bg-amber-300/[0.06] text-amber-100"
                          : enrollment.status === "cancelled"
                            ? "border-red-300/20 bg-red-300/[0.06] text-red-200"
                            : "border-blue-300/20 bg-blue-300/[0.06] text-blue-100"
                    }`}>
                      <ProgramIcon name={statusIcon(enrollment.status)} className="h-3.5 w-3.5" />
                      {statusLabel(enrollment.status)}
                    </span>
                    <h2 className="mt-3 text-xl font-bold">
                      {enrollment.program?.title ?? "Program"}
                    </h2>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.04] px-2.5 py-1.5 text-xs text-white/55">
                        <ProgramIcon
                          name={
                            enrollment.program?.category === "workshop"
                              ? "sparkles"
                              : enrollment.program?.category === "training"
                                ? "book-open"
                                : "rocket"
                          }
                          className="h-3.5 w-3.5 text-blue-200"
                        />
                        {enrollment.program?.category === "workshop"
                          ? "Workshop"
                          : enrollment.program?.category === "training"
                            ? "Pelatihan"
                            : "Pengembangan karier"}
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-200">
                        <ProgramIcon name="wallet" className="h-4 w-4" />
                        {formatPrice(enrollment.amount)}
                      </span>
                    </div>
                    {enrollment.participant_name && (
                      <p className="mt-3 flex items-center gap-2 text-xs text-white/45">
                        <ProgramIcon name="user" className="h-4 w-4" />
                        {enrollment.participant_name}
                      </p>
                    )}
                  </div>
                  <Link
                    href={`/program/${enrollment.program_id}`}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2.5 text-sm font-semibold text-white/80 transition hover:border-blue-300/25 hover:bg-blue-300/[0.06]"
                  >
                    {enrollment.status === "pending_payment"
                      ? "Lanjutkan pembayaran"
                      : "Detail program"}
                    <ProgramIcon name="arrow-right" className="h-4 w-4" />
                  </Link>
                </div>

                {enrollment.sessions.length > 0 && (
                  <div className="mt-5 border-t border-white/[0.08] pt-4">
                    <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-white/45">
                      <ProgramIcon name="calendar" className="h-4 w-4 text-cyan-200" />
                      Jadwal kegiatan
                    </p>
                    <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                      {enrollment.sessions.map((session) => (
                        <li key={session.id} className="flex items-center gap-3 rounded-xl bg-white/[0.035] px-3 py-2.5 text-xs text-white/65">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-cyan-300/[0.08] text-[10px] font-bold text-cyan-100">
                            {session.session_number}
                          </span>
                          <span>
                            <span className="block text-white/40">Sesi {session.session_number}</span>
                            <span className="mt-0.5 block">{formatDate(session.starts_at)}</span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {enrollment.status !== "pending_payment" &&
                  enrollment.status !== "cancelled" && (
                    <div className="mt-5 border-t border-white/[0.08] pt-4">
                      <div className="flex items-center justify-between text-sm">
                        <p className="flex items-center gap-2 font-semibold">
                          <ProgramIcon name="bar-chart" className="h-4 w-4 text-blue-200" />
                          Progres program
                        </p>
                        <p className="font-bold text-blue-200">
                          {enrollment.progress_percent}%
                        </p>
                      </div>
                      <div
                        className="mt-3 h-2.5 overflow-hidden rounded-full bg-white/10"
                        role="progressbar"
                        aria-label={`Progres ${enrollment.progress_percent}%`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={enrollment.progress_percent}
                      >
                        <div
                          className="h-full rounded-full bg-blue-400 transition-all"
                          style={{
                            width: `${enrollment.progress_percent}%`,
                          }}
                        />
                      </div>
                      {enrollment.progress_note && (
                        <p className="mt-4 rounded-xl border border-blue-300/10 bg-blue-300/[0.04] p-3 text-sm leading-6 text-white/65">
                          <span className="mb-1 flex items-center gap-2 text-xs font-semibold text-blue-100">
                            <ProgramIcon name="message-square" className="h-4 w-4" />
                            Catatan Learning Provider
                          </span>
                          {enrollment.progress_note}
                        </p>
                      )}
                      <p className="mt-3 flex items-center gap-2 text-xs text-white/40">
                        <ProgramIcon name="clock" className="h-3.5 w-3.5" />
                        Terakhir diperbarui:{" "}
                        {formatDate(enrollment.progress_updated_at)}
                      </p>
                    </div>
                  )}
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
