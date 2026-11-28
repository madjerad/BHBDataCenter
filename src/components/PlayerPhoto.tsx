"use client";
import { useEffect, useRef, useState } from "react";

/** Photo nommée d'après le numéro (3.jpg, puis 3.png), sinon image par défaut. */
export default function PlayerPhoto({ numero, alt }: { numero: number | null; alt: string }) {
  const candidates = numero != null ? [`/photos/${numero}.jpg`, `/photos/${numero}.png`, "/photos/default.svg"] : ["/photos/default.svg"];
  const [i, setI] = useState(0);
  const ref = useRef<HTMLImageElement>(null);

  // l'erreur de chargement peut survenir avant l'hydratation : on revérifie au montage
  useEffect(() => {
    const el = ref.current;
    if (el && el.complete && el.naturalWidth === 0) setI((x) => Math.min(x + 1, candidates.length - 1));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      className="photo"
      src={candidates[i]}
      alt={alt}
      loading="lazy"
      onError={() => setI((x) => Math.min(x + 1, candidates.length - 1))}
    />
  );
}
