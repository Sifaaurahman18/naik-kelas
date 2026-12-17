import Image from "next/image";
import Link from "next/link";
import { ProgramIcon, type ProgramIconName } from "./program/_components/ProgramIcon";

function SearchIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className={className}
    >
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </svg>
  );
}

function BookIcon({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      className={className}
    >
      <path d="M4.5 5.5A2.5 2.5 0 0 1 7 3h12.5v16H7a2.5 2.5 0 0 0-2.5 2.5z" />
      <path d="M4.5 5.5v16" />
      <path d="M7 7h9" />
      <path d="M7 10.5h7" />
    </svg>
  );
}

function ShieldIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      className={className}
    >
      <path d="M12 3.5 19 6v5.5c0 4.4-2.7 7.5-7 9-4.3-1.5-7-4.6-7-9V6z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

function ArrowIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className={className}
    >
      <path d="M5 12h13" />
      <path d="m13 6 6 6-6 6" />
    </svg>
  );
}

export default function HomePage() {
  const workflowSteps: Array<{
    number: string;
    icon: ProgramIconName;
    title: string;
    description: string;
  }> = [
    {
      number: "01",
      icon: "search",
      title: "Temukan",
      description:
        "Cari tutor, layanan belajar, workshop, pelatihan, atau bootcamp sesuai tujuanmu.",
    },
    {
      number: "02",
      icon: "filter",
      title: "Bandingkan",
      description:
        "Lihat profil, topik, harga, rating, jadwal, lokasi, dan pilihan online atau luring.",
    },
    {
      number: "03",
      icon: "calendar",
      title: "Booking atau daftar",
      description:
        "Ajukan sesi belajar dengan tutor atau isi formulir pendaftaran program.",
    },
    {
      number: "04",
      icon: "bar-chart",
      title: "Belajar & pantau",
      description:
        "Kelola jadwal dan status booking, lanjutkan chat saat sesi aktif, serta pantau progres program.",
    },
  ];

  return (
    <main className="min-h-screen overflow-hidden bg-[#080b11] text-white">
      {/* NAVBAR */}
      <header className="sticky top-0 z-50 border-b border-white/[0.07] bg-[#090b0f]/95 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-5 sm:px-8 lg:px-10">
          <Link href="/" className="group flex items-center gap-2">
            <Image
              src="/naik-kelas-logo-v2.png"
              alt="Naik Kelas"
              width={180}
              height={180}
              priority
              className="h-12 w-auto rounded-lg"
            />
          </Link>

          <nav className="hidden items-center gap-8 md:flex">
            <Link
              href="/cari-tutor"
              className="text-sm font-medium text-[#9ca3af] transition hover:text-white"
            >
              Cari Pembelajaran
            </Link>

            <a
              href="#cara-kerja"
              className="text-sm font-medium text-[#9ca3af] transition hover:text-white"
            >
              Cara Kerja
            </a>

            <Link
              href="/program"
              className="text-sm font-medium text-[#9ca3af] transition hover:text-white"
            >
              Pengembangan Karier
            </Link>

            <Link
              href="/register?role=learning_provider"
              className="text-sm font-medium text-[#9ca3af] transition hover:text-white"
            >
              Jadi Learning Provider
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/login"
              className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:border-white/20 hover:bg-white/[0.05]"
            >
              Masuk
            </Link>

            <Link
              href="/register"
              className="rounded-xl bg-[#2563eb] px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:bg-[#1d4ed8]"
            >
              Daftar
            </Link>
          </div>
        </div>
      </header>

      {/* HERO */}
      <section className="relative overflow-hidden border-b border-white/[0.06] bg-[radial-gradient(ellipse_at_75%_25%,rgba(37,99,235,0.10),transparent_35%),linear-gradient(180deg,#0a0e16_0%,#080b11_100%)]">
        <div className="pointer-events-none absolute -left-40 top-0 h-[500px] w-[500px] rounded-full bg-blue-600/[0.08] blur-[130px]" />
        <div className="pointer-events-none absolute right-[-180px] top-20 h-[500px] w-[500px] rounded-full bg-violet-500/[0.06] blur-[140px]" />
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.018)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.018)_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:linear-gradient(to_bottom,black,transparent_75%)]" />

        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[1.05fr_0.95fr] lg:px-10 lg:py-24">
          {/* LEFT */}
          <div>
            <h1 className="max-w-3xl text-4xl font-black leading-[1.02] tracking-[-0.045em] text-white sm:text-6xl lg:text-[68px]">
              Belajar hal baru.
              <br />
              Buka peluang{" "}
              <span className="bg-gradient-to-r from-blue-300 via-cyan-200 to-violet-300 bg-clip-text text-transparent">
                lebih luas.
              </span>
            </h1>

            <p className="mt-6 max-w-xl text-base leading-7 text-white/60 sm:text-lg sm:leading-8">
              Temukan tutor untuk belajar lebih fokus, atau pilih workshop,
              pelatihan, dan bootcamp untuk mengembangkan kariermu.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/cari-tutor"
                className="group inline-flex items-center justify-center gap-3 rounded-2xl bg-gradient-to-r from-blue-500 to-blue-600 px-5 py-4 text-left text-sm font-bold text-white shadow-xl shadow-blue-950/40 transition hover:-translate-y-0.5 hover:from-blue-400 hover:to-blue-500"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10">
                  <SearchIcon className="h-5 w-5" />
                </span>
                <span>
                  <span className="block text-base">Cari Pembelajaran</span>
                  <span className="mt-0.5 block text-xs font-medium text-blue-100/70">
                    Temukan tutor dan layanan belajar
                  </span>
                </span>
                <ArrowIcon className="ml-2 h-5 w-5 transition group-hover:translate-x-1" />
              </Link>

              <Link
                href="/program"
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-4 text-sm font-semibold text-white/80 transition hover:border-violet-300/25 hover:bg-violet-300/[0.05] hover:text-white"
              >
                <ProgramIcon name="rocket" className="h-5 w-5 text-violet-200" />
                Jelajahi Program Karier
                <ArrowIcon />
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap gap-2">
              {[
                { icon: "shield" as const, label: "Tutor terverifikasi" },
                { icon: "calendar" as const, label: "Jadwal fleksibel" },
                { icon: "message-square" as const, label: "Chat saat booking aktif" },
              ].map((item) => (
                <span
                  key={item.label}
                  className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.025] px-3 py-2 text-xs text-white/50"
                >
                  {item.icon === "shield" ? (
                    <ShieldIcon className="h-4 w-4 text-emerald-200" />
                  ) : (
                    <ProgramIcon
                      name={item.icon}
                      className="h-4 w-4 text-blue-200"
                    />
                  )}
                  {item.label}
                </span>
              ))}
            </div>
          </div>

          {/* RIGHT CARD */}
          <div className="relative mx-auto w-full max-w-[520px]">
            <div className="absolute -inset-4 rounded-[32px] bg-blue-500/[0.06] blur-2xl" />

            <div className="relative rounded-[28px] border border-white/[0.09] bg-[#101318] p-3 shadow-2xl shadow-black/40">
              <div className="relative overflow-hidden rounded-[22px] border border-white/[0.07] bg-gradient-to-br from-[#121b2b] via-[#0d121b] to-[#0d1015] p-6 sm:p-8">
                <div className="pointer-events-none absolute -right-10 -top-16 h-52 w-52 rounded-full border border-blue-200/[0.07]" />
                <div className="relative">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-blue-300/15 bg-blue-300/[0.08] text-blue-200">
                      <BookIcon className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-blue-200/65">
                        Mulai dari sini
                      </p>
                      <h2 className="mt-1 text-xl font-bold tracking-tight text-white sm:text-2xl">
                        Apa tujuan belajarmu?
                      </h2>
                    </div>
                  </div>
                  <p className="mt-3 text-sm leading-6 text-white/50">
                    Pilih jalur yang paling sesuai. Kamu bisa mulai sebagai
                    peserta atau membagikan keahlianmu.
                  </p>

                  <div className="mt-6 space-y-3">
                    <Link
                      href="/cari-tutor"
                      className="group flex items-center gap-4 rounded-2xl border border-blue-300/20 bg-gradient-to-r from-blue-400/[0.11] to-blue-400/[0.03] p-4 transition hover:border-blue-200/40 hover:from-blue-400/[0.17]"
                    >
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-blue-200/15 bg-[#111a29] text-blue-200">
                        <SearchIcon className="h-5 w-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-bold text-white">
                          Cari Pembelajaran
                        </span>
                        <span className="mt-1 block text-xs leading-5 text-white/45">
                          Temukan tutor, layanan, dan mentor yang cocok.
                        </span>
                      </span>
                      <ArrowIcon className="h-5 w-5 shrink-0 text-blue-200 transition group-hover:translate-x-1" />
                    </Link>

                    <Link
                      href="/program"
                      className="group flex items-center gap-4 rounded-2xl border border-violet-300/15 bg-gradient-to-r from-violet-400/[0.08] to-violet-400/[0.02] p-4 transition hover:border-violet-200/35 hover:from-violet-400/[0.13]"
                    >
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-violet-200/15 bg-[#171525] text-violet-200">
                        <ProgramIcon name="rocket" className="h-5 w-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-bold text-white">
                          Kembangkan Karier
                        </span>
                        <span className="mt-1 block text-xs leading-5 text-white/45">
                          Ikuti workshop, pelatihan, dan bootcamp.
                        </span>
                      </span>
                      <ArrowIcon className="h-5 w-5 shrink-0 text-violet-200 transition group-hover:translate-x-1" />
                    </Link>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-4">
                    <span className="inline-flex items-center gap-2 text-xs text-white/40">
                      <ProgramIcon name="monitor" className="h-4 w-4 text-emerald-200" />
                      Online, luring, dan hybrid
                    </span>
                    <Link
                      href="/register?role=learning_provider"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-200 transition hover:text-emerald-100"
                    >
                      Jadi Learning Provider
                      <ArrowIcon className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>

            <div className="absolute -bottom-5 -left-3 hidden rounded-2xl border border-white/10 bg-[#11151b] px-4 py-3 shadow-2xl shadow-black/40 sm:block">
              <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#697386]">
                NAIK KELAS
              </div>
              <div className="mt-1 text-xs font-semibold text-white">
                Online & Luring
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section
        id="cara-kerja"
        className="relative overflow-hidden border-b border-white/[0.06] bg-[#0b0f16]"
      >
        <div className="pointer-events-none absolute -left-40 top-20 h-96 w-96 rounded-full bg-blue-500/[0.05] blur-[120px]" />
        <div className="pointer-events-none absolute -right-36 bottom-0 h-96 w-96 rounded-full bg-violet-500/[0.05] blur-[120px]" />
        <div className="relative mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:px-10 lg:py-24">
          <div className="mx-auto max-w-3xl text-center">
            <h2 className="text-3xl font-black tracking-[-0.035em] text-white sm:text-4xl lg:text-5xl">
              Dari cari pembelajaran
              <br className="hidden sm:block" /> sampai tahu progresnya.
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-white/55 sm:text-base">
              Pilih jalur belajar, lakukan booking atau pendaftaran, lalu
              lanjutkan prosesnya dari akun Naik Kelas.
            </p>
          </div>

          <ol className="mt-12 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {workflowSteps.map((step) => (
              <li
                key={step.number}
                className="group relative overflow-hidden rounded-2xl border border-white/[0.08] bg-gradient-to-br from-[#141b27] to-[#10141b] p-5 transition duration-200 hover:-translate-y-1 hover:border-blue-300/25"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-blue-300/10 bg-blue-300/[0.07] text-blue-200 transition group-hover:bg-blue-300/[0.12]">
                    <ProgramIcon name={step.icon} className="h-5 w-5" />
                  </span>
                  <span className="text-sm font-black tracking-[0.15em] text-white/20">
                    {step.number}
                  </span>
                </div>
                <h3 className="mt-5 text-lg font-bold text-white">{step.title}</h3>
                <p className="mt-2 text-sm leading-6 text-white/50">
                  {step.description}
                </p>
              </li>
            ))}
          </ol>

          <div className="mt-8 grid gap-4 lg:grid-cols-2">
            <article className="rounded-3xl border border-cyan-300/10 bg-gradient-to-br from-cyan-400/[0.07] via-[#111720] to-[#11151b] p-6 sm:p-7">
              <div className="flex items-start gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-cyan-200/10 bg-cyan-300/[0.08] text-cyan-200">
                  <ProgramIcon name="users" className="h-6 w-6" />
                </span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-cyan-200/70">
                    Untuk tutor
                  </p>
                  <h3 className="mt-1 text-xl font-bold">Bagikan keahlianmu</h3>
                </div>
              </div>
              <ul className="mt-5 space-y-3 text-sm text-white/55">
                <li className="flex gap-2.5">
                  <ProgramIcon name="check-circle" className="h-4 w-4 shrink-0 text-cyan-200" />
                  Lengkapi profil, keahlian, dan layanan belajar.
                </li>
                <li className="flex gap-2.5">
                  <ProgramIcon name="check-circle" className="h-4 w-4 shrink-0 text-cyan-200" />
                  Atur jadwal serta titik temu online atau luring.
                </li>
                <li className="flex gap-2.5">
                  <ProgramIcon name="check-circle" className="h-4 w-4 shrink-0 text-cyan-200" />
                  Kelola booking, chat saat sesi aktif, dan ulasan peserta.
                </li>
              </ul>
              <Link
                href="/tutor/apply"
                className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-cyan-200 transition hover:text-white"
              >
                Mulai jadi tutor
                <ArrowIcon />
              </Link>
            </article>

            <article className="rounded-3xl border border-violet-300/10 bg-gradient-to-br from-violet-400/[0.07] via-[#151421] to-[#11151b] p-6 sm:p-7">
              <div className="flex items-start gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-violet-200/10 bg-violet-300/[0.08] text-violet-200">
                  <ProgramIcon name="graduation-cap" className="h-6 w-6" />
                </span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-violet-200/70">
                    Untuk Learning Provider
                  </p>
                  <h3 className="mt-1 text-xl font-bold">Terbitkan program karier</h3>
                </div>
              </div>
              <ul className="mt-5 space-y-3 text-sm text-white/55">
                <li className="flex gap-2.5">
                  <ProgramIcon name="check-circle" className="h-4 w-4 shrink-0 text-violet-200" />
                  Buat workshop, pelatihan, atau bootcamp beberapa sesi.
                </li>
                <li className="flex gap-2.5">
                  <ProgramIcon name="check-circle" className="h-4 w-4 shrink-0 text-violet-200" />
                  Tentukan jadwal, kuota, harga, dan cara mengikuti.
                </li>
                <li className="flex gap-2.5">
                  <ProgramIcon name="check-circle" className="h-4 w-4 shrink-0 text-violet-200" />
                  Lihat pendaftar dan perbarui progres peserta.
                </li>
              </ul>
              <Link
                href="/register?role=learning_provider"
                className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-violet-200 transition hover:text-white"
              >
                Jadi Learning Provider
                <ArrowIcon />
              </Link>
            </article>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="border-b border-white/[0.06] bg-[#080b11]">
        <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-10 lg:py-20">
          <div className="relative overflow-hidden rounded-[2rem] border border-blue-300/15 bg-gradient-to-br from-[#17233a] via-[#111823] to-[#101318] p-7 sm:p-10 lg:p-12">
            <div className="pointer-events-none absolute -right-10 -top-20 h-72 w-72 rounded-full border border-blue-200/[0.07]" />
            <div className="pointer-events-none absolute right-16 top-10 h-48 w-48 rounded-full bg-blue-500/[0.08] blur-3xl" />
            <div className="relative flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
              <div className="max-w-2xl">
                <h2 className="text-2xl font-black tracking-tight text-white sm:text-3xl">
                  Langkah berikutnya dimulai dari rasa ingin tahu.
                </h2>
                <p className="mt-3 max-w-xl text-sm leading-6 text-white/55">
                  Cari pendamping belajar yang tepat atau pilih program untuk
                  menyiapkan kemampuan kariermu.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/cari-tutor"
                  className="group inline-flex items-center gap-2 rounded-xl bg-blue-500 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-950/30 transition hover:bg-blue-400"
                >
                  <SearchIcon className="h-4 w-4" />
                  Cari Pembelajaran
                  <ArrowIcon className="transition group-hover:translate-x-1" />
                </Link>
                <Link
                  href="/program"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.03] px-5 py-3.5 text-sm font-semibold text-white/80 transition hover:bg-white/[0.08]"
                >
                  <ProgramIcon name="rocket" className="h-4 w-4 text-violet-200" />
                  Jelajahi Program
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-[#07090c]">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-8 sm:px-8 md:flex-row md:items-center md:justify-between lg:px-10">
          <div className="flex items-center gap-2">
            <Image
              src="/naik-kelas-logo-v2.png"
              alt="Naik Kelas"
              width={180}
              height={180}
              className="h-10 w-auto rounded-lg"
            />
          </div>

          <nav className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-[#7f8998]">
            <Link href="/cari-tutor" className="transition hover:text-white">
              Cari Pembelajaran
            </Link>
            <Link href="/program" className="transition hover:text-white">
              Program Karier
            </Link>
            <Link href="/program/kelola" className="transition hover:text-white">
              Learning Provider
            </Link>
          </nav>

          <p className="text-xs text-[#596272]">
            © {new Date().getFullYear()} Naik Kelas
          </p>
        </div>
      </footer>
    </main>
  );
}