"use client";

import TutorReviews from "../../component/booking/TutorReviews";
import TutorAvatar from "../../component/tutor/TutorAvatar";
import {
  DEMO_TUTORS,
  type DemoTutor,
} from "../../cari-tutor/demo-tutors";
import { ProgramIcon } from "../../program/_components/ProgramIcon";

import {
  Suspense,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  useParams,
  useRouter,
} from "next/navigation";

import { createClient } from "@/lib/supabase/client";

type Tutor = {
  id: string;
  user_id: string;
  headline: string | null;
  teaching_bio: string | null;
  verification_status: string;
  years_experience: number | null;
  total_completed_sessions: number | null;
  average_rating: number | null;
  total_reviews: number | null;
  response_rate: number | null;
  is_accepting_students: boolean;
  subjects: string[] | null;
  teaching_mode: string | null;
  hourly_rate: number | null;
  rating: number | null;
  total_sessions: number | null;
};

type Profile = {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  university: string | null;
  study_program: string | null;
  semester: number | null;
  bio: string | null;
  location_name: string | null;
};

type Service = {
  id: string;
  tutor_id: string;
  title: string;
  description: string | null;
  service_type: string;
  method: "online" | "offline" | "hybrid";
  duration_minutes: number;
  price: number;
  max_participants: number;
  is_active: boolean;
};

const serviceTypeLabels: Record<
  string,
  string
> = {
  one_time: "One-Time",
  learning_bundle: "Bundle",
  custom_learning: "Custom",
  group_learning: "Group",
  intensive_learning: "Intensive",
  skill_learning: "Skill",
};

const methodLabels: Record<
  string,
  string
> = {
  online: "Online",
  offline: "Luring",
  hybrid: "Online / Luring",
};

function formatRupiah(
  value: number | null | undefined,
) {
  if (
    value === null ||
    value === undefined
  ) {
    return "-";
  }

  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value));
}

function formatRating(
  value: number | null | undefined,
) {
  if (!value || value <= 0) {
    return "Belum ada rating";
  }

  return Number(value).toFixed(1);
}

function getDemoServices(demoTutor: DemoTutor): Service[] {
  const subject = demoTutor.subjects[0] ?? "Pembelajaran";
  const careerKeywords = [
    "karier",
    "career",
    "cv",
    "wawancara",
    "workshop",
    "webinar",
    "bootcamp",
    "pelatihan",
    "linkedin",
    "personal branding",
    "sertifikasi",
    "networking",
    "digital marketing",
    "public speaking",
    "manajemen proyek",
    "kepemimpinan",
    "leadership",
  ];
  const isCareerProgram = demoTutor.subjects.some((item) =>
    careerKeywords.some((keyword) =>
      item.toLowerCase().includes(keyword),
    ),
  );
  const method: Service["method"] =
    demoTutor.teaching_mode === "offline"
      ? "offline"
      : demoTutor.teaching_mode === "both"
        ? "hybrid"
        : "online";

  return [
    {
      id: `${demoTutor.id}-private-session`,
      tutor_id: demoTutor.id,
      title: `Sesi konsultasi ${subject}`,
      description:
        "Paket contoh untuk melihat format belajar tutor. Pemesanan belum aktif untuk profil demo.",
      service_type: "one_time",
      method,
      duration_minutes: 60,
      price: demoTutor.hourly_rate,
      max_participants: 1,
      is_active: true,
    },
    {
      id: `${demoTutor.id}-group-program`,
      tutor_id: demoTutor.id,
      title: isCareerProgram
        ? `Workshop & bootcamp ${subject}`
        : `Kelas intensif ${subject}`,
      description:
        "Contoh program kelompok dengan latihan praktik dan materi terarah.",
      service_type: isCareerProgram
        ? "group_learning"
        : "intensive_learning",
      method,
      duration_minutes: 120,
      price: Math.round(demoTutor.hourly_rate * 1.5),
      max_participants: 8,
      is_active: true,
    },
  ];
}

function TutorDetailContent() {
  const router = useRouter();
  const params = useParams();

  const supabase = useMemo(
    () => createClient(),
    [],
  );

  const tutorId =
    typeof params.id === "string"
      ? params.id
      : Array.isArray(params.id)
        ? params.id[0]
        : "";

  const [tutor, setTutor] =
    useState<Tutor | null>(null);

  const [profile, setProfile] =
    useState<Profile | null>(null);

  const [services, setServices] =
    useState<Service[]>([]);

  const [isDemo, setIsDemo] = useState(false);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  useEffect(() => {
    async function loadTutor() {
      if (!tutorId) {
        setError(
          "ID tutor tidak ditemukan.",
        );

        setLoading(false);

        return;
      }

      try {
        setLoading(true);
        setError("");
        setIsDemo(false);

        const demoTutor = DEMO_TUTORS.find(
          (item) => item.id === tutorId,
        );

        if (demoTutor) {
          setTutor({
            id: demoTutor.id,
            user_id: demoTutor.user_id,
            headline: demoTutor.headline,
            teaching_bio: demoTutor.teaching_bio,
            verification_status: demoTutor.verification_status,
            years_experience: demoTutor.years_experience,
            total_completed_sessions: demoTutor.total_sessions,
            average_rating: demoTutor.average_rating,
            total_reviews: demoTutor.total_reviews,
            response_rate: null,
            is_accepting_students: demoTutor.is_accepting_students,
            subjects: demoTutor.subjects,
            teaching_mode: demoTutor.teaching_mode,
            hourly_rate: demoTutor.hourly_rate,
            rating: demoTutor.rating,
            total_sessions: demoTutor.total_sessions,
          });
          setProfile({
            id: demoTutor.profile.id,
            full_name: demoTutor.profile.full_name,
            avatar_url: demoTutor.profile.avatar_url,
            university: demoTutor.profile.university,
            study_program: demoTutor.profile.study_program,
            semester: demoTutor.profile.semester,
            bio: demoTutor.teaching_bio,
            location_name: demoTutor.profile.location_name,
          });
          setServices(getDemoServices(demoTutor));
          setIsDemo(true);
          return;
        }

        /*
         * =====================================================
         * 1. TUTOR PROFILE
         * =====================================================
         */

        const {
          data: tutorRows,
          error: tutorError,
        } = await supabase
          .from("tutor_profiles")
          .select(`
            id,
            user_id,
            headline,
            teaching_bio,
            verification_status,
            years_experience,
            total_completed_sessions,
            average_rating,
            total_reviews,
            response_rate,
            is_accepting_students,
            subjects,
            teaching_mode,
            hourly_rate,
            rating,
            total_sessions
          `)
          .eq("id", tutorId)
          .eq(
            "verification_status",
            "approved",
          )
          .limit(1);

        if (tutorError) {
          throw tutorError;
        }

        const tutorData =
          tutorRows?.[0];

        if (!tutorData) {
          throw new Error(
            "Tutor tidak ditemukan atau belum terverifikasi.",
          );
        }

        setTutor(tutorData);

        /*
         * =====================================================
         * 2. PROFILE
         * =====================================================
         */

        const {
          data: profileRows,
          error: profileError,
        } = await supabase
          .from("profiles")
          .select(`
            id,
            full_name,
            avatar_url,
            university,
            study_program,
            semester,
            bio,
            location_name
          `)
          .eq(
            "id",
            tutorData.user_id,
          )
          .limit(1);

        if (profileError) {
          throw profileError;
        }

        setProfile(
          profileRows?.[0] ?? null,
        );

        /*
         * =====================================================
         * 3. TUTOR SERVICES
         * =====================================================
         */

        const {
          data: serviceRows,
          error: serviceError,
        } = await supabase
          .from("tutor_services")
          .select(`
            id,
            tutor_id,
            title,
            description,
            service_type,
            method,
            duration_minutes,
            price,
            max_participants,
            is_active
          `)
          .eq(
            "tutor_id",
            tutorData.id,
          )
          .eq(
            "is_active",
            true,
          )
          .order("created_at", {
            ascending: true,
          });

        if (serviceError) {
          throw serviceError;
        }

        setServices(
          serviceRows ?? [],
        );
      } catch (err) {
        console.error(
          "TUTOR DETAIL ERROR:",
          err,
        );

        setError(
          err instanceof Error
            ? err.message
            : "Gagal memuat profil tutor.",
        );
      } finally {
        setLoading(false);
      }
    }

    loadTutor();
  }, [
    router,
    supabase,
    tutorId,
  ]);

  if (loading) {
    return (
      <main className="min-h-screen bg-[#080b11] px-5 py-10 text-white sm:px-8">
        <div className="mx-auto max-w-6xl animate-pulse">
          <div className="h-4 w-32 rounded bg-blue-300/20" />

          <div className="mt-8 h-48 rounded-3xl border border-white/[0.08] bg-white/[0.03]" />

          <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
            <div className="h-[600px] rounded-3xl border border-white/[0.08] bg-white/[0.02]" />

            <div className="h-[420px] rounded-3xl border border-white/[0.08] bg-white/[0.02]" />
          </div>
        </div>
      </main>
    );
  }

  if (error || !tutor) {
    return (
      <main className="min-h-screen bg-[#080b11] px-5 py-10 text-white sm:px-8">
        <div className="mx-auto max-w-3xl">
          <button
            type="button"
            onClick={() =>
              router.push(
                "/cari-tutor",
              )
            }
            className="inline-flex items-center gap-2 text-sm text-white/55 transition hover:text-white"
          >
            <ProgramIcon name="arrow-left" className="h-4 w-4" />
            Kembali ke pencarian pembelajaran
          </button>

          <section className="mt-10 rounded-[2rem] border border-white/[0.08] bg-gradient-to-br from-[#141a24] to-[#101318] p-8 shadow-2xl shadow-black/20 sm:p-12">
            <div className="mx-auto max-w-xl text-center">
              <p className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-blue-200/15 bg-blue-300/[0.07] text-blue-200">
                <ProgramIcon name="circle-info" className="h-6 w-6" />
              </p>

              <h1 className="mt-5 text-3xl font-black tracking-tight text-white sm:text-4xl">
                Tutor tidak ditemukan.
              </h1>

              <p className="mt-4 text-sm leading-6 text-white/65">
                {error ||
                  "Tutor yang kamu cari tidak tersedia atau belum terverifikasi."}
              </p>

              <button
                type="button"
                onClick={() =>
                  router.push(
                    "/cari-tutor",
                  )
                }
                className="mt-7 rounded-xl bg-blue-500 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-blue-950/30 transition hover:bg-blue-400"
              >
                Cari penyedia lain
              </button>
            </div>
          </section>
        </div>
      </main>
    );
  }

  const name =
    profile?.full_name ??
    "Tutor Naik Kelas";

  const rating =
    tutor.average_rating &&
    tutor.average_rating > 0
      ? tutor.average_rating
      : tutor.rating &&
          tutor.rating > 0
        ? tutor.rating
        : 0;

  const reviews =
    tutor.total_reviews ?? 0;

  const sessions =
    tutor.total_completed_sessions ??
    tutor.total_sessions ??
    0;

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#080b11] text-white">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_78%_8%,rgba(59,130,246,0.10),transparent_30%),radial-gradient(circle_at_10%_70%,rgba(34,211,238,0.05),transparent_28%)]" />
      <div className="relative">
      <header className="border-b border-white/[0.07] bg-[#080b11]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-5 sm:px-8 lg:px-12">
          <button
            type="button"
            onClick={() =>
              router.push(
                "/cari-tutor",
              )
            }
            className="inline-flex items-center gap-2 rounded-full border border-white/[0.09] bg-white/[0.03] px-4 py-2 text-sm font-medium text-white/65 transition hover:border-blue-300/25 hover:text-white"
          >
            <ProgramIcon name="arrow-left" className="h-4 w-4" />
            <span className="hidden sm:inline">Kembali ke pencarian</span>
            <span className="sm:hidden">Kembali</span>
          </button>

          <span className="text-sm font-black tracking-tight text-white sm:text-base">
            Naik<span className="text-blue-300">Kelas</span>
          </span>

          <span className="inline-flex items-center gap-2 text-xs font-semibold text-white/45">
            <ProgramIcon name="user" className="h-4 w-4" />
            Profil tutor
          </span>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 py-7 sm:px-8 sm:py-10 lg:px-12">
        <section className="relative overflow-hidden rounded-[2rem] border border-blue-200/[0.12] bg-gradient-to-br from-[#17233a] via-[#111825] to-[#101318] p-6 shadow-2xl shadow-blue-950/20 sm:p-9 lg:p-10">
          <div className="pointer-events-none absolute -right-14 -top-24 h-72 w-72 rounded-full border border-blue-200/[0.08]" />
          <div className="pointer-events-none absolute -right-3 -top-14 h-56 w-56 rounded-full border border-blue-200/[0.07]" />

          <div className="relative flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 flex-col gap-5 sm:flex-row sm:items-center sm:gap-6">
              <div className="flex shrink-0 flex-col items-center gap-2">
                <TutorAvatar
                  imageUrl={profile?.avatar_url ?? null}
                  name={name}
                  className="h-24 w-24 rounded-[1.75rem] border-2 border-blue-200/50 bg-gradient-to-br from-blue-400/70 to-cyan-300/50 shadow-xl shadow-blue-950/40 sm:h-28 sm:w-28"
                  imageTitle={
                    isDemo
                      ? "Foto profil contoh dari Unsplash"
                      : undefined
                  }
                />
                {isDemo && (
                  <span className="rounded-full border border-white/10 bg-black/20 px-2.5 py-1 text-[9px] font-medium text-white/55">
                    Foto contoh
                  </span>
                )}
              </div>

              <div className="min-w-0">
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold ${
                      isDemo
                        ? "border-white/10 bg-white/[0.05] text-white/60"
                        : "border-emerald-300/20 bg-emerald-300/[0.08] text-emerald-200"
                    }`}
                  >
                    {isDemo ? (
                      <ProgramIcon name="circle-info" className="h-3.5 w-3.5" />
                    ) : (
                      <ProgramIcon name="check-circle" className="h-3.5 w-3.5" />
                    )}
                    {isDemo ? "Profil demo" : "Terverifikasi"}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
                    {name}
                  </h1>
                </div>

                <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-white/60">
                  {profile?.study_program ||
                    "Peserta belajar"}

                  {profile?.university
                    ? ` · ${profile.university}`
                    : ""}
                </p>

                {tutor.headline && (
                  <p className="mt-4 max-w-2xl text-sm leading-7 text-white/75 sm:text-base">
                    {tutor.headline}
                  </p>
                )}

                <div className="mt-5 flex flex-wrap gap-2 text-xs text-white/70">
                  {profile?.location_name && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.09] bg-white/[0.04] px-3 py-1.5">
                      <ProgramIcon name="map-pin" className="h-3.5 w-3.5 text-blue-200" />
                      {profile.location_name}
                    </span>
                  )}

                  {profile?.semester && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.09] bg-white/[0.04] px-3 py-1.5">
                      <ProgramIcon name="book-open" className="h-3.5 w-3.5 text-blue-200" />
                      Semester{" "}
                      {profile.semester}
                    </span>
                  )}

                  {tutor.years_experience !==
                    null &&
                    tutor.years_experience !==
                      undefined && (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.09] bg-white/[0.04] px-3 py-1.5">
                        <ProgramIcon name="briefcase" className="h-3.5 w-3.5 text-blue-200" />
                        {
                          tutor.years_experience
                        }{" "}
                        tahun pengalaman
                      </span>
                    )}
                </div>
              </div>
            </div>

            {/* RATING */}

            <div className="grid shrink-0 grid-cols-3 gap-px overflow-hidden rounded-2xl border border-white/[0.09] bg-white/[0.08] lg:min-w-[330px]">
              <div className="bg-[#101721]/90 px-4 py-4 sm:px-5">
              <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-white/45">
                <ProgramIcon name="sparkles" className="h-3.5 w-3.5 text-amber-200" />
                Rating tutor
              </p>
              <div className="mt-2 flex items-end gap-1">
                <span className="text-2xl font-black">
                  {rating > 0
                    ? Number(
                        rating,
                      ).toFixed(1)
                    : "—"}
                </span>
                {rating > 0 && (
                  <span className="pb-1 text-[10px] text-white/40">/ 5</span>
                )}
              </div>
              <p className="mt-1 text-[10px] text-white/45">{reviews} ulasan</p>
              </div>
              <div className="bg-[#101721]/90 px-4 py-4 sm:px-5">
                <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-white/45">
                  <ProgramIcon name="users" className="h-3.5 w-3.5 text-blue-200" />
                  Sesi selesai
                </p>
                <p className="mt-2 text-2xl font-black">{sessions}</p>
                <p className="mt-1 text-[10px] text-white/45">sesi belajar</p>
              </div>
              <div className="bg-[#101721]/90 px-4 py-4 sm:px-5">
                <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-white/45">
                  <ProgramIcon name="clock" className="h-3.5 w-3.5 text-cyan-200" />
                  Pengalaman
                </p>
                <p className="mt-2 text-2xl font-black">
                  {tutor.years_experience ?? "—"}
                </p>
                <p className="mt-1 text-[10px] text-white/45">tahun</p>
              </div>
            </div>
          </div>
        </section>

        {/* MAIN */}

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-6">
            {/* ABOUT */}

            <section className="rounded-[1.75rem] border border-white/[0.08] bg-gradient-to-br from-[#141a24] to-[#101318] p-6 shadow-xl shadow-black/10 sm:p-7">
              <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-blue-200/75">
                <ProgramIcon name="user" className="h-4 w-4" />
                Tentang tutor
              </p>

              <h2 className="mt-3 text-xl font-bold tracking-tight text-white">
                Cara belajar yang ditawarkan
              </h2>

              <p className="mt-4 whitespace-pre-line rounded-2xl border border-white/[0.06] bg-black/15 px-5 py-4 text-sm leading-7 text-white/65">
                {tutor.teaching_bio ||
                  profile?.bio ||
                  "Tutor belum menambahkan deskripsi mengenai gaya mengajarnya."}
              </p>
            </section>

            {/* SUBJECTS */}

            <section className="rounded-[1.75rem] border border-white/[0.08] bg-gradient-to-br from-[#141a24] to-[#101318] p-6 shadow-xl shadow-black/10 sm:p-7">
              <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-blue-200/75">
                <ProgramIcon name="book-open" className="h-4 w-4" />
                Keahlian
              </p>

              <h2 className="mt-3 text-xl font-bold tracking-tight text-white">
                Materi yang bisa dibantu
              </h2>

              {tutor.subjects &&
              tutor.subjects.length >
                0 ? (
                <div className="mt-5 flex flex-wrap gap-2">
                  {tutor.subjects.map(
                    (subject) => (
                      <span
                        key={subject}
                        className="rounded-full border border-blue-200/15 bg-blue-300/[0.07] px-3.5 py-2 text-xs font-semibold text-blue-100"
                      >
                        {subject}
                      </span>
                    ),
                  )}
                </div>
              ) : (
                <p className="mt-4 text-sm text-white/55">
                  Belum ada daftar mata
                  pelajaran.
                </p>
              )}
            </section>

            {/* SERVICES */}

            <section className="rounded-[1.75rem] border border-white/[0.08] bg-gradient-to-br from-[#141a24] to-[#101318] p-6 shadow-xl shadow-black/10 sm:p-7">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                <div>
                  <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-blue-200/75">
                    <ProgramIcon name="layers" className="h-4 w-4" />
                    Layanan
                  </p>

                  <h2 className="mt-3 text-xl font-bold tracking-tight text-white">
                    Pilih paket belajar
                  </h2>

                  <p className="mt-2 text-sm leading-6 text-white/60">
                    Setiap paket punya
                    durasi dan metode yang
                    berbeda.
                  </p>
                </div>

                {services.length >
                  0 && (
                  <span className="rounded-full border border-blue-200/15 bg-blue-300/[0.07] px-3 py-1.5 text-xs font-semibold text-blue-100">
                    {services.length}{" "}
                    paket tersedia
                  </span>
                )}
              </div>

              {services.length ===
              0 ? (
                <div className="mt-6 rounded-2xl border border-dashed border-white/10 bg-black/10 p-7 text-center">
                  <ProgramIcon name="layers" className="mx-auto h-6 w-6 text-blue-200/60" />
                  <p className="mt-3 text-sm font-semibold text-white">
                    Belum ada paket aktif
                  </p>

                  <p className="mt-2 text-xs leading-5 text-white/55">
                    Tutor belum membuka
                    layanan yang dapat
                    dipesan.
                  </p>
                </div>
              ) : (
                <div className="mt-6 space-y-3">
                  {services.map(
                    (service) => (
                      <div
                        key={service.id}
                        className="group rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5 transition hover:border-blue-200/20 hover:bg-white/[0.04]"
                      >
                        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-semibold text-white">
                                {
                                  service.title
                                }
                              </h3>

                              <span className="rounded-full border border-blue-200/15 bg-blue-300/[0.07] px-2.5 py-1 text-[10px] font-semibold text-blue-100">
                                {
                                  serviceTypeLabels[
                                    service
                                      .service_type
                                  ] ??
                                  service.service_type
                                }
                              </span>
                            </div>

                            {service.description && (
                              <p className="mt-2 max-w-2xl text-sm leading-6 text-white/60">
                                {
                                  service.description
                                }
                              </p>
                            )}

                            <div className="mt-4 flex flex-wrap gap-2 text-xs text-white/65">
                              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1">
                                <ProgramIcon name="clock" className="h-3.5 w-3.5 text-blue-200/70" />
                                {
                                  service.duration_minutes
                                }{" "}
                                menit
                              </span>

                              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1">
                                <ProgramIcon name={service.method === "online" ? "monitor" : "map-pin"} className="h-3.5 w-3.5 text-blue-200/70" />
                                {methodLabels[
                                  service.method
                                ] ??
                                  service.method}
                              </span>

                              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1">
                                <ProgramIcon name="users" className="h-3.5 w-3.5 text-blue-200/70" />
                                Maks.{" "}
                                {
                                  service.max_participants
                                }{" "}
                                peserta
                              </span>
                            </div>
                          </div>

                          <div className="shrink-0 sm:text-right">
                            <p className="text-lg font-black text-blue-200">
                              {formatRupiah(
                                service.price,
                              )}
                            </p>

                            {isDemo ? (
                              <button
                                type="button"
                                disabled
                                className="mt-3 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-xs font-semibold text-white/45"
                                title="Paket ini hanya untuk pratinjau."
                              >
                                Paket contoh
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  router.push(
                                    `/booking?tutor=${tutor.id}&service=${service.id}`,
                                  )
                                }
                                className="mt-3 inline-flex items-center justify-center gap-2 rounded-xl bg-blue-500 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-blue-950/30 transition hover:bg-blue-400"
                              >
                                <ProgramIcon name="arrow-right" className="h-4 w-4" />
                                Pilih paket
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ),
                  )}
                </div>
              )}
            </section>

            {/* REVIEWS */}

            {isDemo ? (
              <section className="rounded-[1.75rem] border border-white/[0.08] bg-gradient-to-br from-[#141a24] to-[#101318] p-6 shadow-xl shadow-black/10 sm:p-7">
                <h2 className="text-xl font-bold tracking-tight text-white">
                  Review dari learner
                </h2>
                <p className="mt-4 rounded-2xl border border-white/[0.06] bg-black/15 px-4 py-4 text-sm leading-6 text-white/55">
                  Ulasan tidak tersedia untuk profil demo.
                </p>
              </section>
            ) : (
              <TutorReviews tutorId={tutor.id} />
            )}
          </div>

          {/* SIDEBAR */}

          <aside className="lg:sticky lg:top-8 lg:self-start">
            <div className="relative overflow-hidden rounded-[1.75rem] border border-blue-200/15 bg-gradient-to-br from-[#17233a] via-[#14202d] to-[#10171e] p-6 text-white shadow-2xl shadow-blue-950/20">
              <div className="pointer-events-none absolute -right-20 -top-20 h-52 w-52 rounded-full bg-blue-400/[0.08] blur-3xl" />
              <div className="relative">
              <h2 className="text-xl font-bold tracking-tight">
                Mau belajar bareng{" "}
                {name.split(" ")[0]}?
              </h2>

              <p className="mt-3 text-sm leading-6 text-white/55">
                Pilih salah satu paket yang
                tersedia untuk menentukan
                jadwal dan metode
                pembelajaran.
              </p>

              <div className="my-6 h-px bg-white/[0.08]" />

              <div className="space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-sm text-white/50">
                    Rating
                  </span>

                  <span className="inline-flex items-center gap-1.5 text-sm font-bold text-white">
                    <ProgramIcon name="sparkles" className="h-4 w-4 text-amber-200" />
                    {formatRating(
                      rating,
                    )}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <span className="text-sm text-white/50">
                    Sesi selesai
                  </span>

                  <span className="text-sm font-semibold text-white">
                    {sessions}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <span className="text-sm text-white/50">
                    Metode
                  </span>

                  <span className="text-right text-sm font-semibold text-white">
                    {tutor.teaching_mode === "online"
                      ? "Online"
                      : tutor.teaching_mode === "offline"
                        ? "Luring"
                        : tutor.teaching_mode === "both"
                          ? "Online & luring"
                      : services.length >
                          0
                        ? "Tersedia di paket"
                        : "-"}
                  </span>
                </div>
              </div>

              {isDemo ? (
                <button
                  type="button"
                  disabled
                  className="mt-7 w-full cursor-not-allowed rounded-xl border border-white/10 bg-white/[0.04] px-5 py-3.5 text-sm font-semibold text-white/45"
                  title="Profil demo hanya untuk pratinjau."
                >
                  Booking tidak tersedia untuk profil demo
                </button>
              ) : services.length > 0 ? (
                <button
                  type="button"
                  onClick={() =>
                    router.push(
                      `/booking?tutor=${tutor.id}`,
                    )
                  }
                  className="mt-7 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-500 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-950/30 transition hover:bg-blue-400"
                >
                  <ProgramIcon name="calendar" className="h-4 w-4" />
                  Booking sesi
                </button>
              ) : (
                <button
                  type="button"
                  disabled
                  className="mt-7 w-full cursor-not-allowed rounded-xl border border-white/10 bg-white/[0.04] px-5 py-3.5 text-sm font-semibold text-white/40"
                >
                  Belum tersedia
                </button>
              )}

              <p className="mt-4 text-center text-xs leading-5 text-white/40">
                Kamu bisa menentukan online
                atau luring sesuai paket yang
                tersedia.
              </p>
              </div>
            </div>

            {/* SAFETY NOTE */}

            <div className="mt-4 rounded-[1.5rem] border border-white/[0.08] bg-[#111720] p-5">
              <p className="flex items-center gap-2 text-sm font-bold text-white">
                <ProgramIcon name="map-pin" className="h-4 w-4 text-cyan-200" />
                Jaga keamanan sesi
              </p>

              <p className="mt-2 text-xs leading-5 text-white/45">
                Pilih lokasi umum seperti
                fasilitas kampus,
                perpustakaan, atau ruang
                belajar yang aman. Hindari
                membagikan alamat pribadi.
              </p>
            </div>
          </aside>
        </div>
      </div>
      </div>
    </main>
  );
}

export default function TutorDetailPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-gradient-to-br from-[#17182a] via-[#11131d] to-[#201b30] px-5 py-10 text-white sm:px-8">
          <div className="mx-auto max-w-6xl animate-pulse">
            <div className="h-4 w-32 rounded bg-white/10" />

            <div className="mt-8 h-48 rounded-3xl border border-white/10 bg-white/[0.03]" />

            <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
              <div className="h-[600px] rounded-3xl border border-white/10 bg-white/[0.03]" />

              <div className="h-[420px] rounded-3xl border border-white/10 bg-white/[0.03]" />
            </div>
          </div>
        </main>
      }
    >
      <TutorDetailContent />
    </Suspense>
  );
}