"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { createClient } from "../../../lib/supabase/client";
import { ProgramIcon, type ProgramIconName } from "../_components/ProgramIcon";

type Provider = {
  id: string;
  display_name: string;
  description: string | null;
};

type Session = {
  id: string;
  program_id: string;
  session_number: number;
  title: string | null;
  starts_at: string;
  ends_at: string;
};

type Enrollment = {
  id: string;
  learner_id: string;
  status: string;
  payment_status: string;
  payment_due_at: string | null;
  participant_name: string | null;
  contact_phone: string | null;
  registration_note: string | null;
  progress_percent: number;
  progress_note: string | null;
  progress_updated_at: string;
};

type Program = {
  id: string;
  title: string;
  category: string;
  format: string;
  summary: string;
  description: string;
  delivery_mode: string;
  location_name: string | null;
  price: number;
  capacity: number;
  is_published: boolean;
  sessions: Session[];
  active_enrollments: number;
  completed_enrollments: number;
  enrollments: Enrollment[];
};

type ProgramForm = {
  title: string;
  category: string;
  format: "single_event" | "multi_session";
  summary: string;
  description: string;
  delivery_mode: "online" | "offline" | "hybrid";
  location_name: string;
  price: string;
  capacity: string;
};

type SessionForm = {
  title: string;
  starts_at: string;
  ends_at: string;
};

const INITIAL_PROGRAM: ProgramForm = {
  title: "",
  category: "workshop",
  format: "single_event",
  summary: "",
  description: "",
  delivery_mode: "online",
  location_name: "",
  price: "0",
  capacity: "20",
};

const CATEGORIES = [
  { value: "workshop", label: "Workshop" },
  { value: "training", label: "Pelatihan" },
  { value: "career_development", label: "Bootcamp & program karier" },
];

function emptySession(): SessionForm {
  return { title: "", starts_at: "", ends_at: "" };
}

function toLocalDateTime(value: string) {
  const date = new Date(value);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

function getDateTimePart(value: string, part: "date" | "time") {
  const [date = "", time = ""] = value.split("T");
  return part === "date" ? date : time;
}

function updateDateTimePart(
  value: string,
  part: "date" | "time",
  nextValue: string,
) {
  const [date = "", time = ""] = value.split("T");
  const nextDate = part === "date" ? nextValue : date;
  const nextTime = part === "time" ? nextValue : time;
  return nextDate || nextTime ? `${nextDate}T${nextTime}` : "";
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function formatPrice(value: number) {
  return value === 0
    ? "Gratis"
    : new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
      }).format(value);
}

function categoryName(value: string) {
  return CATEGORIES.find((category) => category.value === value)?.label ?? value;
}

function getWorkspaceErrorMessage(error: unknown, fallback: string) {
  if (typeof error !== "object" || error === null) return fallback;

  const message =
    "message" in error && typeof error.message === "string"
      ? error.message
      : "";
  const code =
    "code" in error && typeof error.code === "string" ? error.code : "";
  const normalizedMessage = message.toLowerCase();

  if (
    ["42P01", "PGRST202", "PGRST204", "PGRST205"].includes(code) ||
    normalizedMessage.includes("schema cache") ||
    normalizedMessage.includes("does not exist")
  ) {
    return "Database marketplace belum siap. Jalankan migration 0008 dan 0009 di Supabase SQL Editor sesuai SUPABASE_SETUP.md, lalu muat ulang halaman.";
  }

  return message || fallback;
}

export default function ManageProgramsPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [provider, setProvider] = useState<Provider | null>(null);
  const [profileName, setProfileName] = useState("");
  const [providerName, setProviderName] = useState("");
  const [providerDescription, setProviderDescription] = useState("");
  const [programs, setPrograms] = useState<Program[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [programForm, setProgramForm] = useState<ProgramForm>(INITIAL_PROGRAM);
  const [sessions, setSessions] = useState<SessionForm[]>([emptySession()]);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const loadData = useCallback(async () => {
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

      const [
        { data: profileData, error: profileError },
        { data: providerData, error: providerError },
      ] = await Promise.all([
        supabase
          .from("profiles")
          .select("full_name")
          .eq("id", user.id)
          .maybeSingle(),
        supabase
          .from("program_providers")
          .select("id, display_name, description")
          .eq("user_id", user.id)
          .maybeSingle(),
      ]);

      if (profileError) throw profileError;
      if (providerError) throw providerError;

      const nameFromProfile = profileData?.full_name ?? "";
      setProfileName(nameFromProfile);
      setProvider(providerData);
      setProviderName(providerData?.display_name ?? nameFromProfile);
      setProviderDescription(providerData?.description ?? "");

      if (!providerData) {
        setPrograms([]);
        return;
      }

      const { data: programRows, error: programError } = await supabase
        .from("programs")
        .select(
          "id, title, category, format, summary, description, delivery_mode, location_name, price, capacity, is_published",
        )
        .eq("provider_id", providerData.id)
        .order("created_at", { ascending: false });

      if (programError) throw programError;

      const rows = programRows ?? [];
      if (rows.length === 0) {
        setPrograms([]);
        return;
      }

      const ids = rows.map((program) => program.id);
      const [
        { data: sessionRows, error: sessionError },
        { data: enrollmentRows, error: enrollmentError },
      ] = await Promise.all([
        supabase
          .from("program_sessions")
          .select("id, program_id, session_number, title, starts_at, ends_at")
          .in("program_id", ids)
          .order("session_number"),
        supabase
          .from("program_enrollments")
          .select(
            "id, program_id, learner_id, status, payment_status, payment_due_at, participant_name, contact_phone, registration_note, progress_percent, progress_note, progress_updated_at",
          )
          .in("program_id", ids),
      ]);

      if (sessionError) throw sessionError;
      if (enrollmentError) throw enrollmentError;

      const sessionsByProgram = new Map<string, Session[]>();
      for (const session of sessionRows ?? []) {
        const current = sessionsByProgram.get(session.program_id) ?? [];
        current.push(session);
        sessionsByProgram.set(session.program_id, current);
      }

      const now = Date.now();
      const enrollmentsByProgram = new Map<string, number>();
      const registrationsByProgram = new Map<string, Enrollment[]>();
      for (const enrollment of enrollmentRows ?? []) {
        const registrations = registrationsByProgram.get(enrollment.program_id) ?? [];
        registrations.push(enrollment);
        registrationsByProgram.set(enrollment.program_id, registrations);

        const active =
          enrollment.status === "enrolled" ||
          (enrollment.status === "pending_payment" &&
            enrollment.payment_due_at !== null &&
            new Date(enrollment.payment_due_at).getTime() > now);
        if (active) {
          enrollmentsByProgram.set(
            enrollment.program_id,
            (enrollmentsByProgram.get(enrollment.program_id) ?? 0) + 1,
          );
        }
      }

      setPrograms(
        rows.map((program) => {
          const registrations = registrationsByProgram.get(program.id) ?? [];
          return {
            ...program,
            sessions: sessionsByProgram.get(program.id) ?? [],
            active_enrollments: enrollmentsByProgram.get(program.id) ?? 0,
            completed_enrollments: registrations.filter(
              (enrollment) => enrollment.status === "completed",
            ).length,
            enrollments: registrations,
          };
        }),
      );
    } catch (error) {
      console.error("Gagal memuat workspace program:", error);
      setErrorMessage(
        getWorkspaceErrorMessage(error, "Workspace program gagal dimuat."),
      );
    } finally {
      setLoading(false);
    }
  }, [router, supabase]);

  useEffect(() => {
    void Promise.resolve().then(loadData);
  }, [loadData]);

  async function saveProvider(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    if (providerName.trim().length < 2) {
      setErrorMessage("Nama penyelenggara minimal 2 karakter.");
      return;
    }

    setSaving(true);
    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;
      if (!user) {
        router.replace("/login");
        return;
      }

      const values = {
        user_id: user.id,
        display_name: providerName.trim(),
        description: providerDescription.trim() || null,
      };

      const result = provider
        ? await supabase
            .from("program_providers")
            .update(values)
            .eq("id", provider.id)
            .select("id, display_name, description")
            .single()
        : await supabase
            .from("program_providers")
            .insert(values)
            .select("id, display_name, description")
            .single();

      if (result.error) throw result.error;
      setProvider(result.data);
      setSuccessMessage("Profil penyelenggara tersimpan.");
      await loadData();
    } catch (error) {
      console.error("Gagal menyimpan profil penyelenggara:", error);
      setErrorMessage(
        getWorkspaceErrorMessage(
          error,
          "Profil penyelenggara gagal disimpan.",
        ),
      );
    } finally {
      setSaving(false);
    }
  }

  function resetProgramForm() {
    setEditingId(null);
    setProgramForm(INITIAL_PROGRAM);
    setSessions([emptySession()]);
  }

  function changeFormat(format: ProgramForm["format"]) {
    setProgramForm((current) => ({ ...current, format }));
    setSessions((current) => {
      if (format === "single_event") return [current[0] ?? emptySession()];
      return current.length >= 2
        ? current
        : [...current, emptySession()];
    });
  }

  function editProgram(program: Program) {
    setEditingId(program.id);
    setProgramForm({
      title: program.title,
      category: program.category,
      format: program.format as ProgramForm["format"],
      summary: program.summary,
      description: program.description,
      delivery_mode: program.delivery_mode as ProgramForm["delivery_mode"],
      location_name: program.location_name ?? "",
      price: String(program.price),
      capacity: String(program.capacity),
    });
    setSessions(
      program.sessions.map((session) => ({
        title: session.title ?? "",
        starts_at: toLocalDateTime(session.starts_at),
        ends_at: toLocalDateTime(session.ends_at),
      })),
    );
    setErrorMessage("");
    setSuccessMessage("");
  }

  async function saveProgram(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    if (!provider) {
      setErrorMessage("Simpan profil penyelenggara terlebih dahulu.");
      return;
    }

    const price = Number(programForm.price);
    const capacity = Number(programForm.capacity);

    if (!Number.isFinite(price) || price < 0) {
      setErrorMessage("Harga program harus nol atau lebih.");
      return;
    }

    if (!Number.isInteger(capacity) || capacity < 1) {
      setErrorMessage("Kuota harus berupa bilangan bulat minimal satu.");
      return;
    }

    if (
      programForm.delivery_mode !== "online" &&
      !programForm.location_name.trim()
    ) {
      setErrorMessage("Lokasi wajib diisi untuk acara tatap muka atau hybrid.");
      return;
    }

    if (sessions.length > 100) {
      setErrorMessage("Program tidak boleh memiliki lebih dari 100 sesi.");
      return;
    }

    if (
      sessions.some(
        (session) =>
          !session.starts_at ||
          !session.ends_at ||
          Number.isNaN(Date.parse(session.starts_at)) ||
          Number.isNaN(Date.parse(session.ends_at)),
      )
    ) {
      setErrorMessage("Lengkapi waktu mulai dan selesai yang valid untuk setiap sesi.");
      return;
    }

    const sessionPayload = sessions.map((session) => ({
      title: session.title.trim() || null,
      starts_at: new Date(session.starts_at).toISOString(),
      ends_at: new Date(session.ends_at).toISOString(),
    }));

    setSaving(true);
    try {
      const { error } = await supabase.rpc("create_or_update_program", {
        p_program_id: editingId,
        p_title: programForm.title.trim(),
        p_category: programForm.category,
        p_format: programForm.format,
        p_summary: programForm.summary.trim(),
        p_description: programForm.description.trim(),
        p_delivery_mode: programForm.delivery_mode,
        p_location_name: programForm.location_name.trim() || null,
        p_price: price,
        p_capacity: capacity,
        p_sessions: sessionPayload,
      });

      if (error) throw error;

      setSuccessMessage(
        editingId
          ? "Program berhasil diperbarui dan diterbitkan."
          : "Program berhasil diterbitkan.",
      );
      resetProgramForm();
      await loadData();
    } catch (error) {
      console.error("Gagal menerbitkan program:", error);
      setErrorMessage(
        getWorkspaceErrorMessage(error, "Program gagal disimpan."),
      );
    } finally {
      setSaving(false);
    }
  }

  async function togglePublication(program: Program) {
    setErrorMessage("");
    setSuccessMessage("");

    try {
      const { error } = await supabase.rpc("set_program_publication", {
        p_program_id: program.id,
        p_is_published: !program.is_published,
      });
      if (error) throw error;

      setSuccessMessage(
        program.is_published
          ? "Program disembunyikan dari pencarian."
          : "Program diterbitkan kembali.",
      );
      await loadData();
    } catch (error) {
      console.error("Gagal mengubah status publikasi:", error);
      setErrorMessage(
        getWorkspaceErrorMessage(
          error,
          "Status publikasi gagal diubah.",
        ),
      );
    }
  }

  async function saveEnrollmentProgress(
    enrollmentId: string,
    progressPercent: number,
    progressNote: string,
  ) {
    setErrorMessage("");
    setSuccessMessage("");

    try {
      const { error } = await supabase.rpc(
        "update_program_enrollment_progress",
        {
          p_enrollment_id: enrollmentId,
          p_progress_percent: progressPercent,
          p_progress_note: progressNote || null,
        },
      );
      if (error) throw error;

      setSuccessMessage("Progres peserta berhasil diperbarui.");
      await loadData();
    } catch (error) {
      console.error("Gagal memperbarui progres peserta:", error);
      setErrorMessage(
        getWorkspaceErrorMessage(error, "Progres peserta gagal diperbarui."),
      );
      throw error;
    }
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#090b0f] text-white">
        <p className="text-sm text-white/55">Memuat workspace program...</p>
      </main>
    );
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#080b11] px-5 py-8 text-white sm:px-8 sm:py-10">
      <div className="pointer-events-none absolute -right-36 -top-32 h-96 w-96 rounded-full bg-blue-500/[0.06] blur-[120px]" />
      <div className="relative mx-auto max-w-7xl">
        <header className="mb-8">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-4 py-2 text-sm text-white/65 transition hover:border-white/20 hover:text-white"
          >
            <ProgramIcon name="arrow-left" className="h-4 w-4" />
            Dashboard
          </Link>
          <div className="mt-5 flex flex-wrap items-end justify-between gap-4 rounded-[2rem] border border-blue-300/10 bg-gradient-to-br from-[#172238] via-[#111823] to-[#101318] p-7 sm:p-9">
            <div className="flex items-start gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-blue-200/10 bg-blue-300/[0.08] text-blue-200">
                <ProgramIcon name="building" className="h-7 w-7" />
              </span>
              <div>
                <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
                  Kelola program
                </h1>
                <p className="mt-3 max-w-2xl text-sm leading-7 text-white/60">
                  Kelola workshop, pelatihan, dan bootcamp dalam satu tempat—mulai
                  dari jadwal hingga perkembangan peserta.
                </p>
              </div>
            </div>
            <Link
              href="/program"
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.03] px-4 py-3 text-sm font-semibold text-white/80 transition hover:bg-white/[0.08]"
            >
              <ProgramIcon name="layers" className="h-4 w-4" />
              Lihat marketplace
            </Link>
          </div>
        </header>

        {errorMessage && (
          <p role="alert" className="mb-5 flex items-start gap-3 rounded-2xl border border-red-400/20 bg-red-400/[0.07] p-4 text-sm text-red-200">
            <ProgramIcon name="circle-info" className="mt-0.5 h-5 w-5 shrink-0" />
            {errorMessage}
          </p>
        )}
        {successMessage && (
          <p role="status" className="mb-5 flex items-start gap-3 rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.07] p-4 text-sm text-emerald-200">
            <ProgramIcon name="check-circle" className="mt-0.5 h-5 w-5 shrink-0" />
            {successMessage}
          </p>
        )}

        <form
          onSubmit={saveProvider}
          className="mb-8 grid gap-4 rounded-3xl border border-white/[0.08] bg-gradient-to-br from-[#141a24] to-[#101318] p-6 shadow-lg shadow-black/10 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)_auto] md:items-end"
        >
          <label className="block text-sm font-medium">
            <span className="inline-flex items-center gap-2">
              <ProgramIcon name="building" className="h-4 w-4 text-blue-200" />
              Nama penyelenggara
            </span>
            <input
              required
              minLength={2}
              maxLength={120}
              value={providerName}
              onChange={(event) => setProviderName(event.target.value)}
              placeholder={profileName || "Nama organisasi atau penyelenggara"}
              className="mt-2 w-full rounded-xl border border-white/15 bg-[#090b0f] px-4 py-3 outline-none focus:border-blue-400"
            />
          </label>
          <label className="block text-sm font-medium">
            <span className="inline-flex items-center gap-2">
              <ProgramIcon name="book-open" className="h-4 w-4 text-blue-200" />
              Deskripsi penyelenggara
            </span>
            <input
              maxLength={1000}
              value={providerDescription}
              onChange={(event) => setProviderDescription(event.target.value)}
              placeholder="Bidang dan pengalaman penyelenggara"
              className="mt-2 w-full rounded-xl border border-white/15 bg-[#090b0f] px-4 py-3 outline-none focus:border-blue-400"
            />
          </label>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-500 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-400 disabled:opacity-50"
          >
            <ProgramIcon name={provider ? "check" : "plus"} className="h-4 w-4" />
            {provider ? "Simpan profil" : "Aktifkan Learning Provider"}
          </button>
        </form>

        {!provider && (
          <section className="space-y-8">
            <div className="rounded-3xl border border-blue-400/15 bg-gradient-to-br from-blue-500/[0.09] via-[#121720] to-[#101318] p-7 sm:p-9">
              <h2 className="max-w-3xl text-2xl font-bold sm:text-3xl">
                Satu workspace untuk menerbitkan program dan mendampingi peserta.
              </h2>
              <p className="mt-3 max-w-3xl text-sm leading-7 text-white/60">
                Lengkapi profil penyelenggara di atas. Setelah aktif, buat
                workshop, pelatihan, atau bootcamp dan pantau pendaftarannya
                dari halaman ini.
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <OnboardingCard
                number="01"
                icon="layers"
                title="Terbitkan program"
                description="Isi kategori, deskripsi, jadwal, harga, kuota, serta pilih acara satu kali atau beberapa sesi."
              />
              <OnboardingCard
                number="02"
                icon="globe"
                title="Pilih cara mengikuti"
                description="Tentukan online, tatap muka, atau hybrid. Tambahkan platform online atau lokasi kegiatan."
              />
              <OnboardingCard
                number="03"
                icon="bar-chart"
                title="Pantau perkembangan"
                description="Lihat jumlah peserta, data pendaftaran, pembayaran, dan progres belajar yang kamu perbarui."
              />
            </div>

            <div>
              <h2 className="flex items-center gap-2 text-lg font-bold">
                <ProgramIcon name="sparkles" className="h-5 w-5 text-amber-200" />
                Contoh program yang bisa dibuat
              </h2>
              <div className="mt-4 grid gap-4 md:grid-cols-3">
                <IdeaCard
                  icon="briefcase"
                  category="Workshop"
                  title="CV dan simulasi wawancara"
                  detail="Satu acara singkat untuk persiapan masuk kerja."
                />
                <IdeaCard
                  icon="book-open"
                  category="Pelatihan"
                  title="Dasar desain UI/UX"
                  detail="Pelatihan bertahap dengan jadwal beberapa sesi."
                />
                <IdeaCard
                  icon="graduation-cap"
                  category="Bootcamp"
                  title="Siap berkarier di bidang digital"
                  detail="Program intensif dengan materi, praktik, dan progres peserta."
                />
              </div>
            </div>
          </section>
        )}

        {provider && (
          <>
            <section
              aria-label="Ringkasan penyelenggara"
              className="mb-7 grid gap-4 sm:grid-cols-3"
            >
              <SummaryCard
                icon="layers"
                label="Program tayang"
                value={programs.filter((program) => program.is_published).length}
              />
              <SummaryCard
                icon="users"
                label="Pendaftar aktif"
                value={programs.reduce(
                  (total, program) => total + program.active_enrollments,
                  0,
                )}
              />
              <SummaryCard
                icon="check-circle"
                label="Peserta selesai"
                value={programs.reduce(
                  (total, program) => total + program.completed_enrollments,
                  0,
                )}
              />
            </section>

            <div className="grid gap-7 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
              <form
                onSubmit={saveProgram}
                className="h-fit rounded-3xl border border-white/[0.08] bg-gradient-to-br from-[#141a24] to-[#101318] p-6 shadow-lg shadow-black/10"
              >
                <h2 className="flex items-center gap-2 text-xl font-bold">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-400/10 text-blue-200">
                    <ProgramIcon name={editingId ? "edit" : "plus"} className="h-5 w-5" />
                  </span>
                  {editingId ? "Edit program" : "Terbitkan program"}
                </h2>
                <p className="mt-2 text-sm leading-6 text-white/55">
                  Program akan langsung tampil di marketplace setelah jadwal disimpan.
                </p>

                <label className="mt-5 block text-sm font-medium">
                  <span className="inline-flex items-center gap-2">
                    <ProgramIcon name="ticket" className="h-4 w-4 text-blue-200" />
                    Nama program
                  </span>
                  <input
                    required
                    minLength={3}
                    maxLength={160}
                    value={programForm.title}
                    onChange={(event) =>
                      setProgramForm((current) => ({
                        ...current,
                        title: event.target.value,
                      }))
                    }
                    className="mt-2 w-full rounded-xl border border-white/15 bg-[#090b0f] px-4 py-3 outline-none focus:border-blue-400"
                    placeholder="Contoh: Workshop Persiapan Karier"
                  />
                </label>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <SelectField
                    icon="layers"
                    label="Kategori"
                    value={programForm.category}
                    onChange={(value) =>
                      setProgramForm((current) => ({
                        ...current,
                        category: value,
                      }))
                    }
                    options={CATEGORIES}
                  />
                  <SelectField
                    icon="ticket"
                    label="Format"
                    value={programForm.format}
                    onChange={(value) =>
                      changeFormat(value as ProgramForm["format"])
                    }
                    options={[
                      { value: "single_event", label: "Acara satu kali" },
                      { value: "multi_session", label: "Beberapa sesi" },
                    ]}
                  />
                </div>

                <label className="mt-4 block text-sm font-medium">
                  <span className="inline-flex items-center gap-2">
                    <ProgramIcon name="clipboard-list" className="h-4 w-4 text-blue-200" />
                    Ringkasan
                  </span>
                  <textarea
                    required
                    minLength={3}
                    maxLength={500}
                    rows={2}
                    value={programForm.summary}
                    onChange={(event) =>
                      setProgramForm((current) => ({
                        ...current,
                        summary: event.target.value,
                      }))
                    }
                    className="mt-2 w-full resize-y rounded-xl border border-white/15 bg-[#090b0f] px-4 py-3 outline-none focus:border-blue-400"
                  />
                </label>

                <label className="mt-4 block text-sm font-medium">
                  <span className="inline-flex items-center gap-2">
                    <ProgramIcon name="book-open" className="h-4 w-4 text-blue-200" />
                    Deskripsi dan hasil yang akan diperoleh
                  </span>
                  <textarea
                    required
                    minLength={3}
                    maxLength={12000}
                    rows={5}
                    value={programForm.description}
                    onChange={(event) =>
                      setProgramForm((current) => ({
                        ...current,
                        description: event.target.value,
                      }))
                    }
                    className="mt-2 w-full resize-y rounded-xl border border-white/15 bg-[#090b0f] px-4 py-3 outline-none focus:border-blue-400"
                  />
                </label>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <SelectField
                    icon="globe"
                    label="Cara mengikuti"
                    value={programForm.delivery_mode}
                    onChange={(value) =>
                      setProgramForm((current) => ({
                        ...current,
                        delivery_mode: value as ProgramForm["delivery_mode"],
                      }))
                    }
                    options={[
                      { value: "online", label: "Online" },
                      { value: "offline", label: "Tatap muka" },
                      { value: "hybrid", label: "Hybrid" },
                    ]}
                  />
                  <label className="block text-sm font-medium">
                    <span className="inline-flex items-center gap-2">
                      <ProgramIcon
                        name={programForm.delivery_mode === "online" ? "monitor" : "map-pin"}
                        className="h-4 w-4 text-blue-200"
                      />
                      {programForm.delivery_mode === "online"
                        ? "Platform online (opsional)"
                        : programForm.delivery_mode === "hybrid"
                          ? "Lokasi & platform (wajib)"
                          : "Lokasi (wajib)"}
                    </span>
                    <input
                      required={programForm.delivery_mode !== "online"}
                      maxLength={240}
                      value={programForm.location_name}
                      onChange={(event) =>
                        setProgramForm((current) => ({
                          ...current,
                          location_name: event.target.value,
                        }))
                      }
                      placeholder={
                        programForm.delivery_mode === "online"
                          ? "Contoh: Zoom atau Google Meet"
                          : programForm.delivery_mode === "hybrid"
                            ? "Alamat venue dan platform online"
                            : "Kota, alamat, atau nama venue"
                      }
                      className="mt-2 w-full rounded-xl border border-white/15 bg-[#090b0f] px-4 py-3 outline-none focus:border-blue-400 disabled:opacity-45"
                    />
                  </label>
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <NumberField
                    icon="wallet"
                    label="Harga (Rp, 0 untuk gratis)"
                    min={0}
                    step={1000}
                    value={programForm.price}
                    onChange={(value) =>
                      setProgramForm((current) => ({
                        ...current,
                        price: value,
                      }))
                    }
                  />
                  <NumberField
                    icon="users"
                    label="Kuota peserta"
                    min={1}
                    value={programForm.capacity}
                    onChange={(value) =>
                      setProgramForm((current) => ({
                        ...current,
                        capacity: value,
                      }))
                    }
                  />
                </div>

                <div className="mt-6">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className="flex items-center gap-2 font-semibold">
                        <ProgramIcon name="calendar" className="h-4 w-4 text-cyan-200" />
                        Jadwal sesi
                      </h3>
                      <p className="mt-1 text-xs text-white/50">
                        Masukkan tanggal dan waktu sesuai zona waktu lokal.
                      </p>
                    </div>
                    {programForm.format === "multi_session" && (
                      <button
                        type="button"
                        disabled={sessions.length >= 100}
                        onClick={() =>
                          setSessions((current) => [...current, emptySession()])
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <ProgramIcon name="plus" className="h-3.5 w-3.5" />
                        Tambah sesi
                      </button>
                    )}
                  </div>

                  <div className="mt-3 space-y-3">
                    {sessions.map((session, index) => (
                      <fieldset
                        key={index}
                        className="rounded-2xl border border-white/[0.08] bg-[#0b0e13] p-4 sm:p-5"
                      >
                        <legend className="text-sm font-semibold">
                          Sesi {index + 1}
                        </legend>
                        <div className="mb-4 flex items-center justify-between gap-3">
                          <p className="flex items-center gap-2 text-xs text-white/45">
                            <ProgramIcon name="circle-info" className="h-4 w-4" />
                            Atur tanggal dan jam secara terpisah.
                          </p>
                          {programForm.format === "multi_session" &&
                            sessions.length > 2 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setSessions((current) =>
                                    current.filter((_, itemIndex) => itemIndex !== index),
                                  )
                                }
                                className="inline-flex items-center gap-1.5 rounded-lg border border-red-300/15 px-3 py-2 text-xs font-medium text-red-200 transition hover:border-red-300/30 hover:bg-red-400/10"
                              >
                                <ProgramIcon name="trash" className="h-3.5 w-3.5" />
                                Hapus sesi
                              </button>
                            )}
                        </div>
                        <input
                          maxLength={160}
                          value={session.title}
                          onChange={(event) =>
                            setSessions((current) =>
                              current.map((item, itemIndex) =>
                                itemIndex === index
                                  ? { ...item, title: event.target.value }
                                  : item,
                              ),
                            )
                          }
                          placeholder="Topik sesi (opsional), misalnya: Perkenalan dan tujuan"
                          className="mb-4 w-full rounded-xl border border-white/10 bg-[#10141b] px-4 py-3 text-sm text-white outline-none transition placeholder:text-white/30 focus:border-blue-400 focus:ring-2 focus:ring-blue-400/10"
                        />
                        <div className="grid gap-3 md:grid-cols-2">
                          {([
                            { field: "starts_at", label: "Mulai" },
                            { field: "ends_at", label: "Selesai" },
                          ] as const).map(({ field, label }) => (
                            <div
                              key={field}
                              className="rounded-xl border border-white/[0.07] bg-[#10141b] p-3.5"
                            >
                              <div className="mb-3 flex items-center gap-2">
                                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-400/10 text-blue-200">
                                  <ProgramIcon
                                    name={label === "Mulai" ? "clock" : "check"}
                                    className="h-4 w-4"
                                  />
                                </span>
                                <p className="text-sm font-semibold text-white/85">
                                  {label}
                                </p>
                              </div>
                              <div className="grid grid-cols-2 gap-3">
                                <label
                                  htmlFor={`session-${field}-date-${index}`}
                                  className="text-xs font-medium text-white/55"
                                >
                                  <span className="inline-flex items-center gap-1.5">
                                    <ProgramIcon name="calendar" className="h-3.5 w-3.5" />
                                    Tanggal
                                  </span>
                                  <input
                                    id={`session-${field}-date-${index}`}
                                    type="date"
                                    required
                                    value={getDateTimePart(
                                      session[field],
                                      "date",
                                    )}
                                    onChange={(event) =>
                                      setSessions((current) =>
                                        current.map((item, itemIndex) =>
                                          itemIndex === index
                                            ? {
                                                ...item,
                                                [field]: updateDateTimePart(
                                                  item[field],
                                                  "date",
                                                  event.target.value,
                                                ),
                                              }
                                            : item,
                                        ),
                                      )
                                    }
                                    className="mt-2 h-11 w-full rounded-lg border border-white/10 bg-[#090b0f] px-2 text-sm text-white outline-none transition [color-scheme:dark] focus:border-blue-400 focus:ring-2 focus:ring-blue-400/10"
                                  />
                                </label>
                                <label
                                  htmlFor={`session-${field}-time-${index}`}
                                  className="text-xs font-medium text-white/55"
                                >
                                  <span className="inline-flex items-center gap-1.5">
                                    <ProgramIcon name="clock" className="h-3.5 w-3.5" />
                                    Jam
                                  </span>
                                  <input
                                    id={`session-${field}-time-${index}`}
                                    type="time"
                                    required
                                    value={getDateTimePart(
                                      session[field],
                                      "time",
                                    )}
                                    onChange={(event) =>
                                      setSessions((current) =>
                                        current.map((item, itemIndex) =>
                                          itemIndex === index
                                            ? {
                                                ...item,
                                                [field]: updateDateTimePart(
                                                  item[field],
                                                  "time",
                                                  event.target.value,
                                                ),
                                              }
                                            : item,
                                        ),
                                      )
                                    }
                                    className="mt-2 h-11 w-full rounded-lg border border-white/10 bg-[#090b0f] px-2 text-sm text-white outline-none transition [color-scheme:dark] focus:border-blue-400 focus:ring-2 focus:ring-blue-400/10"
                                  />
                                </label>
                              </div>
                            </div>
                          ))}
                        </div>
                      </fieldset>
                    ))}
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap gap-3">
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-500 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-400 disabled:opacity-50"
                  >
                    <ProgramIcon name={editingId ? "check" : "rocket"} className="h-4 w-4" />
                    {saving
                      ? "Menyimpan..."
                      : editingId
                        ? "Simpan & terbitkan"
                        : "Terbitkan program"}
                  </button>
                  {editingId && (
                    <button
                      type="button"
                      onClick={resetProgramForm}
                      className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-5 py-3 text-sm font-semibold hover:bg-white/5"
                    >
                      <ProgramIcon name="x" className="h-4 w-4" />
                      Batal
                    </button>
                  )}
                </div>
              </form>

              <section>
                <div className="mb-4">
                  <h2 className="flex items-center gap-2 text-xl font-bold">
                    <ProgramIcon name="layers" className="h-5 w-5 text-blue-200" />
                    Program kamu
                  </h2>
                  <p className="mt-1 text-sm text-white/55">
                    {programs.length} program tersimpan
                  </p>
                </div>

                {programs.length === 0 ? (
                  <div className="rounded-3xl border border-dashed border-white/15 bg-gradient-to-br from-[#121823] to-[#101318] p-8 text-center">
                    <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-300/[0.08] text-blue-200">
                      <ProgramIcon name="rocket" className="h-6 w-6" />
                    </span>
                    <h3 className="mt-4 font-semibold">Belum ada program</h3>
                    <p className="mt-2 text-sm leading-6 text-white/55">
                      Program yang diterbitkan akan langsung muncul di marketplace.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {programs.map((program) => (
                      <article
                        key={program.id}
                        className="rounded-2xl border border-white/[0.08] bg-gradient-to-br from-[#141a24] to-[#101318] p-5 shadow-lg shadow-black/10 transition hover:border-blue-300/20"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-semibold">{program.title}</h3>
                              <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${
                                program.is_published
                                  ? "border-emerald-300/20 bg-emerald-300/[0.05] text-emerald-200"
                                  : "border-white/10 bg-white/[0.03] text-white/50"
                              }`}>
                                <ProgramIcon
                                  name={program.is_published ? "eye" : "eye-off"}
                                  className="h-3.5 w-3.5"
                                />
                                {program.is_published ? "Tayang" : "Disembunyikan"}
                              </span>
                            </div>
                            <div className="mt-2 flex flex-wrap gap-2">
                              <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.04] px-2.5 py-1.5 text-xs text-white/55">
                                <ProgramIcon name="layers" className="h-3.5 w-3.5 text-blue-200" />
                                {categoryName(program.category)}
                              </span>
                              <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.04] px-2.5 py-1.5 text-xs text-white/55">
                                <ProgramIcon name="calendar" className="h-3.5 w-3.5 text-cyan-200" />
                                {program.sessions.length} sesi
                              </span>
                              <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.04] px-2.5 py-1.5 text-xs font-semibold text-emerald-200">
                                <ProgramIcon name="wallet" className="h-3.5 w-3.5" />
                                {formatPrice(program.price)}
                              </span>
                            </div>
                            {program.sessions[0] && (
                              <p className="mt-3 flex items-center gap-2 text-xs text-white/45">
                                <ProgramIcon name="clock" className="h-3.5 w-3.5" />
                                Jadwal pertama: {formatDate(program.sessions[0].starts_at)}
                              </p>
                            )}
                            <p className="mt-2 flex items-center gap-2 text-xs text-white/45">
                              <ProgramIcon name="users" className="h-3.5 w-3.5" />
                              {program.active_enrollments} peserta aktif / {program.capacity} kuota · {program.completed_enrollments} selesai
                            </p>
                          </div>
                          <Link
                            href={`/program/${program.id}`}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-blue-200 transition hover:bg-blue-300/[0.06]"
                          >
                            Lihat
                            <ProgramIcon name="arrow-right" className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                        <p className="mt-3 text-sm leading-6 text-white/60">
                          {program.summary}
                        </p>
                        {program.enrollments.length > 0 && (
                          <details className="mt-4 border-t border-white/[0.08] pt-4">
                            <summary className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-blue-200">
                              <ProgramIcon name="users" className="h-4 w-4" />
                              Lihat pendaftar ({program.enrollments.length})
                            </summary>
                            <div className="mt-4 space-y-3">
                              {program.enrollments.map((enrollment) => (
                                <EnrollmentProgressRow
                                  key={enrollment.id}
                                  enrollment={enrollment}
                                  onSave={saveEnrollmentProgress}
                                />
                              ))}
                            </div>
                          </details>
                        )}
                        <div className="mt-4 flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={program.active_enrollments > 0}
                            onClick={() => editProgram(program)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-40"
                            title={
                              program.active_enrollments > 0
                                ? "Program dengan peserta aktif tidak dapat diubah."
                                : undefined
                            }
                          >
                            <ProgramIcon name="edit" className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void togglePublication(program)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold hover:bg-white/5"
                          >
                            <ProgramIcon
                              name={program.is_published ? "eye-off" : "eye"}
                              className="h-3.5 w-3.5"
                            />
                            {program.is_published ? "Sembunyikan" : "Terbitkan"}
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </>
        )}
      </div>
    </main>
  );
}

function OnboardingCard({
  number,
  icon,
  title,
  description,
}: {
  number: string;
  icon: ProgramIconName;
  title: string;
  description: string;
}) {
  return (
    <article className="rounded-2xl border border-white/[0.08] bg-gradient-to-br from-[#141a24] to-[#101318] p-5 transition hover:border-blue-300/20">
      <div className="flex items-center justify-between">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-400/10 text-blue-200">
          <ProgramIcon name={icon} className="h-5 w-5" />
        </span>
        <span className="text-xs font-bold tracking-[0.18em] text-white/30">
          LANGKAH {number}
        </span>
      </div>
      <h3 className="mt-5 font-semibold">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-white/55">{description}</p>
    </article>
  );
}

function IdeaCard({
  icon,
  category,
  title,
  detail,
}: {
  icon: ProgramIconName;
  category: string;
  title: string;
  detail: string;
}) {
  return (
    <article className="rounded-2xl border border-white/[0.08] bg-[#10151e] p-5 transition hover:border-emerald-300/20">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-300/[0.08] text-emerald-200">
        <ProgramIcon name={icon} className="h-5 w-5" />
      </span>
      <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-emerald-300">
        {category}
      </p>
      <h3 className="mt-2 font-semibold">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-white/55">{detail}</p>
    </article>
  );
}

function enrollmentStatusLabel(status: string) {
  if (status === "pending_payment") return "Menunggu pembayaran";
  if (status === "enrolled") return "Terdaftar";
  if (status === "completed") return "Selesai";
  return "Dibatalkan";
}

function EnrollmentProgressRow({
  enrollment,
  onSave,
}: {
  enrollment: Enrollment;
  onSave: (
    enrollmentId: string,
    progressPercent: number,
    progressNote: string,
  ) => Promise<void>;
}) {
  const [progressPercent, setProgressPercent] = useState(
    String(enrollment.progress_percent),
  );
  const [progressNote, setProgressNote] = useState(
    enrollment.progress_note ?? "",
  );
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");

    const progress = Number(progressPercent);
    if (!Number.isInteger(progress) || progress < 0 || progress > 100) {
      setErrorMessage("Progres harus berupa angka 0 sampai 100.");
      return;
    }

    setSaving(true);
    try {
      await onSave(enrollment.id, progress, progressNote.trim());
    } catch (error) {
      setErrorMessage(
        getWorkspaceErrorMessage(error, "Progres peserta gagal diperbarui."),
      );
    } finally {
      setSaving(false);
    }
  }

  const canUpdateProgress = enrollment.status === "enrolled";

  return (
    <article className="rounded-2xl border border-white/[0.08] bg-[#090c12] p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 font-semibold">
            <ProgramIcon name="user" className="h-4 w-4 text-blue-200" />
            {enrollment.participant_name || "Peserta (pendaftaran lama)"}
          </p>
          {enrollment.contact_phone && (
            <p className="mt-1 flex items-center gap-2 text-xs text-white/55">
              <ProgramIcon name="phone" className="h-3.5 w-3.5" />
              {enrollment.contact_phone}
            </p>
          )}
        </div>
        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${
          enrollment.status === "enrolled"
            ? "border-blue-300/20 bg-blue-300/[0.05] text-blue-100"
            : enrollment.status === "completed"
              ? "border-emerald-300/20 bg-emerald-300/[0.05] text-emerald-100"
              : enrollment.status === "pending_payment"
                ? "border-amber-300/20 bg-amber-300/[0.05] text-amber-100"
                : "border-white/10 text-white/55"
        }`}>
          <ProgramIcon
            name={
              enrollment.status === "completed"
                ? "check-circle"
                : enrollment.status === "pending_payment"
                  ? "clock"
                  : enrollment.status === "cancelled"
                    ? "x"
                    : "check"
            }
            className="h-3.5 w-3.5"
          />
          {enrollmentStatusLabel(enrollment.status)}
        </span>
      </div>

      {enrollment.registration_note && (
        <p className="mt-3 flex items-start gap-2 rounded-xl bg-white/[0.03] p-3 text-sm leading-6 text-white/60">
          <ProgramIcon name="message-square" className="mt-1 h-4 w-4 shrink-0" />
          {enrollment.registration_note}
        </p>
      )}

      {enrollment.status === "pending_payment" ? (
        <p className="mt-3 flex items-start gap-2 text-xs text-amber-200/75">
          <ProgramIcon name="circle-info" className="h-4 w-4 shrink-0" />
          Progres dapat diperbarui setelah pembayaran dan pendaftaran aktif.
        </p>
      ) : enrollment.status !== "cancelled" ? (
        <form onSubmit={handleSave} className="mt-4 border-t border-white/10 pt-4">
          <div className="flex items-center justify-between gap-3 text-sm">
            <label className="inline-flex items-center gap-2 font-medium" htmlFor={`progress-${enrollment.id}`}>
              <ProgramIcon name="bar-chart" className="h-4 w-4 text-blue-200" />
              Progres peserta
            </label>
            <span className="text-blue-200">{enrollment.progress_percent}%</span>
          </div>
          <input
            id={`progress-${enrollment.id}`}
            type="range"
            min={0}
            max={100}
            step={5}
            value={progressPercent}
            disabled={!canUpdateProgress || saving}
            onChange={(event) => setProgressPercent(event.target.value)}
            className="mt-3 w-full accent-blue-500 disabled:opacity-50"
          />
          <label className="mt-3 block text-xs font-medium text-white/65">
            <span className="inline-flex items-center gap-2">
              <ProgramIcon name="message-square" className="h-3.5 w-3.5 text-blue-200" />
              Catatan perkembangan untuk peserta
            </span>
            <textarea
              maxLength={1000}
              rows={2}
              value={progressNote}
              disabled={!canUpdateProgress || saving}
              onChange={(event) => setProgressNote(event.target.value)}
              placeholder="Contoh: sudah menyelesaikan materi dasar"
              className="mt-2 w-full resize-y rounded-lg border border-white/10 bg-[#101318] px-3 py-2 text-sm text-white outline-none focus:border-blue-400 disabled:opacity-50"
            />
          </label>
          {enrollment.progress_updated_at && (
            <p className="mt-2 flex items-center gap-2 text-xs text-white/40">
              <ProgramIcon name="clock" className="h-3.5 w-3.5" />
              Pembaruan terakhir: {formatDate(enrollment.progress_updated_at)}
            </p>
          )}
          {errorMessage && (
            <p role="alert" className="mt-2 flex items-center gap-2 text-xs text-red-200">
              <ProgramIcon name="circle-info" className="h-3.5 w-3.5" />
              {errorMessage}
            </p>
          )}
          {canUpdateProgress && (
            <button
              type="submit"
              disabled={saving}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-blue-500 px-3 py-2 text-xs font-semibold text-white transition hover:bg-blue-400 disabled:opacity-50"
            >
              <ProgramIcon name="check" className="h-3.5 w-3.5" />
              {saving ? "Menyimpan..." : "Simpan progres"}
            </button>
          )}
        </form>
      ) : null}
    </article>
  );
}

function SelectField({
  icon,
  label,
  value,
  onChange,
  options,
}: {
  icon: ProgramIconName;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <label className="block text-sm font-medium">
      <span className="inline-flex items-center gap-2">
        <ProgramIcon name={icon} className="h-4 w-4 text-blue-200" />
        {label}
      </span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-2 w-full rounded-xl border border-white/15 bg-[#090b0f] px-3 py-3 text-white outline-none focus:border-blue-400"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function SummaryCard({
  icon,
  label,
  value,
}: {
  icon: ProgramIconName;
  label: string;
  value: number;
}) {
  return (
    <article className="flex items-center gap-4 rounded-2xl border border-white/[0.08] bg-gradient-to-br from-[#141a24] to-[#101318] p-5">
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-400/10 text-blue-200">
        <ProgramIcon name={icon} className="h-6 w-6" />
      </span>
      <div>
        <p className="text-sm text-white/55">{label}</p>
        <p className="mt-1 text-3xl font-black text-white">{value}</p>
      </div>
    </article>
  );
}

function NumberField({
  icon,
  label,
  min,
  step,
  value,
  onChange,
}: {
  icon: ProgramIconName;
  label: string;
  min: number;
  step?: number;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block text-sm font-medium">
      <span className="inline-flex items-center gap-2">
        <ProgramIcon name={icon} className="h-4 w-4 text-blue-200" />
        {label}
      </span>
      <input
        type="number"
        required
        min={min}
        step={step ?? 1}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-2 w-full rounded-xl border border-white/15 bg-[#090b0f] px-3 py-3 text-white outline-none focus:border-blue-400"
      />
    </label>
  );
}
