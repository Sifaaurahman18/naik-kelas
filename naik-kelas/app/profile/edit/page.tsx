"use client";

import {
  FormEvent,
  useEffect,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Profile = {
  full_name: string;
  phone: string;
  university: string;
  study_program: string;
  semester: string;
  bio: string;
  location_name: string;
};

export default function EditProfilePage() {
  const router = useRouter();
  const supabase = createClient();

  const [email, setEmail] = useState("");

  const [profile, setProfile] = useState<Profile>({
    full_name: "",
    phone: "",
    university: "",
    study_program: "",
    semester: "",
    bio: "",
    location_name: "",
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    async function loadProfile() {
      setError("");

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/login");
        return;
      }

      setEmail(user.email ?? "");

      const { data, error: profileError } =
        await supabase
          .from("profiles")
          .select(
            "full_name, phone, university, study_program, semester, bio, location_name",
          )
          .eq("id", user.id)
          .maybeSingle();

      if (profileError) {
        setError(profileError.message);
        setLoading(false);
        return;
      }

      if (data) {
        setProfile({
          full_name: data.full_name ?? "",
          phone: data.phone ?? "",
          university: data.university ?? "",
          study_program: data.study_program ?? "",
          semester: data.semester
            ? String(data.semester)
            : "",
          bio: data.bio ?? "",
          location_name: data.location_name ?? "",
        });
      }

      setLoading(false);
    }

    loadProfile();
  }, [router, supabase]);

  function updateField(
    field: keyof Profile,
    value: string,
  ) {
    setProfile((current) => ({
      ...current,
      [field]: value,
    }));
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!profile.full_name.trim()) {
      setError("Nama lengkap wajib diisi.");
      return;
    }

    const semesterNumber = profile.semester
      ? Number(profile.semester)
      : null;

    if (
      semesterNumber !== null &&
      (!Number.isInteger(semesterNumber) ||
        semesterNumber < 1 ||
        semesterNumber > 20)
    ) {
      setError(
        "Semester harus berupa angka 1 sampai 20.",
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

    const { error: updateError } =
      await supabase
        .from("profiles")
        .update({
          full_name: profile.full_name.trim(),
          phone: profile.phone.trim() || null,
          university:
            profile.university.trim() || null,
          study_program:
            profile.study_program.trim() || null,
          semester: semesterNumber,
          bio: profile.bio.trim() || null,
          location_name:
            profile.location_name.trim() || null,
        })
        .eq("id", user.id);

    setSaving(false);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    setSuccess("Profil berhasil diperbarui.");

    setTimeout(() => {
      router.push("/profile");
      router.refresh();
    }, 700);
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
        <p className="text-slate-400">
          Memuat profil...
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-10 text-white">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8">
          <button
            type="button"
            onClick={() => router.push("/profile")}
            className="text-sm text-cyan-400 transition hover:text-cyan-300"
          >
            ← Kembali ke Profil
          </button>

          <h1 className="mt-4 text-3xl font-bold">
            Edit Profil
          </h1>

          <p className="mt-2 text-slate-400">
            Lengkapi informasi agar pengalaman
            menggunakan Naik Kelas lebih baik.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-800 bg-slate-900 p-6 sm:p-8"
        >
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField
              label="Nama lengkap"
              value={profile.full_name}
              onChange={(value) =>
                updateField("full_name", value)
              }
              placeholder="Nama lengkap"
              required
              disabled={saving}
            />

            <div>
              <label
                htmlFor="email"
                className="mb-2 block text-sm font-medium text-slate-200"
              >
                Email
              </label>

              <input
                id="email"
                type="email"
                value={email}
                disabled
                className="w-full rounded-xl border border-slate-800 bg-slate-950 px-4 py-3 text-slate-500"
              />

              <p className="mt-2 text-xs text-slate-500">
                Email dikelola oleh sistem autentikasi.
              </p>
            </div>

            <FormField
              label="Nomor HP"
              value={profile.phone}
              onChange={(value) =>
                updateField("phone", value)
              }
              placeholder="08xxxxxxxxxx"
              disabled={saving}
            />

            <FormField
              label="Universitas"
              value={profile.university}
              onChange={(value) =>
                updateField("university", value)
              }
              placeholder="Nama universitas"
              disabled={saving}
            />

            <FormField
              label="Program Studi"
              value={profile.study_program}
              onChange={(value) =>
                updateField("study_program", value)
              }
              placeholder="Contoh: Sains Data"
              disabled={saving}
            />

            <div>
              <label
                htmlFor="semester"
                className="mb-2 block text-sm font-medium text-slate-200"
              >
                Semester
              </label>

              <select
                id="semester"
                value={profile.semester}
                onChange={(event) =>
                  updateField(
                    "semester",
                    event.target.value,
                  )
                }
                disabled={saving}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none transition focus:border-cyan-400"
              >
                <option value="">
                  Pilih semester
                </option>

                {Array.from(
                  { length: 12 },
                  (_, index) => index + 1,
                ).map((semester) => (
                  <option
                    key={semester}
                    value={semester}
                  >
                    Semester {semester}
                  </option>
                ))}
              </select>
            </div>

            <FormField
              label="Lokasi umum"
              value={profile.location_name}
              onChange={(value) =>
                updateField(
                  "location_name",
                  value,
                )
              }
              placeholder="Contoh: Pekalongan"
              disabled={saving}
            />
          </div>

          <div className="mt-5">
            <label
              htmlFor="bio"
              className="mb-2 block text-sm font-medium text-slate-200"
            >
              Bio
            </label>

            <textarea
              id="bio"
              value={profile.bio}
              onChange={(event) =>
                updateField("bio", event.target.value)
              }
              placeholder="Ceritakan sedikit tentang dirimu..."
              rows={5}
              disabled={saving}
              className="w-full resize-none rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none transition focus:border-cyan-400"
            />
          </div>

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

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-cyan-500 px-6 py-3 font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving
                ? "Menyimpan..."
                : "Simpan Perubahan"}
            </button>

            <button
              type="button"
              onClick={() => router.push("/profile")}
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

function FormField({
  label,
  value,
  onChange,
  placeholder,
  required = false,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
}) {
  return (
    <div>
      <label className="mb-2 block text-sm font-medium text-slate-200">
        {label}

        {required && (
          <span className="ml-1 text-cyan-400">
            *
          </span>
        )}
      </label>

      <input
        type="text"
        value={value}
        onChange={(event) =>
          onChange(event.target.value)
        }
        placeholder={placeholder}
        required={required}
        disabled={disabled}
        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none transition focus:border-cyan-400 disabled:opacity-60"
      />
    </div>
  );
}