"use client";

import { useMemo, useState } from "react";
import { createClient } from "../../../lib/supabase/client";

type Props = {
  bookingId: string;
  status: string;
  totalAmount: number;
  onPaid?: () => void | Promise<void>;
};

function formatRupiah(value: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

export default function BookingPaymentButton({
  bookingId,
  status,
  totalAmount,
  onPaid,
}: Props) {
  const supabase = useMemo(() => createClient(), []);

  const [processing, setProcessing] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const isPaid = [
    "paid",
    "scheduled",
    "ongoing",
    "completed",
  ].includes(status);

  async function handlePay() {
    if (processing) return;

    setProcessing(true);
    setMessage("");
    setError("");

    try {
      const { error: rpcError } = await supabase.rpc(
        "simulate_booking_payment",
        {
          p_booking_id: bookingId,
        },
      );

      if (rpcError) {
        throw rpcError;
      }

      setMessage(
        "Pembayaran berhasil. Dana sekarang ditahan sampai sesi aman.",
      );

      await onPaid?.();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Pembayaran gagal diproses.",
      );
    } finally {
      setProcessing(false);
    }
  }

  if (isPaid) {
    return (
      <div className="rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.06] p-4">
        <p className="text-xs uppercase tracking-[0.14em] text-emerald-200/60">
          Pembayaran
        </p>

        <p className="mt-2 text-sm leading-6 text-emerald-100">
          Pembayaran sudah diterima dan dana sedang dalam perlindungan Naik Kelas.
        </p>
      </div>
    );
  }

  if (status !== "confirmed") {
    return (
      <div className="rounded-2xl border border-white/10 bg-[#131311] p-4">
        <p className="text-xs uppercase tracking-[0.14em] text-[#6f6b63]">
          Pembayaran
        </p>

        <p className="mt-2 text-sm leading-6 text-[#aaa398]">
          Pembayaran tersedia setelah tutor mengonfirmasi booking.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-emerald-400/15 bg-emerald-400/[0.04] p-4">
      <p className="text-xs uppercase tracking-[0.14em] text-emerald-200/60">
        Pembayaran siap
      </p>

      <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs text-[#6f6b63]">
            Total yang dibayar
          </p>

          <p className="mt-1 font-serif text-2xl text-[#eee8dc]">
            {formatRupiah(totalAmount)}
          </p>
        </div>

        <button
          type="button"
          onClick={handlePay}
          disabled={processing}
          className="rounded-full bg-[#eee8dc] px-5 py-3 text-sm font-semibold text-[#11110f] transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          {processing ? "Memproses..." : "Bayar sekarang"}
        </button>
      </div>

      <p className="mt-3 text-xs leading-5 text-[#77736b]">
        Ini simulasi pembayaran untuk prototype. Dana dicatat sebagai
        ditahan sampai sesi selesai dan aman.
      </p>

      {message && (
        <p className="mt-3 text-xs leading-5 text-emerald-200">
          {message}
        </p>
      )}

      {error && (
        <p className="mt-3 text-xs leading-5 text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}