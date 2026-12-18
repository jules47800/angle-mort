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
| DEC-13 | Démo sur une marque fictive (« Rail Léman »), pas sur SNCF | Proposé |
| DEC-14 | Un seul clic par mission (test du premier clic) | Proposé |
| DEC-15 | Carte de chaleur en palette séquentielle perceptuelle, jamais arc-en-ciel | Proposé |
| DEC-16 | Clics simulés en contour, clics humains en remplissage | Proposé |
| DEC-17 | Score de lucidité du designer dans le tableau de bord | Proposé |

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

---

## Questions ouvertes

| Code | Question | Pourquoi ça compte |
|---|---|---|
| Q-01 | Compatibilité agents : sur une image de maquette ou sur une page web réelle ? | Un agent lit le code (arbre d'accessibilité), pas seulement une image |
| Q-02 | Maquettes ordinateur en séance live sur téléphone ? | Une maquette ordinateur réduite sur un écran de téléphone fausse la loi de Fitts |
| Q-03 | Le participant voit-il son résultat personnel (« tu étais dans l'angle mort ») ? | Engagement contre sentiment d'échec |
| Q-04 | Libellés de confiance : « J'ai deviné » ou « Au hasard » ? | Aveu gênant ou non |
| Q-05 | Le score de lucidité (DEC-17) : motivant ou culpabilisant ? | Gamification contre pression |
| Q-06 | Mode salle : fond sombre ou clair au vidéoprojecteur ? | Les projecteurs délavent les fonds sombres |
| Q-07 | Combien d'étudiants pour les données pré-collectées, et quand ? | Une carte de chaleur à 5 points est vide |
