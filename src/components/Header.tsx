"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { saisonLabel } from "@/lib/format";

const ITEMS = [
  { href: "/", label: "Accueil" },
  { href: "/classement", label: "Classement" },
  { href: "/matchs", label: "Matchs" },
  { href: "/effectif", label: "Effectif" },
  { href: "/joueurs", label: "Fiches joueurs" },
  { href: "/analyse-adversaire", label: "Analyse adversaire" },
];

export default function Header({ saisons, defaultSaison }: { saisons: string[]; defaultSaison: string | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const sp = useSearchParams();
  const saison = sp.get("saison") ?? defaultSaison ?? "";
  const qs = sp.get("saison") ? `?saison=${sp.get("saison")}` : "";

  const onSeason = (s: string) => {
    const base = pathname.startsWith("/matchs/") ? "/matchs" : pathname.startsWith("/joueurs/") ? "/joueurs" : pathname;
    router.push(`${base}?saison=${s}`);
  };

  return (
    <header className="topbar">
      <div className="topbar-in">
        <Link href={`/${qs}`} className="brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/BEAUNE%20HANDBALL.png" alt="Beaune Handball" />
          <span>
            Beaune Handball
            <small>Statistiques</small>
          </span>
        </Link>
        <nav className="nav">
          {ITEMS.map((it) => {
            const active = it.href === "/" ? pathname === "/" : pathname.startsWith(it.href);
            return (
              <Link key={it.href} href={`${it.href}${qs}`} className={active ? "active" : ""}>
                {it.label}
              </Link>
            );
          })}
        </nav>
        {saisons.length > 0 && (
          <div className="season">
            <select value={saison} onChange={(e) => onSeason(e.target.value)} aria-label="Saison">
              {saisons.map((s) => (
                <option key={s} value={s}>
                  Saison {saisonLabel(s)}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
    </header>
  );
}
