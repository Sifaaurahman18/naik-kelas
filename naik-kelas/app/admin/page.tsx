"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "../../lib/supabase/client";

type Tutor = {
  id: string;
  user_id: string;
  full_name: string;
  university: string | null;
  study_program: string | null;
  headline: string | null;
  teaching_bio: string | null;
  subjects: string[] | null;
  teaching_mode: string | null;
  hourly_rate: number | null;
  verification_status: string;
  years_experience: number | null;
};

export default function AdminPage() {
  const router = useRouter();

  const [tutors, setTutors] = useState<Tutor[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [approvingId, setApprovingId] = useState<string | null>(null);

  async function loadAdminPage() {
    const supabase = createClient();

    setLoading(true);
    setErrorMessage("");

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      router.replace("/login");
      return;
    }

    const { data: profile, error: profileError } =
      await supabase
        .from("profiles")
        .select("id, full_name, is_admin, account_status")
        .eq("id", user.id)
        .single();

    if (profileError || !profile) {
      setErrorMessage(
        "Profil admin tidak ditemukan."
      );
      setLoading(false);
      return;
    }

    if (
      !profile.is_admin ||
      profile.account_status !== "active"
    ) {
      router.replace("/dashboard");
      return;
    }

    const { data, error } = await supabase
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
      .eq(
        "verification_status",
        "not_applied"
      )
      .order("created_at", {
        ascending: true,
      });

    if (error) {
      console.error(
        "Admin tutor query error:",
        error
      );

      setErrorMessage(
        error.message
      );

      setLoading(false);
      return;
    }

    const formattedTutors: Tutor[] =
      (data ?? []).map((item: any) => ({
        id: item.id,
        user_id: item.user_id,
        headline: item.headline,
        teaching_bio: item.teaching_bio,
        subjects: item.subjects,
        teaching_mode: item.teaching_mode,
        hourly_rate: item.hourly_rate,
        verification_status:
          item.verification_status,
        years_experience:
          item.years_experience,
        full_name:
          item.profiles?.full_name ??
          "Pengguna",
        university:
          item.profiles?.university ??
          null,
        study_program:
          item.profiles?.study_program ??
          null,
      }));

    setTutors(formattedTutors);
    setLoading(false);
  }

  useEffect(() => {
    loadAdminPage();
  }, []);

  async function handleApprove(
    tutorId: string
  ) {
    const supabase = createClient();

    setApprovingId(tutorId);
    setMessage("");
    setErrorMessage("");

    const { error } =
      await supabase.rpc(
        "approve_tutor",
        {
          p_tutor_id: tutorId,
        }
      );

    if (error) {
      console.error(
        "Approve tutor error:",
        error
      );

      setErrorMessage(
        error.message
      );

      setApprovingId(null);
      return;
    }

    setMessage(
      "Tutor berhasil diverifikasi."
    );

    setTutors((current) =>
      current.filter(
        (tutor) =>
          tutor.id !== tutorId
      )
    );

    setApprovingId(null);
  }

  async function handleLogout() {
    const supabase = createClient();

    await supabase.auth.signOut();

    router.replace("/login");
    router.refresh();
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-[#0d0e0c] text-[#eee9df]">
        <div className="flex min-h-screen items-center justify-center">
          <div className="text-center">
            <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[#2a2b27] border-t-[#eee9df]" />

            <p className="mt-4 text-sm text-[#85857e]">
              Memuat ruang admin...
            </p>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#0d0e0c] text-[#eee9df]">
      <nav className="border-b border-[#252622] bg-[#0d0e0c]/95">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <Link
            href="/dashboard"
            className="text-xl font-semibold tracking-tight"
          >
            Be <span className="text-[#85857e]">|</span>{" "}
            OL
          </Link>

          <div className="flex items-center gap-5">
            <Link
              href="/dashboard"
              className="text-sm text-[#aaa9a2] transition hover:text-[#eee9df]"
            >
              Dashboard
            </Link>

            <button
              onClick={handleLogout}
              className="rounded-full border border-[#30312d] px-5 py-2 text-sm text-[#c5c3bc] transition hover:border-[#555650] hover:text-white"
            >
              Keluar
            </button>
          </div>
        </div>
      </nav>

      <div className="mx-auto max-w-7xl px-6 py-14">
        <div className="max-w-3xl">
          <p className="text-sm font-medium tracking-wide text-[#a99aff]">
            ADMINISTRATION
          </p>

          <h1 className="mt-4 font-serif text-5xl leading-tight tracking-tight text-[#eee9df] md:text-6xl">
            Verifikasi tutor.
          </h1>

          <p className="mt-5 max-w-2xl text-base leading-7 text-[#85857e]">
            Tinjau calon penyedia yang ingin
            mengajar di Naik Kelas sebelum mereka
            ditampilkan kepada learner.
          </p>
        </div>

        {message && (
          <div className="mt-10 rounded-2xl border border-[#31402f] bg-[#182018] px-6 py-4 text-sm text-[#b9d3b2]">
            {message}
          </div>
        )}

        {errorMessage && (
          <div className="mt-10 rounded-2xl border border-[#49302a] bg-[#1d1512] px-6 py-4 text-sm text-[#d7a99a]">
            {errorMessage}
          </div>
        )}

        <section className="mt-12">
          <div className="flex items-end justify-between border-b border-[#252622] pb-5">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-[#65665f]">
                Menunggu pemeriksaan
              </p>

              <h2 className="mt-2 text-2xl font-semibold">
                {tutors.length} tutor
              </h2>
            </div>
          </div>

          {tutors.length === 0 ? (
            <div className="mt-8 rounded-3xl border border-dashed border-[#30312d] px-6 py-20 text-center">
              <p className="text-lg text-[#aaa9a2]">
                Tidak ada pengajuan baru.
              </p>

              <p className="mt-2 text-sm text-[#65665f]">
                Semua pengajuan tutor sudah
                diperiksa.
              </p>
            </div>
          ) : (
            <div className="mt-8 space-y-5">
              {tutors.map((tutor) => (
                <article
                  key={tutor.id}
                  className="rounded-3xl border border-[#292a26] bg-[#151613] p-7"
                >
                  <div className="flex flex-col gap-7 lg:flex-row lg:items-start lg:justify-between">
                    <div className="flex gap-5">
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#eee9df] font-serif text-xl text-[#171815]">
                        {tutor.full_name
                          .charAt(0)
                          .toUpperCase()}
                      </div>

                      <div>
                        <h3 className="text-xl font-semibold">
                          {tutor.full_name}
                        </h3>

                        <p className="mt-1 text-sm text-[#85857e]">
                          {tutor.study_program ??
                            "Program studi belum diisi"}
                          {" · "}
                          {tutor.university ??
                            "Universitas belum diisi"}
                        </p>

                        {tutor.headline && (
                          <p className="mt-4 max-w-2xl text-[#aaa9a2]">
                            {tutor.headline}
                          </p>
                        )}

                        {tutor.teaching_bio && (
                          <p className="mt-3 max-w-2xl text-sm leading-6 text-[#65665f]">
                            {tutor.teaching_bio}
                          </p>
                        )}

                        {tutor.subjects &&
                          tutor.subjects.length >
                            0 && (
                            <div className="mt-5 flex flex-wrap gap-2">
                              {tutor.subjects.map(
                                (subject) => (
                                  <span
                                    key={subject}
                                    className="rounded-full border border-[#30312d] px-3 py-1.5 text-xs text-[#aaa9a2]"
                                  >
                                    {subject}
                                  </span>
                                )
                              )}
                            </div>
                          )}
                      </div>
                    </div>

                    <div className="shrink-0 lg:w-48">
                      <p className="text-xs uppercase tracking-[0.18em] text-[#65665f]">
                        Status
                      </p>

                      <p className="mt-2 text-sm text-[#c7c5bd]">
                        Menunggu verifikasi
                      </p>

                      <button
                        onClick={() =>
                          handleApprove(
                            tutor.id
                          )
                        }
                        disabled={
                          approvingId ===
                          tutor.id
                        }
                        className="mt-6 w-full rounded-full bg-[#eee9df] px-5 py-3 text-sm font-medium text-[#171815] transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {approvingId ===
                        tutor.id
                          ? "Memverifikasi..."
                          : "Verifikasi tutor"}
                      </button>
                    </div>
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