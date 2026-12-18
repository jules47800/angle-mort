# Angle mort — l'application

Prototype fonctionnel du SaaS : studio IA qui recrée l'interface et prépare les tests, pari scellé, panel IA, séance live avec QR code ou lien, révélation, rapport avec diagnostic IA.

## Le studio IA, point de départ (DEC-61 à DEC-63)

`/tests/studio` : donne un **dépôt GitHub public**, une **page web publique**, du **code** ou des **captures**, et choisis téléphone ou ordinateur.

1. L'IA lit la source, choisit 3 à 7 écrans et écrit 2 à 5 **tests de parcours** (mission, rappel, écran de départ, écran d'arrivée, risque repéré).
2. Elle **recrée chaque écran à l'identique** en HTML et CSS, relié aux autres (`data-goto`), défauts compris. Un écran absent de la source mais nécessaire (une confirmation) peut être imaginé : il est étiqueté « imaginé, à vérifier ».
3. Le robot rend chaque écran (image et éléments cliquables), sans réseau.
4. Par défaut, **les liens de partage sont créés directement** et le panel IA est lancé (DEC-64) : il n'y a plus qu'à copier les liens. Le **pari est facultatif** : replié sous « Ajouter ton pari », possible jusqu'à la révélation (rien n'est visible avant).

Le participant fait le parcours sur son téléphone et touche « J'ai fini » ; on lui demande alors sa confiance. Le rapport gagne un onglet **Parcours** : direct, détour ou échec, entonnoir du chemin prévu, endroits où l'on s'arrête (l'angle mort : arrêté ailleurs mais sûr d'avoir réussi), chemins fréquents, gestes sans effet, carte de chaleur par écran. Le **panel IA fait le parcours** écran par écran, et le **correctif v2** est appliqué dans le code du prototype.

Dans l'éditeur d'un test de parcours : « Jouer » pour l'essayer, « Relier un élément » pour corriger un lien en un clic. Le chemin le plus court est recalculé à chaque changement.

Sécurité : le prototype tourne dans une iframe `sandbox` sans même origine, sous une politique CSP sans réseau ; aucun script de l'IA n'est gardé. Polices et images externes sont exclues, et les images de la source sont hébergées par Angle mort. Coût mesuré : 0,12 € pour 4 écrans depuis du code, 0,49 € pour 6 écrans depuis un dépôt GitHub. Le coût réel s'affiche à la fin de chaque analyse.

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
| Correctif v2 généré | Rapport, « Générer la v2 avec l'IA » | image : `google/gemini-nano-banana-3` ; parcours : le modèle du studio, sur le code | ≈ 0,03 à 0,10 € |
| Studio IA (plan et recréation) | `/tests/studio` | `anthropic/claude-sonnet-5.5` (`OPENROUTER_MODEL_PROTOTYPE`) | 0,10 à 0,50 € par analyse |
| Panel IA en parcours | D4, test de parcours | comme le panel, un appel par écran traversé | ≈ 0,02 € pour 6 parcours |

Les résultats du panel et des agents restent scellés jusqu'à la révélation, comme le pari. Une maquette retouchée par l'IA arrive en brouillon, avec un avertissement : on vérifie chaque texte avant de parier.

## Serveur MCP : tester un projet depuis Claude Code (DEC-65)

L'app expose un serveur MCP (Streamable HTTP) sur `http://localhost:3000/api/mcp`. Ouvre Claude Code **dans le projet à tester** : il peut envoyer son code au studio, regarder chaque écran recréé, le corriger avec le vrai code, écrire les tests et te rendre les liens de partage.

**Brancher (une fois, pour tous tes projets).** Il faut un jeton dans `web/.env.local` (`ANGLE_MORT_MCP_TOKEN`, 16 caractères au moins ; la commande pour en générer un est dans `.env.example`), et l'app lancée (`npm run dev`). Depuis le dossier `angle-mort`, sans recopier le jeton à la main :

```bash
# Git Bash
TOKEN=$(grep -E '^ANGLE_MORT_MCP_TOKEN=' web/.env.local | cut -d= -f2- | tr -d '\r"')
claude mcp add --transport http --scope user angle-mort http://localhost:3000/api/mcp --header "Authorization: Bearer $TOKEN"
```

```powershell
# PowerShell
$t = ((Get-Content web\.env.local | Select-String '^ANGLE_MORT_MCP_TOKEN=').Line -split '=', 2)[1].Trim('"')
claude mcp add --transport http --scope user angle-mort http://localhost:3000/api/mcp --header "Authorization: Bearer $t"
```

Vérifie avec `claude mcp list` (« angle-mort … ✔ Connected »), puis ouvre une nouvelle session ou tape `/mcp`. `--scope user` rend le serveur disponible dans tous tes projets ; sans cette option, il ne l'est que dans le dossier où tu as lancé la commande. Claude sur le web (claude.ai) ne peut pas joindre un serveur en `localhost`.

**L'utiliser.** Dans le projet à tester, lance le prompt `/mcp__angle-mort__tester_mon_projet` (ou demande « teste l'UX de ce projet avec Angle mort »). Claude :
1. envoie les fichiers du projet (`studio_generate`, type `fichiers`, dépôt privé possible) ou l'adresse de son serveur de dev (type `url`, `localhost` accepté) ;
2. suit l'analyse (`studio_status`), puis regarde chaque écran recréé, image comprise (`get_screen`) ;
3. corrige ce qui diffère du vrai code (`update_screen`, `link_element`) ;
4. relit ou écrit les tests (`update_test`, `add_test`) ;
5. partage (`share_test`) et te rend un tableau des liens.

Le pari reste facultatif, et il est toujours le tien (`seal_bet`).

**Tous les outils.**
- Studio : `studio_generate`, `studio_status`, `studio_list`, `get_screen`, `update_screen`, `link_element`.
- Tests : `add_test`, `update_test`, `share_test`, `list_tests`, `get_test`, `create_test` (capture), `review_mission`, `seal_bet`, `open_session`, `get_status`.
- IA et résultats : `run_panel`, `run_agents`, `reveal`, `get_results` (parcours compris), `get_diagnostic`, `run_diagnostic`, `generate_fix_v2`, `analyze_repo`.
- Prompt : `tester_mon_projet`.

**Garde-fous**, les mêmes que dans l'interface (`src/lib/commands.ts`) :
- aucun résultat avant la révélation : `get_results` refuse, `get_status` ne donne que des compteurs ;
- le pari est irréversible et ses chiffres doivent venir du designer, jamais de l'agent ;
- un prototype ne se modifie plus dès qu'un participant a commencé l'un de ses tests ou qu'un pari y est scellé ;
- `localhost` n'est accepté que par le MCP, jamais le reste du réseau local ;
- sans jeton, ou avec un mauvais jeton, le serveur répond 401 : il écoute sur le réseau local pour les téléphones de la salle, il ne doit pas être pilotable par n'importe qui sur le Wi-Fi.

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
