"use client";

import {
  FormEvent,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "../../lib/supabase/client";

type Profile = {
  id: string;
  full_name: string;
  avatar_url: string | null;
  phone: string | null;
  university: string | null;
  study_program: string | null;
  semester: number | null;
  bio: string | null;
  location_name: string | null;
  account_status: string | null;
};

export default function ProfilePage() {
  const router = useRouter();

  const [profile, setProfile] =
    useState<Profile | null>(null);

  const [email, setEmail] = useState("");

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [university, setUniversity] = useState("");
  const [studyProgram, setStudyProgram] = useState("");
  const [semester, setSemester] = useState("");
  const [locationName, setLocationName] = useState("");
  const [bio, setBio] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [editing, setEditing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    async function loadProfile() {
      const supabase = createClient();

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        router.replace("/login");
        return;
      }

      setEmail(user.email ?? "");

      const { data, error } = await supabase
        .from("profiles")
        .select(`
          id,
          full_name,
          avatar_url,
          phone,
          university,
          study_program,
          semester,
          bio,
          location_name,
          account_status
        `)
        .eq("id", user.id)
        .single();

      if (error) {
        console.error(
          "Profile load error:",
          error
        );

        setErrorMessage(
          "Profil belum dapat dimuat."
        );

        setLoading(false);
        return;
      }

      setProfile(data);

      setFullName(data.full_name ?? "");
      setPhone(data.phone ?? "");
      setUniversity(data.university ?? "");
      setStudyProgram(data.study_program ?? "");

      setSemester(
        data.semester !== null
          ? String(data.semester)
          : ""
      );

      setLocationName(
        data.location_name ?? ""
      );

      setBio(data.bio ?? "");

      setLoading(false);
    }

    loadProfile();
  }, [router]);

  async function handleSave(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setSaving(true);
    setErrorMessage("");

    const supabase = createClient();

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      router.replace("/login");
      return;
    }

    const trimmedName = fullName.trim();
    const trimmedPhone = phone.trim();
    const trimmedUniversity =
      university.trim();
    const trimmedStudyProgram =
      studyProgram.trim();
    const trimmedLocation =
      locationName.trim();
    const trimmedBio = bio.trim();

    if (!trimmedName) {
      setErrorMessage(
        "Nama lengkap wajib diisi."
      );

      setSaving(false);
      return;
    }

    const semesterNumber =
      semester.trim() === ""
        ? null
        : Number(semester);

    if (
      semesterNumber !== null &&
      (!Number.isInteger(semesterNumber) ||
        semesterNumber < 1 ||
        semesterNumber > 20)
    ) {
      setErrorMessage(
        "Semester harus berupa angka antara 1 sampai 20."
      );

      setSaving(false);
      return;
    }

    const { data, error } = await supabase
      .from("profiles")
      .update({
        full_name: trimmedName,
        phone: trimmedPhone || null,
        university:
          trimmedUniversity || null,
        study_program:
          trimmedStudyProgram || null,
        semester: semesterNumber,
        location_name:
          trimmedLocation || null,
        bio: trimmedBio || null,
        updated_at:
          new Date().toISOString(),
      })
      .eq("id", user.id)
      .select(`
        id,
        full_name,
        avatar_url,
        phone,
        university,
        study_program,
        semester,
        bio,
        location_name,
        account_status
      `)
      .single();

    if (error) {
      console.error(
        "Profile update error:",
        error
      );

      setErrorMessage(
        "Profil belum dapat disimpan. Periksa izin database."
      );

      setSaving(false);
      return;
    }

    /*
     * Update local profile state
     * dengan data terbaru dari Supabase.
     */
    setProfile(data);

    setFullName(data.full_name ?? "");
    setPhone(data.phone ?? "");
    setUniversity(data.university ?? "");
    setStudyProgram(
      data.study_program ?? ""
    );

    setSemester(
      data.semester !== null
        ? String(data.semester)
        : ""
    );

    setLocationName(
      data.location_name ?? ""
    );

    setBio(data.bio ?? "");

    /*
     * Inilah bagian penting:
     *
     * Setelah berhasil disimpan,
     * form ditutup dan kembali ke
     * profile view.
     */
    setEditing(false);

    setSaving(false);
  }

  function handleCancelEdit() {
    if (!profile) return;

    /*
     * Kembalikan form ke data terakhir
     * yang benar-benar tersimpan.
     */
    setFullName(profile.full_name ?? "");
    setPhone(profile.phone ?? "");
    setUniversity(
      profile.university ?? ""
    );
    setStudyProgram(
      profile.study_program ?? ""
    );

    setSemester(
      profile.semester !== null
        ? String(profile.semester)
        : ""
    );

    setLocationName(
      profile.location_name ?? ""
    );

    setBio(profile.bio ?? "");

    setErrorMessage("");
    setEditing(false);
  }

  const initials = useMemo(() => {
    const words = fullName
      .trim()
      .split(/\s+/)
      .filter(Boolean);

    if (words.length === 0) {
      return "B";
    }

    if (words.length === 1) {
      return words[0]
        .charAt(0)
        .toUpperCase();
    }

    return (
      words[0].charAt(0) +
      words[words.length - 1].charAt(0)
    ).toUpperCase();
  }, [fullName]);

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#11120f] text-[#f4f0e8]">
        <div className="text-center">
          <div className="mx-auto h-7 w-7 animate-spin rounded-full border border-white/10 border-t-[#a99af7]" />

          <p className="mt-4 text-sm text-[#77776f]">
            Membuka profil...
          </p>
        </div>
      </main>
    );
  }

  if (!profile) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#11120f] px-6 text-[#f4f0e8]">
        <div className="w-full max-w-md rounded-[24px] border border-white/[0.08] bg-[#191a16] p-8">
          <p className="text-sm text-[#df927d]">
            Profil tidak tersedia
          </p>

          <h1 className="mt-3 text-2xl font-semibold tracking-tight">
            Data profil belum ditemukan.
          </h1>

          <p className="mt-3 text-sm leading-6 text-[#77776f]">
            {errorMessage ||
              "Coba kembali ke dashboard dan buka profil lagi."}
          </p>

          <Link
            href="/dashboard"
            className="mt-7 inline-flex rounded-xl bg-[#f4f0e8] px-5 py-3 text-sm font-semibold text-[#11120f] transition hover:bg-white"
          >
            Kembali ke beranda
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#11120f] text-[#f4f0e8]">
      {/* Ambient background */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -right-48 -top-48 h-[560px] w-[560px] rounded-full bg-[#7164c8]/[0.06] blur-3xl" />

        <div className="absolute -bottom-56 -left-48 h-[560px] w-[560px] rounded-full bg-[#d98e73]/[0.035] blur-3xl" />
      </div>

      {/* Navigation */}
      <header className="relative z-20 border-b border-white/[0.065]">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-5 sm:px-8">
          <Link
            href="/dashboard"
            className="group flex items-center gap-3"
          >
            <span className="font-editorial text-[21px] italic tracking-[-0.04em] text-[#f4f0e8]">
              Be
            </span>

            <span className="h-4 w-px bg-white/15" />

            <span className="text-[15px] font-medium tracking-[-0.02em] text-[#aaa79f]">
              OL
            </span>
          </Link>

          <nav className="hidden items-center gap-8 md:flex">
            <Link
              href="/dashboard"
              className="text-sm text-[#77776f] transition hover:text-[#f4f0e8]"
            >
              Beranda
            </Link>

            <Link
              href="/cari-tutor"
              className="text-sm text-[#77776f] transition hover:text-[#f4f0e8]"
            >
              Cari pembelajaran
            </Link>

            <Link
              href="/booking"
              className="text-sm text-[#77776f] transition hover:text-[#f4f0e8]"
            >
              Booking
            </Link>

            <Link
              href="/profile"
              className="text-sm font-medium text-[#f4f0e8]"
            >
              Profil
            </Link>
          </nav>

          <Link
            href="/dashboard"
            className="text-sm text-[#77776f] transition hover:text-[#f4f0e8]"
          >
            Kembali
          </Link>
        </div>
      </header>

      {/* Content */}
      <div className="relative z-10 mx-auto max-w-6xl px-5 py-10 sm:px-8 lg:py-16">
        {editing ? (
          <EditProfileView
            email={email}
            fullName={fullName}
            phone={phone}
            university={university}
            studyProgram={studyProgram}
            semester={semester}
            locationName={locationName}
            bio={bio}
            saving={saving}
            errorMessage={errorMessage}
            onFullNameChange={setFullName}
            onPhoneChange={setPhone}
            onUniversityChange={
              setUniversity
            }
            onStudyProgramChange={
              setStudyProgram
            }
            onSemesterChange={setSemester}
            onLocationChange={
              setLocationName
            }
            onBioChange={setBio}
            onCancel={handleCancelEdit}
            onSubmit={handleSave}
          />
        ) : (
          <ProfileView
            profile={profile}
            email={email}
            initials={initials}
            onEdit={() => {
              setErrorMessage("");
              setEditing(true);
            }}
          />
        )}
      </div>
    </main>
  );
}

/* =====================================================
   PROFILE VIEW
===================================================== */

function ProfileView({
  profile,
  email,
  initials,
  onEdit,
}: {
  profile: Profile;
  email: string;
  initials: string;
  onEdit: () => void;
}) {
  return (
    <>
      {/* Header */}
      <section className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
        <div>
          <p className="text-sm font-medium text-[#a99af7]">
            Account
          </p>

          <h1 className="font-editorial mt-4 text-[clamp(2.8rem,6vw,5rem)] font-medium leading-[0.98] tracking-[-0.045em]">
            Profil saya.
          </h1>

          <p className="mt-6 max-w-xl text-[15px] leading-7 text-[#77776f]">
            Informasi yang kamu gunakan di Naik Kelas.
          </p>
        </div>

        <button
          type="button"
          onClick={onEdit}
          className="w-fit rounded-xl bg-[#f0e9dc] px-5 py-3 text-sm font-semibold text-[#171712] transition hover:bg-white"
        >
          Edit profil
        </button>
      </section>

      {/* Main profile */}
      <section className="mt-14 grid gap-5 lg:grid-cols-[280px_1fr]">
        {/* Identity */}
        <div className="rounded-[24px] border border-white/[0.07] bg-[#191a16] p-7">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#e9e2d4] font-editorial text-2xl font-medium text-[#28261f]">
            {initials}
          </div>

          <h2 className="mt-6 text-2xl font-semibold tracking-[-0.035em] text-[#eee9df]">
            {profile.full_name ||
              "Pengguna Naik Kelas"}
          </h2>

          <p className="mt-2 break-all text-sm leading-6 text-[#666760]">
            {email}
          </p>

          <div className="mt-7 border-t border-white/[0.07] pt-6">
            <p className="text-[10px] uppercase tracking-[0.18em] text-[#55564f]">
              Status akun
            </p>

            <div className="mt-3 flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[#9ebf98]" />

              <span className="text-sm text-[#aaa79f]">
                {profile.account_status ||
                  "Aktif"}
              </span>
            </div>
          </div>
        </div>

        {/* Information */}
        <div className="rounded-[24px] border border-white/[0.07] bg-[#191a16]">
          <div className="border-b border-white/[0.07] px-6 py-6 sm:px-8">
            <p className="text-[10px] uppercase tracking-[0.18em] text-[#55564f]">
              Informasi
            </p>

            <h2 className="mt-2 text-xl font-semibold tracking-[-0.025em]">
              Tentang kamu
            </h2>
          </div>

          <div className="grid sm:grid-cols-2">
            <ProfileInfo
              label="Universitas"
              value={
                profile.university ||
                "Belum diisi"
              }
            />

            <ProfileInfo
              label="Program studi"
              value={
                profile.study_program ||
                "Belum diisi"
              }
            />

            <ProfileInfo
              label="Semester"
              value={
                profile.semester
                  ? `Semester ${profile.semester}`
                  : "Belum diisi"
              }
            />

            <ProfileInfo
              label="Area domisili"
              value={
                profile.location_name ||
                "Belum diisi"
              }
            />

            <ProfileInfo
              label="WhatsApp"
              value={
                profile.phone ||
                "Belum diisi"
              }
            />

            <ProfileInfo
              label="Email"
              value={email}
            />
          </div>
        </div>
      </section>

      {/* Bio */}
      <section className="mt-5 rounded-[24px] border border-white/[0.07] bg-[#191a16] p-7 sm:p-8">
        <p className="text-[10px] uppercase tracking-[0.18em] text-[#55564f]">
          Tentang saya
        </p>

        {profile.bio ? (
          <p className="mt-5 max-w-3xl text-[15px] leading-8 text-[#aaa79f]">
            {profile.bio}
          </p>
        ) : (
          <div className="mt-5">
            <p className="text-sm text-[#5d5e57]">
              Belum ada bio.
            </p>

            <button
              type="button"
              onClick={onEdit}
              className="mt-4 text-sm font-medium text-[#a99af7] transition hover:text-[#c2b9ff]"
            >
              Tambahkan bio
            </button>
          </div>
        )}
      </section>

      {/* Footer note */}
      <section className="mt-16 border-t border-white/[0.07] pt-7">
        <p className="max-w-xl text-xs leading-6 text-[#55564f]">
          Profil yang lengkap membantu kamu mendapatkan
          pengalaman yang lebih relevan saat menggunakan
          Naik Kelas.
        </p>
      </section>
    </>
  );
}

/* =====================================================
   PROFILE INFO
===================================================== */

function ProfileInfo({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="border-b border-white/[0.06] px-6 py-6 last:border-b-0 sm:px-8">
      <p className="text-[10px] uppercase tracking-[0.16em] text-[#55564f]">
        {label}
      </p>

      <p className="mt-3 text-sm leading-6 text-[#c4c0b7]">
        {value}
      </p>
    </div>
  );
}

/* =====================================================
   EDIT PROFILE
===================================================== */

function EditProfileView({
  email,
  fullName,
  phone,
  university,
  studyProgram,
  semester,
  locationName,
  bio,
  saving,
  errorMessage,
  onFullNameChange,
  onPhoneChange,
  onUniversityChange,
  onStudyProgramChange,
  onSemesterChange,
  onLocationChange,
  onBioChange,
  onCancel,
  onSubmit,
}: {
  email: string;
  fullName: string;
  phone: string;
  university: string;
  studyProgram: string;
  semester: string;
  locationName: string;
  bio: string;
  saving: boolean;
  errorMessage: string;
  onFullNameChange: (
    value: string
  ) => void;
  onPhoneChange: (
    value: string
  ) => void;
  onUniversityChange: (
    value: string
  ) => void;
  onStudyProgramChange: (
    value: string
  ) => void;
  onSemesterChange: (
    value: string
  ) => void;
  onLocationChange: (
    value: string
  ) => void;
  onBioChange: (
    value: string
  ) => void;
  onCancel: () => void;
  onSubmit: (
    event: FormEvent<HTMLFormElement>
  ) => void;
}) {
  return (
    <>
      {/* Edit header */}
      <section className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
        <div>
          <p className="text-sm font-medium text-[#a99af7]">
            Account
          </p>

          <h1 className="font-editorial mt-4 text-[clamp(2.8rem,6vw,5rem)] font-medium leading-[0.98] tracking-[-0.045em]">
            Edit profil.
          </h1>

          <p className="mt-6 max-w-xl text-[15px] leading-7 text-[#77776f]">
            Perbarui informasi yang ingin kamu tampilkan
            di Naik Kelas.
          </p>
        </div>

        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="w-fit text-sm text-[#77776f] transition hover:text-[#f4f0e8] disabled:opacity-50"
        >
          Batal
        </button>
      </section>

      {/* Form */}
      <form
        onSubmit={onSubmit}
        className="mt-14 overflow-hidden rounded-[24px] border border-white/[0.07] bg-[#191a16]"
      >
        {/* Basic */}
        <div className="border-b border-white/[0.07] px-6 py-6 sm:px-8">
          <p className="text-[10px] uppercase tracking-[0.18em] text-[#55564f]">
            Informasi dasar
          </p>

          <h2 className="mt-2 text-xl font-semibold tracking-[-0.025em]">
            Tentang kamu
          </h2>
        </div>

        <div className="space-y-8 p-6 sm:p-8">
          <Field
            label="Nama lengkap"
            htmlFor="fullName"
            hint="Nama yang akan ditampilkan di Naik Kelas."
          >
            <input
              id="fullName"
              type="text"
              value={fullName}
              onChange={(event) =>
                onFullNameChange(
                  event.target.value
                )
              }
              placeholder="Nama lengkap"
              required
              className={inputClass}
            />
          </Field>

          <Field
            label="Email"
            htmlFor="email"
            hint="Email akun tidak dapat diubah dari halaman ini."
          >
            <input
              id="email"
              type="email"
              value={email}
              disabled
              className={`${inputClass} cursor-not-allowed bg-white/[0.025] text-[#5d5e57]`}
            />
          </Field>

          <Field
            label="Nomor WhatsApp"
            htmlFor="phone"
            hint="Digunakan untuk kebutuhan komunikasi terkait sesi belajar."
          >
            <input
              id="phone"
              type="tel"
              value={phone}
              onChange={(event) =>
                onPhoneChange(
                  event.target.value
                )
              }
              placeholder="08xxxxxxxxxx"
              className={inputClass}
            />
          </Field>

          {/* Education */}
          <div className="border-t border-white/[0.06] pt-8">
            <p className="mb-6 text-[10px] uppercase tracking-[0.18em] text-[#55564f]">
              Pendidikan
            </p>

            <div className="grid gap-7 sm:grid-cols-2">
              <Field
                label="Universitas"
                htmlFor="university"
              >
                <input
                  id="university"
                  type="text"
                  value={university}
                  onChange={(event) =>
                    onUniversityChange(
                      event.target.value
                    )
                  }
                  placeholder="Nama universitas"
                  className={inputClass}
                />
              </Field>

              <Field
                label="Program studi"
                htmlFor="studyProgram"
              >
                <input
                  id="studyProgram"
                  type="text"
                  value={studyProgram}
                  onChange={(event) =>
                    onStudyProgramChange(
                      event.target.value
                    )
                  }
                  placeholder="Contoh: Informatika"
                  className={inputClass}
                />
              </Field>
            </div>

            <div className="mt-7 max-w-[240px]">
              <Field
                label="Semester"
                htmlFor="semester"
              >
                <select
                  id="semester"
                  value={semester}
                  onChange={(event) =>
                    onSemesterChange(
                      event.target.value
                    )
                  }
                  className={inputClass}
                >
                  <option value="">
                    Pilih semester
                  </option>

                  {Array.from(
                    { length: 14 },
                    (_, index) => index + 1
                  ).map((item) => (
                    <option
                      key={item}
                      value={item}
                    >
                      Semester {item}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </div>

          {/* Location */}
          <div className="border-t border-white/[0.06] pt-8">
            <p className="mb-6 text-[10px] uppercase tracking-[0.18em] text-[#55564f]">
              Lokasi
            </p>

            <Field
              label="Area domisili"
              htmlFor="locationName"
              hint="Gunakan area umum, bukan alamat rumah lengkap."
            >
              <input
                id="locationName"
                type="text"
                value={locationName}
                onChange={(event) =>
                  onLocationChange(
                    event.target.value
                  )
                }
                placeholder="Contoh: Ungaran / Semarang"
                className={inputClass}
              />
            </Field>
          </div>

          {/* Bio */}
          <div className="border-t border-white/[0.06] pt-8">
            <p className="mb-6 text-[10px] uppercase tracking-[0.18em] text-[#55564f]">
              Tentang saya
            </p>

            <Field
              label="Bio"
              htmlFor="bio"
              hint="Ceritakan sedikit tentang minat, pengalaman, atau hal yang sedang kamu pelajari."
            >
              <textarea
                id="bio"
                value={bio}
                onChange={(event) =>
                  onBioChange(
                    event.target.value
                  )
                }
                rows={6}
                maxLength={500}
                placeholder="Contoh: Saya ingin mendalami web development, UI/UX, dan persiapan karier teknologi..."
                className={`${inputClass} resize-none leading-7`}
              />

              <div className="mt-2 text-right text-xs text-[#4f504a]">
                {bio.length}/500
              </div>
            </Field>
          </div>

          {/* Error */}
          {errorMessage && (
            <div className="rounded-xl border border-[#df927d]/20 bg-[#df927d]/[0.05] px-4 py-3 text-sm leading-6 text-[#dfaa99]">
              {errorMessage}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-col gap-4 border-t border-white/[0.07] px-6 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="text-sm text-[#666760] transition hover:text-[#f4f0e8] disabled:opacity-50"
          >
            Batalkan perubahan
          </button>

          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[#f0e9dc] px-6 py-3 text-sm font-semibold text-[#171712] transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving
              ? "Menyimpan..."
              : "Simpan perubahan"}
          </button>
        </div>
      </form>
    </>
  );
}

/* =====================================================
   FIELD
===================================================== */

function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label
        htmlFor={htmlFor}
        className="mb-2 block text-sm font-medium text-[#d8d4ca]"
      >
        {label}
      </label>

      {children}

      {hint && (
        <p className="mt-2 text-xs leading-5 text-[#55564f]">
          {hint}
        </p>
      )}
    </div>
  );
}

/* =====================================================
   INPUT STYLE
===================================================== */

const inputClass =
  "w-full rounded-xl border border-white/[0.09] bg-[#11120f] px-4 py-3 text-sm text-[#eee9df] outline-none transition placeholder:text-[#494a44] focus:border-[#a99af7]/50 focus:bg-[#141510] focus:ring-2 focus:ring-[#a99af7]/[0.06]";