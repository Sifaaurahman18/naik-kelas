"use client";

import {
  useCallback,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  useRouter,
  useSearchParams,
} from "next/navigation";

import { createClient } from "../../lib/supabase/client";
import { ProgramIcon } from "../program/_components/ProgramIcon";

import { DEMO_TUTORS } from "./demo-tutors";
import TutorMap from "../component/tutor/TutorMap";
import TutorAvatar from "../component/tutor/TutorAvatar";

type TutorProfile = {
  id: string;
  user_id: string;
  headline: string | null;
  teaching_bio: string | null;
  subjects: string[] | null;
  teaching_mode: string | null;
  hourly_rate: number | null;
  verification_status: string;
  years_experience: number | null;
  average_rating: number | null;
  total_reviews: number | null;
  is_accepting_students: boolean | null;
};

type Profile = {
  id: string;
  full_name: string | null;
  university: string | null;
  study_program: string | null;
  semester: number | null;
  location_name: string | null;
  avatar_url: string | null;
};

type MeetingPoint = {
  id: string;
  name: string;
  description: string | null;
  latitude: number;
  longitude: number;
  isPrimary: boolean;
};

type Tutor = TutorProfile & {
  profile: Profile | null;
  meetingPoints: MeetingPoint[];
  isDemo?: boolean;
};

type MapTutor = {
  id: string;
  name: string;
  university: string | null;
  rating: number;
  price: number | null;
  meetingPoints: MeetingPoint[];
};

type SearchTrack = "learning" | "career";

type SearchCategory = {
  label: string;
  keywords: string[];
};

const LEARNING_CATEGORIES: SearchCategory[] = [
  {
    label: "Akademik",
    keywords: ["matematika", "fisika", "kimia", "statistika", "akademik"],
  },
  { label: "Bahasa", keywords: ["bahasa"] },
  {
    label: "Pemrograman & Teknologi",
    keywords: ["pemrograman", "python", "java", "javascript", "sql", "teknologi"],
  },
  {
    label: "Data & Kecerdasan Buatan",
    keywords: ["data", "ai", "artificial intelligence", "machine learning"],
  },
  {
    label: "Desain & Kreatif",
    keywords: ["desain", "fotografi", "menulis kreatif", "canva"],
  },
  {
    label: "Bisnis & Produktivitas",
    keywords: ["akuntansi", "kewirausahaan", "excel", "microsoft", "manajemen proyek"],
  },
];

const CAREER_CATEGORIES: SearchCategory[] = [
  {
    label: "Perencanaan & Konsultasi Karier",
    keywords: ["karier", "career", "perencanaan karier"],
  },
  {
    label: "CV, LinkedIn & Portofolio",
    keywords: ["cv", "linkedin", "portofolio", "resume"],
  },
  {
    label: "Wawancara & Persiapan Kerja",
    keywords: ["wawancara", "interview", "rekrutmen", "persiapan kerja"],
  },
  {
    label: "Workshop & Webinar",
    keywords: ["workshop", "webinar"],
  },
  {
    label: "Bootcamp & Pelatihan Intensif",
    keywords: ["bootcamp", "pelatihan", "intensif"],
  },
  {
    label: "Keterampilan Profesional",
    keywords: [
      "public speaking",
      "digital marketing",
      "manajemen proyek",
      "personal branding",
      "kepemimpinan",
      "leadership",
      "sertifikasi",
      "networking",
    ],
  },
];

const TUTOR_CARD_THEMES = [
  {
    border: "border-violet-300/40",
    selected: "border-violet-200/80 ring-1 ring-violet-300/40",
    surface: "from-[#2b2250] via-[#1b1b2a] to-[#15161b]",
    badge: "border-violet-200/25 bg-violet-300/10 text-violet-100",
    pill: "border-violet-200/15 bg-violet-300/[0.08] text-violet-100/85",
    panel: "border-violet-200/15 bg-violet-300/[0.05]",
    icon: "border-violet-200/20 bg-violet-300/10 text-violet-200",
    avatar: "bg-gradient-to-br from-violet-400 to-fuchsia-500",
    dot: "bg-violet-300",
  },
  {
    border: "border-sky-300/40",
    selected: "border-sky-200/80 ring-1 ring-sky-300/40",
    surface: "from-[#17364a] via-[#19202c] to-[#15161b]",
    badge: "border-sky-200/25 bg-sky-300/10 text-sky-100",
    pill: "border-sky-200/15 bg-sky-300/[0.08] text-sky-100/85",
    panel: "border-sky-200/15 bg-sky-300/[0.05]",
    icon: "border-sky-200/20 bg-sky-300/10 text-sky-200",
    avatar: "bg-gradient-to-br from-sky-400 to-cyan-500",
    dot: "bg-sky-300",
  },
  {
    border: "border-emerald-300/40",
    selected: "border-emerald-200/80 ring-1 ring-emerald-300/40",
    surface: "from-[#173c36] via-[#19212a] to-[#15161b]",
    badge: "border-emerald-200/25 bg-emerald-300/10 text-emerald-100",
    pill: "border-emerald-200/15 bg-emerald-300/[0.08] text-emerald-100/85",
    panel: "border-emerald-200/15 bg-emerald-300/[0.05]",
    icon: "border-emerald-200/20 bg-emerald-300/10 text-emerald-200",
    avatar: "bg-gradient-to-br from-emerald-400 to-teal-500",
    dot: "bg-emerald-300",
  },
  {
    border: "border-amber-300/40",
    selected: "border-amber-200/80 ring-1 ring-amber-300/40",
    surface: "from-[#49351d] via-[#24202a] to-[#15161b]",
    badge: "border-amber-200/25 bg-amber-300/10 text-amber-100",
    pill: "border-amber-200/15 bg-amber-300/[0.08] text-amber-100/85",
    panel: "border-amber-200/15 bg-amber-300/[0.05]",
    icon: "border-amber-200/20 bg-amber-300/10 text-amber-200",
    avatar: "bg-gradient-to-br from-amber-300 to-orange-500",
    dot: "bg-amber-300",
  },
  {
    border: "border-rose-300/40",
    selected: "border-rose-200/80 ring-1 ring-rose-300/40",
    surface: "from-[#48263a] via-[#241d2a] to-[#15161b]",
    badge: "border-rose-200/25 bg-rose-300/10 text-rose-100",
    pill: "border-rose-200/15 bg-rose-300/[0.08] text-rose-100/85",
    panel: "border-rose-200/15 bg-rose-300/[0.05]",
    icon: "border-rose-200/20 bg-rose-300/10 text-rose-200",
    avatar: "bg-gradient-to-br from-rose-400 to-pink-500",
    dot: "bg-rose-300",
  },
];

export default function CariTutorPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#0d0e0c] text-[#f1eee6]">
          <p className="text-sm text-white/50">
            Memuat pencarian pembelajaran...
          </p>
        </main>
      }
    >
      <CariTutorContent />
    </Suspense>
  );
}

function CariTutorContent() {
  const router = useRouter();
  const searchParams =
    useSearchParams();

  const supabase = useMemo(
    () => createClient(),
    [],
  );

  const openTutorProfile = useCallback(
    (tutorId: string) => router.push(`/tutor/${tutorId}`),
    [router],
  );

  const [tutors, setTutors] = useState<Tutor[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [demoNotice, setDemoNotice] =
    useState("");

  const [search, setSearch] =
    useState(() => searchParams.get("search") ?? "");

  const [mode, setMode] =
    useState("all");

  const [category, setCategory] =
    useState(() => {
      return searchParams.get("category") ?? "all";
    });

  const [track, setTrack] = useState<SearchTrack>(() =>
    searchParams.get("track") === "career" ? "career" : "learning",
  );

  const mapSectionRef = useRef<HTMLElement | null>(null);

  const [sortBy, setSortBy] =
    useState("relevant");

  const [maxPrice, setMaxPrice] =
    useState("all");

  const [minRating, setMinRating] =
    useState("all");

  const [selectedTutorId, setSelectedTutorId] =
    useState<string | null>(null);

  const showDemoTutors = useCallback((notice: string) => {
    setTutors(DEMO_TUTORS);
    setDemoNotice(notice);
    setError("");
    setLoading(false);
  }, []);

  const handleLoadError = useCallback((loadError: unknown) => {
    if (
      isNetworkError(loadError) ||
      getErrorMessage(loadError)
        .toLowerCase()
        .match(/permission|privilege|policy|column|schema|relation|does not exist|could not find/)
    ) {
      console.warn(
        "Supabase belum menyediakan data tutor yang dapat dibaca; menampilkan data tutor demo lokal.",
        loadError,
      );
      showDemoTutors(
        "Data tutor dari Supabase belum dapat dibaca atau belum disiapkan. Yang tampil adalah tutor demo lokal untuk pengujian.",
      );
      return;
    }

    console.error("Gagal memuat data tutor:", loadError);
    setError(getErrorMessage(loadError));
    setLoading(false);
  }, [showDemoTutors]);

  const loadTutors = useCallback(async () => {
    const {
      data: tutorData,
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
        average_rating,
        total_reviews,
        is_accepting_students
      `)
      .eq(
        "verification_status",
        "approved",
      )
      .eq(
        "is_accepting_students",
        true,
      )
      .order(
        "average_rating",
        {
          ascending: false,
          nullsFirst: false,
        },
      );

    if (tutorError) {
      handleLoadError(tutorError);

      return;
    }

    if (
      !tutorData ||
      tutorData.length === 0
    ) {
      showDemoTutors(
        "Belum ada tutor aktif yang dapat ditampilkan dari Supabase. Yang tampil adalah 65 tutor demo lokal untuk pengujian.",
      );

      return;
    }

    const userIds =
      tutorData.map(
        (tutor) =>
          tutor.user_id,
      );

    const {
      data: profileData,
      error: profileError,
    } = await supabase
      .from("profiles")
      .select(`
        id,
        full_name,
        university,
        study_program,
        semester,
        location_name,
        avatar_url
      `)
      .in(
        "id",
        userIds,
      );

    if (profileError) {
      handleLoadError(profileError);

      return;
    }

    const profileMap =
      new Map<
        string,
        Profile
      >();

    (
      profileData ?? []
    ).forEach(
      (profile) => {
        profileMap.set(
          profile.id,
          profile,
        );
      },
    );

    /*
     * =====================================================
     * TITIK TEMU LURING
     * =====================================================
     *
     * Kita tidak lagi menggunakan:
     *
     * profile.latitude
     * profile.longitude
     *
     * Lokasi peta sekarang berasal dari:
     *
     * tutor_meeting_points
     *
     * sehingga yang ditampilkan adalah tempat bertemu
     * yang dipilih tutor, bukan alamat pribadi tutor.
     */

    const tutorIds =
      tutorData.map(
        (tutor) =>
          tutor.id,
      );

    const [
      subjectResult,
      serviceResult,
      meetingPointResult,
    ] = await Promise.all([
      supabase
        .from("tutor_subjects")
        .select(`
          tutor_id,
          subject:subjects(name)
        `)
        .in("tutor_id", tutorIds),
      supabase
        .from("tutor_services")
        .select("tutor_id, method, price, is_active")
        .in("tutor_id", tutorIds)
        .eq("is_active", true),
      supabase
        .from("tutor_meeting_points")
        .select(`
          id,
          tutor_id,
          name,
          description,
          latitude,
          longitude,
          is_primary,
          is_active
        `)
        .in("tutor_id", tutorIds)
        .eq("is_active", true),
    ]);

    if (subjectResult.error) {
      handleLoadError(subjectResult.error);
      return;
    }

    if (serviceResult.error) {
      handleLoadError(serviceResult.error);
      return;
    }

    if (meetingPointResult.error) {
      handleLoadError(meetingPointResult.error);
      return;
    }

    const subjectMap = new Map<string, string[]>();
    (subjectResult.data ?? []).forEach((row) => {
      const subject = row.subject as unknown as { name?: string } | null;
      if (!subject?.name) return;
      subjectMap.set(
        row.tutor_id,
        [...(subjectMap.get(row.tutor_id) ?? []), subject.name],
      );
    });

    const serviceMap = new Map<string, {
      teaching_mode: string;
      hourly_rate: number;
    }>();
    (serviceResult.data ?? []).forEach((service) => {
      const existing = serviceMap.get(service.tutor_id);
      const price = Number(service.price ?? 0);
      const mode = service.method ?? "online";
      serviceMap.set(service.tutor_id, {
        teaching_mode: existing?.teaching_mode
          ? existing.teaching_mode === mode
            ? mode
            : "both"
          : mode,
        hourly_rate: existing
          ? Math.min(existing.hourly_rate, price)
          : price,
      });
    });

    const meetingPointMap =
      new Map<
        string,
        MeetingPoint[]
      >();

    (
      meetingPointResult.data ?? []
    ).forEach(
      (point) => {
        const existing =
          meetingPointMap.get(
            point.tutor_id,
          ) ?? [];

        existing.push({
          id: point.id,

          name:
            point.name,

          description:
            point.description,

          latitude:
            Number(
              point.latitude,
            ),

          longitude:
            Number(
              point.longitude,
            ),

          isPrimary:
            Boolean(
              point.is_primary,
            ),
        });

        meetingPointMap.set(
          point.tutor_id,
          existing,
        );
      },
    );

    const combinedTutors: Tutor[] =
      tutorData.map(
        (tutor) => {
          const service = serviceMap.get(tutor.id);
          return {
            ...tutor,
            subjects: subjectMap.get(tutor.id) ?? [],
            teaching_mode: service?.teaching_mode ?? "online",
            hourly_rate: service?.hourly_rate ?? null,
            profile:
              profileMap.get(
                tutor.user_id,
              ) ?? null,

            meetingPoints:
              meetingPointMap.get(
                tutor.id,
              ) ?? [],
          };
        },
      );

    setTutors(
      combinedTutors,
    );

    setDemoNotice("");
    setLoading(false);
  }, [handleLoadError, showDemoTutors, supabase]);

  useEffect(() => {
    void Promise.resolve()
      .then(loadTutors)
      .catch(handleLoadError);
  }, [handleLoadError, loadTutors]);

  const categoryOptions =
    track === "career"
      ? CAREER_CATEGORIES
      : LEARNING_CATEGORIES;

  function handleTrackChange(nextTrack: SearchTrack) {
    setTrack(nextTrack);
    setCategory("all");
    setSearch("");

    const params = new URLSearchParams(searchParams.toString());
    params.set("track", nextTrack);
    params.delete("category");
    params.delete("search");
    router.replace(`/cari-tutor?${params.toString()}`, { scroll: false });
  }

  function handleViewOnMap(tutorId: string) {
    setSelectedTutorId(tutorId);
    mapSectionRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  const filteredTutors =
    useMemo(() => {
      return tutors.filter(
        (tutor) => {
          const profile =
            tutor.profile;

          const searchText =
            search
              .trim()
              .toLowerCase();

          /*
           * =================================================
           * SEARCH
           * =================================================
           *
           * Bisa mencari:
           * - nama tutor
           * - universitas
           * - program studi
           * - headline
           * - bio mengajar
           * - subject
           * - nama lokasi titik temu
           */

          const searchableText = [
            profile?.full_name,

            profile?.university,

            profile?.study_program,

            profile?.location_name,

            tutor.headline,

            tutor.teaching_bio,

            ...(tutor.subjects ??
              []),

            ...tutor.meetingPoints.map(
              (point) =>
                point.name,
            ),

            ...tutor.meetingPoints
              .map(
                (point) =>
                  point.description,
              ),
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();

          const subjectText = (tutor.subjects ?? [])
            .join(" ")
            .toLowerCase();
          const isCareerRelated = CAREER_CATEGORIES.some((group) =>
            group.keywords.some((keyword) =>
              subjectText.includes(keyword),
            ),
          );

          if (track === "career" && !isCareerRelated) {
            return false;
          }

          if (track === "learning" && isCareerRelated) {
            return false;
          }

          if (
            searchText &&
            !searchableText.includes(
              searchText,
            )
          ) {
            return false;
          }

          /*
           * MODE
           */

          if (
            mode !== "all"
          ) {
            if (
              tutor.teaching_mode !==
                mode &&
              tutor.teaching_mode !==
                "both"
            ) {
              return false;
            }
          }

          /*
           * HARGA
           */

          if (
            maxPrice !==
            "all"
          ) {
            const price =
              tutor.hourly_rate ??
              0;

            if (
              price >
              Number(maxPrice)
            ) {
              return false;
            }
          }

          /*
           * RATING
           */

          if (
            minRating !==
            "all"
          ) {
            const rating =
              tutor.average_rating ?? 0;

            if (
              rating <
              Number(minRating)
            ) {
              return false;
            }
          }

          if (
            category !== "all" &&
            !categoryOptions
              .find((option) => option.label === category)
              ?.keywords.some((keyword) =>
                subjectText.includes(keyword),
              )
          ) {
            return false;
          }

          return true;
        },
      ).sort((left, right) => {
        const leftRating =
          left.average_rating ?? 0;
        const rightRating =
          right.average_rating ?? 0;

        if (sortBy === "rating") {
          return rightRating - leftRating;
        }

        if (sortBy === "price-low") {
          return (
            (left.hourly_rate ?? 0) -
            (right.hourly_rate ?? 0)
          );
        }

        if (sortBy === "price-high") {
          return (
            (right.hourly_rate ?? 0) -
            (left.hourly_rate ?? 0)
          );
        }

        return 0;
      });
    }, [
      tutors,
      search,
      mode,
      maxPrice,
      minRating,
      category,
      categoryOptions,
      track,
      sortBy,
    ]);

  function formatPrice(
    price: number | null,
  ) {
    if (!price) {
      return "Belum ditentukan";
    }

    return new Intl.NumberFormat(
      "id-ID",
      {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
      },
    ).format(price);
  }

  function getRating(
    tutor: Tutor,
  ) {
    return (
      tutor.average_rating ?? 0
    );
  }

  function getReviewCount(
    tutor: Tutor,
  ) {
    return (
      tutor.total_reviews ??
      0
    );
  }

  function formatMode(
    tutorMode: string | null,
  ) {
    if (
      tutorMode ===
      "online"
    ) {
      return "Online";
    }

    if (
      tutorMode ===
      "offline"
    ) {
      return "Luring";
    }

    if (
      tutorMode ===
      "both"
    ) {
      return "Online + Luring";
    }

    return "Belum ditentukan";
  }

  /*
   * =====================================================
   * DATA UNTUK MAP
   * =====================================================
   *
   * Map tidak lagi membaca:
   *
   * profile.latitude
   * profile.longitude
   *
   * Semua marker berasal dari meetingPoints.
   */

  const mapTutors =
    useMemo(() => {
      return filteredTutors.map(
        (tutor): MapTutor => ({
          id: tutor.id,

          name:
            tutor.profile
              ?.full_name ||
            "Tutor Naik Kelas",

          university:
            tutor.profile
              ?.university ??
            null,

          rating:
            getRating(
              tutor,
            ),

          price:
            tutor.hourly_rate,

          meetingPoints:
            tutor.meetingPoints,
        }),
      );
    }, [
      filteredTutors,
    ]);

  /*
   * Jumlah semua titik temu
   */

  const totalMeetingPoints =
    useMemo(() => {
      return filteredTutors.reduce(
        (
          total,
          tutor,
        ) =>
          total +
          tutor
            .meetingPoints
            .length,
        0,
      );
    }, [
      filteredTutors,
    ]);

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#080b11] text-white">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_78%_12%,rgba(59,130,246,0.09),transparent_30%),radial-gradient(circle_at_12%_78%,rgba(139,92,246,0.05),transparent_28%)]" />

      <div className="relative mx-auto max-w-7xl px-6 pb-24 pt-8 md:px-10 lg:px-16">
        {/* =================================================
            HEADER
        ================================================= */}

        <header className="flex items-center justify-between border-b border-white/[0.08] pb-6">
          <button
            type="button"
            onClick={() =>
              router.push(
                "/dashboard",
              )
            }
            className="flex items-center gap-3"
          >
            <span className="font-serif text-xl font-semibold tracking-tight text-white">
              Naik Kelas
            </span>
          </button>

          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() =>
                router.push(
                  "/dashboard",
                )
              }
              className="text-sm text-white/55 transition hover:text-white"
            >
              Beranda
            </button>

            <button
              type="button"
              onClick={() =>
                router.push(
                  "/profile",
                )
              }
              className="text-sm text-white/55 transition hover:text-white"
            >
              Profil
            </button>
          </div>
        </header>

        {/* =================================================
            HERO
        ================================================= */}

        <section className="pt-8 md:pt-12">
          <div className="relative overflow-hidden rounded-[2rem] border border-blue-300/10 bg-gradient-to-br from-[#172238] via-[#111823] to-[#0e1219] p-7 sm:p-10">
            <div className="pointer-events-none absolute -right-10 -top-20 h-72 w-72 rounded-full border border-blue-200/[0.07]" />
            <div className="pointer-events-none absolute -right-2 -top-12 h-56 w-56 rounded-full border border-blue-200/[0.06]" />
            <div className="relative grid gap-8 lg:grid-cols-[minmax(0,1fr)_250px] lg:items-end">
              <div>
                <h1 className="max-w-4xl text-4xl font-black leading-[1.02] tracking-[-0.04em] text-white sm:text-5xl md:text-6xl">
                  Cari pembelajaran yang{" "}
                  <span className="bg-gradient-to-r from-blue-300 to-cyan-200 bg-clip-text text-transparent">
                    cocok untukmu.
                  </span>
                </h1>
                <p className="mt-5 max-w-2xl text-sm leading-7 text-white/60 sm:text-base">
                  Temukan tutor, praktisi, instruktur, atau lembaga untuk
                  memahami mata kuliah, menguasai keterampilan, dan meraih
                  tujuan karier.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
                <div className="rounded-2xl border border-white/[0.08] bg-black/15 p-4">
                  <ProgramIcon name="users" className="h-5 w-5 text-blue-200" />
                  <p className="mt-3 text-sm font-bold text-white">Tutor & mentor</p>
                  <p className="mt-1 text-xs leading-5 text-white/45">
                    Pilih keahlian dan jadwal yang pas.
                  </p>
                </div>
                <div className="rounded-2xl border border-white/[0.08] bg-black/15 p-4">
                  <ProgramIcon name="globe" className="h-5 w-5 text-cyan-200" />
                  <p className="mt-3 text-sm font-bold text-white">Banyak cara belajar</p>
                  <p className="mt-1 text-xs leading-5 text-white/45">
                    Online, luring, atau hybrid.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* =================================================
            SEARCH
        ================================================= */}

        <section className="mt-8 rounded-[2rem] border border-white/[0.08] bg-gradient-to-br from-[#141a24] to-[#101318] p-5 shadow-xl shadow-black/10 sm:p-7">
          <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-blue-200/65">
                <ProgramIcon name="search" className="h-4 w-4" />
                Pencarian belajar
              </p>
              <h2 className="mt-2 text-xl font-bold text-white sm:text-2xl">
                Apa yang ingin kamu pelajari?
              </h2>
            </div>
            <p className="max-w-sm text-xs leading-5 text-white/40">
              Atur kata kunci dan filter untuk menemukan pilihan yang paling sesuai.
            </p>
          </div>
          <div
            className="mb-5 inline-flex flex-wrap gap-1 rounded-2xl border border-white/[0.07] bg-[#090c12] p-1.5"
            aria-label="Jenis pencarian"
          >
            <button
              type="button"
              onClick={() => handleTrackChange("learning")}
              aria-pressed={track === "learning"}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition ${
                track === "learning"
                  ? "bg-blue-500/15 text-blue-100 shadow-sm shadow-blue-950/20"
                  : "text-white/45 hover:bg-white/[0.04] hover:text-white"
              }`}
            >
              <ProgramIcon name="book-open" className="h-4 w-4" />
              Cari Pembelajaran
            </button>
            <button
              type="button"
              onClick={() => handleTrackChange("career")}
              aria-pressed={track === "career"}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition ${
                track === "career"
                  ? "bg-violet-400/15 text-violet-100 shadow-sm shadow-violet-950/20"
                  : "text-white/45 hover:bg-white/[0.04] hover:text-white"
              }`}
            >
              <ProgramIcon name="rocket" className="h-4 w-4" />
              Pengembangan Karier
            </button>
          </div>
          {track === "career" && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-300/15 bg-violet-300/[0.05] px-4 py-3">
              <p className="flex items-center gap-2 text-sm text-white/65">
                <ProgramIcon name="circle-info" className="h-4 w-4 text-violet-200" />
                Cari juga workshop dan pelatihan pengembangan karier.
              </p>
              <button
                type="button"
                onClick={() => router.push("/program")}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-violet-200 transition hover:text-white"
              >
                Lihat program
                <ProgramIcon name="arrow-right" className="h-4 w-4" />
              </button>
            </div>
          )}
          <div className="rounded-2xl border border-white/[0.07] bg-[#0c1017] p-4 sm:p-5 md:p-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="flex-1">
                <label className="mb-2 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/45">
                  <ProgramIcon name="search" className="h-3.5 w-3.5 text-blue-200" />
                  Kata kunci
                </label>

                <input
                  type="text"
                  value={search}
                  onChange={(event) =>
                    setSearch(
                      event.target.value,
                    )
                  }
                  placeholder="Contoh: matematika, Python, desain"
                  className="h-12 w-full rounded-xl border border-white/[0.08] bg-[#090c12] px-4 text-sm text-white outline-none placeholder:text-white/30 transition focus:border-blue-300/40 focus:ring-4 focus:ring-blue-400/[0.07]"
                />
              </div>

              <div className="w-full">
                <label className="mb-2 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/45">
                  <ProgramIcon name="globe" className="h-3.5 w-3.5 text-cyan-200" />
                  Mode
                </label>

                <select
                  value={mode}
                  onChange={(event) =>
                    setMode(
                      event.target.value,
                    )
                  }
                  className="h-12 w-full rounded-xl border border-white/[0.08] bg-[#090c12] px-4 text-sm text-white/75 outline-none transition focus:border-blue-300/40"
                >
                  <option value="all">
                    Semua mode
                  </option>

                  <option value="online">
                    Online
                  </option>

                  <option value="offline">
                    Luring
                  </option>
                  <option value="hybrid">
                    Hybrid
                  </option>
                </select>
              </div>

              <div className="w-full">
                <label className="mb-2 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/45">
                  <ProgramIcon name="layers" className="h-3.5 w-3.5 text-violet-200" />
                  {track === "career"
                    ? "Kategori pengembangan karier"
                    : "Kategori pembelajaran"}
                </label>

                <select
                  value={category}
                  onChange={(event) =>
                    setCategory(
                      event.target.value,
                    )
                  }
                  className="h-12 w-full rounded-xl border border-white/[0.08] bg-[#090c12] px-4 text-sm text-white/75 outline-none transition focus:border-blue-300/40"
                >
                  <option value="all">Semua kategori</option>
                  {categoryOptions.map((option) => (
                    <option key={option.label} value={option.label}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="w-full">
                <label className="mb-2 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/45">
                  <ProgramIcon name="wallet" className="h-3.5 w-3.5 text-emerald-200" />
                  Maksimal tarif
                </label>

                <select
                  value={maxPrice}
                  onChange={(event) =>
                    setMaxPrice(
                      event.target.value,
                    )
                  }
                  className="h-12 w-full rounded-xl border border-white/[0.08] bg-[#090c12] px-4 text-sm text-white/75 outline-none transition focus:border-blue-300/40"
                >
                  <option value="all">
                    Semua harga
                  </option>

                  <option value="25000">
                    Rp25.000
                  </option>

                  <option value="50000">
                    Rp50.000
                  </option>

                  <option value="75000">
                    Rp75.000
                  </option>

                  <option value="100000">
                    Rp100.000
                  </option>
                </select>
              </div>
              <div className="w-full">
                <label className="mb-2 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/45">
                  <ProgramIcon name="filter" className="h-3.5 w-3.5 text-blue-200" />
                  Urutkan
                </label>

                <select
                  value={sortBy}
                  onChange={(event) =>
                    setSortBy(
                      event.target.value,
                    )
                  }
                  className="h-12 w-full rounded-xl border border-white/[0.08] bg-[#090c12] px-4 text-sm text-white/75 outline-none transition focus:border-blue-300/40"
                >
                  <option value="relevant">Paling relevan</option>
                  <option value="rating">Rating tertinggi</option>
                  <option value="price-low">Harga termurah</option>
                  <option value="price-high">Harga tertinggi</option>
                </select>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setMode("all");
                  setCategory("all");
                  setMaxPrice("all");
                  setMinRating("all");
                  setSortBy("relevant");
                }}
                className="inline-flex h-12 self-end items-center justify-center gap-2 rounded-xl border border-white/[0.1] px-4 text-xs font-semibold text-white/55 transition hover:border-white/20 hover:bg-white/[0.04] hover:text-white"
              >
                <ProgramIcon name="x" className="h-3.5 w-3.5" />
                Reset
              </button>

              <div className="w-full">
                <label className="mb-2 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/45">
                  <ProgramIcon name="check-circle" className="h-3.5 w-3.5 text-amber-200" />
                  Rating
                </label>

                <select
                  value={minRating}
                  onChange={(event) =>
                    setMinRating(
                      event.target.value,
                    )
                  }
                  className="h-12 w-full rounded-xl border border-white/[0.08] bg-[#090c12] px-4 text-sm text-white/75 outline-none transition focus:border-blue-300/40"
                >
                  <option value="all">
                    Semua rating
                  </option>

                  <option value="4">
                    4.0+
                  </option>

                  <option value="4.5">
                    4.5+
                  </option>

                  <option value="4.8">
                    4.8+
                  </option>
                </select>
              </div>
            </div>
          </div>
        </section>

        {/* =================================================
            MAP
        ================================================= */}

        <section ref={mapSectionRef} className="mt-12 scroll-mt-6">
          <div className="mb-5 flex flex-col gap-3 border-b border-white/[0.08] pb-5 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-[10px] uppercase tracking-[0.24em] text-white/30">
                Titik temu luring
              </p>

              <h2 className="mt-2 font-serif text-3xl text-white/90">
                Temukan tempat bertemu
              </h2>

              <p className="mt-2 max-w-2xl text-sm leading-6 text-white/35">
                Marker menunjukkan lokasi umum
                yang dipilih tutor untuk bertemu.
                Naik Kelas tidak menampilkan alamat
                pribadi tutor.
              </p>
            </div>

            <div className="shrink-0 border border-white/[0.08] bg-[#141512] px-4 py-3">
              <p className="text-[9px] uppercase tracking-[0.18em] text-white/25">
                Titik aktif
              </p>

              <p className="mt-1 text-sm text-white/75">
                {totalMeetingPoints} titik
              </p>
            </div>
          </div>

          <div className="overflow-hidden border border-white/[0.08] bg-[#141512]">
            <TutorMap
              tutors={mapTutors}
              selectedTutorId={
                selectedTutorId
              }
              onSelectTutor={
                setSelectedTutorId
              }
              onOpenTutor={openTutorProfile}
            />
          </div>

          <div className="mt-3 flex flex-col gap-2 border border-white/[0.07] bg-white/[0.02] px-4 py-3 md:flex-row md:items-center md:justify-between">
            <p className="text-[11px] leading-5 text-white/35">
              Titik temu dapat berupa kampus,
              perpustakaan, ruang belajar, atau
              tempat umum lain yang disepakati.
            </p>

            <p className="text-[11px] leading-5 text-[#aaa1dc]/60">
              Lokasi pribadi tutor tidak
              ditampilkan.
            </p>
          </div>
        </section>

        {/* =================================================
            RESULTS
        ================================================= */}

        <section className="mt-14">
          <div className="flex items-end justify-between border-b border-white/[0.08] pb-5">
            <div>
              <p className="text-[10px] uppercase tracking-[0.24em] text-white/30">
                Tutor tersedia
              </p>

              <h2 className="mt-2 font-serif text-3xl text-white/90">
                {loading
                  ? "Memuat..."
                  : `${filteredTutors.length} tutor`}
              </h2>
            </div>

            <button
              type="button"
              onClick={() => {
                setLoading(true);
                setError("");
                setDemoNotice("");
                void loadTutors().catch(handleLoadError);
              }}
              disabled={loading}
              className="text-xs text-white/35 transition hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              {loading
                ? "Memuat..."
                : "Refresh"}
            </button>
          </div>
        </section>

        {/* =================================================
            ERROR
        ================================================= */}

        {error && (
          <div className="mt-7 border border-red-400/20 bg-red-400/[0.05] px-5 py-4 text-sm leading-6 text-red-300">
            {error}
          </div>
        )}

        {demoNotice && (
          <div
            role="status"
            className="mt-7 border border-[#aaa1dc]/20 bg-[#aaa1dc]/[0.06] px-5 py-4 text-sm leading-6 text-[#d3cdef]"
          >
            {demoNotice}
          </div>
        )}

        {/* =================================================
            LOADING
        ================================================= */}

        {loading && (
          <section className="mt-8">
            <div className="border border-white/[0.08] bg-[#141512] px-6 py-20 text-center">
              <div className="mx-auto h-7 w-7 animate-spin rounded-full border-2 border-white/10 border-t-[#aaa1dc]" />

              <p className="mt-5 text-sm text-white/35">
                Mencari penyedia dan titik temu...
              </p>
            </div>
          </section>
        )}

        {/* =================================================
            EMPTY
        ================================================= */}

        {!loading &&
          !error &&
          filteredTutors.length ===
            0 && (
            <section className="mt-8">
              <div className="border border-white/[0.08] bg-[#141512] px-6 py-20 text-center">
                <p className="font-serif text-3xl text-white/80">
                  Tutor belum ditemukan.
                </p>

                <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-white/35">
                  Coba ubah kata pencarian atau
                  filter yang kamu gunakan.
                </p>
              </div>
            </section>
          )}

        {/* =================================================
            TUTOR CARDS
        ================================================= */}

        {!loading &&
          filteredTutors.length >
            0 && (
            <section className="mt-8 grid gap-5 lg:grid-cols-2">
              {filteredTutors.map(
                (tutor, tutorIndex) => {
                  const cardTheme =
                    TUTOR_CARD_THEMES[
                      tutorIndex % TUTOR_CARD_THEMES.length
                    ];
                  const profile =
                    tutor.profile;

                  const rating =
                    getRating(
                      tutor,
                    );

                  const reviewCount =
                    getReviewCount(
                      tutor,
                    );

                  const meetingPoints =
                    tutor.meetingPoints;

                  const hasMeetingPoint =
                    meetingPoints.length >
                    0;

                  const primaryMeetingPoint =
                    meetingPoints.find(
                      (point) =>
                        point.isPrimary,
                    ) ??
                    meetingPoints[0] ??
                    null;

                  return (
                    <article
                      key={tutor.id}
                      className={`group overflow-hidden rounded-[1.75rem] border bg-gradient-to-br p-6 transition duration-300 md:p-7 ${
                        cardTheme.surface
                      } ${
                        selectedTutorId === tutor.id
                          ? cardTheme.selected
                          : `${cardTheme.border} hover:-translate-y-0.5 hover:border-white/50 hover:shadow-xl hover:shadow-black/20`
                      }`}
                      onMouseEnter={() =>
                        setSelectedTutorId(
                          tutor.id,
                        )
                      }
                    >
                      {/* TOP */}

                      <div className="flex items-start justify-between gap-5">
                        <div className="flex min-w-0 items-center gap-4">
                          <TutorAvatar
                            imageUrl={profile?.avatar_url ?? null}
                            name={profile?.full_name ?? "Tutor"}
                            className={`h-16 w-16 rounded-2xl border-2 border-white/30 shadow-lg ${cardTheme.avatar}`}
                            imageTitle={
                              tutor.isDemo
                                ? "Foto profil contoh dari Unsplash"
                                : undefined
                            }
                          />

                          <div className="min-w-0">
                            <h3 className="truncate font-serif text-2xl text-[#f1eee6]">
                              {profile?.full_name ||
                                "Tutor Naik Kelas"}
                            </h3>

                            <p className="mt-1 truncate text-xs text-white/70">
                              {profile?.university ||
                                "Universitas belum diisi"}

                              {profile?.study_program
                                ? ` · ${profile.study_program}`
                                : ""}
                            </p>
                          </div>
                        </div>

                        <span className={`shrink-0 rounded-full border px-3 py-1.5 text-[9px] uppercase tracking-[0.15em] ${cardTheme.badge}`}>
                          {tutor.isDemo ? "Data demo" : "Terverifikasi"}
                        </span>
                      </div>

                      {/* HEADLINE */}

                      <div className="mt-7">
                        <p className="text-base font-medium leading-6 text-white/80">
                          {tutor.headline ||
                            "Tutor siap membantu proses belajarmu."}
                        </p>

                        <p className="mt-3 line-clamp-3 text-sm leading-6 text-white/65">
                          {tutor.teaching_bio ||
                            "Tutor belum menambahkan deskripsi mengajar."}
                        </p>
                      </div>

                      {/* SUBJECTS */}

                      <div className="mt-6">
                        <div className="flex flex-wrap gap-2">
                          {(
                            tutor.subjects ??
                            []
                          )
                            .slice(
                              0,
                              5,
                            )
                            .map(
                              (
                                subject,
                              ) => (
                                <span
                                  key={
                                    subject
                                  }
                                  className={`rounded-full border px-3 py-1.5 text-[11px] ${cardTheme.pill}`}
                                >
                                  {
                                    subject
                                  }
                                </span>
                              ),
                            )}
                        </div>
                      </div>

                      {/* MEETING POINT */}

                      <div className={`mt-6 rounded-2xl border p-4 ${cardTheme.panel}`}>
                        <div className="flex items-start gap-3">
                          <div className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${cardTheme.icon}`}>
                            <LocationIcon />
                          </div>

                          <div className="min-w-0">
                            <p className="text-[9px] uppercase tracking-[0.18em] text-white/55">
                              Titik temu luring
                            </p>

                            {hasMeetingPoint &&
                            primaryMeetingPoint ? (
                              <>
                                <p className="mt-1 truncate text-sm font-medium text-white/75">
                                  {
                                    primaryMeetingPoint.name
                                  }
                                </p>

                                {primaryMeetingPoint.description && (
                                  <p className="mt-1 line-clamp-2 text-[11px] leading-5 text-white/60">
                                    {
                                      primaryMeetingPoint.description
                                    }
                                  </p>
                                )}

                                {meetingPoints.length >
                                  1 && (
                                  <p className="mt-2 text-[10px] text-white/55">
                                    +{" "}
                                    {meetingPoints.length -
                                      1}{" "}
                                    titik temu
                                    lainnya
                                  </p>
                                )}
                              </>
                            ) : (
                              <p className="mt-1 text-sm text-white/65">
                                Tutor belum
                                menambahkan
                                titik temu
                                luring.
                              </p>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* STATS */}

                      <div className="mt-7 border-t border-white/[0.12] pt-6">
                        <div className="grid grid-cols-3 gap-4">
                          <div>
                            <p className="text-[9px] uppercase tracking-[0.17em] text-white/50">
                              Tarif
                            </p>

                            <p className="mt-2 text-sm font-medium text-white/80">
                              {formatPrice(
                                tutor.hourly_rate,
                              )}
                            </p>

                            <p className="mt-0.5 text-[10px] text-white/60">
                              per jam
                            </p>
                          </div>

                          <div>
                            <p className="text-[9px] uppercase tracking-[0.17em] text-white/50">
                              Rating
                            </p>

                            <p className="mt-2 text-sm font-medium text-white/80">
                              {rating >
                              0
                                ? rating.toFixed(
                                    1,
                                  )
                                : "Baru"}
                            </p>

                            <p className="mt-0.5 text-[10px] text-white/60">
                              {
                                reviewCount
                              }{" "}
                              ulasan
                            </p>
                          </div>

                          <div>
                            <p className="text-[9px] uppercase tracking-[0.17em] text-white/50">
                              Mode
                            </p>

                            <p className="mt-2 text-sm font-medium text-white/80">
                              {formatMode(
                                tutor.teaching_mode,
                              )}
                            </p>

                            <p className="mt-0.5 text-[10px] text-white/60">
                              {tutor.years_experience ??
                                0}{" "}
                              tahun
                              pengalaman
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* FOOTER */}

                      <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-2">
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              hasMeetingPoint
                                ? cardTheme.dot
                                : "bg-white/20"
                            }`}
                          />

                          <span className="text-[11px] text-white/70">
                            {hasMeetingPoint
                              ? "Ada titik temu luring"
                              : "Titik temu belum diatur"}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          {hasMeetingPoint && (
                            <button
                              type="button"
                              onClick={() => handleViewOnMap(tutor.id)}
                              className={`rounded-xl border px-4 py-3 text-xs font-medium transition hover:bg-white/[0.08] ${cardTheme.badge}`}
                            >
                              Lihat di peta
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              router.push(
                                `/tutor/${tutor.id}`,
                              )
                            }
                            className="rounded-xl border border-white/20 bg-white/[0.06] px-4 py-3 text-xs font-medium text-white/85 transition hover:border-white/40 hover:bg-white/[0.12]"
                          >
                            {tutor.isDemo ? "Profil demo" : "Lihat profil"}
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                },
              )}
            </section>
          )}

        {/* =================================================
            PRIVACY NOTE
        ================================================= */}

        <section className="mt-10 border-t border-white/[0.08] pt-6">
          <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-white/25">
                Privasi lokasi
              </p>

              <p className="mt-2 max-w-2xl text-xs leading-6 text-white/30">
                Naik Kelas hanya menampilkan lokasi
                pertemuan yang dipilih untuk
                sesi luring. Alamat pribadi atau
                tempat tinggal tutor tidak
                digunakan sebagai titik temu.
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                router.push(
                  "/dashboard",
                )
              }
              className="w-fit text-xs text-white/35 transition hover:text-white"
            >
              Kembali ke dashboard
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error) {
    return error.message;
  }

  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error
  ) {
    return String(error.message);
  }

  return "Terjadi kesalahan saat memuat data tutor.";
}

function isNetworkError(error: unknown) {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "object" && error !== null
        ? [
            "message" in error ? String(error.message ?? "") : "",
            "details" in error ? String(error.details ?? "") : "",
          ].join(" ")
        : String(error);

  return /failed to fetch|fetch failed|networkerror|load failed/i.test(
    message,
  );
}

function LocationIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      className="h-4 w-4"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 21s7-6.1 7-12a7 7 0 1 0-14 0c0 5.9 7 12 7 12Z"
      />

      <circle
        cx="12"
        cy="9"
        r="2.25"
      />
    </svg>
  );
}