"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type TutorProfile = {
  id: string;
  headline: string | null;
  teaching_bio: string | null;
  verification_status: string;
  years_experience: number | null;
  is_accepting_students: boolean;
};

export default function TutorApplyPage() {
  const router = useRouter();
  const supabase = createClient();

  const [profileLoading, setProfileLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [existingTutor, setExistingTutor] =
    useState<TutorProfile | null>(null);

  const [headline, setHeadline] = useState("");
  const [teachingBio, setTeachingBio] = useState("");
  const [yearsExperience, setYearsExperience] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    async function loadTutorProfile() {
      setError("");

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/login");
        return;
      }

      const { data, error: tutorError } = await supabase
        .from("tutor_profiles")
        .select(
          "id, headline, teaching_bio, verification_status, years_experience, is_accepting_students",
        )
        .eq("user_id", user.id)
        .maybeSingle();

      if (tutorError) {
        setError(tutorError.message);
        setProfileLoading(false);
        return;
      }

      if (data) {
        setExistingTutor(data);

        setHeadline(data.headline ?? "");
        setTeachingBio(data.teaching_bio ?? "");
        setYearsExperience(
          data.years_experience !== null
            ? String(data.years_experience)
            : "",
        );
      }

      setProfileLoading(false);
    }

    loadTutorProfile();
  }, [router, supabase]);

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    setError("");
    setSuccess("");

    const trimmedHeadline = headline.trim();
    const trimmedTeachingBio = teachingBio.trim();

    if (!trimmedHeadline) {
      setError("Headline Tutor wajib diisi.");
      return;
    }

    if (trimmedHeadline.length < 10) {
      setError(
        "Headline Tutor minimal 10 karakter agar menjelaskan keahlian kamu dengan jelas.",
      );
      return;
    }

    if (!trimmedTeachingBio) {
      setError("Bio mengajar wajib diisi.");
      return;
    }

    if (trimmedTeachingBio.length < 30) {
      setError(
        "Bio mengajar minimal 30 karakter. Jelaskan kemampuan dan pengalaman kamu.",
      );
      return;
    }

    const experienceNumber = yearsExperience
      ? Number(yearsExperience)
      : 0;

    if (
      !Number.isFinite(experienceNumber) ||
      experienceNumber < 0 ||
      experienceNumber > 50
    ) {
      setError(
        "Pengalaman mengajar harus berupa angka antara 0 sampai 50 tahun.",
      );
      return;
    }

    setSaving(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      router.replace("/login");
      return;
    }

    const tutorData = {
      user_id: user.id,
      headline: trimmedHeadline,
      teaching_bio: trimmedTeachingBio,
      years_experience: experienceNumber,
      is_accepting_students: false,
    };

    let saveError;

    if (existingTutor) {
      const result = await supabase
        .from("tutor_profiles")
        .update(tutorData)
        .eq("id", existingTutor.id)
        .eq("user_id", user.id);

      saveError = result.error;
    } else {
      const result = await supabase
        .from("tutor_profiles")
        .insert(tutorData);

      saveError = result.error;
    }

    setSaving(false);

    if (saveError) {
      setError(saveError.message);
      return;
    }

    setSuccess(
      "Profil Tutor berhasil disimpan. Selanjutnya lengkapi kompetensi dan bukti pendukung untuk proses verifikasi.",
    );

    setTimeout(() => {
      router.push("/tutor");
      router.refresh();
    }, 1200);
  }

  if (profileLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
        <p className="text-slate-400">
          Memuat formulir Tutor...
        </p>
      </main>
    );
  }

  const currentStatus =
    existingTutor?.verification_status ?? "not_applied";

  const isLocked =
    currentStatus === "under_review" ||
    currentStatus === "interview" ||
    currentStatus === "approved" ||
    currentStatus === "suspended" ||
    currentStatus === "deactivated";

  if (isLocked) {
    return (
      <main className="min-h-screen bg-slate-950 px-6 py-10 text-white">
        <div className="mx-auto max-w-3xl">
          <button
            type="button"
            onClick={() => router.push("/tutor")}
            className="text-sm text-cyan-400 transition hover:text-cyan-300"
          >
            ← Kembali ke Tutor
          </button>

          <section className="mt-6 rounded-2xl border border-slate-800 bg-slate-900 p-6 sm:p-8">
            <p className="text-sm font-semibold text-cyan-400">
              Pendaftaran Tutor
            </p>

            <h1 className="mt-2 text-3xl font-bold">
              Formulir tidak tersedia
            </h1>

            <p className="mt-4 leading-7 text-slate-400">
              Pengajuan Tutor kamu saat ini berada pada status:
            </p>

            <div className="mt-5 inline-flex rounded-full border border-slate-700 bg-slate-950 px-4 py-2 text-sm font-semibold text-white">
              {formatStatus(currentStatus)}
            </div>

            <div className="mt-8">
              <button
                type="button"
                onClick={() => router.push("/tutor")}
                className="rounded-xl bg-cyan-500 px-5 py-3 font-semibold text-slate-950 transition hover:bg-cyan-400"
              >
                Lihat Status Tutor
              </button>
            </div>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-10 text-white">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8">
          <button
            type="button"
            onClick={() => router.push("/tutor")}
            className="text-sm text-cyan-400 transition hover:text-cyan-300"
          >
            ← Kembali ke Tutor
          </button>

          <p className="mt-5 text-sm font-semibold text-cyan-400">
            Naik Kelas Tutor
          </p>

          <h1 className="mt-2 text-3xl font-bold">
            Daftar Menjadi Penyedia
          </h1>

          <p className="mt-3 leading-7 text-slate-400">
            Ceritakan kemampuan dan pengalaman kamu. Informasi ini akan
            digunakan sebagai dasar untuk profil Tutor dan proses
            verifikasi Naik Kelas.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-800 bg-slate-900 p-6 sm:p-8"
        >
          <div>
            <label
              htmlFor="headline"
              className="mb-2 block text-sm font-medium text-slate-200"
            >
              Headline Tutor
              <span className="ml-1 text-cyan-400">*</span>
            </label>

            <input
              id="headline"
              type="text"
              value={headline}
              onChange={(event) =>
                setHeadline(event.target.value)
              }
              placeholder="Contoh: Pengajar Python & Data Science untuk Pelajar dan Profesional"
              maxLength={120}
              disabled={saving}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-400 disabled:opacity-60"
            />

            <p className="mt-2 text-xs text-slate-500">
              Buat headline singkat yang menjelaskan keahlian utama
              kamu.
            </p>
          </div>

          <div className="mt-6">
            <label
              htmlFor="teachingBio"
              className="mb-2 block text-sm font-medium text-slate-200"
            >
              Bio Mengajar
              <span className="ml-1 text-cyan-400">*</span>
            </label>

            <textarea
              id="teachingBio"
              value={teachingBio}
              onChange={(event) =>
                setTeachingBio(event.target.value)
              }
              placeholder="Ceritakan mata kuliah atau bidang yang kamu kuasai, pengalaman membantu teman belajar, gaya mengajar, dan hal lain yang relevan."
              rows={7}
              maxLength={1000}
              disabled={saving}
              className="w-full resize-none rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-400 disabled:opacity-60"
            />

            <p className="mt-2 text-xs text-slate-500">
              Minimal 30 karakter. Maksimal 1000 karakter.
            </p>
          </div>

          <div className="mt-6">
            <label
              htmlFor="yearsExperience"
              className="mb-2 block text-sm font-medium text-slate-200"
            >
              Pengalaman Mengajar
            </label>

            <div className="flex items-center gap-3">
              <input
                id="yearsExperience"
                type="number"
                min="0"
                max="50"
                step="0.5"
                value={yearsExperience}
                onChange={(event) =>
                  setYearsExperience(event.target.value)
                }
                placeholder="0"
                disabled={saving}
                className="w-40 rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-400 disabled:opacity-60"
              />

              <span className="text-sm text-slate-400">
                tahun
              </span>
            </div>

            <p className="mt-2 text-xs text-slate-500">
              Jika belum pernah mengajar secara formal, isi 0.
            </p>
          </div>

          <div className="mt-6 rounded-xl border border-cyan-900/60 bg-cyan-950/20 p-5">
            <p className="font-semibold text-cyan-300">
              Tentang proses verifikasi
            </p>

            <p className="mt-2 text-sm leading-6 text-slate-400">
              Mengisi formulir ini belum berarti kamu langsung menjadi
              Tutor terverifikasi. Setelah profil dilengkapi, Naik Kelas
              akan meminta informasi kompetensi dan bukti pendukung
              sebelum proses screening dilakukan.
            </p>
          </div>

          {error && (
            <div className="mt-6 rounded-xl border border-red-900 bg-red-950/50 px-4 py-3 text-sm text-red-300">
              {error}
            </div>
          )}

          {success && (
            <div className="mt-6 rounded-xl border border-emerald-900 bg-emerald-950/50 px-4 py-3 text-sm text-emerald-300">
              {success}
            </div>
          )}

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-cyan-500 px-6 py-3 font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving
                ? "Menyimpan..."
                : existingTutor
                  ? "Simpan Profil Tutor"
                  : "Simpan dan Lanjutkan"}
            </button>

            <button
              type="button"
              onClick={() => router.push("/tutor")}
              disabled={saving}
              className="rounded-xl border border-slate-700 px-6 py-3 font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
            >
              Batal
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}

function formatStatus(status: string) {
  switch (status) {
    case "pending_document":
      return "Menunggu Dokumen";

    case "under_review":
      return "Sedang Ditinjau";

    case "interview":
      return "Tahap Screening";

    case "approved":
      return "Tutor Terverifikasi";

    case "rejected":
      return "Pengajuan Ditolak";

    case "suspended":
      return "Ditangguhkan";

    case "deactivated":
      return "Dinonaktifkan";

    default:
      return "Belum Mendaftar";
  }
}