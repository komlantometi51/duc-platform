"use client";
import "leaflet/dist/leaflet.css";
import type { Map as Carte } from "leaflet";
import { useEffect, useRef } from "react";

export type Point = { id: string; latitude: number; longitude: number; titre: string; detail?: string; href?: string };
const LOME: [number, number] = [6.1725, 1.2314];

/** Carte OpenStreetMap. Les points sont aussi donnés en liste dans la page, pour les personnes qui ne voient pas la carte. */
export default function CarteLieux({ points, label, className = "h-96", choisir }: { points: Point[]; label: string; className?: string; choisir?: (lat: number, lng: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const rappel = useRef(choisir);
  useEffect(() => { rappel.current = choisir; });
  const cle = JSON.stringify(points);
  useEffect(() => {
    let carte: Carte | undefined, annule = false;
    void import("leaflet").then(({ default: L }) => {
      if (annule || !ref.current) return;
      // Sans animation de zoom : Leaflet la poursuit même après la fermeture de la carte, ce qui provoque une erreur.
      carte = L.map(ref.current, { scrollWheelZoom: false, zoomAnimation: false }).setView(LOME, 12);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© Contributeurs OpenStreetMap" }).addTo(carte);
      const icone = L.divIcon({ className: "", iconSize: [34, 40], iconAnchor: [17, 40], popupAnchor: [0, -36],
        html: '<svg width="34" height="40" viewBox="0 0 34 40" aria-hidden="true"><path d="M17 1 33 14v14L17 39 1 28V14Z" fill="#0F172A" stroke="#D6B36A" stroke-width="2"/><circle cx="17" cy="20" r="5" fill="#D6B36A"/></svg>' });
      const liste = JSON.parse(cle) as Point[];
      if (liste.length === 1) carte.setView([liste[0].latitude, liste[0].longitude], 15);
      else if (liste.length) carte.fitBounds(L.latLngBounds(liste.map((p) => [p.latitude, p.longitude])), { padding: [40, 40], maxZoom: 15 });
      // Des points trop proches à l'écran partagent un seul repère, qui les liste tous. Le zoom les sépare.
      const couche = L.layerGroup().addTo(carte);
      const placer = () => {
        if (!carte) return;
        couche.clearLayers();
        const groupes: { x: number; y: number; points: Point[] }[] = [];
        for (const p of liste) {
          const { x, y } = carte.project([p.latitude, p.longitude]), g = groupes.find((o) => Math.hypot(o.x - x, o.y - y) < 44);
          if (g) g.points.push(p); else groupes.push({ x, y, points: [p] });
        }
        for (const { points: groupe } of groupes) {
          const nom = groupe.map((p) => p.titre).join(", ");
          const m = L.marker([groupe[0].latitude, groupe[0].longitude], { icon: icone, title: nom, alt: nom, keyboard: true }).addTo(couche);
          if (choisir) continue;
          const bulle = document.createElement("div");
          for (const p of groupe) {
            const titre = document.createElement(p.href ? "a" : "strong"), bloc = document.createElement("div");
            titre.textContent = p.titre;
            if (titre instanceof HTMLAnchorElement) titre.href = p.href!;
            bloc.append(titre);
            if (p.detail) { const d = document.createElement("div"); d.textContent = p.detail; bloc.append(d); }
            bulle.append(bloc);
          }
          m.bindPopup(bulle, { maxHeight: 220 });
        }
      };
      placer();
      carte.on("zoomend", placer);
      if (rappel.current) carte.on("click", (e) => rappel.current?.(Math.round(e.latlng.lat * 1e6) / 1e6, Math.round(e.latlng.lng * 1e6) / 1e6));
      // Après un départ de la page, « carte » est vide : plus rien à redimensionner.
      setTimeout(() => carte?.invalidateSize(), 150);
    });
    return () => { annule = true; carte?.remove(); carte = undefined; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle]);
  return <div ref={ref} role="region" aria-label={label} className={`relative z-0 w-full bg-[#dfe5e9] ${className}`} />;
}
