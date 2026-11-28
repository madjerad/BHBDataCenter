# BHB · Statistiques (application web)

Application Next.js (App Router, TypeScript, Recharts) qui lit la base MongoDB Atlas `bhb_handball` et diffuse :
**Accueil** (indicateurs consolidés, blocs de temps, DMA) · **Matchs** (synthèse de chaque match) · **Effectif** (cumuls individuels, gardiens) · **Fiches joueurs**.

## 1. Atlas : préparer l'accès
1. *Database Access* → créer un utilisateur **dédié à l'application**, rôle `read` sur la base `bhb_handball` uniquement (pas `readWrite`, pas `atlasAdmin`).
2. *Network Access* → Vercel n'a pas d'IP fixe : ajouter `0.0.0.0/0` (accès depuis n'importe où). Seul l'identifiant protège alors la base, d'où l'utilisateur en lecture seule.

## 2. Tester en local
```bash
npm install
cp .env.example .env.local     # puis renseigner les variables
npm run dev                    # http://localhost:3000
```

## 3. Déployer
1. Pousser ce dossier sur GitHub (`.env*` est ignoré par `.gitignore`).
2. Vercel → *Add New Project* → importer le dépôt (framework détecté : Next.js, aucun réglage à changer).
3. *Settings → Environment Variables* : `MONGODB_USER`, `MONGODB_PASSWORD`, `MONGODB_HOST` (ex. `bhbdata.us8gx7y.mongodb.net`), `MONGODB_DB` (`bhb_handball`). Redéployer.

Les données sont lues à chaque visite : une feuille de match importée par `03_import_feuille_match.py` apparaît immédiatement, sans redéploiement.

## 4. Photos des joueurs
Déposer dans `public/photos/` un fichier par numéro de maillot **de la saison** : `3.jpg` (ou `.png`). Sans fichier, `default.svg` est affiché. Portrait conseillé, ~600 × 660 px.

## 5. Personnaliser
- Couleurs : variables en tête de `src/app/globals.css` (`--brand`, `--accent`…) et `src/components/chart-utils.tsx` (graphiques).
- Logo : remplacer `public/logo.svg`.
- Définitions des indicateurs de l'accueil : `KPI_DEFS` dans `src/lib/queries.ts`.

## Structure
```
src/lib/mongo.ts      connexion (variables d'environnement)
src/lib/queries.ts    toutes les requêtes et calculs (KPI, blocs, DMA, effectif, gardiens)
src/app/              pages : / · /matchs · /matchs/[id] · /effectif · /joueurs · /joueurs/[id]
src/components/       en-tête, tableaux, graphiques
```
