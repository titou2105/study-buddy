import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Milestone } from "@/components/cockpit-backlog";
import { InlineText, RichText } from "@/components/rich-text";
import { ThemeToggle } from "@/components/theme-toggle";
import { COCKPIT, countDone, formatDate } from "@/lib/cockpit";

export const metadata: Metadata = {
  title: "Cockpit produit — Study Buddy",
  description: "La vision, le backlog, les décisions et les risques de Study Buddy.",
};

/** Le sommaire : la page est longue, on saute à une partie. */
const SECTIONS = [
  { id: "vision", label: "Vision" },
  { id: "backlog", label: "Backlog" },
  { id: "decisions", label: "Décisions" },
  { id: "risques", label: "Risques" },
];

/** Page publique du cockpit (US-4.2) : montre la démarche produit à partir d'un contenu déjà filtré. */
export default function CockpitPage() {
  const { done, total } = countDone(COCKPIT.milestones.flatMap((milestone) => milestone.epics));
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 pb-12">
      <header className="flex items-center justify-between py-4">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-2 rounded-lg font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring"
        >
          <ArrowLeft className="size-4" aria-hidden />
          Essayer le tuteur
        </Link>
        <ThemeToggle />
      </header>

      <main className="flex flex-col gap-12 pt-6 text-base">
        <div className="flex flex-col gap-3">
          <h1 className="text-3xl leading-tight font-extrabold">Cockpit produit</h1>
          <p className="text-muted-foreground">
            Comment {COCKPIT.name} est piloté : la vision, le backlog, les décisions et les risques.
          </p>
          <p className="text-sm font-semibold">
            {done} US terminées sur {total} · mis à jour le {formatDate(COCKPIT.updatedAt)}
          </p>
          <p className="text-sm text-muted-foreground">
            Version publique : une sélection du cockpit de travail, sans les notes internes.
          </p>
          <nav aria-label="Sections du cockpit" className="flex flex-wrap gap-x-4">
            {SECTIONS.map((section) => (
              <a
                key={section.id}
                href={`#${section.id}`}
                className="inline-flex min-h-11 items-center rounded-lg font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring"
              >
                {section.label}
              </a>
            ))}
          </nav>
        </div>

        <section className="flex flex-col gap-6">
          <h2 id="vision" className="text-2xl font-bold">Vision</h2>
          {COCKPIT.vision.map((section) => (
            <section key={section.title} className="flex flex-col gap-2">
              <h3 className="text-xl font-bold">{section.title}</h3>
              <RichText blocks={section.blocks} />
            </section>
          ))}
        </section>

        <section className="flex flex-col gap-8">
          <h2 id="backlog" className="text-2xl font-bold">Backlog</h2>
          {COCKPIT.milestones.map((milestone) => (
            <Milestone key={milestone.id} milestone={milestone} />
          ))}
        </section>

        <section className="flex flex-col gap-6">
          <h2 id="decisions" className="text-2xl font-bold">Décisions</h2>
          {COCKPIT.decisions.map((decision) => (
            <article key={decision.id} className="flex flex-col gap-2">
              <h3 className="font-bold">{decision.question}</h3>
              {decision.options.length > 0 && (
                <div className="text-sm text-muted-foreground">
                  <p>Options envisagées :</p>
                  <ul className="mt-1 flex list-disc flex-col gap-1 pl-5">
                    {decision.options.map((option) => (
                      <li key={option}>{option}</li>
                    ))}
                  </ul>
                </div>
              )}
              <p>
                <strong>Décision :</strong> <InlineText text={decision.decision} />
              </p>
              <p className="text-xs text-muted-foreground">
                {decision.id}
                {decision.date && ` · ${formatDate(decision.date)}`}
              </p>
            </article>
          ))}
        </section>

        <section className="flex flex-col gap-6">
          <h2 id="risques" className="text-2xl font-bold">Risques suivis</h2>
          {COCKPIT.risks.map((risk) => (
            <article key={risk.id} className="flex flex-col gap-1">
              <h3 className="font-bold">{risk.risk}</h3>
              <p className="text-muted-foreground">Parade : {risk.mitigation}</p>
            </article>
          ))}
        </section>
      </main>
    </div>
  );
}
