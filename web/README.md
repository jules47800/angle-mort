# Angle mort — l'application

Prototype fonctionnel du SaaS : création d'un test, pari scellé, panel IA, séance live avec QR code, révélation en trois temps, rapport avec diagnostic IA.

## Lancer

```bash
cd web
npm install
cp .env.example .env.local   # puis colle ta clé OpenRouter dedans
npm run dev                  # http://localhost:3000
```

Sans clé OpenRouter, tout fonctionne sauf le panel IA et le diagnostic (les écrans l'expliquent).

**Démo de soutenance** : sur le tableau de bord vide, « Préparer la démo » crée :
- « Tarifs v1 — page produit », nos tarifs piégés (DEC-23), prêts pour le pari en direct ;
- « Exemple — tarifs v1 », un test déjà révélé avec 34 participants et un panel **fictifs**, étiqueté comme tel partout, pour montrer les écrans sans séance.

**En salle** : utilise `npm run demo` (build de production, plus rapide et plus stable). Les téléphones doivent être sur le même réseau Wi-Fi que l'ordinateur ; l'adresse affichée sous le QR code est celle du réseau local. Au premier lancement, Windows peut demander d'autoriser Node dans le pare-feu.

## Pile technique

| Choix | Pourquoi |
|---|---|
| Next.js 16 (App Router, Cache Components) | Une seule base pour l'interface, l'API et les actions serveur |
| SQLite intégré à Node (`node:sqlite`) | Base locale en un fichier, aucune dépendance native à compiler (`web/data/`, ignoré par git) |
| Sondage toutes les 1 à 4 s | Suffit pour une salle de 40 personnes ; remplace Supabase Realtime tant que tout tourne en local |
| OpenRouter, côté serveur | Une clé, plusieurs modèles (DEC-08) ; la clé n'atteint jamais le navigateur |
| Polices auto-hébergées (`next/font`) | Aucune requête vers Google pendant une séance |

Modèles par défaut, modifiables dans `.env.local` : `google/gemini-3.8-flash` pour le panel (vision, bon pointage, ≈ 0,07 € pour 30 réponses), `anthropic/claude-sonnet-5.5` pour le diagnostic.

## Où trouver quoi

| Écran | Route | Fichier |
|---|---|---|
| D1 Tableau de bord | `/tests` | `src/app/tests/page.tsx` |
| D2 Maquette & mission | `/tests/[id]/mission` | `src/app/tests/[id]/mission/` |
| D3 Ton pari | `/tests/[id]/pari` | `src/app/tests/[id]/pari/` |
| D4 Panel IA | `/tests/[id]/panel` | `src/app/tests/[id]/panel/` |
| Diffusion (live ou lien) | `/tests/[id]/diffusion` | `src/app/tests/[id]/diffusion/` |
| S1 Salle | `/tests/[id]/salle` | `src/app/tests/[id]/salle/` |
| P1 → P5 Participant | `/GVA` (code à 3 lettres) | `src/app/[code]/` |
| R0 → R3 Révélation | `/tests/[id]/revelation` | `src/app/tests/[id]/revelation/` |
| D5 Rapport | `/tests/[id]/rapport` | `src/app/tests/[id]/rapport/` |

Logique : `src/lib/results.ts` (réussite, regroupement des clics, matrice de l'angle mort), `src/lib/panel.ts` (panel IA), `src/lib/diagnostic.ts`, `src/lib/personas.ts`, `src/lib/repo.ts` (base).

Raccourcis présentateur : **Espace** pour clore et révéler depuis la salle ; **Espace** ou **→** pour avancer dans la révélation, **←** pour revenir.

## Vérifier

```bash
npm test          # calculs des résultats (node:test)
npm run typecheck
npm run lint
npm run build
```

Les maquettes de démo (`public/demo/tarifs-v1.png`, `tarifs-v2.png`) se régénèrent avec `npm run maquettes` (Chrome sans interface).

## Limites connues

- Le dessin des zones se fait à la souris ou au doigt ; pas encore d'alternative au clavier.
- URL et GitHub comme sources de test : boutons présents mais désactivés (DEC-19).
- Pas de comptes : l'app suppose un seul designer, sur son ordinateur.
- Une maquette d'ordinateur testée sur téléphone réduit les cibles (Q-02).
