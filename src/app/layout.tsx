import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import "./globals.css";
import Header from "@/components/Header";
import { getSaisonContext } from "@/lib/queries";

export const metadata: Metadata = {
  title: { default: "BHB · Statistiques", template: "%s · BHB Statistiques" },
  description: "Statistiques de Beaune Handball : indicateurs de match, effectif et fiches joueurs.",
  icons: { icon: "/BEAUNE HANDBALL.png" },
};
export const viewport: Viewport = { themeColor: "#202C53", width: "device-width", initialScale: 1 };
export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  let saisons: string[] = [];
  let def: string | null = null;
  try {
    const c = await getSaisonContext();
    saisons = c.saisons;
    def = c.saison;
  } catch {
    /* la page affichera l'erreur de connexion */
  }
  return (
    <html lang="fr">
      <body>
        <Suspense fallback={null}>
          <Header saisons={saisons} defaultSaison={def} />
        </Suspense>
        <main className="page">{children}</main>
        <footer className="foot">Beaune Handball · Statistiques de match</footer>
      </body>
    </html>
  );
}
