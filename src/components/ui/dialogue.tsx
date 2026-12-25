"use client";
import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";

/** Fenêtre native : le clavier et la touche Échap fonctionnent sans code supplémentaire. */
export function Dialogue({ titre, fermer, children, etroit }: { titre: string; fermer: () => void; children: ReactNode; etroit?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); }, []);
  return (
    <dialog ref={ref} aria-labelledby={id} onClose={fermer} onCancel={(e) => { if (e.target !== ref.current) e.stopPropagation(); }}
      className={`m-auto max-h-[92dvh] w-[calc(100%-1.5rem)] overflow-y-auto bg-white p-0 text-left text-nuit ${etroit ? "max-w-lg" : "max-w-3xl"}`}>
      <div className="sticky top-0 z-[1001] flex items-center justify-between gap-4 border-b border-trait bg-white px-5 py-3">
        <h2 id={id} className="text-xl">{titre}</h2>
        <button type="button" onClick={() => ref.current?.close()} className="grid size-11 shrink-0 place-items-center hover:bg-fond" aria-label="Fermer"><X aria-hidden /></button>
      </div>
      <div className="p-5">{children}</div>
    </dialog>
  );
}
