# Angle mort

> « Tu penses que ton interface est intuitive ? On va vérifier. »

SaaS fictif mais fonctionnel, réalisé pour le cours d'UX/UI. Le designer donne son interface (un **dépôt GitHub**, une page web, du code ou des captures) : le **studio IA** la recrée en prototype cliquable et prépare des **tests de parcours** pré-remplis, avec leurs **liens de partage** déjà créés. Un **panel IA** de personas simulés fait le parcours, puis les vrais participants le font depuis leur téléphone (lien ou QR code). Le designer peut aussi **parier** sur le taux de réussite (facultatif, jusqu'à la révélation). À la **révélation**, on compare le panel IA, les humains et, s'il existe, le pari, et on isole l'**angle mort** : les participants qui se trompent en étant sûrs d'eux. Un **diagnostic IA** propose ensuite des hypothèses et un correctif à tester.

## Où en est le projet

- [x] Concept et décisions de départ : [`docs/journal-decisions.md`](docs/journal-decisions.md)
- [x] Parcours et liste des écrans : [`docs/parcours-ecrans.md`](docs/parcours-ecrans.md)
- [x] Wireframes basse fidélité v1 : [`maquettes/wireframes-v1/`](maquettes/wireframes-v1/), canvas en ligne : https://claude.ai/artifact/WpMbKfBVmteFxfTwHswR5s (privé, à partager depuis le menu Share)
- [x] Questions ouvertes Q-01 à Q-11 tranchées (voir le journal)
- [x] Direction artistique : A « Instrument » + mise en scène de B, voir [`docs/direction-artistique.md`](docs/direction-artistique.md)
- [x] Maquettes haute fidélité v1 (page « Haute fidélité v1 » du canvas)
- [x] Visuels générés (accueil, fin, page produit), voir DEC-43 ; avis à recueillir
- [x] Prototype codé v1 : [`web/`](web/) (Next.js, SQLite local, OpenRouter), parcours complet testé de bout en bout ; voir [`web/README.md`](web/README.md)
- [x] Outils IA testés avec une vraie clé : panel, agents, diagnostic, relecture de mission, v2 générée
- [x] Serveur MCP (`/api/mcp`), voir [`web/README.md`](web/README.md)
- [x] Page produit W1 codée (DEC-42), espace designer verrouillé (DEC-41)
- [x] Sources URL (robot de capture, audit) et GitHub (écrans, audit, propositions IA), DEC-45 et DEC-46
- [x] Lien à partager : information RGPD et droit de retrait (DEC-44)
- [x] Protocole de recueil et de tests utilisateurs prêt : [`docs/protocole-tests.md`](docs/protocole-tests.md)
- [x] Studio IA, la porte d'entrée : l'IA recrée l'interface (GitHub, page web, code, captures) et prépare des tests de parcours ; liens de partage créés directement, pari facultatif (DEC-61 à DEC-64)
- [ ] À faire par l'équipe, avec de vrais humains : recueillir 30 réponses d'étudiants (lien à J-7, DEC-49), puis mener 5 tests utilisateurs de l'app
