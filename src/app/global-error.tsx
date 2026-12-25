"use client";
export default function ErreurGenerale({ reset }: { reset: () => void }) {
  return (
    <html lang="fr"><body style={{ margin: 0, minHeight: "100vh", display: "grid", placeContent: "center", padding: "2rem", background: "#0F172A", color: "#fff", fontFamily: "system-ui, sans-serif" }}>
      <h1>Le site n&apos;a pas pu démarrer</h1><p>Rechargez la page. Si le problème continue, revenez dans quelques minutes.</p>
      <button onClick={() => reset()} style={{ justifySelf: "start", padding: "0.8rem 1.4rem", background: "#D6B36A", color: "#0F172A", border: 0, fontSize: "1rem", fontWeight: 600 }}>Réessayer</button>
    </body></html>
  );
}
