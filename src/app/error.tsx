"use client";
export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="card empty">
      <h2>Données momentanément indisponibles</h2>
      <p className="muted">Impossible de lire la base de données. Réessayez dans un instant.</p>
      <p className="note">{error.message}</p>
      <div className="seg" style={{ marginTop: 12 }}><button className="on" onClick={reset}>Réessayer</button></div>
    </div>
  );
}
