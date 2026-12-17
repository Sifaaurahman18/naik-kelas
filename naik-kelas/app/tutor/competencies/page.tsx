"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Subject = {
  id: string;
  name: string;
};

type SelectedCompetency = {
  subject_id: string;
  competency_level: number;
  years_experience: string;
};

type TutorProfile = {
  id: string;
  verification_status: string;
};

export default function TutorCompetenciesPage() {
  const router = useRouter();
  const supabase = createClient();

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [selected, setSelected] = useState<
    SelectedCompetency[]
  >([]);

  const [tutorProfile, setTutorProfile] =
    useState<TutorProfile | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    async function loadData() {
      setError("");

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/login");
        return;
      }

      const { data: tutor, error: tutorError } =
        await supabase
          .from("tutor_profiles")
          .select("id, verification_status")
          .eq("user_id", user.id)
          .maybeSingle();

      if (tutorError) {
        setError(tutorError.message);
        setLoading(false);
        return;
      }

      if (!tutor) {
        setError(
          "Profil Tutor belum dibuat. Silakan daftar sebagai Tutor terlebih dahulu.",
        );
        setLoading(false);
        return;
      }

      setTutorProfile(tutor);

      const { data: subjectData, error: subjectError } =
        await supabase
          .from("subjects")
          .select("id, name")
          .order("name", { ascending: true });

      if (subjectError) {
        setError(subjectError.message);
        setLoading(false);
        return;
      }

      setSubjects(subjectData ?? []);

      const { data: competencyData, error: competencyError } =
        await supabase
          .from("tutor_subjects")
          .select(
            "subject_id, competency_level, years_experience",
          )
          .eq("tutor_id", tutor.id);

      if (competencyError) {
        setError(competencyError.message);
        setLoading(false);
        return;
      }

      setSelected(
        (competencyData ?? []).map((item) => ({
          subject_id: item.subject_id,
          competency_level: item.competency_level ?? 1,
          years_experience:
            item.years_experience !== null
              ? String(item.years_experience)
              : "",
        })),
      );

      setLoading(false);
    }

    loadData();
  }, [router, supabase]);

  function isSelected(subjectId: string) {
    return selected.some(
      (item) => item.subject_id === subjectId,
    );
  }

  function toggleSubject(subjectId: string) {
    setError("");
    setSuccess("");

    if (isSelected(subjectId)) {
      setSelected((current) =>
        current.filter(
          (item) => item.subject_id !== subjectId,
        ),
      );

      return;
    }

    setSelected((current) => [
      ...current,
      {
        subject_id: subjectId,
        competency_level: 3,
        years_experience: "",
      },
    ]);
  }

  function updateCompetencyLevel(
    subjectId: string,
    level: number,
  ) {
    setSelected((current) =>
      current.map((item) =>
        item.subject_id === subjectId
          ? {
              ...item,
              competency_level: level,
            }
          : item,
      ),
    );
  }

  function updateExperience(
    subjectId: string,
    value: string,
  ) {
    setSelected((current) =>
      current.map((item) =>
        item.subject_id === subjectId
          ? {
              ...item,
              years_experience: value,
            }
          : item,
      ),
    );
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!tutorProfile) {
      setError(
        "Profil Tutor tidak ditemukan. Silakan daftar sebagai Tutor terlebih dahulu.",
      );
      return;
    }

    if (selected.length === 0) {
      setError(
        "Pilih minimal satu mata kuliah atau bidang kompetensi.",
      );
      return;
    }

    for (const item of selected) {
      const experience = item.years_experience
        ? Number(item.years_experience)
        : 0;

      if (
        !Number.isFinite(experience) ||
        experience < 0 ||
        experience > 50
      ) {
        const subject = subjects.find(
          (subjectItem) =>
            subjectItem.id === item.subject_id,
        );

        setError(
          `Pengalaman pada ${subject?.name ?? "subject"} harus berupa angka antara 0 sampai 50 tahun.`,
        );

        return;
      }

      if (
        !Number.isInteger(item.competency_level) ||
        item.competency_level < 1 ||
        item.competency_level > 5
      ) {
        const subject = subjects.find(
          (subjectItem) =>
            subjectItem.id === item.subject_id,
        );

        setError(
          `Level kompetensi pada ${subject?.name ?? "subject"} harus berada pada level 1 sampai 5.`,
        );

        return;
      }
    }

    setSaving(true);

    /*
     * Kita mengambil ulang user di sini untuk memastikan
     * request masih berasal dari session yang aktif.
     */
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      router.replace("/login");
      return;
    }

    /*
     * Hanya Tutor milik user yang sedang login yang boleh
     * diproses.
     */
    const { data: tutor, error: tutorError } =
      await supabase
        .from("tutor_profiles")
        .select("id, verification_status")
        .eq("id", tutorProfile.id)
        .eq("user_id", user.id)
        .maybeSingle();

    if (tutorError) {
      setSaving(false);
      setError(tutorError.message);
      return;
    }

    if (!tutor) {
      setSaving(false);
      setError(
        "Profil Tutor tidak ditemukan atau kamu tidak memiliki akses.",
      );
      return;
    }

    /*
     * Tutor yang sudah approved/under review/interview tidak
     * boleh mengubah daftar kompetensi melalui form ini.
     * Perubahan setelah itu nantinya akan ditangani melalui
     * alur khusus agar proses verifikasi tetap konsisten.
     */
    if (
      tutor.verification_status === "approved" ||
      tutor.verification_status === "under_review" ||
      tutor.verification_status === "interview"
    ) {
      setSaving(false);
      setError(
        "Kompetensi tidak dapat diubah ketika proses verifikasi sedang berlangsung atau Tutor sudah terverifikasi.",
      );
      return;
    }

    /*
     * Hapus kompetensi lama milik Tutor ini, kemudian masukkan
     * daftar terbaru dari form.
     */
    const { error: deleteError } = await supabase
      .from("tutor_subjects")
      .delete()
      .eq("tutor_id", tutor.id);

    if (deleteError) {
      setSaving(false);
      setError(deleteError.message);
      return;
    }

    const rows = selected.map((item) => ({
      tutor_id: tutor.id,
      subject_id: item.subject_id,
      competency_level: item.competency_level,
      years_experience: item.years_experience
        ? Number(item.years_experience)
        : 0,
    }));

    const { error: insertError } = await supabase
      .from("tutor_subjects")
      .insert(rows);

    if (insertError) {
      setSaving(false);
      setError(insertError.message);
      return;
    }

    const selectedSubjectNames = selected
      .map((item) =>
        subjects.find(
          (subject) => subject.id === item.subject_id,
        )?.name,
      )
      .filter((name): name is string => Boolean(name));

    if (selectedSubjectNames.length !== selected.length) {
      setSaving(false);
      setError(
        "Ada bidang kompetensi yang tidak ditemukan. Muat ulang halaman dan coba lagi.",
      );
      return;
    }

    const { error: subjectNamesError } = await supabase
      .from("tutor_profiles")
      .update({
        subjects: Array.from(new Set(selectedSubjectNames)),
      })
      .eq("id", tutor.id)
      .eq("user_id", user.id);

    if (subjectNamesError) {
      setSaving(false);
      setError(subjectNamesError.message);
      return;
    }

    /*
     * Jika sebelumnya belum mendaftar, profil tetap tidak
     * otomatis menjadi approved. Status verifikasi tetap
     * dikendalikan oleh sistem/admin.
     */
    if (tutor.verification_status === "not_applied") {
      const { error: statusError } = await supabase
        .from("tutor_profiles")
        .update({
          verification_status: "pending_document",
        })
        .eq("id", tutor.id)
        .eq("user_id", user.id);

      if (statusError) {
        setSaving(false);
        setError(statusError.message);
        return;
      }
    }

    setSaving(false);
    setSuccess(
      "Kompetensi berhasil disimpan. Status pengajuan Tutor diperbarui untuk tahap berikutnya.",
    );

    setTimeout(() => {
      router.push("/tutor");
      router.refresh();
    }, 1200);
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
        <p className="text-slate-400">
          Memuat kompetensi Tutor...
        </p>
      </main>
    );
  }

  if (!tutorProfile) {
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
            <h1 className="text-2xl font-bold">
              Profil Tutor belum tersedia
            </h1>

            <p className="mt-3 leading-7 text-slate-400">
              Daftar sebagai Tutor terlebih dahulu sebelum
              mengatur kompetensi.
            </p>

            <button
              type="button"
              onClick={() => router.push("/tutor/apply")}
              className="mt-6 rounded-xl bg-cyan-500 px-5 py-3 font-semibold text-slate-950 transition hover:bg-cyan-400"
            >
              Daftar Menjadi Penyedia
            </button>
          </section>
        </div>
      </main>
    );
  }

  const isLocked =
    tutorProfile.verification_status === "approved" ||
    tutorProfile.verification_status === "under_review" ||
    tutorProfile.verification_status === "interview";

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-10 text-white">
      <div className="mx-auto max-w-4xl">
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
            Kompetensi Tutor
          </h1>

          <p className="mt-3 max-w-2xl leading-7 text-slate-400">
            Pilih mata kuliah atau bidang yang kamu kuasai.
            Informasi ini akan digunakan untuk membantu user
            menemukan Tutor yang sesuai.
          </p>
        </div>

        {isLocked && (
          <div className="mb-6 rounded-xl border border-amber-900 bg-amber-950/30 p-5">
            <p className="font-semibold text-amber-300">
              Kompetensi sedang dikunci
            </p>

            <p className="mt-2 text-sm leading-6 text-amber-400/80">
              Status Tutor saat ini adalah{" "}
              <span className="font-semibold">
                {formatStatus(
                  tutorProfile.verification_status,
                )}
              </span>
              . Kompetensi tidak dapat diubah selama proses
              verifikasi berlangsung atau setelah Tutor
              disetujui.
            </p>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-800 bg-slate-900 p-6 sm:p-8"
        >
          <div>
            <h2 className="text-xl font-semibold">
              Pilih bidang keahlian
            </h2>

            <p className="mt-2 text-sm text-slate-400">
              Kamu dapat memilih lebih dari satu subject.
            </p>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {subjects.map((subject) => {
              const checked = isSelected(subject.id);

              return (
                <button
                  key={subject.id}
                  type="button"
                  disabled={saving || isLocked}
                  onClick={() =>
                    toggleSubject(subject.id)
                  }
                  className={`rounded-xl border p-4 text-left transition ${
                    checked
                      ? "border-cyan-500 bg-cyan-500/10"
                      : "border-slate-800 bg-slate-950 hover:border-slate-700"
                  } disabled:cursor-not-allowed disabled:opacity-60`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span
                      className={`font-medium ${
                        checked
                          ? "text-cyan-300"
                          : "text-slate-200"
                      }`}
                    >
                      {subject.name}
                    </span>

                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border text-xs ${
                        checked
                          ? "border-cyan-400 bg-cyan-500 text-slate-950"
                          : "border-slate-700"
                      }`}
                    >
                      {checked ? "✓" : ""}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {selected.length > 0 && (
            <div className="mt-8">
              <h2 className="text-xl font-semibold">
                Detail kompetensi
              </h2>

              <p className="mt-2 text-sm text-slate-400">
                Tentukan tingkat penguasaan dan pengalaman
                pada setiap bidang yang dipilih.
              </p>

              <div className="mt-5 space-y-4">
                {selected.map((item) => {
                  const subject = subjects.find(
                    (subjectItem) =>
                      subjectItem.id === item.subject_id,
                  );

                  return (
                    <div
                      key={item.subject_id}
                      className="rounded-xl border border-slate-800 bg-slate-950 p-5"
                    >
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <h3 className="font-semibold text-white">
                            {subject?.name ??
                              "Subject tidak ditemukan"}
                          </h3>

                          <p className="mt-1 text-xs text-slate-500">
                            Level 1 = dasar, Level 5 = sangat
                            menguasai
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={saving || isLocked}
                          onClick={() =>
                            toggleSubject(item.subject_id)
                          }
                          className="text-sm text-red-400 transition hover:text-red-300 disabled:opacity-50"
                        >
                          Hapus
                        </button>
                      </div>

                      <div className="mt-5 grid gap-5 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor={`level-${item.subject_id}`}
                            className="mb-2 block text-sm font-medium text-slate-300"
                          >
                            Level kompetensi
                          </label>

                          <select
                            id={`level-${item.subject_id}`}
                            value={item.competency_level}
                            disabled={saving || isLocked}
                            onChange={(event) =>
                              updateCompetencyLevel(
                                item.subject_id,
                                Number(event.target.value),
                              )
                            }
                            className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-white outline-none transition focus:border-cyan-400 disabled:opacity-60"
                          >
                            <option value={1}>
                              Level 1 — Dasar
                            </option>

                            <option value={2}>
                              Level 2 — Pemula
                            </option>

                            <option value={3}>
                              Level 3 — Menengah
                            </option>

                            <option value={4}>
                              Level 4 — Mahir
                            </option>

                            <option value={5}>
                              Level 5 — Sangat Mahir
                            </option>
                          </select>
                        </div>

                        <div>
                          <label
                            htmlFor={`experience-${item.subject_id}`}
                            className="mb-2 block text-sm font-medium text-slate-300"
                          >
                            Pengalaman bidang ini
                          </label>

                          <div className="flex items-center gap-3">
                            <input
                              id={`experience-${item.subject_id}`}
                              type="number"
                              min="0"
                              max="50"
                              step="0.5"
                              value={item.years_experience}
                              disabled={
                                saving || isLocked
                              }
                              onChange={(event) =>
                                updateExperience(
                                  item.subject_id,
                                  event.target.value,
                                )
                              }
                              placeholder="0"
                              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-400 disabled:opacity-60"
                            />

                            <span className="text-sm text-slate-400">
                              tahun
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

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

          {!isLocked && (
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-cyan-500 px-6 py-3 font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving
                  ? "Menyimpan..."
                  : "Simpan Kompetensi"}
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={() => router.push("/tutor")}
                className="rounded-xl border border-slate-700 px-6 py-3 font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
              >
                Batal
              </button>
            </div>
          )}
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