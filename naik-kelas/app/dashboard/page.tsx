"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { createClient } from "../../lib/supabase/client";
import {
  ProgramIcon,
  type ProgramIconName,
} from "../program/_components/ProgramIcon";
import NotificationBell from "../component/notification/NotificationBell";

/* =====================================================
   TYPES
===================================================== */

type Profile = {
  id: string;
  full_name: string;
  university: string | null;
  study_program: string | null;
  semester: number | null;
  bio: string | null;
  location_name: string | null;
  account_status: string | null;
  is_admin: boolean | null;
};

type TutorProfile = {
  id: string;
  user_id: string;
  headline: string | null;
  teaching_bio: string | null;
  verification_status: string;
  is_accepting_students: boolean;
  average_rating: number | null;
  total_reviews: number | null;
  total_completed_sessions: number | null;
};

type ProgramProviderProfile = {
  id: string;
  display_name: string;
};

/* =====================================================
   MAIN DASHBOARD
===================================================== */

export default function DashboardPage() {
  const router = useRouter();

  const supabase = useMemo(
    () => createClient(),
    [],
  );

  const [profile, setProfile] =
    useState<Profile | null>(null);

  const [tutorProfile, setTutorProfile] =
    useState<TutorProfile | null>(null);

  const [programProviderProfile, setProgramProviderProfile] =
    useState<ProgramProviderProfile | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [errorMessage, setErrorMessage] =
    useState("");

  /* ===================================================
     LOAD USER
  =================================================== */

  useEffect(() => {
    async function loadDashboard() {
      setLoading(true);
      setErrorMessage("");

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        router.push("/login");
        return;
      }

      /* -----------------------------------------------
         PROFILE
      ----------------------------------------------- */

      const {
        data: profileData,
        error: profileError,
      } = await supabase
        .from("profiles")
        .select(
          `
            id,
            full_name,
            university,
            study_program,
            semester,
            bio,
            location_name,
            account_status,
            is_admin
          `,
        )
        .eq("id", user.id)
        .limit(1)
        .maybeSingle();

      if (profileError) {
        console.error(
          "Profile error:",
          profileError,
        );

        setErrorMessage(
          "Gagal memuat profil pengguna.",
        );

        setLoading(false);
        return;
      }

      if (!profileData) {
        setErrorMessage(
          "Profil pengguna belum ditemukan.",
        );

        setLoading(false);
        return;
      }

      setProfile(profileData);

      /* -----------------------------------------------
         TUTOR PROFILE
      ----------------------------------------------- */

      const {
        data: tutorData,
        error: tutorError,
      } = await supabase
        .from("tutor_profiles")
        .select(
          `
            id,
            user_id,
            headline,
            teaching_bio,
            verification_status,
            is_accepting_students,
            average_rating,
            total_reviews,
            total_completed_sessions
          `,
        )
        .eq("user_id", user.id)
        .limit(1)
        .maybeSingle();

      if (tutorError) {
        console.error(
          "Tutor profile error:",
          tutorError.message,
        );
      }

      setTutorProfile(
        tutorData ?? null,
      );

      const {
        data: programProviderData,
        error: programProviderError,
      } = await supabase
        .from("program_providers")
        .select("id, display_name")
        .eq("user_id", user.id)
        .maybeSingle();

      if (programProviderError) {
        console.error(
          "Program provider profile error:",
          programProviderError.message,
        );
      }

      setProgramProviderProfile(
        programProviderData ?? null,
      );

      setLoading(false);
    }

    loadDashboard();
  }, [router, supabase]);

  /* ===================================================
     LOGOUT
  =================================================== */

  async function handleLogout() {
    await supabase.auth.signOut();

    router.push("/");
    router.refresh();
  }

  /* ===================================================
     LOADING
  =================================================== */

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#11110f] text-[#f1ede4]">
        <div className="text-center">
          <div className="mx-auto h-9 w-9 animate-spin rounded-full border border-[#555149] border-t-[#eee8dc]" />

          <p className="mt-4 text-sm text-[#969087]">
            Memuat dashboard...
          </p>
        </div>
      </main>
    );
  }

  /* ===================================================
     PROFILE ERROR
  =================================================== */

  if (!profile) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#11110f] px-6 text-[#f1ede4]">
        <div className="w-full max-w-lg rounded-3xl border border-[#302e2a] bg-[#181815] p-8">
          <p className="text-xs uppercase tracking-[0.2em] text-[#817c72]">
            Naik Kelas
          </p>

          <h1 className="mt-3 font-serif text-3xl">
            Dashboard tidak dapat dibuka
          </h1>

          <p className="mt-4 text-sm leading-7 text-[#99948a]">
            {errorMessage ||
              "Data profil pengguna belum tersedia."}
          </p>

          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              href="/"
              className="rounded-xl bg-[#eee8dc] px-5 py-3 text-sm font-semibold text-[#171613] transition hover:bg-white"
            >
              Kembali ke beranda
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              className="rounded-xl border border-[#46433d] px-5 py-3 text-sm text-[#d0c9be] transition hover:border-[#6d685f]"
            >
              Keluar
            </button>
          </div>
        </div>
      </main>
    );
  }

  /* =====================================================
     ROLES
  ===================================================== */

  const isAdmin =
    profile.is_admin === true;

  const isTutor =
    tutorProfile !== null;

  const isApprovedTutor =
    tutorProfile?.verification_status ===
    "approved";

  const roles = [
    isAdmin ? "Administrator" : null,
    isTutor ? "Tutor" : null,
    programProviderProfile ? "Learning Provider" : null,
  ].filter((role): role is string => role !== null);
  const dashboardRole =
    roles.length > 0 ? roles.join(" + ") : "Learner";

  /* =====================================================
     MAIN
  ===================================================== */

  return (
    <main className="min-h-screen bg-[#090b0f] text-white">
      {/* =================================================
          NAVBAR
      ================================================= */}

      <nav className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#090b0f]/95 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-5 md:px-8">
          <Link
            href="/"
            className="flex items-center gap-3"
          >
            <Image
              src="/naik-kelas-logo-v2.png"
              alt="Naik Kelas"
              width={180}
              height={180}
              priority
              className="h-11 w-auto rounded-lg"
            />
          </Link>

          <div className="flex items-center gap-4">
            {/* NOTIFICATION */}
            <NotificationBell />

            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium">
                {profile.full_name}
              </p>

              <p className="mt-1 text-xs text-[#777269]">
                {dashboardRole}
              </p>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2.5 text-sm font-semibold text-white transition hover:border-white/20 hover:bg-white/[0.07]"
            >
              Keluar
            </button>
          </div>
        </div>
      </nav>

      {/* =================================================
          CONTENT
      ================================================= */}

      <div className="mx-auto max-w-7xl px-5 py-10 md:px-8 md:py-14">
        {/* =================================================
            WELCOME
        ================================================= */}

        <section className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-[#101318] px-6 py-8 md:px-9 md:py-10">
          <div className="pointer-events-none absolute -right-20 -top-28 h-72 w-72 rounded-full bg-blue-600/[0.12] blur-3xl" />
          <p className="relative text-xs font-bold uppercase tracking-[0.22em] text-blue-400">
            Dashboard Naik Kelas
          </p>

          <h1 className="relative mt-3 max-w-4xl text-4xl font-black leading-tight tracking-[-0.04em] md:text-5xl">
            Halo, {profile.full_name}.
          </h1>

          <p className="relative mt-4 max-w-2xl text-sm leading-7 text-[#9aa3b2]">
            Kelola aktivitas belajar,
            sesi mengajar, jadwal, dan profil
            Naik Kelas kamu dari satu tempat.
          </p>
        </section>

        {/* =================================================
            LEARNER
        ================================================= */}

        {!isAdmin && (
          <LearnerDashboard
            isTutor={isTutor}
            isProgramProvider={programProviderProfile !== null}
          />
        )}

        {/* =================================================
            TUTOR
        ================================================= */}

        {isTutor &&
          tutorProfile && (
            <TutorDashboard
              tutor={tutorProfile}
              isApproved={
                isApprovedTutor
              }
            />
          )}

        {/* =================================================
            ADMIN
        ================================================= */}

        {isAdmin && (
          <AdminDashboard />
        )}
      </div>
    </main>
  );
}

/* =====================================================
   LEARNER DASHBOARD
===================================================== */

function LearnerDashboard({
  isTutor,
  isProgramProvider,
}: {
  isTutor: boolean;
  isProgramProvider: boolean;
}) {
  return (
    <div className="mt-10">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-200/65">
          Learner
        </p>

        <h2 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">
          Belajar &amp; kembangkan karier
        </h2>

        <p className="mt-3 max-w-2xl text-sm leading-7 text-white/50">
          Temukan tutor untuk mata kuliah,
          keterampilan profesional, dan
          persiapan karier sesuai kebutuhanmu.
        </p>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <DashboardCard
          title="Cari Pembelajaran"
          description="Temukan layanan berdasarkan kategori, harga, rating, metode, lokasi, dan jadwal."
          button="Cari Pembelajaran"
          href="/cari-tutor"
        />

        <DashboardCard
          title="Pengembangan Karier"
          description="Temukan mentor karier, workshop, pelatihan, bootcamp, dan program pengembangan diri."
          button="Cari Pengembangan Karier"
          href="/program"
        />

        <DashboardCard
          title="Booking Saya"
          description="Lihat sesi belajar yang sudah kamu pesan, status booking, jadwal, dan riwayat."
          button="Lihat Booking"
          href="/booking/saya"
        />

        <DashboardCard
          title="Chat"
          description="Lanjutkan percakapan dengan tutor setelah booking diterima."
          button="Buka Chat"
          href="/chat"
        />

        {!isTutor && (
          <DashboardCard
            title="Mulai Mengajar"
            description="Daftar sebagai tutor untuk membuat kelas, mengatur lokasi dan jadwal, serta menerima booking."
            button="Daftar jadi Tutor"
            href="/tutor"
          />
        )}

        <DashboardCard
          title="Program Saya"
          description="Lihat pendaftaran, pembayaran, dan jadwal program yang kamu ikuti."
          button="Lihat Program Saya"
          href="/program/saya"
        />

        <DashboardCard
          title={isProgramProvider ? "Kelola Program" : "Terbitkan Program"}
          description={
            isProgramProvider
              ? "Perbarui program, jadwal, kuota, dan informasi penyelenggara."
              : "Aktifkan peran Learning Provider untuk menerbitkan program atas nama sendiri atau organisasi."
          }
          button={
            isProgramProvider
              ? "Buka Workspace Program"
              : "Mulai Jadi Penyelenggara"
          }
          href="/program/kelola"
        />
      </div>
    </div>
  );
}

/* =====================================================
   TUTOR DASHBOARD
===================================================== */

function TutorDashboard({
  tutor,
  isApproved,
}: {
  tutor: TutorProfile;
  isApproved: boolean;
}) {
  const completedSessions =
    tutor.total_completed_sessions ??
    0;

  const rating =
    tutor.average_rating ??
    0;

  const reviews =
    tutor.total_reviews ?? 0;

  return (
    <div className="mt-10">
      <section className="overflow-hidden rounded-[2rem] border border-blue-200/[0.10] bg-gradient-to-br from-[#141a24] via-[#111720] to-[#101318] p-5 shadow-2xl shadow-black/15 sm:p-7">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-blue-200/15 bg-blue-300/[0.08] text-blue-200">
              <ProgramIcon name="graduation-cap" className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-200/65">
                Workspace tutor
              </p>
              <h2 className="mt-1.5 text-2xl font-black tracking-tight text-white sm:text-3xl">
                {isApproved
                  ? "Kelola aktivitas mengajar"
                  : "Profil menunggu verifikasi"}
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-white/50">
                {isApproved
                  ? "Atur layanan, jadwal, dan booking dari satu tempat."
                  : "Lengkapi data tutor agar admin dapat melakukan proses verifikasi."}
              </p>
            </div>
          </div>

          <div
            className={[
              "inline-flex w-fit shrink-0 items-center gap-2 rounded-full border px-4 py-2.5 text-xs font-semibold",
              isApproved
                ? "border-emerald-300/20 bg-emerald-300/[0.08] text-emerald-200"
                : "border-amber-200/15 bg-amber-200/[0.06] text-amber-100/80",
            ].join(" ")}
          >
            <ProgramIcon
              name={isApproved ? "check-circle" : "clock"}
              className="h-4 w-4"
            />
            {isApproved
              ? "Terverifikasi"
              : "Belum terverifikasi"}
          </div>
        </div>

        <div className="mt-7 border-t border-white/[0.07] pt-6">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <h3 className="text-sm font-bold text-white">
              Akses cepat
            </h3>
            <p className="text-xs text-white/40">
              Pilih area yang ingin kamu kelola
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <DashboardCard
            title="Booking Masuk"
            description="Lihat permintaan booking learner, terima atau tolak sesi, dan kelola booking yang sedang berjalan."
            button="Kelola Booking"
            href="/tutor/booking"
          />

          <DashboardCard
            title="Profil & Lokasi"
            description="Perbarui informasi profil dan lokasi mengajar yang ditampilkan kepada learner."
            button="Atur Profil"
            href="/profile/edit"
          />

          <DashboardCard
            title="Kompetensi"
            description="Kelola mata pelajaran dan bidang yang kamu kuasai."
            button="Atur Kompetensi"
            href="/tutor/competencies"
          />

          <DashboardCard
            title="Paket Belajar"
            description={
              isApproved
                ? "Buat dan kelola kelas atau layanan yang dapat dipilih learner."
                : "Paket belajar dapat dikelola setelah profil tutor disetujui."
            }
            button={
              isApproved
                ? "Kelola Paket"
                : "Menunggu Verifikasi"
            }
            href={
              isApproved
                ? "/tutor/layanan"
                : undefined
            }
            disabled={!isApproved}
          />

          <DashboardCard
            title="Jadwal"
            description="Atur hari dan jam ketika kamu menerima sesi belajar online maupun luring."
            button="Atur Jadwal"
            href="/tutor/jadwal"
          />

          <DashboardCard
            title="Chat"
            description="Buka percakapan dengan learner setelah booking diterima."
            button="Buka Chat"
            href="/chat"
          />
          </div>
        </div>
      </section>

      {/* =================================================
          STATS
      ================================================= */}

      <section className="mt-8">
        <div className="grid gap-5 md:grid-cols-3">
          <StatCard
            title="Sesi Selesai"
            value={String(
              completedSessions,
            )}
          />

          <StatCard
            title="Rating"
            value={
              rating > 0
                ? rating.toFixed(1)
                : "—"
            }
          />

          <StatCard
            title="Ulasan"
            value={String(
              reviews,
            )}
          />
        </div>
      </section>

      {/* =================================================
          BOOKING SHORTCUT
      ================================================= */}

      <section className="mt-8 rounded-[1.75rem] border border-white/[0.08] bg-gradient-to-br from-[#141a24] to-[#101318] p-6 sm:p-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-200/65">
              Aktivitas tutor
            </p>

            <h3 className="mt-2 text-xl font-black tracking-tight sm:text-2xl">
              Cek booking learner
            </h3>

            <p className="mt-3 max-w-2xl text-sm leading-7 text-white/50">
              Permintaan booking baru akan
              muncul di halaman Booking Masuk.
              Dari sana kamu bisa menerima
              atau menolak permintaan sesi.
            </p>
          </div>

          <Link
            href="/tutor/booking"
            className="inline-flex w-fit shrink-0 items-center gap-2 rounded-xl bg-blue-500 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-blue-950/25 transition hover:bg-blue-400"
          >
            <ProgramIcon name="clipboard-list" className="h-4 w-4" />
            Buka Booking Masuk
          </Link>
        </div>
      </section>

      {/* =================================================
          PROFILE SUMMARY
      ================================================= */}

      <section className="mt-8 rounded-[1.75rem] border border-white/[0.08] bg-gradient-to-br from-[#141a24] to-[#101318] p-6 sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-200/65">
          Tentang profil
        </p>

        <h3 className="mt-2 text-xl font-black tracking-tight sm:text-2xl">
          Headline
        </h3>

        <p className="mt-3 max-w-3xl text-sm leading-7 text-white/50">
          {tutor.headline ||
            "Belum ada headline tutor."}
        </p>
      </section>
    </div>
  );
}

/* =====================================================
   ADMIN DASHBOARD
===================================================== */

function AdminDashboard() {
  return (
    <div className="mt-12 border-t border-[#302e2a] pt-10">
      <div>
        <p className="text-xs uppercase tracking-[0.18em] text-[#817c72]">
          Administrator
        </p>

        <h2 className="mt-2 font-serif text-3xl">
          Pengelolaan Naik Kelas
        </h2>

        <p className="mt-3 max-w-2xl text-sm leading-7 text-[#99948a]">
          Kelola verifikasi tutor dan
          aktivitas platform.
        </p>
      </div>

      <div className="mt-7 grid gap-5 md:grid-cols-2">
        <DashboardCard
          title="Verifikasi Tutor"
          description="Periksa pengajuan tutor dan proses status verifikasi."
          button="Buka Verifikasi"
          href="/admin/verifikasi-tutor"
        />

        <DashboardCard
          title="Admin"
          description="Area pengelolaan platform akan dikembangkan bertahap."
          button="Admin Panel"
          href="/admin"
        />
      </div>

      <div className="mt-8 grid gap-5 md:grid-cols-4">
        <StatCard
          title="Total User"
          value="—"
        />

        <StatCard
          title="Total Tutor"
          value="—"
        />

        <StatCard
          title="Booking"
          value="—"
        />

        <StatCard
          title="Laporan"
          value="—"
        />
      </div>
    </div>
  );
}

/* =====================================================
   DASHBOARD CARD
===================================================== */

const dashboardCardIcons: Record<string, ProgramIconName> = {
  "Cari Pembelajaran": "search",
  "Pengembangan Karier": "rocket",
  "Booking Saya": "calendar",
  Chat: "message-square",
  "Mulai Mengajar": "graduation-cap",
  "Program Saya": "book-open",
  "Terbitkan Program": "plus",
  "Kelola Program": "layers",
  "Booking Masuk": "clipboard-list",
  "Profil & Lokasi": "map-pin",
  Kompetensi: "target",
  "Paket Belajar": "layers",
  Jadwal: "calendar",
  "Verifikasi Tutor": "check-circle",
  Admin: "building",
};

function DashboardCard({
  title,
  description,
  button,
  href,
  disabled = false,
}: {
  title: string;
  description: string;
  button: string;
  href?: string;
  disabled?: boolean;
}) {
  const icon = dashboardCardIcons[title] ?? "sparkles";

  return (
    <div className="group relative flex h-full flex-col overflow-hidden rounded-[1.5rem] border border-blue-200/[0.12] bg-gradient-to-br from-[#141a24] to-[#101318] p-5 transition duration-200 hover:-translate-y-0.5 hover:border-blue-300/30 hover:shadow-xl hover:shadow-blue-950/15 sm:p-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-6 left-0 w-1 rounded-r-full bg-gradient-to-b from-blue-400 to-cyan-400 opacity-75 transition group-hover:opacity-100"
      />
      <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-blue-300/25 bg-blue-500/15 text-blue-100 transition group-hover:bg-blue-500/25">
        <ProgramIcon name={icon} className="h-5 w-5" />
      </div>
      <h3 className="mt-4 text-lg font-bold tracking-tight text-white">
        {title}
      </h3>

      <p className="mt-2 min-h-[72px] flex-1 text-sm leading-6 text-white/50">
        {description}
      </p>

      {href && !disabled ? (
        <Link
          href={href}
          className="mt-5 inline-flex w-full items-center justify-between rounded-xl border border-blue-300/25 bg-blue-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-blue-950/25 transition hover:border-blue-200/35 hover:bg-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300"
        >
          {button}
          <ProgramIcon
            name="arrow-right"
            className="h-4 w-4 transition group-hover:translate-x-0.5"
          />
        </Link>
      ) : (
        <button
          type="button"
          disabled
          className="mt-5 w-full cursor-not-allowed rounded-xl border border-white/[0.07] bg-white/[0.025] px-4 py-3 text-left text-sm font-semibold text-white/35"
        >
          {button}
        </button>
      )}
    </div>
  );
}

/* =====================================================
   STAT CARD
===================================================== */

function StatCard({
  title,
  value,
}: {
  title: string;
  value: string;
}) {
  return (
    <div className="rounded-[1.5rem] border border-white/[0.08] bg-gradient-to-br from-[#141a24] to-[#101318] p-6">
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-white/40">
        {title}
      </p>

      <p className="mt-3 text-3xl font-black tracking-tight text-white">
        {value}
      </p>
    </div>
  );
}