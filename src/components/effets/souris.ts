/** Effets liés à la souris, sur les pages publiques. Une seule écoute et un seul calcul par image affichée. */
const AIMANT = 5, INCLINAISON = 4.5;
const borner = (v: number) => Math.max(-1, Math.min(1, v));

export function suivreSouris(): () => void {
  const anneau = document.createElement("div"); anneau.className = "curseur"; anneau.setAttribute("aria-hidden", "true"); document.body.append(anneau);
  let x = 0, y = 0, cible: Element | null = null, image = 0, ax = 0, ay = 0, pose = false;
  let bouton: HTMLElement | null = null, carte: HTMLElement | null = null, sombre: HTMLElement | null = null;
  const oublier = (e: HTMLElement | null, ...v: string[]) => { if (e) { v.forEach((n) => e.style.removeProperty(n)); delete e.dataset.suivi; } };

  const dessiner = () => {
    image = 0;
    // Les boutons proposés dans la visite 3D, les cartes et les fenêtres gardent leur comportement habituel.
    const calme = !cible || !!cible.closest("[data-scene], .leaflet-container, dialog, canvas");
    const b = calme ? null : cible!.closest<HTMLElement>(".bouton-principal"), c = calme ? null : cible!.closest<HTMLElement>("[data-incliner]"), s = calme ? null : cible!.closest<HTMLElement>("[data-halo]");
    if (b !== bouton) { oublier(bouton, "--mx", "--my"); bouton = b; }
    if (c !== carte) { oublier(carte, "--ix", "--iy"); carte = c; }
    if (s !== sombre) { oublier(sombre); sombre = s; }
    if (bouton) {
      // La mesure retire le décalage en cours, sinon le bouton courrait après lui-même.
      const r = bouton.getBoundingClientRect(), [dx, dy] = getComputedStyle(bouton).translate.split(" ").map((v) => parseFloat(v) || 0);
      bouton.style.setProperty("--mx", `${(borner((x - r.left + dx - r.width / 2) / (r.width / 2)) * AIMANT).toFixed(1)}px`);
      bouton.style.setProperty("--my", `${(borner((y - r.top + (dy || 0) - r.height / 2) / (r.height / 2)) * AIMANT * 0.7).toFixed(1)}px`); bouton.dataset.suivi = "";
    }
    if (carte) {
      const r = carte.getBoundingClientRect();
      carte.style.setProperty("--iy", `${(borner((x - r.left - r.width / 2) / (r.width / 2)) * INCLINAISON).toFixed(2)}deg`);
      carte.style.setProperty("--ix", `${(-borner((y - r.top - r.height / 2) / (r.height / 2)) * INCLINAISON).toFixed(2)}deg`); carte.dataset.suivi = "";
    }
    if (sombre) { const r = sombre.getBoundingClientRect(); sombre.style.setProperty("--hx", `${Math.round(x - r.left)}px`); sombre.style.setProperty("--hy", `${Math.round(y - r.top)}px`); sombre.dataset.suivi = ""; }

    const cache = calme || !!cible!.closest("input, textarea, select, iframe");
    if (!pose) { ax = x; ay = y; pose = true; }
    ax += (x - ax) * 0.28; ay += (y - ay) * 0.28;
    anneau.style.transform = `translate3d(${ax.toFixed(1)}px, ${ay.toFixed(1)}px, 0)`;
    anneau.dataset.etat = cache ? "cache" : cible!.closest("a, button, summary, label, [role=button]") ? "lien" : "visible";
    // L'anneau rattrape la souris, puis tout s'arrête : aucun calcul quand rien ne bouge.
    if (Math.abs(x - ax) + Math.abs(y - ay) > 0.3) demander();
  };
  const demander = () => { image ||= requestAnimationFrame(dessiner); };
  const bouger = (e: PointerEvent) => { if (e.pointerType !== "mouse") return; x = e.clientX; y = e.clientY; cible = e.target instanceof Element ? e.target : null; demander(); };
  const sortir = () => { cible = null; pose = false; demander(); };
  // La page glisse sous une souris immobile : l'élément visé change.
  const glisser = () => { if (!cible) return; cible = document.elementFromPoint(x, y); demander(); };
  addEventListener("pointermove", bouger, { passive: true }); addEventListener("scroll", glisser, { passive: true }); document.documentElement.addEventListener("mouseleave", sortir);
  return () => {
    cancelAnimationFrame(image); removeEventListener("pointermove", bouger); removeEventListener("scroll", glisser); document.documentElement.removeEventListener("mouseleave", sortir);
    oublier(bouton, "--mx", "--my"); oublier(carte, "--ix", "--iy"); oublier(sombre); anneau.remove();
  };
}
