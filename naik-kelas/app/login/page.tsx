"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { createClient } from "../../lib/supabase/client";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (loading) return;

    setErrorMessage("");

    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail || !password) {
      setErrorMessage("Email dan password wajib diisi.");
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();

      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (error) {
        const message = error.message.toLowerCase();

        if (message.includes("email not confirmed")) {
          setErrorMessage(
            "Email belum dikonfirmasi. Periksa email atau pengaturan konfirmasi email Supabase."
          );
        } else if (message.includes("invalid login credentials")) {
          setErrorMessage("Email atau password salah.");
        } else {
          setErrorMessage(`Login gagal: ${error.message}`);
        }

        return;
      }

      if (!data.user || !data.session) {
        setErrorMessage(
          "Sesi login belum terbentuk. Silakan coba login kembali."
        );
        return;
      }

      // Mengganti halaman setelah login berhasil.
      window.location.replace("/dashboard");
    } catch (error) {
      console.error("[Naik Kelas] Login gagal:", error);
      setErrorMessage(
        "Tidak dapat menghubungi layanan login. Periksa koneksi internet dan konfigurasi Supabase."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-10 text-white">
      <section className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-xl sm:p-8">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold tracking-tight">Naik Kelas</h1>
          <p className="mt-2 text-sm text-slate-400">
            Integrated Learning Marketplace
          </p>
          <h2 className="mt-6 text-xl font-semibold">Masuk ke akunmu</h2>
          <p className="mt-2 text-sm text-slate-400">
            Masukkan email dan password yang sudah terdaftar.
          </p>
        </div>

        <form onSubmit={handleLogin} method="post" className="space-y-5">
          <div>
            <label
              htmlFor="email"
              className="mb-2 block text-sm font-medium text-slate-200"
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
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 text-white outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-2 block text-sm font-medium text-slate-200"
            >
              Password
            </label>

            <div className="flex overflow-hidden rounded-lg border border-slate-700 bg-slate-800 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/30">
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Masukkan password"
                className="min-w-0 flex-1 bg-transparent px-4 py-3 text-white outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((current) => !current)}
                className="px-3 text-sm text-blue-300 hover:text-blue-200"
                aria-label={showPassword ? "Sembunyikan password" : "Lihat password"}
              >
                {showPassword ? "Sembunyikan" : "Lihat"}
              </button>
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200"
            >
              {errorMessage}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center rounded-lg bg-blue-600 px-4 py-3 font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Sedang masuk..." : "Masuk"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-400">
          Belum punya akun?{" "}
          <Link
            href="/register"
            className="font-semibold text-blue-300 hover:text-blue-200"
          >
            Daftar sekarang
          </Link>
        </p>
      </section>
    </main>
  );
}