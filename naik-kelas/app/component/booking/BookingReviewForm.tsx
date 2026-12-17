"use client";

import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type ExistingReview = {
  id: string;
  booking_id: string;
  learner_id: string;
  tutor_id: string;
  rating: number;
  review_text: string | null;
  created_at: string;
};

type BookingReviewFormProps = {
  bookingId: string;
  tutorName: string;
  existingReview?: ExistingReview | null;
  onSubmitted?: () => void;
};

export default function BookingReviewForm({
  bookingId,
  tutorName,
  existingReview = null,
  onSubmitted,
}: BookingReviewFormProps) {
  const supabase = useMemo(() => createClient(), []);

  const [rating, setRating] = useState(
    existingReview?.rating ?? 0,
  );

  const [reviewText, setReviewText] = useState(
    existingReview?.review_text ?? "",
  );

  const [submitting, setSubmitting] = useState(false);

  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [hoverRating, setHoverRating] = useState(0);

  const hasExistingReview =
    existingReview !== null;

  const ratingLabel = useMemo(() => {
    const value = hoverRating || rating;

    if (value === 5) {
      return "Sangat puas";
    }

    if (value === 4) {
      return "Puas";
    }

    if (value === 3) {
      return "Cukup";
    }

    if (value === 2) {
      return "Kurang puas";
    }

    if (value === 1) {
      return "Sangat kurang";
    }

    return "Pilih rating";
  }, [hoverRating, rating]);

  async function handleSubmit() {
    if (rating < 1 || rating > 5) {
      setMessage({
        type: "error",
        text: "Pilih rating dari 1 sampai 5.",
      });

      return;
    }

    setSubmitting(true);
    setMessage(null);

    try {
      const { error } = await supabase.rpc(
        "create_booking_review",
        {
          p_booking_id: bookingId,
          p_rating: rating,
          p_review_text:
            reviewText.trim() || null,
        },
      );

      if (error) {
        throw error;
      }

      setMessage({
        type: "success",
        text:
          "Review berhasil dikirim. Rating tutor sudah diperbarui.",
      });

      onSubmitted?.();
    } catch (error) {
      console.error(
        "Failed to create booking review:",
        error,
      );

      setMessage({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Gagal mengirim review.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  /*
   * Kalau booking sudah punya review,
   * tampilkan review yang sudah tersimpan.
   */
  if (
    hasExistingReview &&
    existingReview
  ) {
    return (
      <section className="rounded-3xl border border-emerald-400/20 bg-emerald-400/[0.05] p-6">
        <p className="text-xs uppercase tracking-[0.2em] text-emerald-200/60">
          Review kamu
        </p>

        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="font-serif text-2xl text-[#eee8dc]">
              Terima kasih
            </h2>

            <p className="mt-2 text-sm leading-7 text-[#aaa398]">
              Kamu sudah memberikan review untuk{" "}
              {tutorName}.
            </p>
          </div>

          <div className="shrink-0 rounded-2xl border border-white/10 bg-[#131311] px-4 py-3 text-center">
            <p className="text-2xl tracking-[0.12em] text-[#eee8dc]">
              {"★".repeat(
                existingReview.rating,
              )}

              <span className="text-[#4d4a44]">
                {"★".repeat(
                  Math.max(
                    0,
                    5 - existingReview.rating,
                  ),
                )}
              </span>
            </p>

            <p className="mt-1 text-xs text-[#77736b]">
              {existingReview.rating}/5
            </p>
          </div>
        </div>

        {existingReview.review_text && (
          <div className="mt-5 border-t border-white/10 pt-5">
            <p className="text-sm leading-7 text-[#aaa398]">
              “{existingReview.review_text}”
            </p>
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="rounded-3xl border border-white/10 bg-[#181815] p-6">
      <div>
        <p className="text-xs uppercase tracking-[0.2em] text-[#6f6b63]">
          Selesai belajar
        </p>

        <h2 className="mt-3 font-serif text-2xl text-[#eee8dc]">
          Bagaimana sesi belajarmu?
        </h2>

        <p className="mt-3 text-sm leading-7 text-[#aaa398]">
          Berikan rating dan komentar singkat untuk
          membantu learner lain memilih tutor yang tepat.
        </p>
      </div>

      <div className="mt-6">
        <p className="text-sm font-medium text-[#eee8dc]">
          Rating untuk {tutorName}
        </p>

        <div
          className="mt-4 flex flex-wrap items-center gap-2"
          onMouseLeave={() => setHoverRating(0)}
        >
          {[1, 2, 3, 4, 5].map((value) => {
            const active =
              value <= (hoverRating || rating);

            return (
              <button
                key={value}
                type="button"
                aria-label={`Beri rating ${value} dari 5`}
                onMouseEnter={() =>
                  setHoverRating(value)
                }
                onFocus={() =>
                  setHoverRating(value)
                }
                onBlur={() =>
                  setHoverRating(0)
                }
                onClick={() => {
                  setRating(value);
                  setHoverRating(0);
                }}
                className={`flex h-12 w-12 items-center justify-center rounded-2xl border text-2xl transition ${
                  active
                    ? "border-[#eee8dc]/30 bg-[#eee8dc]/10 text-[#eee8dc]"
                    : "border-white/10 bg-white/[0.02] text-[#4d4a44] hover:border-white/20 hover:text-[#aaa398]"
                }`}
              >
                ★
              </button>
            );
          })}

          <span className="ml-1 text-sm text-[#77736b]">
            {ratingLabel}
          </span>
        </div>
      </div>

      <div className="mt-6">
        <label
          htmlFor={`review-${bookingId}`}
          className="text-sm font-medium text-[#eee8dc]"
        >
          Komentar
        </label>

        <textarea
          id={`review-${bookingId}`}
          value={reviewText}
          onChange={(event) =>
            setReviewText(event.target.value)
          }
          maxLength={1000}
          rows={5}
          placeholder="Ceritakan pengalaman belajarmu..."
          className="mt-3 w-full resize-none rounded-2xl border border-white/10 bg-[#11110f] px-4 py-3 text-sm leading-7 text-[#eee8dc] outline-none placeholder:text-[#4d4a44] focus:border-white/25"
        />

        <div className="mt-2 flex justify-end">
          <span className="text-xs text-[#5f5b54]">
            {reviewText.length}/1000
          </span>
        </div>
      </div>

      {message && (
        <div
          className={`mt-5 rounded-2xl border px-4 py-3 text-sm ${
            message.type === "success"
              ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-100"
              : "border-red-400/20 bg-red-400/10 text-red-100"
          }`}
        >
          {message.text}
        </div>
      )}

      <button
        type="button"
        onClick={handleSubmit}
        disabled={
          submitting ||
          rating === 0
        }
        className="mt-6 w-full rounded-full bg-[#eee8dc] px-5 py-3 text-sm font-semibold text-[#11110f] transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
      >
        {submitting
          ? "Mengirim review..."
          : "Kirim review"}
      </button>

      <p className="mt-4 text-center text-xs leading-6 text-[#5f5b54]">
        Review hanya dapat diberikan satu kali untuk
        setiap sesi yang selesai.
      </p>
    </section>
  );
}