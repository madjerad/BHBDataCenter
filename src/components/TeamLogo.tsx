"use client";
import { useEffect, useRef, useState } from "react";

/** Logo d'équipe : /public/<NOM FFHB>.png (ex. « ANNECY HANDBALL.png »), sinon logo du club par défaut. */
export default function TeamLogo({ nom, size = 44 }: { nom: string | null; size?: number }) {
  const [ko, setKo] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  const src = nom && !ko ? `/${encodeURIComponent(nom)}.png` : "/BEAUNE%20HANDBALL.png";

  // l'erreur de chargement peut survenir avant l'hydratation : on revérifie au montage
  useEffect(() => {
    const el = ref.current;
    if (el && el.complete && el.naturalWidth === 0) setKo(true);
  }, []);

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img ref={ref} className="tlogo" src={src} alt={nom ?? ""} width={size} height={size} loading="lazy" onError={() => setKo(true)} />
  );
}
