"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "../../../lib/supabase/client";

type Tutor = {
  id: string;
  user_id: string;
  headline: string | null;
  teaching_bio: string | null;
  subjects: string[] | null;
  teaching_mode: string | null;
  hourly_rate: number | null;
  verification_status: string;
  years_experience: number | null;
  full_name: string | null;
  university: string | null;
  study_program: string | null;
};

export default function VerifikasiTutorPage() {
  const router = useRouter();
  const supabase = createClient();

  const [tutors, setTutors] = useState<Tutor[]>([]);
  const [loading, setLoading] = useState(true);
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    loadTutors();
  }, []);

  async function loadTutors() {
    setLoading(true);
    setError("");

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      router.push("/login");
      return;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id, full_name, is_admin, account_status")
      .eq("id", user.id)
      .single();

    if (profileError || !profile) {
      router.push("/dashboard");
      return;
    }

    if (!profile.is_admin || profile.account_status !== "active") {
      router.push("/dashboard");
      return;
    }

    const { data, error: tutorError } = await supabase
      .from("tutor_profiles")
      .select(`
        id,
        user_id,
        headline,
        teaching_bio,
        subjects,
        teaching_mode,
        hourly_rate,
        verification_status,
        years_experience,
        profiles!tutor_profiles_user_id_fkey (
          full_name,
          university,
          study_program
        )
      `)
      .eq("verification_status", "not_applied")
      .order("created_at", { ascending: true });

    if (tutorError) {
      console.error(tutorError);
      setError(tutorError.message);
      setLoading(false);
      return;
    }

    const formattedTutors: Tutor[] = (data ?? []).map((item: any) => ({
      id: item.id,
      user_id: item.user_id,
      headline: item.headline,
      teaching_bio: item.teaching_bio,
      subjects: item.subjects,
      teaching_mode: item.teaching_mode,
      hourly_rate: item.hourly_rate,
      verification_status: item.verification_status,
      years_experience: item.years_experience,
      full_name: item.profiles?.full_name ?? null,
      university: item.profiles?.university ?? null,
      study_program: item.profiles?.study_program ?? null,
    }));

    setTutors(formattedTutors);
    setLoading(false);
  }

  async function handleApprove(tutorId: string) {
    setApprovingId(tutorId);
    setMessage("");
    setError("");

    const { error: approveError } = await supabase.rpc("approve_tutor", {
      p_tutor_id: tutorId,
    });

    if (approveError) {
      console.error(approveError);
      setError(approveError.message);
      setApprovingId(null);
      return;
    }

    setMessage("Tutor berhasil disetujui.");

    setTutors((current) =>
      current.filter((tutor) => tutor.id !== tutorId)
    );

    setApprovingId(null);
  }

  function formatPrice(price: number | null) {
    if (!price) return "Belum ditentukan";

    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(price);
  }

  function formatMode(mode: string | null) {
    if (mode === "online") return "Online";
    if (mode === "offline") return "Luring";
    if (mode === "both") return "Online + Luring";
    return "Belum ditentukan";
  }

  return (
    <main className="min-h-screen bg-[#0d0e0c] text-[#f1eee6]">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_78%_12%,rgba(125,116,180,0.09),transparent_30%),radial-gradient(circle_at_12%_75%,rgba(155,116,80,0.06),transparent_28%)]" />

      <div className="relative mx-auto max-w-7xl px-6 pb-24 pt-10 md:px-10 lg:px-16">
        {/* Header */}
        <header className="flex items-center justify-between border-b border-white/[0.08] pb-7">
          <button
            onClick={() => router.push("/dashboard")}
            className="group text-left"
          >
            <div className="flex items-center gap-3">
              <span className="font-serif text-2xl italic tracking-tight">
                Be
              </span>

              <span className="h-5 w-px bg-white/20" />

              <span className="text-sm text-white/45">OL</span>
            </div>
          </button>

          <button
            onClick={() => router.push("/dashboard")}
            className="text-sm text-white/50 transition hover:text-white"
          >
            Kembali ke dashboard
          </button>
        </header>

        {/* Intro */}
        <section className="pt-20 md:pt-28">
          <p className="mb-5 text-[11px] font-medium uppercase tracking-[0.28em] text-[#aaa1dc]">
            Naik Kelas administration
          </p>

          <div className="max-w-4xl">
            <h1 className="font-serif text-6xl leading-[0.92] tracking-[-0.04em] text-[#f1eee6] md:text-8xl">
              Tutor
              <br />
              <span className="text-white/35">verification.</span>
            </h1>
          </div>

          <div className="mt-10 max-w-2xl">
            <p className="text-base leading-7 text-white/45 md:text-lg">
              Review calon tutor sebelum mereka tampil dan menerima
              permintaan belajar dari pelajar atau profesional lain.
            </p>
          </div>
        </section>

        {/* Status */}
        <section className="mt-16">
          <div className="flex items-end justify-between border-b border-white/[0.08] pb-4">
            <div>
              <p className="text-[10px] uppercase tracking-[0.24em] text-white/30">
                Menunggu review
              </p>

              <p className="mt-2 text-2xl font-medium text-white">
                {tutors.length} tutor
              </p>
            </div>

            <button
              onClick={loadTutors}
              className="text-xs text-white/40 transition hover:text-white"
            >
              Refresh
            </button>
          </div>
        </section>

        {/* Message */}
        {message && (
          <div className="mt-6 border border-[#aaa1dc]/20 bg-[#aaa1dc]/[0.06] px-5 py-4 text-sm text-[#c7c1ec]">
            {message}
          </div>
        )}

        {error && (
          <div className="mt-6 border border-red-400/20 bg-red-400/[0.05] px-5 py-4 text-sm leading-6 text-red-300">
            {error}
          </div>
        )}

        {/* Content */}
        <section className="mt-8">
          {loading ? (
            <div className="border border-white/[0.08] bg-white/[0.02] px-6 py-16 text-center">
              <p className="text-sm text-white/35">
                Memuat calon tutor...
              </p>
            </div>
          ) : tutors.length === 0 ? (
            <div className="border border-white/[0.08] bg-white/[0.02] px-6 py-20 text-center">
              <p className="font-serif text-3xl text-white/80">
                Tidak ada tutor yang menunggu review.
              </p>

              <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-white/35">
                Saat seseorang mengajukan diri sebagai penyedia, profil mereka
                akan muncul di halaman ini untuk diperiksa Admin.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {tutors.map((tutor, index) => (
                <article
                  key={tutor.id}
                  className="border border-white/[0.08] bg-[#141512] p-6 transition hover:border-white/[0.14] md:p-8"
                >
                  <div className="grid gap-8 lg:grid-cols-[1fr_280px]">
                    {/* Main information */}
                    <div>
                      <div className="flex items-start justify-between gap-6">
                        <div>
                          <p className="text-[10px] uppercase tracking-[0.22em] text-white/25">
                            Calon tutor {String(index + 1).padStart(2, "0")}
                          </p>

                          <h2 className="mt-3 font-serif text-3xl text-[#f1eee6] md:text-4xl">
                            {tutor.full_name || "Nama belum tersedia"}
                          </h2>

                          <p className="mt-2 text-sm text-white/40">
                            {tutor.university || "Universitas belum diisi"}
                            {tutor.study_program
                              ? ` · ${tutor.study_program}`
                              : ""}
                          </p>
                        </div>

                        <span className="shrink-0 border border-amber-300/15 bg-amber-300/[0.05] px-3 py-1.5 text-[10px] uppercase tracking-[0.16em] text-amber-200/60">
                          Menunggu
                        </span>
                      </div>

                      <div className="mt-8 border-t border-white/[0.07] pt-7">
                        <p className="text-lg font-medium text-white/85">
                          {tutor.headline || "Belum ada headline"}
                        </p>

                        <p className="mt-4 max-w-3xl text-sm leading-7 text-white/40">
                          {tutor.teaching_bio ||
                            "Calon tutor belum menambahkan deskripsi mengajar."}
                        </p>
                      </div>

                      {/* Subjects */}
                      <div className="mt-7">
                        <p className="mb-3 text-[10px] uppercase tracking-[0.2em] text-white/25">
                          Mata kuliah / keahlian
                        </p>

                        <div className="flex flex-wrap gap-2">
                          {(tutor.subjects ?? []).map((subject) => (
                            <span
                              key={subject}
                              className="border border-white/[0.08] bg-white/[0.025] px-3 py-2 text-xs text-white/55"
                            >
                              {subject}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Side information */}
                    <aside className="flex flex-col justify-between border-t border-white/[0.07] pt-7 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
                      <div className="space-y-6">
                        <div>
                          <p className="text-[10px] uppercase tracking-[0.18em] text-white/25">
                            Tarif
                          </p>

                          <p className="mt-2 text-lg text-white/80">
                            {formatPrice(tutor.hourly_rate)}
                            <span className="ml-1 text-xs text-white/30">
                              / jam
                            </span>
                          </p>
                        </div>

                        <div>
                          <p className="text-[10px] uppercase tracking-[0.18em] text-white/25">
                            Mode mengajar
                          </p>

                          <p className="mt-2 text-sm text-white/60">
                            {formatMode(tutor.teaching_mode)}
                          </p>
                        </div>

                        <div>
                          <p className="text-[10px] uppercase tracking-[0.18em] text-white/25">
                            Pengalaman
                          </p>

                          <p className="mt-2 text-sm text-white/60">
                            {tutor.years_experience ?? 0} tahun
                          </p>
                        </div>
                      </div>

                      <button
                        onClick={() => handleApprove(tutor.id)}
                        disabled={approvingId === tutor.id}
                        className="mt-10 w-full border border-[#aaa1dc]/30 bg-[#aaa1dc]/10 px-5 py-4 text-sm font-medium text-[#d7d1f3] transition hover:bg-[#aaa1dc]/15 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {approvingId === tutor.id
                          ? "Menyetujui..."
                          : "Setujui tutor"}
                      </button>
                    </aside>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}