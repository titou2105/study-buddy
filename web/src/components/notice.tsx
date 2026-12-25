/** Prévient le visiteur que la démo a remplacé le vrai tuteur (quota atteint ou panne, US-3.4). */
export function Notice({ text }: { text?: string }) {
  if (!text) return null;
  return <p className="mb-3 rounded-xl bg-accent-soft px-3 py-2 text-sm font-medium text-primary">{text}</p>;
}
