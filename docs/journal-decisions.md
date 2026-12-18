# Journal des décisions UX/UI — Angle mort

Chaque décision a un code (`DEC-xx`) repris dans les annotations des wireframes.
Statuts : **Validé** (tranché avec l'équipe) · **Proposé** (à valider) · **À tester** (validé mais à confirmer par un test utilisateur).

| Code | Décision | Statut |
|---|---|---|
| DEC-01 | Positionnement : mesurer l'écart entre ce que le designer croit et ce que les gens font | Validé |
| DEC-02 | Le designer parie sur un taux de réussite + 1 à 3 zones à risque | Validé |
| DEC-03 | Le pari est scellé avant que le panel IA ne tourne | Proposé |
| DEC-04 | Révélation différée : aucun clic visible pendant le test | Validé |
| DEC-05 | Confiance demandée après le clic, en 3 gros boutons | Proposé |
| DEC-06 | Panel synthétique = prédiction IA (fusion des deux fonctions) | Validé |
| DEC-07 | Personas définis par traits comportementaux, pas par démographie | Validé |
| DEC-08 | Modèles via OpenRouter | Validé (portée à préciser, voir Q-01) |
| DEC-09 | Diagnostic IA formulé en hypothèses avec preuves, jamais en verdicts | Validé |
| DEC-10 | Démarche : wireframes basse fidélité, puis code | Validé |
| DEC-11 | Participants sans compte, via QR code, anonymes | Proposé |
| DEC-12 | Script d'accueil « on teste l'interface, pas toi » | Proposé |
| DEC-13 | Démo sur une marque fictive (« Rail Léman »), pas sur SNCF | Remplacé par DEC-23 pour la démo ; Rail Léman reste l'exemple des wireframes |
| DEC-14 | Un seul clic par mission (test du premier clic) | Proposé |
| DEC-15 | Carte de chaleur en palette séquentielle perceptuelle, jamais arc-en-ciel | Proposé |
| DEC-16 | Clics simulés en contour, clics humains en remplissage | Proposé |
| DEC-17 | Score de lucidité du designer dans le tableau de bord | Proposé |
| DEC-18 | Une page produit pour Angle mort, construite sur les 10 erreurs mesurées par Baymard | Validé (transposition à tester) |
| DEC-19 | Trois sources de test : maquette, URL, dépôt GitHub | Validé (ordre de réalisation proposé) |
| DEC-20 | L'IA choisit la forme de proposition la plus pertinente selon l'app, le designer valide | Validé (validation par le designer : proposé) |
| DEC-21 | Résultat personnel du participant seulement s'il le demande | Validé |
| DEC-22 | Deux modes : séance live et lien à partager | Validé |
| DEC-23 | Démo : le jury teste notre propre page produit, version piégée puis corrigée | Validé |
| DEC-24 | Direction artistique : A « Instrument », avec la mise en scène de B pour la révélation | Validé |
| DEC-25 | Donner de l'âme sans toucher aux données : tampons, microcopie, visuels générés plus tard | Validé |
| DEC-26 | La haute fidélité raconte le scénario de la démo (nos tarifs piégés) | Validé |
| DEC-27 | Pile de la v1 : Next.js, SQLite local, sondage, OpenRouter côté serveur | Validé (base locale demandée par Jules) |
| DEC-28 | Le curseur du pari n'a pas de valeur par défaut | Proposé |
| DEC-29 | Les clics sont regroupés d'abord par les zones nommées par le designer | Proposé |
| DEC-30 | Panel IA : un appel indépendant par passage, un seul modèle, coordonnées sur l'image | Proposé |
| DEC-31 | Le diagnostic IA part en coulisse dès « Clore et révéler » | Proposé |
| DEC-32 | Les données de démo sont étiquetées « fictives » sur chaque écran | Validé |
| DEC-33 | Règle « le panel a vu l'angle mort » : au moins la moitié de la proportion humaine | À tester |
| DEC-34 | Le diagnostic désigne une zone par son nom, et ses réponses vides sont écartées | Validé (constaté en test réel) |
| DEC-35 | Serveur MCP intégré à l'app, protégé par jeton, soumis aux mêmes règles que l'interface | Validé (demandé par Jules) |
| DEC-36 | Relecteur de mission par l'IA, à la demande, sans rien modifier sans le designer | Proposé |
| DEC-37 | Compatibilité agents : de vrais agents IA de plusieurs modèles tentent la mission | Validé (idée de Jules, Q-01) |
| DEC-38 | Correctif v2 généré par l'IA, livré en brouillon à vérifier | Proposé |
| DEC-39 | Panel IA en réflexion courte : un premier clic est un réflexe | Proposé |
| DEC-40 | Menu « … » sur les tests du tableau de bord, suppression confirmée | Validé (demandé par Jules) |
| DEC-41 | Code d'accès pour l'espace designer, participants et page produit restent publics | Validé (sécurité de la séance live) |
| DEC-42 | Page produit W1 codée : vrais chiffres ou exemple étiqueté, calculateur testé | Validé |
| DEC-43 | Visuels générés (encre, papier, une touche d'orange sur l'angle mort), décoratifs | Validé (demande de Jules, DEC-25) |
| DEC-44 | Lien à partager : information avant le test et droit de retrait, sans mur de consentement | Proposé (répond à Q-09) |
| DEC-45 | Source URL : capture par robot, éléments cliquables, audit WCAG, agents qui lisent l'accessibilité | Validé (DEC-19, étape 2) |
| DEC-46 | Source GitHub : écrans repérés, audit du code, propositions de l'IA validées par le designer | Validé (DEC-19, étape 3) |
| DEC-47 | Page Personas : créer ses personas par curseurs de comportement, texte modèle retouchable | Validé (maquette D4) |
| DEC-48 | Dessin des zones au clavier, libellé repris de l'élément détecté | Validé (accessibilité) |
| DEC-49 | Objectif de réponses et clôture automatique des séances ; résultats scellés pour les liens | Validé (répond à Q-07 et Q-08) |
| DEC-50 | Libellé du 3e bouton de confiance réglable par test | Validé (répond à Q-04) |
| DEC-51 | Prix fictifs à source unique, cohérence vérifiée par un test | Validé (répond à Q-11) |
| DEC-52 | Suivi du regard expérimental : accord explicite, calcul sur l'appareil, verdict vu / pas vu | Validé (IDEE-02, proposé par Jules) |
| DEC-53 | Séance live en HTTPS par tunnel ; suivi du regard proposé aussi sur téléphone | Validé (débloque DEC-52 en salle) |
| DEC-54 | Avant / après : comparer une v2 à sa v1, avec un verdict | Validé |
| DEC-55 | Marges d'erreur : un taux se lit toujours avec sa marge | Validé |
| DEC-56 | Tableau de bord : pari face au réel, prochaine étape, filiation | Validé |
| DEC-57 | Corrections d'interface issues de l'audit | Validé |
| DEC-58 | Objectif de réponses : afficher la marge attendue | Validé |
| DEC-59 | Copier le résumé, prêt à coller dans une messagerie | Validé |
| DEC-60 | Révélation : rien de dévoilé trop tôt, 4ᵉ temps Avant / après | Validé |
| DEC-61 | Studio IA : l'IA recrée l'interface et prépare les tests, c'est la porte d'entrée | Validé |
| DEC-62 | Tests de parcours : naviguer, finir soi-même, et voir où l'on décroche | Validé |
| DEC-63 | Correctif v2 d'un parcours : l'IA corrige le code, pas une image | Validé |
| DEC-64 | Liens créés directement par le studio, pari facultatif (jusqu'à la révélation) | Validé |
| DEC-65 | MCP pour travailler depuis le projet : fichiers et serveur local, voir, corriger, écrire, partager | Validé |

---

## DEC-01 — Positionnement

**Question.** Les tests du premier clic existent déjà (Maze, Lyssna, Chalkmark d'Optimal Workshop). Qu'apporte Angle mort ?

**Choix.** Les outils existants mesurent *où* les gens cliquent. Angle mort mesure deux écarts :
1. entre ce que **le designer croit** et ce que les gens font (le pari) ;
2. entre ce que **les participants croient** et ce qu'ils font (la confiance déclarée).

Le quadrant « sûr mais faux » est l'angle mort qui donne son nom au produit : l'utilisateur se trompe sans le savoir, donc il ne cherche pas d'aide et ne revient pas en arrière.

**Pourquoi le premier clic.** Selon Bailey et Wolfson (*First click usability testing*, usability.gov), un participant qui réussit son premier clic réussit la tâche dans 87 % des cas, contre 46 % sinon. *(Chiffre à revérifier à la source avant le dossier final.)*

**À faire.** Tableau de concurrence dans le dossier : Maze, Lyssna, Chalkmark, Synthetic Users.

## DEC-02 — Ce que le designer prédit

**Options.** (a) la zone où il pense qu'on cliquera ; (b) un taux de réussite + des zones à risque ; (c) 10 jetons à répartir.

**Choix.** (b). Avec (a), le designer pointe toujours le bon bouton : la prédiction est infalsifiable et n'apprend rien. Avec (b), il formule une hypothèse mesurable (le taux) et nomme ses doutes (les zones à risque). Chaque zone à risque demande une raison en une ligne, ce qui oblige à expliciter son modèle mental.

**Ce qu'on mesure.** L'écart entre le taux parié et le taux réel ; les zones à risque touchées et celles que personne n'a touchées ; les zones d'erreur que le designer n'avait pas vues.

## DEC-03 — Pari scellé avant le panel IA *(proposé)*

**Problème.** Si le designer voit la prédiction du panel IA avant de parier, il s'aligne dessus : c'est le **biais d'ancrage** (Tversky et Kahneman, 1974). La comparaison Designer / IA / Humains n'aurait plus de sens.

**Choix proposé.** Ordre imposé dans le parcours : maquette et mission, puis pari (scellé, non modifiable), puis panel IA (résultats cachés jusqu'à la révélation). Le bouton « Sceller » explique pourquoi c'est irréversible.

**Coût UX assumé.** Le designer perd en liberté (pas de retour en arrière). On le compense par une explication au moment de sceller, et par la possibilité de dupliquer le test.

## DEC-04 — Révélation différée

**Problème.** Si les clics s'affichent en direct au vidéoprojecteur, les derniers participants copient les premiers. C'est la **preuve sociale** (expériences de conformité d'Asch, 1951). Or une foule n'est « sage » que si ses avis sont **indépendants** (Surowiecki, *The Wisdom of Crowds*, 2004).

**Choix.** Pendant le test, l'écran partagé n'affiche qu'un compteur (« 4 / 5 ont répondu »). La révélation se fait en trois temps, à l'initiative du présentateur : les chiffres, puis la carte, puis l'angle mort. On y gagne des données propres et un effet de suspense en soutenance.

## DEC-05 — Recueil de la confiance *(proposé)*

**Choix proposé.** Une question **après** le clic, jamais avant : la poser avant ferait réfléchir davantage le participant et changerait son clic. Trois gros boutons empilés en bas d'écran, dans la zone du pouce (Hoober, 2013), d'au moins 56 px de haut (WCAG 2.2, cible de 44 px au niveau AAA) :
- « J'en suis sûr »
- « Je pense »
- « J'ai deviné »

**Pourquoi 3 niveaux et pas un curseur.** Un geste au lieu d'un réglage fin ; le curseur ralentit et sa précision est illusoire. Pas de niveau neutre : chacun des trois a un sens.

**À tester.** Les libellés : « J'ai deviné » peut gêner (aveu). Alternative : « Au hasard ».

## DEC-06 — Fusion prédiction IA et panel synthétique

**Problème.** « Prédiction IA des clics » et « participants synthétiques » font la même chose : une IA devine où les gens cliqueront. Les présenter séparément ressemblerait à un doublon.

**Choix.** Le panel de personas synthétiques passe le test ; **la somme de leurs clics est la prédiction IA**. La révélation compare trois couches : Designer, Panel IA, Humains. La place libérée sert au Diagnostic (DEC-09).

**Position à tenir devant le jury.** Le panel IA ne remplace pas les humains : Angle mort **mesure l'écart** entre le simulé et le réel à chaque test. Voir l'article de NN/g *Synthetic Users: If, When, and How to Use AI-Generated "Research"* (2024) : c'est l'objection qu'on nous fera, on la retourne en fonctionnalité.

## DEC-07 — Personas par traits comportementaux

**Problème.** Des personas démographiques (« Michel, 72 ans ») produisent des caricatures, comme le senior qui se trompe forcément.

**Choix.** Un persona est un jeu de curseurs : aisance numérique, rythme (pressé ↔ attentif), vue (bonne ↔ basse vision), habitudes (iPhone/Android, applis concurrentes déjà utilisées), langue (natif ↔ langue seconde). Le prénom et l'avatar ne sont que de l'habillage.

**Bonus méthode.** Chaque persona passe le test plusieurs fois : une IA ne répond pas toujours pareil, donc on affiche une **distribution**, pas une certitude.

## DEC-08 — Modèles via OpenRouter

**Choix.** Une seule API (OpenRouter) qui donne accès à plusieurs modèles (Claude, GPT, Gemini…). On n'a qu'une clé à gérer, et les coûts sont réunis au même endroit.

**Point ouvert (Q-01).** Varier les modèles ne simule pas des humains différents. En revanche, ça a du sens pour la **compatibilité agents** : un agent IA est un vrai type d'utilisateur, et il tourne sur un vrai modèle.

## DEC-09 — Diagnostic en hypothèses

**Choix.** Après la révélation, l'IA analyse le quadrant « sûr mais faux ». Chaque sortie est une **hypothèse** avec :
- ses preuves (nombre de clics, niveau de confiance, personas concernés) ;
- un correctif proposé, dessiné sur la maquette ;
- un bouton « Tester un correctif (v2) », qui boucle sur un nouveau test.

**Pourquoi.** L'IA peut se tromper. Présenter un verdict contredirait le message du produit (« vérifie tes certitudes »). Les boutons « Utile » / « Pas convaincu » mesurent la qualité du diagnostic.

## DEC-10 — Démarche

Wireframes basse fidélité (gris, sans direction artistique), pour discuter structure et parcours sans débattre de couleurs. Ensuite, la haute fidélité est codée directement dans l'app.

## DEC-11 — Participants sans compte *(proposé)*

Scan du QR code, puis la mission tout de suite. Pas de compte, pas de nom, pas de cookie publicitaire. On réduit la friction (un test de 30 secondes ne vaut pas une inscription), et l'anonymat favorise un comportement naturel.

## DEC-12 — Script d'accueil *(proposé)*

« On teste l'interface, pas toi. Il n'y a pas de mauvaise réponse. » Formule classique des tests utilisateurs (Krug, *Rocket Surgery Made Easy*, 2010) : elle réduit l'anxiété d'évaluation, qui pousse à des clics prudents et non naturels.

## DEC-13 — Marque fictive pour la démo *(proposé)*

« Rail Léman » plutôt que SNCF Connect :
- le jury connaît déjà l'appli SNCF, son modèle mental fausserait le test ;
- on évite d'imiter une vraie marque ;
- on peut **concevoir exprès** un défaut plausible et l'annoncer à la révélation.

## DEC-14 — Un seul clic par mission *(proposé)*

On mesure le premier clic, pas un parcours sur plusieurs écrans. C'est réaliste à coder en vibecoding, le premier clic est le meilleur indicateur de réussite (DEC-01), et le participant ne passe que 30 secondes.

## DEC-15 — Palette de la carte de chaleur *(proposé)*

Palette séquentielle perceptuellement uniforme (type *viridis*), jamais arc-en-ciel (Borland et Taylor, *Rainbow Color Map (Still) Considered Harmful*, 2007). Lisible pour les daltoniens, lisible au vidéoprojecteur, et l'ordre des intensités est perçu correctement.

## DEC-16 — Simulé contre réel *(proposé)*

Clics humains en remplissage (carte de chaleur), clics du panel IA en contours. Le simulé ne doit jamais avoir l'air aussi « vrai » que le réel : c'est une question d'honnêteté graphique.

## DEC-17 — Score de lucidité *(proposé)*

Le tableau de bord suit l'écart moyen entre les paris du designer et la réalité, test après test. La vraie valeur du produit, c'est d'améliorer l'intuition du designer : c'est un apprentissage par la calibration (Lichtenstein, Fischhoff et Phillips, *Calibration of probabilities*, 1982).

## DEC-18 — Page produit fondée sur Baymard

**Source.** Baymard Institute, *Product Page UX 2026: 10 Pitfalls and Best Practices* (Edward Scott ; publié le 24 oct. 2023, mis à jour le 18 mars 2026). Benchmark de 155+ grands sites e-commerce américains et européens, 30 000+ notes attribuées à la main. Seulement 48 % des sites ordinateur ont une page produit « correcte » ou mieux (38 % sur mobile, 36 % en appli).

**Ce qu'on en fait.** Angle mort n'est pas un site e-commerce, mais il a une page produit (sa vitrine et ses tarifs). On transpose les 10 erreurs une par une. C'est une **hypothèse** : les chiffres de Baymard viennent de l'e-commerce, pas du SaaS. On le dit honnêtement dans le dossier, et on teste notre page (DEC-23).

| # | Erreur mesurée par Baymard (% des sites qui la font) | Transposition sur la page d'Angle mort |
|---|---|---|
| B1 | Tailles dans une liste déroulante (57 %) | Forfaits et nombre de participants en boutons visibles |
| B2 | Pas d'image qui montre l'échelle (37 %) | Une vraie capture de rapport, lisible, pas une illustration |
| B3 | Produit pas montré « porté » (23 %) | Le produit en situation : photo d'une séance live en salle |
| B4 | Sauvegarde qui exige un compte (89 %) | « Créer un test sans compte » |
| B5 | Pas de prix à l'unité (81 %) | Prix par participant |
| B6 | Coût total absent de la page (67 %) | Calculateur du coût total affiché par défaut, crédits IA compris |
| B7 | Politique de retour introuvable (44 %) | Résiliation, remboursement et suppression des données près du bouton et dans le pied de page |
| B8 | Pas d'option cadeau (78 %) | **Non transposé** : pas de sens pour un SaaS, on ne force pas |
| B9 | Avis négatifs sans réponse (89 %) | Une critique affichée avec la réponse de l'équipe, dans un style distinct |
| B10 | Photos des clients dans les avis non navigables (63 %) | Avis accompagnés de la capture du résultat, en carrousel |

Wireframe : W1 sur le canvas.

## DEC-19 — Trois sources de test

**Choix de Jules.** Le designer peut tester une maquette (image, Figma), une URL, ou un dépôt GitHub.

**Ma réserve.** Tester seulement du code, c'est tester tard, quand corriger coûte cher. La maquette reste donc la porte d'entrée principale. Et reconstruire les écrans d'une app à partir de son code est très difficile (compiler, données, connexions).

**Ordre de réalisation proposé.**
1. Maquette (image) : le cœur, indispensable pour la démo.
2. URL : un robot parcourt les pages publiques, capture chaque écran et lit son code (libellés, accessibilité). C'est là que se fait la **compatibilité agents** : un agent IA tente la mission sur la vraie page.
3. GitHub : on lit le code pour l'audit (libellés, accessibilité) et on parcourt la préproduction déployée, plutôt que de recompiler l'app nous-mêmes.

## DEC-20 — Propositions IA « selon l'app »

**Choix de Jules.** L'IA choisit la forme la plus pertinente : variantes à tester en A/B, capture des écrans existants, correctifs.

**Ajout proposé.** L'IA **recommande** avec une phrase de justification, le designer **valide** avant toute diffusion. Sinon, le designer ne sait plus ce qu'il teste, ce qui contredit le principe du produit (« l'IA propose, les humains tranchent »).

## DEC-21 — Résultat personnel à la demande

Après la révélation, le participant voit un bouton « Voir mon résultat ». Rien ne s'affiche sans qu'il le demande. On respecte ceux qui ne veulent pas savoir, et personne n'est exposé devant les autres.

## DEC-22 — Séance live et lien à partager

- **Lien à partager** (asynchrone) : de gros échantillons, envoyés à ses propres utilisateurs. Ça règle le problème des cartes de chaleur à 5 points.
- **Séance live** (QR code, salle, révélation) : le moment fort de la soutenance.

L'étape 4 de la création d'un test s'appelle désormais « Diffusion ».

## DEC-23 — Démo sur notre propre page produit

Le jury teste sur son téléphone la page tarifs d'Angle mort (W2). Mission : « Combien te coûtera un test avec 50 participants ? ». Le piège est l'erreur B6 de Baymard : le prix mensuel est en gros, les crédits IA sont dans une note en petit. Angle mort attendu : toucher le prix, sûr que c'est le total.

À la révélation, on annonce que le piège est voulu, puis on montre la page corrigée (W1). Le message : « on a fait passer notre propre produit par Angle mort ».

---

## DEC-24 — Direction artistique

Choix de Jules : **A « Instrument »** (papier, encre, un seul orange réservé à l'angle mort, typo suisse, chiffres en mono), avec la **mise en scène de B** pour la seule révélation : décompte 3-2-1 (écran R0) et projecteur qui assombrit tout sauf l'angle mort pendant 2 secondes (R3). Pas de thème sombre. Détails et contrastes : `docs/direction-artistique.md`.

## DEC-25 — Donner de l'âme

Jules trouve A un peu froid. On ne met pas le fun dans les données, parce que leur sérieux fait la crédibilité de la mesure. On le met dans trois leviers :
- **les tampons** de rapport de labo : « SCELLÉ » à l'encre sur le pari, « ANGLE MORT » en orange à la révélation (la seule touche penchée de l'interface), « À VÉRIFIER » sur les hypothèses de l'IA ;
- **une microcopie qui tutoie et sourit** sans culpabiliser (« Comme presque tout le monde », « C'est le designer qui va transpirer ») ;
- **des visuels à générer plus tard** avec les skills d'images, réservés en pointillés dans les maquettes (accueil et fin du participant, page produit, avis).

Pendant le test (P3, P4), l'habillage reste **neutre** : la marque ne doit pas influencer le clic mesuré.

## DEC-26 — La haute fidélité raconte la démo

Les wireframes gardaient l'exemple Rail Léman. La haute fidélité suit le scénario de la soutenance (DEC-23) : la mission « Combien vas-tu payer, tout compris ? » sur nos tarifs v1, le diagnostic qui propose d'afficher le coût total, et la page W1 qui l'applique.

---

## DEC-27 — Pile de la v1

Jules a demandé Next.js ou Astro, avec une base locale. Next.js, parce qu'Angle mort est une application (formulaires, temps réel, API), pas un site de contenu.
- **SQLite intégré à Node** (`node:sqlite`) : un fichier, aucune compilation native sous Windows, rien à installer pour le jury.
- **Sondage** (toutes les 1 à 4 s) à la place de Supabase Realtime : pour 40 téléphones, c'est suffisant et ça résiste mieux à un Wi-Fi de salle instable. Supabase reste l'option pour un déploiement en ligne.
- **OpenRouter côté serveur** : la clé ne quitte jamais le serveur (`.env.local`).

## DEC-28 — Pas de valeur par défaut sur le pari *(proposé)*

Un curseur pré-réglé sur 50 % ou 70 % est lui-même une ancre (Tversky et Kahneman, 1974) : le designer ajusterait autour de ce chiffre au lieu de parier. Le curseur n'affiche ni poignée ni remplissage tant que le designer ne l'a pas touché, et « Sceller » reste désactivé. Coût UX : un geste de plus.

## DEC-29 — Regroupement des clics *(proposé)*

Un algorithme de proximité seul coupait le « prix » en deux groupes et faisait mentir la phrase de la révélation. Les zones que le designer a nommées (bonne réponse, zones à risque) servent de **zones d'intérêt** : un clic dedans appartient à cette zone. Les autres clics sont regroupés par proximité (« zone A », « zone B »), et la carte les signale comme « personne ne l'avait vue venir ». Effet de bord utile : les libellés du designer reviennent dans les phrases de la révélation.

## DEC-30 — Fonctionnement du panel IA *(proposé)*

- **Un appel par passage**, sans mémoire des autres réponses : comme les humains (DEC-04), les réponses simulées doivent être indépendantes.
- **Un seul modèle** (Gemini Flash par défaut, choisi pour son pointage sur image) : varier les modèles ne simule pas des humains différents (Q-01). Ce sont les personas qui varient.
- Le modèle répond par un point (0 à 1000 sur chaque axe), la confiance avec les mêmes trois niveaux que les humains, l'élément touché et une phrase de pensée. La réussite est calculée par **la même règle** que pour les humains.
- Les résultats restent cachés jusqu'à la révélation (DEC-03) : l'écran ne montre qu'une progression.

## DEC-31 — Diagnostic lancé en coulisse *(proposé)*

Le diagnostic demande une vingtaine de secondes. Il démarre au clic sur « Clore et révéler », pendant que la salle regarde le décompte et les trois écrans : quand le présentateur clique « Pourquoi ? », il est prêt. Le modèle ne reçoit que des chiffres déjà calculés et l'image, avec la consigne de ne citer que ces chiffres.

## DEC-32 — Données fictives étiquetées

Le bouton « Préparer la démo » crée un exemple révélé avec 34 participants et un panel inventés. Ils portent l'étiquette « données fictives » sur le tableau de bord, dans l'en-tête du test et sur le nom de la séance. Les vraies données d'étudiants restent à collecter (Q-07).

## DEC-33 — « Le panel a vu l'angle mort » *(à tester)*

Règle proposée : le panel a vu l'angle mort si sa part de réponses « sûres mais ratées » dans la zone de l'angle mort atteint au moins la moitié de la part humaine. Exemple de la démo : 3 sur 30 côté IA (10 %) contre 12 sur 34 côté humains (35 %), donc non. À la révélation, la carte nuance : « Il est tombé dans le piège, mais sans en être sûr ». Seuil arbitraire, à discuter avec l'équipe.

## DEC-34 — Fiabiliser le diagnostic IA

Constaté pendant les premiers essais avec un vrai modèle (Claude Sonnet 5.5, 18 déc.) :
- **Le modèle pointe mal.** Une hypothèse sur le prix encadrait le bouton « Choisir Pro ». Il ne donne plus de coordonnées : il choisit la zone à corriger dans une liste fermée (bonnes réponses, zones à risque du pari, groupes de clics), qu'on dessine ensuite nous-mêmes. Les données qu'il reçoit ne contiennent plus de coordonnées non plus, seulement des positions lisibles (« en haut, à gauche »).
- **Un format valide n'est pas un contenu valide.** Une réponse est arrivée avec « x » comme preuve et comme correctif. Chaque hypothèse est maintenant contrôlée (titre, au moins une vraie preuve, un correctif d'au moins une phrase) ; si rien ne passe, on relance une fois, puis on affiche une erreur claire plutôt qu'un diagnostic creux.
- **Le texte laissait passer des noms de champs internes** (« surs_mais_rates = 2 »). Le prompt fixe des règles d'écriture : titres courts, preuves en une phrase, rien de technique.
- **Petit échantillon.** Sous 10 participants, le rapport prévient que les hypothèses sont fragiles, et le modèle doit garder une confiance faible ou moyenne. C'est la même honnêteté que pour les cartes de chaleur à 5 points (DEC-22).

## DEC-35 — Le serveur MCP

Idée de Jules (IDEE-01), réalisée. Le serveur est **dans l'app** (`/api/mcp`), pas à côté : il appelle les mêmes règles que l'interface (`commands.ts`), donc un agent ne peut pas faire ce qu'un designer ne peut pas faire. Trois garde-fous à présenter au jury :
- **pas de résultat avant la révélation**, même pour un agent (DEC-04) ;
- **le pari appartient au designer** : l'outil `seal_bet` et les consignes du serveur interdisent à l'agent de proposer un chiffre, sinon c'est l'IA qui ancre le designer (DEC-03, DEC-28) ;
- **un jeton obligatoire** : l'app écoute sur le réseau local pour les téléphones ; sans jeton, n'importe qui sur le Wi-Fi de la salle pourrait piloter les tests.

## DEC-36 — Relecteur de mission *(proposé)*

À la demande, dans D2. L'IA signale une mission qui souffle la réponse (elle reprend un mot de l'interface), qui décrit une action au lieu d'un objectif, ou qui demande plusieurs choses, et propose une réécriture. Rien ne change sans le clic du designer (DEC-20). Testé sur la mission piège « Clique sur Choisir Pro pour voir le coût total de 22 € » : les trois défauts sont repérés.

## DEC-37 — Compatibilité agents

Les contenus sont de plus en plus parcourus par des agents IA qui agissent pour un humain (idée de Jules). Trois agents de familles différentes (Claude, GPT, Gemini) reçoivent la mission et la capture, comme un agent de navigation. Ici, varier les modèles a du sens : chaque modèle est un vrai type d'utilisateur (Q-01). On mesure leur premier geste avec la même règle que pour les humains, et **ce qu'ils répondraient à leur utilisateur** : un agent qui répond « 19 € » transmet l'angle mort à un humain.

Premier essai réel (18 déc.) : les trois agents trouvent la note sur les crédits IA, là où les humains pressés s'arrêtent au prix. Le piège de nos tarifs vise les humains, pas les agents. C'est un résultat à montrer, pas à cacher.

## DEC-38 — Correctif v2 généré *(proposé)*

Depuis une hypothèse du diagnostic, un modèle d'image retouche la maquette pour appliquer le correctif. Le résultat arrive **en brouillon**, avec un avertissement : un modèle d'image peut écrire une faute ou un faux prix, le designer vérifie et redessine la bonne réponse avant de parier (DEC-20). Premier essai : la note sur les crédits remonte sous le prix, tout le reste est identique, en 7 secondes. Le bouton « Importer ma v2 » reste là pour le designer qui préfère sa propre version.

## DEC-39 — Panel en réflexion courte *(proposé)*

Le modèle du panel « réfléchit » avant de répondre ; ses réponses étaient coupées faute de place. On lui demande un effort de réflexion bas : un premier clic humain est un réflexe, pas une délibération. Les agents, eux, gardent leur réflexion normale, puisqu'un vrai agent raisonne.

## DEC-40 — Actions sur les tests

Demande de Jules : un menu « … » par ligne du tableau de bord (renommer, dupliquer, rejouer la révélation, supprimer). Motif « menu button » de WAI-ARIA (flèches, Échap, clic à l'extérieur). La suppression ouvre une confirmation qui dit ce qui sera perdu (« les 34 réponses de participants »), avec le focus sur « Annuler » : la touche Entrée ne supprime jamais par erreur. « Dupliquer » est aussi l'issue de secours d'un pari scellé (DEC-03).

## DEC-41 — Verrou de l'espace designer

L'app écoute sur le réseau local pour que les téléphones de la salle la rejoignent. Sans verrou, n'importe quel appareil du même Wi-Fi pouvait ouvrir le tableau de bord, voir des résultats avant la révélation, ou supprimer un test : le jour de la soutenance, le jury est sur ce Wi-Fi.

Choix : un code designer (`ANGLE_MORT_DESIGNER_CODE`), saisi une fois par navigateur et retenu 30 jours par un cookie qui ne contient qu'une empreinte du code. Le verrou couvre les pages designer, les actions serveur et l'API des tests ; restent publics la page produit, le parcours participant, les images et le MCP (qui a son propre jeton). L'écran d'accès renvoie le participant égaré vers son code à 3 lettres. On n'a pas filtré par adresse IP : l'en-tête qui la porte se falsifie facilement sur un réseau local.

## DEC-42 — Page produit codée, sans mentir

La page W1 est maintenant la page d'accueil de l'app. Chaque bloc évite une erreur mesurée par Baymard (B1 à B10, voir DEC-18), avec trois règles d'honnêteté qui découlent du produit lui-même :
- **Le rapport de la vitrine (B2)** affiche les chiffres du dernier vrai test révélé de plus de 10 participants. S'il n'y en a pas, il montre l'exemple, étiqueté « Exemple » et « données fictives ». Une page qui vante la mesure ne peut pas truquer ses propres chiffres.
- **Les avis (B9, B10)** sont des exemples tant qu'on n'a pas recueilli les vrais (Q-07) : ils portent une étiquette qui le dit.
- **Le calculateur (B6)** et les tarifs piégés reposent sur une seule fonction de tarification, testée : 1 test Pro de 50 participants = 22 €, soit 0,44 € par participant. Quand un forfait ne convient pas (Étudiant au-delà de 30 participants), on le dit avant le paiement, avec le forfait qui convient.

Ajout par rapport à la maquette : une section « Compatibilité agents », qui montre le résultat réel de nos tarifs (les agents réussissent là où les humains pressés échouent) et mentionne le serveur MCP. Sur téléphone, l'en-tête ne garde que le logo et l'action principale.

## DEC-43 — Les visuels générés

Trois visuels comblent les emplacements réservés en DEC-25 : la séance en salle (page produit, B3 « le produit porté »), le réticule qui salue (accueil du participant) et la salle face à l'écran (fin du parcours live). Ils sont générés par un modèle d'image (`npm run visuels`, environ 0,04 $ chacun) avec une consigne de style commune : encre sur papier quadrillé, rendu risographie, **une seule touche d'orange, toujours sur l'angle mort** (la case du QR code, la case de la matrice). Ils sont convertis en WebP (de 22 à 110 Ko) pour les téléphones de la salle.

Ils sont décoratifs : texte alternatif vide pour les lecteurs d'écran, et jamais pendant le test lui-même (P3, P4 restent neutres). Sans les fichiers, l'app retombe sur les emplacements en pointillés.

## DEC-44 — Lien à partager : informer et permettre le retrait (répond à Q-09)

Avec le lien à partager, des inconnus testent depuis une adresse publique. Ce qu'on recueille est anonyme : le point touché, le niveau de confiance, le temps. Le seul lien avec l'appareil est un code technique gardé sur le téléphone, qui sert à reprendre le test si la page se recharge.

Choix : pas de mur de consentement, qui casserait le test de 30 secondes (et ferait fuir les participants qu'on veut justement mesurer), mais :
- **une information claire avant de commencer**, repliée sous « Ce qu'on garde de ta réponse » sur l'écran d'accueil : ce qui est gardé, ce qui ne l'est pas (ni nom, ni e-mail, ni cookie publicitaire), qui voit les réponses, et combien de temps ;
- **un droit de retrait en un clic** sur l'écran de fin (« Retirer ma réponse », avec confirmation) : la réponse est supprimée de la base et le code effacé du téléphone ;
- les réponses sont supprimées avec le test.

À faire valider par l'enseignant ou un juriste : la base légale (intérêt légitime ou consentement) et la durée de conservation exacte pour un vrai déploiement.

## DEC-45 — Source URL : le robot de capture

Deuxième source de test (DEC-19). Le designer colle l'adresse d'une page publique ; un robot (Chrome sans interface, piloté par `puppeteer-core`) l'ouvre au format d'un téléphone (390 × 844) ou d'un ordinateur (1440 × 900) et capture **l'écran tel qu'il s'affiche à l'ouverture** : c'est exactement ce que voit un participant avant son premier geste, donc ce que mesure un test du premier clic.

Le robot lit aussi le code :
- **les éléments cliquables visibles**, avec leur nom accessible (celui qu'annonce un lecteur d'écran). Pendant le dessin de la bonne réponse, ils apparaissent en pointillés : un clic dessus donne une zone qui épouse l'élément, au lieu d'un cadre à main levée ;
- **un audit rapide**, rattaché aux critères WCAG : éléments sans nom accessible (4.1.2), cibles de moins de 24 × 24 px (2.5.8), images sans `alt` (1.1.1), textes de moins de 12 px, page sans langue (3.1.1). Les éléments masqués visuellement (liens d'évitement) sont écartés ;
- pour la **compatibilité agents**, les agents reçoivent la liste des éléments avec leur nom, comme un vrai agent de navigation qui lit l'arbre d'accessibilité : un bouton sans nom devient invisible pour eux. L'accessibilité et la compatibilité agents se rejoignent.

Sécurité : seules les pages publiques sont visitées (adresse résolue et vérifiée, pas d'IP privée), et les requêtes de la page vers le réseau local sont bloquées pendant la capture, pour que l'app ne serve pas de relais vers le réseau de la salle.

## DEC-46 — Source GitHub : lire sans recompiler (répond à Q-10)

Troisième source (DEC-19). Plutôt que de recompiler l'app, ce qui est fragile (données, connexions, secrets), Angle mort **lit** le dépôt :
- il repère les écrans d'après les conventions des frameworks (Next.js App Router et Pages Router, Nuxt, Astro, SvelteKit ; les fichiers HTML seulement pour un site statique), segments dynamiques compris ;
- il audite une trentaine de fichiers par motifs : images sans `alt` (1.1.1), boutons-icônes sans nom (4.1.2), `div` cliquables sans rôle (2.1.1), contour de focus supprimé (2.4.7), page sans langue (3.1.1). C'est approximatif, et on le dit : la source URL vérifie ensuite la page rendue ;
- l'IA propose 3 à 5 tests (écran, mission rédigée comme un objectif, pourquoi, risque pressenti). **Le designer choisit** (DEC-20). S'il donne l'adresse de sa préproduction, le robot capture l'écran choisi ; sinon il importe sa capture.

Confiance (Q-10) : dépôts publics seulement, lecture seule par l'API publique de GitHub, **aucun jeton demandé, aucune copie gardée** ; la page le dit avant l'analyse, en une phrase. Demander un accès en écriture, ou même en lecture à des dépôts privés, aurait été disproportionné pour un test du premier clic.

Essai réel sur `shadcn-ui/taxonomy` : 14 écrans, 4 propositions (tarifs, facturation, inscription, tableau de bord), un contour de focus supprimé relevé. Disponible aussi dans le MCP (`analyze_repo`, et `create_test` avec `page_url`).

## DEC-47 — Créer ses personas

La page « Personas » (lien dans l'en-tête, et « + Créer un persona » depuis le panel) montre les six personas de base et ceux du designer. Créer un persona, c'est régler **trois curseurs de comportement** (aisance numérique, rythme, vue) et noter des habitudes. Le texte envoyé au modèle est **rédigé à partir des curseurs**, visible avant d'enregistrer, et retouchable. Le rappel sous le champ demande de garder des comportements, pas des clichés d'âge ou de genre (DEC-07) : un test unitaire vérifie que le texte généré ne parle jamais d'âge.

Six personas personnels au plus : chaque persona passe chaque test, et le coût du panel suit. Les personas de base ne se retirent pas, pour garder des panels comparables d'un test à l'autre.

## DEC-48 — Dessiner une zone sans souris

Dessiner la bonne réponse ou une zone à risque ne se faisait qu'à la souris ou au doigt : un designer qui navigue au clavier ou avec une aide technique était bloqué à la première étape. Ce serait gênant pour un outil qui audite l'accessibilité des autres.

Choix : la maquette devient focusable en mode dessin. Au clavier, un cadre apparaît ; les **flèches** le déplacent, **Maj + flèches** le redimensionnent, **Alt** affine le pas, **Espace** passe d'un élément détecté au suivant (pages capturées), **Entrée** valide, **Échap** annule. Une zone d'annonce (`aria-live`) décrit la position du cadre en pourcentages pour les lecteurs d'écran.

Au passage : quand la zone épouse un élément détecté, à la souris comme au clavier, son nom accessible devient le libellé de la zone (« « Choisir Pro » » au lieu de « la bonne réponse »). Ces libellés reviennent ensuite dans la révélation et le diagnostic (DEC-29). Les zones à risque du pari profitent aussi de l'accroche.

## DEC-49 — Objectif de réponses et clôture automatique (répond à Q-07 et Q-08)

**Q-07** (combien de participants, et quand ?) devient une fonction du produit. Chaque séance peut avoir un **objectif de réponses** ; on suggère 50 pour un lien, et on vise 30 pour une salle, seuil à partir duquel la carte de chaleur se lit. Le présentateur voit l'objectif sur l'écran de salle. Révéler sous 10 réponses reste possible, mais un avertissement le dit d'abord : « Seulement 4 réponses : la carte sera peu lisible. Visons 30. » On prévient, on ne bloque pas. Pour la soutenance, le plan reste humain : faire passer le lien à la classe une semaine avant, objectif 30, pour avoir une carte qui parle quand le jury ajoute ses 5 clics en direct.

**Q-08** (avec un lien, le designer voit-il arriver les résultats avant de clore ?) : **non**. Il ne voit qu'un compteur, comme en salle (DEC-04). Le lien **se ferme seul** à l'objectif ou à une date choisie à l'ouverture : le designer n'a aucune raison d'aller surveiller les premiers clics, ni la tentation de relancer la diffusion selon ce qu'il verrait. Son pari est scellé, ses données restent propres. Testé de bout en bout via le MCP : la séance se ferme à la 2ᵉ réponse sur un objectif de 2, et un 3ᵉ participant est refusé.

## DEC-50 — Le libellé du troisième bouton se règle par test (répond à Q-04)

« J'ai deviné » est franc mais sonne comme un aveu ; « Au hasard » est plus facile à dire mais peut sembler désinvolte. Plutôt que de trancher par une opinion, le designer choisit le libellé dans les réglages du test (« J'ai deviné » par défaut). Les deux comptent comme « hésitant » dans la matrice. Pour trancher vraiment, on fait deux séances, une par libellé, et on compare la part de « sûrs » : Angle mort mesure sa propre interface, comme il le fait pour les tarifs (DEC-23).

## DEC-51 — Des prix fictifs, mais cohérents partout (répond à Q-11)

Les montants restent fictifs et assumés comme tels : Pro 19 €/mois, Étudiant 5 €/mois (30 participants par test), Équipe 49 €/mois crédits IA compris, crédits IA 3 € par test (panel 2 €, diagnostic 1 €). Ce qui comptait dans Q-11, c'était la **cohérence** entre la page produit (W1), les tarifs piégés (W2), la v2 corrigée et le diagnostic de la démo.

Elle est maintenant garantie : une seule source (`web/src/lib/pricing.ts`) alimente le calculateur, et un test lit les maquettes de démo pour vérifier qu'elles affichent les mêmes montants (19 €, 5 €, 22 € tout compris, 30 participants). Changer un prix sans régénérer les maquettes (`npm run maquettes`) fait échouer les tests.

## DEC-52 — Suivi du regard, en option expérimentale (IDEE-02)

Idée de Jules : estimer, avec la caméra et l'accord explicite du participant, où il regarde avant son geste. C'est la question que pose l'angle mort : **a-t-il vu la bonne réponse sans la comprendre, ou ne l'a-t-il jamais vue ?** Deux défauts différents, deux correctifs différents (le message ou la visibilité).

Ce qui est codé :
- **Option par test**, désactivée par défaut, dans les réglages de la mission.
- **Accord explicite** du participant, sur un écran à part, avec « Non merci, continuer » au même niveau que « Oui ». L'écran dit exactement ce qui se passe : les images de la caméra ne quittent jamais l'ordinateur, seul le point regardé sur la maquette est envoyé ; la caméra s'éteint au geste ; le moteur de détection se télécharge depuis les serveurs de Google.
- **Calcul sur l'appareil** avec MediaPipe Face Landmarker (licence Apache 2.0, préférée à OpenFace, réservé à la recherche non commerciale, et à WebGazer, sous GPL) : position de l'iris dans chaque œil et position de la tête, puis calibration par régression sur 9 points, et un point de contrôle. Si la calibration est trop imprécise, ou la caméra refusée, on continue sans le regard, et la réponse compte autant.
- **Pendant le test**, une estimation toutes les 100 ms, ramenée sur la maquette, 300 points au plus ; la barre neutre affiche « ● regard suivi ».
- **Au rapport**, onglet « Angle mort » : parmi les participants trompés et suivis, combien ont vu la bonne réponse sans la choisir et combien ne l'ont jamais regardée, avec la carte de leurs regards. Le diagnostic IA reçoit ces chiffres.

Limites assumées, écrites dans l'interface : une webcam situe le regard à quelques centimètres près, donc la zone est élargie et le verdict demande au moins deux estimations dedans. La caméra exige une page sécurisée : **HTTPS ou localhost**. En séance live sur le Wi-Fi (HTTP), les téléphones ne peuvent pas l'utiliser ; l'option vise le lien à partager, sur ordinateur, après un déploiement en HTTPS. L'exemple de démo contient des traces de regard fictives pour montrer le rapport.

## DEC-53 — Séance live en HTTPS par tunnel, et regard aussi sur téléphone

La caméra n'est autorisée par les navigateurs que sur une page sécurisée. La séance live tournait en HTTP sur le Wi-Fi, donc le suivi du regard (DEC-52) y était impossible. Deux options :
- **un certificat auto-signé** (option `--experimental-https` de Next) : chaque téléphone de la salle afficherait une alerte de sécurité. Une alerte rouge au moment où l'on demande l'accès à la caméra, c'est le meilleur moyen d'obtenir des refus et de la méfiance. **Rejeté** ;
- **un tunnel HTTPS** (Cloudflare Tunnel, rapide, sans compte) : une vraie adresse `https://…trycloudflare.com`, un certificat valide, et le QR code de la salle la reprend automatiquement. **Retenu** : `npm run salle:https`.

Le suivi du regard est désormais proposé dès que la page est sécurisée, téléphones compris : le visage est proche et bien éclairé par l'écran, ce qui suffit au verdict « vue / jamais vue » (DEC-52).

Contrepartie assumée : pendant que le tunnel tourne, l'app est joignable depuis Internet. L'espace designer reste fermé par son code (DEC-41), le MCP par son jeton, et le parcours participant était déjà public par nature. On coupe le tunnel après la séance. Le lancement reste un geste du designer : l'outil ne l'ouvre jamais tout seul.

Vérification : le pipeline complet du regard a tourné avec une webcam simulée affichant un portrait de synthèse. La détection du visage et des iris fonctionne, la calibration est acceptée, et 24 estimations sont enregistrées en 2,4 s avec la réponse, avant que la caméra s'éteigne au geste. La précision réelle, elle, se mesurera sur de vrais participants (voir `docs/protocole-tests.md`).

## DEC-54 — Avant / après : la v2 fait-elle vraiment mieux ?

**Constat d'audit.** Les tests gardaient un lien vers leur version précédente (« Dupliquer en v2 », « Générer la v2 avec l'IA »), mais rien ne s'en servait. Or une v2 n'a qu'une question : est-ce mieux qu'avant ? Le designer devait ouvrir deux rapports et comparer de tête, ce qui garantit les erreurs de lecture.

**Décision.**
- Un onglet **Avant / après** apparaît dans le rapport dès que la version précédente est révélée. Il est placé juste après le résumé : c'est la question n° 1 d'une v2.
- La **phrase de tête répond** (« Cette version fait mieux : 32 % → 71 % ») avant tout graphique, comme le résumé (pyramide inversée).
- Un **graphique d'intervalles** montre chaque taux avec sa marge (DEC-55). Deux marges qui se chevauchent beaucoup se lisent sans statistique : pas de gagnant.
- Un **tableau** compare la réussite, les « sûrs mais ratés », le temps médian et l'effectif. Seule la réussite reçoit un verdict ; les autres lignes sont descriptives, et le temps n'est jamais jugé « mieux » ou « moins bien », seulement « plus rapide » ou « plus lent ». Une erreur est souvent rapide, une hésitation lente.
- Les **deux cartes de chaleur** sont côte à côte, chacune avec sa bonne réponse : on voit le piège se déplacer ou disparaître.
- Côté v1, le résumé signale qu'une suite a été testée, avec un lien vers la comparaison.

**Version précédente modifiable à tout moment** (éditeur, ou « Comparer avec une version précédente » dans le rapport), même après le scellé : c'est un lien de parenté, pas une donnée du test. Un menu natif plutôt qu'un composant maison (clavier, lecteur d'écran et mobile marchent d'office), enregistrement immédiat annoncé. Les cycles sont refusés, et supprimer une v1 détache ses suites au lieu de les laisser pointer dans le vide.

**Encre seule.** L'orange reste réservé à l'angle mort (DEC-25). La v1 est un point creux, la version courante un point plein : la forme porte l'identité, pas la couleur, et les valeurs sont écrites à côté.

**Démo.** L'exemple fictif a maintenant sa v2, fictive elle aussi et étiquetée : la soutenance peut montrer la boucle entière, du pari raté à la preuve que la correction marche.

## DEC-55 — Un taux se lit avec sa marge

Avec 20 à 40 participants, un taux de réussite bouge beaucoup d'une séance à l'autre : 11 réussites sur 34 (32 %) sont compatibles avec un vrai taux entre 19 et 49 %. Afficher « 32 % » seul invite à sur-interpréter. Pour Angle mort, c'est un comble : l'outil existe pour corriger les certitudes mal placées.

**Décision.**
- **Marge à 95 % (intervalle de Wilson)** sous le taux des humains, et en bande grise sur l'échelle du résumé : on voit d'un coup d'œil si le pari tombait dans la marge ou en dehors.
- **Comparaison de deux versions** par la méthode 10 de Newcombe (différence de deux proportions). Le verdict « fait mieux » n'est donné que si toute la marge de l'écart est positive. Sinon, on écrit « pas encore de gagnant », avec la fourchette de l'écart et **le nombre de réponses qu'il faudrait** pour trancher un écart de cette taille (risque 5 %, puissance 80 %).
- Ces méthodes sont celles recommandées pour les petits échantillons en recherche utilisateur (Sauro et Lewis, *Quantifying the User Experience*, 2016). Le Wald classique est trop optimiste sous n = 30.

Le vocabulaire reste celui du designer : « marge », « écart », « au-delà du hasard ». On ne parle ni de « p-value » ni d'« intervalle de confiance » dans l'interface. Le code (`src/lib/stats.ts`) est testé.

## DEC-56 — Tableau de bord : pari face au réel, prochaine étape, filiation

**Constat d'audit.** Le graphique « Écart pari / réel » ne montrait que l'écart, en barre sans axe. Avec un seul test révélé, c'était un pavé noir. On ne savait ni ce qu'on avait parié, ni ce qui s'était passé.

**Décision.**
- **Graphique en haltère** : une ligne par test révélé, sur une échelle 0–100 commune. Un anneau évidé pour le pari, un point plein pour le réel, et un trait pour l'erreur. Les deux ancres restent visibles, et la longueur du trait est l'erreur. Si le pari est juste, l'anneau entoure le point et on lit une cible : le réticule de la marque.
- **Les exemples fictifs ne comptent pas dans « Ta lucidité »**, sauf s'il n'y a rien d'autre à montrer. Dans ce cas, le chiffre est présenté comme l'exemple d'un autre designer (« ce designer se trompait de 21 points »). Un score personnel ne doit pas être pollué par des données inventées.
- **Prochaine étape en clair** sur chaque test non révélé (« Prochaine étape : dessiner la bonne réponse »). Reconnaître plutôt que se souvenir (Nielsen, heuristique 6) : on reprend un test laissé il y a une semaine sans rouvrir chaque écran.
- **Filiation** (« suite de « Tarifs v1 » ») sous le titre des v2.
- **« Préparer la démo »** reste accessible quand la démo est incomplète, en lien discret sous la liste, et plus seulement quand le tableau est vide.

## DEC-57 — Corrections d'interface issues de l'audit

Passage écran par écran, en designer, sur ordinateur et sur téléphone (390 px). Chaque point corrige un écart entre l'intention et ce qu'on voit réellement.

- **Curseur du pari** : sans valeur, Chrome remplissait quand même la piste jusqu'à 50 %, ce qui recréait l'ancrage qu'on voulait éviter (Tversky et Kahneman, 1974). La piste est désormais dessinée à la main, uniforme tant que rien n'est choisi, et remplie à l'encre ensuite.
- **Barre de rappel du participant** : sans rappel court, elle affichait « Mission : Ta mission ». Elle ne rappelait rien. Elle reprend maintenant la mission elle-même, tronquée proprement.
- **Indicateur « ● regard suivi »** : il était coupé avec la mission trop longue. Il est sorti de la zone tronquée, parce que le participant doit toujours savoir que la caméra tourne.
- **« Ce qu'on garde de ta réponse »** : le dépliant avait perdu son triangle (mise en page en flex), donc rien ne disait qu'il s'ouvrait. Il gagne un signe + / − (un signifiant, au sens de Norman).
- **Jargon de projet** : 19 renvois « (DEC-xx) » ou « (Q-xx) » étaient visibles dans l'interface et les messages d'erreur. Ils servent au journal, pas aux utilisateurs. Retirés du texte affiché, gardés dans le code.
- **Confiance en langage neutre** : « À quel point es-tu sûr ? » et « J'en suis sûr » excluaient la moitié des participants. Ils deviennent « Quelle confiance as-tu dans ton choix ? » et « Sans aucun doute », avec la même nuance de certitude.
- **« ont touché zone A »** : les groupes sans nom prennent leur article (« la zone A »).

## DEC-58 — Objectif de réponses : afficher la marge attendue

Le champ « objectif de réponses » proposait 30 ou 50 sans dire pourquoi. Combien recruter dépend de la précision voulue, et un designer ne sait pas convertir un effectif en précision.

**Décision.** Pendant la saisie, la marge attendue s'affiche sous le champ : « Marge attendue : environ ±13 points » pour 50 réponses, ±17 pour 30, ±10 pour 100. C'est le pire cas, à un taux de 50 %, annoncé poliment aux lecteurs d'écran. Le designer arbitre lui-même entre effort de recrutement et précision, au lieu d'un chiffre magique. C'est la même marge que celle du rapport (DEC-55) : ce qui est promis à la diffusion est ce qui est affiché à la révélation.

## DEC-59 — Copier le résumé

Les résultats d'un test se partagent d'abord dans Slack, Teams ou un mail. Le PDF est utile pour archiver, mais trop lourd pour dire « la v2 marche » à son équipe.

**Décision.** Un bouton **Copier le résumé** dans la barre du rapport, à côté de l'export PDF. Il copie cinq ou six lignes de texte brut : le titre (avec la mention « données fictives » si besoin), la mission, la réussite avec sa marge, le pari et le panel IA, la phrase de l'angle mort, le verdict Avant / après, et la première piste du diagnostic non rejetée. Le bouton confirme « Résumé copié » sur place, et le message est annoncé aux lecteurs d'écran. Mêmes phrases que le rapport : le texte partagé ne peut pas dire autre chose que l'écran.

## DEC-60 — Révélation : ne rien dévoiler trop tôt, et un 4ᵉ temps « Avant / après »

**Constat d'audit.** Dans le 2ᵉ temps de la révélation, l'échelle 0 → 100 % et la phrase d'écart s'affichaient d'emblée, avant que la carte des humains ne monte. Le point « humains » sur l'échelle donnait la réponse une seconde et demie avant le moment prévu. Toute la mise en scène repose sur ce suspense : le pari d'abord, puis l'IA, puis les humains.

**Décision.**
- **Ordre strict** : pari → panel IA → humains → échelle (1,5 s) → phrase d'écart (2,1 s). L'échelle et la phrase arrivent après la carte qu'elles résument, jamais avant. Avec « réduire les animations », tout s'affiche d'un coup (même règle que le reste de l'app).
- **Un 4ᵉ temps quand une version précédente est révélée** : « Et par rapport à « Tarifs v1 » ? ». Le graphique des marges et le verdict (« Cette version fait mieux : 32 % → 71 % ») viennent clore la séance, avec un lien direct vers l'onglet Avant / après du rapport. Sans version précédente, la révélation garde ses 3 temps : on n'ajoute pas un écran vide.
- Le compteur « Révélation k / n » suit le nombre réel de temps, pour que la salle sache où elle en est.

Même graphique et mêmes phrases que le rapport (DEC-54, DEC-55) : ce qu'on dit en salle est ce qu'on lira ensuite.

## DEC-61 — Studio IA : l'IA recrée l'interface et prépare les tests

**Constat.** Jusqu'ici, tout partait d'une capture statique : le designer importait un écran, écrivait la mission, dessinait la bonne réponse, et on ne mesurait qu'un seul clic. Or une erreur coûteuse se joue rarement en un clic : on s'égare à la deuxième étape, on s'arrête sur un écran en croyant avoir fini. Et la préparation manuelle d'un test freinait tout le reste.

**Décision.** Le studio IA devient la fonction principale. Le designer donne une source, l'IA fait le reste, sauf le pari.
1. **Lecture de la source** : un dépôt GitHub public (les écrans repérés par leurs routes, puis le fichier de chaque écran et ses imports locaux), une page web publique (un robot relève le texte, les styles calculés, les liens internes et les images), du code collé, ou des captures.
2. **Plan** : l'IA choisit 3 à 7 écrans et écrit 2 à 5 tests de parcours (mission, rappel, écran de départ, écran d'arrivée, pourquoi, risque). Les liens doivent suivre le comportement réel du code (redirections, « non connecté → connexion ») dans l'état d'utilisateur que décrit la mission.
3. **Recréation, écran par écran** : l'écran de départ d'abord, pour fixer le style, puis les autres en parallèle avec ce style en référence. L'IA reproduit aussi les défauts : c'est la vraie interface qu'on teste, pas une version améliorée.
4. **Rendu** par le robot, sans réseau : une image par écran (le pari, le panel IA et les cartes de clics en ont besoin) et la liste des éléments cliquables avec leur destination.
5. **Tests pré-remplis**, prêts à parier.

**Pourquoi un seul document HTML, avec des écrans `<section data-screen>` et des liens `data-goto`.** C'est assez simple pour que l'IA l'écrive juste, que le designer le corrige en un clic (« Relier un élément ») et qu'on l'analyse sans rien exécuter : le graphe des écrans donne le chemin le plus court, le bon premier pas et les écrans inatteignables. Un test sans chemin jusqu'à l'arrivée ne peut pas être parié.

**Sécurité et vie privée.** Aucun script de l'IA n'est gardé : seul notre petit moteur tourne, avec un nonce. Le prototype s'exécute dans une iframe isolée (sandbox sans même origine) et sous une politique sans réseau : pas de police, pas d'image, pas de traceur venus d'ailleurs. Les images de la source sont téléchargées et hébergées par Angle mort. Ainsi, un participant ne parle qu'à Angle mort, comme pour un test de premier clic.

**Écrans imaginés.** Quand la source ne contient pas l'écran qui termine un parcours (une confirmation de paiement, par exemple), l'IA peut l'imaginer. Il est alors étiqueté en pointillés (même code que « brouillon ») et listé dans « À vérifier avant de parier ». L'IA propose, le designer valide (DEC-20).

**Le pari n'est jamais pré-rempli.** C'est la seule donnée qui doit venir du designer, puisque c'est elle qu'Angle mort mesure (et un chiffre proposé serait une ancre, DEC-28). Il ne reste donc qu'un geste : un curseur sans valeur de départ, puis **« Sceller le pari et créer le lien »**. Le lien à partager apparaît aussitôt, avec un bouton Copier, et le panel IA part en coulisse (coché par défaut, décochable).

**Formulaire du studio.** Trois questions, dans l'ordre où on les tranche : d'où vient l'interface, sur quel appareil, ce qu'on veut vérifier (facultatif). Les quatre sources restent visibles d'un coup (reconnaître plutôt que se souvenir) ; GitHub vient en premier, parce que le code donne les vrais textes, les vrais liens et les vrais écrans. La progression s'affiche en cinq étapes nommées, annoncées aux lecteurs d'écran, et on peut quitter la page : l'analyse continue. Sur le résultat, sur téléphone, la liste des tests (là où l'on parie et partage) passe avant l'aperçu du prototype, qui fait 700 px de haut : l'action d'abord, la vérification ensuite.

**Place dans l'app.** « Studio IA » passe en tête de la navigation, devient le bouton principal du tableau de bord et l'appel à l'action de la page produit. Le test sur une simple capture reste possible, en second.

**Mesuré sur deux essais réels.** Une page de tarifs en code : 4 écrans, 3 tests, 0,12 € de crédits IA, environ une minute. Un dépôt GitHub public (un modèle d'abonnement SaaS) : 6 écrans dont 1 imaginé, 4 tests, 0,49 €, environ trois minutes. Le coût réel est affiché à la fin de chaque analyse.

**Serveur MCP.** Deux outils, `studio_generate` et `studio_status` : un agent peut lancer la boucle complète, mais doit toujours demander le pari au designer.

## DEC-62 — Tests de parcours

**Le participant.** Il navigue librement dans le prototype, sur son téléphone. Le bouton **« J'ai fini »** reste toujours visible dans la barre grise neutre, hors du prototype : finir est une décision du participant, pas un événement de l'interface. Puis on lui demande « Quelle confiance as-tu d'avoir accompli la mission ? », avec en plus « Je n'ai pas réussi ».

**Pourquoi ne pas arrêter le test automatiquement à l'arrivée**, comme le font beaucoup d'outils de parcours : on perdrait la mesure qui fait Angle mort. Quelqu'un qui s'arrête sur un mauvais écran en se disant « sans aucun doute » est exactement l'angle mort que le designer n'avait pas vu venir.

**La réussite** (« a atteint un écran d'arrivée ») est calculée par le serveur à partir du chemin, jamais par le navigateur. Le premier geste est gardé : la carte du premier clic reste valable, et le « bon premier pas » est déduit du prototype. Un bon premier clic prédit fortement la réussite d'une tâche (Bailey et Wolfson, 2009). Le suivi du regard n'est pas proposé en parcours : la trace ne se ramène pas proprement sur des écrans qui défilent et changent.

**Le panel IA fait le parcours comme un humain.** Le persona ne voit que l'écran où il se trouve. Il touche un point, et c'est le robot, pas le modèle, qui dit où ce geste mène, d'après les éléments relevés au rendu. Le modèle ne peut donc ni deviner les écrans suivants ni tricher sur les liens. Il s'arrête quand il pense avoir fini, ou abandonne après trois gestes sans effet. Sur notre essai, 3 personas sur 6 se sont arrêtés sur la page de tarifs en croyant avoir trouvé le coût total.

**Le rapport gagne un onglet « Parcours »**, construit sur quatre questions, dans l'ordre où un designer se les pose :
1. Combien sont allés au bout, et par le chemin prévu ? Une barre empilée « direct, détour, échec » (encre, gris, blanc cerclé), chaque part écrite en clair.
2. Où le chemin prévu perd-il du monde ? Un entonnoir écran par écran, avec la perte de chaque étape.
3. Où s'arrêtent ceux qui échouent ? L'arrêt qui concentre le plus de « sûrs d'avoir réussi » est l'angle mort du parcours : c'est le seul endroit en orange (DEC-25).
4. Qu'ont-ils touché ? Les chemins les plus fréquents en tableau, les gestes sans effet (des signifiants trompeurs, au sens de Norman), et une carte de chaleur par écran en petits multiples, avec les mêmes couleurs que la carte du premier clic.

Le panel IA y est comparé aux humains, présenté comme une distribution simulée et non comme une mesure. L'onglet « Carte » devient « Premier geste ». La révélation demande « Qui est allé au bout du parcours ? », et le résumé copiable ajoute le chemin prévu et l'arrêt le plus fréquent. Le diagnostic IA reçoit les arrêts, les chemins et les gestes sans effet, pas seulement le premier clic.

**L'éditeur du parcours.** Deux modes : « Jouer » (faire le parcours comme un participant) et « Relier un élément » (toucher un élément, choisir l'écran où il mène). Les liens déjà posés sont en pointillés, l'élément survolé est cerclé. Départ ▶ et arrivée ◎ se choisissent dans des contrôles natifs, et le chemin le plus court se recalcule à chaque changement. Si un autre test déjà scellé utilise le même prototype, la modification porte sur une copie : un pari scellé porte sur un prototype figé.

## DEC-63 — Correctif v2 en code

Pour un test de parcours, « Générer la v2 avec l'IA » ne retouche plus une image. L'IA reçoit tous les écrans du prototype et le correctif d'une hypothèse du diagnostic, et elle renvoie seulement les écrans qu'elle modifie, avec les mêmes identifiants et les mêmes liens. Le nouveau prototype est rendu, et un test v2 est créé avec la même mission, le même départ et la même arrivée, relié à la v1 : l'onglet Avant / après compare ainsi deux versions du même parcours.

**Pourquoi le code plutôt que l'image.** Un modèle d'image peut écrire une faute ou un faux prix, et il ne garde ni les liens ni la cohérence des autres écrans. En code, les textes non concernés restent identiques au caractère près, la v2 reste cliquable, et la différence entre les deux versions se limite au correctif. Sur notre essai, l'hypothèse « le lien des crédits IA passe inaperçu sous la carte » a donné exactement ce changement : un lien lisible, dans la carte Pro, au-dessus du bouton, et rien d'autre.

Les écrans corrigés sont signalés « à vérifier avant de parier », comme les écrans imaginés (DEC-61).

## DEC-64 — Liens créés directement, pari facultatif

**Demande.** Une app propulsée par l'IA de bout en bout : à partir d'une base de code, tout est pré-rempli et le lien de partage sort directement. Jules doute aussi que le pari soit si important.

**Constat.** Le pari ne sert pas à mesurer l'angle mort : les participants sûrs d'eux qui se trompent, comparés au panel IA, se mesurent sans lui. Il nourrit seulement le score de lucidité et le suspense de la révélation. L'imposer avant le lien bloquait le seul geste qui compte : partager.

**Décision.**
- **Partage direct.** À la fin d'une analyse du studio, chaque test jouable est figé, son lien de partage est ouvert et le panel IA est lancé, sans aucun geste humain. Deux cases, cochées par défaut, permettent de garder la main (relire avant de partager, ou éviter le coût du panel). Les tests sans chemin jusqu'à l'arrivée restent en brouillon et sont signalés.
- **Ouvrir un lien suffit à figer un test** (mission, prototype ou maquette). Plus besoin de « sceller le pari » pour diffuser ; sur la page « Ton pari », « Continuer sans parier » fait de même.
- **Le pari devient facultatif et peut venir plus tard, jusqu'à la révélation.** Ce n'est pas une brèche : rien n'est visible avant la révélation (ni réponses, ni panel IA, seulement des compteurs), donc parier après le partage se fait toujours à l'aveugle. Une seule fois, irréversible, et son heure est gardée : la révélation précise « posé après le partage, sans voir de réponse ». Le curseur reste sans valeur de départ (pas d'ancre).
- **Divulgation progressive.** Dans le studio, le pari est replié sous « Ajouter ton pari (facultatif) » : l'action principale est le lien, avec un bouton Copier.
- **Sans pari, tout se lit encore.** La carte du pari affiche « pas de pari pour ce test », et la phrase de tête parle de ce que les gens ont fait (« 62 % ont réussi. Voyons où les autres ont buté. »). Le score de lucidité ne compte que les tests pariés.

**Vérifié en vrai.** Une analyse lancée sans aucune intervention a donné 2 tests figés, avec leurs liens ouverts et le panel IA lancé (12 parcours simulés chacun). Un pari posé ensuite a été accepté, puis un second refusé. La révélation d'un test sans pari est restée lisible.

Le pari reste disponible pour qui veut mesurer sa lucidité, par exemple en soutenance (jury contre designer), mais il n'est plus sur le chemin du lien.

## DEC-65 — Un MCP taillé pour travailler depuis le projet lui-même

**Demande.** Jules ne veut pas d'une app « agentique » de plus : l'agent, c'est Claude Code ouvert sur le projet à tester. Le MCP doit donc tout lui permettre.

**Décision.**
- **Le projet local comme source.** `studio_generate` accepte le type « fichiers » : l'agent envoie les fichiers du projet (écrans, composants, styles, layout, package.json), et le studio les lit comme un dépôt GitHub (routes repérées, imports suivis sur deux niveaux, styles partagés). Ça marche aussi pour un projet privé, et pour une application monopage sans routes par fichiers (pages, vues, écrans, composant racine). Le type « url » accepte le serveur de dev de l'ordinateur (`localhost`), le rendu réel étant le plus fidèle.
- **Voir avant de partager.** `get_screen` renvoie l'image de l'écran recréé (ce que verront les participants), son HTML et ses éléments cliquables avec leur destination. L'agent, qui a le vrai code sous les yeux, compare.
- **Corriger.** `update_screen` remplace un écran (le HTML est nettoyé et le rendu refait). `link_element` relie un élément désigné par son texte visible ; s'il ne trouve rien, il liste les éléments cliquables de l'écran et rappelle qu'un simple texte se rend cliquable avec `update_screen`.
- **Écrire ses tests et partager.** `add_test`, `update_test`, `share_test` (qui renvoie le lien, et le même lien si on le redemande). `studio_list` liste les analyses ; `list_tests` donne le type de test et le lien participant ; `get_results` détaille le parcours (entonnoir, arrêts, chemins, gestes sans effet).
- **Un prompt guidé, « tester_mon_projet ».** Il déroule la marche à suivre : repérer les parcours à risque, générer sans partager, regarder et corriger chaque écran, relire les missions, partager, rendre un tableau des liens. Il rappelle que le pari reste au designer.

**Règle de modification.** Un prototype se corrige tant que personne n'a commencé ses tests et qu'aucun pari n'y est scellé, même si son lien est déjà ouvert : un lien encore vierge peut changer sans fausser une seule réponse. Dès le premier participant, tout est figé.

**Sécurité.** Le serveur local (`localhost`, `127.x`, `::1`) n'est accepté que par le MCP, protégé par son jeton. Le reste du réseau local (box, autres machines) reste refusé partout, et l'interface web refuse toujours `localhost`, ce qui a été vérifié.

**Connexion.** Le serveur MCP s'ajoute en portée « utilisateur », pour être disponible dans tous les projets. Le jeton est lu dans `web/.env.local` par la commande, sans être recopié à la main.

**Vérifié par de vrais appels MCP** sur un build de production :
- un petit projet Next.js fictif envoyé en fichiers a donné 4 écrans dont 1 imaginé et 3 tests, pour 0,07 € ;
- l'image d'un écran revient bien (PNG) ;
- un lien a été posé par texte ;
- un écran a été corrigé, puis un test ajouté, modifié et partagé ;
- une page du serveur de dev local a été recréée pour 0,08 €.

---

## Idées pour après la v1

| Code | Idée | Pourquoi c'est intéressant |
|---|---|---|
| IDEE-02 | **Suivi du regard par webcam** : **réalisé** en option expérimentale, voir DEC-52 — (OpenFace ou équivalent, proposé par Jules), avec consentement explicite | Distinguer « je n'ai pas vu la note » de « je l'ai vue mais mal comprise » : c'est exactement la question que pose l'angle mort. Réserves : précision d'une webcam de l'ordre de quelques centimètres à l'écran, encore moins sur téléphone ; calibrage qui casse la promesse des 30 secondes ; données du visage sensibles au sens du RGPD ; licence d'OpenFace limitée à la recherche non commerciale (à vérifier). Piste : en option, sur ordinateur, avec le lien à partager, traitement dans le navigateur, et seulement « a regardé la zone : oui / non ». |
| IDEE-01 | **Serveur MCP d'Angle mort** (proposé par Jules) : **réalisé**, voir DEC-35 | Claude ou n'importe quel agent pourrait créer un test, lancer le panel IA et lire la révélation depuis l'éditeur ou Figma. Colle au thème du salon de l'IA et à la compatibilité agents (DEC-19). Une version en lecture seule (lister les tests, lire les résultats) suffirait pour une démo. |

## Questions ouvertes

| Code | Question | Pourquoi ça compte |
|---|---|---|
| Q-01 | ~~Compatibilité agents : image ou page réelle ?~~ | Tranché par DEC-19 : agents testés sur une URL ou une préproduction |
| Q-02 | ~~Maquettes ordinateur en séance live sur téléphone ?~~ Tranché : en salle, maquettes mobiles ; une maquette d'ordinateur déclenche un avertissement qui oriente vers le lien à partager, et le participant peut zoomer | Une maquette ordinateur réduite sur un écran de téléphone fausse la loi de Fitts |
| Q-03 | ~~Résultat personnel du participant ?~~ | Tranché par DEC-21 : seulement à la demande |
| Q-04 | ~~Libellés de confiance : « J'ai deviné » ou « Au hasard » ?~~ Tranché : DEC-50 (réglable, à départager par un test) | Aveu gênant ou non |
| Q-05 | ~~Le score de lucidité (DEC-17) : motivant ou culpabilisant ?~~ Tranché : motivant. Le texte situe le designer par rapport à « presque tout le monde », sans classement ni badge, et dit aussi quand il sous-estime son interface | Gamification contre pression |
| Q-06 | ~~Mode salle : fond sombre ou clair au vidéoprojecteur ?~~ Tranché par DEC-24 : fond clair, la mise en scène de B se limite au décompte et au projecteur | Les projecteurs délavent les fonds sombres |
| Q-07 | ~~Combien d'étudiants pour les données pré-collectées, et quand ?~~ Tranché : DEC-49 (objectif 30, lien une semaine avant) | Une carte de chaleur à 5 points est vide |
| Q-08 | ~~Avec le lien à partager, le designer voit-il les résultats arriver avant de clore ?~~ Tranché : DEC-49 (non, clôture automatique) | Son pari est déjà scellé, mais il pourrait relancer la diffusion selon ce qu'il voit |
| Q-09 | ~~Lien à partager : quel consentement et quelles données recueillir (RGPD) ?~~ Proposition : DEC-44 | Des inconnus testent depuis un lien public |
| Q-10 | ~~Confier son dépôt GitHub : quelles permissions demander et comment rassurer ?~~ Tranché : DEC-46 | La confiance est un vrai sujet UX (lecture seule, suppression du code après analyse) |
| Q-11 | ~~Les prix : Pro 19 €/mois, Étudiant 5 €, Équipe 49 €, crédits IA environ 3 € par test ?~~ Tranché : DEC-51 | Fictifs pour l'instant ; il faut qu'ils soient cohérents entre W1, W2 et le diagnostic |
