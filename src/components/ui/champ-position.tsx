"use client";
import { useState } from "react";
import Carte from "@/components/ui/carte";
import { Bouton } from "@/components/ui/base";

/** Choix d'un lieu : un clic sur la carte, ou les coordonnées saisies à la main. */
export default function ChampPosition({ latitude, longitude }: { latitude: number | null; longitude: number | null }) {
  const [lat, setLat] = useState(latitude?.toString() ?? ""), [lng, setLng] = useState(longitude?.toString() ?? "");
  const n = [Number(lat.replace(",", ".")), Number(lng.replace(",", "."))];
  const valide = lat !== "" && lng !== "" && n.every(Number.isFinite) && Math.abs(n[0]) <= 90 && Math.abs(n[1]) <= 180;
  return (
    <div>
      <p className="mb-2 text-sm text-ardoise-fonce">Cliquez sur la carte pour placer le repère, ou saisissez les coordonnées.</p>
      <Carte className="h-64" label="Choisir le lieu" points={valide ? [{ id: "x", latitude: n[0], longitude: n[1], titre: "Lieu choisi" }] : []} choisir={(a, b) => { setLat(String(a)); setLng(String(b)); }} />
      <div className="mt-2 flex flex-wrap items-end gap-3">
        <label className="flex-1">Latitude<input name="latitude" className="champ" inputMode="decimal" value={lat} onChange={(e) => setLat(e.target.value)} /></label>
        <label className="flex-1">Longitude<input name="longitude" className="champ" inputMode="decimal" value={lng} onChange={(e) => setLng(e.target.value)} /></label>
        <Bouton variante="secondaire" onClick={() => { setLat(""); setLng(""); }}>Effacer</Bouton>
      </div>
    </div>
  );
}
