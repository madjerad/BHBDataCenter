import Link from "next/link";
export default function NotFound() {
  return (
    <div className="card empty">
      <h2>Page introuvable</h2>
      <p className="muted">Cet élément n&apos;existe pas (ou plus) pour la saison sélectionnée.</p>
      <p><Link href="/" style={{ color: "var(--brand-2)", fontWeight: 600 }}>Retour à l&apos;accueil</Link></p>
    </div>
  );
}
