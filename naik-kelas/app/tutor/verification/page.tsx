"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type TutorProfile = {
  id: string;
  headline: string | null;
  teaching_bio: string | null;
  verification_status: string;
  years_experience: number | null;
};

type TutorSubject = {
  id: string;
  competency_level: number | null;
  years_experience: number | null;
  subject_name: string;
};

type Verification = {
  id: string;
  status: string;
  student_identity_verified: boolean;
  student_status_verified: boolean;
  competency_verified: boolean;
  portfolio_verified: boolean;
  knowledge_test_score: number | null;
  teaching_simulation_score: number | null;
  communication_score: number | null;
  admin_notes: string | null;
};

export default function TutorVerificationPage() {
  const router = useRouter();
  const supabase = createClient();

  const [tutor, setTutor] = useState<TutorProfile | null>(null);
  const [competencies, setCompetencies] = useState<
    TutorSubject[]
  >([]);
  const [verification, setVerification] =
    useState<Verification | null>(null);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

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

      const { data: tutorData, error: tutorError } =
        await supabase
          .from("tutor_profiles")
          .select(
            "id, headline, teaching_bio, verification_status, years_experience",
          )
          .eq("user_id", user.id)
          .maybeSingle();

      if (tutorError) {
        setError(tutorError.message);
        setLoading(false);
        return;
      }

      if (!tutorData) {
        setLoading(false);
        return;
      }

      setTutor(tutorData);

      const { data: competencyData, error: competencyError } =
        await supabase
          .from("tutor_subjects")
          .select(
            "id, competency_level, years_experience, subject_id",
          )
          .eq("tutor_id", tutorData.id)
          .order("created_at", {
            ascending: true,
          });

      if (competencyError) {
        setError(competencyError.message);
        setLoading(false);
        return;
      }

      const subjectIds = (competencyData ?? []).map(
        (item) => item.subject_id,
      );

      let subjectMap = new Map<string, string>();

      if (subjectIds.length > 0) {
        const { data: subjectData, error: subjectError } =
          await supabase
            .from("subjects")
            .select("id, name")
            .in("id", subjectIds);

        if (subjectError) {
          setError(subjectError.message);
          setLoading(false);
          return;
        }

        subjectMap = new Map(
          (subjectData ?? []).map((subject) => [
            subject.id,
            subject.name,
          ]),
        );
      }

      setCompetencies(
        (competencyData ?? []).map((item) => ({
          id: item.id,
          competency_level: item.competency_level,
          years_experience: item.years_experience,
          subject_name:
            subjectMap.get(item.subject_id) ??
            "Subject tidak ditemukan",
        })),
      );

      const { data: verificationData, error: verificationError } =
        await supabase
          .from("tutor_verifications")
          .select(
            "id, status, student_identity_verified, student_status_verified, competency_verified, portfolio_verified, knowledge_test_score, teaching_simulation_score, communication_score, admin_notes",
          )
          .eq("tutor_id", tutorData.id)
          .order("created_at", {
            ascending: false,
          })
          .limit(1)
          .maybeSingle();

      if (verificationError) {
        setError(verificationError.message);
        setLoading(false);
        return;
      }

      setVerification(verificationData);
      setLoading(false);
    }

    loadData();
  }, [router, supabase]);

  async function handleSubmit() {
    setError("");
    setSuccess("");

    if (!tutor) {
      setError("Profil Tutor belum ditemukan.");
      return;
    }

    if (competencies.length === 0) {
      setError(
        "Kamu harus memiliki minimal satu kompetensi sebelum mengajukan verifikasi.",
      );
      return;
    }

    if (tutor.verification_status === "approved") {
      setError("Tutor kamu sudah terverifikasi.");
      return;
    }

    if (
      tutor.verification_status === "under_review" ||
      tutor.verification_status === "interview"
    ) {
      setError(
        "Pengajuan kamu sedang diproses. Tidak perlu mengajukan ulang.",
      );
      return;
    }

    if (
      verification &&
      (
        verification.status === "pending_document" ||
        verification.status === "under_review" ||
        verification.status === "interview" ||
        verification.status === "approved"
      )
    ) {
      setError(
        "Sudah terdapat pengajuan verifikasi yang sedang atau sudah diproses.",
      );
      return;
    }

    setSubmitting(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      router.replace("/login");
      return;
    }

    const { data: tutorCheck, error: tutorCheckError } =
      await supabase
        .from("tutor_profiles")
        .select("id, verification_status")
        .eq("id", tutor.id)
        .eq("user_id", user.id)
        .maybeSingle();

    if (tutorCheckError) {
      setSubmitting(false);
      setError(tutorCheckError.message);
      return;
    }

    if (!tutorCheck) {
      setSubmitting(false);
      setError(
        "Profil Tutor tidak ditemukan atau kamu tidak memiliki akses.",
      );
      return;
    }

    if (
      tutorCheck.verification_status === "approved" ||
      tutorCheck.verification_status === "under_review" ||
      tutorCheck.verification_status === "interview"
    ) {
      setSubmitting(false);
      setError(
        "Status Tutor sudah berada dalam proses verifikasi atau sudah terverifikasi.",
      );
      return;
    }

    const { data: existingVerification, error: existingError } =
      await supabase
        .from("tutor_verifications")
        .select("id, status")
        .eq("tutor_id", tutor.id)
        .order("created_at", {
          ascending: false,
        })
        .limit(1)
        .maybeSingle();

    if (existingError) {
      setSubmitting(false);
      setError(existingError.message);
      return;
    }

    if (
      existingVerification &&
      (
        existingVerification.status === "pending_document" ||
        existingVerification.status === "under_review" ||
        existingVerification.status === "interview" ||
        existingVerification.status === "approved"
      )
    ) {
      setSubmitting(false);
      setError("Pengajuan verifikasi sudah tersedia.");
      return;
    }

    const { error: insertError } = await supabase
      .from("tutor_verifications")
      .insert({
        tutor_id: tutor.id,
        status: "pending_document",
      });

    if (insertError) {
      setSubmitting(false);
      setError(insertError.message);
      return;
    }

    const { error: updateError } = await supabase
      .from("tutor_profiles")
      .update({
        verification_status: "pending_document",
      })
      .eq("id", tutor.id)
      .eq("user_id", user.id);

    if (updateError) {
      setSubmitting(false);
      setError(updateError.message);
      return;
    }

    setSubmitting(false);
    setSuccess(
      "Pengajuan verifikasi berhasil dibuat.",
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
          Memuat data verifikasi...
        </p>
      </main>
    );
  }

  if (!tutor) {
    return (
      <main className="min-h-screen bg-slate-950 px-6 py-10 text-white">
        <div className="mx-auto max-w-3xl">
          <button
            type="button"
            onClick={() => router.push("/tutor")}
            className="text-sm text-cyan-400 hover:text-cyan-300"
          >
            ← Kembali ke Tutor
          </button>

          <section className="mt-6 rounded-2xl border border-slate-800 bg-slate-900 p-8">
            <h1 className="text-2xl font-bold">
              Profil Tutor belum tersedia
            </h1>

            <p className="mt-3 text-slate-400">
              Daftar sebagai Tutor terlebih dahulu.
            </p>

            <button
              type="button"
              onClick={() =>
                router.push("/tutor/apply")
              }
              className="mt-6 rounded-xl bg-cyan-500 px-5 py-3 font-semibold text-slate-950"
            >
              Daftar Menjadi Penyedia
            </button>
          </section>
        </div>
      </main>
    );
  }

  const isProcessing =
    tutor.verification_status === "under_review" ||
    tutor.verification_status === "interview";

  const isApproved =
    tutor.verification_status === "approved";

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-10 text-white">
      <div className="mx-auto max-w-4xl">
        <div className="mb-8">
          <button
            type="button"
            onClick={() => router.push("/tutor")}
            className="text-sm text-cyan-400 hover:text-cyan-300"
          >
            ← Kembali ke Tutor
          </button>

          <p className="mt-5 text-sm font-semibold text-cyan-400">
            Naik Kelas Tutor
          </p>

          <h1 className="mt-2 text-3xl font-bold">
            Verifikasi Tutor
          </h1>

          <p className="mt-3 text-slate-400">
            Periksa data Tutor dan kompetensi sebelum mengajukan
            proses verifikasi.
          </p>
        </div>

        {isApproved && (
          <section className="mb-6 rounded-2xl border border-emerald-900 bg-emerald-950/30 p-6">
            <p className="font-semibold text-emerald-300">
              Tutor sudah terverifikasi
            </p>

            <p className="mt-2 text-sm text-emerald-400/80">
              Kamu sudah berhasil melewati proses verifikasi
              Naik Kelas.
            </p>
          </section>
        )}

        {isProcessing && (
          <section className="mb-6 rounded-2xl border border-blue-900 bg-blue-950/30 p-6">
            <p className="font-semibold text-blue-300">
              Pengajuan sedang diproses
            </p>

            <p className="mt-2 text-sm text-blue-400/80">
              Tim Naik Kelas sedang melakukan screening terhadap
              pengajuan Tutor kamu.
            </p>
          </section>
        )}

        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6 sm:p-8">
          <p className="text-sm text-slate-400">
            Profil Tutor
          </p>

          <h2 className="mt-2 text-2xl font-bold">
            {tutor.headline || "Headline belum diisi"}
          </h2>

          <p className="mt-4 whitespace-pre-wrap leading-7 text-slate-300">
            {tutor.teaching_bio ||
              "Bio mengajar belum diisi."}
          </p>

          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <InfoCard
              label="Pengalaman"
              value={
                tutor.years_experience !== null
                  ? `${tutor.years_experience} tahun`
                  : "Belum diisi"
              }
            />

            <InfoCard
              label="Kompetensi"
              value={`${competencies.length} bidang`}
            />

            <InfoCard
              label="Status"
              value={formatStatus(
                tutor.verification_status,
              )}
            />
          </div>
        </section>

        <section className="mt-6 rounded-2xl border border-slate-800 bg-slate-900 p-6 sm:p-8">
          <p className="text-sm text-cyan-400">
            Kompetensi
          </p>

          <h2 className="mt-2 text-2xl font-bold">
            Bidang yang kamu kuasai
          </h2>

          {competencies.length === 0 ? (
            <div className="mt-5 rounded-xl border border-amber-900 bg-amber-950/30 p-5">
              <p className="font-semibold text-amber-300">
                Kompetensi belum diisi
              </p>

              <button
                type="button"
                onClick={() =>
                  router.push("/tutor/competencies")
                }
                className="mt-5 rounded-xl bg-cyan-500 px-5 py-3 font-semibold text-slate-950"
              >
                Lengkapi Kompetensi
              </button>
            </div>
          ) : (
            <div className="mt-5 space-y-3">
              {competencies.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-800 bg-slate-950 p-5"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h3 className="font-semibold">
                        {item.subject_name}
                      </h3>

                      <p className="mt-1 text-sm text-slate-400">
                        Level kompetensi:{" "}
                        {item.competency_level ?? "-"}
                      </p>
                    </div>

                    <p className="text-sm text-slate-400">
                      Pengalaman:{" "}
                      {item.years_experience !== null
                        ? `${item.years_experience} tahun`
                        : "Belum diisi"}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="mt-6 rounded-2xl border border-slate-800 bg-slate-900 p-6 sm:p-8">
          <p className="text-sm text-cyan-400">
            Proses Screening
          </p>

          <h2 className="mt-2 text-2xl font-bold">
            Yang akan diperiksa
          </h2>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <CheckItem title="Verifikasi identitas" />
            <CheckItem title="Verifikasi status peserta" />
            <CheckItem title="Kompetensi" />
            <CheckItem title="Portfolio atau bukti" />
            <CheckItem title="Tes pengetahuan" />
            <CheckItem title="Simulasi mengajar" />
            <CheckItem title="Kemampuan komunikasi" />
          </div>
        </section>

        {!isApproved && !isProcessing && (
          <section className="mt-6 rounded-2xl border border-cyan-900/60 bg-cyan-950/20 p-6 sm:p-8">
            <h2 className="text-xl font-semibold">
              Siap mengajukan verifikasi?
            </h2>

            <p className="mt-3 leading-7 text-slate-400">
              Pengajuan ini akan masuk ke proses pemeriksaan
              Naik Kelas. Status tidak otomatis menjadi approved.
            </p>

            {error && (
              <div className="mt-5 rounded-xl border border-red-900 bg-red-950/50 px-4 py-3 text-sm text-red-300">
                {error}
              </div>
            )}

            {success && (
              <div className="mt-5 rounded-xl border border-emerald-900 bg-emerald-950/50 px-4 py-3 text-sm text-emerald-300">
                {success}
              </div>
            )}

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={handleSubmit}
                disabled={
                  submitting ||
                  competencies.length === 0
                }
                className="rounded-xl bg-cyan-500 px-6 py-3 font-semibold text-slate-950 hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting
                  ? "Mengajukan..."
                  : "Ajukan Verifikasi"}
              </button>

              <button
                type="button"
                onClick={() =>
                  router.push("/tutor/competencies")
                }
                disabled={submitting}
                className="rounded-xl border border-slate-700 px-6 py-3 font-semibold hover:bg-slate-800 disabled:opacity-50"
              >
                Edit Kompetensi
              </button>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

function InfoCard({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950 p-5">
      <p className="text-sm text-slate-400">{label}</p>
      <p className="mt-2 font-semibold">{value}</p>
    </div>
  );
}

function CheckItem({
  title,
}: {
  title: string;
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950 p-5">
      <div className="flex items-center gap-3">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/10 text-cyan-400">
          ✓
        </span>

        <span className="font-medium">{title}</span>
      </div>
    </div>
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