# Angle mort — l'application

Prototype fonctionnel du SaaS : création d'un test, pari scellé, panel IA, séance live avec QR code, révélation en trois temps, rapport avec diagnostic IA.

## Lancer

```bash
cd web
npm install
cp .env.example .env.local   # puis colle ta clé OpenRouter dedans
npm run dev                  # http://localhost:3000
```

Sans clé OpenRouter, tout fonctionne sauf les outils IA (les écrans l'expliquent).

**Espace designer** : si `ANGLE_MORT_DESIGNER_CODE` est défini dans `.env.local`, le tableau de bord demande ce code une fois par navigateur (DEC-41). Il protège tes tests des autres appareils du Wi-Fi ; les participants, eux, n'ont besoin que du code à 3 lettres.

**Démo de soutenance** : sur le tableau de bord vide, « Préparer la démo » crée :
- « Tarifs v1 — page produit », nos tarifs piégés (DEC-23), prêts pour le pari en direct ;
- « Exemple — tarifs v1 », un test déjà révélé avec 34 participants et un panel **fictifs**, étiqueté comme tel partout, pour montrer les écrans sans séance.

**Recueil et tests utilisateurs** : voir [`docs/protocole-tests.md`](../docs/protocole-tests.md).

**En salle** : utilise `npm run demo` (build de production, plus rapide et plus stable). Les téléphones doivent être sur le même réseau Wi-Fi que l'ordinateur ; l'adresse affichée sous le QR code est celle du réseau local. Au premier lancement, Windows peut demander d'autoriser Node dans le pare-feu.

## Séances, réglages et regard

- **Objectif et clôture automatique** (DEC-49) : une séance se ferme seule à son objectif de réponses ou à une date ; avec un lien, les réponses restent scellées jusqu'à la révélation. Révéler sous 10 réponses déclenche un avertissement.
- **Libellé du 3ᵉ bouton de confiance** réglable par test : « J'ai deviné » ou « Au hasard » (DEC-50).
- **Suivi du regard** (expérimental, DEC-52) : à activer par test. Le participant accepte ou non ; tout est calculé dans son appareil (MediaPipe), seule la trace du regard sur la maquette est envoyée. La caméra exige une page en HTTPS : pour une séance live, lance `npm run salle:https` (tunnel Cloudflare, DEC-53 ; prérequis : `winget install --id Cloudflare.cloudflared`) et ouvre la salle depuis l'adresse `https://…` affichée. Le QR code la reprend. Coupe le tunnel après la séance : tant qu'il tourne, l'app est joignable depuis Internet (espace designer protégé par son code).

## Lire les résultats sans se raconter d'histoires (DEC-54 à DEC-59)

- **Marge d'erreur partout** : le taux des humains s'affiche avec sa marge à 95 % (Wilson). Le champ « objectif de réponses » annonce la marge à laquelle s'attendre avant même de diffuser.
- **Avant / après** : relie une v2 à sa v1 (« Version précédente », dans l'éditeur ou le rapport). Une fois les deux révélées, un onglet compare taux, marges, « sûrs mais ratés », temps et cartes de chaleur. Il ne déclare un gagnant que si l'écart dépasse le hasard, et sinon il dit combien de réponses il faudrait.
- **Tableau de bord** : ton pari face au réel pour chaque test (graphique en haltère), et la prochaine étape de chaque test en cours.
- **Copier le résumé** : cinq lignes de texte prêtes à coller dans Slack, Teams ou un mail.

## Trois sources de test (DEC-19)

- **Maquette** : une capture importée (PNG, JPEG, WebP).
- **URL** : un robot (Chrome sans interface, via `puppeteer-core`) capture une page publique à l'ouverture, relève ses éléments cliquables (on clique dessus pour poser la bonne réponse) et audite son code (WCAG). Il utilise le Chrome installé ; sinon, définis `CHROME_PATH`.
- **GitHub** : `/tests/github` lit un dépôt public (lecture seule, sans jeton, sans copie), repère les écrans, audite le code et l'IA propose quoi tester ; le robot capture ensuite la préproduction.

## Outils IA

| Outil | Où | Modèle par défaut | Coût indicatif |
|---|---|---|---|
| Relecteur de mission | D2, bouton « Faire relire par l'IA » | `google/gemini-3.8-flash` | < 0,01 € |
| Panel IA (6 personas) | D4 | `google/gemini-3.8-flash`, réflexion courte | ≈ 0,07 € pour 30 réponses |
| Compatibilité agents | D4 et onglet « Agents IA » du rapport | Claude Sonnet 5.5, GPT-5.6 Terra, Gemini 3.8 Flash | ≈ 0,03 € |
| Diagnostic IA | Rapport, lancé à la révélation | `anthropic/claude-sonnet-5.5` | ≈ 0,03 € |
| Correctif v2 généré | Rapport, « Générer la v2 avec l'IA » | `google/gemini-nano-banana-3` (image) | ≈ 0,03 € |

Les résultats du panel et des agents restent scellés jusqu'à la révélation, comme le pari. Une maquette retouchée par l'IA arrive en brouillon, avec un avertissement : on vérifie chaque texte avant de parier.

## Serveur MCP

L'app expose un serveur MCP (Streamable HTTP) sur `http://localhost:3000/api/mcp`. Claude Code, Claude Desktop ou n'importe quel agent peut piloter Angle mort : créer un test, faire relire la mission, lancer le panel et les agents, ouvrir une séance, révéler, lire les résultats et le diagnostic, générer la v2.

1. Mets un jeton dans `web/.env.local` : `ANGLE_MORT_MCP_TOKEN=...` (16 caractères au moins ; la commande pour en générer un est dans `.env.example`).
2. Lance l'app (`npm run dev`).
3. Branche Claude Code :

```bash
claude mcp add --transport http angle-mort http://localhost:3000/api/mcp --header "Authorization: Bearer <ton jeton>"
```

Outils : `list_tests`, `get_test`, `create_test` (depuis une image ou une page web capturée), `review_mission`, `seal_bet`, `run_panel`, `run_agents`, `open_session`, `get_status`, `reveal`, `get_results`, `get_diagnostic`, `run_diagnostic`, `analyze_repo`, `generate_fix_v2`.

Garde-fous, identiques à ceux de l'interface (`src/lib/commands.ts`) : aucun résultat avant la révélation (`get_results` refuse, `get_status` ne donne que des compteurs) ; le pari est irréversible et ses chiffres doivent venir du designer, jamais de l'agent ; `create_test` n'accepte que des adresses d'images publiques. Sans jeton, ou avec un mauvais jeton, le serveur répond 401 : il écoute sur le réseau local pour les téléphones de la salle, il ne doit pas être pilotable par n'importe qui sur le Wi-Fi.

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

Logique : `src/lib/results.ts` (réussite, regroupement des clics, matrice de l'angle mort), `src/lib/commands.ts` (règles du parcours, partagées avec le MCP), `src/lib/panel.ts`, `src/lib/agents.ts`, `src/lib/diagnostic.ts`, `src/lib/mission-review.ts`, `src/lib/fix-v2.ts`, `src/lib/mcp-server.ts`, `src/lib/repo.ts` (base).

Tableau de bord : le menu « … » de chaque ligne permet de renommer, dupliquer (nouveau brouillon, même maquette et mission), rejouer la révélation ou supprimer (avec confirmation).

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

- L'audit du code GitHub se fait par motifs : il est approximatif (la source URL vérifie la page rendue).
- Le robot de capture ne voit que l'écran à l'ouverture, sans connexion ni défilement : les écrans derrière un compte s'importent en capture.
- Pas de comptes : l'app suppose un seul designer, sur son ordinateur.
- Une maquette d'ordinateur testée sur téléphone réduit les cibles (Q-02).
