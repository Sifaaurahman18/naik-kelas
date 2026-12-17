"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";

import { createClient } from "../../lib/supabase/client";
import { ProgramIcon, type ProgramIconName } from "./_components/ProgramIcon";

type ProgramCategory =
  | "workshop"
  | "training"
  | "career_development";

type ProgramSession = {
  id: string;
  program_id: string;
  session_number: number;
  starts_at: string;
  ends_at: string;
};

type Program = {
  id: string;
  provider_id: string;
  title: string;
  category: ProgramCategory;
  format: "single_event" | "multi_session";
  summary: string;
  delivery_mode: "online" | "offline" | "hybrid";
  location_name: string | null;
  price: number;
  capacity: number;
  sessions: ProgramSession[];
  provider_name: string;
};

const CATEGORIES: Array<{
  value: ProgramCategory | "all";
  label: string;
}> = [
  { value: "all", label: "Semua program" },
  { value: "workshop", label: "Workshop" },
  { value: "training", label: "Pelatihan" },
  { value: "career_development", label: "Bootcamp & program karier" },
];

function formatPrice(price: number) {
  return price === 0
    ? "Gratis"
    : new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
      }).format(price);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
    timeStyle: "short",
  }).format(new Date(value));
}

function getCategoryLabel(category: ProgramCategory) {
  return (
    CATEGORIES.find((item) => item.value === category)?.label ??
    "Program"
  );
}

function getDeliveryLabel(mode: Program["delivery_mode"]) {
  if (mode === "offline") return "Tatap muka";
  if (mode === "hybrid") return "Online & tatap muka";
  return "Online";
}

function getCategoryIcon(category: ProgramCategory | "all"): ProgramIconName {
  if (category === "workshop") return "sparkles";
  if (category === "training") return "book-open";
  if (category === "career_development") return "rocket";
  return "layers";
}

export default function ProgramsPage() {
  const supabase = useMemo(() => createClient(), []);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<ProgramCategory | "all">("all");
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const loadPrograms = useCallback(async () => {
    try {
      const { data: programRows, error: programError } = await supabase
        .from("programs")
        .select(
          "id, provider_id, title, category, format, summary, delivery_mode, location_name, price, capacity",
        )
        .eq("is_published", true)
        .order("created_at", { ascending: false })
        .limit(100);

      if (programError) throw programError;

      const rows = programRows ?? [];
      if (rows.length === 0) {
        setPrograms([]);
        return;
      }

      const ids = rows.map((program) => program.id);
      const providerIds = [...new Set(rows.map((program) => program.provider_id))];
      const [
        { data: sessions, error: sessionError },
        { data: providers, error: providerError },
      ] = await Promise.all([
        supabase
          .from("program_sessions")
          .select("id, program_id, session_number, starts_at, ends_at")
          .in("program_id", ids)
          .order("session_number"),
        supabase
          .from("program_providers")
          .select("id, display_name")
          .in("id", providerIds),
      ]);

      if (sessionError) throw sessionError;
      if (providerError) throw providerError;

      const sessionsByProgram = new Map<string, ProgramSession[]>();
      for (const session of sessions ?? []) {
        const current = sessionsByProgram.get(session.program_id) ?? [];
        current.push(session);
        sessionsByProgram.set(session.program_id, current);
      }

      const providerNames = new Map(
        (providers ?? []).map((provider) => [provider.id, provider.display_name]),
      );

      const now = Date.now();
      setPrograms(
        rows.map((program) => ({
          ...program,
          sessions: sessionsByProgram.get(program.id) ?? [],
          provider_name: providerNames.get(program.provider_id) ?? "Penyelenggara",
        })).filter((program) =>
          program.sessions.some(
            (session) => new Date(session.starts_at).getTime() > now,
          ),
        ),
      );
    } catch (error) {
      console.error("Gagal memuat program:", error);
      setErrorMessage(
        error instanceof Error ? error.message : "Program gagal dimuat.",
      );
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    void Promise.resolve().then(loadPrograms);
  }, [loadPrograms]);

  const visiblePrograms = programs.filter((program) => {
    const matchesCategory =
      category === "all" || program.category === category;
    const searchText =
      `${program.title} ${program.summary} ${program.provider_name}`.toLowerCase();
    return matchesCategory && searchText.includes(query.trim().toLowerCase());
  });

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#080b11] px-5 py-8 text-white sm:px-8">
      <div className="pointer-events-none absolute -top-48 left-1/4 h-[420px] w-[420px] rounded-full bg-blue-500/[0.08] blur-[120px]" />
      <div className="pointer-events-none absolute right-[-180px] top-[520px] h-[360px] w-[360px] rounded-full bg-violet-500/[0.05] blur-[120px]" />
      <div className="relative mx-auto max-w-7xl">
        <nav className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-4 py-2 text-sm text-white/70 transition hover:border-white/20 hover:text-white"
          >
            <ProgramIcon name="arrow-left" className="h-4 w-4" />
            Beranda
          </Link>
          <Link
            href="/program/saya"
            className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-4 py-2 text-sm font-medium text-white/75 transition hover:border-blue-300/30 hover:text-blue-100"
          >
            <ProgramIcon name="book-open" className="h-4 w-4" />
            Program Saya
          </Link>
        </nav>

        <header className="relative overflow-hidden rounded-[2rem] border border-blue-300/15 bg-gradient-to-br from-[#17233a] via-[#111825] to-[#101318] p-7 shadow-2xl shadow-blue-950/20 sm:p-10 lg:p-12">
          <div className="pointer-events-none absolute -right-10 -top-20 h-72 w-72 rounded-full border border-blue-200/[0.08]" />
          <div className="pointer-events-none absolute -right-2 -top-12 h-56 w-56 rounded-full border border-blue-200/[0.08]" />
          <div className="relative flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
            <div className="max-w-3xl">
              <h1 className="text-3xl font-black tracking-tight sm:text-4xl lg:text-5xl">
                Temukan program yang membuatmu{" "}
                <span className="text-blue-300">naik kelas.</span>
              </h1>
              <p className="mt-4 max-w-2xl text-sm leading-7 text-white/65 sm:text-base">
                Jelajahi workshop, pelatihan, dan bootcamp dari Learning
                Provider tepercaya—online, tatap muka, atau hybrid.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/cari-tutor?track=career"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-4 py-3 text-sm font-semibold text-white/85 transition hover:bg-white/[0.08]"
              >
                <ProgramIcon name="user" className="h-4 w-4" />
                Cari mentor
              </Link>
              <Link
                href="/program/kelola"
                className="inline-flex items-center gap-2 rounded-xl bg-blue-500 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-950/30 transition hover:bg-blue-400"
              >
                <ProgramIcon name="plus" className="h-4 w-4" />
                Terbitkan program
              </Link>
            </div>
          </div>
          <div className="relative mt-8 flex flex-wrap gap-2">
            {[
              { icon: "ticket" as const, label: "Acara satu kali" },
              { icon: "layers" as const, label: "Program beberapa sesi" },
              { icon: "users" as const, label: "Belajar bersama praktisi" },
            ].map((item) => (
              <span
                key={item.label}
                className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-black/15 px-3 py-2 text-xs text-white/65"
              >
                <ProgramIcon name={item.icon} className="h-4 w-4 text-blue-200" />
                {item.label}
              </span>
            ))}
          </div>
        </header>

        <section className="mt-8 rounded-3xl border border-white/[0.08] bg-[#0e1219]/90 p-5 sm:p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/40">
                Katalog pembelajaran
              </p>
              <h2 className="mt-1 text-xl font-bold">Cari program pilihanmu</h2>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <label className="relative block sm:min-w-[320px]">
                <span className="sr-only" id="program-search-label">
                  Cari program
                </span>
                <ProgramIcon
                  name="search"
                  className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-white/35"
                />
                <input
                  id="program-search"
                  aria-labelledby="program-search-label"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Judul, topik, penyelenggara..."
                  className="w-full rounded-xl border border-white/10 bg-[#090c12] py-3 pl-11 pr-4 text-sm outline-none transition placeholder:text-white/30 focus:border-blue-400/60 focus:ring-4 focus:ring-blue-500/10"
                />
              </label>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            {CATEGORIES.map((item) => {
              const active = category === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCategory(item.value)}
                  className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition ${
                    active
                      ? "border-blue-300/35 bg-blue-400/10 text-blue-100 shadow-sm shadow-blue-950/20"
                      : "border-white/[0.08] bg-white/[0.02] text-white/55 hover:border-white/20 hover:bg-white/[0.05] hover:text-white/85"
                  }`}
                >
                  <ProgramIcon
                    name={getCategoryIcon(item.value)}
                    className="h-4 w-4"
                  />
                  {item.label}
                </button>
              );
            })}
            <span className="ml-auto inline-flex items-center gap-2 self-center px-2 text-xs text-white/40">
              <ProgramIcon name="layers" className="h-4 w-4" />
              {visiblePrograms.length} program
            </span>
          </div>
        </section>

        {errorMessage && (
          <p role="alert" className="mt-6 flex items-start gap-3 rounded-2xl border border-red-400/20 bg-red-400/[0.07] p-4 text-sm text-red-200">
            <ProgramIcon name="circle-info" className="mt-0.5 h-5 w-5 shrink-0" />
            {errorMessage}
          </p>
        )}

        {loading ? (
          <div className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((item) => (
              <div
                key={item}
                className="h-[310px] animate-pulse rounded-3xl border border-white/[0.07] bg-[#10151e]"
              />
            ))}
          </div>
        ) : visiblePrograms.length === 0 ? (
          <div className="mt-8 rounded-3xl border border-dashed border-white/15 bg-gradient-to-br from-[#111824] to-[#0d1118] px-6 py-14 text-center sm:px-10">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-blue-300/15 bg-blue-300/[0.08] text-blue-200">
              <ProgramIcon name="search" className="h-7 w-7" />
            </div>
            <h2 className="mt-5 text-xl font-bold">Belum ada program yang cocok</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-white/55">
              Coba kata kunci atau kategori lain. Program baru akan muncul di sini
              setelah Learning Provider menerbitkannya.
            </p>
            {(query || category !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setCategory("all");
                }}
                className="mt-5 inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-sm font-semibold text-white/75 transition hover:bg-white/[0.05]"
              >
                <ProgramIcon name="filter" className="h-4 w-4" />
                Hapus filter
              </button>
            )}
          </div>
        ) : (
          <div className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {visiblePrograms.map((program) => {
              const firstSession = program.sessions[0];
              return (
                <article
                  key={program.id}
                  className="group relative flex flex-col overflow-hidden rounded-3xl border border-white/[0.08] bg-gradient-to-b from-[#141a24] to-[#101318] p-5 shadow-lg shadow-black/10 transition duration-200 hover:-translate-y-1 hover:border-blue-300/30 hover:shadow-xl hover:shadow-blue-950/20 sm:p-6"
                >
                  <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-blue-400 via-cyan-300 to-violet-400 opacity-70" />
                  <div className="flex items-center justify-between gap-3 pt-1">
                    <span className="inline-flex items-center gap-2 rounded-full border border-blue-300/20 bg-blue-300/[0.08] px-3 py-1.5 text-xs font-semibold text-blue-100">
                      <ProgramIcon
                        name={getCategoryIcon(program.category)}
                        className="h-3.5 w-3.5"
                      />
                      {getCategoryLabel(program.category)}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-xs text-white/45">
                      <ProgramIcon name="layers" className="h-3.5 w-3.5" />
                      {program.format === "single_event"
                        ? "Acara satu kali"
                        : `${program.sessions.length} sesi`}
                    </span>
                  </div>
                  <h2 className="mt-5 text-xl font-bold leading-snug transition group-hover:text-blue-100">
                    {program.title}
                  </h2>
                  <p className="mt-2 line-clamp-3 text-sm leading-6 text-white/55">
                    {program.summary}
                  </p>
                  <div className="mt-5 flex items-center gap-2 border-t border-white/[0.07] pt-4 text-sm text-white/70">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.06] text-blue-200">
                      <ProgramIcon name="building" className="h-4 w-4" />
                    </span>
                    <span className="truncate">{program.provider_name}</span>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-2.5">
                    {firstSession && (
                      <div className="col-span-2 flex items-center gap-2 rounded-xl bg-white/[0.035] px-3 py-2.5 text-xs text-white/65">
                        <ProgramIcon
                          name="calendar"
                          className="h-4 w-4 shrink-0 text-cyan-200"
                        />
                        <span>{formatDate(firstSession.starts_at)}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2 rounded-xl bg-white/[0.035] px-3 py-2.5 text-xs text-white/65">
                      <ProgramIcon
                        name={
                          program.delivery_mode === "offline"
                            ? "map-pin"
                            : program.delivery_mode === "hybrid"
                              ? "layers"
                              : "monitor"
                        }
                        className="h-4 w-4 shrink-0 text-violet-200"
                      />
                      <span className="truncate">{getDeliveryLabel(program.delivery_mode)}</span>
                    </div>
                    <div className="flex items-center gap-2 rounded-xl bg-white/[0.035] px-3 py-2.5 text-xs text-white/65">
                      <ProgramIcon
                        name="users"
                        className="h-4 w-4 shrink-0 text-emerald-200"
                      />
                      <span>{program.capacity} kursi</span>
                    </div>
                    <div className="col-span-2 flex items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-black/10 px-3 py-2.5">
                      {program.location_name && (
                        <span className="flex min-w-0 items-center gap-2 truncate text-xs text-white/45">
                          <ProgramIcon name="map-pin" className="h-3.5 w-3.5 shrink-0" />
                          {program.location_name}
                        </span>
                      )}
                      <span className="ml-auto whitespace-nowrap text-sm font-bold text-emerald-200">
                        {formatPrice(program.price)}
                      </span>
                    </div>
                  </div>
                  <Link
                    href={`/program/${program.id}`}
                    className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-blue-500 px-4 py-3 text-sm font-semibold text-white transition group-hover:bg-blue-400"
                  >
                    Lihat program
                    <ProgramIcon name="arrow-right" className="h-4 w-4" />
                  </Link>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
