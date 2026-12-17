"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Review = {
  id: string;
  booking_id: string;
  learner_id: string;
  tutor_id: string;
  rating: number;
  review_text: string | null;
  created_at: string;
};

type LearnerProfile = {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
};

type TutorReviewsProps = {
  tutorId: string;
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(value));
}

function getInitials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "L"
  );
}

export default function TutorReviews({
  tutorId,
}: TutorReviewsProps) {
  const supabase = useMemo(() => createClient(), []);

  const [reviews, setReviews] = useState<
    Review[]
  >([]);

  const [profiles, setProfiles] =
    useState<LearnerProfile[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  useEffect(() => {
    async function loadReviews() {
      if (!tutorId) {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError("");

        const {
          data: reviewData,
          error: reviewError,
        } = await supabase
          .from("booking_reviews")
          .select(`
            id,
            booking_id,
            learner_id,
            tutor_id,
            rating,
            review_text,
            created_at
          `)
          .eq("tutor_id", tutorId)
          .order("created_at", {
            ascending: false,
          });

        if (reviewError) {
          throw reviewError;
        }

        const reviewRows =
          (reviewData ?? []) as Review[];

        setReviews(reviewRows);

        const learnerIds = Array.from(
          new Set(
            reviewRows.map(
              (review) =>
                review.learner_id,
            ),
          ),
        );

        if (learnerIds.length === 0) {
          setProfiles([]);
          return;
        }

        const {
          data: profileData,
          error: profileError,
        } = await supabase
          .from("profiles")
          .select(`
            id,
            full_name,
            avatar_url
          `)
          .in("id", learnerIds);

        if (profileError) {
          throw profileError;
        }

        setProfiles(
          (profileData ?? []) as LearnerProfile[],
        );
      } catch (err) {
        console.error(
          "Failed to load tutor reviews:",
          err,
        );

        setError(
          err instanceof Error
            ? err.message
            : "Review gagal dimuat.",
        );
      } finally {
        setLoading(false);
      }
    }

    loadReviews();
  }, [supabase, tutorId]);

  const profileMap = useMemo(() => {
    const map = new Map<
      string,
      LearnerProfile
    >();

    for (const profile of profiles) {
      map.set(profile.id, profile);
    }

    return map;
  }, [profiles]);

  const averageRating = useMemo(() => {
    if (reviews.length === 0) {
      return 0;
    }

    const total = reviews.reduce(
      (sum, review) =>
        sum + Number(review.rating),
      0,
    );

    return total / reviews.length;
  }, [reviews]);

  if (loading) {
    return (
      <section className="rounded-[1.75rem] border border-white/[0.08] bg-gradient-to-br from-[#141a24] to-[#101318] p-6 sm:p-7">
        <div className="h-3 w-24 animate-pulse rounded bg-blue-300/20" />

        <div className="mt-4 h-7 w-48 animate-pulse rounded bg-blue-300/20" />

        <div className="mt-6 space-y-4">
          <div className="h-28 animate-pulse rounded-2xl bg-white/[0.04]" />
          <div className="h-28 animate-pulse rounded-2xl bg-white/[0.04]" />
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-[1.75rem] border border-white/[0.08] bg-gradient-to-br from-[#141a24] to-[#101318] p-6 sm:p-7">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-white">
            Review dari learner
          </h2>
        </div>

        {reviews.length > 0 && (
          <div className="shrink-0">
            <div className="flex items-center gap-2">
              <span className="text-2xl font-bold text-white">
                {averageRating.toFixed(1)}
              </span>

              <span className="text-sm text-amber-300">
                {"★".repeat(
                  Math.round(
                    averageRating,
                  ),
                )}
              </span>
            </div>

            <p className="mt-1 text-xs text-white/55">
              {reviews.length} review
            </p>
          </div>
        )}
      </div>

      {error && (
        <div className="mt-6 rounded-2xl border border-rose-300/20 bg-rose-400/[0.08] px-4 py-3 text-sm text-rose-100">
          {error}
        </div>
      )}

      {!error && reviews.length === 0 && (
        <div className="mt-6 rounded-2xl border border-dashed border-white/10 bg-black/10 p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-blue-200/15 bg-blue-300/[0.07] text-xl text-blue-200">
            ★
          </div>

          <h3 className="mt-4 text-sm font-semibold text-white">
            Belum ada review
          </h3>

          <p className="mx-auto mt-2 max-w-md text-xs leading-6 text-white/55">
            Belum ada learner yang memberikan review
            untuk tutor ini. Review akan muncul setelah
            sesi belajar selesai.
          </p>
        </div>
      )}

      {!error && reviews.length > 0 && (
        <div className="mt-6 divide-y divide-white/[0.08]">
          {reviews.map((review) => {
            const profile =
              profileMap.get(
                review.learner_id,
              );

            const learnerName =
              profile?.full_name ||
              "Pengguna Naik Kelas";

            const rating = Math.max(
              0,
              Math.min(
                5,
                Number(review.rating),
              ),
            );

            return (
              <article
                key={review.id}
                className="py-6 first:pt-0 last:pb-0"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex min-w-0 items-center gap-3">
                    {profile?.avatar_url ? (
                      <img
                        src={
                          profile.avatar_url
                        }
                        alt={learnerName}
                        className="h-10 w-10 shrink-0 rounded-full object-cover"
                      />
                    ) : (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-300/15 text-xs font-semibold text-blue-100">
                        {getInitials(
                          learnerName,
                        )}
                      </div>
                    )}

                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-white">
                        {learnerName}
                      </p>

                      <p className="mt-1 text-xs text-white/50">
                        {formatDate(
                          review.created_at,
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <div className="text-sm tracking-[0.08em] text-amber-500">
                      {"★".repeat(rating)}
                      <span className="text-white/20">
                        {"★".repeat(
                          Math.max(
                            0,
                            5 - rating,
                          ),
                        )}
                      </span>
                    </div>

                    <p className="mt-1 text-[11px] text-white/50">
                      {rating}/5
                    </p>
                  </div>
                </div>

                {review.review_text && (
                  <p className="mt-4 text-sm leading-7 text-white/70">
                    “{review.review_text}”
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}