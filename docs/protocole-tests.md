# Protocole — recueil des données et tests utilisateurs

Deux tâches demandent de vrais humains et ne peuvent pas être simulées : les réponses des étudiants (Q-07, DEC-49) et les tests utilisateurs de l'app. Tout l'outillage est prêt ; ce document dit quoi faire, quand, et quoi noter. On n'invente aucune donnée : l'exemple fictif reste étiqueté comme tel.

## 1. Recueillir les réponses des étudiants (avant la soutenance)

Objectif : une carte de chaleur lisible le jour J, avec au moins **30 réponses**, sur laquelle le jury ajoutera ses propres clics en direct (calque « Jury », DEC-22).

| Quand | Quoi | Où dans l'app |
|---|---|---|
| J-8 | Relire la mission de « Tarifs v1 » avec le relecteur IA | Maquette & mission → « Faire relire par l'IA » |
| J-8 | **Sceller ton pari** (ton taux, tes zones à risque ; ne le montre à personne) | Ton pari |
| J-8 | Lancer le panel IA et les agents | Panel IA |
| J-7 | Ouvrir un **lien à partager** « Étudiants », objectif 30, clôture à J-1 18 h | Diffusion → Lien à partager |
| J-7 | Envoyer le message ci-dessous (Teams, mail de promo, groupe de classe) | — |
| J-4 | Relancer une fois si le compteur est sous 20 | Diffusion (le compteur seul, jamais les clics) |
| J-1 | Le lien se ferme seul ; vérifier qu'il y a au moins 30 réponses | Tableau de bord |
| Jour J | Ouvrir une **séance en direct** « Jury », code GVA, objectif 5 | Diffusion → Séance en direct |

> **Arbitrage à connaître** : sceller le pari à J-8 veut dire qu'on ne scelle pas en direct devant le jury. On montre le tampon « SCELLÉ » déjà posé, et on peut faire le geste de sceller sur la v2 pendant la soutenance. L'autre option, deux tests séparés (étudiants et jury), casse la carte commune : on la déconseille.

**Message aux étudiants** (à copier) :

> Salut ! 30 secondes pour aider notre projet d'UX : une mission, un seul geste, sur ton téléphone. C'est anonyme, sans compte, et on teste l'interface, pas toi. → [lien]
> Merci de ne pas en parler avant la soutenance du [date] : on veut des premiers clics spontanés.

**Pour le suivi du regard** (facultatif) : il ne fonctionne qu'en HTTPS. Pour le lien à partager, lance `npm run salle:https` pendant la période de recueil (l'ordinateur doit rester allumé), ou désactive l'option. En séance live, même chose : ouvre la salle depuis l'adresse `https://…trycloudflare.com` affichée par la commande.

## 2. Le jour J, dans l'ordre

1. `npm run demo` (build de production), puis, si le regard est activé, `npm run salle:https`.
2. Ouvrir la salle « Jury » : le QR code s'affiche.
3. Le jury scanne, fait la mission, donne sa confiance. Le compteur monte, rien d'autre ne s'affiche (DEC-04).
4. **Espace** : décompte, puis les chiffres, la carte (calques Étudiants et Jury), l'angle mort.
5. Rapport → Diagnostic IA → « Générer la v2 avec l'IA » ou montrer la page produit corrigée (W1).
6. Couper le tunnel (Ctrl+C).

## 3. Tester Angle mort lui-même (tests utilisateurs)

But : vérifier que des designers comprennent et utilisent le parcours sans aide, et trouver les angles morts de notre propre interface. Méthode : 5 participants (designers ou étudiants en design), 30 minutes chacun, à voix haute (méthode de Steve Krug, *Rocket Surgery Made Easy*, 2010).

**Avant** : expliquer le but en une phrase, rappeler « on teste l'app, pas toi », demander l'accord pour prendre des notes (pas d'enregistrement sans accord écrit).

**Tâches** (une à la fois, lues à voix haute) :

1. « Tu veux savoir si les gens trouvent le bouton pour s'inscrire sur ta maquette. Prépare un test. » *(import, mission, bonne réponse)*
2. « Avant de lancer le test, dis ce que tu penses qu'il va se passer. » *(pari, zones à risque, scellage)*
3. « Fais passer le test à trois personnes dans la pièce. » *(diffusion, salle, QR code)*
4. « Montre-nous ce qui s'est passé, et explique pourquoi les gens se sont trompés. » *(révélation, rapport, diagnostic)*
5. « Tu as une idée pour corriger. Teste-la. » *(v2)*

**Pour chaque tâche, noter** : réussie seule, réussie avec aide ou abandonnée ; le temps ; les hésitations (« euh », retours en arrière) ; ce que la personne dit. Puis une question de difficulté perçue de 1 (très difficile) à 7 (très facile) : c'est la *Single Ease Question*.

**Questions de fin** : « Qu'est-ce qui t'a surpris ? », « Qu'est-ce que tu as cherché sans le trouver ? », « Le pari scellé, c'était gênant ou utile ? », « Tu l'utiliserais pour quoi ? ».

**Grille de synthèse** (une ligne par problème) :

| Problème observé | Tâche | Participants touchés (sur 5) | Gravité (1 à 4) | Idée de correctif | Décision |
|---|---|---|---|---|---|
| | | | | | |

Les problèmes rencontrés par 2 participants ou plus deviennent des décisions DEC-xx dans le journal ; la v2 de l'app se teste de la même façon. Mieux encore : on peut tester nos propres écrans avec Angle mort (source URL), comme on l'a fait pour les tarifs.
