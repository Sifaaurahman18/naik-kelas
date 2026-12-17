"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "../../lib/supabase/client";

type RegistrationRole = "learner" | "tutor" | "learning_provider";

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
          <p className="text-sm text-slate-400">Memuat formulir pendaftaran...</p>
        </main>
      }
    >
      <RegisterForm />
    </Suspense>
  );
}

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState<RegistrationRole>(() => {
    const requestedRole = searchParams.get("role");
    return requestedRole === "tutor" || requestedRole === "learning_provider"
      ? requestedRole
      : "learner";
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  async function handleRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (loading) return;

    setErrorMessage("");
    setSuccessMessage("");

    const cleanName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanName || !cleanEmail || !password || !confirmPassword) {
      setErrorMessage("Semua kolom wajib diisi.");
      return;
    }

    if (password.length < 6) {
      setErrorMessage("Password minimal 6 karakter.");
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage("Konfirmasi password tidak sama.");
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();

      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password: password,
        options: {
          data: {
            full_name: cleanName,
            role: role,
          },
        },
      });

      if (error) {
        setErrorMessage("Pendaftaran gagal: " + error.message);
        return;
      }

      if (data.session && data.user) {
        router.replace(
          role === "learning_provider" ? "/program/kelola" : "/dashboard",
        );
        router.refresh();
        return;
      }

      setSuccessMessage(
        role === "learning_provider"
          ? "Pendaftaran berhasil. Periksa email untuk konfirmasi akun, lalu masuk untuk mengelola program."
          : "Pendaftaran berhasil. Periksa email untuk konfirmasi akun sebelum login.",
      );
    } catch (error) {
      console.error("[Naik Kelas] Kesalahan pendaftaran:", error);
      setErrorMessage(
        "Pendaftaran gagal diproses. Periksa koneksi internet dan konfigurasi Supabase."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-10 text-white">
      <section className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-xl sm:p-8">
        <div className="mb-7 text-center">
          <h1 className="text-3xl font-bold">Naik Kelas</h1>
          <p className="mt-2 text-sm text-slate-400">
            Integrated Learning Marketplace
          </p>
          <h2 className="mt-6 text-xl font-semibold">
            Buat Akun Baru
          </h2>
          <p className="mt-2 text-sm text-slate-400">
            Lengkapi data berikut untuk mendaftar.
          </p>
        </div>

        <form onSubmit={handleRegister} className="space-y-4">
          <div>
            <label
              htmlFor="fullName"
              className="mb-2 block text-sm font-medium"
            >
              Nama lengkap
            </label>
            <input
              id="fullName"
              name="fullName"
              type="text"
              autoComplete="name"
              required
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              placeholder="Masukkan nama lengkap"
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label
              htmlFor="email"
              className="mb-2 block text-sm font-medium"
            >
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="nama@email.com"
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label
              htmlFor="role"
              className="mb-2 block text-sm font-medium"
            >
              Daftar sebagai
            </label>
            <select
              id="role"
              name="role"
              value={role}
              onChange={(event) =>
                setRole(event.target.value as RegistrationRole)
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 outline-none focus:border-blue-500"
            >
              <option value="learner">Learner / Peserta Belajar</option>
              <option value="tutor">Tutor / Pengajar / Praktisi</option>
              <option value="learning_provider">
                Learning Provider / Penyedia Program
              </option>
            </select>
            <p className="mt-2 text-xs leading-5 text-slate-400">
              {role === "learning_provider"
                ? "Learning Provider dapat menerbitkan workshop, pelatihan, bootcamp, dan program pengembangan karier."
                : "Kamu tetap dapat mengaktifkan peran lain setelah akun dibuat."}
            </p>
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-2 block text-sm font-medium"
            >
              Password
            </label>
            <div className="flex overflow-hidden rounded-lg border border-slate-700 bg-slate-800">
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                minLength={6}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Minimal 6 karakter"
                className="min-w-0 flex-1 bg-transparent px-4 py-3 outline-none"
              />
              <button
                type="button"
                onClick={() =>
                  setShowPassword((current) => !current)
                }
                className="px-3 text-sm text-blue-300"
              >
                {showPassword ? "Sembunyikan" : "Lihat"}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="confirmPassword"
              className="mb-2 block text-sm font-medium"
            >
              Konfirmasi password
            </label>
            <input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              minLength={6}
              required
              value={confirmPassword}
              onChange={(event) =>
                setConfirmPassword(event.target.value)
              }
              placeholder="Ulangi password"
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 outline-none focus:border-blue-500"
            />
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200"
            >
              {errorMessage}
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              className="rounded-lg border border-green-500/40 bg-green-500/10 p-3 text-sm text-green-200"
            >
              {successMessage}
              <p className="mt-3">
                <Link
                  href="/login"
                  className="font-semibold underline"
                >
                  Ke halaman login
                </Link>
              </p>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-blue-600 px-4 py-3 font-semibold hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Sedang mendaftar..." : "Daftar"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-400">
          Sudah punya akun?{" "}
          <Link
            href="/login"
            className="font-semibold text-blue-300"
          >
            Masuk sekarang
          </Link>
        </p>
      </section>
    </main>
  );
}