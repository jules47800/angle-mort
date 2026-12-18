import "server-only";
import { db } from "./db";
import { PERSONAS, type Persona } from "./personas";
import { newId, now } from "./repo";

/* Personas créés par le designer (DEC-47), à côté des six personas de base. */

type Row = Record<string, unknown>;

const toPersona = (r: Row): Persona & { custom: true } => ({
  id: String(r.id),
  name: String(r.name),
  initials: String(r.initials),
  traits: { aisance: Number(r.aisance), rythme: Number(r.rythme), vue: Number(r.vue) },
  tags: JSON.parse(String(r.tags ?? "[]")) as string[],
  behavior: String(r.behavior),
  custom: true,
});

export function customPersonas(): (Persona & { custom: true })[] {
  return (db.prepare("SELECT * FROM personas ORDER BY created_at").all() as Row[]).map(toPersona);
}

/** Tous les personas qui passent un test : les six de base, puis ceux du designer. */
export function allPersonas(): Persona[] {
  return [...PERSONAS, ...customPersonas()];
}

export function personaName(id: string): string {
  return allPersonas().find((p) => p.id === id)?.name ?? id;
}

export function createPersona(p: Omit<Persona, "id">): string {
  const id = `perso-${newId()}`;
  db.prepare("INSERT INTO personas (id, name, initials, aisance, rythme, vue, tags, behavior, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").run(
    id,
    p.name,
    p.initials,
    p.traits.aisance,
    p.traits.rythme,
    p.traits.vue,
    JSON.stringify(p.tags),
    p.behavior,
    now(),
  );
  return id;
}

export function deletePersona(id: string): void {
  db.prepare("DELETE FROM personas WHERE id = ?").run(id);
}
