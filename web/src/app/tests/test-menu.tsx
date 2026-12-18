"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition, type KeyboardEvent } from "react";
import { deleteTestAction, duplicateTestAction, renameTestAction } from "../actions";

/*
 * Menu « … » d'une ligne du tableau de bord. Motif WAI-ARIA « menu button » : flèches, Échap,
 * clic à l'extérieur. La suppression demande une confirmation qui dit ce qui sera perdu
 * (prévention des erreurs, Nielsen), avec « Annuler » comme choix par défaut.
 */
export function TestMenu({ id, title, answered, sealed, revealed }: { id: string; title: string; answered: number; sealed: boolean; revealed: boolean }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, right: 0 });
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState(title);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const renameDialog = useRef<HTMLDialogElement>(null);
  const deleteDialog = useRef<HTMLDialogElement>(null);

  const close = (focusButton = true) => {
    setOpen(false);
    if (focusButton) button.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const first = menu.current?.querySelector<HTMLElement>("[role=menuitem]");
    first?.focus();
    const onDown = (e: PointerEvent) => {
      if (!menu.current?.contains(e.target as Node) && !button.current?.contains(e.target as Node)) setOpen(false);
    };
    const onMove = () => setOpen(false);
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("scroll", onMove, true);
    window.addEventListener("resize", onMove);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("scroll", onMove, true);
      window.removeEventListener("resize", onMove);
    };
  }, [open]);

  const onMenuKey = (e: KeyboardEvent) => {
    const items = [...(menu.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])];
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const next = e.key === "ArrowDown" ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
      items[next]?.focus();
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      items[e.key === "Home" ? 0 : items.length - 1]?.focus();
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  };

  const toggle = () => {
    const b = button.current?.getBoundingClientRect();
    // Position fixe : le tableau défile horizontalement et couperait un menu en position absolue.
    if (b) setPos({ top: b.bottom + 6, right: window.innerWidth - b.right });
    setOpen((o) => !o);
  };

  return (
    <>
      <button
        ref={button}
        className="row-menu-btn"
        aria-label={`Actions pour « ${title} »`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={toggle}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && !open) {
            e.preventDefault();
            toggle();
          }
        }}
      >
        <span aria-hidden="true">…</span>
      </button>

      {open && (
        <div ref={menu} role="menu" aria-label={`Actions pour « ${title} »`} className="menu" style={{ top: pos.top, right: pos.right }} onKeyDown={onMenuKey}>
          <button
            role="menuitem"
            tabIndex={-1}
            onClick={() => {
              close(false);
              setName(title);
              renameDialog.current?.showModal();
            }}
          >
            Renommer
          </button>
          <button
            role="menuitem"
            tabIndex={-1}
            disabled={pending}
            onClick={() => {
              close(false);
              startTransition(() => duplicateTestAction(id));
            }}
          >
            Dupliquer
            <span className="menu-hint">Nouveau brouillon, même maquette et mission</span>
          </button>
          {revealed && (
            <Link role="menuitem" tabIndex={-1} href={`/tests/${id}/revelation`} onClick={() => close(false)}>
              Rejouer la révélation
            </Link>
          )}
          <hr aria-hidden="true" />
          <button
            role="menuitem"
            tabIndex={-1}
            onClick={() => {
              close(false);
              deleteDialog.current?.showModal();
            }}
          >
            Supprimer…
          </button>
        </div>
      )}

      <dialog ref={renameDialog} className="dialog" aria-labelledby={`rename-${id}`} onClose={() => button.current?.focus()}>
        <form
          method="dialog"
          className="stack"
          style={{ gap: 14 }}
          onSubmit={(e) => {
            if (!name.trim()) {
              e.preventDefault();
              return;
            }
            startTransition(() => renameTestAction(id, name));
          }}
        >
          <h2 id={`rename-${id}`} className="disp" style={{ fontSize: 22, fontWeight: 800 }}>
            Renommer le test
          </h2>
          <label className="lab" htmlFor={`name-${id}`}>
            Nom du test
          </label>
          <input id={`name-${id}`} className="field" value={name} maxLength={80} autoFocus onChange={(e) => setName(e.target.value)} />
          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button type="button" className="btn2" onClick={() => renameDialog.current?.close()}>
              Annuler
            </button>
            <button className="btn" disabled={!name.trim()}>
              Enregistrer
            </button>
          </div>
        </form>
      </dialog>

      <dialog ref={deleteDialog} className="dialog" aria-labelledby={`delete-${id}`} aria-describedby={`delete-desc-${id}`} onClose={() => button.current?.focus()}>
        <div className="stack" style={{ gap: 14 }}>
          <h2 id={`delete-${id}`} className="disp" style={{ fontSize: 22, fontWeight: 800 }}>
            Supprimer « {title} » ?
          </h2>
          <p id={`delete-desc-${id}`} style={{ fontSize: 15 }}>
            {answered > 0
              ? `La maquette, le pari et les ${answered} réponse${answered > 1 ? "s" : ""} de participants seront effacés.`
              : sealed
                ? "La maquette, la mission et ton pari scellé seront effacés."
                : "La maquette et la mission seront effacées."}{" "}
            <strong>C&apos;est définitif.</strong>
          </p>
          <div className="row" style={{ justifyContent: "flex-end" }}>
            {/* Annuler reçoit le focus : la touche Entrée ne supprime jamais par erreur. */}
            <button className="btn2" autoFocus onClick={() => deleteDialog.current?.close()}>
              Annuler
            </button>
            <button
              className="btn"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  await deleteTestAction(id);
                  deleteDialog.current?.close();
                })
              }
            >
              {pending ? "Suppression…" : "Supprimer définitivement"}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
