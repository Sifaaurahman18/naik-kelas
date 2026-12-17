"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { createClient } from "../../../lib/supabase/client";

type Tutor = {
  id: string;
  verification_status: string;
};

type TutorService = {
  id: string;
  title: string;
  description: string | null;
  service_type: string;
  method: string;
  duration_minutes: number;
  price: number;
  max_participants: number;
  is_active: boolean;
  created_at: string;
};

type ServiceForm = {
  title: string;
  description: string;
  service_type: string;
  method: string;
  duration_minutes: string;
  price: string;
  max_participants: string;
};

const INITIAL_FORM: ServiceForm = {
  title: "",
  description: "",
  service_type: "one_time",
  method: "online",
  duration_minutes: "60",
  price: "",
  max_participants: "1",
};

const SERVICE_TYPES = [
  { value: "one_time", label: "Sesi privat" },
  { value: "learning_bundle", label: "Paket belajar" },
  { value: "custom_learning", label: "Program kustom" },
  { value: "group_learning", label: "Kelas kelompok" },
  { value: "intensive_learning", label: "Kelas intensif" },
  { value: "skill_learning", label: "Pelatihan keterampilan" },
];

const METHODS = [
  { value: "online", label: "Online" },
  { value: "offline", label: "Tatap muka" },
  { value: "hybrid", label: "Online atau tatap muka" },
];

function formatPrice(price: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(price);
}

export default function TutorServicesPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [tutor, setTutor] = useState<Tutor | null>(null);
  const [services, setServices] = useState<TutorService[]>([]);
  const [locationName, setLocationName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ServiceForm>(INITIAL_FORM);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const loadData = useCallback(async () => {
    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) {
        throw userError;
      }

      if (!user) {
        router.replace("/login");
        return;
      }

      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("location_name")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError) {
        throw profileError;
      }

      setLocationName(profileData?.location_name ?? "");

      const { data: tutorData, error: tutorError } = await supabase
        .from("tutor_profiles")
        .select("id, verification_status")
        .eq("user_id", user.id)
        .maybeSingle();

      if (tutorError) {
        throw tutorError;
      }

      setTutor(tutorData);

      if (!tutorData || tutorData.verification_status !== "approved") {
        setServices([]);
        return;
      }

      const { data: serviceData, error: serviceError } = await supabase
        .from("tutor_services")
        .select(
          "id, title, description, service_type, method, duration_minutes, price, max_participants, is_active, created_at",
        )
        .eq("tutor_id", tutorData.id)
        .order("created_at", { ascending: false });

      if (serviceError) {
        throw serviceError;
      }

      setServices(serviceData ?? []);
    } catch (error) {
      console.error("Gagal memuat paket tutor:", error);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Paket belajar gagal dimuat.",
      );
    } finally {
      setLoading(false);
    }
  }, [router, supabase]);

  useEffect(() => {
    void Promise.resolve().then(loadData);
  }, [loadData]);

  function resetForm() {
    setEditingId(null);
    setForm(INITIAL_FORM);
  }

  function editService(service: TutorService) {
    setEditingId(service.id);
    setForm({
      title: service.title,
      description: service.description ?? "",
      service_type: service.service_type,
      method: service.method,
      duration_minutes: String(service.duration_minutes),
      price: String(service.price),
      max_participants: String(service.max_participants),
    });
    setErrorMessage("");
    setSuccessMessage("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    if (!tutor || tutor.verification_status !== "approved") {
      setErrorMessage("Paket hanya dapat dikelola oleh tutor yang sudah disetujui.");
      return;
    }

    const duration = Number(form.duration_minutes);
    const price = Number(form.price);
    const participants = Number(form.max_participants);

    if (!form.title.trim()) {
      setErrorMessage("Nama kelas wajib diisi.");
      return;
    }

    if (!Number.isInteger(duration) || duration <= 0) {
      setErrorMessage("Durasi harus berupa bilangan bulat lebih dari 0 menit.");
      return;
    }

    if (!Number.isFinite(price) || price < 0) {
      setErrorMessage("Harga harus berupa angka nol atau lebih.");
      return;
    }

    if (!Number.isInteger(participants) || participants <= 0) {
      setErrorMessage("Jumlah peserta harus berupa bilangan bulat lebih dari 0.");
      return;
    }

    setSaving(true);

    const serviceValues = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      service_type: form.service_type,
      method: form.method,
      duration_minutes: duration,
      price,
      max_participants: participants,
    };

    try {
      const result = editingId
        ? await supabase
            .from("tutor_services")
            .update(serviceValues)
            .eq("id", editingId)
            .eq("tutor_id", tutor.id)
        : await supabase
            .from("tutor_services")
            .insert({ ...serviceValues, tutor_id: tutor.id });

      if (result.error) {
        setErrorMessage(result.error.message);
        return;
      }

      setSuccessMessage(
        editingId ? "Paket belajar berhasil diperbarui." : "Kelas berhasil ditambahkan.",
      );
      resetForm();
      await loadData();
    } catch (error) {
      console.error("Gagal menyimpan paket tutor:", error);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Paket belajar gagal disimpan.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function toggleService(service: TutorService) {
    setErrorMessage("");
    setSuccessMessage("");

    try {
      const { error } = await supabase
        .from("tutor_services")
        .update({ is_active: !service.is_active })
        .eq("id", service.id);

      if (error) {
        setErrorMessage(error.message);
        return;
      }

      setServices((current) =>
        current.map((item) =>
          item.id === service.id
            ? { ...item, is_active: !service.is_active }
            : item,
        ),
      );
      setSuccessMessage(
        service.is_active
          ? "Paket disembunyikan dari pencarian."
          : "Paket ditampilkan kembali di pencarian.",
      );
    } catch (error) {
      console.error("Gagal mengubah status paket tutor:", error);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Status paket gagal diperbarui.",
      );
    }
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#090b0f] text-white">
        <p className="text-sm text-white/60">Memuat paket belajar...</p>
      </main>
    );
  }

  if (!tutor || tutor.verification_status !== "approved") {
    return (
      <main className="min-h-screen bg-[#090b0f] px-5 py-10 text-white">
        <section className="mx-auto max-w-2xl rounded-3xl border border-white/10 bg-[#101318] p-8">
          <Link href="/dashboard" className="text-sm text-blue-300 hover:text-blue-200">
            Kembali ke dashboard
          </Link>
          <h1 className="mt-6 text-3xl font-bold">Paket Belajar Tutor</h1>
          <p className="mt-3 leading-7 text-white/65">
            Fitur pengelolaan kelas tersedia setelah pendaftaran tutor disetujui.
            Lengkapi pendaftaran dan verifikasi terlebih dahulu.
          </p>
          <Link
            href="/tutor"
            className="mt-6 inline-flex rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold hover:bg-blue-500"
          >
            Lihat status pendaftaran
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#090b0f] px-5 py-10 text-white">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link href="/dashboard" className="text-sm text-blue-300 hover:text-blue-200">
              Kembali ke dashboard
            </Link>
            <h1 className="mt-4 text-3xl font-bold">Kelas & Paket Belajar</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-white/60">
              Tambahkan layanan yang dapat dipilih learner. Atur lokasi mengajar dari profil tutor.
            </p>
          </div>
          <Link
            href="/profile/edit"
            className="rounded-xl border border-white/15 px-4 py-3 text-sm font-semibold hover:bg-white/5"
          >
            Atur lokasi & profil
          </Link>
        </div>

        <section className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#101318] px-5 py-4">
          <div>
            <p className="text-xs uppercase tracking-wide text-white/45">
              Lokasi profil tutor
            </p>
            <p className="mt-1 text-sm font-medium text-white/85">
              {locationName || "Belum diatur"}
            </p>
          </div>
          <Link
            href="/profile/edit"
            className="text-sm font-semibold text-blue-300 hover:text-blue-200"
          >
            Perbarui lokasi
          </Link>
        </section>

        {errorMessage && (
          <div role="alert" className="mb-5 rounded-xl border border-red-400/30 bg-red-400/10 p-4 text-sm text-red-200">
            {errorMessage}
          </div>
        )}
        {successMessage && (
          <div role="status" className="mb-5 rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-4 text-sm text-emerald-200">
            {successMessage}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
          <form
            onSubmit={handleSubmit}
            className="h-fit rounded-3xl border border-white/10 bg-[#101318] p-6"
          >
            <h2 className="text-xl font-semibold">
              {editingId ? "Ubah paket" : "Tambah kelas"}
            </h2>
            <p className="mt-2 text-sm leading-6 text-white/55">
              Isi jenis kelas, metode, durasi, harga, dan kapasitas peserta.
            </p>

            <label className="mt-5 block text-sm font-medium">
              Nama kelas
              <input
                required
                maxLength={120}
                value={form.title}
                onChange={(event) =>
                  setForm((current) => ({ ...current, title: event.target.value }))
                }
                className="mt-2 w-full rounded-xl border border-white/15 bg-[#090b0f] px-4 py-3 text-white outline-none focus:border-blue-400"
                placeholder="Contoh: Kelas Dasar Python"
              />
            </label>

            <label className="mt-4 block text-sm font-medium">
              Deskripsi
              <textarea
                rows={4}
                value={form.description}
                onChange={(event) =>
                  setForm((current) => ({ ...current, description: event.target.value }))
                }
                className="mt-2 w-full resize-y rounded-xl border border-white/15 bg-[#090b0f] px-4 py-3 text-white outline-none focus:border-blue-400"
                placeholder="Jelaskan materi, target peserta, dan hasil belajar."
              />
            </label>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-medium">
                Jenis layanan
                <select
                  value={form.service_type}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, service_type: event.target.value }))
                  }
                  className="mt-2 w-full rounded-xl border border-white/15 bg-[#090b0f] px-3 py-3 text-white"
                >
                  {SERVICE_TYPES.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-sm font-medium">
                Metode
                <select
                  value={form.method}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, method: event.target.value }))
                  }
                  className="mt-2 w-full rounded-xl border border-white/15 bg-[#090b0f] px-3 py-3 text-white"
                >
                  {METHODS.map((method) => (
                    <option key={method.value} value={method.value}>
                      {method.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <NumberField
                label="Durasi (menit)"
                min={1}
                value={form.duration_minutes}
                onChange={(value) =>
                  setForm((current) => ({ ...current, duration_minutes: value }))
                }
              />
              <NumberField
                label="Harga (Rp)"
                min={0}
                step={1000}
                value={form.price}
                onChange={(value) =>
                  setForm((current) => ({ ...current, price: value }))
                }
              />
              <NumberField
                label="Maks. peserta"
                min={1}
                value={form.max_participants}
                onChange={(value) =>
                  setForm((current) => ({ ...current, max_participants: value }))
                }
              />
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-wait disabled:opacity-60"
              >
                {saving ? "Menyimpan..." : editingId ? "Simpan perubahan" : "Tambah kelas"}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-xl border border-white/15 px-5 py-3 text-sm font-semibold hover:bg-white/5"
                >
                  Batal
                </button>
              )}
            </div>
          </form>

          <section>
            <div className="mb-4 flex items-end justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold">Kelas yang ditawarkan</h2>
                <p className="mt-1 text-sm text-white/55">
                  {services.length} paket tersimpan
                </p>
              </div>
            </div>

            {services.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-white/15 bg-[#101318] p-8 text-center">
                <h3 className="font-semibold">Belum ada kelas</h3>
                <p className="mt-2 text-sm leading-6 text-white/55">
                  Tambahkan paket pertama agar learner dapat melihat dan memesan layananmu.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {services.map((service) => (
                  <article
                    key={service.id}
                    className="rounded-2xl border border-white/10 bg-[#101318] p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-semibold">{service.title}</h3>
                          <span className="rounded-full border border-white/10 px-2.5 py-1 text-xs text-white/65">
                            {service.is_active ? "Aktif" : "Disembunyikan"}
                          </span>
                        </div>
                        <p className="mt-2 text-sm text-white/55">
                          {SERVICE_TYPES.find((type) => type.value === service.service_type)?.label ?? service.service_type}
                          {" · "}
                          {METHODS.find((method) => method.value === service.method)?.label ?? service.method}
                          {" · "}
                          {service.duration_minutes} menit
                        </p>
                      </div>
                      <p className="text-sm font-semibold text-emerald-200">
                        {formatPrice(service.price)}
                      </p>
                    </div>
                    {service.description && (
                      <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-white/65">
                        {service.description}
                      </p>
                    )}
                    <p className="mt-3 text-xs text-white/45">
                      Maksimal {service.max_participants} peserta
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => editService(service)}
                        className="rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold hover:bg-white/5"
                      >
                        Ubah
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggleService(service)}
                        className="rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold hover:bg-white/5"
                      >
                        {service.is_active ? "Sembunyikan" : "Aktifkan"}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}

function NumberField({
  label,
  min,
  step,
  value,
  onChange,
}: {
  label: string;
  min: number;
  step?: number;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <input
        type="number"
        required
        min={min}
        step={step ?? 1}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-2 w-full rounded-xl border border-white/15 bg-[#090b0f] px-3 py-3 text-white outline-none focus:border-blue-400"
      />
    </label>
  );
}
