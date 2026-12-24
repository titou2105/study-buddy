import type { TutorMode } from "@/lib/ask-types";

/** Bandeau qui dit honnêtement au visiteur à quoi il parle (critère 3 de l'US-3.2). */
export function ModeBanner({ mode, dailyLimit }: { mode: TutorMode; dailyLimit: number }) {
  const label =
    mode === "claude"
      ? `Vrai tuteur : Claude lit les sites officiels (${dailyLimit} questions par jour, tous visiteurs confondus)`
      : "Démo : réponses fictives, sans IA (mode mock)";
  return (
    <p
      role="status"
      className="inline-flex items-center gap-2 rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-primary"
    >
      <span className="size-2 rounded-full bg-primary" aria-hidden />
      {label}
    </p>
  );
}
