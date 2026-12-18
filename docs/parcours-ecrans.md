# Parcours et écrans — Angle mort

## Les acteurs

| Acteur | Appareil | Objectif |
|---|---|---|
| **Designer** | Ordinateur | Savoir si son interface est comprise, et si son intuition est juste |
| **Participant** | Téléphone (via QR code) | Faire la mission en 30 secondes, sans compte |
| **Salle** (vidéoprojecteur) | Écran partagé | Suivre la séance, puis vivre la révélation |
| **Panel IA** | — | Personas simulés qui passent le test avant les humains |

## Parcours du designer

```
Tableau de bord
  └─ Nouveau test
       1. Maquette & mission   (import, format, mission, bonne réponse)
       2. Ton pari             (taux de réussite + zones à risque) → SCELLÉ  [DEC-03]
       3. Panel IA             (personas, lancement) → résultats CACHÉS
       4. Diffusion            (séance live avec QR code, ou lien à partager) [DEC-04, DEC-22]
       5. Révélation           (chiffres → carte → angle mort)
       6. Rapport              (diagnostic IA, correctif, test v2)            [DEC-09]
```

## Parcours du participant

```
Scan QR → Accueil (« on teste l'interface, pas toi ») → Mission → Maquette (1 tap)
        → Confiance (3 boutons) → Merci, regarde l'écran
```

## Liste des écrans (wireframes v1)

| Écran | Fichier du canvas | Format |
|---|---|---|
| D1 Tableau de bord | `Main.dc.html` | Ordinateur |
| D2 Maquette & mission | `D2-Mission.dc.html` | Ordinateur |
| D3 Ton pari | `D3-Pari.dc.html` | Ordinateur |
| D4 Panel IA | `D4-Panel.dc.html` | Ordinateur |
| S1 Salle — séance en cours | `S1-Salle.dc.html` | Vidéoprojecteur 16:9 |
| P1→P5 Participant | `P-Participant.dc.html` | 5 téléphones |
| R1 Révélation — chiffres | `R1-Chiffres.dc.html` | Vidéoprojecteur |
| R2 Révélation — carte | `R2-Carte.dc.html` | Vidéoprojecteur |
| R3 Révélation — angle mort | `R3-Angle-mort.dc.html` | Vidéoprojecteur |
| D5 Rapport & diagnostic IA | `D5-Rapport.dc.html` | Ordinateur |
| W1 Page produit d'Angle mort (Baymard appliqué) | `W1-Page-produit.dc.html` | Ordinateur |
| W2 Tarifs v1 piégés, testés par le jury | `W2-Piege-mobile.dc.html` | Téléphone |

À faire : les écrans de l'analyse d'une URL ou d'un dépôt GitHub (écrans trouvés, propositions IA) et ceux du lien à partager (DEC-19, DEC-20, DEC-22).

Les données affichées dans les wireframes (34 participants, 32 %, etc.) sont des **exemples** pour juger la mise en page, pas des résultats.

Codé dans `web/` (v1) : tous les écrans ci-dessus sauf W1 et W2, plus un écran « Diffusion » (séance live ou lien) et le résultat personnel du participant (DEC-21). Les routes sont listées dans `web/README.md`.
