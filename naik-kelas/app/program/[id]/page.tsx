"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";

import { createClient } from "../../../lib/supabase/client";
import { ProgramIcon, type ProgramIconName } from "../_components/ProgramIcon";

type Program = {
  id: string;
  provider_id: string;
  title: string;
  category: string;
  format: string;
  summary: string;
  description: string;
  delivery_mode: string;
  location_name: string | null;
  price: number;
  capacity: number;
};

type ProgramSession = {
  id: string;
  session_number: number;
  title: string | null;
  starts_at: string;
  ends_at: string;
};

type Enrollment = {
  id: string;
  status: string;
  payment_status: string;
  amount: number;
  payment_due_at: string | null;
  paid_at: string | null;
  participant_name: string | null;
  contact_phone: string | null;
  registration_note: string | null;
  progress_percent: number;
  progress_note: string | null;
  progress_updated_at: string;
};

function formatPrice(price: number) {
  return price === 0
    ? "Gratis"
    : new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
      }).format(price);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "full",
    timeStyle: "short",
  }).format(new Date(value));
}

function categoryLabel(category: string) {
  if (category === "workshop") return "Workshop";
  if (category === "training") return "Pelatihan";
  return "Pengembangan karier";
}

function categoryIcon(category: string): ProgramIconName {
  if (category === "workshop") return "sparkles";
  if (category === "training") return "book-open";
  return "rocket";
}

export default function ProgramDetailPage() {
  const params = useParams<{ id: string }>();
  const programId = params.id;
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [program, setProgram] = useState<Program | null>(null);
  const [sessions, setSessions] = useState<ProgramSession[]>([]);
  const [providerName, setProviderName] = useState("");
  const [userId, setUserId] = useState<string | null>(null);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [participantName, setParticipantName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [registrationNote, setRegistrationNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [message, setMessage] = useState("");

  const loadProgram = useCallback(async () => {
    setErrorMessage("");

    try {
      const { data: userData, error: userError } =
        await supabase.auth.getUser();
      if (userError && userError.name !== "AuthSessionMissingError") {
        throw userError;
      }
      const user = userData.user;
      setUserId(user?.id ?? null);

      if (user) {
        const { data: profileData, error: profileError } = await supabase
          .from("profiles")
          .select("full_name, phone")
          .eq("id", user.id)
          .maybeSingle();

        if (profileError) throw profileError;
        setParticipantName(
          (current) => current || profileData?.full_name || user.email || "",
        );
        setContactPhone((current) => current || profileData?.phone || "");
      }

      const { data: programData, error: programError } = await supabase
        .from("programs")
        .select(
          "id, provider_id, title, category, format, summary, description, delivery_mode, location_name, price, capacity",
        )
        .eq("id", programId)
        .maybeSingle();

      if (programError) throw programError;
      if (!programData) {
        setProgram(null);
        setSessions([]);
        setEnrollment(null);
        return;
      }

      const [
        { data: sessionData, error: sessionError },
        { data: providerData, error: providerError },
      ] = await Promise.all([
        supabase
          .from("program_sessions")
          .select("id, session_number, title, starts_at, ends_at")
          .eq("program_id", programId)
          .order("session_number"),
        supabase
          .from("program_providers")
          .select("display_name")
          .eq("id", programData.provider_id)
          .maybeSingle(),
      ]);

      if (sessionError) throw sessionError;
      if (providerError) throw providerError;

      setProgram(programData);
      setSessions(sessionData ?? []);
      setProviderName(providerData?.display_name ?? "Penyelenggara");

      if (user) {
        const { data: enrollmentData, error: enrollmentError } = await supabase
          .from("program_enrollments")
          .select(
            "id, status, payment_status, amount, payment_due_at, paid_at, participant_name, contact_phone, registration_note, progress_percent, progress_note, progress_updated_at",
          )
          .eq("program_id", programId)
          .eq("learner_id", user.id)
          .maybeSingle();

        if (enrollmentError) throw enrollmentError;
        setEnrollment(enrollmentData);
      } else {
        setEnrollment(null);
      }
    } catch (error) {
      console.error("Gagal memuat detail program:", error);
      setErrorMessage(
        error instanceof Error ? error.message : "Detail program gagal dimuat.",
      );
    } finally {
      setLoading(false);
    }
  }, [programId, supabase]);

  useEffect(() => {
    void Promise.resolve().then(loadProgram);
  }, [loadProgram]);

  async function enroll(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!userId) {
      router.push("/login");
      return;
    }

    if (participantName.trim().length < 2) {
      setErrorMessage("Nama peserta minimal 2 karakter.");
      return;
    }

    setProcessing(true);
    setErrorMessage("");
    setMessage("");

    try {
      const { error } = await supabase.rpc("enroll_in_program_with_details", {
        p_program_id: programId,
        p_participant_name: participantName.trim(),
        p_contact_phone: contactPhone.trim() || null,
        p_registration_note: registrationNote.trim() || null,
      });
      if (error) throw error;

      setMessage("Pendaftaran program berhasil dibuat.");
      await loadProgram();
    } catch (error) {
      console.error("Gagal mendaftar program:", error);
      setErrorMessage(
        error instanceof Error ? error.message : "Pendaftaran program gagal.",
      );
    } finally {
      setProcessing(false);
    }
  }

  async function pay() {
    if (!enrollment) return;

    setProcessing(true);
    setErrorMessage("");
    setMessage("");

    try {
      const { data: paid, error } = await supabase.rpc("simulate_program_payment", {
        p_enrollment_id: enrollment.id,
      });
      if (error) throw error;

      await loadProgram();
      setMessage(
        paid
          ? "Pembayaran simulasi berhasil."
          : "Waktu pembayaran habis. Daftarkan ulang untuk memesan kursi.",
      );
    } catch (error) {
      console.error("Gagal memproses pembayaran program:", error);
      setErrorMessage(
        error instanceof Error ? error.message : "Pembayaran program gagal.",
      );
    } finally {
      setProcessing(false);
    }
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#080b11] text-white">
        <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-4 text-sm text-white/60">
          <ProgramIcon name="sparkles" className="h-5 w-5 animate-pulse text-blue-300" />
          Memuat detail program...
        </div>
      </main>
    );
  }

  if (!program) {
    return (
      <main className="min-h-screen bg-[#080b11] px-5 py-12 text-white">
        <div className="mx-auto max-w-3xl rounded-3xl border border-white/10 bg-gradient-to-br from-[#151b27] to-[#101318] p-8 sm:p-10">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-300/10 text-amber-200">
            <ProgramIcon name="circle-info" className="h-6 w-6" />
          </div>
          <h1 className="mt-5 text-2xl font-bold">Program tidak ditemukan</h1>
          <p
            role={errorMessage ? "alert" : undefined}
            className="mt-3 text-sm text-white/60"
          >
            {errorMessage ||
              "Program mungkin sudah ditutup atau tautannya tidak valid."}
          </p>
          <Link
            href="/program"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-blue-500 px-5 py-3 text-sm font-semibold transition hover:bg-blue-400"
          >
            <ProgramIcon name="arrow-left" className="h-4 w-4" />
            Lihat program lain
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#080b11] px-5 py-8 text-white sm:px-8 sm:py-10">
      <div className="pointer-events-none absolute -left-40 top-28 h-96 w-96 rounded-full bg-blue-500/[0.06] blur-[120px]" />
      <div className="relative mx-auto max-w-6xl">
        <Link
          href="/program"
          className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-4 py-2 text-sm text-white/65 transition hover:border-white/20 hover:text-white"
        >
          <ProgramIcon name="arrow-left" className="h-4 w-4" />
          Kembali ke program
        </Link>
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <article className="overflow-hidden rounded-[2rem] border border-white/[0.08] bg-gradient-to-b from-[#141a24] to-[#101318] shadow-xl shadow-black/20">
          <div className="relative overflow-hidden border-b border-white/[0.07] bg-gradient-to-br from-blue-500/[0.12] via-violet-500/[0.06] to-transparent p-7 sm:p-10">
            <div className="pointer-events-none absolute -right-12 -top-20 h-64 w-64 rounded-full border border-white/[0.07]" />
            <div className="relative">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-blue-300/20 bg-blue-300/[0.08] px-3 py-1.5 text-xs font-semibold text-blue-100">
              <ProgramIcon name={categoryIcon(program.category)} className="h-4 w-4" />
              {categoryLabel(program.category)}
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-white/65">
              <ProgramIcon
                name={program.format === "single_event" ? "ticket" : "layers"}
                className="h-4 w-4"
              />
              {program.format === "single_event" ? "Acara satu kali" : "Program beberapa sesi"}
            </span>
          </div>
          <h1 className="mt-6 max-w-3xl text-3xl font-black leading-tight tracking-tight sm:text-4xl">{program.title}</h1>
          <p className="mt-4 max-w-3xl text-base leading-7 text-white/65 sm:text-lg sm:leading-8">{program.summary}</p>
          <div className="mt-6 flex items-center gap-3 text-sm text-white/70">
            <span className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.05] text-blue-200">
              <ProgramIcon name="building" className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs text-white/40">Diselenggarakan oleh</p>
              <p className="mt-0.5 font-semibold">{providerName}</p>
            </div>
          </div>
            </div>
          </div>

          <div className="p-7 sm:p-10">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-400/10 text-blue-200">
                <ProgramIcon name="book-open" className="h-5 w-5" />
              </span>
              Tentang program
            </h2>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-white/65">
              {program.description}
            </p>
          </div>

          <div className="mt-8 border-t border-white/[0.08] pt-7">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-400/10 text-cyan-200">
                <ProgramIcon name="calendar" className="h-5 w-5" />
              </span>
              Jadwal program
            </h2>
            <p className="mt-2 text-sm text-white/45">{sessions.length} sesi terjadwal</p>
            <ol className="mt-5 space-y-3">
              {sessions.map((session) => (
                <li
                  key={session.id}
                  className="flex gap-4 rounded-2xl border border-white/[0.08] bg-[#0c1017] p-4 sm:p-5"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-400/10 text-sm font-bold text-blue-200">
                    {String(session.session_number).padStart(2, "0")}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold uppercase tracking-wide text-white/40">
                      Sesi {session.session_number}
                    </p>
                  {session.title && (
                    <p className="mt-1 font-semibold">{session.title}</p>
                  )}
                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-white/60 sm:text-sm">
                      <span className="inline-flex items-center gap-2">
                        <ProgramIcon name="calendar" className="h-4 w-4 text-cyan-200" />
                        {formatDate(session.starts_at).split(" pukul ")[0]}
                      </span>
                      <span className="inline-flex items-center gap-2">
                        <ProgramIcon name="clock" className="h-4 w-4 text-violet-200" />
                        {new Intl.DateTimeFormat("id-ID", {
                          timeStyle: "short",
                        }).format(new Date(session.starts_at))}{" "}
                        —{" "}
                        {new Intl.DateTimeFormat("id-ID", {
                      timeStyle: "short",
                    }).format(new Date(session.ends_at))}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          </div>
        </article>

        <aside className="h-fit overflow-hidden rounded-[2rem] border border-white/[0.08] bg-[#11161f] shadow-xl shadow-black/20 lg:sticky lg:top-6">
          <div className="bg-gradient-to-br from-blue-500/[0.13] to-transparent p-6">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-blue-200/10 bg-blue-300/[0.08] text-blue-200">
                <ProgramIcon name="building" className="h-6 w-6" />
              </span>
              <div>
                <p className="text-xs font-medium text-white/45">Learning Provider</p>
                <p className="mt-1 font-bold">{providerName}</p>
              </div>
            </div>
          </div>
          <div className="px-6 pb-6">
          <div className="space-y-3 border-t border-white/[0.08] pt-5 text-sm text-white/65">
            <p className="flex items-center gap-3">
              <ProgramIcon
                name={
                  program.delivery_mode === "offline"
                    ? "map-pin"
                    : program.delivery_mode === "hybrid"
                      ? "layers"
                      : "monitor"
                }
                className="h-4 w-4 shrink-0 text-violet-200"
              />
              {program.delivery_mode === "offline"
                ? "Tatap muka"
                : program.delivery_mode === "hybrid"
                  ? "Online & tatap muka"
                  : "Online"}
            </p>
            {program.location_name && (
              <p className="flex items-start gap-3">
                <ProgramIcon
                  name={program.delivery_mode === "online" ? "monitor" : "map-pin"}
                  className="mt-0.5 h-4 w-4 shrink-0 text-cyan-200"
                />
                <span>{program.location_name}</span>
              </p>
            )}
            <p className="flex items-center gap-3">
              <ProgramIcon name="users" className="h-4 w-4 shrink-0 text-emerald-200" />
              Kapasitas {program.capacity} peserta
            </p>
          </div>
          <div className="mt-5 rounded-2xl border border-emerald-300/10 bg-emerald-300/[0.05] p-4">
            <p className="text-xs text-white/45">Investasi program</p>
            <p className="mt-1 text-2xl font-black text-emerald-200">
              {formatPrice(program.price)}
            </p>
          </div>

          {errorMessage && (
            <p role="alert" className="mt-5 flex gap-2 rounded-xl border border-red-400/20 bg-red-400/[0.07] p-3 text-sm text-red-200">
              <ProgramIcon name="circle-info" className="h-4 w-4 shrink-0" />
              {errorMessage}
            </p>
          )}
          {message && (
            <p role="status" className="mt-5 flex gap-2 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.07] p-3 text-sm text-emerald-200">
              <ProgramIcon name="check-circle" className="h-4 w-4 shrink-0" />
              {message}
            </p>
          )}

          {!enrollment || enrollment.status === "cancelled" ? (
            userId ? (
              <form onSubmit={enroll} className="mt-6 space-y-4">
                <h2 className="flex items-center gap-2 font-bold">
                  <ProgramIcon name="clipboard-list" className="h-5 w-5 text-blue-200" />
                  Formulir pendaftaran
                </h2>
                <label className="block text-sm text-white/75">
                  <span className="inline-flex items-center gap-2">
                    <ProgramIcon name="user" className="h-4 w-4 text-white/40" />
                    Nama peserta
                  </span>
                  <input
                    required
                    minLength={2}
                    maxLength={120}
                    autoComplete="name"
                    value={participantName}
                    onChange={(event) => setParticipantName(event.target.value)}
                    className="mt-2 w-full rounded-lg border border-white/15 bg-[#090b0f] px-3 py-2.5 text-white outline-none focus:border-blue-400"
                  />
                </label>
                <label className="block text-sm text-white/75">
                  <span className="inline-flex items-center gap-2">
                    <ProgramIcon name="phone" className="h-4 w-4 text-white/40" />
                    Nomor kontak (opsional)
                  </span>
                  <input
                    type="tel"
                    maxLength={40}
                    autoComplete="tel"
                    value={contactPhone}
                    onChange={(event) => setContactPhone(event.target.value)}
                    placeholder="08xxxxxxxxxx"
                    className="mt-2 w-full rounded-lg border border-white/15 bg-[#090b0f] px-3 py-2.5 text-white outline-none focus:border-blue-400"
                  />
                </label>
                <label className="block text-sm text-white/75">
                  <span className="inline-flex items-center gap-2">
                    <ProgramIcon name="message-square" className="h-4 w-4 text-white/40" />
                    Tujuan mengikuti program (opsional)
                  </span>
                  <textarea
                    maxLength={1000}
                    rows={3}
                    value={registrationNote}
                    onChange={(event) =>
                      setRegistrationNote(event.target.value)
                    }
                    className="mt-2 w-full resize-y rounded-lg border border-white/15 bg-[#090b0f] px-3 py-2.5 text-white outline-none focus:border-blue-400"
                  />
                </label>
                <p className="flex items-start gap-2 text-xs leading-5 text-white/45">
                  <ProgramIcon name="circle-info" className="mt-0.5 h-4 w-4 shrink-0" />
                  Status pendaftaran dan progres dapat dipantau di Program Saya.
                </p>
                <button
                  type="submit"
                  disabled={processing}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-400 disabled:opacity-50"
                >
                  <ProgramIcon name="arrow-right" className="h-4 w-4" />
                  {processing ? "Memproses..." : "Kirim pendaftaran"}
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => router.push("/login")}
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-400"
              >
                <ProgramIcon name="user" className="h-4 w-4" />
                Masuk untuk mendaftar
              </button>
            )
          ) : enrollment.status === "pending_payment" ? (
            <div className="mt-6 rounded-2xl border border-amber-300/20 bg-amber-300/[0.06] p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-amber-100">
                <ProgramIcon name="clock" className="h-4 w-4" />
                Menunggu pembayaran
              </p>
              <p className="mt-2 text-xs leading-5 text-white/55">
                Pembayaran simulasi tersedia selama 30 menit setelah pendaftaran.
              </p>
              <button
                type="button"
                onClick={() => void pay()}
                disabled={processing}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-400 disabled:opacity-50"
              >
                <ProgramIcon name="wallet" className="h-4 w-4" />
                {processing ? "Memproses..." : `Bayar ${formatPrice(enrollment.amount)}`}
              </button>
            </div>
          ) : (
            <div className="mt-6 rounded-2xl border border-emerald-300/20 bg-emerald-300/[0.06] p-4 text-sm text-emerald-100">
              <p className="flex items-center gap-2 font-semibold">
                <ProgramIcon name="check-circle" className="h-4 w-4" />
                {enrollment.status === "completed"
                  ? "Program selesai."
                  : "Kamu sudah terdaftar di program ini."}
              </p>
              <div className="mt-4">
                <div className="flex justify-between text-xs">
                  <span>Progres program</span>
                  <span>{enrollment.progress_percent}%</span>
                </div>
                <div
                  className="mt-2 h-2.5 overflow-hidden rounded-full bg-white/10"
                  role="progressbar"
                  aria-label="Progres program"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={enrollment.progress_percent}
                >
                  <div
                    className="h-full rounded-full bg-emerald-400 transition-all"
                    style={{ width: `${enrollment.progress_percent}%` }}
                  />
                </div>
                {enrollment.progress_note && (
                  <p className="mt-3 text-xs leading-5 text-emerald-50/75">
                    Catatan penyelenggara: {enrollment.progress_note}
                  </p>
                )}
              </div>
            </div>
          )}

          <Link
            href="/program/saya"
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/[0.08] px-4 py-3 text-sm font-semibold text-blue-200 transition hover:bg-white/[0.04]"
          >
            <ProgramIcon name="book-open" className="h-4 w-4" />
            Buka Program Saya
          </Link>
          </div>
        </aside>
        </div>
      </div>
    </main>
  );
}
