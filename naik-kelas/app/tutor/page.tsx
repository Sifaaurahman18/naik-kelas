import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";


export default async function TutorPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: tutorProfile, error } = await supabase
    .from("tutor_profiles")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  const tutorStatus = tutorProfile?.status ?? "NOT_APPLIED";

  const statusInfo = getTutorStatusInfo(tutorStatus);

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-10 text-white">
      <div className="mx-auto max-w-5xl">
        <header className="mb-8">
          <Link
            href="/dashboard"
            className="text-sm text-cyan-400 transition hover:text-cyan-300"
          >
            â† Kembali ke Dashboard
          </Link>

          <p className="mt-5 text-sm font-semibold text-cyan-400">
            Penyedia Pembelajaran
          </p>

          <h1 className="mt-2 text-3xl font-bold">
            Menjadi Penyedia di Naik Kelas
          </h1>

          <p className="mt-3 max-w-2xl leading-7 text-slate-400">
            Bagikan kompetensi kepada pelajar, mahasiswa, profesional,
            atau masyarakat umum dan dapatkan peluang penghasilan secara fleksibel.
          </p>
        </header>

        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6 sm:p-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-sm text-slate-400">
                Status pendaftaran Tutor
              </p>

              <h2 className="mt-2 text-2xl font-bold">
                {statusInfo.label}
              </h2>

              <p className="mt-2 max-w-2xl leading-7 text-slate-400">
                {statusInfo.description}
              </p>
            </div>

            <div
              className={`inline-flex w-fit rounded-full border px-4 py-2 text-sm font-semibold ${statusInfo.className}`}
            >
              {statusInfo.label}
            </div>
          </div>
        </section>

        {tutorStatus === "NOT_APPLIED" && (
          <section className="mt-6 rounded-2xl border border-slate-800 bg-slate-900 p-6 sm:p-8">
            <h2 className="text-2xl font-bold">
              Siap berbagi ilmu?
            </h2>

            <p className="mt-3 max-w-2xl leading-7 text-slate-400">
              Untuk menjadi Tutor, kamu perlu melengkapi informasi
              kompetensi dan mengikuti proses verifikasi Naik Kelas. Proses ini
              digunakan untuk membantu menjaga kualitas tutor di platform.
            </p>

            <div className="mt-8 grid gap-4 md:grid-cols-3">
              <StepCard
                number="01"
                title="Lengkapi Profil"
                description="Pastikan informasi akademik dan profil kamu sudah lengkap."
              />

              <StepCard
                number="02"
                title="Isi Kompetensi"
                description="Tentukan mata kuliah atau bidang yang kamu kuasai."
              />

              <StepCard
                number="03"
                title="Verifikasi"
                description="Ajukan diri dan tunggu proses screening dari Naik Kelas."
              />
            </div>

            <div className="mt-8">
              <Link
                href="/tutor/apply"
                className="inline-flex rounded-xl bg-cyan-500 px-6 py-3 font-semibold text-slate-950 transition hover:bg-cyan-400"
              >
                Mulai Pendaftaran Tutor
              </Link>
            </div>
          </section>
        )}

        {tutorStatus !== "NOT_APPLIED" && (
          <section className="mt-6 rounded-2xl border border-slate-800 bg-slate-900 p-6 sm:p-8">
            <h2 className="text-2xl font-bold">
              Proses Tutor Kamu
            </h2>

            <div className="mt-6 space-y-4">
              <StatusStep
                title="Pendaftaran"
                active={true}
                completed={tutorStatus !== "NOT_APPLIED"}
              />

              <StatusStep
                title="Pengumpulan data dan bukti kompetensi"
                active={[
                  "PENDING_DOCUMENT",
                  "UNDER_REVIEW",
                  "INTERVIEW",
                  "APPROVED",
                ].includes(tutorStatus)}
                completed={[
                  "UNDER_REVIEW",
                  "INTERVIEW",
                  "APPROVED",
                ].includes(tutorStatus)}
              />

              <StatusStep
                title="Screening dan verifikasi"
                active={[
                  "UNDER_REVIEW",
                  "INTERVIEW",
                  "APPROVED",
                ].includes(tutorStatus)}
                completed={tutorStatus === "APPROVED"}
              />

              <StatusStep
                title="Tutor aktif"
                active={tutorStatus === "APPROVED"}
                completed={tutorStatus === "APPROVED"}
              />
            </div>

            {tutorStatus === "APPROVED" && (
              <div className="mt-8 rounded-xl border border-emerald-900 bg-emerald-950/40 p-5">
                <p className="font-semibold text-emerald-300">
                  Selamat, kamu sudah menjadi Tutor terverifikasi.
                </p>

                <p className="mt-2 text-sm leading-6 text-emerald-400/80">
                  Setelah status aktif, kamu dapat melanjutkan pengaturan
                  kompetensi, layanan, jadwal, dan informasi tutor.
                </p>
              </div>
            )}
          </section>
        )}

        <section className="mt-6 rounded-2xl border border-slate-800 bg-slate-900 p-6 sm:p-8">
          <h2 className="text-xl font-semibold">
            Mengapa Tutor perlu diverifikasi?
          </h2>

          <p className="mt-3 leading-7 text-slate-400">
            Naik Kelas menggunakan proses screening dan verifikasi untuk membantu
            memastikan tutor memiliki kompetensi dan kemampuan menyampaikan
            materi dengan baik. Proses dapat mempertimbangkan bukti kompetensi,
            pengalaman, tes pengetahuan, simulasi mengajar, serta kemampuan
            komunikasi.
          </p>
        </section>
      </div>
    </main>
  );
}

function getTutorStatusInfo(status: string) {
  switch (status) {
    case "PENDING_DOCUMENT":
      return {
        label: "Menunggu Dokumen",
        description:
          "Lengkapi data dan bukti pendukung yang diperlukan untuk proses verifikasi.",
        className:
          "border-amber-800 bg-amber-950/40 text-amber-300",
      };

    case "UNDER_REVIEW":
      return {
        label: "Sedang Ditinjau",
        description:
          "Pengajuan kamu sedang diperiksa oleh tim Naik Kelas.",
        className:
          "border-blue-800 bg-blue-950/40 text-blue-300",
      };

    case "INTERVIEW":
      return {
        label: "Tahap Screening",
        description:
          "Kamu sedang berada pada tahap screening atau penilaian lanjutan.",
        className:
          "border-violet-800 bg-violet-950/40 text-violet-300",
      };

    case "APPROVED":
      return {
        label: "Tutor Terverifikasi",
        description:
          "Kamu sudah lolos verifikasi dan dapat melanjutkan ke tahap pengaturan layanan Tutor.",
        className:
          "border-emerald-800 bg-emerald-950/40 text-emerald-300",
      };

    case "REJECTED":
      return {
        label: "Pengajuan Ditolak",
        description:
          "Pengajuan Tutor belum memenuhi persyaratan verifikasi Naik Kelas.",
        className:
          "border-red-800 bg-red-950/40 text-red-300",
      };

    case "SUSPENDED":
      return {
        label: "Tutor Ditangguhkan",
        description:
          "Status Tutor kamu sedang ditangguhkan dan untuk sementara tidak dapat menawarkan layanan.",
        className:
          "border-orange-800 bg-orange-950/40 text-orange-300",
      };

    case "DEACTIVATED":
      return {
        label: "Tutor Dinonaktifkan",
        description:
          "Status Tutor kamu saat ini tidak aktif.",
        className:
          "border-slate-700 bg-slate-800 text-slate-300",
      };

    default:
      return {
        label: "Belum Mendaftar",
        description:
          "Kamu belum mengajukan diri sebagai Tutor Naik Kelas.",
        className:
          "border-slate-700 bg-slate-800 text-slate-300",
      };
  }
}

function StepCard({
  number,
  title,
  description,
}: {
  number: string;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950 p-5">
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-500/10 text-sm font-bold text-cyan-400">
        {number}
      </div>

      <h3 className="mt-4 font-semibold text-white">
        {title}
      </h3>

      <p className="mt-2 text-sm leading-6 text-slate-400">
        {description}
      </p>
    </div>
  );
}

function StatusStep({
  title,
  active,
  completed,
}: {
  title: string;
  active: boolean;
  completed: boolean;
}) {
  return (
    <div className="flex items-center gap-4">
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-sm font-bold ${
          completed
            ? "border-emerald-500 bg-emerald-500 text-slate-950"
            : active
              ? "border-cyan-500 bg-cyan-500/10 text-cyan-400"
              : "border-slate-700 bg-slate-950 text-slate-600"
        }`}
      >
        {completed ? "âœ“" : "â€¢"}
      </div>

      <p
        className={
          active
            ? "font-medium text-white"
            : "text-slate-600"
        }
      >
        {title}
      </p>
    </div>
  );
}
