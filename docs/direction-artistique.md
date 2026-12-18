# Direction artistique — deux micro design systems

Proposés le 2026-12-18. **Choix : A, avec la mise en scène de B pour la révélation (DEC-24).** Haute fidélité : page « Haute fidélité v1 » du canvas, styles partagés dans `maquettes/wireframes-v1/project/am-hifi.css`. Fiches et écran de révélation appliqué : page « Direction artistique » du canvas.

Règles communes aux deux :
- **Une seule couleur vive, réservée à l'angle mort.** Elle n'est jamais décorative et jamais utilisée pour un bouton. Isoler l'information clé par une couleur unique attire l'œil sans effort (effet d'isolement, von Restorff).
- **Simulé ≠ réel** : clics humains en remplissage, panel IA en contour pointillé (DEC-16).
- **Mode neutre** pendant le test : autour de la maquette testée, ni couleur ni police de marque. L'habillage d'Angle mort ne doit pas influencer le clic.
- **Contrastes vérifiés** (WCAG 2.2, calcul de luminance relative) : texte ≥ 4,5:1, éléments graphiques ≥ 3:1.
- **Réduction des animations respectée** : valeurs finales ou simples fondus.

## A · Instrument

> Angle mort mesure un écart : l'interface a l'allure d'un instrument de mesure, précise, sobre, honnête.

| Jeton | Valeur | Rôle | Contraste |
|---|---|---|---|
| Papier | `#F4F2ED` | Fond | — |
| Blanc | `#FFFFFF` | Surfaces | — |
| Encre | `#121212` | Texte, actions | 16,8:1 sur papier |
| Encre 2 | `#4A4844` | Texte secondaire | 8,2:1 |
| Trait | `#D9D6CF` | Séparateurs (décor) | — |
| Signal | `#E8500F` | Angle mort seulement (aplats) | 3,4:1 sur papier ; texte encre dessus 5,0:1 |
| Signal texte | `#B23C00` | Petit texte orange | 5,3:1 |

- **Typographie** : Inter Tight 800 (titres), Inter (texte), JetBrains Mono (chiffres et étiquettes, chiffres tabulaires). Échelle : 12 · 14 · 16 · 20 · 28 · 40 · 64 · 120.
- **Données** : carte de chaleur en *cividis*, palette conçue pour les daltoniens (Nuñez, Anderton et Renslow, PLOS ONE, 2018). Les valeurs de la fiche sont des approximations.
- **Formes** : rayon 4 px (contrôles), 0 (données), traits de 1 et 2 px, grille de 8.
- **Signature** : le réticule, qui marque chaque clic.
- **Mouvement** : « mesurer, pas animer ». Les chiffres défilent en 400 ms, les barres se tracent, rien ne rebondit.
- **Risque** : c'est l'allure de beaucoup de SaaS en 2026 (façon Linear). Sans le réticule et la règle de l'orange, elle devient générique.

## B · Scène

> La révélation est un spectacle. Deux modes : la scène, sombre, pour la séance et la révélation ; les coulisses, claires, pour travailler.

| Jeton | Valeur | Rôle | Contraste |
|---|---|---|---|
| Nuit | `#0D0D12` | Fond de scène | — |
| Rideau | `#1A1A22` | Surfaces de scène | — |
| Lumière | `#F5F5F7` | Texte de scène | 17,8:1 sur nuit |
| Lumière 2 | `#A9A9B8` | Texte secondaire | 8,4:1 |
| Projecteur | `#4D7CFF` | Marque, actions (scène) | 5,2:1 |
| Ambre | `#FFB020` | Angle mort seulement | 10,6:1 ; texte nuit dessus 10,6:1 |
| Lin | `#F7F7FA` | Fond des coulisses | — |
| Encre | `#14141A` | Texte des coulisses | 17,2:1 sur lin |
| Encre 2 | `#4A4A57` | Texte secondaire | 8,2:1 |
| Bleu | `#2347C8` | Actions, liens (coulisses) | 7,0:1 ; texte blanc dessus 7,5:1 |
| Ambre foncé | `#9A5B00` | Texte angle mort (coulisses) | 5,1:1 |

- **Typographie** : Bricolage Grotesque 800 (titres, grands chiffres), Inter (texte, données en chiffres tabulaires).
- **Données** : carte de chaleur « Lueur », une seule teinte bleue du sombre au blanc. La clarté croît avec l'intensité, ce qui la rend lisible par les daltoniens. Le bleu et l'ambre se distinguent aussi par la clarté.
- **Formes** : rayons de 12 (boutons), 20 (cartes), pastilles arrondies.
- **Signature** : le projecteur, qui s'ouvre sur l'angle mort ; un clic s'affiche comme une onde.
- **Mouvement** : « mettre en scène ». Décompte 3-2-1 avant chaque révélation, puis le projecteur s'ouvre en 700 ms.
- **Risques** : deux modes, c'est deux fois plus de travail. Un fond noir au vidéoprojecteur devient gris dans une salle éclairée. Un style « jeu télé » peut paraître moins sérieux pour un outil de mesure.
