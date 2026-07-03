"use client";

import { useEffect, useState } from "react";

// Photos live in /public/hero — replace the placeholders with real shots
// using the same filenames.
const SLIDES = [
  "/hero/darts.jpg",
  "/hero/burger.jpg",
  "/hero/pool.jpg",
  "/hero/cheers.jpg",
];

const INTERVAL_MS = 5000;

export function HeroSlideshow() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const t = setInterval(
      () => setIndex((i) => (i + 1) % SLIDES.length),
      INTERVAL_MS,
    );
    return () => clearInterval(t);
  }, []);

  return (
    <div className="absolute inset-0 overflow-hidden">
      {SLIDES.map((src, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={src}
          src={src}
          alt=""
          loading={i === 0 ? "eager" : "lazy"}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${
            i === index ? "opacity-50" : "opacity-0"
          }`}
        />
      ))}
      {/* readability overlay: text sits on the left */}
      <div className="absolute inset-0 bg-gradient-to-r from-charcoal via-charcoal/70 to-charcoal/25" />
      <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-charcoal to-transparent" />
      <div className="absolute bottom-4 right-5 flex gap-1.5">
        {SLIDES.map((src, i) => (
          <button
            key={src}
            onClick={() => setIndex(i)}
            aria-label={`${i + 1}. kép`}
            className={`h-1.5 rounded-full transition-all ${
              i === index ? "w-6 bg-brass" : "w-1.5 bg-fog-dim/60 hover:bg-fog"
            }`}
          />
        ))}
      </div>
    </div>
  );
}
