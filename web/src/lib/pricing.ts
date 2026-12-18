/*
 * Tarifs d'Angle mort (fictifs, Q-11). Une seule source pour la page produit (W1), la maquette
 * piégée (W2) et la v2 corrigée : 1 test Pro de 50 participants = 19 € + 3 € de crédits IA = 22 €.
 * Prix TTC.
 */

export type PlanId = "etudiant" | "pro" | "equipe";

export const PLANS: Record<PlanId, { name: string; monthly: number; maxParticipants: number | null; maxTests: number | null; iaIncluded: boolean; pitch: string }> = {
  etudiant: { name: "Étudiant", monthly: 5, maxParticipants: 30, maxTests: 1, iaIncluded: false, pitch: "1 test par mois, avec ta carte étudiante" },
  pro: { name: "Pro", monthly: 19, maxParticipants: null, maxTests: null, iaIncluded: false, pitch: "Participants illimités, tests illimités" },
  equipe: { name: "Équipe", monthly: 49, maxParticipants: null, maxTests: null, iaIncluded: true, pitch: "Crédits IA compris, 5 sièges" },
};

/** Crédits IA, par test. */
export const IA_CREDITS = { panel: 2, diagnostic: 1 };

export type Quote = {
  lines: { label: string; amount: number | string }[];
  total: number;
  perParticipant: number;
  /** Ce qui empêche ce forfait de convenir, à dire avant le paiement (Baymard B6). */
  warning: string | null;
};

export function quote(input: { plan: PlanId; participants: number; tests: number; panel: boolean; diagnostic: boolean }): Quote {
  const plan = PLANS[input.plan];
  const tests = Math.max(1, Math.round(input.tests));
  const participants = Math.max(1, Math.round(input.participants));
  const iaPerTest = (input.panel ? IA_CREDITS.panel : 0) + (input.diagnostic ? IA_CREDITS.diagnostic : 0);
  const ia = plan.iaIncluded ? "inclus" : iaPerTest * tests;
  const lines: Quote["lines"] = [{ label: `Forfait ${plan.name}`, amount: plan.monthly }];
  if (iaPerTest > 0) lines.push({ label: `Crédits IA · ${tests} test${tests > 1 ? "s" : ""}`, amount: ia });
  const over = plan.maxParticipants != null && participants > plan.maxParticipants;
  lines.push({ label: `${participants.toLocaleString("fr-FR")} participants par test`, amount: over ? `${plan.maxParticipants} au plus` : "inclus" });
  const total = plan.monthly + (ia === "inclus" ? 0 : ia);

  let warning: string | null = null;
  if (plan.maxParticipants != null && participants > plan.maxParticipants) warning = `Le forfait ${plan.name} s'arrête à ${plan.maxParticipants} participants par test.`;
  else if (plan.maxTests != null && tests > plan.maxTests) warning = `Le forfait ${plan.name} comprend ${plan.maxTests} test par mois.`;

  return { lines, total, perParticipant: Math.round((total / (participants * tests)) * 100) / 100, warning };
}

export const euros = (n: number) => `${n.toLocaleString("fr-FR", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })} €`;
