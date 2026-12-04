"use client";

import { useEffect, useRef } from "react";

/**
 * Muted looping background video with a poster fallback.
 * Respects prefers-reduced-motion and Save-Data by staying on the poster.
 */
export default function HeroVideo({ poster, className = "" }: { poster: string; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    const apply = () => {
      if (reduce.matches || saveData) video.pause();
      else video.play().catch(() => {});
    };
    // Start the video only once the page has finished loading so it never competes with the poster (LCP).
    const start = () => apply();
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    reduce.addEventListener("change", apply);
    return () => {
      window.removeEventListener("load", start);
      reduce.removeEventListener("change", apply);
    };
  }, []);

  // The still frame is a real <picture> under the video (not the video's
  // poster attribute, which can't be responsive): phones get a 57 KB portrait
  // crop instead of the 200 KB 1920px JPEG. The video has no poster, so it is
  // transparent until its first frame and the picture shows through.
  return (
    <>
      <picture>
        <source media="(orientation: portrait)" srcSet="/media/hero-poster-portrait.webp" type="image/webp" />
        <source
          srcSet="/media/hero-poster-828.webp 828w, /media/hero-poster-1280.webp 1280w"
          sizes="100vw"
          type="image/webp"
        />
        <img
          src={poster}
          alt=""
          aria-hidden
          fetchPriority="high"
          decoding="async"
          className={`absolute inset-0 ${className}`}
        />
      </picture>
    <video
      ref={ref}
      className={`absolute inset-0 ${className}`}
      muted
      loop
      playsInline
      preload="metadata"
      aria-hidden
      tabIndex={-1}
      disablePictureInPicture
    >
      <source src="/media/hero-720.mp4" type="video/mp4" media="(max-width: 767px)" />
      <source src="/media/hero.webm" type="video/webm" />
      <source src="/media/hero.mp4" type="video/mp4" />
    </video>
    </>
  );
}
