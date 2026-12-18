/**
 * Personas du panel IA, définis par des traits comportementaux et non par la démographie (DEC-07).
 * Le nom et les initiales ne sont que de l'habillage.
 */
export type Persona = {
  id: string;
  name: string;
  initials: string;
  /** Curseurs de 0 à 100. */
  traits: { aisance: number; rythme: number; vue: number };
  tags: string[];
  /** Comportement décrit au modèle, à la deuxième personne. */
  behavior: string;
};

export const PERSONAS: Persona[] = [
  {
    id: "presse",
    name: "Pressé",
    initials: "PR",
    traits: { aisance: 80, rythme: 95, vue: 90 },
    tags: ["iPhone", "FR natif"],
    behavior:
      "Tu es pressé. Tu survoles l'écran en deux secondes, tu lis les titres et les gros chiffres, jamais les petites lignes. Tu touches la première chose qui semble répondre à ta question.",
  },
  {
    id: "methodique",
    name: "Méthodique",
    initials: "MÉ",
    traits: { aisance: 60, rythme: 20, vue: 85 },
    tags: ["Android", "FR natif"],
    behavior:
      "Tu es méthodique. Tu lis l'écran de haut en bas, y compris les notes et les astérisques, avant de toucher quoi que ce soit.",
  },
  {
    id: "peu-a-laise",
    name: "Peu à l'aise",
    initials: "PA",
    traits: { aisance: 20, rythme: 35, vue: 70 },
    tags: ["Android", "FR natif"],
    behavior:
      "Tu es peu à l'aise avec le numérique. Tu as peur de te tromper, tu préfères les gros boutons bien visibles et tu évites les liens discrets dont tu ne sais pas où ils mènent.",
  },
  {
    id: "basse-vision",
    name: "Basse vision",
    initials: "BV",
    traits: { aisance: 65, rythme: 40, vue: 25 },
    tags: ["iPhone · zoom 200 %"],
    behavior:
      "Tu as une basse vision. Les petits textes et les gris clairs te sont presque illisibles ; tu repères surtout les éléments grands et contrastés.",
  },
  {
    id: "habitue-ailleurs",
    name: "Habitué ailleurs",
    initials: "HA",
    traits: { aisance: 75, rythme: 70, vue: 90 },
    tags: ["Réflexes d'une autre appli"],
    behavior:
      "Tu utilises souvent des applis concurrentes et tu appliques leurs conventions sans relire : le gros prix affiché est le prix à payer, le bouton principal mène à la suite.",
  },
  {
    id: "fle",
    name: "Français 2e langue",
    initials: "LS",
    traits: { aisance: 70, rythme: 50, vue: 90 },
    tags: ["Lit lentement"],
    behavior:
      "Le français est ta deuxième langue. Tu lis lentement et tu t'appuies sur les chiffres, les symboles et les icônes plus que sur les phrases.",
  },
];

export const personaById = (id: string) => PERSONAS.find((p) => p.id === id);
