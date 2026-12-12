"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import type { LandingPhoto } from "@/lib/unsplash";

const INTERVAL_MS = 5000;

export function PhotoCarousel({ photos, utm }: { photos: LandingPhoto[]; utm: string }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || photos.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const timer = setTimeout(() => {
      setIndex((current) => (current + 1) % photos.length);
    }, INTERVAL_MS);
    return () => clearTimeout(timer);
  }, [index, paused, photos.length]);

  const current = photos[index];

  return (
    <div
      className="space-y-3"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-muted">
        {photos.map((photo, i) => (
          <Image
            key={photo.id}
            src={photo.src}
            alt={photo.alt}
            fill
            unoptimized
            priority={i === 0}
            sizes="(min-width: 768px) 50vw, 100vw"
            className={cn(
              "object-cover transition-opacity duration-1000",
              i === index ? "opacity-100" : "opacity-0"
            )}
          />
        ))}
      </div>

      <div className="flex items-center justify-between gap-4">
        <p className="text-xs text-muted-foreground">
          Photo by{" "}
          <a
            href={`${current.photographerUrl}?${utm}`}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2"
          >
            {current.photographer}
          </a>{" "}
          on{" "}
          <a
            href={`https://unsplash.com/?${utm}`}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2"
          >
            Unsplash
          </a>
        </p>
        <div className="flex gap-1.5">
          {photos.map((photo, i) => (
            <button
              key={photo.id}
              type="button"
              aria-label={`Show photo ${i + 1}`}
              aria-current={i === index}
              onClick={() => setIndex(i)}
              className={cn(
                "size-2 rounded-full",
                i === index ? "bg-foreground" : "bg-muted-foreground/40"
              )}
            />
          ))}
        </div>
      </div>
    </div>
  );
}