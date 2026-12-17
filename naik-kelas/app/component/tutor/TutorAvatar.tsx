"use client";

import { useState } from "react";

type TutorAvatarProps = {
  imageUrl: string | null;
  name: string;
  className: string;
  imageTitle?: string;
};

export default function TutorAvatar({
  imageUrl,
  name,
  className,
  imageTitle,
}: TutorAvatarProps) {
  const [failedImageUrl, setFailedImageUrl] =
    useState<string | null>(null);

  const showImage =
    imageUrl !== null && failedImageUrl !== imageUrl;

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden ${className}`}
    >
      {showImage ? (
        <img
          src={imageUrl}
          alt={name}
          title={imageTitle}
          className="h-full w-full object-cover"
          onError={() => setFailedImageUrl(imageUrl)}
        />
      ) : (
        <svg
          viewBox="0 0 48 48"
          aria-hidden="true"
          className="h-full w-full p-2.5 text-white/90"
        >
          <circle
            cx="24"
            cy="16"
            r="8"
            fill="currentColor"
            opacity="0.9"
          />
          <path
            d="M8 41c1.4-9 7-14 16-14s14.6 5 16 14"
            fill="currentColor"
            opacity="0.65"
          />
        </svg>
      )}
    </div>
  );
}
