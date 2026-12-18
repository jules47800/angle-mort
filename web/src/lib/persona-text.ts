/*
 * Description d'un persona pour le modèle, rédigée à partir de ses curseurs (DEC-07, DEC-47).
 * Fonction pure, utilisée à la création (le designer peut ensuite retoucher le texte) et testée.
 */

export type Traits = { aisance: number; rythme: number; vue: number };

export function describePersona(t: Traits, tags: string[] = []): string {
  const parts: string[] = [];
  parts.push(
    t.aisance < 35
      ? "Tu es peu à l'aise avec le numérique : tu as peur de te tromper et tu évites ce dont tu ne comprends pas l'effet."
      : t.aisance > 70
        ? "Tu es très à l'aise avec le numérique et tu vas vite vers ce qui te semble évident."
        : "Tu te débrouilles avec le numérique, sans plus.",
  );
  parts.push(
    t.rythme > 70
      ? "Tu es pressé : tu survoles l'écran, tu lis les titres et les gros chiffres, jamais les petites lignes."
      : t.rythme < 35
        ? "Tu prends ton temps : tu lis tout, y compris les notes et les astérisques, avant d'agir."
        : "Tu lis l'essentiel avant d'agir.",
  );
  if (t.vue < 40) parts.push("Tu vois mal les petits textes et les contrastes faibles ; tu repères surtout ce qui est grand et contrasté.");
  if (tags.length) parts.push(`Habitudes : ${tags.join(", ")}.`);
  return parts.join(" ");
}

/** Initiales affichées dans la vignette : deux lettres en capitales. */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? "??").slice(0, 2);
  return letters.toUpperCase();
}
